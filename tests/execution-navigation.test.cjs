const { test, beforeEach, afterEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { Buffer } = require('node:buffer');
const { URL } = require('node:url');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<body></body>', {
  url: 'http://editor.test',
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
const React = require('react');
const { act } = React;
const { createRoot } = require('react-dom/client');
const Router = require('react-router-dom');
const h = React.createElement;
let state,
  jobs,
  requests,
  requestError,
  requestResult,
  requestGate,
  detailGate,
  advancedLimits,
  historyGate,
  environmentGate;
let headerRevisionDocument;
let problemPublications, problemPublicationFailure;
let revisionRequests,
  historyReads,
  workspaceReads,
  saveEnabled,
  updateSnapshot,
  updateFailure;
let unitBlobs, unitBlobFailure, unitUploads, unitUploadFailure;
let saveTransform;
let formatRequests,
  formatFailure,
  formatGate,
  normalizeRequests,
  normalizeFailure,
  normalizeGate;
const cache = new Map();
function source(relative) {
  const file = path.resolve(__dirname, '../src', relative);
  if (cache.has(file)) return cache.get(file).exports;
  const loaded = new Module(file, module);
  loaded.filename = file;
  loaded.paths = Module._nodeModulePaths(path.dirname(file));
  const native = loaded.require.bind(loaded);
  loaded.require = (id) => {
    if (id.endsWith('/judgeCatalog.ts'))
      return require('../src/shared/judgeCatalog.ts');
    if (id.endsWith('.css')) return {};
    if (id === 'react-router-dom')
      return { ...Router, useBlocker: () => ({ state: 'unblocked' }) };
    if (id.endsWith('/api') || id === '../lib/api')
      return {
        ...source('lib/api.ts'),
        api: get,
        post: post,
        blobPreview: async (problem, sha) =>
          Buffer.isBuffer(unitBlobs.get(sha))
            ? { text: '', truncated: false, binary: true }
            : {
                text:
                  unitBlobs.get(sha) ??
                  (sha === 'actual' ? 'Wrong\n' : '1 2\n'),
                truncated: false,
                binary: false,
              },
        blobText: async (problem, sha) => {
          assert.equal(problem, 'p');
          if (unitBlobFailure) throw unitBlobFailure;
          assert.ok(unitBlobs.has(sha), `Missing blob ${sha}`);
          if (Buffer.isBuffer(unitBlobs.get(sha)))
            throw new Error(
              '전체 내용을 편집창에 불러올 수 없습니다. 원본 파일을 다운로드해 확인하세요.',
            );
          return unitBlobs.get(sha);
        },
        upload: async (problem, text) => {
          assert.equal(problem, 'p');
          if (unitUploadFailure) throw unitUploadFailure;
          const content = typeof text === 'string' ? text : text.testContent;
          assert.equal(typeof content, 'string');
          unitUploads.push(content);
          unitBlobs.set(`uploaded-${unitUploads.length}`, content);
          return {
            sha256: `uploaded-${unitUploads.length}`,
            size: content.length,
          };
        },
        put: putWorking,
      };
    if (/\/workspace\/(Collaboration|Revisions|Review|Materials)$/.test(id))
      return { __esModule: true, default: () => null };
    if (id.endsWith('/Markdown'))
      return { __esModule: true, default: () => null };
    if (id.startsWith('.')) {
      const next = ['.ts', '.tsx']
        .map((ext) => path.resolve(path.dirname(file), id + ext))
        .find((p) => fs.existsSync(p));
      return source(path.relative(path.resolve(__dirname, '../src'), next));
    }
    return native(id);
  };
  cache.set(file, loaded);
  loaded._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    file,
  );
  return loaded.exports;
}
const WorkspacePage = source('pages/Workspace.tsx').default;
function job(id, kind, summary) {
  return {
    id,
    problem_id: 'p',
    kind,
    status: 'completed',
    options: { testset: 'tests', execution_backend: 'editor' },
    created_at: 1778506713,
    revision: 1,
    document_hash: 'current',
    result: { summary },
  };
}
async function get(url, options = {}) {
  if (url === '/public/problem-algorithms')
    return [
      { id: 'implementation', label: '구현', aliases: [], group: '주요 분류' },
      {
        id: 'dp',
        label: '다이나믹 프로그래밍',
        aliases: ['Dynamic Programming', '동적 계획법'],
        group: '주요 분류',
      },
      {
        id: 'bfs',
        label: '너비 우선 탐색',
        aliases: ['Breadth First Search'],
        group: '그래프',
      },
    ];
  if (url.includes('/revision-preview?')) {
    const query = new URL(url, 'http://editor.test').searchParams;
    return {
      from_revision: Number(query.get('from_revision')),
      to_revision: Number(query.get('to_revision')),
      commits: {
        total: 1,
        items: [
          {
            number: Number(query.get('to_revision')),
            message: '최댓값 테스트 보강',
            author: '공동 출제자',
            created_at: 1778506713,
          },
        ],
      },
      changes: { total: 0, items: [] },
    };
  }
  if (url.includes('/zoj-publications')) return [];
  if (url === '/problems/p/zoj-problems-publications')
    return problemPublications;
  if (url.startsWith('/problems/p/zoj-problems-sources?q='))
    return {
      sources: [
        {
          id: 7,
          title: 'External Cup 2025',
          series: 'External Cup',
          year: 2025,
          url: 'https://example.org',
          hosted: false,
        },
      ],
    };
  if (url === '/zoj/contests/cup/problems')
    return {
      problems: [
        { id: 'linked', division_id: 'd', code: 'A' },
        { id: 'different', division_id: 'd', code: 'B' },
      ],
    };
  if (url.startsWith('/problems/p/zoj-problems-contributors?prefix='))
    return {
      handles: ['creator', 'alice', 'bob'].filter((h) =>
        h.startsWith(url.split('=')[1]),
      ),
    };
  if (url === '/zoj/contests')
    return {
      configured: true,
      email: 'author@example.com',
      contests: problemPublications.contests ?? [],
    };
  if (url.includes('/revision-status?'))
    return new Promise((resolve, reject) => {
      revisionRequests.push({ url, signal: options.signal, resolve, reject });
      options.signal?.addEventListener(
        'abort',
        () => reject(new Error('aborted')),
        { once: true },
      );
    });
  if (url === '/execution-environment') {
    if (environmentGate) return environmentGate.promise;
    return {
      default_backend: 'zoj',
      zoj_configured: true,
      limits: {
        tests_per_set: 10,
        stress_iterations: 73,
        stress_seconds: 300,
        counterexample_targets: [1, 5, 10],
        generator_arguments: 64,
        generator_cpu_ms: 10000,
        generator_memory_mb: 512,
        generator_output_bytes: 16777216,
        job_timeout_seconds: 600,
        worker_concurrency: 4,
        test_parallelism: 7,
        execution_concurrency: 5,
        judge_concurrency: 2,
        queued_jobs_per_user: 1000,
        preparation_slots: 48,
        preparation_build_slots: 4,
        ...(advancedLimits || {}),
      },
      capacity: { running_jobs: 1, queued_jobs: 3 },
    };
  }
  if (url === '/problems/p') {
    workspaceReads++;
    return JSON.parse(JSON.stringify(state));
  }
  if (url.startsWith('/problems/p/revisions/'))
    return JSON.parse(JSON.stringify(headerRevisionDocument ?? state.document));
  if (url.endsWith('/preparation-status'))
    return { version: state.version, pending_preparations: [] };
  if (url.startsWith('/problems/p/jobs?')) {
    historyReads++;
    const query = new URL(url, 'http://editor.test').searchParams;
    if (historyGate?.page === Number(query.get('page')))
      return historyGate.promise;
    const kind = query.get('kind');
    const hash = query.get('current_hash');
    const matching = (row) =>
      (row.options.source_document_hash || row.document_hash) === hash ||
      row.application?.document_hash === hash;
    const category = query.get('category') || 'all';
    const all = jobs.filter(
      (row) =>
        (kind === 'all' || row.kind === kind) &&
        (category === 'all' ||
          (category === 'prepare'
            ? row.kind === 'prepare'
            : source('lib/executionCategories.ts').jobCategory(row).id ===
              category)),
    );
    const current = all.filter(matching).length;
    const filtered = all.filter(
      (row) =>
        query.get('relation') === 'all' ||
        matching(row) === (query.get('relation') === 'current'),
    );
    const pageSize = Number(query.get('page_size'));
    assert.equal(pageSize, 10);
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.min(Number(query.get('page')), pages);
    return {
      items: filtered.slice((page - 1) * pageSize, page * pageSize),
      total: filtered.length,
      page,
      page_size: pageSize,
      pages,
      counts: { all: all.length, current, other: all.length - current },
    };
  }
  if (url === '/problems/p/jobs') return [...jobs];
  if (url.endsWith('/comments')) return [];
  const id = url.split('/jobs/')[1];
  if (id) {
    if (detailGate?.id === id) return detailGate.promise;
    const value = jobs.find((row) => row.id === id);
    if (!value) throw new Error('기록을 찾을 수 없습니다.');
    return JSON.parse(JSON.stringify(value));
  }
  throw new Error('Unexpected GET ' + url);
}
async function post(url, body) {
  if (url === '/problems/p/blobs/text-formats') {
    formatRequests.push(global.structuredClone(body));
    if (formatGate) await formatGate.promise;
    if (formatFailure) throw formatFailure;
    return { items: body.sha256.map(blobFormat) };
  }
  if (url === '/problems/p/blobs/normalize-lf') {
    normalizeRequests.push(global.structuredClone(body));
    if (normalizeGate) await normalizeGate.promise;
    const failure =
      typeof normalizeFailure === 'function'
        ? normalizeFailure(body, normalizeRequests.length)
        : normalizeFailure;
    if (failure) throw failure;
    return {
      items: body.sha256.map((sha) => {
        const profile = blobFormat(sha);
        const normalized = profile.needs_lf_conversion
          ? `normalized-${sha}`
          : sha;
        if (profile.needs_lf_conversion)
          unitBlobs.set(normalized, unitBlobs.get(sha).replace(/\r\n?/g, '\n'));
        return { ...profile, normalized_sha256: normalized };
      }),
    };
  }
  requests.push({ url, body });
  if (url === '/problems/p/zoj-problems-publications') {
    if (problemPublicationFailure) throw problemPublicationFailure;
    const record = {
      id: 'proposal',
      title: '검증한 문제',
      status: 'pending',
      created_at: '2026-11-30T05:00:00Z',
      source_revision: 1,
      ...(body.target_problem_id
        ? {
            request_kind: 'update',
            target_problem_id: body.target_problem_id,
            base_revision: body.expected_revision,
          }
        : {}),
    };
    problemPublications.requests.push(record);
    return record;
  }
  if (url === '/problems/p/update') {
    if (updateFailure) throw updateFailure;
    state = {
      ...global.structuredClone(updateSnapshot),
      version: state.version + 1,
    };
    return { version: state.version };
  }
  if (requestError)
    throw requestError instanceof Error
      ? requestError
      : new Error(requestError);
  if (url.endsWith('/counterexamples/apply'))
    return {
      added_count: body.counterexample_ids.length,
      duplicate_count: 0,
      version: state.version,
      needs_context_validation: false,
    };
  if (url.endsWith('/discard')) {
    const row = jobs.find((entry) => url.includes('/jobs/' + entry.id + '/'));
    row.discarded_at = 1778506777;
    return { discarded_at: row.discarded_at };
  }
  assert.equal(url, '/problems/p/jobs');
  if (requestGate) await requestGate.promise;
  if (requestResult) return requestResult;
  const result = job(
    'new-' + body.kind,
    body.kind,
    '방금 요청한 ' + body.kind + ' 결과',
  );
  result.options = {
    ...result.options,
    ...global.structuredClone(body.options),
  };
  jobs.unshift(result);
  return result;
}
function blobFormat(sha) {
  const text = unitBlobs.get(sha);
  if (Buffer.isBuffer(text))
    return {
      sha256: sha,
      size: text.length,
      line_ending: null,
      has_final_newline: null,
      needs_lf_conversion: false,
      binary: true,
    };
  assert.equal(typeof text, 'string', `Missing format blob ${sha}`);
  const binary = text.includes('\0');
  const endings = new Set(text.match(/\r\n|\r|\n/g) || []);
  const lineEnding = binary
    ? null
    : endings.size > 1
      ? 'mixed'
      : ({ '\r\n': 'crlf', '\r': 'cr', '\n': 'lf' }[[...endings][0]] ?? 'none');
  return {
    sha256: sha,
    size: Buffer.byteLength(text),
    line_ending: lineEnding,
    has_final_newline: binary ? null : /[\r\n]$/.test(text),
    needs_lf_conversion: !binary && /\r/.test(text),
    binary,
  };
}
async function putWorking(url, body) {
  if (!saveEnabled) throw new Error('Unexpected save');
  assert.equal(url, '/problems/p/working-copy');
  requests.push({ url, body: global.structuredClone(body) });
  assert.equal(body.version, state.version);
  state.document = saveTransform
    ? saveTransform(global.structuredClone(body.document))
    : global.structuredClone(body.document);
  state.version++;
  return {
    version: state.version,
    document_hash: 'saved-draft',
    cautions: [],
    modified: true,
    ...(saveTransform
      ? { document: global.structuredClone(state.document) }
      : {}),
  };
}
let root, host;
beforeEach(() => {
  headerRevisionDocument = null;
  problemPublications = { configured: false, requests: [] };
  problemPublicationFailure = null;
  unitBlobs = new Map();
  unitBlobFailure = null;
  unitUploads = [];
  unitUploadFailure = null;
  saveTransform = null;
  formatRequests = [];
  formatFailure = null;
  formatGate = null;
  normalizeRequests = [];
  normalizeFailure = null;
  normalizeGate = null;
  revisionRequests = [];
  historyReads = 0;
  workspaceReads = 0;
  saveEnabled = false;
  updateSnapshot = null;
  updateFailure = null;
  requests = [];
  requestError = null;
  requestResult = null;
  requestGate = null;
  detailGate = null;
  historyGate = null;
  environmentGate = null;
  advancedLimits = null;
  const main = {
    name: 'main.py',
    kind: 'source',
    language: 'python3',
    sha256: 'main',
    size: 20,
    tag: 'MA',
    extra_tags: {},
  };
  state = {
    problem: {
      id: 'p',
      name: '화면 점검',
      slug: 'navigation',
      role: 'OWNER',
      revision: 1,
      modified: false,
    },
    version: 1,
    base_revision: 1,
    document_hash: 'current',
    cautions: [],
    pending_preparations: [],
    document: {
      info: {
        name: '합',
        tags: ['구현'],
        points_enabled: false,
        interactive: false,
      },
      statements: {
        korean: {
          name: '합',
          legend: '두 정수의 합',
          input: '',
          output: '',
          scoring: '',
          interaction: '',
          notes: '',
          tutorial: '',
        },
      },
      files: {
        'validator.cpp': {
          name: 'validator.cpp',
          kind: 'source',
          language: 'cpp17',
          sha256: 'validator',
          size: 30,
          roles: ['validator'],
        },
      },
      solutions: { 'main.py': main },
      checker: 'std::wcmp',
      validator: 'validator.cpp',
      interactor: '',
      extra_validators: [],
      testsets: {
        tests: { tests: {}, groups: {}, script: '', groups_enabled: false },
        extra: { tests: {}, groups: {}, script: '', groups_enabled: false },
      },
      validator_tests: {},
      checker_tests: {},
      materials: {},
    },
  };
  jobs = [
    job('latest', 'verify', '다른 최신 검증 결과'),
    job('old', 'prepare', '이전 입력·정답 결과'),
  ];
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
});
after(() => dom.window.close());
function Observer() {
  const location = Router.useLocation();
  const navigate = Router.useNavigate();
  return h(
    React.Fragment,
    null,
    h('output', { id: 'location' }, location.pathname + location.search),
    h('button', { onClick: () => navigate(-1) }, '뒤로 이동'),
  );
}
async function flush() {
  await act(async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
}
async function mount(tab) {
  await act(async () =>
    root.render(
      h(
        Router.MemoryRouter,
        { initialEntries: ['/problems/p/' + tab] },
        h(Observer),
        h(
          Router.Routes,
          null,
          h(Router.Route, {
            path: '/problems/:problemId/:tab',
            element: h(WorkspacePage),
          }),
        ),
      ),
    ),
  );
  await flush();
}
async function click(label) {
  const el = [...host.querySelectorAll('button')].find(
    (el) => el.textContent.trim() === label,
  );
  assert.ok(el, label);
  await act(async () => el.click());
  await flush();
}

async function selectSets(label, names) {
  const fieldset = [...host.querySelectorAll('.testset-selector')].find(
    (el) => el.querySelector('legend').textContent === label,
  );
  assert.ok(fieldset, label);
  for (const input of fieldset.querySelectorAll('input[type="checkbox"]')) {
    const name = input.getAttribute('aria-label').slice(label.length + 2);
    if (input.checked !== names.includes(name)) await act(() => input.click());
  }
  await flush();
}

for (const [kind, status, assessment, label, tone] of [
  [
    'verify',
    'completed',
    {
      kind: 'expectations',
      status: 'failed',
      code: 'expectations_differ',
      counts: { total: 3, passed: 2, failed: 1, unconfirmed: 0 },
    },
    '기대 판정 불일치',
    'danger',
  ],
  [
    'verify',
    'completed',
    { kind: 'expectations', status: 'passed', code: 'expectations_match' },
    '기대 판정 일치',
    'success',
  ],
  [
    'validator-tests',
    'completed',
    { kind: 'component', status: 'passed', code: 'component_matches' },
    '기대 동작 일치',
    'success',
  ],
  [
    'prepare',
    'failed',
    { kind: 'input', status: 'failed', code: 'input_rejected' },
    '입력 검사 불통과',
    'danger',
  ],
  [
    'package',
    'completed',
    { kind: 'expectations', status: 'not_run', code: 'verification_skipped' },
    '검증 생략',
    'neutral',
  ],
  [
    'stress',
    'completed',
    {
      kind: 'stress',
      status: 'found',
      code: 'counterexample_found',
      found: 2,
      iterations: 20,
    },
    '반례 발견',
    'accent',
  ],
  [
    'stress',
    'cancelled',
    {
      kind: 'stress',
      status: 'incomplete',
      code: 'incomplete_checks',
      partial: true,
    },
    '확인 미완료',
    'warning',
  ],
  [
    'render',
    'completed',
    { kind: 'render', status: 'failed', code: 'render_failed' },
    '문서 생성 불완전',
    'danger',
  ],
]) {
  test(`${kind} ${status} history and detail show independent execution and ${label} outcomes`, async () => {
    const value = job('outcome', kind, '작업 요약');
    value.status = status;
    value.outcome = { execution: status, assessment };
    jobs = [value];
    await mount('invocations?job=outcome');
    const list = host.querySelector('.job-row .job-outcome');
    const detail = host.querySelector('.execution-detail .job-outcome');
    assert.ok(list.classList.contains('is-compact'));
    for (const panel of [list, detail]) {
      assert.deepEqual(
        [...panel.querySelectorAll('dt')].map((el) => el.textContent),
        panel === list ? ['실행', '결과'] : ['실행 상태', '결과 확인'],
      );
      assert.equal(
        panel.querySelectorAll('dd')[0].textContent,
        { completed: '완료', failed: '실패', cancelled: '중단' }[status],
      );
      const result = panel.querySelectorAll('dd')[1];
      const shortLabels = {
        expectations_match: '예상 일치',
        component_matches: '예상 일치',
        expectations_differ: '불일치 1개',
        component_differs: '불일치 1개',
        input_rejected: '불통과',
        counterexample_found: '반례 2개',
        incomplete_checks: '미완료',
        render_failed: '생성 불완전',
        missing_evidence: '미확인',
      };
      assert.equal(
        result.textContent,
        panel === list ? shortLabels[assessment.code] || label : label,
      );
      assert.match(
        panel.getAttribute('aria-label'),
        new RegExp(`결과 확인: ${label}`),
      );
      assert.ok(result.querySelector('.badge').classList.contains(tone));
      if (assessment.partial && panel === detail)
        assert.match(panel.textContent, /전체 확인 미완료/);
      if (assessment.counts)
        assert.match(
          panel === list ? panel.getAttribute('aria-label') : panel.textContent,
          /검증 항목 3개 · 일치 2개 · 불일치 1개/,
        );
      if (kind === 'stress' && assessment.found)
        assert.match(
          panel === list ? panel.getAttribute('aria-label') : panel.textContent,
          /20회 탐색 · 반례 2개/,
        );
    }
    assert.ok(detail.querySelector('.job-outcome-description'));
    assert.equal(
      host
        .querySelector('.execution-detail')
        .firstElementChild.getAttribute('aria-label'),
      '실행 자료와 요청자',
    );
  });
}

for (const [status, expected] of [
  ['completed', '결과 미확인'],
  ['queued', '실행 후 확인'],
  ['running', '확인 중'],
]) {
  test(`legacy ${status} jobs never infer a passing check from worker completion`, async () => {
    const value = job('legacy-outcome', 'verify', '작업 요약');
    value.status = status;
    jobs = [value];
    await mount('invocations?job=legacy-outcome');
    for (const panel of host.querySelectorAll('.job-outcome')) {
      assert.equal(
        panel.querySelectorAll('dd')[1].textContent,
        panel.classList.contains('is-compact')
          ? { completed: '미확인', queued: '대기', running: '확인 중' }[status]
          : expected,
      );
      assert.equal(
        panel.querySelectorAll('dd')[1].querySelector('.badge.success'),
        null,
      );
    }
  });
}

test('Linux package verification uses ZOJ while retaining offline replay materials', async () => {
  await mount('packages');
  await setControl('패키지 형식', 'linux');
  await click('패키지 준비');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.kind, 'package');
  assert.equal(requests[0].body.options.export_format, 'linux');
  assert.equal(requests[0].body.options.execution_backend, undefined);
  assert.equal(requests[0].body.reuse, true);
  assert.equal(requests[0].body.options.reuse, undefined);
});

test('package reuse is the default and a reused result opens its existing ZIP without claiming a new run', async () => {
  const existing = job('existing-package', 'package', '기존 검증 결과');
  existing.options = { export_format: 'zoj', verify: true, testset: 'tests' };
  existing.result = {
    verified: true,
    package: {
      filename: 'existing.zip',
      size: 123,
      verified: true,
      format: 'zoj',
    },
  };
  jobs.unshift(existing);
  requestResult = { ...existing, reused: true };
  environmentGate = {
    promise: Promise.resolve({ zoj_configured: false }),
  };
  await mount('packages');
  assert.equal(
    host.querySelector('[aria-label="기존 패키지 다시 생성"]').checked,
    false,
  );
  await click('패키지 준비');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.reuse, true);
  assert.equal(requests[0].body.options.verify, true);
  assert.match(
    host.querySelector('#location').textContent,
    /job=existing-package/,
  );
  assert.match(host.textContent, /기존 패키지를 재사용했습니다/);
  assert.doesNotMatch(host.textContent, /요청을 접수했습니다/);
  const archive = host.querySelector('.package-download');
  assert.match(archive.textContent, /검증된/);
  assert.equal(
    host.querySelector('.execution-detail').firstElementChild,
    archive.closest('.package-result-card'),
  );
  const actions = archive.querySelector('[aria-label="패키지 작업"]');
  assert.match(
    actions.querySelector('button').textContent,
    /대회 등록 · 업데이트/,
  );
  assert.equal(actions.querySelector('button').disabled, false);
  assert.equal(
    actions.querySelector('a[download]').getAttribute('href'),
    '/api/problems/p/packages/existing-package',
  );
});

for (const verify of [true, false]) {
  test(`explicit package regeneration bypasses reuse with verification=${verify}`, async () => {
    await mount('packages');
    if (!verify)
      await act(() =>
        host.querySelector('[aria-label="패키지 생성 전 검증"]').click(),
      );
    await act(() =>
      host.querySelector('[aria-label="기존 패키지 다시 생성"]').click(),
    );
    await click(verify ? '재검증 후 패키지 생성' : '패키지 다시 생성');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].body.reuse, false);
    assert.equal(requests[0].body.options.verify, verify);
    assert.equal(requests[0].body.options.reuse, undefined);
  });
}

