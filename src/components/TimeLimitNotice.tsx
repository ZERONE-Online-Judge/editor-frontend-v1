import type { TimeLimitWarning } from '../lib/types';
import { Notice } from './ui';

export default function TimeLimitNotice({
  warnings,
}: {
  warnings: TimeLimitWarning[];
}) {
  if (!warnings.length) return null;
  const closest = warnings.reduce((a, b) =>
    a.remaining_ms < b.remaining_ms ? a : b,
  );
  return (
    <Notice tone="warning">
      <div className="time-limit-warning">
        <strong>시간 제한에 근접한 AC 판정입니다.</strong>
        <p>
          {warnings.length > 1
            ? `${warnings.length}개 테스트 중 가장 작은 여유`
            : '시간 여유'}{' '}
          {Math.max(0, closest.remaining_ms).toLocaleString()}ms · 적용 제한{' '}
          {closest.time_limit_ms.toLocaleString()}ms · CPU{' '}
          {closest.cpu_ms.toLocaleString()}ms
        </p>
        <p>
          AC 판정과 검증 통과는 유지됩니다. 실행 환경과 코드의 특성에 따라 시간
          초과(TLE)가 발생할 수 있습니다.
        </p>
      </div>
    </Notice>
  );
}
