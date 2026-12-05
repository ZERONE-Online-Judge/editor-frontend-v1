import type { LanguageResourceLimits, ProblemDocument } from '../lib/types';
import { effectiveLimits, limitLanguages } from '../lib/languageLimits';

export default function LanguageLimits({
  document: doc,
  disabled = false,
  onChange,
}: {
  document: ProblemDocument;
  disabled?: boolean;
  onChange?: (value: LanguageResourceLimits) => void;
}) {
  const values = doc.language_resource_limits ?? {};
  function update(
    language: keyof LanguageResourceLimits,
    patch: {
      time_limit_ms?: number;
      memory_limit_mb?: number;
      disable_auto_adjustment?: boolean;
    },
  ) {
    const row = { ...values[language], ...patch };
    const clean = Object.fromEntries(
      Object.entries(row).filter(
        ([key, value]) =>
          value !== undefined && (key !== 'disable_auto_adjustment' || value),
      ),
    );
    const next = { ...values };
    if (Object.keys(clean).length) next[language] = clean;
    else delete next[language];
    onChange?.(next);
  }
  return (
    <section
      className="language-resource-limits"
      aria-label="언어별 시간·메모리 제한"
    >
      <div className="section-heading">
        <div>
          <p>
            입력·정답 생성과 모든 검증에서 함께 사용하는 설정입니다. 설정은
            ZOJ로 문제를 가져갈 때도 유지됩니다.
          </p>
          <p>
            시간 자동 보정이 있는 언어의 시간을 수정하려면 ‘자동 보정 끄기’를
            체크하세요. 시간 칸을 비우면 문제 기본 시간을 사용합니다. 체크를
            해제하면 직접 지정한 시간을 지우고 자동 보정 시간을 사용합니다.
          </p>
        </div>
      </div>
      <fieldset disabled={disabled || !onChange}>
        {limitLanguages.map(({ key, label, corrected, timeCorrected }) => {
          const limits = values[key] ?? {};
          const effective = effectiveLimits(doc, key);
          return (
            <div className="language-limit-row" key={key}>
              <div className="language-limit-name">
                <strong>{label}</strong>
                {corrected && (
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      aria-label={`${label} 자동 보정 끄기`}
                      checked={Boolean(limits.disable_auto_adjustment)}
                      onChange={(e) =>
                        update(key, {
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
              <label>
                시간 제한 (ms)
                <input
                  aria-label={`${label} 시간 제한 (ms)`}
                  type="number"
                  min={100}
                  max={10000}
                  step={1}
                  disabled={timeCorrected && !limits.disable_auto_adjustment}
                  value={limits.time_limit_ms ?? ''}
                  placeholder={String(effective.time_limit_ms)}
                  onChange={(e) =>
                    update(key, {
                      time_limit_ms:
                        e.target.value === ''
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                />
                <small>
                  {limits.time_limit_ms !== undefined
                    ? '직접 지정'
                    : timeCorrected && !limits.disable_auto_adjustment
                      ? '자동 보정'
                      : '기본 제한'}{' '}
                  · {effective.time_limit_ms.toLocaleString()}ms
                </small>
              </label>
              <label>
                메모리 제한 (MiB)
                <input
                  aria-label={`${label} 메모리 제한 (MiB)`}
                  type="number"
                  min={16}
                  max={1024}
                  step={1}
                  value={limits.memory_limit_mb ?? ''}
                  placeholder={String(effective.memory_limit_mb)}
                  onChange={(e) =>
                    update(key, {
                      memory_limit_mb:
                        e.target.value === ''
                          ? undefined
                          : Number(e.target.value),
                    })
                  }
                />
                <small>
                  {limits.memory_limit_mb !== undefined
                    ? '직접 지정'
                    : timeCorrected && !limits.disable_auto_adjustment
                      ? '자동 보정'
                      : '기본 제한'}{' '}
                  · {effective.memory_limit_mb.toLocaleString()}MiB
                </small>
              </label>
            </div>
          );
        })}
      </fieldset>
      {!onChange && (
        <p className="muted small">
          언어별 제한은 기본 설정 편집 권한이 있는 사용자가 변경할 수 있습니다.
        </p>
      )}
    </section>
  );
}
