import { useEffect, useRef } from 'react';
import { Link, NavLink, useSearchParams } from 'react-router-dom';
import { Icon, SectionHeading } from '../components/ui';
import { editorGuideChapters, searchEditorGuide } from '../data/editorGuide';
import './EditorHelp.css';

const guideTopics = [
  '입력·정답 생성',
  '단일 검증',
  '서브태스크',
  '커밋',
  '권한 추가',
  '패키지 준비',
];

function EditorSupportNav() {
  return (
    <nav className="editor-support-nav" aria-label="에디터 지원">
      <NavLink to="/help" end>
        제작 가이드
      </NavLink>
      <NavLink to="/help/contact">에디터 문의</NavLink>
    </nav>
  );
}

function chapterLink(section: string, article?: string) {
  const params = new URLSearchParams({ section });
  if (article) params.set('article', article);
  return `/help?${params}`;
}

export function EditorHelp() {
  const [params, setParams] = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const previousPage = useRef<string | null>(null);
  const section = params.get('section');
  const article = params.get('article');
  const input = params.get('q') ?? '';
  const query = input.trim();
  const chapter =
    editorGuideChapters.find((item) => item.id === section) ??
    editorGuideChapters[0];
  const activeArticle = chapter.articles.find((item) => item.id === article);
  const chapterIndex = editorGuideChapters.indexOf(chapter);
  const next = editorGuideChapters[chapterIndex + 1];
  const results = searchEditorGuide(query);

  useEffect(() => {
    if (query) {
      previousPage.current = null;
      return;
    }
    const page = `${chapter.id}/${activeArticle?.id ?? ''}`;
    if (previousPage.current === page) return;
    previousPage.current = page;
    if (!section) return;
    const target = activeArticle
      ? document.getElementById(`editor-guide-${activeArticle.id}-toggle`)
      : contentRef.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'start' });
  }, [activeArticle, chapter.id, query, section]);

  function search(value: string) {
    const nextParams = new URLSearchParams(params);
    if (value) nextParams.set('q', value);
    else nextParams.delete('q');
    if (!value.trim())
      previousPage.current = `${chapter.id}/${activeArticle?.id ?? ''}`;
    setParams(nextParams, { replace: true });
  }

  function toggleArticle(id: string) {
    const nextParams = new URLSearchParams({ section: chapter.id });
    const wasOpen = activeArticle?.id === id || (!section && id === 'workflow');
    if (!wasOpen) nextParams.set('article', id);
    else previousPage.current = `${chapter.id}/`;
    setParams(nextParams);
  }

  return (
    <div className="page-container editor-guide">
      <div className="page-heading">
        <div>
          <h1>에디터 도움말</h1>
          <p>문제 제작 순서와 작업 메뉴별 사용법을 확인하세요.</p>
        </div>
      </div>
      <EditorSupportNav />
      <header className="editor-guide-hero">
        <h2>
          문제 제작 <em>가이드북</em>
        </h2>
        <p>
          새 문제 만들기부터 테스트 제작, 협업 검수와 대회 등록까지 안내합니다.
        </p>
        <Link className="editor-guide-link" to="/problems">
          내 문제 열기 <Icon name="arrow" size={16} />
        </Link>
      </header>
      <div className="editor-guide-finder">
        <div className="editor-guide-search" role="search">
          <Icon name="search" size={19} />
          <label className="sr-only" htmlFor="editor-guide-search">
            에디터 도움말 검색
          </label>
          <input
            ref={searchRef}
            id="editor-guide-search"
            type="search"
            value={input}
            placeholder="탭 이름, 버튼 또는 기능을 검색하세요"
            onChange={(event) => search(event.target.value)}
          />
          {input && (
            <button
              type="button"
              aria-label="검색어 지우기"
              onClick={() => {
                search('');
                searchRef.current?.focus();
              }}
            >
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
        <div className="editor-guide-topics">
          <span>주요 기능</span>
          {guideTopics.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => {
                search(word);
                searchRef.current?.focus();
              }}
            >
              {word}
            </button>
          ))}
        </div>
      </div>
      <div className="editor-guide-layout">
        <aside className="editor-guide-sidebar">
          <h2>가이드 목차</h2>
          <nav aria-label="가이드 목차">
            {editorGuideChapters.map((item, index) => (
              <Link
                key={item.id}
                to={chapterLink(item.id)}
                aria-current={
                  !query && item.id === chapter.id ? 'page' : undefined
                }
              >
                <span aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <strong>{item.label}</strong>
              </Link>
            ))}
          </nav>
        </aside>
        <section
          className="editor-guide-content"
          ref={contentRef}
          tabIndex={-1}
          aria-labelledby="editor-guide-heading"
        >
          {query ? (
            <>
              <h2 id="editor-guide-heading">검색 결과</h2>
              <p className="editor-guide-description" role="status">
                ‘{query}’ · {results.length}개 안내
              </p>
              {results.length ? (
                <ul className="editor-guide-results">
                  {results.map(({ article: result, chapter: group }) => (
                    <li key={result.id}>
                      <Link to={chapterLink(group.id, result.id)}>
                        <span>{group.label}</span>
                        <strong>
                          {result.title}
                          <Icon name="arrow" size={16} />
                        </strong>
                        <p>{result.summary}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="editor-guide-empty">
                  <Icon name="search" size={24} />
                  <h3>일치하는 안내가 없습니다</h3>
                  <p>‘파일’, ‘Validator’, ‘커밋’처럼 짧은 단어로 찾아보세요.</p>
                  <button
                    type="button"
                    className="editor-guide-link"
                    onClick={() => search('')}
                  >
                    전체 가이드 보기
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <header className="editor-guide-chapter">
                <span>
                  {String(chapterIndex + 1).padStart(2, '0')} · {chapter.label}
                </span>
                <h2 id="editor-guide-heading">{chapter.title}</h2>
                <p className="editor-guide-description">
                  {chapter.description}
                </p>
              </header>
              <div className="editor-guide-articles">
                {chapter.articles.map((item) => {
                  const expanded =
                    activeArticle?.id === item.id ||
                    (!section && item.id === 'workflow');
                  const id = `editor-guide-${item.id}`;
                  return (
                    <article
                      key={item.id}
                      className="editor-guide-article"
                      data-open={expanded}
                    >
                      <h3>
                        <button
                          id={`${id}-toggle`}
                          type="button"
                          aria-expanded={expanded}
                          aria-controls={`${id}-body`}
                          onClick={() => toggleArticle(item.id)}
                        >
                          <span>
                            <strong>{item.title}</strong>
                            <small>{item.summary}</small>
                          </span>
                          <Icon name="down" size={18} />
                        </button>
                      </h3>
                      <div
                        className="editor-guide-article-body"
                        id={`${id}-body`}
                        hidden={!expanded}
                      >
                        <dl>
                          {item.actions.map(({ label, description }) => (
                            <div key={label}>
                              <dt>{label}</dt>
                              <dd>{description}</dd>
                            </div>
                          ))}
                        </dl>
                        {item.example && (
                          <pre>
                            <code>{item.example}</code>
                          </pre>
                        )}
                        {item.note && (
                          <p className="editor-guide-note">{item.note}</p>
                        )}
                        {item.id === 'support' && (
                          <Link
                            className="editor-guide-link"
                            to="/help/contact"
                          >
                            에디터 문의 <Icon name="arrow" size={15} />
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              {next && (
                <Link className="editor-guide-next" to={chapterLink(next.id)}>
                  <span>
                    <small>다음 장</small>
                    <strong>{next.label}</strong>
                  </span>
                  <Icon name="arrow" />
                </Link>
              )}
            </>
          )}
        </section>
      </div>
      <footer className="editor-guide-references">
        <a
          href="https://codeforces.github.io/polygon-misc/API"
          target="_blank"
          rel="noreferrer"
        >
          Polygon 공식 API 문서 <Icon name="arrow" size={14} />
        </a>
        <a
          href="https://github.com/MikeMirzayanov/testlib"
          target="_blank"
          rel="noreferrer"
        >
          공식 testlib 라이브러리 <Icon name="arrow" size={14} />
        </a>
        <Link to="/help/contact">
          에디터 문의 <Icon name="arrow" size={14} />
        </Link>
      </footer>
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
            제작 가이드 보기
          </Link>
        </div>
      </section>
    </div>
  );
}
