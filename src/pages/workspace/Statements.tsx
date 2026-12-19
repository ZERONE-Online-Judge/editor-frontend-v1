import { can } from '../../lib/permissions';
import { ExecutionCancelledError } from '../../lib/executionHeaderCase';
import RecentExecutions from '../../components/RecentExecutions';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useWorkspace } from '../../lib/workspace';
import { Icon, SectionHeading } from '../../components/ui';
import Markdown from '../../components/Markdown';
import { statementAssets } from '../../lib/statementAssets';
import type { Statement } from '../../lib/types';
import SharedStatements from './SharedStatements';
import StatementFieldEditor from './StatementFieldEditor';
const fields: { key: keyof Statement; title: string; rows: number }[] = [
  { key: 'legend', title: '문제 지문', rows: 12 },
  { key: 'input', title: '입력 형식', rows: 6 },
  { key: 'output', title: '출력 형식', rows: 6 },
  { key: 'scoring', title: '부분 점수 안내', rows: 5 },
  { key: 'interaction', title: '인터랙션 프로토콜', rows: 6 },
  { key: 'notes', title: '노트', rows: 5 },
  { key: 'tutorial', title: '해설', rows: 10 },
];
export default function Statements() {
  const {
    data,
    document: doc,
    mutate,
    editable,
    busy,
    notify,
    run,
  } = useWorkspace();
  const [language, setLanguage] = useState(
    Object.keys(doc.statements)[0] || 'korean',
  );
  const [newLanguage, setNewLanguage] = useState('english');
  const [preview, setPreview] = useState(true);
  const statement = doc.statements[language];
  const canEdit =
    editable ||
    (can(data.problem, 'translate') && language !== doc.translation_source);
  return (
    <div className="section-stack">
      <SectionHeading
        title="문제 지문"
        description="언어별 지문과 해설을 작성합니다. 예제 입출력은 테스트에서 추가하고 ‘지문 예제’를 선택하세요."
        actions={
          <>
            <Link className="button" to={`/problems/${data.problem.id}/tests`}>
              <Icon name="plus" />
              예제 입출력 추가하기
            </Link>
            <button className="button" onClick={() => setPreview(!preview)}>
              <Icon name="file" />
              {preview ? '편집만 보기' : '미리보기 함께 보기'}
            </button>
            <button
              className="button"
              disabled={!can(data.problem, 'render') || busy}
              onClick={() =>
                void run('render').catch((e) => {
                  if (!(e instanceof ExecutionCancelledError))
                    notify(e.message, true);
                })
              }
            >
              <Icon name="download" />
              HTML · PDF 렌더링
            </button>
          </>
        }
      />
      <SharedStatements language={language} />
      <div className="card language-toolbar">
        <div className="tabs">
          {Object.keys(doc.statements).map((lang) => (
            <button
              className={lang === language ? 'active' : ''}
              key={lang}
              onClick={() => setLanguage(lang)}
            >
              {lang === 'korean'
                ? '한국어'
                : lang === 'english'
                  ? 'English'
                  : lang}
            </button>
          ))}
        </div>
        {canEdit && (
          <div className="inline-form">
            <input
              aria-label="추가할 지문 언어"
              value={newLanguage}
              onChange={(e) => setNewLanguage(e.target.value)}
              placeholder="english"
            />
            <button
              className="button small"
              disabled={
                !/^[a-z][a-z0-9-]*$/.test(newLanguage) ||
                Boolean(doc.statements[newLanguage])
              }
              onClick={() => {
                mutate((d) => {
                  d.statements[newLanguage] = {
                    name: d.info.name,
                    legend: '',
                    input: '',
                    output: '',
                    scoring: '',
                    interaction: '',
                    notes: '',
                    tutorial: '',
                    show_in_review: true,
                  };
                });
                setLanguage(newLanguage);
              }}
            >
              언어 추가
            </button>
          </div>
        )}
      </div>
      {statement && (
        <>
          <section className="card form-section">
            <label>
              이 언어의 문제 제목
              <input
                disabled={!canEdit || busy}
                value={statement.name}
                maxLength={200}
                onChange={(e) =>
                  mutate((d) => {
                    d.statements[language].name = e.target.value;
                  })
                }
              />
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={statement.show_in_review}
                disabled={!canEdit}
                onChange={(e) =>
                  mutate((d) => {
                    d.statements[language].show_in_review = e.target.checked;
                  })
                }
              />
              문제 검수 화면에 표시
            </label>
          </section>
          {fields
            .filter(
              (field) => field.key !== 'interaction' || doc.info.interactive,
            )
            .map((field) => (
              <section className="statement-section" key={field.key}>
                <div className="card">
                  <h3>{field.title}</h3>
                  <StatementFieldEditor
                    key={`${language}/${field.key}`}
                    identity={`${language}/${field.key}`}
                    label={`${field.title} · LaTeX`}
                    rows={field.rows}
                    value={String(statement[field.key])}
                    readOnly={!canEdit || busy}
                    onChange={(value) =>
                      mutate((d) => {
                        d.statements[language] = {
                          ...d.statements[language],
                          [field.key]: value,
                        };
                      })
                    }
                  />
                </div>
                {preview && (
                  <div className="card statement-preview">
                    <span className="eyebrow">미리보기</span>
                    <Markdown
                      ioFormat={field.key === 'input' || field.key === 'output'}
                      assets={statementAssets(data.problem.id, doc.files)}
                    >
                      {String(statement[field.key]) ||
                        '내용을 입력하면 여기에서 확인할 수 있습니다.'}
                    </Markdown>
                  </div>
                )}
              </section>
            ))}
          <div className="workspace-guide">
            <Icon name="help" />
            <p>
              수식은 <code>$a+b$</code> 또는 <code>$$…$$</code>로 작성합니다.
              이미지 추가·관리에서 왼쪽·가운데·오른쪽 정렬과 너비를 바꿀 수
              있습니다. 자동 크기는 본문 폭에 맞춰 최대 70~100%로 표시합니다.
            </p>
          </div>
        </>
      )}
      <RecentExecutions category="render" />
    </div>
  );
}