test('execution results include verification history while launch controls remain in the verification tab', async () => {
  await mount('invocations');
  assert.equal(host.querySelector('.invocation-controls'), null);
  assert.equal(host.querySelector('.execution-launcher'), null);
  assert.match(
    host.querySelector('.execution-list').textContent,
    /이전 입력·정답 결과/,
  );
  assert.match(
    host.querySelector('.execution-list').textContent,
    /다른 최신 검증 결과/,
  );
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /다른 최신 검증 결과/,
  );
  assert.equal(
    host.querySelector('#location').textContent,
    '/problems/p/invocations?job=latest',
  );
  const link = host.querySelector(
    '.problem-sidebar a[href="/problems/p/verification"]',
  );
  assert.equal(link.textContent.trim(), '전체 검증');
  await act(() => link.click());
  await flush();
  assert.ok(host.querySelector('.verification-launcher .invocation-controls'));
  assert.equal(host.querySelector('.execution-launcher'), null);
  assert.equal(host.querySelector('.execution-history'), null);
  assert.equal(host.querySelector('.execution-detail'), null);
  assert.deepEqual(requests, []);
});

test('verified ZOJ package opens the publication review request from its result', async () => {
  problemPublications.configured = true;
  problemPublications.author_handle = 'creator';
  const packageJob = job('verified-zoj', 'package', '문제집 공개 검증');
  packageJob.result.package = {
    format: 'zoj',
    verified: true,
    filename: 'problem.zip',
    size: 100,
  };
  jobs = [packageJob];
  await mount('invocations?job=verified-zoj');
  const publication = host.querySelector('[aria-label="문제집 공개 요청"]');
  assert.ok(publication);
  assert.ok(
    publication.previousElementSibling.classList.contains(
      'package-result-card',
    ),
  );
  await click('공개 검토 요청');
  assert.match(host.querySelector('dialog[open]').textContent, /리비전 r1/);
  assert.match(
    host.querySelector('dialog[open]').textContent,
    /문제 제작 @creator/,
  );
  await click('검토 요청 보내기');
  assert.deepEqual(requests, [
    {
      url: '/problems/p/zoj-problems-publications',
      body: { job_id: 'verified-zoj', credit_author: true },
    },
  ]);
  assert.match(publication.textContent, /검토 대기/);
  assert.equal(host.querySelector('dialog[open]'), null);
});

test('publication suggests the last contest and only submits its identifier', async () => {
  problemPublications = {
    configured: true,
    requests: [],
    last_contest_id: 'cup',
    contests: [{ id: 'cup', title: '2026 HEPC' }],
  };
  jobs = [verifiedPublicationJob()];
  await mount('invocations?job=verified-update');
  await click('공개 검토 요청');
  assert.equal(control('문제 출처').value, 'cup');
  const credit = host.querySelector('dialog[open] input[type="checkbox"]');
  assert.equal(credit.checked, false);
  await act(async () => credit.click());
  await click('검토 요청 보내기');
  assert.deepEqual(requests[0].body, {
    job_id: 'verified-update',
    contest_id: 'cup',
    credit_author: true,
  });
});

test('publication previews linked contest divisions and submits the edited path', async () => {
  problemPublications = {
    configured: true,
    requests: [],
    last_contest_id: 'cup',
    contests: [
      { id: 'cup', title: '2027 HEPC', divisions: [{ id: 'd', name: 'COSS' }] },
    ],
    contest_links: [
      { contest_id: 'cup', id: 'linked', division_id: 'd', code: 'Z' },
    ],
  };
  jobs = [verifiedPublicationJob()];
  await mount('invocations?job=verified-update');
  await click('공개 검토 요청');
  await flush();
  const preview = host.querySelector('dialog[open] .zsp-preview');
  assert.match(preview.textContent, /HEPC › 2027 › COSS › A/);
  assert.doesNotMatch(preview.textContent, /COSS › B/);
  await setControl('라운드', '본선');
  await click('검토 요청 보내기');
  assert.deepEqual(requests[0].body.source_path, {
    entries: [{ stage: '본선', division_id: 'd', division: 'COSS', code: 'A' }],
  });
});

test('external source search reuses an ID without copying the selected title', async () => {
  problemPublications = { configured: true, requests: [] };
  jobs = [verifiedPublicationJob()];
  await mount('invocations?job=verified-update');
  await click('공개 검토 요청');
  await setControl('문제 출처', 'external');
  await setControl('기존 출처 검색', 'cup');
  await act(async () => new Promise((r) => window.setTimeout(r, 300)));
  await act(async () => host.querySelector('.zsp-results button').click());
  await setControl('문제 번호', 'C');
  assert.match(
    host.querySelector('.zsp-preview').textContent,
    /External Cup › 2025 › C/,
  );
  await click('검토 요청 보내기');
  assert.deepEqual(requests[0].body.source_path, {
    source_id: 7,
    entries: [{ code: 'C' }],
  });
  assert.equal(requests[0].body.contest_title, undefined);
});

test('contributors can share roles, with duplicates disabled only within a role', async () => {
  problemPublications = {
    configured: true,
    author_handle: 'creator',
    requests: [],
  };
  jobs = [verifiedPublicationJob()];
  await mount('invocations?job=verified-update');
  await click('공개 검토 요청');
  async function find(label, prefix) {
    await setControl(label, prefix);
    assert.ok(
      host.querySelector('dialog[open] .modal-footer .primary').disabled,
    );
    await act(
      async () => new Promise((resolve) => window.setTimeout(resolve, 260)),
    );
    return host.querySelector('.zoj-contributor-results button');
  }
  assert.ok((await find('문제 제작자', '@Cr')).disabled);
  await find('문제 제작자', 'al');
  await click('@alice');
  assert.ok((await find('문제 제작자', 'al')).disabled);
  await setControl('문제 제작자', '');
  await find('검수자', 'al');
  await click('@alice');
  await find('검수자', 'bo');
  await click('@bob');
  assert.equal(host.querySelectorAll('.zoj-selected-credits button').length, 3);
  await click('검토 요청 보내기');
  assert.deepEqual(requests[0].body, {
    job_id: 'verified-update',
    credit_author: true,
    author_handles: ['alice'],
    reviewer_handles: ['alice', 'bob'],
  });
});

test('external contests require a title and accept an optional web address', async () => {
  problemPublications.configured = true;
  jobs = [verifiedPublicationJob()];
  await mount('invocations?job=verified-update');
  await click('공개 검토 요청');
  await setControl('문제 출처', 'external');
  const submit = () =>
    host.querySelector('dialog[open] .modal-footer .primary');
  assert.ok(submit().disabled);
  await setControl('대회명', '  External Cup ');
  await setControl('원문 링크', 'javascript:alert(1)');
  assert.ok(submit().disabled);
  await setControl('원문 링크', 'https://example.org/');
  await click('검토 요청 보내기');
  assert.deepEqual(requests[0].body, {
    job_id: 'verified-update',
    contest_title: 'External Cup',
    credit_author: false,
    source_url: 'https://example.org/',
  });
});

for (const [tab, category] of [
  ['verification', 'verify'],
  ['stress', 'stress'],
  ['packages', 'package'],
]) {
  test(`${tab} contains launch controls only and links to its category in execution results`, async () => {
    await mount(tab);
    assert.ok(historyReads > 0);
    assert.ok(host.querySelector('.recent-executions'));
    assert.equal(host.querySelector('.execution-history'), null);
    assert.equal(host.querySelector('.execution-detail'), null);
    const link = host.querySelector(
      `a[href="/problems/p/invocations?history_category=${category}"]`,
    );
    assert.ok(link);
    await act(() => link.click());
    await flush();
    assert.ok(historyReads > 0);
    assert.ok(host.querySelector('.execution-history'));
    assert.equal(
      host.querySelector('[aria-label="기록 작업 종류"]').value,
      category,
    );
    assert.deepEqual(requests, []);
  });
}

const detailedCategories = [
  'prepare-full',
  'prepare-inputs',
  'prepare-validate',
  'prepare-answers',
  'verify',
  'validator-tests',
  'checker-tests',
  'stress',
  'render',
  'package',
];
for (const category of detailedCategories) {
  test(`history filters ${category} separately, resets its page and selects a result with a consistent name`, async () => {
    jobs = detailedCategories.flatMap((type) =>
      Array.from({ length: 3 }, (_, index) => {
        const row = job(
          `${type}-${index}`,
          type.startsWith('prepare-') ? 'prepare' : type,
          `${type} 결과`,
        );
        row.options.prepare_mode = type.startsWith('prepare-')
          ? type.slice(8)
          : 'full';
        row.options.name = `예전에 지정한 이름 ${type} ${index}`;
        return row;
      }),
    );
    await mount('invocations?history_page=2');
    await setControl('작업 종류', category);
    const displayed = jobs.find((row) => row.id === `${category}-0`);
    const expectedTitle = source('lib/executionTitles.ts').executionTitle(
      displayed,
    );
    assert.equal(host.querySelectorAll('.job-row').length, 3);
    assert.doesNotMatch(
      host.querySelector('#location').textContent,
      /history_page=/,
    );
    assert.match(
      host.querySelector('#location').textContent,
      new RegExp(`history_category=${category}`),
    );
    assert.equal(
      host.querySelector('.job-row strong').textContent,
      expectedTitle.split(' · ')[0],
    );
    assert.ok(host.querySelector('.job-row').title.startsWith(expectedTitle));
    assert.equal(
      host.querySelector('.execution-detail h3').textContent,
      expectedTitle,
    );
    assert.match(
      host.querySelector('.execution-detail').textContent,
      new RegExp(`요청 이름: 예전에 지정한 이름 ${category}`),
    );
    assert.match(
      host.querySelector('.execution-source-summary').textContent,
      new RegExp(expectedTitle),
    );
    assert.equal(
      host.querySelector('.execution-detail').firstElementChild,
      host.querySelector('.execution-source-summary'),
    );
    assert.deepEqual(requests, []);
  });
}

test('selected verification scope is identical in history, detail, metadata and acceptance notice', async () => {
  await mount('verification');
  await setControl('대상 풀이', 'selected');
  const pick = host.querySelector('.invocation-select-list input');
  await act(() => pick.click());
  await click('선택 범위 검증 시작');
  const requested = jobs.find((row) => row.id === 'new-verify');
  const title = source('lib/executionTitles.ts').executionTitle(requested);
  assert.match(title, /선택 풀이 1개 검증/);
  assert.equal(
    host.querySelector('.job-row strong').textContent,
    title.split(' · ')[0],
  );
  assert.ok(host.querySelector('.job-row').title.startsWith(title));
  assert.equal(host.querySelector('.execution-detail h3').textContent, title);
  const field = [
    ...host.querySelectorAll('.execution-source-summary dl > div'),
  ].find((el) => el.querySelector('dt').textContent === '작업');
  assert.equal(field.querySelector('dd').textContent, title);
  assert.ok(
    host
      .querySelector('.workspace-main')
      .textContent.includes(`${title} 요청을 접수했습니다.`),
  );
});

test('verification result links stay in execution results and preserve saved jobs and query options', async () => {
  await mount('invocations?job=latest&view=team');
  assert.match(
    host.querySelector('#location').textContent,
    /invocations\?job=latest&view=team/,
  );
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /다른 최신 검증 결과/,
  );
  assert.equal(host.querySelector('.verification-launcher'), null);
  assert.deepEqual(requests, []);
});

test('a generation result link cannot show a mixed result inside the full verification tab', async () => {
  await mount('verification?job=old&view=team');
  assert.match(
    host.querySelector('#location').textContent,
    /invocations\?job=old&view=team/,
  );
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /이전 입력·정답 결과/,
  );
  assert.equal(host.querySelector('.verification-launcher'), null);
  assert.deepEqual(requests, []);
});

test('the solutions shortcut opens verification setup without sending a judge request', async () => {
  await mount('solutions');
  const link = [...host.querySelectorAll('a')].find(
    (el) => el.textContent.trim() === '전체 검증으로 이동',
  );
  assert.ok(link);
  await act(() => link.click());
  await flush();
  assert.ok(host.querySelector('.verification-launcher'));
  assert.deepEqual(requests, []);
  await click('전체 풀이 검증 시작');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.kind, 'verify');
  assert.equal(
    host.querySelector('#location').textContent,
    '/problems/p/invocations?job=new-verify',
  );
  assert.equal(host.querySelector('.verification-launcher'), null);
});

test('read-only users can view the verification history but cannot start a new verification', async () => {
  state.problem.role = 'READ';
  await mount('verification');
  assert.equal(host.querySelector('.execution-detail'), null);
  const start = [
    ...host.querySelectorAll('.verification-launcher button'),
  ].find((el) => el.textContent.trim() === '전체 풀이 검증 시작');
  assert.ok(start.disabled);
  await act(() => start.click());
  assert.deepEqual(requests, []);
  const results = host.querySelector(
    'a[href="/problems/p/invocations?history_category=verify"]',
  );
  await act(() => results.click());
  await flush();
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /다른 최신 검증 결과/,
  );
});

function liveVerification(status = 'running') {
  const row = job('live-verification', 'verify', '전체 풀이 검증');
  row.status = status;
  const caseRow = (index, verdict, extra = {}) => ({
    testset: 'tests',
    index,
    verdict,
    cpu_ms: 15,
    wall_ms: null,
    memory_kb: 1024,
    comment: '',
    input_sha: 'input',
    answer_sha: 'answer',
    actual_sha: 'actual',
    ...extra,
  });
  row.result.verification_progress = {
    phase: 'judging',
    current: 3,
    total: 8,
    percent: 37,
    completed_solutions: 1,
    total_solutions: 4,
  };
  row.result.solutions = [
    {
      name: 'main.py',
      tag: 'MA',
      state: 'completed',
      matched: true,
      skipped: false,
      completed_tests: 2,
      total_tests: 2,
      cases: [caseRow(1, 'AC'), caseRow(2, 'AC')],
    },
    {
      name: 'wrong.cpp',
      tag: 'WA',
      state: 'running',
      matched: false,
      skipped: false,
      completed_tests: 1,
      total_tests: 2,
      cases: [
        caseRow(1, 'WA', {
          output_truncated: true,
          output_size: 6,
          output_total_bytes: 128,
        }),
      ],
    },
    {
      name: 'slow.cpp',
      tag: 'TL',
      state: 'running',
      matched: false,
      skipped: false,
      completed_tests: 0,
      total_tests: 2,
      cases: [],
    },
    {
      name: 'memory.cpp',
      tag: 'ML',
      state: 'queued',
      matched: false,
      skipped: false,
      completed_tests: 0,
      total_tests: 2,
      cases: [],
    },
  ];
  jobs = [row];
  return row;
}

test('All four solutions and confirmed partial results appear while the full verification is still running', async () => {
  liveVerification();
  await mount('verification?job=live-verification');
  assert.equal(host.querySelectorAll('.solution-result').length, 4);
  assert.equal(host.querySelectorAll('.case-chip').length, 3);
  const progress = host.querySelector('[aria-label="전체 풀이 검증"]');
  assert.equal(progress.value, 37);
  assert.equal(progress.max, 100);
  assert.match(
    host.querySelector('.verification-progress').textContent,
    /3 \/ 8개/,
  );
  assert.match(
    host.querySelectorAll('.solution-result')[1].textContent,
    /검증 중/,
  );
  assert.match(
    host.querySelectorAll('.solution-result')[3].textContent,
    /채점 대기/,
  );
  assert.equal(
    host.querySelectorAll('.solution-result-heading .badge.danger').length,
    0,
  );
  await act(async () => host.querySelectorAll('.case-chip')[2].click());
  await flush();
  const actual = host.querySelector('a[download="actual.partial.out"]');
  assert.equal(actual.getAttribute('href'), '/api/problems/p/blobs/actual');
  assert.ok(
    [...host.querySelectorAll('textarea')].some(
      (item) => item.value === 'Wrong\n',
    ),
  );
  assert.match(
    host.querySelector('.evidence-grid').textContent,
    /전체 128 B.*보관/,
  );
});

test('Validation failures show readable guidance instead of a code editor', async () => {
  const row = job('invalid-script', 'prepare', '작업을 완료하지 못했습니다.');
  row.status = 'failed';
  row.result.error_code = 'invalid_script';
  row.result.error =
    '생성 스크립트: 1행: 생성 명령 끝에 > 테스트번호 또는 > $를 붙여 주세요. 예: gen 100 > 1';
  jobs = [row];
  await mount('invocations?job=invalid-script');
  const notice = host.querySelector('.execution-error-message');
  assert.match(notice.textContent, /생성 스크립트를 확인해 주세요/);
  assert.match(notice.textContent, /1행.*gen 100 > 1/);
  assert.equal(notice.querySelector('textarea'), null);
  assert.doesNotMatch(notice.textContent, /400:|invalid_script/);
});

test('Unexpected execution failures retain their diagnostic log', async () => {
  const row = job('runtime-error', 'prepare', '작업을 완료하지 못했습니다.');
  row.status = 'failed';
  row.result.error = 'RuntimeError: worker connection lost\nretry later';
  jobs = [row];
  await mount('invocations?job=runtime-error');
  assert.equal(host.querySelector('.execution-error-message'), null);
  assert.ok(
    [...host.querySelectorAll('textarea')].some(
      (node) => node.value === row.result.error,
    ),
  );
});

test('execution results show live verification progress and individual solution results without changing tabs', async () => {
  liveVerification();
  await mount('invocations?job=live-verification');
  assert.equal(host.querySelectorAll('.solution-result').length, 4);
  assert.equal(host.querySelectorAll('.case-chip').length, 3);
  assert.equal(host.querySelector('[aria-label="전체 풀이 검증"]').value, 37);
  assert.equal(host.querySelector('.verification-launcher'), null);
  assert.equal(
    host.querySelector('#location').textContent,
    '/problems/p/invocations?job=live-verification',
  );
  assert.deepEqual(requests, []);
});

test('Polling adds later solution outcomes without waiting for the first solution or reopening the page', async () => {
  const row = liveVerification();
  let poll;
  const previous = window.setTimeout;
  window.setTimeout = (callback, delay, ...args) => {
    if (delay === 1800) {
      poll = callback;
      return 999999;
    }
    return previous.call(window, callback, delay, ...args);
  };
  try {
    await mount('verification?job=live-verification');
    assert.equal(typeof poll, 'function');
    const panels = host.querySelectorAll('details.solution-result');
    assert.equal(panels.length, 4);
    await act(() => panels[0].querySelector('summary').click());
    assert.equal(panels[0].open, false);
    assert.equal(panels[1].open, true);
    row.result.solutions[2].cases.push({
      ...row.result.solutions[1].cases[0],
      verdict: 'TLE',
    });
    row.result.solutions[2].completed_tests = 1;
    row.result.verification_progress = {
      ...row.result.verification_progress,
      current: 4,
      percent: 50,
    };
    await act(async () => poll());
    await flush();
    const liveProgress = host.querySelector('[aria-label="전체 풀이 검증"]');
    assert.equal(liveProgress.getAttribute('aria-valuenow'), '50');
    assert.ok(liveProgress.value >= 37 && liveProgress.value <= 50);
    await act(
      async () => new Promise((resolve) => window.setTimeout(resolve, 470)),
    );
    assert.equal(liveProgress.value, 50);
    assert.match(
      host.querySelectorAll('.solution-result')[2].textContent,
      /TLE/,
    );
    assert.equal(host.querySelectorAll('.solution-result').length, 4);
    assert.equal(
      host.querySelectorAll('details.solution-result')[0].open,
      false,
    );
    assert.equal(
      host.querySelectorAll('details.solution-result')[1].open,
      true,
    );
    await act(() => panels[0].querySelector('summary').click());
    assert.equal(panels[0].open, true);
  } finally {
    window.setTimeout = previous;
  }
});

test('judge agent summaries show only maximum time and memory without nested disclosure cards', async () => {
  const row = liveVerification('completed');
  row.result.solutions[0].judge_runs = [
    {
      id: 'judge-one',
      testset: 'tests',
      status: 'wrong_answer',
      node_name: 'zoj-judge-agent-04',
      agent_version: '0.2.23',
      testcase_count: 120,
      runtime_ms: 66,
      memory_kb: 5440,
      failed_testcase_order: 13,
      compile_message: null,
      judge_message: 'Raw verdict text',
    },
    {
      id: 'judge-two',
      testset: 'extra',
      status: 'system_error',
      node_name: null,
      agent_version: null,
      testcase_count: 3,
      runtime_ms: null,
      memory_kb: null,
      failed_testcase_order: null,
      compile_message: 'Compiler diagnostic',
      judge_message: null,
    },
  ];
  await mount('verification?job=live-verification');
  const summary = host.querySelector('.solution-judge-summary');
  assert.equal(summary.querySelectorAll('details').length, 0);
  assert.match(
    summary.querySelector('.solution-judge-agent').textContent,
    /120개 테스트/,
  );
  const records = summary.querySelectorAll('.solution-judge-run');
  assert.deepEqual(
    [...records[0].querySelectorAll('dt')].map((el) => el.textContent),
    ['최대 실행 시간', '최대 메모리'],
  );
  assert.match(records[0].textContent, /66ms/);
  assert.equal(records[0].querySelector('.badge'), null);
  assert.doesNotMatch(summary.textContent, /실패 #13|Raw verdict text/);
  assert.deepEqual(
    [...records[1].querySelectorAll('dd')].map((el) => el.textContent),
    ['미제공', '미제공'],
  );
  assert.match(
    records[1].querySelector('.solution-judge-message').textContent,
    /Compiler diagnostic/,
  );
});

for (const kind of ['verify', 'package']) {
  test(`${kind} retains a measured zero score without agent evidence`, async () => {
    const row = job('zero-score', kind, '풀이 검증 완료');
    row.result.solutions = [
      {
        name: 'wrong.py',
        tag: 'WA',
        matched: true,
        skipped: false,
        cases: [],
        total_score: 0,
        score_scope_complete: true,
        judge_runs: [],
      },
    ];
    jobs = [row];
    await mount('invocations?job=zero-score');
    const panel = host.querySelector('.solution-result');
    const score = panel.querySelector('[aria-label="점수 요약"]');
    assert.ok(score, 'A measured zero remains visible without judge records');
    assert.equal(score.querySelector('dt').textContent, '총점');
    assert.equal(score.querySelector('dd').textContent, '0점');
    assert.equal(panel.querySelector('.solution-judge-run'), null);
    assert.doesNotMatch(panel.textContent, /미확정|채점 노드 정보 없음/);
    assert.deepEqual(requests, []);
  });
}

test('partial verification preserves unknown totals and explains blocked and incomplete groups', async () => {
  const row = job('partial-score', 'verify', '선택 테스트 검증 완료');
  row.result.solutions = [
    {
      name: 'partial.py',
      tag: 'PA',
      matched: true,
      skipped: false,
      cases: [],
      total_score: null,
      score_scope_complete: false,
      complete: true,
      groups: [
        {
          testset: 'tests',
          name: '작은 입력',
          score: 30,
          passed: true,
          blocked: false,
          complete: true,
          policy: 'COMPLETE_GROUP',
        },
        {
          testset: 'tests',
          name: '의존 그룹',
          score: 0,
          passed: false,
          blocked: true,
          complete: true,
          policy: 'COMPLETE_GROUP',
        },
        {
          testset: 'tests',
          name: '아직 덜 실행한 그룹',
          score: 0,
          passed: false,
          blocked: false,
          complete: false,
          policy: 'COMPLETE_GROUP',
        },
      ],
    },
  ];
  jobs = [row];
  await mount('invocations?job=partial-score');
  const score = host.querySelector('[aria-label="점수 요약"]');
  assert.equal(score.querySelector('dd').textContent, '미확정');
  assert.match(score.textContent, /세트 전체 점수는 계산하지 않았습니다/);
  const groups = [...score.querySelectorAll('li')];
  assert.equal(groups.length, 3);
  assert.match(groups[0].textContent, /작은 입력30점/);
  assert.match(groups[1].textContent, /의존 그룹 미통과/);
  assert.match(groups[2].textContent, /전체 실행 필요/);
  assert.doesNotMatch(score.textContent, /총점0점|총점30점/);
  assert.equal(score.querySelector('.solution-judge-agent'), null);
});

test('multi-set results keep duplicate group names and agent evidence inside the same summary', async () => {
  const row = job('multi-set-score', 'verify', '모든 세트 검증 완료');
  const group = {
    name: '작은 입력',
    score: 30,
    passed: true,
    blocked: false,
    complete: true,
    policy: 'COMPLETE_GROUP',
  };
  row.result.solutions = [
    {
      name: 'main.py',
      tag: 'MA',
      matched: true,
      skipped: false,
      cases: [],
      total_score: 60,
      score_scope_complete: true,
      groups: [
        { ...group, testset: '예선' },
        { ...group, testset: '본선' },
      ],
      judge_runs: [
        {
          id: 'judge-multi',
          testset: '예선',
          status: 'accepted',
          node_name: 'zoj-agent-01',
          agent_version: '0.3.0',
          testcase_count: 10,
          runtime_ms: 0,
          memory_kb: 0,
          compile_message: null,
          judge_message: null,
        },
      ],
    },
  ];
  jobs = [row];
  await mount('invocations?job=multi-set-score');
  const panel = host.querySelector('.solution-result');
  const summary = panel.querySelector('.solution-judge-summary');
  const score = summary.querySelector('[aria-label="점수 요약"]');
  assert.equal(score.querySelector('dd').textContent, '60점');
  const groups = [...score.querySelectorAll('li')];
  assert.equal(groups.length, 2);
  assert.match(groups[0].textContent, /작은 입력.*예선/);
  assert.match(groups[1].textContent, /작은 입력.*본선/);
  assert.ok(summary.contains(panel.querySelector('.solution-judge-agent')));
  assert.doesNotMatch(summary.textContent, /zoj-agent-01|v0.3.0/);
  assert.match(
    summary.querySelector('.solution-judge-metrics').textContent,
    /0ms/,
  );
  assert.equal(panel.querySelectorAll('[aria-label="점수 요약"]').length, 1);
  assert.equal(
    panel.querySelector('.solution-result-body > .inline-tags'),
    null,
  );
});

test('Cancelled verification preserves the real percentage and labels pending solutions as interrupted', async () => {
  liveVerification('cancelled');
  await mount('verification?job=live-verification');
  assert.equal(host.querySelector('[aria-label="전체 풀이 검증"]').value, 37);
  assert.match(
    host.querySelector('.verification-progress').textContent,
    /검증 중단/,
  );
  assert.match(
    host.querySelectorAll('.solution-result')[1].textContent,
    /검증 중단/,
  );
});

test('selected test preparation requests only the chosen indices and operation', async () => {
  state.document.testsets.tests.script = '';
  state.document.testsets.tests.tests = {
    one: {
      index: 1,
      input_sha: 'input',
      answer_sha: 'answer',
      command: '',
      description: 'one',
      group: '',
      sample: false,
      points: 0,
    },
  };
  await mount('tests');
  await act(() => host.querySelector('[aria-label="테스트 1 선택"]').click());
  await click('선택 정답만 재생성');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.kind, 'prepare');
  assert.deepEqual(requests[0].body.options.test_indices, [1]);
  assert.equal(requests[0].body.options.prepare_mode, 'answers');
});

