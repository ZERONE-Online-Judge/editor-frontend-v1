import {
  indexAlgorithms,
  knownAlgorithms,
  pinnedAlgorithms,
  useAlgorithmCatalog,
} from '../../lib/algorithms';
import { useEffect, useState } from 'react';
import { Badge, Icon, Modal, Notice } from '../../components/ui';
import { api, ApiError, post, time } from '../../lib/api';
import Select from '../../components/Select';
import type { Job, WorkspaceData } from '../../lib/types';

type RequestStatus = 'pending' | 'approved' | 'rejected' | 'changes_requested';
type PublicationTarget = {
  id: string;
  title: string;
  revision: number;
  algorithm_ids?: string[];
  source_kind: 'editor' | 'contest';
  editor_project_id?: string | null;
};
type PublicationIntent = {
  mode: 'new' | 'update';
  jobId: string;
  sourceRevision: number;
  target?: PublicationTarget;
};

type Publication = {
  id: string;
  title: string;
  status: RequestStatus;
  source_revision: number;
  created_at: string;
  review_note?: string | null;
  problem_id?: string | null;
  request_kind?: 'new' | 'update';
  target_problem_id?: string | null;
  base_revision?: number | null;
};

type PublicationHistory = {
  configured: boolean;
  review_only?: boolean;
  base_revision?: number;
  public_origin?: string;
  requests: Publication[];
  targets?: PublicationTarget[];
};

const statusLabels = {
  pending: '검토 대기',
  approved: '공개 승인',
  rejected: '반려',
  changes_requested: '수정 요청',
} as const;

const statusTones = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  changes_requested: 'warning',
} as const;

