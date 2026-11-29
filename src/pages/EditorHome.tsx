import { Link } from 'react-router-dom';
import { Icon } from '../components/ui';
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
      '소스와 테스트가 담긴 Polygon ZIP을 가져와 편집하고, Editor / Polygon 형식으로 내보내 호환되는 시스템에서 다시 활용할 수 있습니다.',
  },
  {
    icon: 'box',
    title: 'ZOJ Contest 등록',
    description:
      '검증을 마친 ZOJ 문제 패키지를 운영 권한이 있는 대회에 등록할 수 있습니다.',
  },
  {
    icon: 'upload',
    title: 'ZOJ Problems 공개',
    description:
      '서비스가 열리면 검증을 마친 문제의 공개를 요청할 수 있습니다. 검토를 통과한 문제는 공개 목록에 올라갑니다.',
  },
];

export default function EditorHome() {
  return (
    <div className="editor-home">
      <section className="editor-home-hero" aria-labelledby="editor-home-title">
        <div className="editor-home-intro">
          <p className="editor-home-product">ZOJ Editor</p>
          <h1 id="editor-home-title">
            문제 제작을 쉽게,
            <br />
            검증부터 활용까지.
          </h1>
          <p className="editor-home-description">
            직관적인 작업 공간에서 지문을 쓰고, 테스트를 만들고, 풀이를
            검증하세요. 팀원과 함께 검수한 문제를 패키지로 만들 수 있습니다.
          </p>
          <div className="editor-home-actions">
            <Link className="button primary" to="/problems">
              작업 공간 열기 <Icon name="arrow" size={16} />
            </Link>
            <Link className="button" to="/help">
              제작 도움말
            </Link>
          </div>
        </div>
        <section
          className="editor-home-workflow"
          aria-labelledby="editor-workflow-title"
        >
          <h2 id="editor-workflow-title">제작 흐름</h2>
          <ol>
            {workflow.map(({ icon, title, description }) => (
              <li key={icon}>
                <span className="editor-home-workflow-icon">
                  <Icon name={icon} size={20} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </section>
      <section
        className="editor-home-package-uses"
        aria-labelledby="editor-package-uses-title"
      >
        <h2 id="editor-package-uses-title">완성한 문제 활용하기</h2>
        <ul>
          {packageUses.map(({ icon, title, description }) => (
            <li key={title}>
              <div className="editor-home-package-heading">
                <span className="editor-home-workflow-icon">
                  <Icon name={icon} size={20} />
                </span>
                <h3>{title}</h3>
              </div>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
