const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<body></body>', { pretendToBeVisual: true });
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { act } = React;
const { createRoot } = require('react-dom/client');
const project = path.resolve(__dirname, '..');
let calls = [];
let activeNodes = 12;

function load(file, overrides = {}) {
  const loaded = new Module(file, module);
  loaded.filename = file;
  loaded.paths = Module._nodeModulePaths(path.dirname(file));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id in overrides) return overrides[id];
    if (id.endsWith('.css')) return {};
    return native(id);
  };
  loaded._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    file,
  );
  return loaded.exports;
}

const data = load(path.join(project, 'src/data/editorJudgeGuide.ts'));
const { default: Guide } = load(
  path.join(project, 'src/pages/EditorJudgeGuide.tsx'),
  {
    'react-router-dom': {
      Link: ({ children, to, ...props }) =>
        React.createElement('a', { ...props, href: to }, children),
    },
    '../components/EditorSupportPage': {
      __esModule: true,
      default: ({ children, title, className }) =>
        React.createElement(
          'main',
          { className },
          React.createElement('h1', null, title),
          children,
        ),
      EditorSupportArtwork: () => null,
    },
    '../components/ui': { Icon: () => null },
    '../data/editorJudgeGuide': data,
    '../lib/api': {
      api: async (route, options) => {
        calls.push({ route, cache: options.cache });
        return {
          data: {
            active_node_count: activeNodes,
            updated_at: '2026-12-04T12:00:00Z',
          },
        };
      },
    },
  },
);

test('judging guide retains the original sections and live status refresh', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  calls = [];
  activeNodes = 12;
  try {
    await act(async () => root.render(React.createElement(Guide)));
    assert.deepEqual(
      [...host.querySelectorAll('section[id]')].map((node) => node.id),
      [
        'editor-judge-status',
        'editor-judge-limits',
        'editor-judge-workflows',
        'editor-judge-results',
      ],
    );
    assert.equal(host.querySelectorAll('.editor-judge-contents a').length, 4);
    assert.equal(host.querySelectorAll('tbody tr').length, 6);
    assert.equal(
      host.querySelectorAll('.editor-judge-workflows article').length,
      5,
    );
    assert.equal(
      host.querySelectorAll('.editor-judge-failures details').length,
      4,
    );
    assert.equal(
      host.querySelector('.editor-judge-count strong').textContent,
      '12',
    );
    assert.deepEqual(calls, [
      { route: '/public/judge-status', cache: 'no-store' },
    ]);
    activeNodes = 4;
    await act(async () =>
      host.querySelector('.editor-judge-status button').click(),
    );
    assert.equal(
      host.querySelector('.editor-judge-count strong').textContent,
      '4',
    );
    assert.equal(calls.length, 2);
    assert.match(host.textContent, /14\.2\.0/);
    assert.match(host.textContent, /21\.0\.12\.1/);
    assert.match(host.textContent, /C17·C\+\+20·Java 17/);
    assert.match(host.textContent, /5,000 ms와 544 MiB/);
    assert.equal(host.querySelector('zoj-judge-reference'), null);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

test('the original guide does not load the replacement shared guide UI', () => {
  const index = fs.readFileSync(path.join(project, 'index.html'), 'utf8');
  assert.doesNotMatch(index, /zoj-judge-reference\.js/);
  const page = fs.readFileSync(
    path.join(project, 'src/pages/EditorJudgeGuide.tsx'),
    'utf8',
  );
  assert.doesNotMatch(
    page,
    /zoj-judge-reference|2,000건|burst-2000|loaded-probe|memoryContention/,
  );
});

after(() => dom.window.close());
