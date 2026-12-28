// Shared source in core_services_v1/tools/site_ui. Publish with sync_site_ui.py.
import { useState, useSyncExternalStore, type ReactNode } from "react";
import "./ServiceHelp.css";

type HelpPageProps = {
  title: string;
  questions: readonly {
    title: string;
    items: readonly string[];
    links?: ReactNode;
  }[];
  contact: ReactNode;
  children: ReactNode;
};

function searchable(text: string) {
  return text.normalize("NFC").toLowerCase().replace(/\s/g, "");
}

function subscribe(refresh: () => void) {
  window.addEventListener("zoj:languagechange", refresh);
  return () => window.removeEventListener("zoj:languagechange", refresh);
}

export default function ServiceHelp({
  title,
  questions,
  contact,
  children,
}: HelpPageProps) {
  const [query, setQuery] = useState("");
  const term = searchable(query);
  const language = useSyncExternalStore(
    subscribe,
    () => document.documentElement.lang,
    () => "ko",
  );
  const translate =
    language !== "ko"
      ? (window as Window & { zojTranslate?: (text: string) => string })
          .zojTranslate
      : undefined;
  const answers = questions.filter((q) => {
    if (!term) return true;
    const texts = [q.title, ...q.items];
    return (
      searchable(texts.join(" ")).includes(term) ||
      (translate &&
        searchable(
          texts
            .map((text) => translate(text.trim().replace(/\s+/g, " ")))
            .join(" "),
        ).includes(term))
    );
  });
  return (
    <div className="zh-help" id="support-content">
      <header className="zh-help-top">
        <div className="zh-help-wrap">
          <h1>{title}</h1>
          <label className="zh-help-search">
            <svg
              aria-hidden="true"
              width="21"
              height="21"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="10" cy="10" r="7" />
              <path d="m15.5 15.5 6 6" />
            </svg>
            <input
              type="search"
              placeholder="질문과 답변 검색"
              aria-label={title + " 검색"}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <nav aria-label={title + " 바로가기"}>{children}</nav>
          <div className="zh-help-art" aria-hidden="true">
            <i></i>
            <span>?</span>
            <i></i>
          </div>
        </div>
      </header>
      <div
        className="zh-help-wrap zh-help-body"
        id="support-panel-help"
        role="region"
        aria-labelledby="support-title-help"
      >
        <h2 id="support-title-help" aria-live="polite">
          {term ? "검색 결과" : "자주 묻는 질문"} <span>{answers.length}</span>
        </h2>
        {answers.map((question) => (
          <details key={question.title}>
            <summary>
              <span aria-hidden="true">Q</span>
              {question.title}
            </summary>
            <div>
              {question.items.map((item) => (
                <p key={item}>{item}</p>
              ))}
              {question.links && (
                <div className="zh-help-links">{question.links}</div>
              )}
            </div>
          </details>
        ))}
        {!answers.length && (
          <div className="zh-help-empty">
            일치하는 질문이 없어요.
            <button type="button" onClick={() => setQuery("")}>
              전체 질문 보기
            </button>
          </div>
        )}
        <div className="zh-help-contact">
          <strong>찾는 답이 없나요?</strong>
          {contact}
        </div>
      </div>
    </div>
  );
}