export default function ProblemsPublishing({
  problemId,
  source,
  job,
  tags,
  stale,
}: {
  problemId: string;
  source?: WorkspaceData['import_source'];
  job: Job;
  tags: string[];
  stale: boolean;
}) {
  const endpoint = `/problems/${problemId}/zoj-problems-publications`;
  const [history, setHistory] = useState<PublicationHistory>();
  const [historyError, setHistoryError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [intent, setIntent] = useState<PublicationIntent>();
  const [chosenMode, chooseMode] = useState<'new' | 'update'>();
  const [chosenTarget, chooseTarget] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | Error>();
  const catalog = useAlgorithmCatalog();
  const lookup = indexAlgorithms(catalog.items ?? []);
  const selected = knownAlgorithms(tags, lookup);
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

  const targets = history?.targets ?? [];
  const linked = targets.filter(
    (target) => target.editor_project_id === problemId,
  );
  const pinned = history?.base_revision != null;
  const linkedTarget = pinned
    ? targets[0]
    : linked.length === 1
      ? linked[0]
      : undefined;
  const staleSource =
    pinned && linkedTarget?.revision !== history?.base_revision;
  const mode = chosenMode ?? (linkedTarget ? 'update' : 'new');
  const targetId = chosenTarget ?? linkedTarget?.id ?? '';
  const target = targets.find((item) => item.id === targetId);
  const algorithms =
    selected.length || mode !== 'update' || !target || target !== linkedTarget
      ? selected
      : knownAlgorithms(pinnedAlgorithms(history, source), lookup);
  const currentTarget =
    intent?.target && targets.find((item) => item.id === intent.target!.id);
  const targetChanged =
    intent?.mode === 'update' &&
    (!currentTarget || currentTarget.revision !== intent.target?.revision);
  const intentReady =
    ready &&
    !staleSource &&
    algorithms.length > 0 &&
    !!intent &&
    intent.jobId === job.id &&
    intent.sourceRevision === job.revision &&
    !targetChanged;

  async function requestPublication() {
    if (!intentReady || !history?.configured || busy || !intent) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = await post<Publication>(endpoint, {
        job_id: intent.jobId,
        ...(intent.mode === 'update' && intent.target
          ? {
              target_problem_id: intent.target.id,
              expected_revision: intent.target.revision,
            }
          : {}),
      });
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
      setIntent(undefined);
    } catch (error) {
      setError(error as Error);
    } finally {
      setBusy(false);
    }
  }

  if (history?.review_only)
    return (
      <Notice>심사용 사본입니다. 심사 화면에서 검토 결과를 남겨 주세요.</Notice>
    );
  if (!history?.configured && !historyError) return null;
  const origin = history?.public_origin;

  return (
    <section className="card zoj-publish-card" aria-label="문제집 공개 요청">
      <div className="section-heading">
        <div>
          <h2>문제집 공개 요청</h2>
          <p>
            {pinned
              ? '가져온 공개 문제에 검증한 수정본을 제출합니다.'
              : '검증 패키지로 새 문제를 공개하거나 기존 공개 문제의 수정을 요청합니다.'}
          </p>
        </div>
        <button
          type="button"
          className="button primary"
          disabled={
            !ready ||
            staleSource ||
            !algorithms.length ||
            !history?.configured ||
            (mode === 'update' && !target)
          }
          onClick={() => {
            setError(undefined);
            setIntent({
              mode,
              jobId: job.id,
              sourceRevision: job.revision,
              ...(mode === 'update' && target ? { target: { ...target } } : {}),
            });
          }}
        >
          <Icon name="upload" />
          {mode === 'update' ? '수정 검토 요청' : '공개 검토 요청'}
        </button>
      </div>
      {pinned ? (
        <Notice>
          {staleSource
            ? '가져온 뒤 공개 문제가 변경되었습니다. 최신 공개본을 다시 열어 주세요.'
            : '문제 ' +
              linkedTarget?.id.padStart(5, '0') +
              ' · ' +
              linkedTarget?.title +
              ' · r' +
              history?.base_revision}
        </Notice>
      ) : (
        <div className="form-grid">
          <label className="checkbox">
            <input
              type="radio"
              name={`publication-mode-${problemId}`}
              checked={mode === 'new'}
              disabled={busy}
              onChange={() => chooseMode('new')}
            />
            새 문제 공개
          </label>
          <label className="checkbox">
            <input
              type="radio"
              name={`publication-mode-${problemId}`}
              checked={mode === 'update'}
              disabled={busy || !targets.length}
              onChange={() => chooseMode('update')}
            />
            기존 공개 문제 수정
          </label>
        </div>
      )}
      {!pinned && mode === 'update' && (
        <label>
          수정할 공개 문제
          <Select
            aria-label="수정할 공개 문제"
            value={targetId}
            disabled={busy}
            onChange={(event) => chooseTarget(event.target.value)}
          >
            <option value="">공개 문제를 선택하세요</option>
            {targets.map((row) => (
              <option key={row.id} value={row.id}>
                #{row.id} {row.title} · r{row.revision}
                {row.source_kind === 'contest' ? ' · 대회에서 가져온 문제' : ''}
              </option>
            ))}
          </Select>
        </label>
      )}
      {mode === 'update' && (
        <p className="muted">
          수정본이 승인될 때까지 현재 공개된 문제와 문제 번호는 유지됩니다.
        </p>
      )}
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
      {catalog.failed ? (
        <p role="alert">
          분류를 불러오지 못했습니다.{' '}
          <button type="button" className="button" onClick={catalog.retry}>
            다시 시도
          </button>
        </p>
      ) : (
        catalog.items &&
        (algorithms.length ? (
          <p className="muted">
            {selected.length ? '알고리즘 분류' : '기존 분류 유지'} ·{' '}
            {algorithms.join(' · ')}
          </p>
        ) : (
          <Notice tone="info">
            문제 개요에서 알고리즘 분류를 한 개 이상 선택한 후 해당 버전의 검증
            패키지로 요청하세요.
          </Notice>
        ))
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
                {row.request_kind === 'update'
                  ? `공개 문제 #${row.target_problem_id} 수정 · 기준 r${row.base_revision} · `
                  : '새 문제 공개 · '}
                에디터 리비전 r{row.source_revision} ·{' '}
                {time(Date.parse(row.created_at) / 1000)}
              </small>
              {row.review_note && <p>{row.review_note}</p>}
            </div>
            <div className="actions">
              <Badge tone={statusTones[row.status]}>
                {statusLabels[row.status]}
              </Badge>
              {origin && (row.target_problem_id || row.problem_id) && (
                <a
                  className="button small"
                  href={`${origin}/problems/${encodeURIComponent(row.target_problem_id || row.problem_id!)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {row.request_kind === 'update' && row.status !== 'approved'
                    ? '현재 공개 문제 보기'
                    : '공개 문제 보기'}
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
      {intent && (
        <Modal
          title={
            intent.mode === 'update'
              ? '공개 문제 수정 검토 요청'
              : '문제집 공개 검토 요청'
          }
          onClose={() => !busy && setIntent(undefined)}
          footer={
            <>
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => setIntent(undefined)}
              >
                닫기
              </button>
              <button
                type="button"
                className="button primary"
                disabled={busy || !intentReady}
                onClick={() => void requestPublication()}
              >
                {busy
                  ? '패키지 전송 중…'
                  : intent.mode === 'update'
                    ? '수정본 검토 요청'
                    : '검토 요청 보내기'}
              </button>
            </>
          }
        >
          <p>
            에디터 리비전 r{intent.sourceRevision}의 검증 패키지를 검토용으로
            보냅니다.
          </p>
          {intent.mode === 'update' && intent.target && (
            <>
              <p>
                <strong>
                  #{intent.target.id} {intent.target.title}
                </strong>{' '}
                · 공개 리비전 r{intent.target.revision}
              </p>
              <Notice tone="info">
                승인 전까지 현재 공개 문제는 그대로 유지됩니다. 승인 후에도 공개
                문제 번호와 기존 제출 이력은 유지됩니다.
              </Notice>
            </>
          )}
          {targetChanged && (
            <Notice tone="error">
              공개 문제의 리비전이 변경되었습니다. 닫은 뒤 최신 상태를 확인하고
              다시 요청해 주세요.
            </Notice>
          )}
          {!ready && (
            <Notice tone="info">
              현재 커밋을 검증한 패키지를 선택해야 합니다.
            </Notice>
          )}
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
