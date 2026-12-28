import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import EditorPreview from './editor-preview/EditorPreview';
import '../service-home.css';
import './EditorHome.css';

const workflow = [
  {
    title: '문제 작성',
    description: '지문, 예제와 풀이 코드를 준비합니다.',
  },
  {
    title: '테스트와 검증',
    description: '입출력을 생성하고 풀이별 기대 판정을 확인합니다.',
  },
  {
    title: '패키지 생성',
    description: '사용할 곳에 맞는 형식으로 문제를 내보냅니다.',
  },
];

const packageUses = [
  {
    title: 'Polygon 패키지',
    description:
      'Polygon ZIP을 가져와 편집하고, ZOJ 에디터나 Polygon 형식으로 내보내세요.',
  },
  {
    title: '대회에 출제',
    description:
      '등록 권한이 있는 대회와 부문을 선택해 검증한 버전을 올리세요.',
  },
  {
    title: '문제집에 공개',
    description: '문제집에 공개를 요청하면 검토를 거쳐 문제 목록에 올라가요.',
  },
];

export default function EditorHome() {
  const [step, setStep] = useState(0);
  return (
    <div className="zh-home editor-home">
      <header className="zh-wrap zh-hero" aria-labelledby="editor-home-title">
        <div className="zh-copy">
          <span className="zh-brand">ZOJ EDITOR</span>
          <h1 id="editor-home-title">문제 제작부터 검증까지</h1>
          <p>지문을 쓰고 테스트를 만든 뒤, ZOJ 채점기로 풀이를 검증하세요.</p>
          <div className="zh-actions">
            <Link to="/problems">
              내 문제 열기 <ArrowRight size={17} />
            </Link>
            <Link to="/help">
              제작 가이드 <ArrowRight size={17} />
            </Link>
          </div>
        </div>
        <div className="zh-visual" aria-hidden="true" translate="no">
          <code className="editor-solution">
            <span>
              <b>def</b> <em>solve</em>(a, b):
            </span>
            <span>
              {'    '}
              <b>return</b> a + b
            </span>
            <span />
            <span>
              <b>assert</b> <em>solve</em>(3, 5) == 8
            </span>
            <span>
              <b>assert</b> <em>solve</em>(0, 0) == 0
            </span>
            <span>
              <b>assert</b> <em>solve</em>(-4, 2) == -2
            </span>
          </code>
        </div>
      </header>
      <section
        className="zh-wrap zh-section zh-dashboard editor-flow"
        aria-labelledby="editor-workflow-title"
      >
        <div>
          <h2 id="editor-workflow-title">문제 제작 과정</h2>
          <ol>
            {workflow.map(({ title, description }, index) => (
              <li key={title}>
                <button
                  type="button"
                  aria-pressed={index === step}
                  aria-controls="workflow-example"
                  onClick={() => setStep(index)}
                >
                  <span>0{index + 1}</span>
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                  <ArrowRight size={18} />
                </button>
              </li>
            ))}
          </ol>
        </div>
        <EditorPreview step={step} />
      </section>
      <section
        className="zh-wrap zh-section"
        aria-labelledby="editor-package-uses-title"
      >
        <h2 id="editor-package-uses-title">완성한 문제 활용하기</h2>
        <ul className="zh-rows">
          {packageUses.map(({ title, description }) => (
            <li className="zh-row" key={title}>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </section>
      <Comparison />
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
    <section
      className="zh-wrap zh-section editor-compare"
      aria-labelledby="compare-title"
    >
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
