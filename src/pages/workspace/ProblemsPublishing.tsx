import {
  SourcePicker,
  sourceError,
  emptyDraft,
  selection,
  type Section,
  type Draft,
  type Source,
} from '@zoj/source-picker';
import {
  indexAlgorithms,
  knownAlgorithms,
  useAlgorithmCatalog,
} from '../../lib/algorithms';
import { useCallback, useEffect, useState } from 'react';
import { ContributorSearch } from '@zoj/contributor-picker';
import { Badge, Icon, Modal, Notice } from '../../components/ui';
import Select from '../../components/Select';
import { api, ApiError, post, time } from '../../lib/api';
import PublishedProblemGuide from '../../components/PublishedProblemGuide';
import {
  useProblemPublication,
  type Publication,
  type PublicationTarget,
} from '../../lib/problemPublication';
import type { Job, WorkspaceData, ZojContest } from '../../lib/types';

type PublicationIntent = {
  mode: 'new' | 'update';
  jobId: string;
  sourceRevision: number;
  target?: PublicationTarget;
  origin: string;
  draft?: Draft;
  creditAuthor: boolean;
  authors: string[];
  reviewers: string[];
  queries: Record<'authors' | 'reviewers', string>;
};

function publicationSource(origin: string, draft: Draft, contest?: ZojContest) {
  if (!origin) return {};
  const { title, url, ...path } = selection(draft, contest?.title);
  return {
    ...(origin === 'external'
      ? {
          ...(title ? { contest_title: title } : {}),
          ...(url ? { source_url: url } : {}),
        }
      : { contest_id: origin }),
    ...(Object.keys(path).length ? { source_path: path } : {}),
  };
}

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
  const publication = useProblemPublication(problemId, source);
  const { history, endpoint, historyError, refresh, pinned, blocked, target } =
    publication;
  const [intent, setIntent] = useState<PublicationIntent>();
  const searchContributors = useCallback(
    async (prefix: string, signal: AbortSignal) => {
      const data = await api<{ handles: string[] }>(
        `/problems/${problemId}/zoj-problems-contributors?prefix=${encodeURIComponent(prefix)}`,
        { signal },
      );
      return data.handles;
    },
    [problemId],
  );
  const [contests, setContests] = useState<ZojContest[]>();
  const choosingSource = intent?.mode === 'new';
  useEffect(() => {
    if (!choosingSource) return;
    const controller = new AbortController();
    api<{ contests: ZojContest[] }>('/zoj/contests', {
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) setContests(result.contests ?? []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setContests([]);
      });
    return () => controller.abort();
  }, [choosingSource]);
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

  const mode = pinned ? 'update' : 'new';
  const importedContest =
    source?.kind === 'contest' ? source.reference.split('/')[0] : undefined;
  const searchSources = useCallback(
    async (query: string, signal: AbortSignal) => {
      const data = await api<{ sources: Source[] }>(
        `/problems/${problemId}/zoj-problems-sources?q=${encodeURIComponent(query)}`,
        { signal },
      );
      return data.sources;
    },
    [problemId],
  );
  const contest = contests?.find((c) => c.id === intent?.origin);
  const links =
    history?.contest_links?.filter((t) => t.contest_id === contest?.id) ?? [];
  const importedId =
    source?.kind === 'contest' ? source.reference.split('/')[1] : undefined;
  const linkedIds = [
    ...new Set([
      ...links.map((t) => t.id),
      ...(importedId ? [importedId] : []),
    ]),
  ].join(',');
  const [linked, setLinked] = useState<{ key: string; entries?: Section[] }>();
  const matchKey =
    contest && linkedIds ? [problemId, contest.id, linkedIds].join('/') : '';
  useEffect(() => {
    if (!contest || !matchKey) return;
    const controller = new AbortController();
    api<{ problems: { id: string; code: string; division_id: string }[] }>(
      `/zoj/contests/${contest.id}/problems`,
      { signal: controller.signal },
    )
      .then(({ problems }) => {
        const ids = new Set(linkedIds.split(','));
        const entries = problems
          .filter((p) => ids.has(p.id))
          .flatMap((p) => {
            const division = contest.divisions?.find(
              (d) => d.id === p.division_id,
            );
            return division
              ? [
                  {
                    division_id: division.id,
                    division: division.name,
                    code: p.code,
                  },
                ]
              : [];
          });
        if (!controller.signal.aborted) setLinked({ key: matchKey, entries });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLinked({ key: matchKey });
      });
    return () => controller.abort();
  }, [contest, linkedIds, matchKey]);
  const matching = !!matchKey && linked?.key !== matchKey;
  let autoEntries: Section[] | undefined;
  if (!intent?.draft && matchKey && linked?.key === matchKey) {
    if (linked.entries?.length) autoEntries = linked.entries;
    else if (!linked.entries) {
      const previous = links
        .filter((t, i) => links.findIndex((p) => p.id === t.id) === i)
        .flatMap((t) => {
          const division = contest?.divisions?.find(
            (d) => d.id === t.division_id,
          );
          return division
            ? [
                {
                  division_id: t.division_id,
                  division: division.name,
                  code: t.code,
                },
              ]
            : [];
        });
      if (previous.length) autoEntries = previous;
    }
  }
  const sourceDraft = intent?.draft ?? {
    ...emptyDraft(),
    entries: autoEntries ?? [{}],
  };
  const sourceReady =
    !intent ||
    intent.mode === 'update' ||
    !intent.origin ||
    (!matching &&
      (intent.origin === 'external' || !!contest) &&
      !sourceError(sourceDraft, contest?.title));
  const algorithms = selected.length
    ? selected
    : knownAlgorithms(target?.algorithm_ids ?? [], lookup);
  const targetChanged =
    intent?.mode === 'update' &&
    (!target ||
      target.revision !== intent.target?.revision ||
      target.id !== intent.target?.id);
  const unselected =
    choosingSource &&
    (intent.queries.authors.trim() || intent.queries.reviewers.trim());
  const intentReady =
    ready &&
    !unselected &&
    sourceReady &&
    !blocked &&
    !!history?.configured &&
    intent?.mode === mode &&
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
      await post<Publication>(endpoint, {
        job_id: intent.jobId,
        ...(intent.mode === 'new'
          ? {
              credit_author: !intent.origin || intent.creditAuthor,
              ...(intent.authors.length
                ? { author_handles: intent.authors }
                : {}),
              ...(intent.reviewers.length
                ? { reviewer_handles: intent.reviewers }
                : {}),
            }
          : {}),
        ...(intent.mode === 'update' && intent.target
          ? {
              target_problem_id: intent.target.id,
              expected_revision: intent.target.revision,
            }
          : publicationSource(intent.origin, sourceDraft, contest)),
      });
      refresh();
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
          {!blocked && (
            <p>
              {pinned
                ? '가져온 공개 문제에 검증한 수정본을 제출합니다.'
                : '검증 패키지로 새 문제의 공개를 요청합니다.'}
            </p>
          )}
        </div>
        {(pinned || !blocked) && (
          <button
            type="button"
            className="button primary"
            disabled={
              !ready ||
              blocked ||
              !algorithms.length ||
              !history?.configured ||
              (mode === 'update' && !target)
            }
            onClick={() => {
              setError(undefined);
              setContests(undefined);
              setLinked(undefined);
              setIntent({
                mode,
                origin: importedContest || history?.last_contest_id || '',
                creditAuthor: false,
                authors: [],
                reviewers: [],
                queries: { authors: '', reviewers: '' },

                jobId: job.id,
                sourceRevision: job.revision,
                ...(mode === 'update' && target
                  ? { target: { ...target } }
                  : {}),
              });
            }}
          >
            <Icon name="upload" />
            {mode === 'update' ? '수정 검토 요청' : '공개 검토 요청'}
          </button>
        )}
      </div>
      <PublishedProblemGuide publication={publication} />
      {!blocked && history?.configured && (
        <>
          {target && (
            <Notice>
              문제 {target.id.padStart(5, '0')} · {target.title} · r
              {target.revision}
            </Notice>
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
                문제 개요에서 알고리즘 분류를 한 개 이상 선택한 후 해당 버전의
                검증 패키지로 요청하세요.
              </Notice>
            ))
          )}
        </>
      )}
      <div className="publication-history">
        <div className="section-heading">
          <h3>내 공개 요청</h3>
          <button type="button" className="button small" onClick={refresh}>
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
          {intent.mode === 'new' && (
            <>
              <label>
                문제 출처
                <Select
                  aria-label="문제 출처"
                  disabled={busy || !!importedContest}
                  value={intent.origin}
                  onChange={(e) =>
                    setIntent({
                      ...intent,
                      origin: e.target.value,
                      draft: undefined,
                    })
                  }
                >
                  {!importedContest && <option value="">직접 제작</option>}
                  {intent.origin &&
                    intent.origin !== 'external' &&
                    !contests?.some((c) => c.id === intent.origin) && (
                      <option value={intent.origin} disabled>
                        {contests
                          ? '대회를 확인할 수 없습니다.'
                          : '대회 확인 중…'}
                      </option>
                    )}
                  {contests?.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.title}
                    </option>
                  ))}
                  {!importedContest && (
                    <option value="external">외부 대회</option>
                  )}
                </Select>
              </label>
              {matching && (
                <p role="status">대회 부문과 문제 번호를 확인하고 있습니다.</p>
              )}
              {matchKey && !matching && !linked?.entries?.length && (
                <Notice tone="info">
                  대회에서 일치하는 문제를 확인하지 못했습니다. 부문과 문제
                  번호를 확인해 주세요.
                </Notice>
              )}
              {(intent.origin === 'external' || (!!contest && !matching)) && (
                <SourcePicker
                  value={sourceDraft}
                  onChange={(draft) => setIntent({ ...intent, draft })}
                  disabled={busy}
                  hostedTitle={contest?.title}
                  search={searchSources}
                  renderDivision={
                    contest
                      ? (entry, set) => (
                          <label>
                            부문
                            <Select
                              aria-label="부문"
                              value={entry.division_id || ''}
                              disabled={busy}
                              onChange={(e) => {
                                const d = contest.divisions?.find(
                                  (x) => x.id === e.target.value,
                                );
                                set({ division_id: d?.id, division: d?.name });
                              }}
                            >
                              <option value="">공통</option>
                              {contest.divisions?.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name}
                                </option>
                              ))}
                            </Select>
                          </label>
                        )
                      : undefined
                  }
                />
              )}
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={!intent.origin || intent.creditAuthor}
                  disabled={busy || !intent.origin}
                  onChange={(event) =>
                    setIntent({ ...intent, creditAuthor: event.target.checked })
                  }
                />
                <span>
                  기여자 · 문제 제작{' '}
                  <strong>
                    {history?.author_handle
                      ? '@' + history.author_handle
                      : '내 계정'}
                  </strong>
                </span>
              </label>
              {(['authors', 'reviewers'] as const).map((role) => {
                const label = role === 'authors' ? '문제 제작자' : '검수자';
                const people = intent[role];
                const me = role === 'authors' && history?.author_handle;
                return (
                  <div key={role}>
                    <ContributorSearch
                      label={label}
                      value={intent.queries[role]}
                      lookup={searchContributors}
                      selected={
                        me && (!intent.origin || intent.creditAuthor)
                          ? [...people, me]
                          : people
                      }
                      disabled={busy || people.length >= 50}
                      onChange={(text) =>
                        setIntent({
                          ...intent,
                          queries: { ...intent.queries, [role]: text },
                        })
                      }
                      onPick={(handle) =>
                        setIntent({
                          ...intent,
                          ...(me && me.toLowerCase() === handle.toLowerCase()
                            ? { creditAuthor: true }
                            : { [role]: [...people, handle] }),
                          queries: { ...intent.queries, [role]: '' },
                        })
                      }
                    />
                    {people.length > 0 && (
                      <div className="zoj-selected-credits">
                        {people.map((handle) => (
                          <button
                            type="button"
                            key={handle}
                            disabled={busy}
                            aria-label={`${label} @${handle} 삭제`}
                            onClick={() =>
                              setIntent({
                                ...intent,
                                [role]: people.filter((h) => h !== handle),
                              })
                            }
                          >
                            @{handle} <span aria-hidden="true">×</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              {unselected && (
                <p className="muted">
                  검색 결과에서 선택하거나 입력한 핸들을 지워 주세요.
                </p>
              )}
            </>
          )}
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
                문제 번호와 기존 제출 이력, 출처와 기여자는 유지됩니다.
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
