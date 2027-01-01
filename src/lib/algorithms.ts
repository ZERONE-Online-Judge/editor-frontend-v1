import { useEffect, useState } from 'react';
import { api } from './api';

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

export function knownAlgorithms(
  tags: string[],
  lookup: Map<string, Algorithm>,
) {
  return selectedTags(tags, lookup).filter((tag) =>
    lookup.has(normalizedTag(tag)),
  );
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
