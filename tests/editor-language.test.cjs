const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { createRequire } = require('node:module');
const source = path.resolve(__dirname, '../src/lib/editorLocale.ts');
const { outputText } = ts.transpileModule(fs.readFileSync(source, 'utf8'), {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  },
});
const api = {};
const browser = {};
new Function('exports', 'require', 'window', outputText)(
  api,
  createRequire(source),
  browser,
);

async function translator(locale) {
  const { translate } =
    await import('../public/assets/zoj-shared/v19/messages.js');
  const localized = (label, previous) =>
    api.translateEditor(label, locale, previous) ?? translate(label, locale);
  browser.zojTranslate = localized;
  return localized;
}

test('all editor catalogue entries have three non-Korean translations and round-trip to Korean', async () => {
  for (const messages of [
    require('../src/lib/editorMessages.json'),
    require('../src/lib/algorithmMessages.json'),
  ]) {
    for (const [ko, row] of Object.entries(messages)) {
      assert.equal(row.length, 3, ko);
      assert.equal(api.translateEditor(ko, 'ko'), undefined);
      for (const text of row) {
        assert.ok(text.trim(), ko);
        assert.doesNotMatch(text, /[가-힣]/, ko);
      }
    }
  }
});

test('catalogue, creation, overview and review UI are localized in every supported language', async () => {
  for (const lang of ['en', 'ja', 'zh-CN']) {
    const t = await translator(lang);
    for (const text of [
      '문제 제작부터 검증, 대회 등록까지 한곳에서 관리하세요.',
      '공유 작업 폴더',
      '대회 등록 및 업데이트',
      '패키지 가져오기',
      '폴더 만들기',
      '새 문제 만들기',
      '예: 두 수의 합',
      '문제 이름',
      '문제 식별자',
      '영문 소문자·숫자·하이픈으로 지정하세요.',
      '문제 목록 이전 페이지',
      '문제 목록 2페이지',
      '문제 개요',
      '내 작업 사본',
      '최신 상태',
      '1개 언어',
      '2개 언어 설정됨',
      '입력 파일',
      '표준 출력은 stdout',
      '언어별 개별 설정',
      'C++17 시간 제한 (ms)',
      'Python 자동 보정 끄기',
      '내부 설명',
      '문제 아이디어나 검수자가 알아야 할 내용을 남기세요.',
      '회색 태그는 기존 프로젝트에만 남고 문제집에는 공개되지 않습니다.',
      '좌표 압축 제거',
      '펜윅 트리',
      '누적 합',
      '부분 점수 사용',
      '문제 검수 보고서',
      '권장 검증 2개 남음',
      '필수 3',
      '· 권장 2',
      '명시적 정수 범위 2개를 비교했습니다.',
    ])
      assert.doesNotMatch(t(text), /[가-힣]/, lang + ' ' + text);
    assert.equal(t('원본 프로젝트'), '원본 프로젝트');
  }
});

test('problem and statement counts support split React text and English plurals', async () => {
  const t = await translator('en');
  assert.equal('1' + t('개 문제', '1'), '1 problem');
  assert.equal('21' + t('개 문제', '21'), '21 problems');
  assert.equal(t('번째', '1'), 'st');
  assert.equal(t('번째', '12'), 'th');
  assert.equal(t('번째', '23'), 'rd');
  assert.equal(t('1개 언어'), '1 language');
  assert.equal(t('3개 언어'), '3 languages');
  assert.equal(t('펜윅 트리 제거'), 'Remove · Fenwick tree');
  assert.equal(t('문제 목록 다음 페이지'), 'Problem list · Next page');
  assert.equal(t('내 폴더 이름 열기'), 'Open · 내 폴더 이름');
});

test('all authoring chapters, articles and actions are translated and searchable', () => {
  const guide = {};
  const filename = path.resolve(__dirname, '../src/data/editorGuide.ts');
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  });
  new Function('exports', outputText)(guide);
  const catalog = require('../src/data/authoringMessages.json');
  const source = guide.editorGuideChapters;
  assert.equal(source.length, 7);
  for (const column of [0, 1, 2]) {
    const translate = (label) => {
      if (!/[가-힣]/.test(label)) return label;
      const value = catalog[label]?.[column];
      assert.ok(value?.trim(), label);
      assert.doesNotMatch(value, /[가-힣]/, label);
      return value;
    };
    const chapters = guide.localizeChapters(translate);
    const search = guide.createGuideSearch(chapters);
    for (const [i, chapter] of chapters.entries()) {
      for (const [j, article] of chapter.articles.entries()) {
        const original = source[i].articles[j];
        assert.equal(article.id, original.id);
        assert.equal(article.example, original.example);
        assert.ok(search(article.title).some((r) => r.article === article));
        assert.ok(search(original.title).some((r) => r.article === article));
      }
    }
    for (const topic of [
      '입력·정답 생성',
      '단일 검증',
      '서브태스크',
      '커밋',
      '권한 추가',
      '패키지 준비',
    ]) {
      assert.ok(search(translate(topic)).length, topic);
    }
  }
});
