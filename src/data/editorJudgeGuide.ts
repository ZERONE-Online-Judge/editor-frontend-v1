type JudgeRuntime = {
  key: string;
  label: string;
  toolchain: string;
  timeRule: string;
  memoryRule: string;
  sourceHint?: string;
};

type JudgeWorkflow = {
  id: string;
  title: string;
  description: string;
  steps?: readonly string[];
  guideAnchor?: string;
};

// Runtime standards and automatic limits match the Editor and Core agent policy.
export const editorJudgeRuntimes: readonly JudgeRuntime[] = [
  {
    key: 'cpp17',
    label: 'C++17',
    toolchain: 'GNU g++ 14.2.0 · -std=c++17 · -O2',
    timeRule: '문제 기본 시간',
    memoryRule: '문제 기본 메모리',
    sourceHint: '표준 헤더는 <string>처럼 정확한 대소문자로 작성하세요.',
  },
  {
    key: 'c99',
    label: 'C99',
    toolchain: 'GNU gcc 14.2.0 · -std=c99 · -O2',
    timeRule: '문제 기본 시간',
    memoryRule: '문제 기본 메모리',
  },
  {
    key: 'python311',
    label: 'Python 3.11',
    toolchain: 'CPython 3.11.17',
    timeRule: '기본 × 3 + 2,000 ms',
    memoryRule: '기본 × 2 + 32 MiB',
  },
  {
    key: 'pypy3',
    label: 'PyPy 3.11',
    toolchain: 'PyPy 8.0.1 · Python 3.11.17 호환',
    timeRule: '기본 × 3 + 2,000 ms',
    memoryRule: '기본 × 2 + 128 MiB',
  },
  {
    key: 'java8',
    label: 'Java 8',
    toolchain: 'javac --release 8 · Temurin 21.0.12.1',
    timeRule: '기본 × 2 + 1,000 ms',
    memoryRule: '기본 × 2 + 16 MiB',
    sourceHint:
      'Main 클래스에 public static void main(String[] args)를 작성하세요.',
  },
  {
    key: 'kotlin',
    label: 'Kotlin',
    toolchain: 'Kotlin/JVM 1.9.24',
    timeRule: '기본 × 2 + 1,000 ms',
    memoryRule: '기본 × 2 + 16 MiB',
    sourceHint: '최상위에 fun main()을 작성하세요.',
  },
];

export const editorJudgeWorkflows: readonly JudgeWorkflow[] = [
  {
    id: 'prepare',
    title: '입력 검사와 기대 출력 준비',
    description:
      'Validator로 입력 형식과 제약을 검사하고, Main 풀이를 실행해 각 테스트의 기대 출력을 만듭니다.',
    steps: [
      'Validator 자체 테스트에 정상 입력과 거부해야 할 입력을 넣습니다.',
      '테스트 세트에서 직접 등록한 입력이나 생성 스크립트로 만든 입력을 검사합니다.',
      '입력·정답 생성 결과를 확인하고 작업 사본에 반영합니다.',
    ],
    guideAnchor: '/help?section=tests&article=generation',
  },
  {
    id: 'verify',
    title: '단일 검증과 전체 검증',
    description:
      '단일 검증은 임시 코드 한 개를 실행합니다. 전체 검증에서는 등록 풀이와 테스트 범위를 골라 기대 판정과 실제 판정을 비교합니다.',
    steps: [
      '내 작업 사본 또는 커밋된 리비전과 실행할 테스트를 선택합니다.',
      'MA·OK 풀이가 범위 내 모든 테스트를 통과하는지 확인합니다. WA·TL 풀이로 오답과 시간 초과가 실제 검출되는지도 확인합니다.',
      '부분 점수 문제는 작은 세트에서만 정답인 풀이 등으로 그룹별 기대 판정과 배점을 확인합니다.',
    ],
    guideAnchor: '/help?section=verify&article=full-verification',
  },
  {
    id: 'stress',
    title: '스트레스 테스트로 반례 찾기',
    description:
      '생성기와 시드로 입력을 반복 생성하고, 같은 입력에서 기준 풀이와 비교 풀이의 결과를 살펴봅니다.',
    steps: [
      '기준 풀이, 비교 풀이와 생성 패턴을 선택합니다.',
      '발견한 반례의 시드, 입력, 기대 출력과 실제 출력을 확인합니다.',
      '필요하면 유효성과 실패 판정을 유지하는 축소 입력을 찾고, 재현할 반례를 테스트에 추가합니다.',
    ],
    guideAnchor: '/help?section=verify&article=stress',
  },
  {
    id: 'results',
    title: '실행 결과와 자원 사용량 확인',
    description:
      '작업 기록에서 실행한 리비전, 테스트별 판정, CPU 시간과 메모리를 확인합니다. 실제 문제 검증의 시간은 Isolate CPU 시간이며, 제작 도구의 CPU·경과 시간과 구분합니다.',
    steps: [
      '테스트 번호를 눌러 입력, 기대 출력, 실제 출력과 판정 메시지를 비교합니다.',
      '실패한 작업은 컴파일 로그와 에이전트 실행 기록에서 중단 지점을 확인합니다.',
      '풀이의 CPU 시간과 컴파일·준비·대기를 포함할 수 있는 작업 경과 시간을 구분합니다.',
    ],
    guideAnchor: '/help?section=verify&article=results',
  },
  {
    id: 'package',
    title: '검증한 리비전 패키지로 전달',
    description:
      '공유 리비전에서 패키지를 생성합니다. 검증 옵션을 켜면 같은 자료로 풀이와 구성요소를 다시 확인할 수 있습니다.',
    steps: [
      '대회에 등록할 때는 검증이 완료된 ZOJ 문제 ZIP을 선택합니다.',
      'Polygon 호환 자료를 다른 플랫폼에 가져갈 때는 대상의 지원 언어, Checker, 시간·메모리 제한을 확인하고 다시 검증합니다.',
    ],
    guideAnchor: '/help?section=publish&article=packages',
  },
];

