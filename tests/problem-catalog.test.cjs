const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { URL } = require('node:url');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<body></body>', { url: 'https://editor.test/problems' });
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { act, createElement: h } = React;
const { createRoot } = require('react-dom/client');
const Router = require('react-router-dom');
let root, host, requests, respond;
const cache = new Map();
function source(relative) {
  const filename = path.resolve(__dirname, '../src', relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('.css')) return {};
    if (id.endsWith('/authContext')) return { useAuth: () => ({ user: {} }) };
    if (id.endsWith('/api'))
      return {
        api: (url, options = {}) => {
          requests.push({ url, signal: options.signal });
          return respond(url, options);
        },
        post: (url, body, signal) => {
          requests.push({ url, body, signal });
          return respond(url, { body, signal });
        },
        ApiError: class extends Error {},
        time: () => '',
        bytes: () => '',
      };
    if (id.endsWith('/ui'))
      return {
        Icon: () => null,
        Modal: ({ title, children, footer }) =>
          h('section', { role: 'dialog' }, title, children, footer),
        Notice: ({ children }) => h('div', null, children),
        Badge: ({ children }) => h('span', null, children),
        Empty: ({ title }) => h('div', null, title),
      };
    if (id.includes('/components/') && !id.endsWith('/Pagination'))
      return new Proxy(
        { __esModule: true, default: () => null },
        { get: (obj, key) => obj[key] || (() => null) },
      );
    if (id.startsWith('.')) {
      const target = ['', '.ts', '.tsx']
        .map((ext) => path.resolve(path.dirname(filename), id + ext))
        .find(fs.existsSync);
      return source(path.relative(path.resolve(__dirname, '../src'), target));
    }
    return native(id);
  };
  cache.set(filename, loaded);
  loaded._compile(
    ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
  return loaded.exports;
}
const Problems = source('pages/Problems.tsx').default;
function result(page = 1) {
  return {
    page,
    page_size: 20,
    pages: 3,
    total: 41,
    navigation: { total: 7924, folders: {} },
    items: Array.from({ length: page === 3 ? 1 : 20 }, (_, n) => ({
      id: `p${(page - 1) * 20 + n}`,
      name: `Problem ${(page - 1) * 20 + n}`,
      slug: `task-${n}`,
      owner: 'author',
      owner_name: 'author',
      role: 'OWNER',
      permissions: ['manage_folders'],
      tags: [],
      revision: 0,
      working_revision: 0,
      modified: false,
      deleted: false,
    })),
  };
}
beforeEach(() => {
  requests = [];
  respond = async (url) =>
    url === '/folders'
      ? []
      : result(
          Number(new URL(url, 'https://editor.test').searchParams.get('page')),
        );
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
after(() => dom.window.close());
async function render() {
  await act(async () => root.render(h(Router.MemoryRouter, null, h(Problems))));
}
test('Requests only one server page and uses server totals for navigation', async () => {
  await render();
  const first = requests.find((r) => r.url.startsWith('/problems/'));
  const query = new URL(first.url, 'https://editor.test').searchParams;
  assert.equal(query.get('page'), '1');
  assert.equal(query.get('page_size'), '20');
  assert.equal(
    requests.some((r) => r.url.startsWith('/problems?')),
    false,
  );
  assert.equal(host.querySelectorAll('.problems-table tbody tr').length, 20);
  assert.match(host.querySelector('.folder-sidebar').textContent, /7924/);
  await act(async () =>
    host.querySelector('[aria-label="문제 목록 다음 페이지"]').click(),
  );
  assert.equal(
    new URL(requests.at(-2).url, 'https://editor.test').searchParams.get(
      'page',
    ),
    '2',
  );
  assert.match(host.querySelector('.problems-table').textContent, /Problem 20/);
  assert.equal(first.signal.aborted, true);
  await act(async () =>
    host
      .querySelector('.problem-toolbar .segmented button[aria-pressed="true"]')
      .click(),
  );
  assert.equal(host.querySelector('.problem-list .loading'), null);
});
test('A late response from a previous page cannot replace the active page', async () => {
  let resolveSecond;
  respond = (url) => {
    if (url === '/folders') return Promise.resolve([]);
    const page = Number(
      new URL(url, 'https://editor.test').searchParams.get('page'),
    );
    return page === 2
      ? new Promise((resolve) => {
          resolveSecond = resolve;
        })
      : Promise.resolve(result(page));
  };
  await render();
  await act(async () =>
    host.querySelector('[aria-label="문제 목록 다음 페이지"]').click(),
  );
  const second = requests.find(
    (r) =>
      new URL(r.url, 'https://editor.test').searchParams.get('page') === '2',
  );
  await act(async () =>
    [...host.querySelectorAll('.folder-nav-item')]
      .find((b) => b.textContent.includes('분류되지 않은'))
      .click(),
  );
  assert.equal(second.signal.aborted, true);
  await act(async () => resolveSecond(result(2)));
  assert.match(host.querySelector('.problems-table').textContent, /Problem 0/);
  assert.doesNotMatch(
    host.querySelector('.problems-table').textContent,
    /Problem 20/,
  );
});

async function openTrash(plan, purge) {
  respond = async (url, options) => {
    if (url === '/folders') return [];
    if (url === '/problems/trash/preview') return plan(options.body);
    if (url === '/problems/trash/purge') return purge(options.body);
    const data = result();
    if (url.includes('deleted=true'))
      data.items.forEach((p, i) => {
        p.deleted = true;
        if (i > 1) p.role = 'WRITE';
      });
    return data;
  };
  await render();
  await press('휴지통');
}
async function press(name) {
  const btn = [...host.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === name,
  );
  assert.ok(btn, name);
  await act(async () => btn.click());
}
test('Trash selection excludes shared problems and purges only the previewed snapshot', async () => {
  const calls = [];
  await openTrash(
    async (body) => {
      assert.deepEqual(body.ids, ['p0', 'p1']);
      return { count: 1, busy: 1, published: 0, snapshot: 'confirmed' };
    },
    async (body) => {
      calls.push(body);
      return { deleted: 1 };
    },
  );
  assert.equal(
    host.querySelector('[aria-label="Problem 2 선택"]').disabled,
    true,
  );
  assert.equal(host.querySelectorAll('tbody .trash-delete').length, 2);
  await act(async () => host.querySelector('thead input').click());
  await press('선택 삭제');
  assert.equal(calls.length, 0);
  assert.match(
    host.querySelector('[role=dialog]').textContent,
    /진행 중인 문제 1개/,
  );
  await press('1개 영구 삭제');
  assert.deepEqual(calls, [{ ids: ['p0', 'p1'], snapshot: 'confirmed' }]);
  assert.equal(host.querySelector('[role=dialog]'), null);
  assert.equal(host.querySelectorAll('tbody input:checked').length, 0);
});
test('Empty trash explicitly requests every page but does not purge protected items', async () => {
  await openTrash(async (body) => {
    assert.deepEqual(body, { ids: null });
    return { count: 0, published: 3, busy: 1, snapshot: 'reviewed' };
  });
  await press('휴지통 비우기');
  const dialog = host.querySelector('[role=dialog]');
  assert.match(dialog.textContent, /모든 페이지/);
  assert.match(dialog.textContent, /전송 이력이 있는 문제 3개/);
  assert.equal(dialog.querySelector('.danger'), null);
  await press('닫기');
  assert.ok(!requests.some((r) => r.url.endsWith('/purge')));
});
test('A changed trash snapshot requires a fresh preview before retrying', async () => {
  await openTrash(
    async (body) => {
      assert.deepEqual(body, { ids: ['p1'] });
      return { count: 1, published: 0, busy: 0, snapshot: 'original' };
    },
    async () => {
      throw new Error('삭제 대상이 변경되었습니다.');
    },
  );
  await act(async () =>
    host.querySelector('[aria-label="Problem 1 영구 삭제"]').click(),
  );
  await press('1개 영구 삭제');
  const dialog = host.querySelector('[role=dialog]');
  assert.match(dialog.textContent, /삭제 대상이 변경되었습니다/);
  assert.equal(dialog.querySelector('.danger'), null);
});
