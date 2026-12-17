import type {
  LanguageResourceLimit,
  LanguageResourceLimits,
  ProblemDocument,
} from '../lib/types';
import {
  effectiveLimits,
  limitGroups,
  patchLimits,
} from '../lib/languageLimits';
import { Icon } from './ui';

type Props = {
  document: ProblemDocument;
  disabled?: boolean;
  onChange?: (value: LanguageResourceLimits) => void;
};

const fields = [
  {
    key: 'time_limit_ms',
    label: '시간 제한',
    unit: 'ms',
    min: 100,
    max: 10000,
  },
  {
    key: 'memory_limit_mb',
    label: '메모리 제한',
    unit: 'MiB',
    min: 16,
    max: 1024,
  },
] as const;

function LimitRow({
  document: doc,
  onChange,
  label,
  versions,
}: Props & Pick<(typeof limitGroups)[number], 'label' | 'versions'>) {
  const values = doc.language_resource_limits ?? {};
  const rows = versions.map(({ id }) => values[id] ?? {});
  const effective = versions.map(({ id }) => effectiveLimits(doc, id));
  const manual = rows.every((row) => row.disable_auto_adjustment);
  const mixedMode = !manual && rows.some((row) => row.disable_auto_adjustment);
  const timeCorrected = versions.some(
    (v) => v.timeMultiplier !== 1 || v.timeBonusMs !== 0,
  );
  const memoryCorrected = versions.some(
    (v) => v.memoryMultiplier !== 1 || v.memoryBonusMb !== 0,
  );
  const update = (patch: LanguageResourceLimit) =>
    onChange?.(patchLimits(values, versions, patch));
  return (
    <div className="language-limit-row">
      <div className="language-limit-name">
        <strong>{label}</strong>
        {(timeCorrected || memoryCorrected) && (
          <label className="checkbox">
            <input
              type="checkbox"
              aria-label={`${label} 자동 보정 끄기`}
              ref={(element) => {
                if (element) element.indeterminate = mixedMode;
              }}
              checked={manual}
              onChange={(e) =>
                update({
                  disable_auto_adjustment: e.target.checked,
                  ...(!e.target.checked && timeCorrected
                    ? { time_limit_ms: undefined }
                    : {}),
                })
              }
            />
            자동 보정 끄기
          </label>
        )}
      </div>
      {fields.map(({ key, label: field, unit, min, max }) => {
        const time = key === 'time_limit_ms';
        const corrected = time ? timeCorrected : memoryCorrected;
        const value = rows[0][key];
        const mixed =
          rows.some((row) => row[key] !== value) ||
          (value === undefined && corrected && mixedMode);
        const amounts = effective.map((row) => row[key]);
        const low = Math.min(...amounts),
          high = Math.max(...amounts);
        const mode = mixed
          ? '버전별로 다름'
          : value !== undefined
            ? '직접 지정'
            : corrected && !manual
              ? '자동 보정'
              : '기본 제한';
        return (
          <label key={key}>
            {field} ({unit})
            <input
              aria-label={`${label} ${field} (${unit})`}
              type="number"
              min={min}
              max={max}
              step={1}
              disabled={time && timeCorrected && !manual}
              value={mixed ? '' : (value ?? '')}
              placeholder={
                mixed
                  ? '버전별로 다름'
                  : low === high
                    ? String(low)
                    : `${low}~${high}`
              }
              onChange={(e) =>
                update({
                  [key]:
                    e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
            />
            <small>
              {mode} · {low.toLocaleString()}
              {low !== high && `~${high.toLocaleString()}`}
              {unit}
            </small>
          </label>
        );
      })}
    </div>
  );
}

export default function LanguageLimits({
  document: doc,
  disabled = false,
  onChange,
}: Props) {
  return (
    <section
      className="language-resource-limits"
      aria-label="언어별 시간·메모리 제한"
    >
      <div className="section-heading">
        <div>
          <p>
            언어별로 입력한 값은 모든 버전에 적용됩니다. 특정 버전만 바꾸려면
            ‘버전별 설정’을 펼치세요.
          </p>
          <p>
            시간을 직접 입력하려면 ‘자동 보정 끄기’를 선택하세요. 시간 칸을
            비우면 문제 기본 시간을 사용하고, 체크를 해제하면 직접 지정한 시간을
            지우고 자동 보정합니다.
          </p>
        </div>
      </div>
      <fieldset disabled={disabled || !onChange}>
        {limitGroups.map(({ id, label, versions }) => (
          <div className="language-limit-group" key={id}>
            <LimitRow
              document={doc}
              onChange={onChange}
              label={label}
              versions={versions}
            />
            {versions.length > 1 && (
              <details className="language-limit-versions">
                <summary aria-label={`${label} 버전별 설정`}>
                  <Icon name="down" size={14} /> 버전별 설정
                  <span>{versions.map((v) => v.label).join(' · ')}</span>
                </summary>
                <div>
                  {versions.map((version) => (
                    <LimitRow
                      key={version.id}
                      document={doc}
                      onChange={onChange}
                      label={version.label}
                      versions={[version]}
                    />
                  ))}
                </div>
              </details>
            )}
          </div>
        ))}
      </fieldset>
      {!onChange && (
        <p className="muted small">
          언어별 제한은 기본 설정 편집 권한이 있는 사용자가 변경할 수 있습니다.
        </p>
      )}
    </section>
  );
}
