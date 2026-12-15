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

test('judging guide shares native reference UI and retains Editor tools and live status', async () => {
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
        'judge-languages',
        'judge-performance',
        'judge-memory',
        'judge-verdicts',
        'editor-judge-workflows',
        'editor-judge-results',
      ],
    );
    assert.equal(host.querySelectorAll('.editor-judge-contents a').length, 7);
    assert.equal(
      host.querySelectorAll('.judge-language-table tbody tr').length,
      22,
    );
    assert.equal(
      host.querySelectorAll('.editor-judge-workflows article').length,
      5,
    );
    assert.equal(
      host.querySelectorAll('.editor-judge-failures details').length,
      4,
    );
    assert.equal(host.querySelector('.editor-judge-count'), null);
    assert.match(
      host.querySelector('.editor-judge-indicator').textContent,
      /서버 연결됨/,
    );
    assert.deepEqual(calls, [
      { route: '/public/judge-status', cache: 'no-store' },
    ]);
    activeNodes = 0;
    await act(async () =>
      host.querySelector('.editor-judge-status button').click(),
    );
    assert.equal(host.querySelector('.editor-judge-count'), null);
    assert.match(
      host.querySelector('.editor-judge-indicator').textContent,
      /연결된 서버 없음/,
    );
    assert.equal(calls.length, 2);
    assert.match(host.textContent, /14\.2\.0/);
    assert.match(host.textContent, /21\.0\.12\.1/);
    assert.match(host.textContent, /현재 지원 환경으로 자동 이관/);
    assert.match(host.textContent, /기본 256 MiB → 544 MiB/);
    assert.equal(host.querySelectorAll('.judge-time-profile').length, 6);
    assert.equal(host.querySelectorAll('.judge-time-calculator').length, 1);
    assert.equal(
      host.querySelectorAll('[data-zoj-judge-section="hardware"]').length,
      1,
    );
    assert.match(
      host.querySelector('.judge-hardware-specs').textContent,
      /Intel Xeon E5-2698 v4 × 2/,
    );
    assert.match(
      host.querySelector('.judge-hardware-specs').textContent,
      /2\.2GHz/,
    );
    const hardware = host.querySelector('.judge-hardware-specs');
    assert.equal(hardware.querySelectorAll('dl > div').length, 2);
    assert.match(hardware.textContent, /전체 40코어 중 채점 전용 32코어/);
    assert.doesNotMatch(hardware.textContent, /호스트|부모|8GiB|256GiB/);
    assert.match(
      host.querySelector('.judge-hardware-specs').textContent,
      /14GiB/,
    );
    const profile = host.querySelectorAll('.judge-time-profile')[1];
    await act(async () => profile.click());
    assert.equal(profile.getAttribute('aria-pressed'), 'true');
    const timeLanguage = host.querySelector('#time-language');
    await act(async () => {
      timeLanguage.value = 'historical:python311';
      timeLanguage.dispatchEvent(new window.Event('change', { bubbles: true }));
    });
    assert.equal(timeLanguage.value, 'historical:python311');
    const emptyMemory = host.querySelector('.judge-memory-options button');
    const previousMemory = host.querySelector(
      '#judge-memory .judge-speed-reference',
    ).textContent;
    await act(async () => emptyMemory.click());
    assert.equal(emptyMemory.getAttribute('aria-pressed'), 'true');
    assert.notEqual(
      host.querySelector('#judge-memory .judge-speed-reference').textContent,
      previousMemory,
    );
    assert.equal(calls.length, 2, 'reference controls must not start grading');
    for (const link of host.querySelectorAll('.editor-judge-contents a')) {
      assert.ok(host.querySelector(link.getAttribute('href')));
    }
    const ids = [...host.querySelectorAll('[id]')].map((node) => node.id);
    assert.equal(
      new Set(ids).size,
      ids.length,
      'all anchors must remain unique',
    );
    assert.equal(host.querySelector('zoj-judge-reference'), null);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

test('the guide uses the vendored package without a second UI or live benchmark', () => {
  const index = fs.readFileSync(path.join(project, 'index.html'), 'utf8');
  assert.doesNotMatch(index, /zoj-judge-reference\.js/);
  const page = fs.readFileSync(
    path.join(project, 'src/pages/EditorJudgeGuide.tsx'),
    'utf8',
  );
  assert.match(page, /@zoj\/judge-guide-ui/);
  assert.match(page, /@zoj\/judge-guide-ui\/styles\.css/);
  assert.doesNotMatch(page, /editorJudgeRuntimes|editorJudgeVerdicts/);
  assert.doesNotMatch(
    page,
    /zoj-judge-reference|2,000건|burst-2000|loaded-probe|memoryContention/,
  );
});

after(() => dom.window.close());
