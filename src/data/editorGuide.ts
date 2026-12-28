type GuideAction = { label: string; description: string };
type GuideArticle = {
  id: string;
  title: string;
  summary: string;
  actions: readonly GuideAction[];
  keywords?: string;
  note?: string;
  example?: string;
};
type GuideChapter = {
  id: string;
  label: string;
  title: string;
  description: string;
  articles: readonly GuideArticle[];
};

const action = (label: string, description: string): GuideAction => ({
  label,
  description,
});

export const editorGuideChapters: readonly GuideChapter[] = [
  {
    id: 'start',
    label: '제작 순서',
    title: '처음부터 대회 등록까지',
    description:
      '새 문제를 만들거나 기존 패키지를 가져온 뒤, 이 순서로 문제를 완성하세요.',
    articles: [
      {
        id: 'workflow',
        title: '문제 제작 흐름',
        summary:
          '지문과 채점 기준을 정하고, 입력과 풀이를 검증한 뒤 공유 리비전으로 내보냅니다.',
        keywords: '처음 시작 퀵스타트 체크리스트 제작 순서 출제',
        actions: [
          action(
            '개요와 지문',
            '문제 이름·시간·메모리 제한을 정하고 언어별 지문, 입력 형식, 출력 형식을 작성합니다.',
          ),
          action(
            '파일과 풀이',
            'Validator와 생성기를 준비합니다. 필요하면 Checker를 지정하고, 풀이에서 기대 출력을 만들 Main과 검증에 사용할 정답·오답 풀이를 등록합니다.',
          ),
          action(
            '테스트 · 생성 스크립트',
            '예제, 경계값, 최대 크기, 놓치기 쉬운 반례를 등록합니다. 입력·정답 생성을 실행해 결과를 작업 사본에 반영합니다.',
          ),
          action(
            '전체 검증과 문제 미리보기',
            '테스트마다 정답 풀이가 통과하고 의도한 오답 풀이가 기대한 판정을 받는지 확인합니다. 참가자 화면에서 지문·예제·그림을 읽어 봅니다.',
          ),
          action(
            '커밋과 패키지',
            '완성한 자료를 커밋하고 패키지에서 형식과 검증 여부를 선택합니다. 검증된 ZOJ 패키지를 대회에 전송하거나 문제집 공개를 요청할 수 있습니다.',
          ),
        ],
      },
      {
        id: 'library',
        title: '내 문제 · 새 문제 · 패키지 가져오기',
        summary:
          '문제를 만들고 폴더로 정리하거나, 기존 패키지에서 작업을 시작합니다.',
        keywords:
          '문제 목록 검색 휴지통 복원 이동 zip polygon 폴리곤 가져오기 영어',
        actions: [
          action(
            '새 문제',
            '내 문제에서 이름과 기본 지문 언어를 정해 만듭니다. 공유 폴더를 선택했다면 그 폴더에 문제를 추가할 권한이 필요합니다.',
          ),
          action(
            '패키지 가져오기',
            '문제 패키지 ZIP을 선택하거나 끌어다 놓습니다. 가져오기 결과에서 읽어 온 지문·테스트·파일과 확인이 필요한 항목을 점검합니다.',
          ),
          action(
            '문제 검색 · 폴더 이동',
            '검색창과 문제 분류로 목록을 좁힙니다. 문제 행의 폴더 이동 메뉴로 소속을 변경합니다.',
          ),
          action(
            '휴지통',
            '소유한 문제는 문제 개요에서 휴지통으로 이동할 수 있습니다. 내 문제의 휴지통에서 복원하거나, 선택한 문제를 영구 삭제할 수 있습니다. 휴지통 비우기는 검색 조건이나 페이지와 관계없이 내가 소유한 모든 휴지통 문제에 적용됩니다. 대회 전송 이력이 있거나 작업 중인 문제는 남습니다. 영구 삭제한 문제와 수정 이력은 복구할 수 없습니다.',
          ),
        ],
      },
      {
        id: 'working-copy',
        title: '작업 사본 저장 · 커밋 · 업데이트',
        summary:
          '내 작업과 팀이 공유하는 자료를 구분하고 새 변경을 가져옵니다.',
        keywords: '저장 동기화 베이스 리비전 공유 최신 상태 되돌리기 작업 메뉴',
        actions: [
          action(
            '작업 사본 저장',
            '현재 화면의 변경을 개인 작업 사본에 저장합니다. 상단의 ‘저장하지 않은 변경’과 ‘커밋하지 않은 변경’으로 상태를 구분합니다.',
          ),
          action(
            '커밋',
            '변경 내역을 확인하고 메시지를 작성해 공유 리비전에 반영합니다. 팀원은 이 리비전을 업데이트로 가져올 수 있습니다.',
          ),
          action(
            '업데이트',
            '공유 최신 리비전을 가져옵니다. 같은 항목을 서로 바꿨다면 충돌 해결 화면에서 반영할 값을 선택합니다.',
          ),
          action(
            '작업 사본 되돌리기',
            '작업 메뉴 하단에서 확인 후 개인 작업 사본을 초기화합니다. 보관할 변경은 먼저 저장하고 커밋하세요.',
          ),
        ],
      },
    ],
  },
  {
    id: 'author',
    label: '문제 작성',
    title: '문제 설정, 지문과 채점 구성요소',
    description:
      '작업 메뉴의 개요, 지문, 파일 · 리소스, Checker, Validator와 Interactor를 살펴봅니다.',
    articles: [
      {
        id: 'overview',
        title: '개요 · 시간·메모리 제한과 준비 상태',
        summary:
          '채점 기준을 정하고, 패키지 준비 목록과 지문 제약 비교를 읽습니다.',
        keywords:
          '시간 제한 자동보정 자동 보정 언어별 시간 메모리 기본값 지문 범위 수식 제약 검토',
        actions: [
          action(
            '기본 정보',
            '문제 이름과 공통 시간·메모리 제한을 입력합니다. 부분 점수와 특별 채점 방식은 문제 설정에서 켭니다.',
          ),
          action(
            '언어별 시간·메모리 제한',
            '언어 행에서 바꾼 항목은 해당 언어의 모든 버전에 적용됩니다. Python에는 PyPy도 포함됩니다. 특정 버전만 바꾸려면 ‘버전별 설정’을 펼칩니다. 시간이 자동 보정되는 언어는 ‘자동 보정 끄기’를 먼저 선택합니다.',
          ),
          action(
            '패키지 준비 상태',
            '필수 항목부터 해결합니다. 지문, Main, Validator와 테스트 등 빠진 항목은 연결된 작업 탭으로 이동해 채웁니다.',
          ),
          action(
            '문제 메모 · 제약 비교',
            '제작 중 논의할 사항은 문제 메모에 저장합니다. 제약 비교 보고서에서는 지문 수식과 Validator 범위를 대조하고 수동 확인 항목의 원문을 엽니다.',
          ),
        ],
      },
      {
        id: 'statement',
        title: '지문 · 번역 · 수식과 이미지',
        summary: '언어별 지문을 쓰고 표시 형태를 확인합니다.',
        keywords:
          '마크다운 markdown latex 라텍스 수식 표 그림 이미지 크기 정렬 pdf html 다국어 공통 지문 번역 기준',
        actions: [
          action(
            '언어 추가 · 공통 지문',
            '언어별 제목, 본문, 입출력, 부분 점수, 노트와 해설을 작성합니다. 공통 지문을 연결하고 번역 기준 언어를 정할 수 있습니다.',
          ),
          action(
            '편집만 보기 · 미리보기 함께 보기',
            '편집 화면과 렌더링 결과를 전환합니다. Markdown 표와 LaTeX 수식은 미리보기에서 읽어 보세요.',
          ),
          action(
            '이미지 삽입',
            '이미지를 편집기에 끌어 놓거나 붙여넣습니다. 이미지 옵션에서 가로 크기와 왼쪽·가운데·오른쪽 정렬을 지정합니다.',
          ),
          action(
            '예제 입출력 추가하기',
            '테스트 화면으로 이동합니다. 해당 테스트에 ‘지문 예제’를 표시하면 지문 예제로 노출됩니다.',
          ),
          action(
            'HTML · PDF 렌더링',
            '현재 자료로 렌더링을 요청하고 실행 결과에서 생성된 파일을 내려받습니다.',
          ),
        ],
      },
      {
        id: 'files',
        title: '파일 · 리소스 · 생성기와 공용 헤더',
        summary: '소스, 지문 이미지와 보조 파일을 추가하고 역할을 지정합니다.',
        keywords:
          '파일 선택 업로드 드래그 드롭 새 파일 generator 리소스 include testlib.h',
        actions: [
          action(
            '새 파일 · 파일 선택',
            '직접 소스를 작성하거나 파일을 선택합니다. 여러 파일은 업로드 영역에 함께 끌어 놓을 수 있습니다.',
          ),
          action(
            '파일 설정',
            '파일을 열어 이름·언어·소스를 편집하고 생성기 등에서 사용할 역할을 지정합니다. 테스트 생성 명령의 첫 토큰은 등록한 생성기 이름입니다.',
          ),
          action(
            '다운로드 · 제거',
            '원본 파일을 받고, 필요 없는 파일은 작업 사본에서 제거합니다. 제거 전 지문과 공개 자료에서 사용하는지 확인하세요.',
          ),
        ],
        note: '공용 testlib.h는 컴파일 환경에 자동으로 포함됩니다. 문제 자료에 별도 헤더가 필요한 경우 파일 목록에서 관리합니다.',
      },
      {
        id: 'validator',
        title: 'Validator · 입력 제약과 자체 테스트',
        summary: '허용하는 입력과 거부해야 하는 입력을 각각 검증합니다.',
        keywords:
          '밸리데이터 검증기 입력 검사 acceptable valid invalid LF 줄바꿈',
        actions: [
          action(
            'Validator 지정',
            '입력 제약을 검사하는 소스를 올리거나 선택합니다. 지문에 적은 범위와 입력 형식을 코드에서도 확인하세요.',
          ),
          action(
            '테스트 추가',
            '정상 입력과 규칙을 위반한 입력을 각각 추가하고 기대 결과를 지정합니다.',
          ),
          action(
            '테스트 실행',
            '등록한 자체 테스트가 기대한 허용·거부 결과를 받는지 확인합니다. 실제 문제 입력 전체는 테스트 · 생성 스크립트에서 검사합니다.',
          ),
          action(
            '전체 LF 변환',
            '원본 유지가 꺼진 자체 테스트의 CRLF·CR을 LF로 변환합니다. 마지막 줄바꿈 유무는 별도로 확인합니다.',
          ),
        ],
      },
      {
        id: 'checker',
        title: 'Checker · 출력 비교와 자체 테스트',
        summary: '정답 비교 규칙, 허용 오차와 복수 정답을 검증합니다.',
        keywords:
          '체커 채점기 정답 판정 표준 checker 출력 오차 special judge 스페셜 저지',
        actions: [
          action(
            'Checker 지정',
            '문제에 맞는 비교 방식을 선택합니다. 출력 허용 오차나 여러 정답을 검사해야 하면 해당 규칙을 구현한 Checker를 지정합니다.',
          ),
          action(
            '테스트 추가',
            '문제 입력, 기대 출력, 참가자 출력을 넣고 기대 판정을 고릅니다. 경계 오차와 잘못된 출력 형식도 추가합니다.',
          ),
          action(
            '테스트 실행',
            'Checker가 각 출력에 기대한 판정을 반환하는지 확인합니다.',
          ),
        ],
      },
      {
        id: 'interactor',
        title: 'Interactor · 상호작용 설정',
        summary: '참가자 프로그램과 통신하는 구성요소와 프로토콜을 준비합니다.',
        keywords: '인터랙티브 인터랙션 상호 작용 특수 채점',
        actions: [
          action(
            '개요 설정 · Interactor 지정',
            '상호작용이 필요한 문제는 개요에서 인터랙티브 설정을 확인하고 Interactor 탭에서 사용할 소스를 지정합니다.',
          ),
          action(
            '지문에 프로토콜 작성',
            '주고받는 데이터의 순서와 형식, 질의 한도, 종료 조건을 인터랙션 프로토콜에 적습니다.',
          ),
          action(
            '대화와 판정 검증',
            'Interactor는 인수로 비공개 입력 파일, 대화 기록 파일, 정답 파일을 순서대로 받습니다. 풀이와는 표준 입출력으로 통신하고 매 응답 직후 버퍼를 비우세요. 정상 종료하면 Checker가 대화 기록과 정답을 검사합니다. Interactor가 직접 판정하면 정답과 기록을 비워 두고 기본 Checker를 사용할 수 있습니다.',
          ),
        ],
      },
    ],
  },
  {
    id: 'tests',
    label: '테스트와 서브태스크',
    title: '입력, 기대 출력과 배점 준비',
    description:
      '테스트 · 생성 스크립트 탭에서 세트와 그룹을 만들고, 실제 입력과 정답을 준비합니다.',
    articles: [
      {
        id: 'testsets',
        title: '테스트 세트 · 직접 입력 · 예제 지정',
        summary: '테스트를 등록하고 입출력·순서·그룹·지문 노출을 관리합니다.',
        keywords:
          '테스트케이스 예제 샘플 입출력 .in .out .a 업로드 파일 수정 세트 삭제',
        actions: [
          action(
            '새 세트 · 세트 추가',
            '기본 세트와 별도로 목적별 테스트 세트를 만듭니다. 세트마다 스크립트와 등록 테스트가 분리됩니다.',
          ),
          action(
            '직접 입력 · 파일 선택',
            '입력과 기대 출력 텍스트를 직접 입력하거나, 같은 이름의 .in과 .out 또는 .a 파일을 선택해 가져옵니다.',
          ),
          action(
            '입력·출력 · 순서 변경',
            '테스트 번호의 입출력 버튼으로 내용을 확인·수정합니다. 순서 변경에서 순서를 옮기고 저장합니다.',
          ),
          action(
            '지문 예제',
            '보여 줄 테스트를 지문 예제로 지정합니다. 공개할 예제 입력·출력만 표시했는지 문제 미리보기에서 확인합니다.',
          ),
        ],
      },
      {
        id: 'generation',
        title: '생성 스크립트 · 입력·정답 생성',
        summary:
          '시드를 넣어 재현 가능한 입력을 만들고 Validator와 Main으로 확인합니다.',
        keywords:
          'generator seed repeat 반복 생성 전체 테스트 검사 자동 반영 결과 적용',
        actions: [
          action(
            '생성 스크립트',
            '파일 · 리소스에 등록한 생성기를 호출합니다. > 뒤 숫자는 테스트 번호이고, $는 다음 빈 번호입니다. repeat로 여러 시드를, group으로 그룹을 선택합니다.',
          ),
          action(
            '입력·정답 생성',
            '선택한 세트의 입력을 만들고 Validator로 검사한 뒤 Main 풀이를 실행해 기대 출력을 생성합니다.',
          ),
          action(
            '전체 테스트 검사',
            '선택한 범위의 등록 입력과 생성 입력을 Validator로 검사합니다. 입력 제약만 점검할 때 사용합니다.',
          ),
          action(
            '작업 사본에 반영',
            '실행 결과에서 미반영 결과를 적용합니다. 자동 반영을 켜면 성공한 생성 결과가 작업 사본에 들어갑니다. 실행 이후 작업 자료가 바뀌었다면 최신 자료로 다시 실행하세요.',
          ),
        ],
        example:
          'gen 100 42 > 1\nrepeat seed in 43..50\n  gen 100 {seed} > $\nend',
      },
      {
        id: 'subtasks',
        title: '그룹 관리 · 서브태스크와 부분 점수',
        summary: '조건별로 테스트를 묶고 배점과 의도한 판정을 검증합니다.',
        keywords:
          'ioi 점수제 점수 배점 테스트 그룹 dependency 의존 관계 그룹별 기대 판정',
        actions: [
          action(
            '그룹 관리 · 서브태스크',
            '문제 개요에서 부분 점수를 켜고, 테스트의 그룹 관리에서 서브태스크와 배점을 등록합니다.',
          ),
          action(
            '테스트에 그룹 지정',
            '각 테스트에 그룹을 배정합니다. 생성 스크립트의 group 지정과 직접 등록 테스트의 그룹을 함께 확인합니다.',
          ),
          action(
            '부분 점수 안내 · 전체 검증',
            '서브태스크 조건과 배점을 지문에 작성합니다. 전체 검증에서 풀이별 그룹 판정과 점수가 설계대로 나오는지 확인합니다.',
          ),
        ],
      },
    ],
  },
  {
    id: 'verify',
    label: '풀이 검증과 실행 결과',
    title: '풀이를 검증하고 반례 찾기',
    description:
      '풀이, 단일 검증, 전체 검증, 실행 결과, 스트레스 테스트의 사용법입니다.',
    articles: [
      {
        id: 'solutions',
        title: '풀이 · Main과 기대 판정 태그',
        summary: '정답 기준과 실패해야 할 풀이를 등록합니다.',
        keywords:
          'ma ok wa tl ml re pe rj to tm nr tle mle re 채점 정답 오답 기대 판정',
        actions: [
          action(
            '새 파일 · 기존 파일에서 선택',
            '풀이를 새로 작성하거나 업로드합니다. 파일 · 리소스에 이미 올린 소스는 기존 파일에서 선택할 수 있습니다.',
          ),
          action(
            'MA · Main / OK',
            'MA는 기대 출력 생성에 사용할 기준 정답입니다. OK 풀이에는 검증 범위의 정답 통과를 기대합니다.',
          ),
          action(
            'WA · TL · ML · RE · PE',
            '오답·시간 초과·메모리 초과·런타임 오류·출력 형식 오류를 기대하는 풀이에 지정합니다. 검증 화면에서 기대 판정과 실제 판정을 비교합니다.',
          ),
          action(
            'RJ · TO · TM · NR',
            'RJ는 정답 외 판정, TO는 정답 또는 시간 초과, TM은 시간 또는 메모리 초과를 허용합니다. NR은 실행에서 제외하고 소스만 보관합니다.',
          ),
          action(
            '그룹별 기대 판정',
            '특정 세트나 그룹에서 다른 판정이 나와야 하면 기대 판정 조건을 추가합니다. 예를 들어 작은 서브태스크만 정답인 풀이를 구분할 수 있습니다.',
          ),
        ],
      },
      {
        id: 'single-verification',
        title: '단일 검증 · 임시 코드 하나만 실행',
        summary:
          '등록한 풀이를 건드리지 않고 코드 한 개를 확인한 뒤 결과에서 보관을 결정합니다.',
        keywords:
          '단일검증 붙여넣기 java kotlin python pypy javascript typescript csharp go rust .cpp .cc .c .kt .py .js .ts .cs .go .rs 파일 드래그 Main.java Main.kt 파일명',
        actions: [
          action(
            '코드 파일 불러오기 · 파일명 · 언어',
            '파일을 끌어 놓거나 코드를 붙여넣습니다. 불러온 파일의 이름·확장자를 확인하고 지원되는 채점 언어를 선택합니다. .py는 Python 또는 PyPy, .java는 Java 8 호환·17·21·25, .cpp는 C++ 표준을 선택합니다. JavaScript·TypeScript·C#·Go·Rust도 지원합니다.',
          ),
          action(
            'Java · Kotlin 확인',
            'Java의 공개 클래스와 파일명은 일치시킵니다. Kotlin은 최상위 main 함수를 작성합니다. 화면의 실행 파일명과 선택한 언어를 확인하세요.',
          ),
          action(
            '검증 자료와 테스트 범위',
            '내 작업 사본 또는 커밋된 리비전을 고릅니다. 한 세트만 선택한 때는 테스트 번호나 범위를 지정할 수 있습니다.',
          ),
          action(
            '이 코드만 검증',
            '기대 판정을 선택해 실행합니다. 기대 판정과 일치한 결과는 실행 결과에서 내 풀이에 추가하거나 버릴 수 있고, 공유하려면 커밋합니다.',
          ),
        ],
      },
      {
        id: 'full-verification',
        title: '전체 검증 · 등록 풀이와 테스트 선택',
        summary:
          '정답과 의도된 오답을 같은 테스트로 실행해 준비 상태를 확인합니다.',
        keywords:
          '전체검증 검수 재검증 기대 실제 판정 작업 사본 커밋 리비전 캐시 강제 재생성',
        actions: [
          action(
            '실행할 자료 · 풀이 · 테스트 세트',
            '검증할 작업 사본이나 커밋된 리비전과 등록 풀이를 고릅니다. 여러 세트 전체 또는 한 세트의 번호 범위를 선택합니다.',
          ),
          action(
            '전체 풀이 검증 시작 · 선택 범위 검증 시작',
            '선택한 범위의 입력과 기대 출력을 준비하고 풀이를 실행합니다. 입력을 다시 만들 필요가 있으면 준비 자료를 재생성하는 옵션을 사용합니다.',
          ),
          action(
            '실행 결과에서 기록 보기',
            '진행률과 풀이별 결과를 확인합니다. 정답 풀이가 전체 통과하고 오답 풀이가 기대대로 실패하도록 테스트와 기대 조건을 보완합니다.',
          ),
        ],
      },
      {
        id: 'results',
        title: '실행 결과 · 진행 상태·로그·결과 읽기',
        summary: '작업을 찾아 판정, 입출력과 오류 메시지를 확인합니다.',
        keywords:
          '작업 기록 최근 실행 새로고침 컴파일 에러 cpu wall 메모리 stdout stderr 준비 중 대기중 패키지 다운로드',
        actions: [
          action(
            '기록 종류 · 실행 자료 기준 · 새로고침',
            '작업 유형과 저장본 기준으로 기록을 좁히고 새로고침합니다. 각 탭의 최근 실행 기록에서 해당 작업을 바로 열 수도 있습니다.',
          ),
          action(
            '테스트별 결과',
            '테스트 번호를 눌러 입력·기대 출력·실제 출력과 판정 메시지를 비교합니다. CPU 시간은 연산 시간이고 경과 시간은 대기를 포함한 시간입니다.',
          ),
          action(
            '에이전트 실행 기록',
            '컴파일·실행 단계에서 실패한 경우 실행 기록과 에이전트 정보를 펼쳐 원인을 찾습니다.',
          ),
          action(
            '결과 사용',
            '입력·정답 생성 결과는 자료가 같은 작업 사본에 반영합니다. 렌더링 파일과 패키지는 완료된 실행 결과에서 다운로드합니다. 자료를 변경했다면 새로 검증합니다.',
          ),
        ],
      },
      {
        id: 'stress',
        title: '스트레스 테스트 · 반례 찾기와 등록',
        summary:
          '입력을 반복 생성해 두 풀이를 비교하고 재현할 수 있는 반례를 남깁니다.',
        keywords:
          '랜덤 대조 differential testing generator seed 패턴 반례 축소 추가',
        actions: [
          action(
            '생성기·실행 조건',
            '기준 풀이, 비교 풀이와 생성 명령을 지정합니다. 반복 횟수, 시드, 반례 탐색·축소 조건을 정합니다.',
          ),
          action(
            '스트레스 테스트 실행',
            '유효한 입력을 생성하고 기준 풀이의 기대 출력과 비교 풀이의 출력을 대조합니다.',
          ),
          action(
            '반례 확인 · 테스트 추가',
            '반례의 시드, 입력, 기대 출력, 실제 출력을 확인합니다. 같은 오류를 다시 검증할 수 있도록 테스트 세트에 추가합니다.',
          ),
        ],
        example: 'gen 20 {seed}',
      },
    ],
  },
  {
    id: 'review',
    label: '검수와 협업',
    title: '동료와 문제를 검수하고 변경 공유하기',
    description:
      '문제 미리보기, 이슈, 협업 권한, 리비전과 공유 작업 폴더를 사용하는 방법입니다.',
    articles: [
      {
        id: 'preview',
        title: '문제 미리보기 · 인쇄 · 검수 의견',
        summary: '참가자가 볼 지문을 확인하고 인쇄할 수 있습니다.',
        keywords:
          '문제 전체 미리보기 표 수식 예제 pdf 인쇄 출력 폰트 검수 번역',
        actions: [
          action(
            '미리보기 언어',
            '언어별 제목, 지문, 제한, 예제, 노트를 참가자 시점으로 읽습니다. 표·수식·이미지와 예제 입출력의 줄바꿈을 확인하세요.',
          ),
          action(
            '인쇄',
            '인쇄 옵션에서 글자 크기, 제목·제한·예제 등 포함할 항목을 고르고 브라우저의 인쇄 또는 PDF 저장을 사용합니다.',
          ),
          action(
            '검수 의견 남기기',
            '발견한 문제를 이슈로 남깁니다. 특정 실행에 관한 의견은 실행 결과의 댓글에 남겨 결과와 같이 봅니다.',
          ),
        ],
      },
      {
        id: 'access',
        title: '협업 권한 · 동료 초대와 권한 변경',
        summary:
          '이메일 또는 아이디로 동료를 찾고 역할에 필요한 권한을 고릅니다.',
        keywords:
          '권한 관리 추가 삭제 편집자 출제진 번역자 리뷰어 읽기 검수자 소유자 초대 아이디 이메일',
        actions: [
          action(
            '이메일 또는 아이디 · 권한 추가',
            '협업 권한에서 동료를 입력하고 읽기·편집·검수·번역 프리셋 또는 기능별 권한을 고릅니다.',
          ),
          action(
            '기능별 권한 수정',
            '자료 편집, 검증 실행, 입력·정답 생성, 결과 반영, 패키지, ZOJ 전송, 이슈와 구성원 관리를 필요한 범위에 맞춰 조정합니다. 권한 변경은 즉시 적용됩니다.',
          ),
          action(
            '직접 공유 · 폴더 권한',
            '문제에 직접 받은 권한과 공유 폴더에서 물려받은 권한이 합쳐집니다. 폴더 권한은 공유 폴더의 구성원 메뉴에서 관리합니다.',
          ),
        ],
      },
      {
        id: 'issues',
        title: '이슈 · 검수 요청 · 댓글',
        summary: '검수할 지점과 처리 상황을 팀에 남깁니다.',
        keywords: '이슈 생성 열기 닫기 티켓 토론 검토 코멘트 의견',
        actions: [
          action(
            '새 이슈',
            '발견한 문제나 확인이 필요한 항목을 제목·내용과 함께 등록합니다. 관련 테스트 번호, 풀이, 리비전을 적으면 재현하기 쉽습니다.',
          ),
          action(
            '댓글 · 상태 변경',
            '이슈를 열어 논의하고 처리 상태를 변경합니다. 수정한 자료의 커밋과 검증 결과를 댓글에 남길 수 있습니다.',
          ),
          action(
            '실행 결과 댓글',
            '어떤 실행에 대한 의견인지 명확하면 해당 작업의 댓글에 남깁니다.',
          ),
        ],
      },
      {
        id: 'revisions',
        title: '리비전 · 변경 비교와 충돌 해결',
        summary: '공유 변경을 검토하고 같은 자료를 보며 작업합니다.',
        keywords:
          '리비전 변경 이력 diff 충돌 해결 병합 작업 사본 최신 버전 커밋 비교',
        actions: [
          action(
            '새로고침 · 자료 확인',
            '리비전에서 작성자, 커밋 메시지와 변경 시간을 봅니다. 자료 확인을 눌러 이전 버전과 달라진 파일·설정을 비교합니다.',
          ),
          action(
            '업데이트 · 충돌 해결',
            '최신 리비전을 가져오다가 동일 항목 변경이 겹치면 각 항목에서 내 변경 또는 공유 변경을 선택합니다. 비교한 결과를 저장하고 커밋합니다.',
          ),
          action(
            '공유 검수',
            '팀원에게 검수할 커밋 번호를 전달합니다. 같은 공유 리비전에서 미리보기와 검증 결과를 확인합니다.',
          ),
        ],
      },
      {
        id: 'folders',
        title: '공유 작업 폴더 · 팀 문제 관리',
        summary:
          '문제 여러 개를 함께 관리하고 팀원에게 권한을 한 번에 부여합니다.',
        keywords:
          '폴더 초대 수락 구성원 팀 워크스페이스 일괄 여러 문제 하위 폴더 일괄 패키지 zip',
        actions: [
          action(
            '공유 작업 폴더 만들기',
            '내 문제의 폴더 메뉴에서 공유 작업 폴더를 만들고 필요한 하위 폴더를 추가합니다.',
          ),
          action(
            '구성원 초대 · 수락',
            '폴더 구성원에서 이메일 또는 아이디로 초대하고 역할을 정합니다. 받은 초대는 내 문제에서 수락하고 해당 폴더를 엽니다.',
          ),
          action(
            '폴더에 새 문제 · 폴더 이동',
            '문제 생성 권한이 있다면 공유 폴더 안에 직접 만듭니다. 문제 정리·이동은 허용된 폴더 범위에서 할 수 있습니다.',
          ),
          action(
            '여러 문제 패키지',
            '공유 폴더에서 문제를 선택해 일괄 내보낼 수 있습니다. 개별 문제의 패키지 권한과 준비 상태를 확인하세요.',
          ),
        ],
      },
    ],
  },
  {
    id: 'publish',
    label: '패키지와 대회 등록',
    title: '참가 자료를 공개하고 문제 전달하기',
    description:
      '공개 자료와 패키지 메뉴에서 참가자에게 공개할 파일과 대회에 전달할 버전을 결정합니다.',
    articles: [
      {
        id: 'materials',
        title: '공개 자료 · 참가자용 파일 묶음',
        summary:
          '스타터 코드, 예제 파일처럼 참가자에게 배포할 자료를 관리합니다.',
        keywords: '공개 자료 첨부 파일 다운로드 시점 starter 첨부물 자료 묶음',
        actions: [
          action(
            '자료 묶음 추가',
            '파일 · 리소스에 먼저 자료를 올리고 공개 자료에서 자료 묶음 이름과 공개 시점을 정합니다.',
          ),
          action(
            '포함 파일 선택',
            '참가자에게 전달할 파일을 선택합니다. 원본 테스트나 내부 풀이가 함께 포함됐는지 저장 전에 검토합니다.',
          ),
          action(
            '작업 사본 저장 · 커밋',
            '공개 자료 구성을 공유 리비전에 반영하고 패키지를 갱신합니다.',
          ),
        ],
      },
      {
        id: 'packages',
        title: '패키지 · 검증 · ZIP 다운로드',
        summary: '확정한 공유 리비전을 ZOJ나 Polygon 호환 패키지로 묶습니다.',
        keywords:
          '패키지 준비 재검증 다시 생성 결과물 저장 내보내기 polygon zip problem.xml 호환성 폴리곤',
        actions: [
          action(
            '형식, 지문 언어와 테스트 범위',
            '커밋을 마친 뒤 패키지에서 내보낼 형식과 범위를 고릅니다. ZOJ 형식은 선택한 테스트 세트와 지문 언어를 사용합니다.',
          ),
          action(
            '패키지 준비',
            '같은 리비전과 조건의 기존 패키지가 있으면 재사용하고, 필요하면 새로 생성합니다.',
          ),
          action(
            '패키지 생성 전 검증 · 다시 생성',
            '검증 옵션을 켜서 풀이·구성요소를 확인합니다. 재사용 대신 새 결과물을 만들려면 다시 생성 옵션을 선택합니다.',
          ),
          action(
            '실행 결과에서 기록 보기',
            '완료된 패키지 작업을 선택하고 상단의 패키지 결과물에서 ZIP을 내려받습니다. 다른 채점 환경으로 전달할 때는 호환성 안내와 가져오기 결과를 확인합니다.',
          ),
          action(
            '문제집 공개 검토 요청',
            '현재 커밋을 검증한 ZOJ 형식 패키지를 실행 결과에서 엽니다. ZIP 결과물 아래에서 공개 검토를 요청하고, 내 공개 요청에서 승인 여부와 검토 의견을 확인합니다.',
          ),
        ],
      },
      {
        id: 'transfer',
        title: '대회 등록 · 기존 문제 업데이트',
        summary:
          '검증을 마친 ZOJ 패키지를 등록하거나 대회 문제의 버전을 갱신합니다.',
        keywords:
          '배포 대회 반영 export register import 전송 새 패키지로 업데이트 zoj',
        actions: [
          action(
            '대회 등록 · 업데이트',
            '패키지 화면에서 검증이 완료된 ZOJ 형식 결과를 선택합니다. 이 작업에는 에디터의 ZOJ 전송 권한과 대상 대회의 문제 등록 권한이 필요합니다.',
          ),
          action(
            '등록할 대회와 등록 방식',
            '대상 대회를 고른 뒤 새 문제 등록 또는 기존 문제 업데이트를 선택합니다. 참가 유형과 문제 번호, 공개 범위 등 대회 설정을 확인합니다.',
          ),
          action(
            'ZOJ 전송 기록 · 새 패키지로 업데이트',
            '어느 패키지를 전송했는지 확인합니다. 새 리비전 패키지로 대회 문제를 갱신할 때는 반영 항목과 영향 범위를 확인합니다.',
          ),
        ],
      },
    ],
  },
  {
    id: 'troubleshooting',
    label: '문제 해결',
    title: '막혔을 때 확인할 항목',
    description:
      '권한, 작업 자료, 판정과 패키지 문제를 점검하고 문의에 필요한 정보를 확인합니다.',
    articles: [
      {
        id: 'missing-actions',
        title: '버튼이 비활성화되거나 메뉴가 다를 때',
        summary: '협업 권한과 실행에 필요한 자료를 차례로 확인합니다.',
        keywords: '권한 없음 버튼 회색 안 보임 비활성 실행 실패 메뉴 없음',
        actions: [
          action(
            '협업 권한 확인',
            '실행·반영·전송·구성원 관리의 권한은 각각 별도입니다. 문제 소유자나 폴더 구성원 관리자에게 필요한 권한을 요청합니다.',
          ),
          action(
            '현재 자료와 구성요소 확인',
            '개요의 필수 준비 항목, Main 풀이와 Validator 지정, 테스트 범위, 커밋한 리비전을 확인합니다. 실행 화면에 표시된 안내를 먼저 해결합니다.',
          ),
        ],
      },
      {
        id: 'judge-error',
        title: '채점 결과가 예상과 다를 때',
        summary: '오류가 난 단계와 테스트를 찾아 비교합니다.',
        keywords:
          '컴파일 오류 시간초과 메모리초과 틀렸습니다 런타임 에러 채점 불가',
        actions: [
          action(
            '실행 자료와 언어',
            '어느 리비전이나 작업 사본을 어떤 언어로 검증했는지 확인합니다. Java 클래스명, Kotlin main, C/C++ 표준 헤더의 대소문자도 점검합니다.',
          ),
          action(
            '테스트별 증거',
            '오류가 난 테스트의 입력·기대 출력·실제 출력과 CPU·메모리 값을 확인합니다. 컴파일 오류는 해당 실행의 컴파일 메시지에서 시작합니다.',
          ),
          action(
            '문제를 보완하고 다시 검증',
            '입력 제약과 기대 판정을 확인하고 필요한 반례를 추가합니다. 제출 대상의 실행 환경에서 최종 제한을 함께 확인하세요.',
          ),
        ],
      },
      {
        id: 'support',
        title: '에디터 문의에 필요한 정보',
        summary: '문제 화면과 실행 조건을 남겨 확인할 수 있게 합니다.',
        keywords:
          '도움 고객센터 지원 오류 버그 문의 보고 지원 문의 폴리곤 공식 자료',
        actions: [
          action(
            '문제 주소와 메뉴',
            '문제 이름 또는 주소, 작업 탭, 실행 자료와 리비전을 적습니다.',
          ),
          action(
            '실행 기록과 재현 순서',
            '실행 기록 번호, 결과 메시지, 수행한 순서를 전달합니다. 패키지 문제라면 형식과 내보내기 조건도 적습니다.',
          ),
        ],
      },
    ],
  },
];

