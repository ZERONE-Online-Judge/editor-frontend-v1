import { Link, NavLink } from 'react-router-dom';
import { Icon, SectionHeading } from '../components/ui';
import './EditorHelp.css';

function EditorSupportNav() {
  return (
    <nav className="editor-support-nav" aria-label="에디터 지원">
      <NavLink to="/help" end>
        이용 안내
      </NavLink>
      <NavLink to="/help/contact">에디터 문의</NavLink>
    </nav>
  );
}

export function EditorHelp() {
  const entries = [
    [
      '01',
      '문제 만들기',
      '기본 정보와 시간·메모리 제한을 정하고, 언어별 지문을 작성합니다. 파일 영역에 생성기·validator·checker를 끌어 놓아 추가하세요. 지문에는 이미지를 끌어 놓거나 붙여넣을 수 있습니다.',
    ],
    [
      '02',
      '입력과 기대 출력 생성',
      'Main 풀이를 지정합니다. 입출력 파일을 끌어 놓거나 직접 입력·생성 스크립트로 테스트를 준비하세요. 생성 스크립트는 validator로 입력을 확인하고 Main 풀이로 기대 출력을 생성합니다. 생성 결과를 작업 사본에 반영하세요.',
    ],
    [
      '03',
      '의도한 판정 검증',
      '풀이마다 MA·OK·WA·TL·ML 등의 기대 판정을 설정합니다. 전체 검증에서 테스트별 실제 판정과 CPU 시간·메모리를 확인하세요. 오답 풀이가 정답으로 통과하면 테스트를 보강해야 합니다.',
    ],
    [
      '04',
      '함께 검수하기',
      '권한을 받은 동료는 개인 작업 사본에서 편집합니다. 저장은 개인 작업 사본에, 커밋은 공유 리비전에 반영됩니다. 최신 변경은 업데이트로 가져오고 같은 항목의 충돌은 해결한 뒤 커밋하세요.',
    ],
    [
      '05',
      '패키지 만들기',
      '변경을 커밋한 뒤 검증 후 패키지 생성을 요청합니다. 모든 입력과 기대 판정, 구성요소 자체 테스트를 확인한 후 problem.xml·소스·생성 테스트를 담은 ZIP을 제공합니다.',
    ],
  ];
  return (
    <div className="page-container help-page">
      <div className="page-heading">
        <div>
          <h1>에디터 이용 안내</h1>
          <p>문제 작성, 테스트 생성, 풀이 검증과 패키지 생성 순서입니다.</p>
        </div>
      </div>
      <EditorSupportNav />
      <section className="card guide-workflow" aria-label="제작 순서">
        {entries.map(([number, title, desc]) => (
          <div key={number}>
            <span>{number}</span>
            <div>
              <h2>{title}</h2>
              <p>{desc}</p>
            </div>
          </div>
        ))}
      </section>
      <section className="card">
        <SectionHeading title="생성 스크립트와 풀이 태그" />
        <div className="help-columns">
          <div>
            <h3>테스트 생성 명령</h3>
            <pre>gen 100 42 &gt; 1{'\n'}gen 100 43 &gt; $</pre>
            <p>
              첫 토큰은 등록한 생성기 파일명입니다. 마지막의 숫자는 테스트 번호,
              $는 다음 빈 번호입니다. 셸 연산자는 실행하지 않습니다.
            </p>
            <h3>단일 검증</h3>
            <p>
              코드를 붙여넣고 파일명·ZOJ 언어·기대 판정을 지정하면 해당 코드만
              검증합니다. 확장자는 자동으로 붙습니다. 기대 판정이 모두 일치하면
              실행 결과에서 내 풀이에 추가하거나 버릴 수 있습니다. 추가한 풀이는
              커밋해야 공유됩니다.
            </p>
            <h3>스트레스 테스트</h3>
            <p>
              <code>gen 20 {'{seed}'}</code>와 기준 풀이·비교 풀이를 지정하면
              유효한 입력을 반복 생성합니다. 반례를 찾으면 입력·기대 출력·실제
              출력을 저장하며 테스트로 추가할 수 있습니다.
            </p>
            <h3>실행 기록 확인</h3>
            <p>
              각 작업 화면의 최근 실행 기록에서 상태와 결과를 확인하세요. 기록을
              누르면 실행 결과에서 해당 작업이 열립니다. 기록은 한 페이지에
              10개씩 표시합니다.
            </p>
          </div>
          <div>
            <dl>
              <dt>MA · Main</dt>
              <dd>기대 출력 생성에 사용할 기준 정답</dd>
              <dt>OK</dt>
              <dd>선택한 테스트를 모두 통과할 풀이</dd>
              <dt>WA / TL / ML / RE / PE</dt>
              <dd>해당 판정을 실제로 재현해야 하는 풀이</dd>
              <dt>RJ</dt>
              <dd>정답이 아닌 판정이 발생해야 하는 풀이</dd>
              <dt>TO / TM</dt>
              <dd>정답 또는 TLE / TLE 또는 MLE 허용</dd>
              <dt>NR</dt>
              <dd>검증 실행에서 제외하고 소스만 보관</dd>
            </dl>
          </div>
        </div>
      </section>
      <section className="card">
        <SectionHeading title="검증 결과 읽기" />
        <p>
          CPU 시간은 풀이가 계산에 사용한 시간입니다. 경과 시간은 대기 등을
          포함한 실제 흐른 시간입니다. 메모리는 실행 프로세스와 자식 프로세스의
          사용량을 확인합니다.
        </p>
        <p>
          Editor 워커와 대회 채점 서버는 서로 다른 실행 환경입니다. 시간 제한의
          최종 기준은 문제를 배포할 채점 서버에서도 확인하세요.
        </p>
        <p>
          입력·출력·소스·실행 기록은 서버에 저장됩니다. 자료를 수정한 뒤에는
          과거 결과를 현재 자료의 검증으로 간주하지 마세요.
        </p>
      </section>
      <section className="card editor-help-quick">
        <SectionHeading title="작업을 이어가는 방법" />
        <details>
          <summary>동료와 같은 문제를 검수하기</summary>
          <p>
            문제의 권한 관리에서 동료를 추가하고 필요한 기능별 권한을
            부여하세요. 지문·테스트를 공유하려면 먼저 개인 작업 사본을 저장한 뒤
            커밋하세요. 검수자도 최신 리비전으로 업데이트하면 같은 자료를 확인할
            수 있습니다.
          </p>
        </details>
        <details>
          <summary>대회에 등록하거나 ZIP으로 전달하기</summary>
          <p>
            검증을 마친 리비전에서 패키지 생성을 요청하세요. 작업 기록에서 ZIP을
            내려받을 수 있고, 문제 등록 권한이 있으면 대회에 등록할 수 있습니다.
          </p>
        </details>
      </section>
      <section className="card">
        <SectionHeading title="참고 자료" />
        <p>문제 제작 흐름은 공개된 Polygon 문서에 맞춰 구현했습니다.</p>
        <a
          className="text-link"
          href="https://codeforces.github.io/polygon-misc/API"
          target="_blank"
          rel="noreferrer"
        >
          Polygon 공식 API 문서
          <Icon name="arrow" size={15} />
        </a>
        <a
          className="text-link"
          href="https://github.com/MikeMirzayanov/testlib"
          target="_blank"
          rel="noreferrer"
        >
          공식 testlib 라이브러리
          <Icon name="arrow" size={15} />
        </a>
      </section>
    </div>
  );
}

export function EditorContact() {
  return (
    <div className="page-container help-page">
      <div className="page-heading">
        <div>
          <h1>에디터 문의</h1>
          <p>문제 제작, 검증, 패키지와 협업 중 생긴 문제를 알려 주세요.</p>
        </div>
      </div>
      <EditorSupportNav />
      <section className="card editor-contact-card">
        <SectionHeading title="문의에 함께 적어 주세요" />
        <ul>
          <li>문제 이름이나 주소와 문제가 발생한 메뉴</li>
          <li>실행 기록 번호 또는 검증 결과 메시지</li>
          <li>패키지 문제라면 사용한 형식과 실행한 작업</li>
        </ul>
        <div className="editor-contact-actions">
          <a
            className="button primary"
            href="https://zoj.kr/support/contact/?service=editor"
          >
            에디터 문의 남기기 <Icon name="arrow" size={16} />
          </a>
          <a
            className="button"
            href={`mailto:zoj.service@gmail.com?subject=${encodeURIComponent('[에디터] ')}`}
          >
            이메일로 문의
          </a>
          <Link className="text-link" to="/help">
            이용 안내 보기
          </Link>
        </div>
      </section>
    </div>
  );
}
