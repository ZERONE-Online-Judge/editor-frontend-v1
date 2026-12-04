import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EditorSupportPage, {
  EditorSupportArtwork,
} from '../components/EditorSupportPage';
import { Icon } from '../components/ui';
import {
  editorJudgeRuntimes,
  editorJudgeTroubleshooting,
  editorJudgeVerdicts,
  editorJudgeWorkflows,
} from '../data/editorJudgeGuide';
import { api } from '../lib/api';
import './EditorJudgeGuide.css';

type JudgeStatus = {
  active_node_count: number;
  updated_at: string;
};

type StatusView = {
  current: JudgeStatus | null;
  unavailable: boolean;
};

const refreshIntervalMs = 30_000;
const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'medium',
  timeStyle: 'medium',
});
const titles = [
  ['editor-judge-status', '서버 상태'],
  ['editor-judge-limits', '언어와 실행 제한'],
  ['editor-judge-workflows', '작업별 사용법'],
  ['editor-judge-results', '판정과 실패 원인'],
];

function isJudgeStatus(data: JudgeStatus | undefined): data is JudgeStatus {
  return (
    data != null &&
    Number.isSafeInteger(data.active_node_count) &&
    data.active_node_count >= 0 &&
    typeof data.updated_at === 'string' &&
    Number.isFinite(Date.parse(data.updated_at))
  );
}

function useEditorJudgeStatus() {
  const [status, setStatus] = useState<StatusView>({
    current: null,
    unavailable: false,
  });
  const [manualRefresh, setManualRefresh] = useState(0);
  const [refreshPending, setRefreshPending] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    let request: AbortController | undefined;

    function isVisible() {
      return !document.hidden;
    }

    async function refresh() {
      if (!active || request || !isVisible()) return;
      window.clearTimeout(timer);
      request = new AbortController();
      try {
        const { data } = await api<{ data?: JudgeStatus }>(
          '/public/judge-status',
          { cache: 'no-store', signal: request.signal },
        );
        if (!isJudgeStatus(data)) throw new Error('Invalid judge status');
        if (active) setStatus({ current: data, unavailable: false });
      } catch {
        if (active)
          setStatus((previous) => ({ ...previous, unavailable: true }));
      } finally {
        request = undefined;
        if (active) {
          setRefreshPending(false);
          if (isVisible()) {
            timer = window.setTimeout(refresh, refreshIntervalMs);
          }
        }
      }
    }

    function handleVisibility() {
      if (!isVisible()) window.clearTimeout(timer);
      else void refresh();
    }

    void refresh();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleVisibility);
    return () => {
      active = false;
      window.clearTimeout(timer);
      request?.abort();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleVisibility);
    };
  }, [manualRefresh]);

  function refresh() {
    setRefreshPending(true);
    setManualRefresh((current) => current + 1);
  }

  return { ...status, refresh, refreshPending };
}

function EditorJudgeStatusCard() {
  const { current, unavailable, refresh, refreshPending } =
    useEditorJudgeStatus();
  const loading = !current && !unavailable;
  const count = unavailable ? undefined : current?.active_node_count;
  const connected = count != null && count > 0;
  const tone = connected
    ? 'connected'
    : count === 0
      ? 'disconnected'
      : 'unknown';
  const statusLabel = unavailable
    ? '서버 상태 확인 불가'
    : loading
      ? '연결 확인 중'
      : connected
        ? '서버 연결됨'
        : '연결된 서버 없음';

  return (
    <section
      id="editor-judge-status"
      className="editor-judge-status"
      aria-labelledby="editor-judge-status-title"
    >
      <div className="editor-judge-status-copy">
        <h2 id="editor-judge-status-title">에디터 채점 서버</h2>
        <p>
          에디터의 검증과 실행은 ZOJ 공용 채점기를 사용합니다. 서버 수는 에디터
          작업을 받을 수 있도록 설정된 연결 에이전트를 기준으로 집계합니다.
        </p>
        <p>
          AMD EPYC 7452 × 2의 채점 CPU를 2.0 GHz로 고정하고 부스트를 끕니다.
          에이전트 VM 12대는 각각 4 vCPU·8 GiB이며, VM당 제출 1개와 테스트 최대
          2개를 실행합니다. 작업은 대기열을 거쳐 배정됩니다.
        </p>
        <div className="editor-judge-status-actions">
          <button
            className="button small"
            type="button"
            disabled={loading || refreshPending}
            onClick={refresh}
          >
            <Icon name="refresh" size={15} />
            {refreshPending ? '확인 중' : '다시 확인'}
          </button>
          <span>이 화면을 보고 있는 동안 30초마다 확인합니다.</span>
        </div>
      </div>
      <div className="editor-judge-metric">
        <div role="status" aria-live="polite" aria-atomic="true">
          <span className="editor-judge-indicator" data-tone={tone}>
            <i aria-hidden="true" /> {statusLabel}
          </span>
          <p className="editor-judge-count">
            <strong>
              {count == null ? '—' : count.toLocaleString('ko-KR')}
            </strong>
            {count != null && <span>대</span>}
          </p>
          <span className="editor-judge-count-label">
            연결된 에디터 채점 에이전트
          </span>
        </div>
        {current && (
          <small className="editor-judge-measured">
            마지막 확인{' '}
            <time dateTime={current.updated_at}>
              {dateFormat.format(new Date(current.updated_at))} KST
            </time>
          </small>
        )}
      </div>
    </section>
  );
}

