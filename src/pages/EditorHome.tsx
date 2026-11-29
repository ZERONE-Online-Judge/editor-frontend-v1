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
          <p>ZOJ EDITOR</p>
          <h1 id="editor-home-title">알고리즘 문제를 만드는 작업 공간</h1>
          <p className="editor-home-launch-description">
            지문 작성 · 테스트 생성 · 풀이 검증 · 패키지 내보내기
          </p>
        </div>
        <div className="editor-home-universe" aria-hidden="true">
          <div className="editor-home-universe-halo" />
          <div className="editor-home-orbit">
            <i />
          </div>
          <div className="editor-home-orbit editor-home-orbit-two">
            <i />
          </div>
          <div className="editor-home-monogram">
            Z<span>O</span>J
            <span className="editor-home-monogram-dot">
              <i className="editor-home-dot-core" />
            </span>
          </div>
          <div className="editor-home-satellite is-code">
            <span>
              <Icon name="code" />
            </span>
            <div>
              <small>검증 풀이 · C++17</small>
              <strong>int main() {'{ return 0; }'}</strong>
            </div>
          </div>
          <div className="editor-home-satellite is-result">
            <span>
              <Icon name="check" />
            </span>
            <div>
              <small>검증 결과 예시</small>
              <strong>Accepted</strong>
            </div>
          </div>
          <span className="editor-home-star is-first">
            <Icon name="spark" size={42} />
          </span>
          <span className="editor-home-star is-second">
            <Icon name="spark" size={23} />
          </span>
        </div>
        <div className="editor-home-launch-bottom">
          <div className="editor-home-launch-actions">
            <Link className="editor-home-action is-primary" to="/problems">
              작업 공간 열기 <Icon name="arrow" size={15} />
            </Link>
            <Link className="editor-home-action" to="/help">
              제작 도움말 <Icon name="arrow" size={15} />
            </Link>
          </div>
        </div>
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
    </div>
  );
}