function validatorResult(status = 'completed', rows = []) {
  const result = job(
    'validator-feedback',
    'validator-tests',
    '구성요소 자체 테스트 완료',
  );
  result.status = status;
  result.result.unit_tests = rows;
  result.result.verified = rows.length > 0 && rows.every((row) => row.matched);
  jobs.unshift(result);
  return result;
}

test('validator self-tests explain that rejecting invalid input is a passing result', async () => {
  validatorResult('completed', [
    {
      id: 'good',
      expected: 'VALID',
      actual: 'VALID',
      matched: true,
      comment: '',
    },
    {
      id: 'bad',
      expected: 'INVALID',
      actual: 'INVALID',
      matched: true,
      comment: 'n must be positive',
    },
  ]);
  await mount('invocations?job=validator-feedback');
  const feedback = host.querySelector('.validation-results');
  assert.match(feedback.textContent, /2개 테스트가 모두 예상대로 동작/);
  assert.match(feedback.textContent, /입력 허용/);
  assert.match(feedback.textContent, /입력 거부/);
  assert.match(feedback.textContent, /조건을 위반한 입력을 올바르게 거부/);
  assert.match(
    feedback.querySelector('.validation-totals').textContent,
    /전체 2개.*예상대로 동작 2개.*예상과 다름 0개/,
  );
  assert.match(
    feedback.querySelector('.validation-diagnostic').textContent,
    /n must be positive/,
  );
  assert.ok(feedback.querySelector('.verification-summary.passed'));
});

test('validator mismatches explain both rejecting valid inputs and accepting invalid inputs', async () => {
  validatorResult('completed', [
    {
      id: 'good',
      expected: 'VALID',
      actual: 'INVALID',
      matched: false,
      comment: '',
    },
    {
      id: 'bad',
      expected: 'INVALID',
      actual: 'VALID',
      matched: false,
      comment: '',
    },
  ]);
  await mount('invocations?job=validator-feedback');
  const feedback = host.querySelector('.validation-results');
  assert.match(feedback.textContent, /예상과 다른 검사 결과/);
  assert.match(feedback.textContent, /정상 입력을 거부했습니다/);
  assert.match(feedback.textContent, /조건을 위반한 입력을 허용했습니다/);
  assert.match(
    feedback.querySelector('.validation-totals').textContent,
    /예상과 다름 2개/,
  );
  assert.equal(feedback.querySelectorAll('.badge.danger').length, 2);
  assert.equal(feedback.querySelector('.passed'), null);
});

test('validator EOLN feedback explains newline repair and links to this problem self-tests', async () => {
  validatorResult('completed', [
    {
      id: 'line-format',
      expected: 'VALID',
      actual: 'INVALID',
      matched: false,
      comment: 'FAIL Expected EOLN (stdin, line 1)',
    },
  ]);
  await mount('invocations?job=validator-feedback');
  const feedback = host.querySelector('.validation-results');
  assert.match(feedback.textContent, /입력의 줄바꿈 형식을 확인하세요/);
  assert.match(feedback.textContent, /CRLF\/LF 표시와 마지막 줄바꿈/);
  assert.match(feedback.textContent, /해당 줄의 값 개수와 공백도 확인/);
  const link = [...feedback.querySelectorAll('a')].find(
    (item) => item.textContent === 'Validator 자체 테스트를 열어 확인',
  );
  assert.ok(link);
  assert.equal(link.getAttribute('href'), '/problems/p/validator');
  assert.deepEqual(requests, []);
});

test('an intentionally invalid newline test does not suggest repairing a passing case', async () => {
  validatorResult('completed', [
    {
      id: 'intentional-missing-newline',
      expected: 'INVALID',
      actual: 'INVALID',
      matched: true,
      comment: 'FAIL Expected EOLN (stdin, line 1)',
    },
  ]);
  await mount('invocations?job=validator-feedback');
  const feedback = host.querySelector('.validation-results');
  assert.match(feedback.textContent, /모두 예상대로 동작/);
  assert.doesNotMatch(feedback.textContent, /입력의 줄바꿈 형식을 확인하세요/);
  assert.equal(feedback.querySelector('a[href="/problems/p/validator"]'), null);
});

test('checker EOLN feedback for OK and WRONG_ANSWER does not suggest editing Validator self-tests', async () => {
  const result = job(
    'checker-feedback',
    'checker-tests',
    'Checker 자체 테스트',
  );
  result.result.unit_tests = ['OK', 'WRONG_ANSWER'].map((expected) => ({
    id: expected,
    expected,
    actual: 'CRASHED',
    matched: false,
    comment: 'FAIL Expected EOLN (output, line 1)',
  }));
  jobs.unshift(result);
  await mount('invocations?job=checker-feedback');
  const feedback = host.querySelector('.validation-results');
  assert.match(feedback.textContent, /Expected EOLN/);
  assert.doesNotMatch(feedback.textContent, /입력의 줄바꿈 형식을 확인하세요/);
  assert.equal(feedback.querySelector('a[href="/problems/p/validator"]'), null);
});

for (const status of ['running', 'cancelled', 'failed']) {
  test(`${status} validation with passing partial evidence never claims all tests passed`, async () => {
    const result = validatorResult(status, [
      {
        id: 'first',
        expected: 'VALID',
        actual: 'VALID',
        matched: true,
        comment: '',
      },
    ]);
    if (status === 'failed') result.result.error = 'Validator 컴파일 실패';
    await mount('invocations?job=validator-feedback');
    const feedback = host.querySelector('.validation-results');
    assert.equal(feedback.querySelector('.passed'), null);
    assert.doesNotMatch(feedback.textContent, /모두 예상대로/);
    assert.match(
      feedback.querySelector('.validation-totals').textContent,
      /확인된 결과 1개/,
    );
    if (status === 'failed')
      assert.match(
        feedback.querySelector('.validation-message').textContent,
        /컴파일 실패/,
      );
  });
}

test('an empty saved validator result is unknown even when the saved verified flag is true', async () => {
  const result = validatorResult();
  result.result.verified = true;
  await mount('invocations?job=validator-feedback');
  const feedback = host.querySelector('.validation-results');
  assert.match(feedback.textContent, /확인할 수 있는 검사 결과가 없습니다/);
  assert.equal(feedback.querySelector('.passed'), null);
});

test('validator runtime errors remain distinct from an invalid input verdict', async () => {
  validatorResult('completed', [
    {
      id: 'crash',
      expected: 'VALID',
      actual: 'CRASHED',
      matched: false,
      comment: '<script>failure</script>',
    },
  ]);
  await mount('invocations?job=validator-feedback');
  const feedback = host.querySelector('.validation-results');
  assert.match(feedback.textContent, /프로그램 실행 오류/);
  assert.doesNotMatch(feedback.textContent, /입력 거부/);
  assert.equal(feedback.querySelector('script'), null);
  assert.match(
    feedback.querySelector('.validation-message').textContent,
    /<script>failure<\/script>/,
  );
});

test('validation totals include every page and retain the late mismatching case', async () => {
  validatorResult(
    'completed',
    Array.from({ length: 24 }, (_, index) => ({
      id: `case-${index}`,
      expected: 'INVALID',
      actual: index === 23 ? 'VALID' : 'INVALID',
      matched: index !== 23,
      comment: '',
    })),
  );
  await mount('invocations?job=validator-feedback');
  const feedback = host.querySelector('.validation-results');
  assert.equal(feedback.querySelectorAll('tbody tr').length, 20);
  assert.match(
    feedback.querySelector('.validation-totals').textContent,
    /전체 24개.*예상대로 동작 23개.*예상과 다름 1개/,
  );
  await act(() =>
    feedback
      .querySelector('[aria-label="자체 테스트 결과 다음 페이지"]')
      .click(),
  );
  await flush();
  assert.equal(feedback.querySelectorAll('tbody tr').length, 4);
  assert.match(feedback.textContent, /조건을 위반한 입력을 허용했습니다/);
});

test('input-only checks show their validator verdicts without claiming answer generation', async () => {
  const result = job('input-feedback', 'prepare', '테스트 자료 준비 완료');
  result.options.prepare_mode = 'inputs';
  result.result.testsets = {
    tests: [
      {
        index: 1,
        input_sha: 'input',
        answer_sha: 'old-answer',
        validator: 'VALID',
      },
    ],
  };
  jobs.unshift(result);
  await mount('invocations?job=input-feedback');
  const detail = host.querySelector('.execution-detail');
  assert.match(
    detail.querySelector('.validation-results').textContent,
    /입력 1개가 검사에 통과/,
  );
  assert.match(
    detail.querySelector('.result-action').textContent,
    /1개 입력 검사 완료/,
  );
  assert.doesNotMatch(
    detail.querySelector('.result-action').textContent,
    /정답 생성 완료/,
  );
  assert.ok(detail.querySelector('[aria-label="검사한 입력 미리보기"]'));
  assert.equal(detail.querySelector('.result-action .actions'), null);
  assert.match(
    detail.querySelector('.check-only-notice').textContent,
    /검사 전용 실행/,
  );
  assert.doesNotMatch(host.querySelector('.job-row').textContent, /미반영/);
  assert.equal(detail.querySelector('[aria-label="정답 미리보기"]'), null);
});

for (const mode of ['inputs', 'validate']) {
  test(`${mode} checks have no apply/discard actions while retaining input previews`, async () => {
    const result = job('check-only', 'prepare', '입력 검사 완료');
    result.options = {
      prepare_mode: mode,
      check_only: true,
      test_indices: [1],
    };
    result.result.testsets = {
      tests: [{ index: 1, input_sha: 'input', validator: 'VALID' }],
    };
    jobs = [result];
    await mount('invocations?job=check-only');
    const detail = host.querySelector('.execution-detail');
    assert.equal(detail.querySelector('.result-action .actions'), null);
    assert.ok(detail.querySelector('[aria-label="검사한 입력 미리보기"]'));
    assert.match(
      detail.textContent,
      /등록 테스트와 생성 스크립트는 변경하지 않습니다/,
    );
    assert.doesNotMatch(host.querySelector('.job-row').textContent, /미반영/);
    assert.deepEqual(requests, []);
  });
}

for (const options of [
  { prepare_mode: 'inputs', test_indices: [1] },
  { prepare_mode: 'inputs', check_only: false, test_indices: [] },
  { prepare_mode: 'full' },
  { prepare_mode: 'answers' },
]) {
  test(`generation preserves apply/discard actions: ${JSON.stringify(options)}`, async () => {
    const result = job('generation', 'prepare', '생성 완료');
    result.options = options;
    result.result.testsets = {
      tests: [
        {
          index: 1,
          input_sha: 'input',
          answer_sha: 'answer',
          validator: 'VALID',
        },
      ],
    };
    jobs = [result];
    await mount('invocations?job=generation');
    const actions = host.querySelector('.result-action .actions');
    assert.match(actions.textContent, /작업 사본에 반영/);
    assert.match(actions.textContent, /반영하지 않고 버리기/);
    assert.equal(host.querySelector('.check-only-notice'), null);
    assert.deepEqual(requests, []);
  });
}

test('a failed input check shows the exact failing set and test without claiming success from prior sets', async () => {
  const result = job(
    'input-feedback',
    'prepare',
    '작업을 완료하지 못했습니다.',
  );
  result.status = 'failed';
  result.result.prepare_mode = 'inputs';
  result.result.testsets = {
    samples: [{ index: 1, input_sha: 'input', validator: 'VALID' }],
  };
  result.result.error = 'tests #7: 입력 조건 위반\nn must be positive';
  jobs.unshift(result);
  await mount('invocations?job=input-feedback');
  const feedback = host.querySelector('.validation-results');
  assert.equal(
    host.querySelector('.execution-detail').firstElementChild,
    host.querySelector('.execution-source-summary'),
  );
  assert.match(feedback.textContent, /입력 조건을 위반한 테스트가 있습니다/);
  assert.match(
    feedback.querySelector('.validation-message').textContent,
    /tests #7: 입력 조건 위반/,
  );
  assert.equal(feedback.querySelector('.passed'), null);
});

for (const allSets of [false, true]) {
  test(`test generation uses the shared ${allSets ? 'all-set' : 'current-set'} scope and retains generation-only auto apply`, async () => {
    await mount('tests');
    const sets = host.querySelector('[aria-label="테스트 세트 선택"]');
    const editor = host.querySelector('[aria-label="생성 스크립트 편집"]');
    const controls = host.querySelector('[aria-label="테스트 실행 설정"]');
    assert.ok(
      sets.compareDocumentPosition(editor) &
        window.Node.DOCUMENT_POSITION_FOLLOWING,
    );
    assert.ok(
      editor.compareDocumentPosition(controls) &
        window.Node.DOCUMENT_POSITION_FOLLOWING,
    );
    assert.ok(controls.querySelector('.generation-auto-apply'));
    assert.ok(controls.querySelector('.button.primary'));
    assert.match(controls.textContent, /전체 테스트 검사/);
    assert.equal(
      host.querySelector(
        '.workspace-content > .section-stack > .section-heading .button.primary',
      ),
      null,
    );
    const extra = [...sets.querySelectorAll('button')].find((el) =>
      el.textContent.startsWith('extra'),
    );
    await act(() => extra.click());
    assert.equal(extra.getAttribute('aria-pressed'), 'true');
    assert.ok(host.querySelector('[aria-label="extra · 생성 스크립트"]'));
    await act(() =>
      controls.querySelector('.generation-auto-apply input').click(),
    );
    if (allSets) await setControl('실행 범위', 'all');
    await click('입력·정답 생성');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].body.options.testset, 'extra');
    assert.equal(requests[0].body.options.all_testsets, allSets);
    assert.equal(requests[0].body.options.prepare_mode, 'full');
    assert.equal(requests[0].body.options.auto_apply, true);
    assert.match(
      host.querySelector('#location').textContent,
      /invocations\?job=new-prepare/,
    );
  });
}

test('the single-set layout and read-only access keep execution permissions intact', async () => {
  delete state.document.testsets.extra;
  state.problem.role = 'READ';
  await mount('tests');
  const scope = host.querySelector('[aria-label="테스트 실행 설정"] select');
  assert.equal(scope.options.length, 1);
  assert.equal(scope.value, 'current');
  assert.equal(
    host.querySelector('[aria-label="tests · 생성 스크립트"]').readOnly,
    true,
  );
  for (const button of host.querySelectorAll('.test-execution-panel button'))
    assert.ok(button.disabled);
  assert.ok(host.querySelector('[aria-label="새 테스트 세트 이름"]').disabled);
  assert.deepEqual(requests, []);
});

for (const status of [
  'queued',
  'running',
  'completed',
  'failed',
  'cancelled',
]) {
  test(`request metadata stays first for ${status} input checks before validation feedback`, async () => {
    const result = job('metadata-first', 'prepare', '입력 검사');
    result.status = status;
    result.options.prepare_mode = 'inputs';
    result.requester = {
      id: 'author',
      display_name: '테스트 작성자',
      handle: 'author',
    };
    result.result.testsets = {
      tests: [{ index: 1, validator: 'VALID', input_sha: 'input' }],
    };
    jobs = [result];
    await mount('invocations?job=metadata-first');
    const detail = host.querySelector('.execution-detail');
    assert.equal(
      detail.firstElementChild.getAttribute('aria-label'),
      '실행 자료와 요청자',
    );
    assert.equal(
      detail.querySelectorAll('.execution-source-summary').length,
      1,
    );
    assert.deepEqual(
      [...detail.firstElementChild.querySelectorAll('dt')].map(
        (el) => el.textContent,
      ),
      ['요청자', '작업', '자료 기준', '요청 시각'],
    );
    assert.match(detail.firstElementChild.textContent, /author.*입력 검사/);
    assert.ok(detail.querySelector('.validation-results'));
  });
}

for (const allSets of [false, true]) {
  test(`whole input check saves the script and checks ${allSets ? 'all sets' : 'the current set'} without generating answers or auto-applying`, async () => {
    saveEnabled = true;
    state.document.solutions = {};
    await mount('tests');
    await act(() => {
      const input = host.querySelector('[aria-label="tests · 생성 스크립트"]');
      Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value',
      ).set.call(input, 'gen 10 > $');
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    const auto = host.querySelector('.generation-auto-apply input');
    await act(() => auto.click());
    if (allSets) await setControl('실행 범위', 'all');
    await click('전체 테스트 검사');
    assert.equal(requests.length, 2);
    assert.equal(requests[0].url, '/problems/p/working-copy');
    assert.equal(requests[0].body.document.testsets.tests.script, 'gen 10 > $');
    const request = requests[1].body;
    assert.equal(request.kind, 'prepare');
    assert.equal(request.version, state.version);
    assert.equal(request.options.testset, 'tests');
    assert.equal(request.options.all_testsets, allSets);
    assert.equal(request.options.prepare_mode, 'inputs');
    assert.equal(request.options.auto_apply, false);
    assert.equal(request.options.test_indices, undefined);
    assert.match(request.options.name, /입력 생성·검사/);
    assert.equal(
      host.querySelector('#location').textContent,
      '/problems/p/invocations?job=new-prepare',
    );
  });
}
for (const [tab, button, kind] of [
  ['tests', '입력·정답 생성', 'prepare'],
  ['validator', '테스트 실행', 'validator-tests'],
  ['checker', '테스트 실행', 'checker-tests'],
  ['statements', 'HTML · PDF 렌더링', 'render'],
]) {
  test(
    tab +
      ' request automatically opens that saved execution without another click',
    async () => {
      await mount(tab);
      await click(button);
      assert.equal(
        host.querySelector('#location').textContent,
        '/problems/p/invocations?job=new-' + kind,
      );
      assert.ok(host.textContent.includes('방금 요청한 ' + kind + ' 결과'));
      assert.equal(
        host
          .querySelector('.job-row[aria-pressed="true"]')
          ?.textContent.includes('방금 요청한'),
        true,
      );
      assert.equal(requests.length, 1);
      assert.equal(requests[0].body.kind, kind);
      assert.equal(host.querySelector('.execution-launcher'), null);
      assert.ok(host.querySelector('.execution-history'));
    },
  );
}
test('changing job URLs preserves query options, hides old actions during loading, and supports browser back', async () => {
  await mount('invocations?job=old&view=team');
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /이전 입력·정답 결과/,
  );
  let resolve;
  detailGate = {
    id: 'latest',
    promise: new Promise((r) => {
      resolve = r;
    }),
  };
  const row = [...host.querySelectorAll('.job-row')].find((el) =>
    el.textContent.includes('다른 최신 검증 결과'),
  );
  await act(async () => row.click());
  await flush();
  assert.match(
    host.querySelector('#location').textContent,
    /job=latest&view=team/,
  );
  assert.doesNotMatch(
    host.querySelector('.execution-detail').textContent,
    /이전 입력·정답 결과|작업 사본에 반영/,
  );
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /불러오는 중/,
  );
  await act(() => resolve(jobs[0]));
  await flush();
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /다른 최신 검증 결과/,
  );
  await click('뒤로 이동');
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /이전 입력·정답 결과/,
  );
  assert.deepEqual(requests, []);
});
test('viewing a failed record keeps its error visible and never starts a new execution', async () => {
  jobs[0] = {
    ...jobs[0],
    status: 'failed',
    result: { summary: 'Validator 입력 조건 불일치' },
  };
  await mount('invocations?job=latest');
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /Validator 입력 조건 불일치/,
  );
  assert.deepEqual(requests, []);
});
test('explicit verification starts once with the chosen testset and environment', async () => {
  await mount('verification');
  assert.ok(host.querySelector('.verification-launcher'));
  assert.equal(host.querySelector('.execution-launcher'), null);
  await selectSets('검증 테스트 세트', ['extra']);
  await click('전체 풀이 검증 시작');
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].body.options, {
    name: '',
    note: '',
    snapshot: 'working_copy',
    test_indices: [],
    solutions: [],
    testset: 'extra',
    testsets: ['extra'],
    verify: true,
    force_prepare: false,
  });
  assert.match(host.querySelector('#location').textContent, /job=new-verify/);
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /방금 요청한 verify 결과/,
  );
});
test('verification can explicitly bypass preparation reuse without reusing a judge result', async () => {
  await mount('verification');
  const options = host.querySelector('.invocation-preparation-options');
  assert.equal(options.open, false);
  const checkbox = options.querySelector('input[type="checkbox"]');
  assert.equal(checkbox.checked, false);
  await act(() => checkbox.click());
  await click('전체 풀이 검증 시작');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.options.force_prepare, true);
  assert.equal(requests[0].body.reuse, false);
});

test('all testsets is opt-in and clears single-set ranges before verification', async () => {
  await mount('verification');
  const field = (label) =>
    [...host.querySelectorAll('.invocation-controls label')]
      .find((el) => el.textContent.startsWith(label))
      .querySelector('select,input');
  assert.equal(
    host.querySelector('input[aria-label="검증 테스트 세트: tests"]').checked,
    true,
  );
  await setControl('테스트 범위', 'range');
  await setControl('테스트 번호·범위', '1-3');
  await selectSets('검증 테스트 세트', ['tests', 'extra']);
  assert.equal(field('테스트 범위').disabled, true);
  assert.equal(field('테스트 범위').value, 'all');
  assert.match(
    host.querySelector('.invocation-controls').textContent,
    /포함할 세트: tests, extra/,
  );
  assert.deepEqual(requests, []);
  await click('전체 풀이 검증 시작');
  const options = requests[0].body.options;
  assert.deepEqual(options.testsets, ['tests', 'extra']);
  assert.equal(options.testset, 'tests');
  assert.deepEqual(options.test_indices, []);
  assert.equal(requests[0].body.reuse, false);
});

test('switching back to one set restores individual test selection', async () => {
  await mount('verification');
  await selectSets('검증 테스트 세트', ['tests', 'extra']);
  await selectSets('검증 테스트 세트', ['extra']);
  const range = [...host.querySelectorAll('.invocation-controls label')]
    .find((el) => el.textContent.startsWith('테스트 범위'))
    .querySelector('select');
  assert.equal(range.disabled, false);
  await click('전체 풀이 검증 시작');
  assert.equal(requests[0].body.options.testset, 'extra');
  assert.equal(requests[0].body.options.all_testsets, undefined);
});

test('full verification keeps temporary code in the separate single-verification tab', async () => {
  state.problem.role = 'READ';
  state.problem.reviewer = true;
  await mount('verification');
  assert.equal(
    host.querySelector('textarea[aria-label="임시 검수 코드"]'),
    null,
  );
  assert.equal(host.querySelector('.invocation-review-code'), null);
  assert.ok(host.querySelector('a[href="/problems/p/verification-single"]'));
  assert.deepEqual(requests, []);
});

