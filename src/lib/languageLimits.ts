import { ACTIVE_LANGUAGES, languageProfile } from '../shared/judgeCatalog.ts';
import type { LanguageResourceLimits, ProblemDocument } from './types';
export const limitLanguages = ACTIVE_LANGUAGES.map((profile) => ({
  key: profile.id,
  label: profile.label,
  timeCorrected: profile.timeMultiplier !== 1 || profile.timeBonusMs !== 0,
  corrected:
    profile.timeMultiplier !== 1 ||
    profile.timeBonusMs !== 0 ||
    profile.memoryMultiplier !== 1 ||
    profile.memoryBonusMb !== 0,
}));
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
