const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
test('active judging guides use the shared single-execution reference', () => {
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(index, /https:\/\/sso\.zoj\.kr\/static\/zoj-shared\/v12\/zoj-judge-reference\.js/);
  const files = ['src/pages/EditorJudgeGuide.tsx'];
  const text = files.map(file => fs.readFileSync(path.join(root,file),'utf8')).join('\n');
  assert.match(text, /zoj-judge-reference/);
  assert.doesNotMatch(text, /2,000건|burst-2000|loaded-probe|memoryContention|throughputPerSecond|단독·동시/);
  assert.doesNotMatch(text, /JudgeBenchmarkExamples|JudgeTimeBenchmarks|judgeInfrastructure|editorJudgeLanguages/);
});