test('stored all-set verification displays its scope and per-set progress', async () => {
  const row = liveVerification();
  row.result.scope = {
    all_testsets: true,
    testset: 'tests',
    testsets: ['tests', 'samples', 'empty'],
    testset_counts: { tests: 2, samples: 2, empty: 0 },
    solutions: ['main.py', 'wrong.py'],
    test_indices: [],
    test_count: 4,
  };
  row.result.verification_progress.testsets = {
    tests: { current: 1, total: 4, percent: 25 },
    samples: { current: 2, total: 4, percent: 50 },
    empty: { current: 0, total: 0, percent: 0 },
  };
  row.result.solutions[0].cases[1].testset = 'samples';
  row.result.solutions[0].cases[1].index = 1;
  await mount('verification?job=live-verification');
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /전체 세트 \(tests, samples, empty\).*테스트 4개/,
  );
  const sets = [...host.querySelectorAll('.verification-testsets li')];
  assert.equal(sets.length, 3);
  assert.match(sets[0].textContent, /tests1 \/ 4 · 25%/);
  assert.match(sets[1].textContent, /samples2 \/ 4 · 50%/);
  assert.match(sets[2].textContent, /empty실행 대상 없음/);
  const solution = host.querySelector('.solution-result');
  assert.deepEqual(
    [...solution.querySelectorAll('.solution-testset-cases h4')].map(
      (el) => el.textContent,
    ),
    ['tests', 'samples'],
  );
  const chips = [...solution.querySelectorAll('.case-chip')];
  assert.equal(chips.length, 2);
  assert.match(chips[0].title, /tests · #1/);
  assert.match(chips[1].title, /samples · #1/);
  await act(() => chips[1].click());
  await flush();
  assert.match(host.querySelector('dialog').textContent, /samples · 테스트 #1/);
  assert.deepEqual(requests, []);
});

test('legacy judging progress retains its meaning and cache details collapse by default', async () => {
  const row = liveVerification();
  row.result.preparation_cache = {
    enabled: true,
    reused: {
      input: 120,
      validator: 120,
      answer: 120,
      checker: 120,
      sample: 0,
    },
    executed: { input: 0, validator: 0, answer: 0, checker: 0, sample: 0 },
  };
  await mount('verification?job=live-verification');
  const summary = host.querySelector('.preparation-summary');
  assert.equal(summary.open, false);
  assert.match(
    summary.querySelector('summary').textContent,
    /480개 단계 재사용 · 0개 단계 실행/,
  );
  assert.match(summary.textContent, /판정·시간·메모리를 재사용하지 않습니다/);
  assert.equal(host.querySelector('[aria-label="전체 풀이 검증"]').value, 37);
});

function preparationVerification(status = 'running', phase = 'preparing') {
  const row = liveVerification(status);
  row.result.verification_progress = {
    phase,
    current: 4,
    total: 18,
    percent: 22,
    completed_solutions: 0,
    total_solutions: 4,
    preparation: {
      current: 4,
      total: 10,
      percent: 40,
      stages: {
        input: { current: 2, total: 2, percent: 100 },
        validator: { current: 1, total: 2, percent: 50 },
        answer: { current: 1, total: 2, percent: 50 },
        checker: { current: 0, total: 2, percent: 0 },
        sample: { current: 0, total: 0, percent: 0 },
        ready: { current: 0, total: 2, percent: 0 },
      },
    },
    judging: { current: 0, total: 8, percent: 0 },
  };
  for (const solution of row.result.solutions) {
    solution.state = 'queued';
    solution.cases = [];
    solution.completed_tests = 0;
    solution.matched = false;
  }
  return row;
}

test('overall verification includes preparation before any contestant verdict exists', async () => {
  preparationVerification();
  await mount('invocations?job=live-verification');
  const panel = host.querySelector('.verification-progress');
  assert.match(panel.textContent, /테스트 자료 준비 중.*22%/);
  assert.match(panel.textContent, /테스트 준비4 \/ 10단계.*풀이 판정0 \/ 8건/);
  assert.match(panel.textContent, /전체 처리 4 \/ 18개/);
  assert.equal(panel.querySelector('[aria-label="전체 풀이 검증"]').value, 22);
  assert.equal(panel.querySelector('[aria-label="테스트 준비"]').value, 4);
  assert.equal(panel.querySelector('[aria-label="테스트 준비"]').max, 10);
  assert.equal(panel.querySelector('[aria-label="풀이 판정"]').value, 0);
  const stages = panel.querySelector('.verification-preparation-stages');
  assert.match(
    stages.textContent,
    /입력 확인 2 \/ 2.*Validator 검사 1 \/ 2.*정답 준비 1 \/ 2.*중복 확인·저장 0 \/ 2/,
  );
  assert.doesNotMatch(stages.textContent, /지문 예제/);
  assert.match(panel.textContent, /재사용한 준비 결과도 포함/);
  assert.match(panel.textContent, /소요 시간의 비율과는 다릅니다/);
  assert.doesNotMatch(
    panel.textContent,
    /실행 대상 풀이 × 테스트 중 실제 판정이 저장된 비율/,
  );
  assert.equal(host.querySelectorAll('.case-chip').length, 0);
  assert.ok(
    [...host.querySelectorAll('.solution-run-progress progress')].every(
      (el) => el.value === 0,
    ),
  );
});

test('judging continues from preparation and keeps per-solution progress independent', async () => {
  const row = preparationVerification('running', 'judging');
  const progress = row.result.verification_progress;
  progress.preparation.current = 10;
  progress.preparation.percent = 100;
  progress.judging = { current: 1, total: 8, percent: 12 };
  progress.current = 11;
  progress.percent = 61;
  row.result.solutions[0].state = 'running';
  row.result.solutions[0].completed_tests = 1;
  await mount('invocations?job=live-verification');
  const panel = host.querySelector('.verification-progress');
  assert.match(panel.textContent, /전체 풀이 검증 중.*61%/);
  assert.match(panel.textContent, /테스트 준비10 \/ 10단계.*풀이 판정1 \/ 8건/);
  assert.equal(
    host.querySelector('[aria-label="main.py 테스트 진행률"]').value,
    1,
  );
  assert.equal(
    host.querySelector('[aria-label="main.py 테스트 진행률"]').max,
    2,
  );
});

for (const status of ['failed', 'cancelled']) {
  test(`${status} preparation keeps only confirmed progress after opening the saved result`, async () => {
    preparationVerification(status);
    await mount('invocations?job=live-verification');
    const panel = host.querySelector('.verification-progress');
    assert.match(panel.textContent, /전체 풀이 검증 중단.*22%/);
    assert.match(
      panel.textContent,
      /테스트 준비4 \/ 10단계.*풀이 판정0 \/ 8건/,
    );
    assert.doesNotMatch(panel.textContent, /100%/);
  });
}

test('completed work with a compile error retains unjudged testcase gaps', async () => {
  const row = preparationVerification('completed', 'complete');
  const progress = row.result.verification_progress;
  progress.preparation.current = 10;
  progress.preparation.percent = 100;
  progress.judging = { current: 6, total: 8, percent: 75 };
  progress.current = 16;
  progress.percent = 88;
  await mount('invocations?job=live-verification');
  const panel = host.querySelector('.verification-progress');
  assert.match(panel.textContent, /전체 풀이 검증 종료.*88%/);
  assert.match(panel.textContent, /풀이 판정6 \/ 8건/);
  assert.equal(panel.querySelector('[aria-label="전체 풀이 검증"]').value, 88);
});

test('selected verification submits exact solution names and a normalized test range', async () => {
  state.document.solutions['wrong.py'] = {
    ...state.document.solutions['main.py'],
    name: 'wrong.py',
    tag: 'WA',
  };
  await mount('verification');
  const field = (label) =>
    [...host.querySelectorAll('.invocation-controls label')]
      .find((el) => el.textContent.startsWith(label))
      .querySelector('input,select,textarea');
  await act(() => {
    for (const [label, value] of [
      ['대상 풀이', 'selected'],
      ['테스트 범위', 'range'],
    ]) {
      const select = field(label);
      select.value = value;
      select.dispatchEvent(new window.Event('change', { bubbles: true }));
    }
  });
  await flush();
  await act(() => {
    const label = [
      ...host.querySelectorAll('.invocation-select-list label'),
    ].find((el) => el.textContent.includes('wrong.py'));
    label.querySelector('input').click();
    for (const [title, value] of [
      ['테스트 번호·범위', '1-3, 2, 5'],
      ['실행 이름', '경계 확인'],
    ]) {
      const input = field(title);
      Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      ).set.call(input, value);
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }
  });
  await click('선택 범위 검증 시작');
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].body.options.solutions, ['wrong.py']);
  assert.deepEqual(requests[0].body.options.test_indices, [1, 2, 3, 5]);
  assert.equal(requests[0].body.options.name, '경계 확인');
});
test('test range parsing rejects invalid bounds and deduplicates overlap', () => {
  const { parseTestIndices } = source('lib/invocationOptions.ts');
  assert.deepEqual(parseTestIndices('1-3,2,5~6', 10), [1, 2, 3, 5, 6]);
  for (const value of ['', '0', '10-2', '11', '1; rm', '2.5'])
    assert.throws(() => parseTestIndices(value, 10));
});
test('execution limits reflect the server response rather than fixed UI defaults', async () => {
  await mount('stress');
  const panel = host.querySelector('[aria-label="서버 실행 한도와 처리 현황"]');
  assert.match(panel.textContent, /73회/);
  assert.match(panel.textContent, /작업 전체 최대 10분/);
  assert.match(panel.textContent, /에디터 작업 최대 4개/);
  assert.match(
    panel.textContent,
    /자료 준비 공용 슬롯 48개 · 이 중 컴파일 최대 4개/,
  );
  assert.match(panel.textContent, /계정당 대기열최대 1,?000개/);
  assert.match(panel.textContent, /진행 중 1개 · 대기 3개/);
  assert.match(panel.textContent, /작업당 동시 2개/);
  assert.match(panel.textContent, /스트레스 시드 병렬 처리작업당 최대 5개/);
});
test('read-only users can view execution records without a launch form', async () => {
  state.problem.role = 'READ';
  await mount('invocations?job=old');
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /이전 입력·정답 결과/,
  );
  assert.equal(host.querySelector('.execution-launcher'), null);
  assert.deepEqual(requests, []);
});
test('a read-only reviewer can verify the committed revision without a working-copy save', async () => {
  state.problem.role = 'READ';
  state.problem.reviewer = true;
  await mount('verification');
  await click('전체 풀이 검증 시작');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.options.snapshot, 'committed');
  assert.equal(requests[0].body.revision, state.problem.revision);
  const generation = [
    ...host.querySelectorAll('.execution-launcher button'),
  ].find((el) => el.textContent.includes('입력·정답 생성 시작'));
  assert.equal(generation, undefined);
});
test('stress runs selected solutions against shared inputs with time and collection options', async () => {
  const main = state.document.solutions['main.py'];
  state.document.solutions['wrong.py'] = {
    ...main,
    name: 'wrong.py',
    tag: 'WA',
  };
  state.document.solutions['slow.py'] = { ...main, name: 'slow.py', tag: 'TL' };
  await mount('stress');
  const field = (label) =>
    [...host.querySelectorAll('.stress-controls label')]
      .find((el) => el.textContent.startsWith(label))
      .querySelector('input,select');
  await act(() => {
    const input = field('생성기 명령');
    Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    ).set.call(input, 'gen {seed}');
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    for (const [label, value] of [
      ['실행 기준', 'duration'],
      ['반례 발견 후', 'collect'],
    ]) {
      const select = field(label);
      select.value = value;
      select.dispatchEvent(new window.Event('change', { bubbles: true }));
    }
  });
  await flush();
  assert.equal(field('최대 반복 횟수').max, '73');
  await click('스트레스 테스트 시작');
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].body.options.candidates, [
    'wrong.py',
    'slow.py',
  ]);
  assert.equal(requests[0].body.options.duration_seconds, 30);
  assert.equal(requests[0].body.options.counterexample_limit, 5);
  assert.equal(requests[0].body.options.stop_on_first, false);
  assert.deepEqual(requests[0].body.options.counterexample_verdicts, [
    'WA',
    'TLE',
    'MLE',
    'RE',
  ]);
});
test('a rejected request shows no misleading result link', async () => {
  requestError = '실행 요청이 거부되었습니다.';
  await mount('tests');
  await click('입력·정답 생성');
  assert.match(
    host.querySelector('[role="alert"]').textContent,
    /실행 요청이 거부/,
  );
  assert.equal(host.querySelector('.notice a'), null);
  assert.equal(
    host.querySelector('#location').textContent,
    '/problems/p/tests',
  );
  assert.equal(host.querySelector('.workspace-content').disabled, false);
  requestError = null;
  await click('입력·정답 생성');
  assert.equal(requests.length, 2);
  assert.equal(
    host.querySelector('#location').textContent,
    '/problems/p/invocations?job=new-prepare',
  );
});

test('a slow submission displays progress, blocks double clicks, and opens only its accepted job', async () => {
  let resolve;
  requestGate = {
    promise: new Promise((done) => {
      resolve = done;
    }),
  };
  await mount('tests');
  const button = [...host.querySelectorAll('button')].find(
    (el) => el.textContent.trim() === '입력·정답 생성',
  );
  await act(async () => {
    button.click();
    button.click();
  });
  await flush();
  assert.equal(requests.length, 1);
  assert.equal(
    host.querySelector('#location').textContent,
    '/problems/p/tests',
  );
  assert.equal(host.querySelector('.workspace-content').disabled, true);
  assert.equal(
    host.querySelector('.workspace-content').getAttribute('aria-busy'),
    'true',
  );
  assert.match(
    host.querySelector('[role="status"]').textContent,
    /요청을 접수하고 있습니다/,
  );
  await act(async () => {
    resolve();
  });
  await flush();
  assert.equal(requests.length, 1);
  assert.equal(
    host.querySelector('#location').textContent,
    '/problems/p/invocations?job=new-prepare',
  );
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /방금 요청한 prepare 결과/,
  );
  assert.equal(host.querySelector('.workspace-content').disabled, false);
});

test('stress history shows saved request conditions without using current source settings', async () => {
  const row = job('stress-saved', 'stress', '첫 반례 발견');
  row.options = {
    generator: 'gen --new-form {seed}',
    reference: '',
    candidates: ['wrong.py'],
    iterations: 999,
    stress_configuration: {
      generator: 'gen --size 100 "{seed}"',
      seed_start: 1,
      seed_step: 1,
      seed_mode: 'placeholder',
      reference: 'saved-main.cpp',
      candidates: [
        { name: 'wrong.py', tag: 'WA' },
        { name: 'slow.py', tag: 'TL' },
      ],
      testset: 'saved-tests',
      iterations: 100,
      duration_seconds: 30,
      stop_on_first: false,
      counterexample_limit: 5,
      counterexample_verdicts: ['WA', 'TLE'],
      time_limit_ms: 1500,
      memory_limit_mb: 256,
      validator: 'saved-validator.cpp',
      extra_validators: ['extra-validator.cpp'],
      checker: 'std::wcmp',
      interactor: '',
    },
  };
  jobs = [row];
  state.document.info.time_limit_ms = 5000;
  state.document.info.memory_limit_mb = 1024;
  await mount('invocations?job=stress-saved');
  const panel = host.querySelector(
    '[aria-label="실행 당시 스트레스 테스트 조건"]',
  );
  assert.ok(panel);
  assert.match(panel.textContent, /saved-main.cpp/);
  assert.match(panel.textContent, /saved-tests/);
  assert.match(panel.textContent, /wrong.py · 오답/);
  assert.match(panel.textContent, /slow.py · 시간 초과/);
  assert.match(panel.textContent, /최대 100회 · 30초/);
  assert.match(panel.textContent, /반례 입력 5개까지 수집/);
  assert.match(panel.textContent, /WA · TLE/);
  assert.match(panel.textContent, /1500ms · 256MiB/);
  assert.match(panel.textContent, /extra-validator.cpp/);
  assert.doesNotMatch(panel.textContent, /5000ms|1024MiB|999회|--new-form/);
  assert.equal(
    panel.querySelector('pre code').textContent,
    'gen --size 100 "{seed}"',
  );
  assert.match(host.querySelector('.job-row').title, /스트레스 테스트/);
  assert.deepEqual(requests, []);
});

test('legacy stress records expose stored options and counterexample commands without claiming missing limits', async () => {
  const row = job('legacy-stress', 'stress', '완료');
  row.options = {
    generator: 'gen --size 100',
    candidate: 'old-wrong.py',
    reference: '',
    testset: 'tests',
    iterations: 50,
    duration_seconds: null,
    stop_on_first: true,
    counterexample_verdicts: ['WA'],
  };
  row.result.counterexample = {
    iteration: 3,
    command: 'gen --size 100 3',
    verdict: 'WA',
    input_sha: 'input',
    answer_sha: 'answer',
    actual_sha: 'actual',
    comment: '',
  };
  jobs = [row];
  await mount('stress?job=legacy-stress');
  const panel = host.querySelector('.stress-run-conditions');
  assert.match(panel.textContent, /마지막 인자로 시드 추가/);
  assert.match(panel.textContent, /Main \(파일명 미기록\)/);
  assert.match(panel.textContent, /old-wrong.py/);
  assert.match(panel.textContent, /최대 50회 · 개별 시간 조건 없음/);
  assert.match(panel.textContent, /첫 반례 입력의 모든 비교를 마치고 종료/);
  assert.doesNotMatch(panel.textContent, /풀이별 입력당 제한|생성 요청 시드/);
  assert.equal(
    host.querySelector('.counterexample pre code').textContent,
    'gen --size 100 3',
  );
  assert.deepEqual(requests, []);
});

test('failed stress runs distinguish the last requested seed from completed iterations', async () => {
  const row = job('failed-stress', 'stress', '생성기 오류');
  row.status = 'failed';
  row.options = {
    generator: 'gen {seed}',
    reference: 'original.cpp',
    candidates: ['wrong.py'],
    iterations: 100,
    duration_seconds: 10,
    stop_on_first: false,
    counterexample_limit: 5,
  };
  row.result.stress = {
    iterations_started: 7,
    iterations_completed: 6,
    elapsed_seconds: 8.5,
    duplicates_skipped: 1,
    counterexample_count: 1,
    stop_reason: null,
    last_seed: 7,
    last_command: 'gen 7 --label "<img src=x>"',
  };
  row.result.counterexamples = [
    {
      id: 'example',
      iteration: 2,
      seed: 2,
      command: 'gen 2',
      input_sha: 'in',
      answer_sha: 'ans',
      findings: [
        { solution: 'wrong.py', verdict: 'WA', actual_sha: 'out', comment: '' },
      ],
    },
  ];
  jobs = [row];
  await mount('stress?job=failed-stress');
  const panel = host.querySelector('.stress-run-conditions');
  assert.match(panel.textContent, /생성 요청 시드: 1 ~ 7 · 6회 완료/);
  assert.equal(
    [...panel.querySelectorAll('pre code')][1].textContent,
    'gen 7 --label "<img src=x>"',
  );
  assert.equal(panel.querySelector('img'), null);
  assert.match(
    host.querySelector('.counterexample').textContent,
    /반복 2 · 시드 2/,
  );
  assert.equal(
    host.querySelector('.counterexample pre code').textContent,
    'gen 2',
  );
  assert.deepEqual(requests, []);
});

test('queued stress records show request limits without inventing executed seeds', async () => {
  const row = job('queued-stress', 'stress', '검증 워커 배정 대기');
  row.status = 'queued';
  row.options = {
    generator: 'gen {seed}',
    candidates: ['wrong.py'],
    iterations: 50,
    duration_seconds: null,
    stop_on_first: true,
  };
  jobs = [row];
  await mount('stress?job=queued-stress');
  const panel = host.querySelector('.stress-run-conditions');
  assert.match(panel.textContent, /최대 50회/);
  assert.doesNotMatch(panel.textContent, /생성 요청 시드|50회 완료/);
  assert.equal(panel.querySelector('.stress-seed-progress'), null);
  assert.deepEqual(requests, []);
});

test('polling new jobs does not replace the record currently being viewed', async () => {
  const nativeInterval = window.setInterval;
  let refresh;
  window.setInterval = (callback) => {
    refresh = callback;
    return 0;
  };
  try {
    await mount('invocations?history_category=verify');
    assert.match(
      host.querySelector('.execution-detail').textContent,
      /다른 최신 검증 결과/,
    );
    jobs.unshift(job('another-user', 'verify', '동료의 새로운 검증'));
    await act(async () => {
      await refresh();
    });
    await flush();
    assert.match(
      host.querySelector('.execution-detail').textContent,
      /다른 최신 검증 결과/,
    );
    assert.doesNotMatch(
      host.querySelector('.execution-detail').textContent,
      /동료의 새로운 검증/,
    );
    assert.deepEqual(requests, []);
  } finally {
    window.setInterval = nativeInterval;
  }
});

test('History pages retain the selected result and show original requesters', async () => {
  jobs = Array.from({ length: 125 }, (_, index) => ({
    ...job(`entry-${index}`, 'verify', `검증 결과 ${index}`),
    requester: {
      id: 'reviewer',
      display_name: '검수 동료',
      handle: 'reviewer',
    },
  }));
  await mount('invocations?history_category=verify');
  assert.equal(host.querySelectorAll('.job-row').length, 10);
  assert.match(
    host.querySelector('.execution-source-summary').textContent,
    /reviewer/,
  );
  assert.match(host.querySelector('.job-requester').textContent, /reviewer/);
  assert.match(
    host.querySelector('.job-row').getAttribute('aria-label'),
    /reviewer 요청/,
  );
  const next = host.querySelector('[aria-label="작업 기록 다음 페이지"]');
  await act(async () => next.click());
  await flush();
  assert.equal(host.querySelectorAll('.job-row').length, 10);
  assert.match(host.querySelector('.job-row').textContent, /검증 결과 10/);
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /검증 결과 0/,
  );
  assert.match(host.querySelector('#location').textContent, /history_page=2/);
  await act(async () =>
    host.querySelector('[aria-label="작업 기록 13페이지"]').click(),
  );
  await flush();
  assert.equal(host.querySelectorAll('.job-row').length, 5);
  assert.match(
    host.querySelector('.execution-list .pagination-range').textContent,
    /121–125/,
  );
});

