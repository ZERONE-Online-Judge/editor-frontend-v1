import { useEffect, useState } from 'react';
import { Badge, Icon, Modal, Notice } from '../../components/ui';
import { api, ApiError, post, time } from '../../lib/api';
import type { Job } from '../../lib/types';

type RequestStatus = 'pending' | 'approved' | 'rejected';

type Publication = {
  id: string;
  title: string;
  status: RequestStatus;
  source_revision: number;
  created_at: string;
  review_note?: string | null;
  problem_id?: string | null;
};

type PublicationHistory = {
  configured: boolean;
  public_origin?: string;
  requests: Publication[];
};

const statusLabels = {
  pending: '검토 대기',
  approved: '공개 승인',
  rejected: '반려',
} as const;

const statusTones = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
} as const;

export default function ProblemsPublishing({
  problemId,
  job,
  stale,
}: {
  problemId: string;
  job: Job;
  stale: boolean;
}) {
  const endpoint = `/problems/${problemId}/zoj-problems-publications`;
  const [history, setHistory] = useState<PublicationHistory>();
  const [historyError, setHistoryError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | Error>();
  const ready =
    job.status === 'completed' &&
    job.result.package?.format === 'zoj' &&
    job.result.package.verified &&
    !stale;

  useEffect(() => {
    const controller = new AbortController();
    api<PublicationHistory>(endpoint, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setHistory(result);
          setHistoryError('');
        }
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setHistoryError(error.message);
      });
    return () => controller.abort();
  }, [endpoint, refresh]);

  async function requestPublication() {
    if (!ready || !history?.configured || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await post<Publication>(endpoint, { job_id: job.id });
      setHistory(
        (current) =>
          current && {
            ...current,
            requests: [
              result,
              ...current.requests.filter((row) => row.id !== result.id),
            ],
          },
      );
      setRefresh((value) => value + 1);
      setOpen(false);
    } catch (error) {
      setError(error as Error);
    } finally {
      setBusy(false);
    }
  }

  if (!history?.configured && !historyError) return null;
  const origin = history?.public_origin;

  return (
    <section className="card zoj-publish-card" aria-label="문제집 공개 요청">
      <div className="section-heading">
        <div>
          <h2>문제집 공개 요청</h2>
          <p>검증 패키지를 보내면 검토 후 승인된 문제가 문제집에 올라갑니다.</p>
        </div>
        <button
          type="button"
          className="button primary"
          disabled={!ready || !history?.configured}
          onClick={() => {
            setError(undefined);
            setOpen(true);
          }}
        >
          <Icon name="upload" />
          공개 검토 요청
        </button>
      </div>
      {ready ? (
        <div className="zoj-publish-ready">
          <Badge tone="success">검증 완료</Badge>
          <span>
            리비전 r{job.revision} · {job.result.package?.filename}
          </span>
        </div>
      ) : (
        <p className="muted">
          현재 커밋의 검증을 완료한 ZOJ 형식 패키지를 선택하세요.
        </p>
      )}
      <div className="publication-history">
        <div className="section-heading">
          <h3>내 공개 요청</h3>
          <button
            type="button"
            className="button small"
            onClick={() => setRefresh((value) => value + 1)}
          >
            <Icon name="refresh" size={14} />
            상태 새로고침
          </button>
        </div>
        {historyError && <Notice tone="error">{historyError}</Notice>}
        {history?.requests.length === 0 && (
          <p className="muted">공개 요청 기록이 없습니다.</p>
        )}
        {history?.requests.map((row) => (
          <div className="publication-row" key={row.id}>
            <div>
              <strong>{row.title}</strong>
              <small>
                리비전 r{row.source_revision} ·{' '}
                {time(Date.parse(row.created_at) / 1000)}
              </small>
              {row.review_note && <p>{row.review_note}</p>}
            </div>
            <div className="actions">
              <Badge tone={statusTones[row.status]}>
                {statusLabels[row.status]}
              </Badge>
              {origin && row.problem_id && row.status === 'approved' && (
                <a
                  className="button small"
                  href={`${origin}/problems/${encodeURIComponent(row.problem_id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  공개 문제 보기
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
      {open && (
        <Modal
          title="문제집 공개 검토 요청"
          onClose={() => !busy && setOpen(false)}
          footer={
            <>
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                닫기
              </button>
              <button
                type="button"
                className="button primary"
                disabled={busy || !ready}
                onClick={() => void requestPublication()}
              >
                {busy ? '패키지 전송 중…' : '검토 요청 보내기'}
              </button>
            </>
          }
        >
          <p>리비전 r{job.revision}의 검증 패키지를 검토용으로 보냅니다.</p>
          {error && <Notice tone="error">{error.message}</Notice>}
          {origin &&
            error instanceof ApiError &&
            error.code === 'problems_handle_required' && (
              <a
                className="button"
                href={`${origin}/problems`}
                target="_blank"
                rel="noopener noreferrer"
              >
                ZOJ 아이디 등록하기 ↗
              </a>
            )}
        </Modal>
      )}
    </section>
  );
}
