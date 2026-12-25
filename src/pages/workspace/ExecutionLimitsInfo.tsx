import type { ExecutionEnvironment } from '../../lib/types';
import { bytes } from '../../lib/api';

function duration(seconds: number) {
  return seconds >= 60 && seconds % 60 === 0
    ? `${seconds / 60}분`
    : `${seconds}초`;
}

export default function ExecutionLimitsInfo({
  environment,
  stress = false,
}: {
  environment: ExecutionEnvironment | null;
  stress?: boolean;
}) {
  const limits = environment?.limits;
  if (!limits)
    return <p className="muted small">서버의 실행 한도를 확인하고 있습니다.</p>;
  return (
    <section
      className="execution-limits-info"
      aria-label="서버 실행 한도와 처리 현황"
    >
      <strong>
        {stress
          ? `스트레스 최대 ${limits.stress_iterations.toLocaleString()}회 · ${duration(limits.stress_seconds)}`
          : `세트당 테스트 최대 ${limits.tests_per_set.toLocaleString()}개`}{' '}
        · 작업 전체 최대 {duration(limits.job_timeout_seconds)}
      </strong>
      <p className="muted small">
        에디터 작업 최대 {limits.worker_concurrency}개 · 진행 중{' '}
        {environment?.capacity?.running_jobs ?? '확인 중'}개 · 대기{' '}
        {environment?.capacity?.queued_jobs ?? '확인 중'}개
      </p>
      {!!limits.preparation_slots && (
        <p className="muted small">
          자료 준비 공용 슬롯 {limits.preparation_slots}개 · 이 중 컴파일 최대{' '}
          {limits.preparation_build_slots}개
        </p>
      )}
      <details>
        <summary>생성기와 실행 환경의 상세 한도</summary>
        <dl className="execution-limit-grid">
          <div>
            <dt>생성기 1회 CPU 시간</dt>
            <dd>{duration(limits.generator_cpu_ms / 1000)}</dd>
          </div>
          <div>
            <dt>생성기 메모리</dt>
            <dd>{limits.generator_memory_mb}MiB</dd>
          </div>
          <div>
            <dt>생성기 출력</dt>
            <dd>{bytes(limits.generator_output_bytes)}</dd>
          </div>
          <div>
            <dt>생성기 인자</dt>
            <dd>최대 {limits.generator_arguments}개</dd>
          </div>
          {stress && limits.stress_patterns != null && (
            <>
              <div>
                <dt>생성기 패턴</dt>
                <dd>최대 {limits.stress_patterns}개</dd>
              </div>
              <div>
                <dt>자동 축소 입력 크기</dt>
                <dd>{bytes(limits.minimize_input_bytes || 0)}</dd>
              </div>
              <div>
                <dt>반례별 축소 한도</dt>
                <dd>
                  최대 {limits.minimize_attempts}회 · {limits.minimize_seconds}
                  초
                </dd>
              </div>
            </>
          )}
          {limits.test_parallelism != null &&
            limits.execution_concurrency != null && (
              <div>
                <dt>
                  {stress ? '스트레스 시드 병렬 처리' : '테스트 병렬 처리'}
                </dt>
                <dd>
                  작업당 최대{' '}
                  {Math.min(
                    limits.test_parallelism,
                    limits.execution_concurrency,
                  )}
                  개
                </dd>
              </div>
            )}
          <div>
            <dt>ZOJ 풀이 연결</dt>
            <dd>작업당 동시 {limits.judge_concurrency}개</dd>
          </div>
          {limits.queued_jobs_per_user != null ? (
            <div>
              <dt>계정당 대기열</dt>
              <dd>최대 {limits.queued_jobs_per_user.toLocaleString()}개</dd>
            </div>
          ) : limits.active_jobs_per_user != null ? (
            <div>
              <dt>계정당 진행 중 요청</dt>
              <dd>최대 {limits.active_jobs_per_user}개</dd>
            </div>
          ) : null}
          {environment?.zoj?.execution?.online_nodes != null && (
            <div>
              <dt>Editor 실행 가능 노드</dt>
              <dd>{environment.zoj.execution.online_nodes}대</dd>
            </div>
          )}
        </dl>
        <p className="muted small">
          15초마다 갱신합니다. 메모리와 저장 공간에 따라 실제 동시 처리 수가
          달라집니다. 경과 시간에는 컴파일과 채점 대기도 포함됩니다. 풀이별
          CPU·메모리 제한은 문제 설정을 사용합니다. 병렬 실행의 완료 순서와
          관계없이 결과는 테스트·시드 순서로 정리합니다. 종료 조건을 충족하면
          진행 중인 나머지 실행을 취소합니다.
        </p>
        {environment?.error && (
          <p className="muted small">채점 환경 조회: {environment.error}</p>
        )}
      </details>
    </section>
  );
}