test('Material filters reset pagination and distinguish source hashes from applied results', async () => {
  jobs = Array.from({ length: 24 }, (_, index) => ({
    ...job(`mixed-${index}`, index % 2 ? 'prepare' : 'verify', `작업 ${index}`),
    document_hash: 'transformed-runtime-hash',
    options: { source_document_hash: index < 4 ? 'current' : 'old-material' },
  }));
  jobs[4].application = {
    document_hash: 'current',
    workspace_version: 2,
    applied_at: 1,
  };
  await mount('invocations?history_page=2&job=mixed-20');
  assert.match(
    host.querySelector('.execution-source-summary').textContent,
    /현재 작업 사본과 다른 자료/,
  );
  await click('현재 저장본 5');
  assert.equal(host.querySelectorAll('.job-row').length, 5);
  assert.doesNotMatch(
    host.querySelector('#location').textContent,
    /history_page/,
  );
  assert.match(
    host.querySelector('.job-row').getAttribute('aria-label'),
    /현재 저장본/,
  );
  assert.equal(host.querySelector('.job-row .job-row-flags').textContent, '');
  const applied = [...host.querySelectorAll('.job-row')].find((node) =>
    node.textContent.includes('작업 4'),
  );
  assert.match(applied.textContent, /결과 반영본/);
  await act(async () => applied.click());
  await flush();
  assert.match(
    host.querySelector('.execution-source-summary').textContent,
    /결과가 현재 저장본에 반영됨/,
  );
  assert.doesNotMatch(
    host.querySelector('.execution-source-summary').textContent,
    /현재 작업 사본과 다른 자료/,
  );
  await click('다른 자료 19');
  assert.equal(host.querySelectorAll('.job-row').length, 10);
  const kind = host.querySelector('[aria-label="기록 작업 종류"]');
  await act(async () => {
    kind.value = 'prepare';
    kind.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  await flush();
  assert.equal(host.querySelectorAll('.job-row').length, 10);
});

test('A direct link can open a record outside the visible history page', async () => {
  jobs = Array.from({ length: 125 }, (_, index) =>
    job(`old-${index}`, 'verify', `기록 ${index}`),
  );
  await mount('verification?job=old-124');
  assert.equal(host.querySelectorAll('.job-row').length, 10);
  assert.match(host.querySelector('.execution-detail').textContent, /기록 124/);
});

test('A slow previous page cannot overwrite the page restored by browser back', async () => {
  jobs = Array.from({ length: 45 }, (_, index) =>
    job(`race-${index}`, 'verify', `검증 ${index}`),
  );
  let resolve;
  historyGate = {
    page: 2,
    promise: new Promise((done) => {
      resolve = done;
    }),
  };
  await mount('invocations?history_category=verify');
  await act(async () =>
    host.querySelector('[aria-label="작업 기록 다음 페이지"]').click(),
  );
  await flush();
  assert.match(host.textContent, /기록을 불러오고 있습니다/);
  await click('뒤로 이동');
  assert.equal(host.querySelectorAll('.job-row').length, 10);
  await act(async () =>
    resolve({ items: [jobs[10]], page: 2, total: 45, pages: 5, page_size: 10 }),
  );
  await flush();
  assert.equal(host.querySelectorAll('.job-row').length, 10);
  assert.match(host.querySelector('.job-row').textContent, /검증 0/);
});

function discoveryLimits() {
  advancedLimits = {
    stress_patterns: 20,
    stress_counterexamples: 200,
    minimize_attempts: 200,
    minimize_seconds: 60,
    minimize_input_bytes: 1048576,
  };
}
function control(label, selector = 'input,select') {
  const field = [...host.querySelectorAll('label')].find((element) =>
    element.textContent.trim().startsWith(label),
  );
  assert.ok(field, label);
  const input = field.querySelector(selector);
  assert.ok(input, label);
  return input;
}
async function setControl(label, value) {
  const input = control(label);
  await act(() => {
    if (input.tagName === 'SELECT') {
      input.value = value;
      input.dispatchEvent(new window.Event('change', { bubbles: true }));
    } else {
      Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      ).set.call(input, String(value));
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }
  });
  await flush();
}
function addGroup() {
  state.document.testsets.tests.groups_enabled = true;
  state.document.testsets.tests.groups.small = {
    points_policy: 'COMPLETE_GROUP',
    feedback_policy: 'COMPLETE',
    dependencies: [],
  };
}

test('stress pattern builder submits modes, integer ranges, seeds, group, focus and reduction together', async () => {
  discoveryLimits();
  addGroup();
  state.document.solutions['wrong.py'] = {
    ...state.document.solutions['main.py'],
    name: 'wrong.py',
    tag: 'WA',
  };
  await mount('stress');
  await act(() => {
    host.querySelector('.stress-pattern-builder').open = true;
  });
  await setControl('명령 템플릿', 'gen {mode} {N} {lo} {hi} {seed}');
  await setControl('mode 목록', 'random, negative');
  await setControl('N 최솟값', 2);
  await setControl('N 최댓값', 9);
  await setControl('값 범위 하한', -10);
  await setControl('값 범위 상한', 10);
  await click('조합을 패턴에 적용');
  assert.equal(host.querySelectorAll('.stress-pattern-row').length, 2);
  assert.equal(control('생성기 명령').value, 'gen random [2..9] -10 10 {seed}');
  await setControl('시작 시드', 41);
  await setControl('시드 증가량', 2);
  await setControl('검증·등록 그룹', 'small');
  await setControl('반례 발견 후', 'all');
  assert.equal(control('미검출 풀이에 집중').checked, true);
  assert.equal(control('미검출 풀이에 집중').disabled, true);
  await act(() => control('발견한 반례 자동 축소').click());
  await click('스트레스 테스트 시작');
  assert.equal(requests.length, 1);
  const options = requests[0].body.options;
  assert.deepEqual(options.patterns, [
    { name: 'mode random', command: 'gen random [2..9] -10 10 {seed}' },
    { name: 'mode negative', command: 'gen negative [2..9] -10 10 {seed}' },
  ]);
  assert.equal(options.seed_start, 41);
  assert.equal(options.seed_step, 2);
  assert.equal(options.group, 'small');
  assert.equal(options.stop_mode, 'all_candidates');
  assert.equal(options.focus_uncovered, true);
  assert.equal(options.minimize, true);
});

test('an uncovered retry continues seeds and never sends server-owned metadata back as options', async () => {
  discoveryLimits();
  state.document.solutions['slow.py'] = {
    ...state.document.solutions['main.py'],
    name: 'slow.py',
    tag: 'TL',
  };
  const row = job('retry-stress', 'stress', '반복 횟수 한도');
  row.options = {
    generator: 'gen {seed}',
    reference: 'main.py',
    candidates: ['other.py', 'slow.py'],
    seed_start: 100,
    seed_step: 2,
    iterations: 10,
    testset: 'tests',
    duration_seconds: 30,
    runtime_revision: 'server-only',
    source_document_hash: 'server-only',
    permission_mode: 'write',
    stress_configuration: { generator: 'gen {seed}' },
  };
  row.result.stress = {
    iterations_started: 4,
    iterations_completed: 4,
    elapsed_seconds: 2,
    counterexample_count: 1,
    duplicates_skipped: 0,
    stop_reason: 'iterations',
    last_seed: 106,
  };
  row.result.uncovered_candidates = ['slow.py'];
  jobs = [row];
  await mount('stress?job=retry-stress');
  assert.match(host.querySelector('.stress-uncovered').textContent, /slow.py/);
  await click('미검출 풀이만 다음 시드부터 실행');
  assert.equal(requests.length, 1);
  const options = requests[0].body.options;
  assert.deepEqual(options.candidates, ['slow.py']);
  assert.equal(options.seed_start, 108);
  assert.equal(options.stop_mode, 'all_candidates');
  for (const key of [
    'runtime_revision',
    'source_document_hash',
    'permission_mode',
    'stress_configuration',
  ])
    assert.equal(key in options, false);
});

test('counterexample filters, exact cover and reduced group registration preserve their selected evidence', async () => {
  discoveryLimits();
  addGroup();
  const row = job('collected-stress', 'stress', '수집 완료');
  row.options = { generator: 'gen {seed}', testset: 'tests', group: 'small' };
  const a = 'a'.repeat(32),
    b = 'b'.repeat(32),
    c = 'c'.repeat(32);
  const finding = (solution, verdict) => ({
    solution,
    verdict,
    actual_sha: 'actual',
    comment: '',
  });
  const example = (id, findings) => ({
    id,
    iteration: 1,
    seed: 1,
    command: 'gen 1',
    input_sha: 'input',
    answer_sha: 'answer',
    findings,
  });
  const first = example(a, [
    finding('wrong.py', 'WA'),
    finding('slow.py', 'TLE'),
  ]);
  first.minimized = {
    input_sha: 'reduced-input',
    answer_sha: 'reduced-answer',
    input_bytes: 5,
    findings: first.findings,
  };
  first.minimization = {
    status: 'finished',
    attempts: 8,
    accepted_steps: 2,
    original_bytes: 40,
    final_bytes: 5,
    elapsed_seconds: 1,
  };
  row.result.counterexamples = [
    first,
    example(b, [finding('wrong.py', 'WA')]),
    example(c, [finding('crash.cpp', 'RE')]),
  ];
  row.result.coverage = {
    method: 'exact',
    example_ids: [a, c],
    covered_pairs: 3,
    pairs: [],
  };
  jobs = [row];
  await mount('stress?job=collected-stress');
  await setControl('관측 판정으로 분류', 'TLE');
  assert.equal(host.querySelectorAll('.counterexample').length, 1);
  assert.match(
    host.querySelector('.counterexample').textContent,
    /검증된 축소본/,
  );
  await click('최소 커버 선택 · 2개');
  assert.deepEqual(requests, []);
  assert.equal(control('등록할 테스트 그룹').value, 'small');
  await act(() => control('검증된 축소본 보기·등록에 사용').click());
  assert.match(
    host.querySelector('.counterexample').textContent,
    /이 반례를 생성한 명령/,
  );
  await act(() => control('검증된 축소본 보기·등록에 사용').click());
  await click('선택한 2개 반례를 테스트에 추가');
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].body.counterexample_ids, [a, c]);
  assert.equal(requests[0].body.use_minimized, true);
  assert.equal(requests[0].body.group, 'small');
});

test('pattern statistics use compared unique inputs instead of attempted generations', async () => {
  const row = job('pattern-stress', 'stress', '완료');
  row.result.pattern_summaries = [
    {
      index: 0,
      name: 'small',
      command: 'gen [1..10]',
      attempts: 10,
      valid_inputs: 5,
      duplicates_skipped: 5,
      compared_inputs: 5,
      counterexample_inputs: 2,
      findings: 3,
      solution_findings: { 'wrong.py': 2, 'slow.py': 1 },
    },
  ];
  jobs = [row];
  await mount('stress?job=pattern-stress');
  const statistics = host.querySelector('.stress-pattern-statistics');
  assert.match(statistics.textContent, /40.0%/);
  assert.doesNotMatch(statistics.textContent, /20.0%/);
  assert.match(statistics.textContent, /wrong.py 2회/);
});

test('the builder rejects inverted ranges and unbounded combinations without generating commands', () => {
  const { composeStressPatterns, retryStressOptions } = source(
    'lib/stressOptions.ts',
  );
  const values = {
    template: 'gen {mode} {N} {lo} {hi} {seed}',
    modes: 'one,two',
    nMin: 1,
    nMax: 10,
    valueMin: -1,
    valueMax: 2,
    limit: 20,
  };
  assert.throws(
    () => composeStressPatterns({ ...values, nMin: 20 }),
    /올바른 정수/,
  );
  assert.throws(
    () => composeStressPatterns({ ...values, limit: 1 }),
    /최대 1개/,
  );
  assert.throws(
    () => composeStressPatterns({ ...values, template: 'gen "{mode}" {seed}' }),
    /독립된 인자/,
  );
  assert.throws(
    () => composeStressPatterns({ ...values, template: 'gen {toString}' }),
    /지원하지 않는 자리표시자/,
  );
  assert.equal(
    retryStressOptions(
      { options: {}, result: { stress: { iterations_started: 4 } } },
      ['wrong'],
    ).seed_start,
    5,
  );
  assert.throws(
    () =>
      retryStressOptions(
        {
          options: { seed_step: 1 },
          result: { stress: { last_seed: Number.MAX_SAFE_INTEGER } },
        },
        ['wrong'],
      ),
    /정수 범위/,
  );
});

async function remoteCommit(revision) {
  await act(async () =>
    revisionRequests.at(-1).resolve({
      revision,
      author: '공동 출제자',
      message: '최댓값 테스트 보강',
      created_at: 1778506713,
    }),
  );
  await flush();
}
async function editStatement(value) {
  const field = host.querySelector('textarea[aria-label="문제 지문 · LaTeX"]');
  assert.ok(field);
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    ).set.call(field, value);
    field.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}

test('A remote commit announces itself over the workspace without reloading or replacing an unsaved statement', async () => {
  await mount('statements');
  await editStatement('아직 저장하지 않은 지문');
  await remoteCommit(2);
  const banner = host.querySelector('[aria-label="새 커밋 안내"]');
  assert.match(banner.textContent, /새로운 변경사항이 있습니다/);
  assert.match(banner.textContent, /공동 출제자.*r2.*업데이트를 눌러/);
  assert.match(banner.textContent, /최댓값 테스트 보강/);
  assert.match(banner.textContent, /작성 중인 변경/);
  assert.equal(
    host.querySelector('textarea[aria-label="문제 지문 · LaTeX"]').value,
    '아직 저장하지 않은 지문',
  );
  assert.equal(workspaceReads, 1);
  assert.deepEqual(requests, []);
  assert.match(host.querySelector('.working-state').textContent, /공유 r2/);
});

test('The notice update button saves the current draft before merging and clears after loading the new base', async () => {
  await mount('statements');
  saveEnabled = true;
  await editStatement('내 지문은 유지');
  state.problem.revision = 2;
  updateSnapshot = global.structuredClone(state);
  updateSnapshot.problem.modified = false;
  updateSnapshot.base_revision = 2;
  updateSnapshot.document.info.name = '동료가 수정한 제목';
  updateSnapshot.document.statements.korean.legend = '내 지문은 유지';
  await remoteCommit(2);
  await act(async () =>
    host.querySelector('.revision-update-notice .primary').click(),
  );
  await flush();
  assert.deepEqual(
    requests.map((row) => row.url),
    ['/problems/p/working-copy', '/problems/p/update'],
  );
  assert.equal(
    requests[0].body.document.statements.korean.legend,
    '내 지문은 유지',
  );
  assert.equal(requests[1].body.version, 2);
  assert.equal(host.querySelector('.revision-update-notice'), null);
  assert.equal(host.querySelector('h1').textContent, '동료가 수정한 제목');
  assert.equal(
    host.querySelector('textarea[aria-label="문제 지문 · LaTeX"]').value,
    '내 지문은 유지',
  );
  assert.match(
    host.querySelector('.working-state').textContent,
    /내 작업 사본 r2/,
  );
});

test('A conflicting update keeps both the local statement and the pending revision notice', async () => {
  await mount('statements');
  saveEnabled = true;
  await editStatement('충돌해도 보존할 지문');
  updateFailure = new (source('lib/api.ts').ApiError)(409, {
    message: '같은 항목을 수정한 변경이 있습니다.',
    conflicts: ['statements/korean/legend'],
  });
  await remoteCommit(2);
  await act(async () =>
    host.querySelector('.revision-update-notice .primary').click(),
  );
  await flush();
  assert.ok(host.querySelector('.revision-update-notice'));
  assert.match(
    host.querySelector('.workspace-main').textContent,
    /같은 항목.*충돌 해결/,
  );
  assert.equal(
    host.querySelector('textarea[aria-label="문제 지문 · LaTeX"]').value,
    '충돌해도 보존할 지문',
  );
  assert.equal(workspaceReads, 1);
});

test('Dismissing one revision does not hide a later commit or the toolbar update state', async () => {
  await mount('statements');
  await remoteCommit(2);
  await act(async () =>
    host.querySelector('[aria-label="새 커밋 안내 닫기"]').click(),
  );
  assert.equal(host.querySelector('.revision-update-notice'), null);
  assert.match(
    host.querySelector('.working-state').textContent,
    /업데이트 가능/,
  );
  await act(async () => window.dispatchEvent(new window.Event('focus')));
  await flush();
  assert.match(revisionRequests.at(-1).url, /after=2&/);
  await remoteCommit(3);
  assert.match(
    host.querySelector('.revision-update-notice').textContent,
    /공유 r3/,
  );
});

test('Read-only collaborators see new commits but do not get a false notice from an unused old working copy', async () => {
  state.problem.role = 'READ';
  state.base_revision = 0;
  await mount('statements');
  assert.equal(host.querySelector('.revision-update-notice'), null);
  assert.match(
    host.querySelector('.working-state').textContent,
    /현재 보는 리비전 r1/,
  );
  await remoteCommit(2);
  assert.ok(host.querySelector('.revision-update-notice'));
  assert.equal(workspaceReads, 1);
  state.problem.revision = 2;
  state.document.statements.korean.legend = '공유된 최신 지문';
  await act(async () =>
    host.querySelector('.revision-update-notice .primary').click(),
  );
  await flush();
  assert.equal(host.querySelector('.revision-update-notice'), null);
  assert.equal(
    host.querySelector('textarea[aria-label="문제 지문 · LaTeX"]').value,
    '공유된 최신 지문',
  );
  assert.equal(
    requests.length,
    0,
    'Viewing an update must not merge a stale private working copy',
  );
});

test('Hidden windows abort their watch and resume once on return without applying stale replies', async () => {
  await mount('statements');
  assert.equal(revisionRequests.length, 1);
  const original = revisionRequests[0];
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'hidden',
  });
  await act(async () =>
    document.dispatchEvent(new window.Event('visibilitychange')),
  );
  assert.equal(original.signal.aborted, true);
  await act(async () =>
    original.resolve({
      revision: 9,
      author: '오래된 요청',
      message: '',
      created_at: 0,
    }),
  );
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'visible',
  });
  await act(async () => {
    document.dispatchEvent(new window.Event('visibilitychange'));
    window.dispatchEvent(new window.Event('focus'));
  });
  await flush();
  assert.equal(revisionRequests.length, 2);
  await remoteCommit(2);
  assert.match(
    host.querySelector('.revision-update-notice').textContent,
    /공유 r2/,
  );
  assert.doesNotMatch(
    host.querySelector('.revision-update-notice').textContent,
    /r9/,
  );
});

test('Losing access stops the watch instead of repeatedly requesting a private problem', async () => {
  await mount('statements');
  await act(async () =>
    revisionRequests[0].reject(
      new (source('lib/api.ts').ApiError)(404, {
        message: '문제를 찾을 수 없습니다.',
      }),
    ),
  );
  await act(async () => window.dispatchEvent(new window.Event('focus')));
  await flush();
  assert.equal(revisionRequests.length, 1);
});

test('A temporary network failure retries and reconnect events do not create duplicate watches', async () => {
  await mount('statements');
  const scheduled = [];
  const originalTimeout = window.setTimeout;
  window.setTimeout = (callback, delay, ...args) => {
    if (delay === 2000) {
      scheduled.push(callback);
      return 0;
    }
    return originalTimeout.call(window, callback, delay, ...args);
  };
  try {
    await act(async () =>
      revisionRequests[0].reject(new Error('Network unavailable')),
    );
    assert.equal(scheduled.length, 1);
    assert.equal(revisionRequests.length, 1);
    await act(async () => scheduled[0]());
    assert.equal(revisionRequests.length, 2);
    await act(async () => {
      window.dispatchEvent(new window.Event('online'));
      window.dispatchEvent(new window.Event('focus'));
    });
    assert.equal(revisionRequests.length, 2);
    await remoteCommit(2);
    assert.match(
      host.querySelector('.revision-update-notice').textContent,
      /공유 r2/,
    );
    assert.equal(workspaceReads, 1);
  } finally {
    window.setTimeout = originalTimeout;
  }
});

function stressHistory(count = 3, status = 'completed') {
  const row = job('stress-history', 'stress', '스트레스 실행 완료');
  row.status = status;
  const cases = Array.from({ length: count }, (_, offset) => ({
    testset: 'tests',
    index: offset + 1,
    iteration: offset + 1,
    seed: 42 + offset * 3,
    command: `gen --size 100 ${42 + offset * 3}`,
    pattern_name: 'small',
    verdict: offset === 1 ? 'WA' : 'AC',
    cpu_ms: offset + 5,
    wall_ms: offset + 50,
    memory_kb: 1024,
    comment: 'checker message',
    input_sha: 'input',
    answer_sha: 'answer',
    actual_sha: 'actual',
  }));
  row.result.stress_results = [
    {
      name: 'main.py',
      tag: 'MA',
      role: 'reference',
      cases: cases.map((c) => ({ ...c, verdict: 'AC' })),
      max_cpu_ms: 100,
      max_memory_kb: 512,
    },
    {
      name: 'wrong.py',
      tag: 'WA',
      role: 'candidate',
      cases,
      max_cpu_ms: 7,
      max_memory_kb: 1024,
    },
    {
      name: 'slow.cpp',
      tag: 'TL',
      role: 'candidate',
      cases: [{ ...cases[0], verdict: 'TLE', cpu_ms: 2000, memory_kb: 2048 }],
      max_cpu_ms: 2000,
      max_memory_kb: 2048,
    },
  ];
  row.result.stress_result_summary = {
    testcase_count: count,
    executions: count * 2 + 1,
    max_cpu_ms: 2000,
    max_memory_kb: 2048,
  };
  jobs = [row];
  return row;
}

test('Stress shows each solution and opens the executed I/O, seed and individual resources', async () => {
  stressHistory();
  await mount('stress?job=stress-history');
  const panels = host.querySelectorAll('.stress-test-results .solution-result');
  assert.equal(panels.length, 3);
  assert.equal(
    host.querySelectorAll('.stress-test-results .case-chip').length,
    7,
  );
  const summary = host.querySelector('[aria-label="스트레스 실행 요약"]');
  assert.match(summary.textContent, /생성 테스트 3개/);
  assert.match(summary.textContent, /최대 실행시간2000ms/);
  assert.match(summary.textContent, /최대 메모리2.0 MiB/);
  assert.match(panels[1].textContent, /최대 실행시간7ms/);
  assert.match(panels[2].textContent, /TLE/);
  await act(() =>
    host
      .querySelector('[aria-label="wrong.py · tests · 테스트 #2 · WA"]')
      .click(),
  );
  await flush();
  const modal = host.querySelector('dialog');
  assert.match(modal.textContent, /wrong.py · tests · 테스트 #2/);
  assert.match(modal.textContent, /CPU 6ms/);
  assert.match(modal.textContent, /경과 시간 51ms/);
  assert.match(modal.textContent, /메모리 1.0 MiB/);
  assert.match(modal.textContent, /시드 45/);
  assert.equal(
    modal.querySelector('pre code').textContent,
    'gen --size 100 45',
  );
  assert.deepEqual(
    [...modal.querySelectorAll('.evidence-grid textarea')].map(
      (el) => el.value,
    ),
    ['1 2\n', '1 2\n', 'Wrong\n'],
  );
  for (const [name, sha] of [
    ['input.in', 'input'],
    ['expected.out', 'answer'],
    ['actual.out', 'actual'],
  ]) {
    assert.equal(
      modal.querySelector(`a[download="${name}"]`).getAttribute('href'),
      `/api/problems/p/blobs/${sha}`,
    );
  }
  assert.deepEqual(requests, []);
});

test('Stress results paginate independently and retain collapsed panels across live updates', async () => {
  const row = stressHistory(105, 'running');
  let poll;
  const previous = window.setTimeout;
  window.setTimeout = (callback, delay, ...args) => {
    if (delay === 1800) {
      poll = callback;
      return 999999;
    }
    return previous.call(window, callback, delay, ...args);
  };
  try {
    await mount('stress?job=stress-history');
    const panels = host.querySelectorAll(
      '.stress-test-results .solution-result',
    );
    assert.equal(panels[0].querySelectorAll('.case-chip').length, 100);
    await act(() =>
      [...panels[1].querySelectorAll('button')]
        .find((el) => el.textContent === '다음')
        .click(),
    );
    assert.equal(panels[1].querySelectorAll('.case-chip').length, 5);
    assert.match(panels[1].querySelector('.case-chip').textContent, /#101/);
    assert.equal(panels[0].querySelectorAll('.case-chip').length, 100);
    await act(() => panels[0].querySelector('summary').click());
    assert.equal(panels[0].open, false);
    row.result.stress_results[1].cases.push({
      ...row.result.stress_results[1].cases[0],
      index: 106,
      seed: 999,
      verdict: 'MLE',
    });
    await act(async () => poll());
    await flush();
    const updated = host.querySelectorAll(
      '.stress-test-results .solution-result',
    );
    assert.equal(updated[0].open, false);
    assert.equal(updated[1].querySelectorAll('.case-chip').length, 6);
    assert.match(updated[1].textContent, /MLE/);
    assert.equal(
      host.querySelectorAll('.stress-test-results .case-chip').length,
      107,
    );
  } finally {
    window.setTimeout = previous;
  }
});

test('Stress distinguishes an unknown measurement from a measured zero and retains the known execution subset', async () => {
  const row = stressHistory(1, 'cancelled');
  row.result.stress_results[0].max_cpu_ms = 0;
  row.result.stress_results[1] = {
    ...row.result.stress_results[1],
    cases: [],
    max_cpu_ms: null,
    max_memory_kb: null,
  };
  await mount('stress?job=stress-history');
  const panels = host.querySelectorAll('.stress-test-results .solution-result');
  assert.match(panels[0].textContent, /최대 실행시간0ms/);
  assert.match(panels[1].textContent, /최대 실행시간미제공/);
  assert.match(
    panels[1].textContent,
    /이 풀이의 저장된 테스트 실행 결과가 없습니다/,
  );
  assert.equal(panels[1].querySelectorAll('.case-chip').length, 0);
  assert.equal(panels[2].querySelectorAll('.case-chip').length, 1);
});

test('Legacy stress records explain unavailable full history without fabricating maxima or cases', async () => {
  jobs = [job('legacy-stress', 'stress', '이전 반례 기록')];
  await mount('stress?job=legacy-stress');
  assert.match(
    host.querySelector('.execution-detail').textContent,
    /이전 스트레스 기록은 반례만 보관/,
  );
  assert.equal(host.querySelector('.stress-resource-summary'), null);
  assert.equal(
    host.querySelectorAll('.stress-test-results .case-chip').length,
    0,
  );
});

test('verification accepts an arbitrary subset and blocks an empty selection', async () => {
  state.document.testsets.unused = global.structuredClone(
    state.document.testsets.tests,
  );
  await mount('verification');
  await selectSets('검증 테스트 세트', []);
  const start = [...host.querySelectorAll('button')].find(
    (el) => el.textContent.trim() === '전체 풀이 검증 시작',
  );
  assert.ok(start.disabled);
  await act(() => start.click());
  assert.deepEqual(requests, []);
  await selectSets('검증 테스트 세트', ['tests', 'extra']);
  await click('전체 풀이 검증 시작');
  assert.deepEqual(requests[0].body.options.testsets, ['tests', 'extra']);
  assert.equal(requests[0].body.options.all_testsets, undefined);
});

test('ZOJ package checkboxes send only selected sets and require at least one set', async () => {
  state.document.testsets.unused = global.structuredClone(
    state.document.testsets.tests,
  );
  await mount('packages');
  await selectSets('ZOJ에서 사용할 테스트 세트', []);
  const start = [...host.querySelectorAll('button')].find(
    (el) => el.textContent.trim() === '패키지 준비',
  );
  assert.ok(start.disabled);
  await act(() => start.click());
  assert.deepEqual(requests, []);
  await selectSets('ZOJ에서 사용할 테스트 세트', ['tests', 'extra']);
  await click('패키지 준비');
  assert.deepEqual(requests[0].body.options.testsets, ['tests', 'extra']);
  assert.equal(requests[0].body.options.export_format, 'zoj');
});

test('package verification can be disabled without changing the selected sets', async () => {
  await mount('packages');
  const verify = host.querySelector('[aria-label="패키지 생성 전 검증"]');
  assert.ok(verify.checked);
  await act(() => verify.click());
  await flush();
  assert.match(
    host.textContent,
    /생성기·Validator·Main·풀이를 실행하지 않습니다/,
  );
  await selectSets('ZOJ에서 사용할 테스트 세트', ['extra']);
  await click('패키지 준비');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.options.verify, false);
  assert.equal(requests[0].body.reuse, true);
  assert.deepEqual(requests[0].body.options.testsets, ['extra']);
});

for (const role of ['WRITE', 'READ']) {
  test(`${role} access cannot publish an unverified ZOJ package`, async () => {
    state.problem.role = role;
    const artifact = job('archive', 'package', '검증 없이 생성');
    artifact.options.verify = false;
    artifact.result = {
      summary: '저장된 자료',
      verified: false,
      package: {
        format: 'zoj',
        verified: false,
        filename: 'problem.zip',
        size: 100,
        sha256: 'a'.repeat(64),
      },
    };
    jobs = [artifact];
    await mount('invocations?job=archive');
    const publish = [...host.querySelectorAll('button')].find(
      (el) => el.textContent.trim() === '대회 등록 · 업데이트',
    );
    assert.equal(publish.disabled, true);
    assert.match(
      host.querySelector('.verification-summary').textContent,
      /검증 없이 생성한 패키지/,
    );
    assert.doesNotMatch(
      host.querySelector('.verification-summary').textContent,
      /기대 판정 또는/,
    );
    assert.match(
      host.querySelector('.package-download').textContent,
      /미검증 리비전/,
    );
    assert.doesNotMatch(
      host.querySelector('.package-download').textContent,
      /검증된 리비전/,
    );
    assert.doesNotMatch(host.textContent, /미검증 패키지 · 전송 가능/);
  });
}

for (const [permissions, allowed] of [
  [[], false],
  [['execute'], true],
]) {
  test(`Feature grants override WRITE role for verification: ${allowed}`, async () => {
    state.problem.role = 'WRITE';
    state.problem.permissions = permissions;
    await mount('verification');
    const run = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('풀이 검증 시작'),
    );
    assert.ok(run);
    assert.equal(run.disabled, !allowed);
    assert.equal(
      [...host.querySelectorAll('button')].some(
        (b) => b.textContent === '작업 사본 저장',
      ),
      false,
    );
  });
}

