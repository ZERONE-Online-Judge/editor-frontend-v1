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
    if (id.endsWith('/authContext')) return { useAuth: () => ({ user: {} }) };
    if (id.endsWith('/api'))
      return {
        api: (url, options = {}) => {
          requests.push({ url, signal: options.signal });
          return respond(url, options);
        },
        ApiError: class extends Error {},
        time: () => '',
        bytes: () => '',
      };
    if (id.endsWith('/ui'))
      return {
        Icon: () => null,
        Modal: () => null,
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
