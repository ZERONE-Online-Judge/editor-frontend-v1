const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const file = path.resolve(__dirname, '../src/components/TimeLimitNotice.tsx');
const loaded = new Module(file, module);
loaded.filename = file;
loaded.paths = Module._nodeModulePaths(path.dirname(file));
const native = loaded.require.bind(loaded);
loaded.require = (id) =>
  id === './ui'
    ? {
        Notice: ({ children, tone }) =>
          React.createElement('aside', { 'data-tone': tone }, children),
      }
    : native(id);
loaded._compile(
  ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText,
  file,
);
const Notice = loaded.exports.default;
const warning = (remaining, limit = 1000) => ({
  code: 'near_time_limit',
  time_limit_ms: limit,
  cpu_ms: limit - remaining,
  remaining_ms: remaining,
  threshold_ms: 150,
});

test('no warning keeps ordinary successful results clear', () => {
  assert.equal(
    renderToStaticMarkup(React.createElement(Notice, { warnings: [] })),
    '',
  );
});

test('warning shows the actual adjusted limit and preserves successful AC meaning', () => {
  const html = renderToStaticMarkup(
    React.createElement(Notice, { warnings: [warning(22, 5000)] }),
  );
  assert.match(html, /data-tone="warning"/);
  assert.match(html, /5,000ms/);
  assert.match(html, /4,978ms/);
  assert.match(html, /22ms/);
  assert.match(html, /AC 판정과 검증 통과는 유지됩니다/);
  assert.match(html, /시간 초과\(TLE\)/);
});

test('summary uses the closest completed test and never displays negative time available', () => {
  const html = renderToStaticMarkup(
    React.createElement(Notice, { warnings: [warning(150), warning(-5)] }),
  );
  assert.match(html, /2개 테스트/);
  assert.match(html, /0ms/);
  assert.match(html, /1,005ms/);
  assert.doesNotMatch(html, /-5ms/);
});

const aggregateFile = path.resolve(
  __dirname,
  '../src/components/VerificationWarnings.tsx',
);
const aggregate = new Module(aggregateFile, module);
aggregate.filename = aggregateFile;
aggregate.paths = Module._nodeModulePaths(path.dirname(aggregateFile));
aggregate.require = loaded.require;
aggregate._compile(
  ts.transpileModule(fs.readFileSync(aggregateFile, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText,
  aggregateFile,
);

test('whole-result warning decisions are shown without recomputing individual TLE cases', () => {
  const Warnings = aggregate.exports.default;
  assert.equal(renderToStaticMarkup(React.createElement(Warnings)), '');
  const html = renderToStaticMarkup(
    React.createElement(Warnings, {
      warnings: [
        { code: 'boundary_tle', message: 'TLE 1개가 경계에서 확인됐습니다.' },
        {
          code: 'low_verdict_coverage',
          message: '전체 50개 중 2개(4%)에서 기대 판정을 확인했습니다.',
          detected_case_count: 2,
          selected_case_count: 50,
          coverage_percent: 4,
          threshold_percent: 10,
        },
      ],
    }),
  );
  assert.match(html, /경계에 걸친 시간 초과/);
  assert.match(html, /50개 중 2개\(4%\)/);
  assert.match(html, /검출 2 \/ 50개 · 4% · 권장 10% 이상/);
  assert.match(html, /검증 통과 여부를 바꾸지 않습니다/);
  assert.equal((html.match(/data-tone="warning"/g) || []).length, 2);
});