test('Package creation can be granted without edits or verification execution', async () => {
  state.problem.role = 'READ';
  state.problem.permissions = ['package'];
  await mount('packages');
  const run = [...host.querySelectorAll('button')].find(
    (b) => b.textContent === '패키지 준비',
  );
  assert.ok(run);
  assert.equal(run.disabled, false);
  assert.equal(
    [...host.querySelectorAll('button')].some(
      (b) => b.textContent === '작업 사본 저장',
    ),
    false,
  );
});

test('Unsupported solution languages show file settings without an isolated judging escape', async () => {
  const { ApiError } = source('lib/api.ts');
  const files = Array.from({ length: 7 }, (_, i) => ({
    name: `zoac_s3_wrong_${i}.cpp`,
    language: 'cpp20',
    label: 'C++20',
  }));
  requestError = new ApiError(400, {
    code: 'judge_incompatible',
    message: '풀이 7개의 언어 표준이 ZOJ 실제 채점기와 호환되지 않습니다.',
    issues: [],
    unsupported_solutions: files,
    supported_languages: [
      { language: 'cpp17', label: 'C++17' },
      { language: 'c99', label: 'C99' },
      { language: 'python3', label: 'Python 3.11' },
      { language: 'java8', label: 'Java 8' },
    ],
    guidance:
      '지원 언어로 풀이 설정을 변경하거나 에이전트 격리 실행을 선택하세요. 언어 표준을 자동으로 바꾸지 않습니다.',
  });
  await mount('verification');
  await click('전체 풀이 검증 시작');
  const notice = host.querySelector('.judge-compatibility');
  assert.ok(notice);
  assert.match(notice.textContent, /7개/);
  assert.equal(notice.querySelectorAll('tbody tr').length, 7);
  assert.equal((notice.textContent.match(/ZOJ 지원 언어:/g) || []).length, 1);
  assert.equal(
    notice.querySelector('a').getAttribute('href'),
    '/problems/p/solutions',
  );
  assert.equal(requests.length, 1);
  assert.doesNotMatch(notice.textContent, /격리 실행으로 변경/);
  assert.equal(state.document.solutions['main.py'].language, 'python3');
  requestError = null;
  await click('전체 풀이 검증 시작');
  assert.equal(requests.at(-1).body.options.execution_backend, undefined);
});

test('Checker compatibility links open the actual source settings without changing code or starting a job', async () => {
  const { ApiError } = source('lib/api.ts');
  const name = 'custom check+#.cpp';
  state.document.checker = name;
  state.document.files[name] = {
    ...state.document.files['validator.cpp'],
    name,
    language: 'cpp20',
    roles: ['checker'],
  };
  requestError = new ApiError(400, {
    code: 'judge_incompatible',
    message: `Checker ${name}의 C++20 설정으로는 ZOJ 실제 채점을 시작할 수 없습니다.`,
    issues: [],
    unsupported_solutions: [],
    unsupported_checker: {
      name,
      language: 'cpp20',
      label: 'C++20',
      supported_languages: ['C++17', 'C99', 'Python 3.11'],
    },
    supported_languages: [{ language: 'java8', label: 'Java 8' }],
    guidance:
      'Checker 파일 언어 설정에서 지원 표준을 선택한 뒤 다시 검증하세요.',
  });
  await mount('verification');
  await click('전체 풀이 검증 시작');
  const notice = host.querySelector('.judge-compatibility');
  assert.match(notice.textContent, /현재 언어: C\+\+20/);
  assert.match(
    notice.textContent,
    /Checker 지원 언어: C\+\+17 · C99 · Python 3.11/,
  );
  assert.doesNotMatch(notice.textContent, /풀이 언어 설정|Java 8/);
  const link = notice.querySelector('a');
  assert.equal(link.textContent.trim(), 'Checker 파일 언어 설정');
  assert.equal(
    link.getAttribute('href'),
    `/problems/p/files?file=${encodeURIComponent(name)}`,
  );
  await act(async () => link.click());
  await flush();
  const dialog = host.querySelector('dialog');
  assert.ok(dialog);
  assert.match(dialog.textContent, /custom check\+#\.cpp/);
  const language = [...dialog.querySelectorAll('select')].find((s) =>
    [...s.options].some((o) => o.value === 'cpp17'),
  );
  assert.equal(language.value, 'cpp20');
  assert.match(
    language.querySelector('option[value="cpp17"]').textContent,
    /C\+\+17/,
  );
  assert.match(
    language.querySelector('option[value="python311"]').textContent,
    /CPython 3.11/,
  );
  assert.equal(requests.length, 1);
  assert.equal(state.document.files[name].language, 'cpp20');
  await click('닫기');
  assert.equal(host.querySelector('dialog'), null);
  assert.equal(requests.length, 1);
});

test('generated input and answer can be read before applying and discarded without saving the copy', async () => {
  jobs[1].result.testsets = {
    tests: [
      {
        index: 1,
        input_sha: 'input',
        answer_sha: 'actual',
        main_cpu_ms: 125,
        command: 'generator 1',
      },
    ],
  };
  const before = JSON.stringify(state.document);
  await mount('invocations?job=old');
  const preview = host.querySelector(
    '[aria-label="생성된 입력·정답 미리보기"]',
  );
  assert.ok(preview);
  assert.match(preview.textContent, /Main CPU 125ms/);
  assert.ok(
    [...preview.querySelectorAll('textarea')].every((field) => field.readOnly),
  );
  assert.deepEqual(
    [...preview.querySelectorAll('textarea')].map((field) => field.value),
    ['1 2\n', 'Wrong\n'],
  );
  await click('반영하지 않고 버리기');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, '/problems/p/jobs/old/discard');
  assert.equal(JSON.stringify(state.document), before);
  assert.equal(state.version, 1);
  assert.match(host.textContent, /반영하지 않고 버림/);
  assert.equal(
    [...host.querySelectorAll('button')].some(
      (button) => button.textContent === '작업 사본에 반영',
    ),
    false,
  );
  assert.ok(host.querySelector('[aria-label="생성된 입력·정답 미리보기"]'));
});

test('verification shares overview resource policy without rendering another settings form', async () => {
  state.document.language_resource_limits = {
    pypy3: { time_limit_ms: 700, memory_limit_mb: 384 },
  };
  await mount('verification');
  assert.equal(
    host.querySelector('[aria-label="언어별 시간·메모리 제한"]'),
    null,
  );
  assert.match(host.textContent, /개요의 기본 정보/);
  assert.deepEqual(state.document.language_resource_limits, {
    pypy3: { time_limit_ms: 700, memory_limit_mb: 384 },
  });
});

function existingUnit(kind) {
  const key = kind === 'checker' ? 'checker_tests' : 'validator_tests';
  state.document[key].original = {
    input_sha: 'unit-input',
    answer_sha: kind === 'checker' ? 'unit-answer' : null,
    output_sha: kind === 'checker' ? 'unit-output' : null,
    expected: kind === 'checker' ? 'WRONG_ANSWER' : 'INVALID',
  };
  unitBlobs.set('unit-input', '3\n1 2 3\n');
  unitBlobs.set('unit-answer', '6\n');
  unitBlobs.set('unit-output', '5\n');
  return key;
}
function componentFormatCases(kind, count = 1) {
  const key = kind === 'checker' ? 'checker_tests' : 'validator_tests';
  for (let index = 0; index < count; index++) {
    const id = `format-case-${index + 1}`;
    const test = {
      input_sha: `${id}-input`,
      answer_sha: kind === 'checker' ? `${id}-answer` : null,
      output_sha: kind === 'checker' ? `${id}-output` : null,
      expected:
        kind === 'checker'
          ? index % 2
            ? 'WRONG_ANSWER'
            : 'OK'
          : index % 2
            ? 'INVALID'
            : 'VALID',
    };
    state.document[key][id] = test;
    unitBlobs.set(test.input_sha, `${index + 1}  \r\n7 8\t`);
    if (kind === 'checker') {
      unitBlobs.set(test.answer_sha, '3\n');
      unitBlobs.set(test.output_sha, '4\r\n');
    }
  }
  return key;
}

test('Validator self-test list shows server newline metadata without changing its saved input', async () => {
  const key = componentFormatCases('validator');
  const before = global.structuredClone(state.document[key]);
  await mount('validator');
  const row = host.querySelector('.component-tests-table tbody tr');
  assert.match(row.textContent, /CRLF/);
  assert.match(row.textContent, /마지막 줄바꿈 없음/);
  assert.deepEqual(formatRequests, [{ sha256: ['format-case-1-input'] }]);
  assert.deepEqual(state.document[key], before);
  assert.deepEqual(normalizeRequests, []);
  assert.deepEqual(requests, []);
});

test('Checker self-test list distinguishes newline metadata for input, answer and contestant output', async () => {
  componentFormatCases('checker');
  await mount('checker');
  const row = host.querySelector('.component-tests-table tbody tr');
  assert.match(row.textContent, /입력/);
  assert.match(row.textContent, /기대 출력/);
  assert.match(row.textContent, /참가자 출력/);
  assert.match(row.textContent, /CRLF/);
  assert.match(row.textContent, /LF/);
  assert.match(row.textContent, /마지막 줄바꿈 없음/);
  assert.match(row.textContent, /마지막 줄바꿈 있음/);
  assert.deepEqual(
    new Set(formatRequests.flatMap((body) => body.sha256)),
    new Set([
      'format-case-1-input',
      'format-case-1-answer',
      'format-case-1-output',
    ]),
  );
  assert.deepEqual(requests, []);
});

test('whole self-test LF conversion requires confirmation and includes records outside the visible page', async () => {
  const key = componentFormatCases('validator', 105);
  const before = global.structuredClone(state.document[key]);
  saveEnabled = true;
  await mount('validator');
  assert.equal(
    host.querySelectorAll('.component-tests-table tbody tr').length,
    20,
  );
  assert.ok(formatRequests.length > 1);
  assert.ok(formatRequests.every((body) => body.sha256.length <= 100));
  await click('전체 LF 변환');
  assert.match(
    host.querySelector('dialog').textContent,
    /전체 자체 테스트를 LF로 변환/,
  );
  assert.deepEqual(normalizeRequests, []);
  assert.deepEqual(state.document[key], before);
  await click('LF로 변환하기');
  await click('작업 사본 저장');
  assert.ok(normalizeRequests.length > 1);
  assert.ok(normalizeRequests.every((body) => body.sha256.length <= 100));
  const converted = state.document[key];
  assert.equal(Object.keys(converted).length, 105);
  for (const [id, test] of Object.entries(before)) {
    assert.deepEqual(converted[id], {
      ...test,
      input_sha: `normalized-${test.input_sha}`,
    });
    assert.equal(
      unitBlobs.get(converted[id].input_sha),
      unitBlobs.get(test.input_sha).replace(/\r\n/g, '\n'),
    );
    assert.ok(unitBlobs.get(converted[id].input_sha).endsWith('7 8\t'));
  }
  assert.deepEqual(unitUploads, []);
});

test('whole Checker LF conversion includes all three file fields while retaining expectations and existing LF blobs', async () => {
  const key = componentFormatCases('checker', 2);
  const before = global.structuredClone(state.document[key]);
  saveEnabled = true;
  await mount('checker');
  await click('전체 LF 변환');
  await click('LF로 변환하기');
  await click('작업 사본 저장');
  for (const [id, test] of Object.entries(before)) {
    assert.deepEqual(state.document[key][id], {
      ...test,
      input_sha: `normalized-${test.input_sha}`,
      output_sha: `normalized-${test.output_sha}`,
    });
    assert.equal(
      unitBlobs.get(state.document[key][id].input_sha).endsWith('\t'),
      true,
    );
    assert.equal(unitBlobs.get(state.document[key][id].output_sha), '4\n');
    assert.equal(state.document[key][id].answer_sha, test.answer_sha);
  }
});

test('default CRLF self-tests with a final newline execute without a manual conversion prompt', async () => {
  const key = componentFormatCases('validator');
  unitBlobs.set('format-case-1-input', '2\r\n7 8\r\n');
  const before = global.structuredClone(state.document[key]);
  await mount('validator');
  assert.match(host.textContent, /저장·실행 시 LF로 자동 보정/);
  await click('테스트 실행');
  assert.equal(host.querySelector('dialog'), null);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.kind, 'validator-tests');
  assert.deepEqual(normalizeRequests, []);
  assert.deepEqual(state.document[key], before);
});

test('self-tests with confirmed LF metadata start directly without a conversion warning', async () => {
  componentFormatCases('validator');
  unitBlobs.set('format-case-1-input', '2\n7 8\n');
  await mount('validator');
  await click('테스트 실행');
  assert.equal(host.querySelector('dialog'), null);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.kind, 'validator-tests');
  assert.deepEqual(normalizeRequests, []);
});

test('missing final newline still requires an explicit choice and never adds EOF automatically', async () => {
  componentFormatCases('validator');
  await mount('validator');
  await click('테스트 실행');
  assert.match(host.querySelector('dialog').textContent, /마지막 줄바꿈 확인/);
  assert.deepEqual(requests, []);
  await click('마지막 줄바꿈 없이 실행');
  assert.equal(requests[0].body.kind, 'validator-tests');
  assert.deepEqual(normalizeRequests, []);
});

test('failed newline metadata remains unknown without blocking automatic LF execution', async () => {
  componentFormatCases('validator');
  formatFailure = new Error('줄바꿈 정보를 불러오지 못했습니다.');
  await mount('validator');
  const row = host.querySelector('.component-tests-table tbody tr');
  assert.match(row.textContent, /확인|알 수 없|불러오/);
  assert.doesNotMatch(row.textContent, /줄바꿈 LF|LF · Unix/);
  await click('테스트 실행');
  assert.equal(host.querySelector('dialog'), null);
  assert.equal(requests[0].body.kind, 'validator-tests');
  assert.deepEqual(normalizeRequests, []);
});

test('a later batch normalization failure never applies an earlier partial LF conversion', async () => {
  const key = componentFormatCases('validator', 105);
  const before = global.structuredClone(state.document[key]);
  normalizeFailure = (body, call) =>
    call > 1 ? new Error('두 번째 변환 요청이 실패했습니다.') : null;
  saveEnabled = true;
  await mount('validator');
  await click('전체 LF 변환');
  await click('LF로 변환하기');
  assert.equal(normalizeRequests.length, 2);
  assert.match(host.textContent, /두 번째 변환 요청이 실패/);
  await click('작업 사본 저장');
  assert.deepEqual(state.document[key], before);
});

test('read-only self-test lists retain newline information without offering an active bulk conversion', async () => {
  componentFormatCases('checker');
  state.problem.role = 'READ';
  await mount('checker');
  assert.match(
    host.querySelector('.component-tests-table tbody tr').textContent,
    /CRLF/,
  );
  const conversion = [...host.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === '전체 LF 변환',
  );
  assert.ok(!conversion || conversion.disabled);
  if (conversion) await act(() => conversion.click());
  assert.deepEqual(normalizeRequests, []);
  assert.deepEqual(requests, []);
});

test('an LF conversion completed after leaving the component page cannot modify its working copy', async () => {
  const key = componentFormatCases('validator');
  const before = global.structuredClone(state.document[key]);
  let resolve;
  normalizeGate = {
    promise: new Promise((done) => {
      resolve = done;
    }),
  };
  saveEnabled = true;
  await mount('validator');
  await click('전체 LF 변환');
  await click('LF로 변환하기');
  const link = host.querySelector('a[href="/problems/p/checker"]');
  assert.ok(link);
  await act(() => link.click());
  await flush();
  await act(() => resolve());
  await flush();
  assert.equal(
    host.querySelector('#location').textContent,
    '/problems/p/checker',
  );
  await click('작업 사본 저장');
  assert.deepEqual(state.document[key], before);
});

test('a source change during LF conversion preserves the new source and cancels the whole conversion', async () => {
  const key = componentFormatCases('validator');
  const before = global.structuredClone(state.document[key]);
  state.document.files['alternate-validator.cpp'] = {
    ...state.document.files['validator.cpp'],
    name: 'alternate-validator.cpp',
    sha256: 'alternate-validator',
  };
  let resolve;
  normalizeGate = {
    promise: new Promise((done) => {
      resolve = done;
    }),
  };
  saveEnabled = true;
  await mount('validator');
  await click('전체 LF 변환');
  await click('LF로 변환하기');
  assert.equal(normalizeRequests.length, 1);
  assert.deepEqual(requests, []);
  // Represent a same-view document update while the request is in flight.
  // Native dialog focus normally prevents a direct click on this control.
  await setControl('사용할 Validator 프로그램', 'alternate-validator.cpp');
  assert.equal(
    control('사용할 Validator 프로그램').value,
    'alternate-validator.cpp',
  );
  await act(() => resolve());
  await flush();
  assert.match(host.textContent, /변환 중 자체 테스트 자료가 변경/);
  assert.doesNotMatch(host.textContent, /줄바꿈을 LF로 변환했습니다/);
  assert.deepEqual(requests, []);
  assert.equal(normalizeRequests.length, 1);
  await click('작업 사본 저장');
  assert.deepEqual(state.document[key], before);
  assert.equal(state.document.validator, 'alternate-validator.cpp');
  assert.deepEqual(
    requests.map((row) => row.url),
    ['/problems/p/working-copy'],
  );
});

test('late newline metadata for a replaced input cannot overwrite the new saved input format', async () => {
  existingUnit('validator');
  unitBlobs.set('unit-input', '2\r\n7 8\r\n');
  let resolve;
  formatGate = {
    promise: new Promise((done) => {
      resolve = done;
    }),
  };
  saveEnabled = true;
  await mount('validator');
  await click('내용 보기·수정');
  await editUnitText('테스트 입력', '3\n7 8 9\n');
  formatGate = null;
  await click('수정');
  await act(() => resolve());
  await flush();
  const row = host.querySelector('.component-tests-table tbody tr');
  assert.doesNotMatch(row.textContent, /CRLF/);
  assert.match(row.textContent, /LF/);
  assert.match(row.textContent, /마지막 줄바꿈 있음/);
  await click('작업 사본 저장');
  assert.equal(state.document.validator_tests.original.input_sha, 'uploaded-1');
  assert.equal(state.document.validator_tests.original.expected, 'INVALID');
  assert.deepEqual(unitUploads, ['3\n7 8 9\n']);
});

async function editUnitText(label, value) {
  const textarea = host.querySelector(`textarea[aria-label="${label}"]`);
  assert.ok(textarea, label);
  await act(() => {
    Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    ).set.call(textarea, value);
    textarea.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await flush();
}
function newlineSettings(label) {
  const settings = host.querySelector(`[aria-label="${label} 줄바꿈 설정"]`);
  assert.ok(settings, `${label} 줄바꿈 설정`);
  return settings;
}
async function changeNewline(label, action) {
  const button = [...newlineSettings(label).querySelectorAll('button')].find(
    (item) => item.textContent.trim() === action,
  );
  assert.ok(button, `${label}: ${action}`);
  assert.equal(button.disabled, false);
  await act(() => button.click());
  await flush();
}

for (const input of ['2\r\n7 8\r\n', '2\n7 8']) {
  test(`saving a default validator self-test normalizes ${input.includes('\r') ? 'CRLF' : 'LF'} without changing EOF or INVALID expectation`, async () => {
    existingUnit('validator');
    unitBlobs.set('unit-input', input);
    saveEnabled = true;
    await mount('validator');
    await click('내용 보기·수정');
    assert.match(
      newlineSettings('테스트 입력').textContent,
      input.includes('\r') ? /줄바꿈 CRLF · Windows/ : /마지막 줄바꿈 없음/,
    );
    await click('수정');
    await click('작업 사본 저장');
    assert.deepEqual(unitUploads, [input.replace(/\r\n?/g, '\n')]);
    assert.equal(
      'preserve_line_endings' in state.document.validator_tests.original,
      false,
    );
    assert.equal(state.document.validator_tests.original.expected, 'INVALID');
  });
}

test('Checker default saving normalizes every data field and omits the false preservation flag', async () => {
  existingUnit('checker');
  const sources = global.structuredClone(state.document.files);
  unitBlobs.set('unit-input', '2  \r\n7 8\t');
  unitBlobs.set('unit-output', '8\r');
  unitBlobs.set('unit-answer', '9\r\n');
  saveEnabled = true;
  await mount('checker');
  await click('내용 보기·수정');
  assert.equal(control('원본 줄바꿈 유지').checked, false);
  await click('수정');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, ['2  \n7 8\t', '8\n', '9\n']);
  assert.equal(state.document.checker_tests.original.expected, 'WRONG_ANSWER');
  assert.equal(
    'preserve_line_endings' in state.document.checker_tests.original,
    false,
  );
  assert.deepEqual(state.document.files, sources);
});

