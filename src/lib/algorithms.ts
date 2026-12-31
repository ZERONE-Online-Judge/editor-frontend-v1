import { useEffect, useState } from 'react';
import { api } from './api';
import type { WorkspaceData } from './types';

export type Algorithm = {
  id: string;
  label: string;
  group: string;
  aliases: string[];
};
export function normalizedTag(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s._–—-]+/gu, '');
}

export function indexAlgorithms(items: Algorithm[]) {
  const lookup = new Map<string, Algorithm>();
  for (const item of items) {
    for (const key of [item.label, item.id, ...item.aliases])
      lookup.set(normalizedTag(key), item);
  }
  return lookup;
}

export function matchingAlgorithms(
  items: Algorithm[],
  query: string,
  group: string,
) {
  const term = normalizedTag(query);
  const exact: Algorithm[] = [],
    others: Algorithm[] = [];
  for (const item of items) {
    if (group && group !== item.group) continue;
    if (!term) {
      others.push(item);
      continue;
    }
    const names = [item.label, item.id, ...item.aliases].map(normalizedTag);
    if (names.includes(term)) exact.push(item);
    else if (names.some((n) => n.includes(term))) others.push(item);
  }
  return [...exact, ...others];
}

export function selectedTags(tags: string[], lookup: Map<string, Algorithm>) {
  // Never discard legacy project notes or export them as algorithm names.
  return [
    ...new Set(tags.map((t) => lookup.get(normalizedTag(t))?.label ?? t)),
  ];
}

type Source = WorkspaceData['import_source'];
type PinnedHistory = {
  base_revision?: number;
  targets?: { id: string; revision: number; algorithm_ids?: string[] }[];
};

// Existing drafts may predate the transfer of catalog tags into Editor ZIPs.
// Never borrow tags from a different problem, a newer publication or the
// general directory of possible update targets.
export function pinnedAlgorithms(history?: PinnedHistory, source?: Source) {
  if (history?.base_revision == null || history.targets?.length !== 1)
    return [];
  const [target] = history.targets;
  if (target.revision !== history.base_revision) return [];
  if (
    source &&
    ((source.kind !== 'published' && source.kind !== 'managed') ||
      target.id !== source.reference ||
      target.revision !== source.revision)
  )
    return [];
  return target.algorithm_ids ?? [];
}

export function knownAlgorithms(
  tags: string[],
  lookup: Map<string, Algorithm>,
) {
  return selectedTags(tags, lookup).filter((tag) =>
    lookup.has(normalizedTag(tag)),
  );
}

export function useImportedAlgorithms(problemId?: string, source?: Source) {
  const [result, setResult] = useState<{
    project: string;
    history?: PinnedHistory;
  }>();
  const project =
    source?.kind === 'published' || source?.kind === 'managed'
      ? problemId
      : undefined;
  useEffect(() => {
    if (!project) return;
    const controller = new AbortController();
    api<PinnedHistory>(`/problems/${project}/zoj-problems-publications`, {
      signal: controller.signal,
    })
      .then((history) => {
        if (!controller.signal.aborted) setResult({ project, history });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ project });
      });
    return () => controller.abort();
  }, [project]);
  if (!project || result?.project !== project)
    return { ids: [], failed: false };
  return {
    ids: pinnedAlgorithms(result.history, source),
    failed: !result.history,
  };
}

let cached: Algorithm[] | undefined;
export function useAlgorithmCatalog() {
  const [items, setItems] = useState(cached);
  const [failed, setFailed] = useState(false);
  const [attempt, next] = useState(0);
  useEffect(() => {
    if (items) return;
    const controller = new AbortController();
    api<Algorithm[]>('/public/problem-algorithms', {
      signal: controller.signal,
    })
      .then((list) => {
        if (controller.signal.aborted) return;
        if (
          !Array.isArray(list) ||
          !list.length ||
          list.some(
            (item) =>
              !item.label || !item.group || !Array.isArray(item.aliases),
          )
        )
          throw new Error();
        cached = list;
        setItems(list);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [items, attempt]);
  return {
    items,
    failed,
    retry: () => {
      setFailed(false);
      next((n) => n + 1);
    },
  };
}
