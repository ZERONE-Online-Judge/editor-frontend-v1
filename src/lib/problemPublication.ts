import { useEffect, useState } from 'react';
import type { WorkspaceData } from './types';
import { api } from './api';

type RequestStatus = 'pending' | 'approved' | 'rejected' | 'changes_requested';
export type PublicationTarget = {
  id: string;
  title: string;
  revision: number;
  algorithm_ids?: string[];
  source_kind: 'editor' | 'contest';
  editor_project_id?: string | null;
};
export type Publication = {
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
  author_handle?: string;
  last_contest_id?: string;
  contest_links?: {
    contest_id: string;
    id: string;
    code: string;
    division_id: string;
  }[];
  review_only?: boolean;
  base_revision?: number;
  public_origin?: string;
  requests: Publication[];
  targets?: PublicationTarget[];
};

export function useProblemPublication(
  problemId?: string,
  source?: WorkspaceData['import_source'],
) {
  const endpoint = '/problems/' + problemId + '/zoj-problems-publications';
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{
    project: string;
    history?: PublicationHistory;
    error?: string;
  }>();
  const current = result?.project === problemId ? result : undefined;
  const history = current?.history;

  useEffect(() => {
    if (!problemId) return;
    const controller = new AbortController();
    api<PublicationHistory>(endpoint, { signal: controller.signal })
      .then((history) => {
        if (!controller.signal.aborted)
          setResult({ project: problemId, history });
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted)
          setResult({ project: problemId, error: error.message });
      });
    return () => controller.abort();
  }, [problemId, endpoint, refresh]);

  const targets = history?.targets ?? [];
  const imported = source?.kind === 'published' || source?.kind === 'managed';
  const pinned = imported || history?.base_revision != null;
  const target =
    imported &&
    targets.length === 1 &&
    targets[0].id === source.reference &&
    targets[0].revision === source.revision &&
    source.revision === history?.base_revision
      ? targets[0]
      : undefined;
  const linkedIds = new Set<string>();
  if (!pinned && problemId) {
    for (const row of targets)
      if (row.editor_project_id === problemId) linkedIds.add(row.id);
    for (const row of history?.requests ?? []) {
      const id = row.target_problem_id || row.problem_id;
      if (row.status === 'approved' && id) linkedIds.add(id);
    }
  }
  const staleSource = pinned && !target;
  const blocked = staleSource || linkedIds.size > 0;
  const ids = imported ? [source.reference] : [...linkedIds];
  const links =
    blocked && history?.configured
      ? ids.map((id) => ({
          id,
          href:
            (source?.kind === 'managed'
              ? 'https://admin.zoj.kr/problems/manage/'
              : (history.public_origin || 'https://problems.zoj.kr') +
                '/problems/') + encodeURIComponent(id),
        }))
      : [];
  return {
    history,
    endpoint,
    historyError: current?.error,
    pinned,
    target,
    blocked,
    links,
    refresh: () => setRefresh((v) => v + 1),
  };
}
