const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const filename = path.resolve(__dirname, '../src/lib/zojProblemCode.ts');
const loaded = new Module(filename, module);
loaded._compile(
  ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  filename,
);
const { normalizeZojProblemCode, isValidZojProblemCode } = loaded.exports;

test('only ASCII lowercase is converted, without converting Unicode into accepted codes', () => {
  assert.equal(normalizeZojProblemCode('abc12Z'), 'ABC12Z');
  for (const value of ['ß', 'ı', 'ａ', 'a한글', 'A-B', ' A ']) {
    const normalized = normalizeZojProblemCode(value);
    assert.equal(isValidZojProblemCode(normalized), false, value);
  }
});

test('new problem codes are one to sixteen ASCII uppercase letters or digits', () => {
  for (const value of ['A', '0', 'A12B', 'B'.repeat(16)]) {
    assert.equal(isValidZojProblemCode(value), true, value);
  }
  for (const value of ['', 'a', 'B'.repeat(17), 'A_1', 'A\n', '1.2']) {
    assert.equal(isValidZojProblemCode(value), false, value);
  }
});
