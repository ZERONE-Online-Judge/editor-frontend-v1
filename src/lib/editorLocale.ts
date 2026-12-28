import messages from './editorMessages.json';
import algorithmMessages from './algorithmMessages.json';

declare global {
  interface Window {
    zojRegisterTranslations?: (fn: typeof translateEditor) => void;
    zojTranslate?: (text: string) => string;
  }
}

const catalogue: Record<string, string[]> = {
  ...messages,
  ...algorithmMessages,
};

// Leave unknown copy to the shared dictionary. React sometimes renders a
// counter and its unit as siblings, and sometimes as one interpolated string.
export function translateEditor(
  label: string,
  locale: string,
  previous?: string,
) {
  const index = ['en', 'ja', 'zh-CN'].indexOf(locale);
  if (index < 0) return;
  const pick = (en: string, ja: string, zh: string) => [en, ja, zh][index];
  const t = (key: string): string =>
    Object.hasOwn(catalogue, key)
      ? catalogue[key][index]
      : (window.zojTranslate?.(key) ?? key);
  const problems = (n: string) =>
    n + pick(n === '1' ? ' problem' : ' problems', '問', ' 道题');
  if (label === '개 문제' && previous)
    return problems(previous).slice(previous.length);
  if (Object.hasOwn(catalogue, label)) return catalogue[label][index];

  if (label === '번째' && previous && /^\d+$/.test(previous)) {
    const ordinal = new Intl.PluralRules('en', { type: 'ordinal' }).select(
      Number(previous),
    );
    const suffix = {
      one: 'st',
      two: 'nd',
      few: 'rd',
      other: 'th',
      zero: 'th',
      many: 'th',
    };
    return pick(suffix[ordinal], '番目', '项');
  }
  let m;
  if (
    (m =
      /^테스트 (\d+) (선택|제거|그룹|점수|입력·출력 보기|지문 예제로 표시)$/.exec(
        label,
      ))
  )
    return pick('Test ', 'テスト ', '测试 ') + m[1] + ' · ' + t(m[2]);
  if ((m = /^(.+) · 등록 테스트 (\d+)개$/.exec(label)))
    return m[1] + ' · ' + t('등록 테스트') + ' ' + m[2];
  if ((m = /^(.+) · 생성 스크립트$/.exec(label)))
    return m[1] + ' · ' + t('생성 스크립트');
  // The test set label is UI text, its name comes from the author.
  if (
    (m =
      /^(ZOJ에서 사용할 테스트 세트|검증 테스트 세트|단일 검증 테스트 세트): (.+)$/.exec(
        label,
      ))
  )
    return t(m[1]) + ': ' + m[2];
  if ((m = /^([\d,]+)개 언어( 설정됨)?$/.exec(label))) {
    const n = m[1];
    return (
      n +
      pick(n === '1' ? ' language' : ' languages', '言語', ' 种语言') +
      (m[2] ? pick(' configured', '設定済み', '已配置') : '')
    );
  }
  if ((m = /^(필수|권장 검증) (\d+)개 남음$/.exec(label))) {
    return t(m[1]) + ' · ' + m[2] + t('개 남음');
  }
  if ((m = /^(필수|· 권장|미반영) (\d+)$/.exec(label)))
    return t(m[1]) + ' ' + m[2];
  if ((m = /^(\d+)개 (문제|분류|선택|영구 삭제)$/.exec(label))) {
    if (m[2] === '문제') return problems(m[1]);
    if (m[2] === '분류')
      return (
        m[1] + pick(m[1] === '1' ? ' tag' : ' tags', '件の分類', ' 个标签')
      );
    if (m[2] === '영구 삭제')
      return pick(
        'Permanently delete ' + m[1],
        m[1] + '件を完全に削除',
        '永久删除 ' + m[1] + ' 项',
      );
    return m[1] + t('개 선택');
  }
  if ((m = /^(\d+)개 문제 이동$/.exec(label))) {
    const count = problems(m[1]);
    return pick('Move ' + count, count + 'を移動', '移动 ' + count);
  }
  if ((m = /^(\d+)개 문제를 (.+)로 옮겼습니다\.$/.exec(label))) {
    const count = problems(m[1]);
    const folder = m[2] === '분류되지 않은 문제' ? t(m[2]) : m[2];
    return pick(
      'Moved ' + count + ' to ' + folder + '.',
      count + 'を' + folder + 'に移動しました。',
      '已将' + count + '移至' + folder + '。',
    );
  }
  if ((m = /^문제 ([\d,]+)개를 영구 삭제했습니다\.$/.exec(label))) {
    const count = problems(m[1]);
    return pick(
      'Permanently deleted ' + count + '.',
      count + 'を完全に削除しました。',
      '已永久删除' + count + '。',
    );
  }
  if ((m = /^선택한 (\d+)개 적용 후 열기$/.exec(label)))
    return pick(
      'Apply ' + m[1] + ' and open',
      m[1] + '件を適用して開く',
      '应用 ' + m[1] + ' 项并打开',
    );
  if ((m = /^ZIP 최대 (.+) · 파일당 (.+)$/.exec(label))) {
    return (
      'ZIP ' +
      m[1] +
      ' · ' +
      pick('Per file ', 'ファイルごとに ', '每个文件 ') +
      m[2]
    );
  }
  if (
    (m =
      /^(.+) (시간 제한|메모리 제한|자동 보정 끄기|버전별 설정)( \(\w+\))?$/.exec(
        label,
      ))
  ) {
    return m[1] + ' · ' + t(m[2]) + (m[3] || '');
  }
  if (
    (m = /^(.+) (폴더 삭제|폴더 이동|선택|열기|영구 삭제|제거)$/.exec(label))
  ) {
    const name = m[2] === '제거' ? t(m[1]) : m[1];
    return t(m[2]) + ' · ' + name;
  }
  if ((m = /^(.+?) (이전 페이지|다음 페이지|페이지|\d+페이지)$/.exec(label))) {
    return t(m[1]) + ' · ' + t(m[2]);
  }
  if (
    (m = /^(?:(\d{4})년 )?(\d+)월 (\d+)일 (오전|오후) (\d+):(\d+)$/.exec(label))
  ) {
    const hour = (+m[5] % 12) + (m[4] === '오후' ? 12 : 0);
    return new Date(
      Date.UTC(Number(m[1] || 2000), +m[2] - 1, +m[3], hour, +m[6]),
    ).toLocaleString(locale, {
      year: m[1] ? 'numeric' : undefined,
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    });
  }
  if ((m = /^작업 메뉴 열기 · (.+)$/.exec(label)))
    return t('작업 메뉴 열기 ·') + ' ' + t(m[1]);
  if ((m = /^(.+) · 문제 등록을 눌러야 가져옵니다\.$/.exec(label)))
    return m[1] + ' ' + t('· 문제 등록을 눌러야 가져옵니다.');
  // Match server-generated review messages without changing variable names,
  // file names, test numbers, or the stored report.
  if (
    (m =
      /^(.+): (기준 원문이 변경되었습니다\.|검토 후 번역문이 변경되었습니다\.|번역 검토가 기록되지 않았습니다\.|기대 판정 불일치)$/.exec(
        label,
      ))
  ) {
    return m[1] + ' · ' + t(m[2]);
  }
  if (
    (m = /^(.+)의 상한 (-?[\d,]+)을 사용하는 등록 입력이 없습니다\.$/.exec(
      label,
    ))
  ) {
    return (
      m[1] +
      ' · ' +
      pick(
        'No saved input reaches the upper bound ',
        '上限に達する登録入力がありません ',
        '没有已注册的输入达到上限 ',
      ) +
      m[2]
    );
  }
  if (
    (m =
      /^첫 입력 토큰을 (.+)의 첫 readInt\/readLong과 대응했습니다\. (\d+)개 입력의 최대 관측값 (-?\d+)\. 다른 변수나 생성 전 입력은 판정하지 않습니다\.$/.exec(
        label,
      ))
  ) {
    const [, file, n, max] = m;
    return pick(
      'Matched the first token to the first readInt/readLong in ' +
        file +
        '. Maximum across ' +
        n +
        ' inputs was ' +
        max +
        '. Other variables and ungenerated inputs were excluded.',
      file +
        ' の最初のreadInt/readLongと先頭トークンを対応付けました。入力' +
        n +
        '件の最大値は' +
        max +
        'です。他の変数と未生成の入力は対象外です。',
      '首个输入值与 ' +
        file +
        ' 的首个 readInt/readLong 匹配。' +
        n +
        ' 个输入中的最大值为 ' +
        max +
        '。其他变量和未生成的输入不在检查范围内。',
    );
  }
  if ((m = /^(.+): 동일 입력 테스트 (\d+)개$/.exec(label))) {
    return (
      m[1] +
      ' · ' +
      m[2] +
      pick(
        ' tests with identical input',
        '件の入力が同一です',
        ' 个测试输入相同',
      )
    );
  }
  if (
    (m = /^SHA-256 일치: (.+)\. 그룹·점수 목적을 확인한 뒤 정리하세요\.$/.exec(
      label,
    ))
  ) {
    return (
      'SHA-256 · ' +
      m[1] +
      ' · ' +
      pick(
        'Check groups and scoring before removing duplicates.',
        'グループと配点の目的を確認してから整理してください。',
        '请先检查分组和计分目的，再移除重复项。',
      )
    );
  }
  if (
    (m = /^(.+)\/(.+) · 기대 (.+), 실제 (.+) · (\d+\/\d+) 실행$/.exec(label))
  ) {
    return (
      m[1] +
      '/' +
      (m[2] === '기본' ? t('기본') : m[2]) +
      ' · ' +
      pick('Expected ', '期待 ', '预期 ') +
      m[3] +
      pick(', actual ', '、実際 ', '，实际 ') +
      m[4] +
      ' · ' +
      m[5]
    );
  }
  if ((m = /^명시적 정수 범위 (\d+)개를 비교했습니다\.$/.exec(label))) {
    return (
      pick(
        'Explicit integer ranges compared · ',
        '比較した明示的な整数範囲 · ',
        '已对比的明确整数范围 · ',
      ) + m[1]
    );
  }
  if (
    (m =
      /^(.+) 자체 테스트(의 독립 실행 기록을 확인하세요\.| 실패|가 완료되지 않았습니다\.)$/.exec(
        label,
      ))
  ) {
    return (
      m[1] +
      ' · ' +
      (m[2].includes('기록')
        ? pick(
            'Review standalone test runs.',
            '単体テストの実行記録を確認してください。',
            '请检查独立自测记录。',
          )
        : m[2].includes('실패')
          ? pick('Self-test failed', '単体テスト失敗', '自测失败')
          : pick('Self-test incomplete', '単体テスト未完了', '自测未完成'))
    );
  }
}
