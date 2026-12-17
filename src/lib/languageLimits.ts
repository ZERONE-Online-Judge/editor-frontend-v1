import { ACTIVE_LANGUAGES, languageProfile } from '../shared/judgeCatalog.ts';
import type {
  LanguageResourceLimit,
  LanguageResourceLimits,
  ProblemDocument,
} from './types';

const groupNames: Record<string, string> = {
  c: 'C',
  cpp: 'C++',
  python: 'Python',
  java: 'Java',
  kotlin: 'Kotlin',
};

const byLanguage = new Map<string, (typeof ACTIVE_LANGUAGES)[number][]>();
for (const profile of ACTIVE_LANGUAGES) {
  const key = profile.monacoLanguage;
  const versions = byLanguage.get(key) ?? [];
  versions.push(profile);
  byLanguage.set(key, versions);
}

export const limitGroups = Array.from(byLanguage, ([id, versions]) => ({
  id,
  label: versions.length === 1 ? versions[0].label : (groupNames[id] ?? id),
  versions,
}));

export function configuredLanguageCount(values: LanguageResourceLimits = {}) {
  return limitGroups.filter(({ versions }) =>
    versions.some(({ id }) => values[id] && Object.keys(values[id]).length > 0),
  ).length;
}

// The editor and exported packages keep one override per runtime.
export function patchLimits(
  values: LanguageResourceLimits,
  versions: (typeof limitGroups)[number]['versions'],
  patch: LanguageResourceLimit,
) {
  const next = { ...values };
  for (const { id } of versions) {
    const row = { ...values[id], ...patch };
    if (row.time_limit_ms === undefined) delete row.time_limit_ms;
    if (row.memory_limit_mb === undefined) delete row.memory_limit_mb;
    if (!row.disable_auto_adjustment) delete row.disable_auto_adjustment;
    if (Object.keys(row).length) next[id] = row;
    else delete next[id];
  }
  return next;
}

export function effectiveLimits(
  doc: Pick<ProblemDocument, 'info' | 'language_resource_limits'>,
  language: keyof LanguageResourceLimits,
) {
  const row = doc.language_resource_limits?.[language] ?? {};
  const profile = languageProfile(language)!;
  const auto = !row.disable_auto_adjustment;
  return {
    time_limit_ms:
      row.time_limit_ms ??
      doc.info.time_limit_ms * (auto ? profile.timeMultiplier : 1) +
        (auto ? profile.timeBonusMs : 0),
    memory_limit_mb:
      row.memory_limit_mb ??
      doc.info.memory_limit_mb * (auto ? profile.memoryMultiplier : 1) +
        (auto ? profile.memoryBonusMb : 0),
  };
}
