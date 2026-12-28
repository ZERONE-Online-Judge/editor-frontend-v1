import {
  createElement,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import EditorSupportPage, {
  EditorSupportArtwork,
} from '../components/EditorSupportPage';
import { Icon } from '../components/ui';
import messages from '../data/authoringMessages.json';
import { createGuideSearch, localizeChapters } from '../data/editorGuide';
import './EditorHelp.css';

function subscribe(refresh: () => void) {
  window.addEventListener('zoj:languagechange', refresh);
  return () => window.removeEventListener('zoj:languagechange', refresh);
}

const catalog: Record<string, string[]> = messages;
function useAuthoringLocale() {
  const language = useSyncExternalStore(
    subscribe,
    () => document.documentElement.lang,
    () => 'ko',
  );
  return useMemo(() => {
    const column = ['en', 'ja', 'zh-CN'].indexOf(language);
    const t = (key: string) => catalog[key]?.[column] ?? key;
    const resultCount = (n: number) =>
      [n === 1 ? '1 article' : n + ' articles', n + '件', n + ' 篇文章'][
        column
      ] ?? n + '개 안내';
    return { t, resultCount };
  }, [language]);
}

const guideTopics = [
  '입력·정답 생성',
  '단일 검증',
  '서브태스크',
  '커밋',
  '권한 추가',
  '패키지 준비',
];

function chapterLink(section: string, article?: string) {
  const params = new URLSearchParams({ section });
  if (article) params.set('article', article);
  return `/help?${params}`;
}

export function EditorHelp() {
  const { t, resultCount } = useAuthoringLocale();
  const editorGuideChapters = useMemo(() => localizeChapters(t), [t]);
  const searchEditorGuide = useMemo(
    () => createGuideSearch(editorGuideChapters),
    [editorGuideChapters],
  );
  const [params, setParams] = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const previousPage = useRef<string | null>(null);
  const section = params.get('section');
  const article = params.get('article');
  const term = params.get('q') ?? '';
  const topic = guideTopics.find((word) => params.get('topic') === word);
  const input = topic ? t(topic) : term;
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

  function search(value: string, topicKey?: string) {
    const nextParams = new URLSearchParams(params);
    if (topicKey) nextParams.set('topic', topicKey);
    else nextParams.delete('topic');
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
    <EditorSupportPage
      className="editor-guide"
      title={t('문제 제작 가이드')}
      description={t('문제 제작 순서와 작업 메뉴별 사용법을 확인하세요.')}
      contentId="editor-help-content"
      action={t('제작 가이드 살펴보기')}
      illustration={
        <div className="editor-guide-hero">
          <h2>
            {t('문제 제작')} <em>{t('가이드북')}</em>
          </h2>
          <p>
            {t(
              '새 문제 만들기부터 테스트 제작, 협업 검수와 대회 등록까지 안내합니다.',
            )}
          </p>
          <Link className="editor-guide-link" to="/problems">
            {t('내 문제 열기')} <Icon name="arrow" size={16} />
          </Link>
        </div>
      }
    >
      <div className="editor-guide-finder">
        <div className="editor-guide-search" role="search">
          <Icon name="search" size={19} />
          <label className="sr-only" htmlFor="editor-guide-search">
            {t('에디터 도움말 검색')}
          </label>
          <input
            ref={searchRef}
            id="editor-guide-search"
            type="search"
            value={input}
            placeholder={t('탭 이름, 버튼 또는 기능을 검색하세요')}
            onChange={(event) => search(event.target.value)}
          />
          {input && (
            <button
              type="button"
              aria-label={t('검색어 지우기')}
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
          <span>{t('주요 기능')}</span>
          {guideTopics.map((word) => (
            <button
              key={word}
              type="button"
              onClick={() => {
                search(t(word), word);
                searchRef.current?.focus();
              }}
            >
              {t(word)}
            </button>
          ))}
        </div>
      </div>
      <div className="editor-guide-layout">
        <aside className="editor-guide-sidebar">
          <h2>{t('가이드 목차')}</h2>
          <nav aria-label={t('가이드 목차')}>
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
              <h2 id="editor-guide-heading">{t('검색 결과')}</h2>
              <p className="editor-guide-description" role="status">
                ‘<bdi translate="no">{query}</bdi>’ ·{' '}
                {resultCount(results.length)}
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
                  <h3>{t('일치하는 안내가 없습니다')}</h3>
                  <p>
                    {t(
                      '‘파일’, ‘Validator’, ‘커밋’처럼 짧은 단어로 찾아보세요.',
                    )}
                  </p>
                  <button
                    type="button"
                    className="editor-guide-link"
                    onClick={() => search('')}
                  >
                    {t('전체 가이드 보기')}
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
                            {t('에디터 문의')} <Icon name="arrow" size={15} />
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
                    <small>{t('다음 장')}</small>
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
          {t('Polygon 공식 API 문서')} <Icon name="arrow" size={14} />
        </a>
        <a
          href="https://github.com/MikeMirzayanov/testlib"
          target="_blank"
          rel="noreferrer"
        >
          {t('공식 testlib 라이브러리')} <Icon name="arrow" size={14} />
        </a>
        <Link to="/help/contact">
          {t('에디터 문의')} <Icon name="arrow" size={14} />
        </Link>
      </footer>
    </EditorSupportPage>
  );
}

export function EditorContact() {
  const { t } = useAuthoringLocale();
  return (
    <EditorSupportPage
      title={t('에디터 문의')}
      description={t(
        '문제 제작과 검증 중 궁금한 점을 남겨 주세요. 입력한 이메일로 답변을 보내드립니다.',
      )}
      contentId="editor-contact-content"
      action={t('문의 남기기')}
      illustration={
        <EditorSupportArtwork
          icon="help"
          title={t('문제 제작을 함께 해결해요')}
          topics={['문제 제작', '검증과 실행', '협업과 패키지'].map(t)}
        />
      }
    >
      {createElement('zoj-contact-form', {
        'heading-hidden': '',
        style: { '--zoj-contact-padding': '0' },
      })}
    </EditorSupportPage>
  );
}
