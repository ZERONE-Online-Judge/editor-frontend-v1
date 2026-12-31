import { useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  indexAlgorithms,
  knownAlgorithms,
  matchingAlgorithms,
  normalizedTag,
  selectedTags,
  useAlgorithmCatalog,
  useImportedAlgorithms,
} from '../lib/algorithms';
import type { WorkspaceData } from '../lib/types';
import Select from './Select';
import './AlgorithmPicker.css';

const limit = 30;

function subscribeLanguage(refresh: () => void) {
  window.addEventListener('zoj:languagechange', refresh);
  return () => window.removeEventListener('zoj:languagechange', refresh);
}
function language() {
  return document.documentElement.lang || 'ko';
}

export default function AlgorithmPicker({
  problemId,
  source,
  tags,
  disabled,
  onChange,
}: {
  problemId?: string;
  source?: WorkspaceData['import_source'];
  tags: string[];
  disabled: boolean;
  onChange: (next: string[]) => void;
}) {
  const { items, failed, retry } = useAlgorithmCatalog();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const lookup = useMemo(() => indexAlgorithms(items ?? []), [items]);
  // Localized labels are search aliases only. Selection, deduplication and
  // the working copy always use the canonical catalogue, including legacy tags.
  const locale = useSyncExternalStore(subscribeLanguage, language, () => 'ko');
  const searchable = useMemo(() => {
    if (locale === 'ko' || !items) return items ?? [];
    return items.map((item) => {
      const display = window.zojTranslate?.(item.label);
      return display && display !== item.label
        ? { ...item, aliases: [...item.aliases, display] }
        : item;
    });
  }, [items, locale]);
  const draft = selectedTags(tags, lookup);
  const imported = useImportedAlgorithms(
    items && !knownAlgorithms(draft, lookup).length ? problemId : undefined,
    source,
  );
  const inherited = knownAlgorithms(imported.ids, lookup);
  const selected =
    draft.length + inherited.length <= limit ? [...draft, ...inherited] : draft;
  const locked = inherited.length === 1 ? inherited[0] : undefined;
  const groups = Array.from(new Set(items?.map((a) => a.group)));
  const term = normalizedTag(query);
  const alreadySelected =
    selected.includes(lookup.get(term)?.label ?? '') ||
    Boolean(
      term &&
      selected.some(
        (name) => normalizedTag(window.zojTranslate?.(name) ?? name) === term,
      ),
    );
  const choices =
    !open || alreadySelected
      ? []
      : matchingAlgorithms(searchable, query, group).filter(
          (a) => !selected.includes(a.label),
        );
  const unknown = selected.filter(
    (name) => items && !lookup.has(normalizedTag(name)),
  );
  const expanded = open && !disabled && selected.length < limit;
  function reset() {
    setQuery('');
    setActive(0);
    if (list.current) list.current.scrollTop = 0;
  }
  function add(name: string) {
    if (disabled || selected.length >= limit || selected.includes(name)) return;
    onChange([...selected, name]);
    reset();
    search.current?.focus({ preventScroll: true });
  }
  function close() {
    reset();
    setOpen(false);
  }
  function move(next: number) {
    if (!choices.length) return;
    const index = (next + choices.length) % choices.length;
    setActive(index);
    list.current?.children[index]?.scrollIntoView?.({ block: 'nearest' });
  }
  return (
    <section
      className="span-2 algorithm-picker"
      aria-label="알고리즘 분류"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <div className="algorithm-head">
        <strong>알고리즘 분류</strong>
        <span>
          {selected.length} / {limit}
        </span>
      </div>
      {selected.length > 0 && (
        <div className="algorithm-tags">
          {selected.map((name) => (
            <button
              key={name}
              className={unknown.includes(name) ? 'legacy' : ''}
              type="button"
              disabled={disabled || locked === name}
              aria-label={disabled || locked === name ? name : name + ' 제거'}
              onClick={() => {
                onChange(selected.filter((t) => t !== name));
                setActive(0);
              }}
            >
              {unknown.includes(name) ? (
                <span translate="no">{name}</span>
              ) : (
                name
              )}
              {!disabled && locked !== name && (
                <span aria-hidden="true">×</span>
              )}
            </button>
          ))}
        </div>
      )}
      {unknown.length > 0 && (
        <small>
          회색 태그는 기존 프로젝트에만 남고 문제집에는 공개되지 않습니다.
        </small>
      )}
      {imported.failed && (
        <small role="alert">공개 문제의 기존 분류를 불러오지 못했습니다.</small>
      )}
      {inherited.length > 0 && (
        <small>
          기존 분류 유지 · {inherited.join(' · ')}
          {locked &&
            !disabled &&
            ' · 다른 분류를 추가한 뒤 기존 분류를 지울 수 있습니다.'}
        </small>
      )}
      {failed ? (
        <p role="alert">
          분류를 불러오지 못했습니다.{' '}
          <button className="button" type="button" onClick={retry}>
            다시 시도
          </button>
        </p>
      ) : !items ? (
        <small>분류를 불러오고 있습니다.</small>
      ) : (
        !disabled && (
          <>
            <div className="algorithm-search">
              <Select
                aria-label="알고리즘 분야"
                value={group}
                onChange={(e) => {
                  setGroup(e.target.value);
                  reset();
                  setOpen(true);
                  search.current?.focus({ preventScroll: true });
                }}
              >
                <option value="">모든 분야</option>
                {groups.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
              <input
                ref={search}
                type="search"
                role="combobox"
                aria-label="알고리즘 검색"
                placeholder="분류 검색 · 예: DP, 너비 우선 탐색"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-autocomplete="list"
                aria-expanded={expanded}
                aria-controls={expanded ? panelId : undefined}
                aria-activedescendant={
                  expanded && choices[active]
                    ? panelId + '-' + active
                    : undefined
                }
                value={query}
                disabled={selected.length >= limit}
                onFocus={() => setOpen(true)}
                onClick={() => setOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                  setOpen(true);
                  if (list.current) list.current.scrollTop = 0;
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === 'Escape' && expanded) {
                    e.preventDefault();
                    e.stopPropagation();
                    close();
                  }
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (!expanded) setOpen(true);
                    else move(active + (e.key === 'ArrowDown' ? 1 : -1));
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!expanded) {
                      setOpen(true);
                      return;
                    }
                    if (choices[active]) add(choices[active].label);
                  }
                }}
              />
            </div>
            {expanded && (
              <div className="algorithm-browser">
                <div className="algorithm-status" aria-live="polite">
                  {choices.length
                    ? choices.length + '개 분류'
                    : alreadySelected
                      ? '이미 선택한 분류입니다.'
                      : '일치하는 분류가 없습니다.'}
                </div>
                <div
                  className="algorithm-list"
                  role="listbox"
                  aria-label="선택 가능한 알고리즘"
                  id={panelId}
                  ref={list}
                >
                  {choices.map(({ id, label, aliases }, index) => {
                    const hint =
                      term &&
                      !normalizedTag(
                        window.zojTranslate?.(label) ?? label,
                      ).includes(term)
                        ? [id, ...aliases].find(
                            (x) =>
                              normalizedTag(x).includes(term) &&
                              (locale === 'ko' || !/[가-힣]/.test(x)),
                          )
                        : undefined;
                    return (
                      <div
                        key={id}
                        id={panelId + '-' + index}
                        role="option"
                        aria-selected={index === active}
                        onPointerMove={(e) => {
                          if (e.pointerType === 'mouse' && active !== index)
                            setActive(index);
                        }}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => add(label)}
                      >
                        <span>{label}</span>
                        {hint && (
                          <small>
                            {hint === id ? id.replaceAll('_', ' ') : hint}
                          </small>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {!inherited.length && (
              <small>
                {selected.length >= limit
                  ? '분류는 30개까지 선택할 수 있습니다.'
                  : '여러 개를 선택할 수 있습니다. 문제집에 공개하려면 한 개 이상 선택하세요.'}
              </small>
            )}
          </>
        )
      )}
    </section>
  );
}