function normalize(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·.-]+/g, '');
}

// Keep the source keywords searchable alongside the labels displayed in this locale.
export function localizeChapters(
  t: (text: string) => string,
): readonly GuideChapter[] {
  return editorGuideChapters.map((chapter) => ({
    ...chapter,
    label: t(chapter.label),
    title: t(chapter.title),
    description: t(chapter.description),
    articles: chapter.articles.map((article) => ({
      ...article,
      title: t(article.title),
      summary: t(article.summary),
      note: article.note && t(article.note),
      actions: article.actions.map(({ label, description }) =>
        action(t(label), t(description)),
      ),
    })),
  }));
}

export function createGuideSearch(chapters: readonly GuideChapter[]) {
  const searchIndex = chapters.flatMap((chapter, i) =>
    chapter.articles.map((article, j) => ({
      chapter,
      article,
      title: normalize(article.title),
      labels: normalize(article.actions.map(({ label }) => label).join(' ')),
      contents: normalize(
        [
          chapter.label,
          chapter.title,
          chapter.description,
          editorGuideChapters[i].label,
          editorGuideChapters[i].articles[j].title,
          ...editorGuideChapters[i].articles[j].actions.flatMap(
            ({ label, description }) => [label, description],
          ),
          editorGuideChapters[i].articles[j].summary,
          editorGuideChapters[i].articles[j].note,
          article.summary,
          article.note,
          article.example,
          article.keywords,
          ...article.actions.map(({ description }) => description),
        ]
          .filter(Boolean)
          .join(' '),
      ),
    })),
  );

  return function searchEditorGuide(query: string) {
    const terms = query.trim().split(/\s+/).map(normalize).filter(Boolean);
    if (!terms.length) return [];

    return searchIndex
      .flatMap(({ chapter, article, title, labels, contents }) => {
        const scores = terms.map((term) => {
          if (title.includes(term)) return 4;
          if (labels.includes(term)) return 3;
          return contents.includes(term) ? 1 : 0;
        });
        return scores.includes(0)
          ? []
          : [
              {
                chapter,
                article,
                score: scores.reduce<number>((sum, score) => sum + score, 0),
              },
            ];
      })
      .sort((first, second) => second.score - first.score);
  };
}
