import type { VerificationWarning } from '../lib/types';
import { Notice } from './ui';

const titles: Record<VerificationWarning['code'], string> = {
  near_time_limit: '시간 제한에 근접한 AC 판정',
  boundary_tle: '경계에 걸친 시간 초과 판정',
  low_verdict_coverage: '기대 판정을 확인한 테스트가 적습니다',
};

function evidence(warning: VerificationWarning) {
  const number = (key: string) => {
    const value = warning[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? value
      : undefined;
  };
  if (warning.code === 'low_verdict_coverage') {
    const detected = number('detected_case_count');
    const total = number('selected_case_count');
    const percent = number('coverage_percent');
    if (detected != null && total != null && percent != null)
      return `검출 ${detected.toLocaleString()} / ${total.toLocaleString()}개 · ${Number(percent.toFixed(1))}% · 권장 ${number('threshold_percent') ?? 10}% 이상`;
  }
  if (warning.code === 'near_time_limit') {
    const count = number('case_count');
    const remaining = number('minimum_remaining_ms');
    if (count != null && remaining != null)
      return `${count.toLocaleString()}개 테스트 · 가장 작은 시간 여유 ${Math.max(0, remaining).toLocaleString()}ms`;
  }
  if (warning.code === 'boundary_tle') {
    const count = number('tle_case_count');
    const min = number('actual_tle_overshoot_min_ms');
    const max = number('actual_tle_overshoot_max_ms');
    if (count != null && min != null && max != null)
      return `TLE ${count.toLocaleString()}개 · 제한 초과량 ${min.toLocaleString()}~${max.toLocaleString()}ms`;
  }
  return undefined;
}

export default function VerificationWarnings({
  warnings = [],
}: {
  warnings?: VerificationWarning[];
}) {
  return warnings.map((warning, index) => (
    <Notice key={`${warning.code}/${index}`} tone="warning">
      <div className="time-limit-warning">
        <strong>{titles[warning.code] || '검증 주의 사항'}</strong>
        <p>{warning.message}</p>
        {evidence(warning) && <p>{evidence(warning)}</p>}
        <p>주의 사항은 검증 통과 여부를 바꾸지 않습니다.</p>
      </div>
    </Notice>
  ));
}