export const editorJudgeVerdicts = [
  {
    code: 'AC',
    label: '정답',
    meaning: '출력이 Checker의 정답 기준을 통과했습니다.',
  },
  {
    code: 'WA',
    label: '오답',
    meaning: '실제 출력이 정답 기준을 통과하지 못했습니다.',
  },
  {
    code: 'TLE',
    label: '시간 초과',
    meaning: '풀이 실행 중 적용된 시간 제한을 넘었습니다.',
  },
  {
    code: 'MLE',
    label: '메모리 초과',
    meaning: '풀이 실행 중 적용된 메모리 제한을 넘었습니다.',
  },
  {
    code: 'RE',
    label: '런타임 오류',
    meaning: '풀이가 실행 중 오류로 종료되었습니다.',
  },
  {
    code: 'OLE',
    label: '출력 초과',
    meaning:
      '적용된 출력 제한을 초과했습니다. 실제 문제 검증의 표준출력과 표준오류 상한은 각각 128 MiB입니다.',
  },
  {
    code: 'CE',
    label: '컴파일 오류',
    meaning:
      '코드를 실행할 형태로 준비하지 못했습니다. 컴파일 로그에서 원인을 확인하세요.',
  },
  {
    code: 'JUDGE_ERROR',
    label: '채점 오류',
    meaning:
      '채점 작업이 정상적으로 판정을 반환하지 못했습니다. 실행 기록을 확인하세요.',
  },
] as const;

export const editorJudgeTroubleshooting = [
  {
    title: '기대 판정과 실제 결과가 다를 때',
    description:
      '실행한 리비전부터 확인하세요. 이어서 세트·그룹별 기대 태그, 실행 범위, 입력·기대 출력과 Checker 설정을 비교합니다. 선택 범위 검증에서는 범위 밖의 테스트 판정이 확인되지 않습니다.',
  },
  {
    title: '언어별 시간·메모리가 다를 때',
    description:
      '개요의 언어별 제한을 확인하세요. 자동 보정을 해제하면 공통 기본값이나 직접 입력한 제한을 사용할 수 있습니다. JVM 메모리 제한에는 힙과 JVM 자체 사용량이 함께 들어갑니다.',
  },
  {
    title: '가져온 문제를 ZOJ에서 검증하지 못할 때',
    description:
      'ZOJ 실제 검증은 표준 입출력의 비대화형 문제를 지원합니다. 인터랙티브, 파일 입출력, PE 기대 판정 또는 결합 grader를 사용하는 자료는 호환성 안내에서 확인하세요.',
  },
  {
    title: '채점 요청이 기다리거나 오류로 끝날 때',
    description:
      '실행 결과에서 대기·준비·실행 상태를 확인하세요. 오류가 반복되면 작업 ID, 리비전과 마지막으로 진행된 단계를 함께 확인합니다.',
  },
] as const;
