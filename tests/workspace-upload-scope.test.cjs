const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const { setImmediate } = require('node:timers');
const dom = new JSDOM('<body></body>', {
  url: 'https://editor.test/',
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { act, createElement: h } = React;
const { createRoot } = require('react-dom/client');
const Router = require('react-router-dom');
const cache = new Map();
let snapshot, uploadGate, workspaceGate, reads, uploads;
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
const apiMock = {
  api: async (url) => {
    reads.push(url);
    if (url === '/problems/a') return fixture('a');
    if (url === '/problems/b') return workspaceGate.promise;
    throw new Error(`Unexpected API: ${url}`);
  },
  upload: async (...args) => {
    uploads.push(args);
    return uploadGate.promise;
  },
};
function source(relative) {
  const file = path.resolve(__dirname, '../src', relative);
  if (cache.has(file)) return cache.get(file).exports;
  const loaded = new Module(file, module);
  loaded.filename = file;
  loaded.paths = Module._nodeModulePaths(path.dirname(file));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('/judgeCatalog.ts')) return require('../src/shared/judgeCatalog.ts');
    if (id.endsWith('.css')) return {};
    if (id === 'react-router-dom')
      return { ...Router, useBlocker: () => ({ state: 'unblocked' }) };
    if (id.endsWith('/api')) return { ...source('lib/api.ts'), ...apiMock };
    if (id.endsWith('/useRevisionUpdates'))
      return { useRevisionUpdates: () => null };
    if (id.endsWith('/useCHeaderCaseWarning'))
      return { useCHeaderCaseWarning: () => ({ files: null }) };
    if (id.endsWith('/readiness')) return { preparationCautions: () => [] };
    if (
      /\/(WorkspaceNavigation|WorkspaceBreadcrumb|PreparationNotice|RevisionNotice|CHeaderCaseWarning)$/.test(
        id,
      ) ||
      /\/workspace\/(Overview|Statements|ComponentTests|Collaboration|Revisions|Review|Materials|SingleVerification)$/.test(
        id,
      )
    )
      return { __esModule: true, default: () => null };
    if (file.endsWith('/pages/Workspace.tsx') && id === './workspace/Files')
      return {
        __esModule: true,
        default: (props) => {
          snapshot = source('lib/workspace.tsx').useWorkspace();
          return h(source('pages/workspace/Files.tsx').default, props);
        },
      };
    if (id.startsWith('.')) {
      const child = ['.ts', '.tsx']
        .map((extension) => path.resolve(path.dirname(file), id + extension))
        .find(fs.existsSync);
      return source(path.relative(path.resolve(__dirname, '../src'), child));
    }
    return native(id);
  };
  cache.set(file, loaded);
  loaded._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    file,
  );
  return loaded.exports;
}
function fixture(id) {
  return {
    problem: {
      id,
      role: 'WRITE',
      name: id,
      revision: 1,
      modified: false,
    },
    version: 1,
    base_revision: 1,
    cautions: [],
    document: {
      info: { name: id, points_enabled: false },
      files: {},
      solutions: {},
      checker: 'std::wcmp',
      validator: '',
      interactor: '',
      extra_validators: [],
      statements: {},
      testsets: {},
      materials: {},
    },
  };
}
const Workspace = source('pages/Workspace.tsx').default;
async function flush() {
  await new Promise((resolve) => setImmediate(resolve));
}
async function drop(target, file) {
  const event = new window.Event('drop', {
    bubbles: true,
    cancelable: true,
  });
  Object.defineProperty(event, 'dataTransfer', {
    value: { types: ['Files'], files: [file], items: [{ kind: 'file' }] },
  });
  await act(async () => {
    target.dispatchEvent(event);
    await flush();
  });
  assert.equal(event.defaultPrevented, true);
}
test('a route change blocks an old upload even when the destination fetch and upload settle in one React batch', async () => {
  uploadGate = deferred();
  workspaceGate = deferred();
  reads = [];
  uploads = [];
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const router = Router.createMemoryRouter(
    [
      {
        path: '/problems/:problemId/:tab',
        element: h(Workspace),
      },
    ],
    { initialEntries: ['/problems/a/files'] },
  );
  try {
    await act(async () => {
      root.render(h(Router.RouterProvider, { router }));
      await flush();
    });
    assert.equal(snapshot.data.problem.id, 'a');
    await drop(
      host.querySelector('[data-file-drop-zone]'),
      new window.File(['A source'], 'from-a.cpp'),
    );
    assert.equal(uploads.length, 1);
    assert.equal(uploads[0][0], 'a');

    // The router commits B before its workspace request returns. The current
    // screen still holds A's data and the pending callback until that fetch.
    await act(async () => {
      await router.navigate('/problems/b/files');
      await flush();
    });
    assert.equal(router.state.location.pathname, '/problems/b/files');
    assert.equal(snapshot.data.problem.id, 'a');
    assert.ok(reads.includes('/problems/b'));
    await act(async () => {
      workspaceGate.resolve(fixture('b'));
      // Let the fetch enqueue B's state first, without committing React yet.
      await Promise.resolve();
      uploadGate.resolve({ sha256: 'a-upload', size: 8 });
      await flush();
    });
    assert.equal(snapshot.data.problem.id, 'b');
    assert.equal(snapshot.document.files['from-a.cpp'], undefined);
    assert.equal(snapshot.dirty, false);

    // A valid upload after B loads must still use B's mutation callback.
    uploadGate = deferred();
    await drop(
      host.querySelector('[data-file-drop-zone]'),
      new window.File(['B source'], 'from-b.cpp'),
    );
    await act(async () => {
      uploadGate.resolve({ sha256: 'b-upload', size: 8 });
      await flush();
    });
    assert.equal(uploads.at(-1)[0], 'b');
    assert.equal(snapshot.document.files['from-b.cpp'].sha256, 'b-upload');
  } finally {
    await act(async () => root.unmount());
    router.dispose();
    host.remove();
  }
});
after(() => dom.window.close());
