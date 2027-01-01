import type { useProblemPublication } from '../lib/problemPublication';
import './SourceGuide.css';

export default function PublishedProblemGuide({
  publication,
}: {
  publication: ReturnType<typeof useProblemPublication>;
}) {
  const { blocked, links, pinned, history } = publication;
  if (!blocked || !history?.configured || history.review_only) return null;
  return (
    <aside className="source-guide" aria-label="최신 승인본 안내">
      <div>
        <strong>
          {pinned
            ? '최신 승인본을 다시 확인해 주세요.'
            : '이미 공개된 문제입니다.'}
        </strong>
        <span>
          문제집의 최신 승인본에서 ‘에디터에서 수정’을 눌러 새 수정본을
          만드세요. 현재 작업은 그대로 유지됩니다.
        </span>
      </div>
      <nav>
        {links.map(({ id, href }) => (
          <a key={id} href={href} target="_blank" rel="noopener noreferrer">
            문제 #{id} 열기 ↗
          </a>
        ))}
      </nav>
    </aside>
  );
}
