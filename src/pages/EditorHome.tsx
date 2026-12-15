import { ArrowUpRight } from 'lucide-react';
import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/ui';
import EditorPreview from './editor-preview/EditorPreview';
import './EditorHome.css';

const workflow = [
  {
    icon: 'file',
    title: '문제 작성',
    description: '지문, 예제와 풀이 코드를 준비합니다.',
  },
  {
    icon: 'tests',
    title: '테스트와 검증',
    description: '입출력을 생성하고 풀이별 기대 판정을 확인합니다.',
  },
  {
    icon: 'box',
    title: '패키지 생성',
    description: '사용할 곳에 맞는 형식으로 문제를 내보냅니다.',
  },
];

const packageUses = [
  {
    icon: 'branch',
    title: 'Polygon 패키지',
    description:
      'Polygon ZIP을 가져와 지문, 코드, 테스트를 편집하고 Editor 또는 Polygon 형식으로 내보낼 수 있습니다.',
  },
  {
    icon: 'box',
    title: 'ZOJ Contest 등록',
    description:
      '검증을 마친 문제를 문제 등록 권한이 있는 ZOJ Contest에 등록할 수 있습니다.',
  },
  {
    icon: 'upload',
    title: 'ZOJ Problems 공개',
    description:
      '서비스가 열리면 검증을 마친 문제의 공개를 요청할 수 있습니다. 검토를 통과한 문제는 공개 목록에 올라갑니다.',
  },
];

function EditorHomeHero() {
  return (
    <section className="editor-home-launch" aria-labelledby="editor-home-title">
      <div className="editor-home-launch-aurora" aria-hidden="true" />
      <div className="editor-home-container">
        <div className="editor-home-launch-heading">
          <h1 id="editor-home-title">문제 제작부터 검증까지</h1>
          <p className="editor-home-launch-description">
            지문과 테스트를 준비하고 풀이를 검증하세요. 완성한 문제는 패키지로
            내보내거나 대회에 등록할 수 있습니다.
          </p>
        </div>
        <div className="editor-home-launch-actions">
          <Link className="editor-home-action is-primary" to="/problems">
            작업 공간 열기 <Icon name="arrow" size={15} />
          </Link>
          <Link className="editor-home-action" to="/help">
            제작 도움말 <Icon name="arrow" size={15} />
          </Link>
        </div>
        <EditorPreview />
      </div>
    </section>
  );
}

export default function EditorHome() {
  return (
    <div className="editor-home">
      <EditorHomeHero />
      <section
        className="editor-home-container editor-home-section"
        aria-labelledby="editor-workflow-title"
      >
        <h2 id="editor-workflow-title">제작 흐름</h2>
        <ol className="editor-home-cards">
          {workflow.map(({ icon, title, description }) => (
            <li key={title}>
              <span className="editor-home-card-icon">
                <Icon name={icon} size={17} />
              </span>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
      </section>
      <section
        className="editor-home-soft-section"
        aria-labelledby="editor-package-uses-title"
      >
        <div className="editor-home-container editor-home-section">
          <h2 id="editor-package-uses-title">완성한 문제 활용하기</h2>
          <ul className="editor-home-cards">
            {packageUses.map(({ icon, title, description }) => (
              <li key={title}>
                <span className="editor-home-card-icon">
                  <Icon name={icon} size={17} />
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <div className="editor-home-container">
        <Comparison />
      </div>
      {createElement('zoj-public-notices')}
    </div>
  );
}

const differences = [
  [
    '풀이 검증',
    '지원하는 문제는 ZOJ 대회 채점기로 시간과 메모리를 확인해요.',
    'Polygon 채점기로 검증해요. ZOJ에 출제할 때는 제한에 맞는지 다시 확인하세요.',
  ],
  [
    '대회 등록',
    '전송·등록 권한이 있으면 검증한 버전을 바로 등록하거나 업데이트해요.',
    'ZOJ에 등록하려면 패키지를 만들어 옮기는 단계가 필요해요.',
  ],
  [
    '자동화',
    'Polygon API용 스크립트는 ZOJ에 맞게 수정해야 해요.',
    '기존 API로 테스트 등록과 패키지 생성을 자동화할 수 있어요.',
  ],
];
function Comparison() {
  return (
    <section className="editor-compare" aria-labelledby="compare-title">
      <h2 id="compare-title">Polygon과 무엇이 다른가요?</h2>
      <p>
        두 도구 모두 지문을 쓰고 테스트를 생성해 정답과 오답 풀이를 검증할 수
        있어요.
      </p>
      <table aria-labelledby="compare-title">
        <thead>
          <tr>
            <th scope="col">작업</th>
            <th scope="col">ZOJ 에디터</th>
            <th scope="col">Polygon</th>
          </tr>
        </thead>
        <tbody>
          {differences.map(([topic, zoj, polygon]) => (
            <tr key={topic}>
              <th scope="row">{topic}</th>
              <td>
                <b aria-hidden="true">ZOJ 에디터</b>
                {zoj}
              </td>
              <td>
                <b aria-hidden="true">Polygon</b>
                {polygon}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="editor-choice">
        <p>
          ZOJ 대회를 준비한다면 <strong>ZOJ 에디터</strong>에서 파일을 옮기는
          단계를 줄일 수 있어요. 이미 <strong>Polygon API</strong>로 출제를
          자동화한 팀이라면 기존 도구를 그대로 쓰는 편이 편리해요.
        </p>
        <a
          href="https://codeforces.github.io/polygon-misc/API"
          className="folio-inline"
          target="_blank"
          rel="noreferrer"
        >
          Polygon API 문서 <ArrowUpRight size={15} />
        </a>
      </div>
    </section>
  );
}