test('original newline preservation survives editing and can be turned off to restore automatic LF', async () => {
  existingUnit('checker');
  state.document.checker_tests.original.preserve_line_endings = true;
  unitBlobs.set('unit-input', '2\r\n7 8');
  unitBlobs.set('unit-output', '8\r');
  unitBlobs.set('unit-answer', '9\r\n');
  saveEnabled = true;
  await mount('checker');
  assert.match(
    host.querySelector('.component-tests-table tbody tr').textContent,
    /원본 유지/,
  );
  await click('내용 보기·수정');
  assert.equal(control('원본 줄바꿈 유지').checked, true);
  await click('수정');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, ['2\r\n7 8', '8\r', '9\r\n']);
  assert.equal(
    state.document.checker_tests.original.preserve_line_endings,
    true,
  );
  await click('내용 보기·수정');
  await act(() => control('원본 줄바꿈 유지').click());
  await click('수정');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads.slice(3), ['2\n7 8', '8\n', '9\n']);
  assert.equal(
    'preserve_line_endings' in state.document.checker_tests.original,
    false,
  );
});

test('whole LF conversion excludes preserved tests even when they share a blob with an automatic test', async () => {
  const key = componentFormatCases('validator', 2);
  const original = state.document[key]['format-case-1'].input_sha;
  state.document[key]['format-case-2'] = {
    ...state.document[key]['format-case-2'],
    input_sha: original,
    preserve_line_endings: true,
  };
  saveEnabled = true;
  await mount('validator');
  await click('전체 LF 변환');
  assert.match(
    host.querySelector('dialog').textContent,
    /원본 줄바꿈 유지.*제외/,
  );
  await click('LF로 변환하기');
  await click('작업 사본 저장');
  assert.equal(
    state.document[key]['format-case-1'].input_sha,
    `normalized-${original}`,
  );
  assert.equal(state.document[key]['format-case-2'].input_sha, original);
  assert.equal(
    state.document[key]['format-case-2'].preserve_line_endings,
    true,
  );
});

test('typing into a preserved self-test keeps mixed original line separators while explicit LF remains available', async () => {
  existingUnit('validator');
  state.document.validator_tests.original.preserve_line_endings = true;
  unitBlobs.set('unit-input', 'a\r\nb\nc\rd');
  saveEnabled = true;
  await mount('validator');
  await click('내용 보기·수정');
  await editUnitText('테스트 입력', 'a\nbb\nc\nd');
  assert.match(newlineSettings('테스트 입력').textContent, /혼합/);
  await click('수정');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, ['a\r\nbb\nc\rd']);
  await click('내용 보기·수정');
  await changeNewline('테스트 입력', 'LF로 변환');
  await click('수정');
  await click('작업 사본 저장');
  assert.equal(unitUploads[1], 'a\nbb\nc\nd');
  assert.equal(
    state.document.validator_tests.original.preserve_line_endings,
    true,
  );
});

test('the normalized working-copy response becomes the local document without causing a second save', async () => {
  existingUnit('validator');
  saveEnabled = true;
  saveTransform = (document) => {
    unitBlobs.set('server-lf', '2\n7 8\n');
    document.validator_tests.original.input_sha = 'server-lf';
    return document;
  };
  await mount('validator');
  await click('내용 보기·수정');
  await setControl('기대 판정', 'VALID');
  await click('수정');
  await click('작업 사본 저장');
  await click('작업 사본 저장');
  assert.equal(requests.length, 1);
  await click('내용 보기·수정');
  assert.equal(
    host.querySelector('textarea[aria-label="테스트 입력"]').value,
    '2\n7 8\n',
  );
  await click('취소');
  await click('테스트 실행');
  assert.deepEqual(
    requests.map((row) => row.url),
    ['/problems/p/working-copy', '/problems/p/jobs'],
  );
});

function testUpload(name, content) {
  const file = new window.File([content], name);
  file.testContent = content;
  file.text = () => {
    throw new Error('Large files must not be decoded in the browser');
  };
  return file;
}
async function uploadTests(files) {
  const input = host.querySelector('input[type="file"][accept=".in,.out,.a"]');
  assert.ok(input);
  Object.defineProperty(input, 'files', { configurable: true, value: files });
  await act(() =>
    input.dispatchEvent(new window.Event('change', { bubbles: true })),
  );
  await flush();
}

test('test file import normalizes text on the server and preserves binary files without decoding them', async () => {
  saveEnabled = true;
  await mount('tests');
  await uploadTests([
    testUpload('first.in', '2  \r\n7 8\t'),
    testUpload('first.out', '8\r'),
    testUpload('binary.in', 'x\0\r\ny'),
  ]);
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, ['2  \r\n7 8\t', '8\r', 'x\0\r\ny']);
  assert.equal(
    state.document.testsets.tests.tests['1'].input_sha,
    'normalized-uploaded-1',
  );
  assert.equal(
    state.document.testsets.tests.tests['1'].answer_sha,
    'normalized-uploaded-2',
  );
  assert.equal(
    state.document.testsets.tests.tests['2'].input_sha,
    'uploaded-3',
  );
  assert.equal(unitBlobs.get('normalized-uploaded-1'), '2  \n7 8\t');
  assert.equal(unitBlobs.get('uploaded-3'), 'x\0\r\ny');
});

test('failed automatic file normalization leaves every test unapplied', async () => {
  normalizeFailure = new Error('서버 줄바꿈 보정 실패');
  saveEnabled = true;
  await mount('tests');
  await uploadTests([
    testUpload('first.in', '1\r\n'),
    testUpload('second.in', '2\r\n'),
  ]);
  assert.match(host.textContent, /서버 줄바꿈 보정 실패/);
  await click('작업 사본 저장');
  assert.deepEqual(state.document.testsets.tests.tests, {});
  assert.deepEqual(requests, []);
});

test('automatic self-test saving leaves NUL data byte-for-byte unchanged', async () => {
  existingUnit('validator');
  // A NUL beyond the bounded binary-sniff prefix can still arrive as UTF-8 text.
  const original = 'x'.repeat(4096) + '\0\r\nz\r';
  unitBlobs.set('unit-input', original);
  saveEnabled = true;
  await mount('validator');
  await click('내용 보기·수정');
  await click('수정');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, []);
  assert.equal(state.document.validator_tests.original.input_sha, 'unit-input');
  assert.equal(unitBlobs.get('unit-input'), original);
  assert.equal(state.document.validator_tests.original.expected, 'INVALID');
  assert.equal(
    'preserve_line_endings' in state.document.validator_tests.original,
    false,
  );
});

test('an existing invalid UTF-8 self-test cannot be overwritten by an empty decoded editor', async () => {
  existingUnit('validator');
  const original = Buffer.from([0xff, 0x0d, 0x0a]);
  unitBlobs.set('unit-input', original);
  await mount('validator');
  await click('내용 보기·수정');
  const save = [...host.querySelectorAll('dialog button')].find(
    (button) => button.textContent === '수정',
  );
  assert.ok(save.disabled);
  await act(() => save.click());
  assert.deepEqual(unitUploads, []);
  assert.equal(state.document.validator_tests.original.input_sha, 'unit-input');
  assert.deepEqual(unitBlobs.get('unit-input'), original);
});

test('metadata-only edits preserve stored binary and invalid UTF-8 judging blobs with their original hashes', async () => {
  const input = Buffer.from([0x61, 0, 0x0d, 0x0a, 0x62]);
  const answer = Buffer.from([0xff, 0x0d, 0x0a]);
  unitBlobs.set('binary-input', input);
  unitBlobs.set('invalid-utf8-answer', answer);
  state.document.testsets.tests.tests['1'] = {
    index: 1,
    input_sha: 'binary-input',
    answer_sha: 'invalid-utf8-answer',
    command: '',
    group: '',
    points: 0,
    description: '',
    sample: false,
  };
  saveEnabled = true;
  await mount('tests');
  await click('입력·출력 보기');
  assert.ok(
    [...host.querySelectorAll('dialog textarea')].every(
      (field) => field.readOnly,
    ),
  );
  await setControl('설명', '메타데이터 수정');
  await click('작업 사본에 반영');
  await click('작업 사본 저장');
  const test = state.document.testsets.tests.tests['1'];
  assert.equal(test.input_sha, 'binary-input');
  assert.equal(test.answer_sha, 'invalid-utf8-answer');
  assert.equal(test.description, '메타데이터 수정');
  assert.deepEqual(unitUploads, []);
  assert.deepEqual(normalizeRequests, []);
  assert.deepEqual(unitBlobs.get('binary-input'), input);
  assert.deepEqual(unitBlobs.get('invalid-utf8-answer'), answer);
});

test('validator self-test converts CRLF explicitly without trimming input or changing its expected verdict', async () => {
  existingUnit('validator');
  const input = '2  \r\n7 8\t';
  unitBlobs.set('unit-input', input);
  state.document.validator_tests.original.expected = 'VALID';
  saveEnabled = true;
  await mount('validator');
  await click('내용 보기·수정');
  assert.match(
    newlineSettings('테스트 입력').textContent,
    /줄바꿈 CRLF · Windows/,
  );
  assert.match(
    newlineSettings('테스트 입력').textContent,
    /마지막 줄바꿈 없음/,
  );
  await changeNewline('테스트 입력', 'LF로 변환');
  assert.doesNotMatch(newlineSettings('테스트 입력').textContent, /CRLF/);
  assert.match(
    newlineSettings('테스트 입력').textContent,
    /마지막 줄바꿈 없음/,
  );
  assert.equal(control('기대 판정').value, 'VALID');
  await click('수정');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, ['2  \n7 8\t']);
  assert.equal(state.document.validator_tests.original.expected, 'VALID');
});

test('validator self-test adds a final newline only when requested and keeps INVALID expectation', async () => {
  existingUnit('validator');
  unitBlobs.set('unit-input', '2\n7 8  ');
  saveEnabled = true;
  await mount('validator');
  await click('내용 보기·수정');
  assert.match(
    newlineSettings('테스트 입력').textContent,
    /마지막 줄바꿈 없음/,
  );
  await changeNewline('테스트 입력', '마지막 줄바꿈 추가');
  assert.match(
    newlineSettings('테스트 입력').textContent,
    /마지막 줄바꿈 있음/,
  );
  assert.equal(control('기대 판정').value, 'INVALID');
  await click('수정');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, ['2\n7 8  \n']);
  assert.equal(state.document.validator_tests.original.expected, 'INVALID');
});

test('checker newline actions affect only the selected input or output field', async () => {
  existingUnit('checker');
  unitBlobs.set('unit-input', '1  \r\n2');
  unitBlobs.set('unit-answer', '3\r\n');
  unitBlobs.set('unit-output', '4\r\n5');
  saveEnabled = true;
  await mount('checker');
  await click('내용 보기·수정');
  await act(() => control('원본 줄바꿈 유지').click());
  for (const label of ['테스트 입력', '기대 출력', '검사할 참가자 출력'])
    assert.match(newlineSettings(label).textContent, /줄바꿈 CRLF · Windows/);
  await changeNewline('기대 출력', 'LF로 변환');
  assert.doesNotMatch(newlineSettings('기대 출력').textContent, /CRLF/);
  assert.match(newlineSettings('테스트 입력').textContent, /CRLF/);
  assert.match(newlineSettings('검사할 참가자 출력').textContent, /CRLF/);
  await changeNewline('검사할 참가자 출력', 'LF로 변환');
  assert.equal(control('기대 판정').value, 'WRONG_ANSWER');
  await click('수정');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, ['1  \r\n2', '4\n5', '3\n']);
  assert.equal(state.document.checker_tests.original.expected, 'WRONG_ANSWER');
});

test('oversized self-test content cannot be transformed or overwritten by its visible prefix', async () => {
  existingUnit('validator');
  const input = '1\r\n'.repeat(5001);
  unitBlobs.set('unit-input', input);
  saveEnabled = true;
  await mount('validator');
  await click('내용 보기·수정');
  assert.ok(host.querySelector('textarea[aria-label="테스트 입력"]').readOnly);
  assert.equal(
    host.querySelector('[aria-label="테스트 입력 줄바꿈 설정"]'),
    null,
  );
  await click('수정');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, [input.replace(/\r\n/g, '\n')]);
  assert.equal(state.document.validator_tests.original.expected, 'INVALID');
});

test('saving registered test data automatically normalizes input, answer and statement examples', async () => {
  const test = {
    index: 1,
    input_sha: 'unit-input',
    answer_sha: 'unit-answer',
    command: 'gen 1',
    group: '',
    points: 0,
    description: 'Windows 입력',
    sample: true,
    statement_input: '1\r\n',
    statement_output: '2\r',
    verify_statement_io: true,
  };
  state.document.testsets.tests.tests['1'] = test;
  unitBlobs.set('unit-input', '1  \r\n2');
  unitBlobs.set('unit-answer', '2\r\n');
  saveEnabled = true;
  await mount('tests');
  await click('입력·출력 보기');
  assert.match(
    newlineSettings('테스트 입력').textContent,
    /줄바꿈 CRLF · Windows/,
  );
  await click('작업 사본에 반영');
  await click('작업 사본 저장');
  assert.deepEqual(unitUploads, []);
  assert.deepEqual(state.document.testsets.tests.tests['1'], {
    ...test,
    input_sha: 'normalized-unit-input',
    answer_sha: 'normalized-unit-answer',
    statement_input: '1\n',
    statement_output: '2\n',
  });
});

for (const kind of ['validator', 'checker']) {
  test(`${kind} existing self-test loads its saved content and edits the same case`, async () => {
    const key = existingUnit(kind);
    saveEnabled = true;
    await mount(kind);
    await click('내용 보기·수정');
    assert.equal(
      host.querySelector('[aria-label="테스트 입력"]').value,
      '3\n1 2 3\n',
    );
    assert.equal(
      control('기대 판정').value,
      kind === 'checker' ? 'WRONG_ANSWER' : 'INVALID',
    );
    if (kind === 'checker') {
      assert.equal(host.querySelector('[aria-label="기대 출력"]').value, '6\n');
      assert.equal(
        host.querySelector('[aria-label="검사할 참가자 출력"]').value,
        '5\n',
      );
      await editUnitText('기대 출력', '10\n');
      await editUnitText('검사할 참가자 출력', '10\n');
    }
    await editUnitText('테스트 입력', '4\n1 2 3 4\n');
    await setControl('기대 판정', kind === 'checker' ? 'OK' : 'VALID');
    await click('수정');
    assert.equal(host.querySelector('dialog'), null);
    await click('작업 사본 저장');
    assert.deepEqual(Object.keys(state.document[key]), ['original']);
    assert.deepEqual(state.document[key].original, {
      input_sha: 'uploaded-1',
      output_sha: kind === 'checker' ? 'uploaded-2' : null,
      answer_sha: kind === 'checker' ? 'uploaded-3' : null,
      expected: kind === 'checker' ? 'OK' : 'VALID',
    });
    assert.deepEqual(
      unitUploads,
      kind === 'checker' ? ['4\n1 2 3 4\n', '10\n', '10\n'] : ['4\n1 2 3 4\n'],
    );
  });
}

test('cancelling a self-test edit leaves its existing contents untouched', async () => {
  existingUnit('validator');
  await mount('validator');
  await click('내용 보기·수정');
  await editUnitText('테스트 입력', 'discard this');
  await click('취소');
  assert.deepEqual(unitUploads, []);
  await click('내용 보기·수정');
  assert.equal(
    host.querySelector('[aria-label="테스트 입력"]').value,
    '3\n1 2 3\n',
  );
});

test('a failed self-test content load prevents empty overwrites and can be retried', async () => {
  existingUnit('checker');
  unitBlobFailure = new Error('자료를 불러오지 못했습니다.');
  await mount('checker');
  await click('내용 보기·수정');
  assert.match(
    host.querySelector('dialog').textContent,
    /자료를 불러오지 못했습니다/,
  );
  const save = [...host.querySelectorAll('dialog button')].find(
    (el) => el.textContent === '수정',
  );
  assert.ok(save.disabled);
  assert.equal(host.querySelector('[aria-label="테스트 입력"]'), null);
  assert.deepEqual(unitUploads, []);
  unitBlobFailure = null;
  await click('다시 불러오기');
  assert.equal(
    host.querySelector('[aria-label="테스트 입력"]').value,
    '3\n1 2 3\n',
  );
  assert.equal(save.disabled, false);
});

test('read-only users can inspect every checker field without editing or uploading', async () => {
  existingUnit('checker');
  state.problem.role = 'READ';
  await mount('checker');
  await click('내용 보기');
  for (const label of ['테스트 입력', '기대 출력', '검사할 참가자 출력']) {
    assert.ok(host.querySelector(`[aria-label="${label}"]`).readOnly);
    for (const button of newlineSettings(label).querySelectorAll('button')) {
      assert.ok(button.disabled);
      await act(() => button.click());
    }
  }
  assert.ok(control('기대 판정').disabled);
  assert.equal(
    [...host.querySelectorAll('dialog button')].some(
      (el) => el.textContent === '수정',
    ),
    false,
  );
  assert.deepEqual(unitUploads, []);
});

test('a self-test upload failure keeps the edited values for retry and does not change the case', async () => {
  existingUnit('validator');
  unitUploadFailure = new Error('저장에 실패했습니다.');
  await mount('validator');
  await click('내용 보기·수정');
  await editUnitText('테스트 입력', 'edited\n');
  await click('수정');
  assert.match(host.querySelector('dialog').textContent, /저장에 실패했습니다/);
  assert.equal(
    host.querySelector('[aria-label="테스트 입력"]').value,
    'edited\n',
  );
  assert.equal(state.document.validator_tests.original.input_sha, 'unit-input');
  assert.deepEqual(unitUploads, []);
  unitUploadFailure = null;
  await click('수정');
  assert.equal(host.querySelector('dialog'), null);
});

function packageIncompatible(details = {}) {
  return new (source('lib/api.ts').ApiError)(400, {
    code: 'zoj_incompatible',
    message: 'ZOJ에서 지원하지 않는 문제 구성입니다.',
    issues: [],
    unsupported_extra_validators: [],
    unsupported_solution_files: [],
    ...details,
  });
}