export default function EditorJudgeGuide() {
  return (
    <EditorSupportPage
      className="editor-judge-guide"
      title="채점 안내"
      description="에디터의 지원 언어, 실행 제한과 검증 결과를 확인하는 방법입니다."
      contentId="editor-judge-content"
      action="채점 정보 살펴보기"
      illustration={
        <EditorSupportArtwork
          icon="tests"
          title="실행부터 결과 확인까지"
          topics={['실행 환경', '시간과 메모리', '판정과 결과']}
        />
      }
    >
      <EditorJudgeStatusCard />
      <nav className="editor-judge-contents" aria-label="채점 안내 목차">
        {titles.map(([id, label]) => (
          <a key={id} href={`#${id}`}>
            {label}
          </a>
        ))}
      </nav>

      <section
        id="editor-judge-limits"
        className="editor-judge-section"
        aria-labelledby="editor-judge-limits-title"
      >
        <div className="editor-judge-section-heading">
          <h2 id="editor-judge-limits-title">지원 언어와 실행 제한</h2>
          <p>
            실제 문제 검증에 사용하는 6개 언어와 기본 자동 보정입니다. 제작
            도구에서는 C17·C++20·Java 17도 사용할 수 있습니다.
          </p>
        </div>
        <div className="editor-judge-runtime">
          <table aria-label="에디터 지원 언어와 제한 보정">
            <thead>
              <tr>
                <th scope="col">언어</th>
                <th scope="col">실행 환경</th>
                <th scope="col">시간 제한</th>
                <th scope="col">메모리 제한</th>
              </tr>
            </thead>
            <tbody>
              {editorJudgeRuntimes.map((runtime) => (
                <tr key={runtime.key}>
                  <th scope="row">{runtime.label}</th>
                  <td>
                    {runtime.toolchain}
                    {'sourceHint' in runtime && runtime.sourceHint && (
                      <small>{runtime.sourceHint}</small>
                    )}
                  </td>
                  <td data-limit="시간 제한">{runtime.timeRule}</td>
                  <td data-limit="메모리 제한">{runtime.memoryRule}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="editor-judge-runtime-note">
            <strong>문제의 실행 제한을 바꾸려면</strong>
            <p>
              문제 기본값은 250~15,000 ms와 4~1,024 MiB입니다. 실제 검증은 최소
              100 ms·16 MiB를 적용합니다. 언어별로 기본값이나 직접 입력한 제한을
              적용하려면 자동 보정을 해제하세요.
            </p>
            <p>
              문제의 기본 제한이 1,000 ms와 256 MiB이면 Python 3.11은 자동
              보정으로 5,000 ms와 544 MiB를 사용합니다.
            </p>
          </div>
        </div>
      </section>

      <section
        id="editor-judge-workflows"
        className="editor-judge-section"
        aria-labelledby="editor-judge-workflows-title"
      >
        <div className="editor-judge-section-heading">
          <h2 id="editor-judge-workflows-title">작업별 채점기 사용법</h2>
        </div>
        <div className="editor-judge-workflows">
          {editorJudgeWorkflows.map((workflow) => (
            <article key={workflow.id}>
              <h3>{workflow.title}</h3>
              <p>{workflow.description}</p>
              {'steps' in workflow && workflow.steps && (
                <ul>
                  {workflow.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              )}
              {'guideAnchor' in workflow && workflow.guideAnchor && (
                <Link className="editor-judge-link" to={workflow.guideAnchor}>
                  사용법 보기 <Icon name="arrow" size={15} />
                </Link>
              )}
            </article>
          ))}
        </div>
      </section>

      <section
        id="editor-judge-results"
        className="editor-judge-section"
        aria-labelledby="editor-judge-results-title"
      >
        <div className="editor-judge-section-heading">
          <h2 id="editor-judge-results-title">판정과 실패 원인</h2>
          <p>
            작업 내역과 테스트별 결과에서 검증 실패의 원인을 찾을 수 있습니다.
          </p>
        </div>
        <div className="editor-judge-results">
          <div className="editor-judge-verdicts">
            <h3>자주 보는 판정</h3>
            <dl>
              {editorJudgeVerdicts.map((verdict) => (
                <div key={verdict.code}>
                  <dt>
                    <code>{verdict.code}</code> {verdict.label}
                  </dt>
                  <dd>{verdict.meaning}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="editor-judge-failures">
            <h3>어디부터 확인할까요?</h3>
            {editorJudgeTroubleshooting.map((item) => (
              <details key={item.title}>
                <summary>{item.title}</summary>
                <p>{item.description}</p>
              </details>
            ))}
            <Link className="editor-judge-link" to="/help/contact">
              에디터 문의 <Icon name="arrow" size={15} />
            </Link>
          </div>
        </div>
      </section>
    </EditorSupportPage>
  );
}