test('ZOJ package preflight shows both cause file lists and keeps unrelated issues without a long toast', async () => {
  const before = global.structuredClone(state.document);
  requestError = packageIncompatible({
    unsupported_extra_validators: ['second.cpp', 'second.cpp', null],
    unsupported_solution_files: ['grader+#<img>.cpp'],
    issues: [
      '추가 Validator(second.cpp)는 지원되지 않습니다.',
      '풀이 결합 파일(grader+#<img>.cpp)은 지원되지 않습니다.',
      '그룹·부분 점수는 지원하지 않습니다.',
      '그룹·부분 점수는 지원하지 않습니다.',
    ],
  });
  await mount('packages');
  await click('패키지 준비');
  const notice = host.querySelector('[aria-label="ZOJ 패키지 호환성 안내"]');
  assert.ok(notice);
  assert.equal(document.activeElement, notice);
  assert.match(notice.textContent, /작업 생성 전 호환성 검사에서 중단/);
  assert.match(notice.textContent, /커밋본 기준.*현재 작업 사본과 다를/s);
  assert.match(notice.textContent, /추가 Validator · 1개/);
  assert.match(notice.textContent, /기본 Validator 하나에 통합/);
  assert.match(notice.textContent, /필수 grader라면 해제하지 말고/);
  assert.match(notice.textContent, /저장·커밋하고 다시 생성/);
  assert.match(notice.textContent, /검증을 끄더라도.*호환성 검사/s);
  assert.equal(
    (notice.textContent.match(/그룹·부분 점수는 지원하지 않습니다/g) || [])
      .length,
    1,
  );
  assert.doesNotMatch(
    notice.textContent,
    /추가 Validator\(second|풀이 결합 파일\(grader/,
  );
  assert.equal(notice.querySelectorAll('li code').length, 2);
  assert.equal(notice.querySelector('img'), null);
  assert.equal(
    notice.querySelectorAll('ul[tabindex="0"][aria-label]').length,
    2,
  );
  assert.deepEqual(
    [...notice.querySelectorAll('a')].map((a) => a.getAttribute('href')),
    [
      '/problems/p/validator',
      '/problems/p/files?file=' + encodeURIComponent('grader+#<img>.cpp'),
    ],
  );
  assert.deepEqual(state.document, before);
  assert.equal(requests.length, 1);
  assert.equal(
    jobs.some((j) => j.id === 'new-package'),
    false,
  );
  assert.doesNotMatch(
    host.querySelector('.workspace-main > .notice')?.textContent || '',
    /ZOJ에서 지원하지 않는/,
  );
});

test('Additional Validator guidance opens the actual selected program settings without changing them', async () => {
  state.document.files['extra.cpp'] = {
    ...state.document.files['validator.cpp'],
    name: 'extra.cpp',
  };
  state.document.extra_validators = ['extra.cpp'];
  requestError = packageIncompatible({
    unsupported_extra_validators: ['extra.cpp'],
  });
  await mount('packages');
  const before = global.structuredClone(state.document);
  await click('패키지 준비');
  const notice = host.querySelector('.package-compatibility');
  assert.doesNotMatch(notice.textContent, /풀이와 함께 컴파일하는 파일/);
  await act(async () =>
    notice.querySelector('a[href="/problems/p/validator"]').click(),
  );
  await flush();
  const selected = [
    ...host.querySelectorAll('.component-extra-validators label'),
  ].find((label) => label.textContent.trim() === 'extra.cpp');
  assert.ok(selected.querySelector('input').checked);
  assert.equal(host.querySelector('.package-compatibility'), null);
  assert.deepEqual(state.document, before);
  assert.equal(requests.length, 1);
});

test('Imported grader flag on a Python file can be inspected and disabled through the exact file link', async () => {
  const name = 'imported_grader.py';
  state.document.files[name] = {
    ...state.document.files['validator.cpp'],
    name,
    language: 'python3',
    roles: [],
    compile_with_solution: true,
  };
  requestError = packageIncompatible({ unsupported_solution_files: [name] });
  await mount('packages');
  await click('패키지 준비');
  const notice = host.querySelector('.package-compatibility');
  assert.doesNotMatch(notice.textContent, /추가 Validator ·/);
  const link = notice.querySelector('a');
  assert.equal(
    link.getAttribute('href'),
    `/problems/p/files?file=${encodeURIComponent(name)}`,
  );
  await act(async () => link.click());
  await flush();
  const dialog = host.querySelector('dialog');
  const label = [...dialog.querySelectorAll('label')].find(
    (label) => label.textContent.trim() === '풀이와 함께 컴파일 (grader)',
  );
  assert.ok(label);
  const flag = label.querySelector('input');
  assert.ok(flag.checked);
  await act(async () => flag.click());
  await flush();
  assert.ok(dialog.contains(flag));
  assert.equal(flag.checked, false);
  assert.equal(state.document.files[name].compile_with_solution, true);
  assert.equal(requests.length, 1);
  await click('작업 사본에 반영');
  assert.equal(host.querySelector('dialog'), null);
  assert.match(
    host.querySelector('.working-state').textContent,
    /저장하지 않은 변경/,
  );
  assert.equal(requests.length, 1);
});

for (const details of [
  {
    issues: [
      '추가 validator와 풀이 결합 파일은 ZOJ 채점에서 동일하게 실행되지 않습니다.',
    ],
  },
  {
    message:
      '추가 validator와 풀이 결합 파일은 ZOJ 채점에서 동일하게 실행되지 않습니다.',
  },
]) {
  test(`Older package error supports ${details.issues ? 'issues' : 'message'} without inventing filenames or requiring both causes`, async () => {
    const error = packageIncompatible(details);
    delete error.details.unsupported_extra_validators;
    delete error.details.unsupported_solution_files;
    requestError = error;
    await mount('packages');
    await click('패키지 준비');
    const notice = host.querySelector('.package-compatibility');
    assert.ok(notice);
    assert.match(notice.textContent, /추가 validator와 풀이 결합 파일은/);
    assert.match(notice.textContent, /필수.*무작정 해제하지/s);
    assert.equal(notice.querySelectorAll('code').length, 0);
    assert.deepEqual(
      [...notice.querySelectorAll('a')].map((a) => a.getAttribute('href')),
      ['/problems/p/validator', '/problems/p/files'],
    );
  });
}

test('Package compatibility preserves other reasons with empty or malformed structured fields', async () => {
  requestError = packageIncompatible({
    issues: [
      '대화형 문제는 지원하지 않습니다.',
      null,
      '',
      '그룹별 점수를 지원하지 않습니다.',
    ],
    unsupported_extra_validators: 'unexpected',
    unsupported_solution_files: [false, {}],
  });
  await mount('packages');
  await click('패키지 준비');
  const notice = host.querySelector('.package-compatibility');
  assert.match(notice.textContent, /대화형 문제는 지원하지 않습니다/);
  assert.match(notice.textContent, /그룹별 점수를 지원하지 않습니다/);
  assert.equal(notice.querySelectorAll('a').length, 0);
});

test('Changing package format clears compatibility guidance permanently and a new ordinary error uses the normal notice', async () => {
  requestError = packageIncompatible({
    unsupported_extra_validators: ['before.cpp'],
  });
  await mount('packages');
  await click('패키지 준비');
  assert.ok(host.querySelector('.package-compatibility'));
  await setControl('패키지 형식', 'editor');
  assert.equal(host.querySelector('.package-compatibility'), null);
  await setControl('패키지 형식', 'zoj');
  assert.equal(host.querySelector('.package-compatibility'), null);
  requestError = new Error('새 요청의 연결이 끊겼습니다.');
  await click('패키지 준비');
  assert.equal(host.querySelector('.package-compatibility'), null);
  assert.match(host.textContent, /새 요청의 연결이 끊겼습니다/);
});

test('A remote new commit clears package compatibility guidance before updating the working copy', async () => {
  requestError = packageIncompatible({
    unsupported_solution_files: ['old.cpp'],
  });
  await mount('packages');
  await click('패키지 준비');
  assert.ok(host.querySelector('.package-compatibility'));
  await remoteCommit(2);
  assert.equal(host.querySelector('.package-compatibility'), null);
  assert.match(host.querySelector('.working-state').textContent, /공유 r2/);
  assert.equal(state.problem.revision, 1);
});

for (const transition of ['format', 'commit', 'page']) {
  test(`A late package preflight rejection is ignored after ${transition} changes`, async () => {
    let reject;
    requestGate = {
      promise: new Promise((resolve, fail) => {
        reject = fail;
      }),
    };
    await mount('packages');
    await click('패키지 준비');
    assert.equal(requests.length, 1);
    if (transition === 'format') {
      await setControl('패키지 형식', 'linux');
      await setControl('패키지 형식', 'zoj');
    } else if (transition === 'commit') await remoteCommit(2);
    else {
      const link = [...host.querySelectorAll('a')].find(
        (a) => a.getAttribute('href') === '/problems/p/validator',
      );
      await act(async () => link.click());
      await flush();
    }
    await act(async () =>
      reject(
        packageIncompatible({ unsupported_solution_files: ['stale.cpp'] }),
      ),
    );
    await flush();
    assert.equal(host.querySelector('.package-compatibility'), null);
    assert.doesNotMatch(host.textContent, /stale\.cpp/);
  });
}

for (const setting of ['sets', 'language', 'verification']) {
  test(`Changing package ${setting} clears the previous request guidance`, async () => {
    state.document.statements.english = {
      ...state.document.statements.korean,
      name: 'Sum',
    };
    requestError = packageIncompatible({
      issues: ['선택한 세트의 그룹별 점수를 지원하지 않습니다.'],
    });
    await mount('packages');
    await click('패키지 준비');
    assert.ok(host.querySelector('.package-compatibility'));
    if (setting === 'sets')
      await selectSets('ZOJ에서 사용할 테스트 세트', ['extra']);
    else if (setting === 'language')
      await setControl('ZOJ 기본 지문 언어', 'english');
    else
      await act(() =>
        host.querySelector('[aria-label="패키지 생성 전 검증"]').click(),
      );
    await flush();
    assert.equal(host.querySelector('.package-compatibility'), null);
  });
}

test('Slow execution environment response does not hide an already rejected ZOJ package', async () => {
  const environment = await get('/execution-environment');
  let resolve;
  environmentGate = {
    promise: new Promise((done) => {
      resolve = done;
    }),
  };
  requestError = packageIncompatible({
    unsupported_extra_validators: ['extra.cpp'],
  });
  await mount('packages');
  assert.match(host.textContent, /서버의 실행 한도를 확인하고 있습니다/);
  await click('패키지 준비');
  assert.ok(host.querySelector('.package-compatibility'));
  await act(async () => resolve(environment));
  await flush();
  assert.ok(host.querySelector('.package-compatibility'));
  assert.match(host.textContent, /세트당 테스트 최대/);
});

test('A structured package error without issues retains the complete fallback message', async () => {
  requestError = packageIncompatible({
    unsupported_extra_validators: ['extra.cpp'],
    message:
      '추가 Validator(extra.cpp)는 지원되지 않습니다. 별도의 지문 설정도 확인하세요.',
  });
  await mount('packages');
  await click('패키지 준비');
  assert.match(
    host.querySelector('.package-compatibility').textContent,
    /별도의 지문 설정도 확인하세요/,
  );
});

function addValidatorSource(name, roles = ['validator']) {
  state.document.files[name] = {
    ...state.document.files['validator.cpp'],
    name,
    roles,
  };
}
function extraValidatorCheckbox(name) {
  const label = [
    ...host.querySelectorAll('.component-extra-validators label.checkbox'),
  ].find((item) => item.textContent.trim() === name);
  return label?.querySelector('input');
}
function duplicateValidatorButton() {
  return [...host.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === '중복 추가 연결 해제',
  );
}

test('Validator selection removes only the newly selected primary from extra connections', async () => {
  addValidatorSource('next.cpp');
  addValidatorSource('keep.cpp');
  state.document.extra_validators = ['keep.cpp'];
  saveEnabled = true;
  await mount('validator');
  await act(async () => extraValidatorCheckbox('next.cpp').click());
  await flush();
  assert.ok(extraValidatorCheckbox('next.cpp').checked);
  await setControl('사용할 Validator 프로그램', 'next.cpp');
  assert.equal(control('사용할 Validator 프로그램').value, 'next.cpp');
  assert.equal(extraValidatorCheckbox('next.cpp'), undefined);
  assert.ok(extraValidatorCheckbox('keep.cpp').checked);
  assert.equal(extraValidatorCheckbox('validator.cpp').checked, false);
  assert.equal(duplicateValidatorButton(), undefined);
  assert.deepEqual(requests, []);
  await click('작업 사본 저장');
  assert.equal(state.document.validator, 'next.cpp');
  assert.deepEqual(state.document.extra_validators, ['keep.cpp']);
  assert.deepEqual(Object.keys(state.document.files), [
    'validator.cpp',
    'next.cpp',
    'keep.cpp',
  ]);
  assert.deepEqual(
    requests.map((request) => request.url),
    ['/problems/p/working-copy'],
  );
});

test('Existing duplicate Validator connections remain unchanged until explicit cleanup preserves the primary and other extras', async () => {
  addValidatorSource('keep.cpp');
  state.document.extra_validators = [
    'validator.cpp',
    'keep.cpp',
    'validator.cpp',
  ];
  const before = global.structuredClone(state.document);
  saveEnabled = true;
  await mount('validator');
  assert.equal(control('사용할 Validator 프로그램').value, 'validator.cpp');
  assert.ok(duplicateValidatorButton());
  assert.match(
    host.querySelector('.component-extra-validators .notice').textContent,
    /기본 프로그램은 유지/,
  );
  assert.deepEqual(state.document, before);
  assert.deepEqual(requests, []);
  assert.doesNotMatch(
    host.querySelector('.working-state').textContent,
    /저장하지 않은 변경/,
  );
  await click('중복 추가 연결 해제');
  assert.equal(duplicateValidatorButton(), undefined);
  assert.equal(control('사용할 Validator 프로그램').value, 'validator.cpp');
  assert.ok(extraValidatorCheckbox('keep.cpp').checked);
  assert.match(
    host.querySelector('.working-state').textContent,
    /저장하지 않은 변경/,
  );
  assert.deepEqual(state.document, before);
  assert.deepEqual(requests, []);
  await click('작업 사본 저장');
  assert.equal(state.document.validator, 'validator.cpp');
  assert.deepEqual(state.document.extra_validators, ['keep.cpp']);
  assert.deepEqual(state.document.files, before.files);
  assert.equal(state.problem.revision, 1);
  assert.deepEqual(
    requests.map((request) => request.url),
    ['/problems/p/working-copy'],
  );
});

for (const [role, permissions] of [
  ['READ', []],
  ['OWNER', ['execute']],
]) {
  test(`Duplicate Validator cleanup respects explicit edit permissions for ${role}`, async () => {
    state.problem.role = role;
    state.problem.permissions = permissions;
    state.document.extra_validators = ['validator.cpp'];
    const before = global.structuredClone(state.document);
    await mount('validator');
    const cleanup = duplicateValidatorButton();
    assert.ok(cleanup.disabled);
    assert.match(
      host.querySelector('.component-extra-validators .notice').textContent,
      /파일·구성요소 편집 권한/,
    );
    await act(async () => cleanup.click());
    await setControl('사용할 Validator 프로그램', '');
    assert.equal(control('사용할 Validator 프로그램').value, 'validator.cpp');
    assert.ok(duplicateValidatorButton());
    assert.deepEqual(state.document, before);
    assert.deepEqual(requests, []);
  });
}

test('A delegated file editor can explicitly clean duplicate Validator connections', async () => {
  state.problem.role = 'READ';
  state.problem.permissions = ['edit_files'];
  state.document.extra_validators = ['validator.cpp'];
  saveEnabled = true;
  await mount('validator');
  assert.equal(duplicateValidatorButton().disabled, false);
  await click('중복 추가 연결 해제');
  await click('작업 사본 저장');
  assert.equal(state.document.validator, 'validator.cpp');
  assert.deepEqual(state.document.extra_validators, []);
});

test('Running Validator self-tests does not silently alter existing duplicate connections', async () => {
  state.document.extra_validators = ['validator.cpp'];
  const before = global.structuredClone(state.document);
  await mount('validator');
  await click('테스트 실행');
  assert.deepEqual(state.document, before);
  assert.deepEqual(
    requests.map((request) => request.url),
    ['/problems/p/jobs'],
  );
  assert.equal(requests[0].body.kind, 'validator-tests');
});

test('Clearing the primary Validator does not promote an extra Validator automatically', async () => {
  addValidatorSource('extra.cpp');
  state.document.extra_validators = ['extra.cpp'];
  saveEnabled = true;
  await mount('validator');
  await setControl('사용할 Validator 프로그램', '');
  assert.equal(control('사용할 Validator 프로그램').value, '');
  assert.ok(extraValidatorCheckbox('extra.cpp').checked);
  assert.equal(duplicateValidatorButton(), undefined);
  await click('작업 사본 저장');
  assert.equal(state.document.validator, '');
  assert.deepEqual(state.document.extra_validators, ['extra.cpp']);
});

test('Selecting a Checker does not remove that file from extra Validator connections', async () => {
  addValidatorSource('shared.cpp', ['checker', 'validator']);
  state.document.extra_validators = ['shared.cpp'];
  saveEnabled = true;
  await mount('checker');
  await setControl('사용할 Checker 프로그램', 'shared.cpp');
  await click('작업 사본 저장');
  assert.equal(state.document.checker, 'shared.cpp');
  assert.equal(state.document.validator, 'validator.cpp');
  assert.deepEqual(state.document.extra_validators, ['shared.cpp']);
});

test('Workspace breadcrumbs use the current document title instead of the problem slug and follow updated working copies', async () => {
  await mount('validator');
  const currentTitle = () =>
    host.querySelector('nav[aria-label="문제 위치"] [aria-current="page"]');
  assert.equal(currentTitle().textContent, state.document.info.name);
  assert.notEqual(currentTitle().textContent, state.problem.slug);
  state.problem.revision = 2;
  updateSnapshot = global.structuredClone(state);
  updateSnapshot.base_revision = 2;
  updateSnapshot.document.info.name = '업데이트한 실제 문제 제목';
  await remoteCommit(2);
  await click('업데이트');
  assert.equal(currentTitle().textContent, '업데이트한 실제 문제 제목');
  assert.equal(
    host.querySelector('nav[aria-label="문제 위치"] a').getAttribute('href'),
    '/problems',
  );
});

test('C header warning prevents autosave and job creation until explicit override', async () => {
  saveEnabled = true;
  addValidatorSource('selected.cpp');
  unitBlobs.set('validator', '#include <String>\nint main() {}\n');
  await mount('validator');
  await setControl('사용할 Validator 프로그램', 'selected.cpp');
  await click('테스트 실행');
  assert.match(host.querySelector('dialog').textContent, /selected.cpp/);
  assert.match(host.querySelector('dialog').textContent, /1행/);
  assert.deepEqual(requests, []);
  await click('그대로 실행');
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url, '/problems/p/working-copy');
  assert.equal(requests[1].body.kind, 'validator-tests');
  assert.equal(requests[1].body.version, 2);
});

test('C header warning cancel leaves code untouched and displays no error', async () => {
  unitBlobs.set('validator', '#include <String>\r\n');
  await mount('validator');
  await click('테스트 실행');
  await click('코드 수정');
  assert.equal(requests.length, 0);
  assert.equal(unitBlobs.get('validator'), '#include <String>\r\n');
  assert.equal(host.querySelector('.notice.error'), null);
  assert.equal(host.querySelector('dialog'), null);
});

test('C header package check uses committed revision instead of a different working copy', async () => {
  headerRevisionDocument = global.structuredClone(state.document);
  headerRevisionDocument.files['validator.cpp'].sha256 = 'committed-validator';
  unitBlobs.set('committed-validator', '#include <String>\n');
  unitBlobs.set('validator', '#include <string>\n');
  await mount('packages');
  await click('패키지 준비');
  assert.match(host.querySelector('dialog').textContent, /String/);
  assert.deepEqual(requests, []);
  await click('그대로 실행');
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.revision, 1);
});

test('C header warning is invalidated by a changed working copy without saving or error', async () => {
  addValidatorSource('safe.cpp');
  state.document.files['safe.cpp'].sha256 = 'safe';
  unitBlobs.set('safe', '#include <string>\n');
  unitBlobs.set('validator', '#include <String>\n');
  await mount('validator');
  await click('테스트 실행');
  assert.ok(host.querySelector('dialog'));
  await setControl('사용할 Validator 프로그램', 'safe.cpp');
  assert.equal(host.querySelector('dialog'), null);
  assert.deepEqual(requests, []);
  assert.equal(host.querySelector('.notice.error'), null);
});

function verifiedPublicationJob(id = 'verified-update') {
  const result = job(id, 'package', '공개 문제 수정 검증');
  result.result.package = {
    format: 'zoj',
    verified: true,
    filename: 'verified.zoj.zip',
    size: 100,
  };
  return result;
}

function importedPublication(kind = 'managed') {
  state.import_source = { kind, reference: '80', revision: 2 };
  state.document.info.tags = ['기존 메모'];
  problemPublications = {
    configured: true,
    requests: [],
    base_revision: 2,
    targets: [
      {
        id: '80',
        title: '수정 중인 문제',
        revision: 2,
        source_kind: 'editor',
        algorithm_ids: ['implementation', 'unknown'],
      },
    ],
  };
  jobs = [verifiedPublicationJob()];
}

test('verified legacy drafts inherit classifications for the pinned public revision without editing the draft', async () => {
  importedPublication();
  await mount('invocations?job=verified-update');
  const card = host.querySelector('[aria-label="문제집 공개 요청"]');
  assert.match(card.textContent, /기존 분류 유지 · 구현/);
  assert.doesNotMatch(card.textContent, /unknown|기존 메모/);
  assert.deepEqual(state.document.info.tags, ['기존 메모']);
  await click('수정 검토 요청');
  await click('수정본 검토 요청');
  assert.deepEqual(
    requests.map((request) => request.body),
    [
      {
        job_id: 'verified-update',
        target_problem_id: '80',
        expected_revision: 2,
      },
    ],
  );
});

test('the overview shows inherited tags, allows replacement and preserves notes', async () => {
  importedPublication('published');
  saveEnabled = true;
  await mount('overview');
  const panel = host.querySelector('.algorithm-picker');
  assert.match(panel.textContent, /기존 분류 유지 · 구현/);
  assert.ok(panel.querySelector('[aria-label="구현"]').disabled);
  assert.deepEqual(state.document.info.tags, ['기존 메모']);
  const search = panel.querySelector('input[type=search]');
  await act(() => search.focus());
  await act(() => panel.querySelector('[role=option]').click());
  await act(() => panel.querySelector('[aria-label="구현 제거"]').click());
  await click('작업 사본 저장');
  assert.deepEqual(state.document.info.tags, [
    '기존 메모',
    '다이나믹 프로그래밍',
  ]);
});

test('a draft classification takes priority over the published fallback', async () => {
  importedPublication('published');
  state.document.info.tags = ['bfs'];
  await mount('invocations?job=verified-update');
  const card = host.querySelector('[aria-label="문제집 공개 요청"]');
  assert.match(card.textContent, /알고리즘 분류 · 너비 우선 탐색/);
  assert.doesNotMatch(card.textContent, /기존 분류 유지|구현/);
});

for (const reason of [
  'unclassified',
  'unknown',
  'other problem',
  'stale revision',
  'unpinned',
  'unverified',
]) {
  test(
    'inherited classifications cannot unlock an invalid request: ' + reason,
    async () => {
      importedPublication();
      const target = problemPublications.targets[0];
      if (reason === 'unclassified') target.algorithm_ids = [];
      if (reason === 'unknown') target.algorithm_ids = ['unknown'];
      if (reason === 'other problem') target.id = '81';
      if (reason === 'stale revision') target.revision = 3;
      if (reason === 'unpinned') delete problemPublications.base_revision;
      if (reason === 'unverified') jobs[0].result.package.verified = false;
      await mount('invocations?job=verified-update');
      const card = host.querySelector('[aria-label="문제집 공개 요청"]');
      assert.ok(card.querySelector('button.primary').disabled);
      assert.equal(requests.length, 0);
    },
  );
}

for (const section of ['overview', 'invocations?job=verified-update']) {
  test(
    'original project links to the approved version in ' + section,
    async () => {
      problemPublications = {
        configured: true,
        public_origin: 'https://problems.zoj.kr',
        requests: [],
        targets: [
          {
            id: '21',
            title: '기존 문제',
            revision: 4,
            source_kind: 'editor',
            editor_project_id: 'p',
          },
        ],
      };
      jobs = [verifiedPublicationJob()];
      await mount(section);
      const guide = host.querySelector('[aria-label="최신 승인본 안내"]');
      assert.equal(
        guide.querySelector('a').href,
        'https://problems.zoj.kr/problems/21',
      );
      assert.ok(
        !host.querySelector('[aria-label="문제집 공개 요청"] button.primary'),
      );
      assert.deepEqual(requests, []);
    },
  );
}
test('an unrelated target can never turn a new publication into a replacement', async () => {
  problemPublications = {
    configured: true,
    requests: [],
    targets: [
      { id: '7', title: '기존 문제', revision: 4, source_kind: 'contest' },
    ],
  };
  state.document.info.tags = ['bfs'];
  jobs = [verifiedPublicationJob()];
  await mount('invocations?job=verified-update');
  const card = host.querySelector('[aria-label="문제집 공개 요청"]');
  assert.equal(card.querySelectorAll('input[type=radio]').length, 0);
  assert.equal(
    card.querySelector('button.primary').textContent.trim(),
    '공개 검토 요청',
  );
  assert.equal(card.querySelector('button.primary').disabled, false);
});
for (const kind of ['managed', 'published']) {
  test(
    'even explicitly tagged drafts cannot submit stale ' + kind + ' updates',
    async () => {
      importedPublication(kind);
      state.document.info.tags = ['bfs'];
      problemPublications.targets[0].revision = 3;
      await mount('invocations?job=verified-update');
      const card = host.querySelector('[aria-label="문제집 공개 요청"]');
      assert.ok(card.querySelector('button.primary').disabled);
      const guide = card.querySelector('.source-guide a');
      assert.equal(
        guide.href,
        kind === 'managed'
          ? 'https://admin.zoj.kr/problems/manage/80'
          : 'https://problems.zoj.kr/problems/80',
      );
      assert.equal(requests.length, 0);
    },
  );
}
test('refreshing the approved version blocks the open confirmation dialog', async () => {
  importedPublication('published');
  await mount('invocations?job=verified-update');
  await click('수정 검토 요청');
  problemPublications = {
    ...problemPublications,
    targets: [{ ...problemPublications.targets[0], revision: 3 }],
  };
  await click('상태 새로고침');
  assert.match(host.querySelector('dialog[open]').textContent, /리비전이 변경/);
  assert.ok(host.querySelector('dialog[open] button.primary').disabled);
  assert.deepEqual(requests, []);
});

test('change-request feedback preserves access to the existing public problem', async () => {
  problemPublications = {
    configured: true,
    public_origin: 'https://problems.zoj.kr',
    requests: [
      {
        id: 'update-request',
        title: '검토 중인 수정본',
        status: 'changes_requested',
        source_revision: 3,
        created_at: '2026-12-02T00:00:00Z',
        review_note: '경계 테스트를 보강해 주세요.',
        request_kind: 'update',
        target_problem_id: '21',
        base_revision: 2,
      },
    ],
  };
  jobs = [verifiedPublicationJob()];
  await mount('invocations?job=verified-update');
  const card = host.querySelector('[aria-label="문제집 공개 요청"]');
  assert.match(card.textContent, /수정 요청/);
  assert.match(card.textContent, /경계 테스트를 보강/);
  const link = [...card.querySelectorAll('a')].find((a) =>
    a.textContent.includes('현재 공개 문제 보기'),
  );
  assert.equal(link.href, 'https://problems.zoj.kr/problems/21');
});

for (const invalid of ['unverified', 'stale'])
  test(`publication update stays blocked for ${invalid} packages`, async () => {
    importedPublication('published');
    const current = verifiedPublicationJob();
    if (invalid === 'unverified') current.result.package.verified = false;
    else current.document_hash = 'different-commit';
    jobs = [current];
    await mount('invocations?job=verified-update');
    const button = [
      ...host.querySelectorAll('[aria-label="문제집 공개 요청"] button'),
    ].find((button) => button.textContent.trim() === '수정 검토 요청');
    assert.equal(button.disabled, true);
    assert.deepEqual(requests, []);
  });

test('a revision conflict leaves the selected update and feedback visible without retrying as a new problem', async () => {
  importedPublication('published');
  problemPublicationFailure = new (source('lib/api.ts').ApiError)(409, {
    code: 'revision_conflict',
    message: '공개 리비전이 변경되었습니다.',
  });
  jobs = [verifiedPublicationJob()];
  await mount('invocations?job=verified-update');
  await click('수정 검토 요청');
  await click('수정본 검토 요청');
  assert.match(
    host.querySelector('dialog[open]').textContent,
    /공개 리비전이 변경/,
  );
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.target_problem_id, '80');
});

test('overview tags use catalog choices while preserving old private labels', async () => {
  saveEnabled = true;
  state.document.info.tags = ['예전 태그', '동적계획법', 'D.P.'];
  await mount('overview');
  const panel = host.querySelector('.algorithm-picker');
  assert.ok(panel);
  assert.equal(panel.querySelectorAll('.algorithm-tags button').length, 2);
  assert.equal(
    panel.querySelector('.legacy').textContent.includes('예전 태그'),
    true,
  );
  const search = panel.querySelector('input[type=search]');
  await act(() => {
    Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    ).set.call(search, 'dp');
    search.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  assert.match(panel.textContent, /이미 선택한 분류/);
  await act(() => {
    Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    ).set.call(search, 'Breadth-first seARch');
    search.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  assert.equal(panel.querySelectorAll('[role=option]').length, 1);
  await act(() =>
    search.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    ),
  );
  assert.equal(search.value, '');
  await flush();
  assert.equal(panel.querySelectorAll('.algorithm-tags button').length, 3);
  assert.ok(panel.querySelector('[aria-label="너비 우선 탐색 제거"]'));
  await act(() =>
    panel.querySelector('[aria-label="다이나믹 프로그래밍 제거"]').click(),
  );
  await act(() =>
    search.dispatchEvent(
      new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    ),
  );
  assert.equal(panel.querySelector('[role=listbox]'), null);
  assert.ok(panel.querySelector('[aria-label="예전 태그 제거"]'));
  assert.equal(panel.querySelectorAll('.algorithm-tags button').length, 2);
  await click('작업 사본 저장');
  assert.deepEqual(state.document.info.tags, ['예전 태그', '너비 우선 탐색']);
});
test('publishing needs a catalog selection and never counts a free-form tag', async () => {
  state.document.info.tags = ['기존 메모'];
  problemPublications.configured = true;
  const selected = job('untagged', 'package', '문제집 공개 검증');
  selected.result.package = {
    format: 'zoj',
    verified: true,
    filename: 'new.zip',
    size: 100,
  };
  jobs = [selected];
  await mount('invocations?job=untagged');
  const panel = host.querySelector('[aria-label="문제집 공개 요청"]');
  assert.match(panel.textContent, /알고리즘 분류를 한 개 이상/);
  assert.ok(
    [...panel.querySelectorAll('button')].find((b) =>
      b.textContent.includes('공개 검토 요청'),
    ).disabled,
  );
  assert.equal(requests.length, 0);
});
