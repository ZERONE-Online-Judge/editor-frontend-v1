import { ExecutionCancelledError } from '../../lib/executionHeaderCase';
import Pagination from '../../components/Pagination';
import RecentExecutions from '../../components/RecentExecutions';
import { usePagination } from '../../lib/pagination';
import Select from '../../components/Select';
import { FileDropZone } from '../../components/FileDropZone';
import { can } from '../../lib/permissions';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { blobPreview, upload } from '../../lib/api';
import { normalizeTestBlobs } from '../../lib/componentTextFormats';
import { automaticToLf } from '../../lib/textFormat';
import { useWorkspace } from '../../lib/workspace';
import GeneratorLoop from './GeneratorLoop';
import BulkTests from './BulkTests';
import TestOrder from './TestOrder';
import { orderedTests } from '../../lib/testOrder';
import {
  allocateGroupPoints,
  groupPoints,
  groupTests,
} from '../../lib/subtaskPoints';
import {
  removeTestset,
  testsetRemovalImpact,
  testsetRemovalIssue,
} from '../../lib/testsetRemoval';
import { BlobDownload, DownloadActions } from '../../components/Downloads';
import { testDownloads } from '../../lib/downloads';
import type { ProblemDocument, Test } from '../../lib/types';
import {
  Badge,
  CodeEditor,
  Empty,
  Icon,
  Modal,
  Notice,
  SectionHeading,
} from '../../components/ui';
export default function Tests() {
  const {
    data,
    document: doc,
    mutate,
    editable,
    busy: workspaceBusy,
    run,
    notify,
  } = useWorkspace();
  const uploadScope = useRef({
    active: true,
    editable,
    problemId: data.problem.id,
    controller: new AbortController(),
  });
  useLayoutEffect(() => {
    const owner = {
      active: true,
      editable,
      problemId: data.problem.id,
      controller: new AbortController(),
    };
    uploadScope.current = owner;
    return () => {
      owner.active = false;
      owner.controller.abort();
    };
  }, [data.problem.id, editable]);
  const active = useRef(true);
  const latestDocument = useRef(doc);
  useLayoutEffect(() => {
    latestDocument.current = doc;
  }, [doc]);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const [selectedName, setSelected] = useState(
    Object.keys(doc.testsets)[0] || 'tests',
  );
  const selected = doc.testsets[selectedName]
    ? selectedName
    : Object.keys(doc.testsets)[0] || 'tests';
  const [newSet, setNewSet] = useState('');
  const [editing, setEditing] = useState<Test | null | false>(false);
  const [groups, setGroups] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [busy, setBusy] = useState(false);
  const importing = useRef(false);
  const [panelContext, setPanelContext] = useState('');
  const [removal, setRemoval] = useState<{
    problemId: string;
    name: string;
    document: ProblemDocument;
    signature: string;
    scope: string;
    version: number;
    invalidated: boolean;
  } | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<{
    problemId: string;
    name: string;
    signature: string;
    firstRemaining: string;
  } | null>(null);
  const removing = useRef(false);
  const removalVersion = useRef(0);
  const [autoApply, setAutoApply] = useState(false);
  const [allSets, setAllSets] = useState(false);
  const setNames = Object.keys(doc.testsets);
  const runAllSets = allSets && setNames.length > 1;
  const [selection, setSelection] = useState<{
    name: string;
    indices: number[];
  }>({ name: '', indices: [] });
  const set = doc.testsets[selected];
  const rows = orderedTests(set);
  const paging = usePagination(rows, `${data.problem.id}/${selected}`, 50);
  const availableIndices = new Set(rows.map((test) => test.index));
  const selectedIndices =
    selection.name === selected
      ? selection.indices.filter((index) => availableIndices.has(index))
      : [];
  const contextKey = `${data.problem.id}/${selected}`;
  const scopes = {
    editTests: editable && can(data.problem, 'edit_tests'),
    editSolutions: can(data.problem, 'edit_solutions'),
    editMaterials: can(data.problem, 'edit_materials'),
  };
  const scopeSignature = JSON.stringify(scopes);
  const removalIssue = testsetRemovalIssue(doc, selected, scopes);
  const lastSet = setNames.length <= 1;
  const deletionReason = lastSet
    ? '마지막 테스트 세트는 삭제할 수 없습니다.'
    : removalIssue;
  const removalContext = useRef({
    problemId: data.problem.id,
    document: doc,
    name: selected,
    scope: scopeSignature,
    busy: busy || workspaceBusy,
    workspaceBusy,
    scopes,
  });
  useLayoutEffect(() => {
    const previous = removalContext.current;
    if (
      previous.problemId !== data.problem.id ||
      previous.document !== doc ||
      previous.name !== selected ||
      previous.scope !== scopeSignature
    )
      removalVersion.current++;
    removalContext.current = {
      problemId: data.problem.id,
      document: doc,
      name: selected,
      scope: scopeSignature,
      busy: busy || workspaceBusy,
      workspaceBusy,
      scopes,
    };
  });
  const removalContextChanged = Boolean(
    removal &&
    (removal.problemId !== data.problem.id ||
      removal.document !== doc ||
      removal.name !== selected ||
      removal.scope !== scopeSignature),
  );
  if (removal && !removal.invalidated && removalContextChanged)
    setRemoval({ ...removal, invalidated: true });
  const removalChanged = Boolean(removal?.invalidated || removalContextChanged);
  const impact = removal
    ? testsetRemovalImpact(removal.document, removal.name)
    : null;
  function selectSet(name: string) {
    setSelected(name);
    setSelection({ name: '', indices: [] });
    setEditing(false);
    setGroups(false);
    setReordering(false);
    setPanelContext('');
  }
  function openPanel(
    kind: 'editing' | 'groups' | 'reordering',
    test: Test | null = null,
  ) {
    setPanelContext(contextKey);
    if (kind === 'editing') setEditing(test);
    if (kind === 'groups') setGroups(true);
    if (kind === 'reordering') setReordering(true);
  }
  function closeRemoval() {
    if (!removing.current) setRemoval(null);
  }
  function confirmRemoval() {
    if (!removal || removing.current) return;
    const current = removalContext.current;
    const changed =
      removal.invalidated ||
      removal.version !== removalVersion.current ||
      removal.problemId !== current.problemId ||
      removal.document !== current.document ||
      removal.name !== current.name ||
      removal.scope !== current.scope;
    if (changed) {
      notify(
        '문제, 테스트 자료 또는 권한이 변경되었습니다. 삭제할 내용을 다시 확인해 주세요.',
        true,
      );
      setRemoval(null);
      return;
    }
    const issue = testsetRemovalIssue(
      current.document,
      removal.name,
      current.scopes,
    );
    if (issue || current.busy) {
      if (issue) notify(issue, true);
      return;
    }
    const next = removeTestset(current.document, removal.name);
    removing.current = true;
    setBusy(true);
    setPendingRemoval({
      problemId: current.problemId,
      name: removal.name,
      signature: JSON.stringify(next),
      firstRemaining: Object.keys(next.testsets)[0],
    });
    mutate((draft) => {
      const latest = removalContext.current;
      if (
        removal.version !== removalVersion.current ||
        latest.problemId !== removal.problemId ||
        latest.name !== removal.name ||
        latest.scope !== removal.scope ||
        latest.workspaceBusy ||
        JSON.stringify(draft) !== removal.signature ||
        testsetRemovalIssue(draft, removal.name, latest.scopes)
      )
        return;
      const updated = removeTestset(draft, removal.name);
      draft.testsets = updated.testsets;
      draft.solutions = updated.solutions;
      draft.materials = updated.materials;
    });
  }
  useEffect(() => {
    if (!pendingRemoval) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled || !active.current) return;
      const current = removalContext.current;
      const applied =
        current.problemId === pendingRemoval.problemId &&
        JSON.stringify(current.document) === pendingRemoval.signature;
      removing.current = false;
      setBusy(false);
      setPendingRemoval(null);
      setRemoval(null);
      if (!applied) {
        notify(
          '삭제를 반영하는 동안 작업 사본이 변경되었습니다. 자료를 확인한 뒤 다시 시도해 주세요.',
          true,
        );
        return;
      }
      setSelected(pendingRemoval.firstRemaining);
      setSelection({ name: '', indices: [] });
      setEditing(false);
      setGroups(false);
      setReordering(false);
      setPanelContext('');
      setNewSet('');
      setAutoApply(false);
      setAllSets(false);
      notify(
        `${pendingRemoval.name} 세트를 작업 사본에서 삭제했습니다. 저장해야 적용됩니다.`,
      );
    });
    return () => {
      cancelled = true;
    };
  }, [pendingRemoval, doc, notify]);
  async function execute(mode: 'full' | 'inputs') {
    setBusy(true);
    try {
      await run('prepare', {
        testset: selected,
        all_testsets: runAllSets,
        prepare_mode: mode,
        auto_apply: mode === 'full' && autoApply && editable,
        name: `${mode === 'full' ? '입력·정답 생성' : '입력 생성·검사'} · ${runAllSets ? '모든 세트' : selected}`,
      });
    } catch (e) {
      if (e instanceof ExecutionCancelledError) return;
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  async function importFiles(files: File[]) {
    if (!editable || busy || importing.current || !files.length) return;
    const owner = uploadScope.current;
    const current = () =>
      owner.active && owner.editable && uploadScope.current === owner;
    if (!current()) return;
    importing.current = true;
    const target = selected;
    const signature = JSON.stringify(doc.testsets[target]);
    setBusy(true);
    try {
      const pairs = new Map<string, { input?: File; answer?: File }>();
      for (const file of files) {
        const match = file.name.match(/^(.*)\.(in|out|a)$/i);
        if (!match)
          throw new Error(
            '같은 이름의 .in 입력과 .out 또는 .a 출력을 선택하세요.',
          );
        const pair = pairs.get(match[1]) || {};
        if (match[2].toLowerCase() === 'in') pair.input = file;
        else pair.answer = file;
        pairs.set(match[1], pair);
      }
      for (const [name, pair] of pairs)
        if (!pair.input) throw new Error(`${name}: 입력 파일이 없습니다.`);
      let index = Math.max(0, ...rows.map((t) => t.index)) + 1;
      const prepared: Test[] = [];
      for (const [name, pair] of pairs) {
        if (!current()) return;
        const inp = await upload(owner.problemId, pair.input!);
        if (!current()) return;
        const ans = pair.answer
          ? await upload(owner.problemId, pair.answer)
          : null;
        if (!current()) return;
        const test: Test = {
          index: index++,
          input_sha: inp.sha256,
          answer_sha: ans?.sha256 || null,
          command: '',
          group: '',
          points: 0,
          description: name,
          sample: false,
        };
        prepared.push(test);
      }
      const normalized = await normalizeTestBlobs(
        owner.problemId,
        prepared.flatMap((test) =>
          [test.input_sha, test.answer_sha].filter(
            (hash): hash is string => !!hash,
          ),
        ),
        owner.controller.signal,
      );
      if (!current()) return;
      if (JSON.stringify(latestDocument.current.testsets[target]) !== signature)
        throw new Error(
          '파일을 준비하는 동안 테스트 자료가 변경되었습니다. 다시 업로드하세요.',
        );
      mutate((d) => {
        if (!current()) return;
        if (JSON.stringify(d.testsets[target]) !== signature) return;
        for (const test of prepared) {
          if (test.input_sha)
            test.input_sha = normalized[test.input_sha] ?? test.input_sha;
          if (test.answer_sha)
            test.answer_sha = normalized[test.answer_sha] ?? test.answer_sha;
          d.testsets[target].tests[String(test.index)] = test;
        }
      });
      notify(
        '테스트 파일의 텍스트 줄바꿈을 LF로 보정해 작업 사본에 추가했습니다.',
      );
    } catch (e) {
      if (current()) notify((e as Error).message, true);
    } finally {
      importing.current = false;
      if (uploadScope.current.active) setBusy(false);
    }
  }
  return (
    <div className="section-stack">
      <SectionHeading
        title="테스트 · 생성 스크립트"
        description="테스트 세트를 선택하고 생성 규칙을 작성한 뒤, 입력 검사나 정답 생성을 실행하세요. 입력·정답과 표시용 예제는 저장·실행 시 LF로 자동 보정합니다."
        actions={
          <Link
            className="button"
            to={`/problems/${data.problem.id}/invocations`}
          >
            실행 결과
            <Icon name="arrow" />
          </Link>
        }
      />
      <section className="card test-set-panel" aria-label="테스트 세트 선택">
        <div className="test-set-heading">
          <div>
            <h3>테스트 세트</h3>
            <p className="muted small">
              세트마다 생성 스크립트와 등록 테스트를 따로 관리합니다.
            </p>
          </div>
          <div className="test-set-heading-actions">
            <details className="test-set-create">
              <summary className="button small">
                <Icon name="plus" />새 세트
              </summary>
              <div className="inline-form">
                <input
                  aria-label="새 테스트 세트 이름"
                  value={newSet}
                  disabled={!editable || busy}
                  onChange={(e) => setNewSet(e.target.value)}
                  placeholder="새 테스트 세트 이름"
                />
                <button
                  className="button small"
                  disabled={
                    !editable ||
                    busy ||
                    !/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(newSet) ||
                    Boolean(doc.testsets[newSet])
                  }
                  onClick={() => {
                    mutate((d) => {
                      d.testsets[newSet] = {
                        tests: {},
                        script: '',
                        groups_enabled: false,
                        groups: {},
                      };
                    });
                    selectSet(newSet);
                    setNewSet('');
                  }}
                >
                  세트 추가
                </button>
              </div>
            </details>
            <div className="test-set-remove-action">
              <button
                type="button"
                className="button small danger"
                disabled={Boolean(deletionReason) || busy || workspaceBusy}
                aria-describedby={
                  deletionReason ? 'test-set-removal-reason' : undefined
                }
                onClick={() => {
                  if (deletionReason || busy || workspaceBusy) return;
                  setRemoval({
                    problemId: data.problem.id,
                    name: selected,
                    document: doc,
                    signature: JSON.stringify(doc),
                    scope: scopeSignature,
                    version: removalVersion.current,
                    invalidated: false,
                  });
                }}
              >
                <Icon name="trash" size={16} />
                세트 삭제
              </button>
              {deletionReason && (
                <p id="test-set-removal-reason" className="muted small">
                  {deletionReason}
                </p>
              )}
            </div>
          </div>
        </div>
        <div
          className="tabs test-set-tabs"
          role="group"
          aria-label="편집할 테스트 세트"
        >
          {setNames.map((name) => (
            <button
              className={name === selected ? 'active' : ''}
              aria-label={`${name} · 등록 테스트 ${Object.keys(doc.testsets[name].tests).length}개`}
              aria-pressed={name === selected}
              key={name}
              onClick={() => selectSet(name)}
            >
              <Icon name="folder" size={16} />
              <span>{name}</span>
              <span className="test-set-count">
                {Object.keys(doc.testsets[name].tests).length}
              </span>
            </button>
          ))}
        </div>
      </section>
      {set && (
        <>
          <div className="test-generation-workspace">
            <section
              className="card test-script-panel"
              aria-label="생성 스크립트 편집"
            >
              <SectionHeading
                title="생성 스크립트"
                description={
                  <>
                    <strong>{selected}</strong> 세트의 테스트 생성 규칙을
                    작성합니다.
                  </>
                }
              />
              <CodeEditor
                value={set.script}
                onChange={(value) =>
                  mutate((d) => {
                    d.testsets[selected].script = value;
                  })
                }
                label={`${selected} · 생성 스크립트`}
                rows={12}
                readOnly={!editable}
              />
              <GeneratorLoop
                key={contextKey}
                groups={set.groups_enabled ? Object.keys(set.groups) : []}
                disabled={!editable}
                append={(script) =>
                  mutate((d) => {
                    d.testsets[selected].script = [
                      d.testsets[selected].script.trimEnd(),
                      script,
                    ]
                      .filter(Boolean)
                      .join('\n');
                  })
                }
              />
              <details className="test-script-help">
                <summary>작성 방법과 예시</summary>
                <dl>
                  <div>
                    <dt>번호를 지정해 생성</dt>
                    <dd>
                      <code>gen 100 42 &gt; 1</code>
                      <span>1번 테스트를 생성합니다.</span>
                    </dd>
                  </div>
                  <div>
                    <dt>빈 번호에 이어서 생성</dt>
                    <dd>
                      <code>gen 100 43 &gt; $</code>
                      <span>다음 빈 테스트 번호를 사용합니다.</span>
                    </dd>
                  </div>
                  <div>
                    <dt>여러 시드를 반복</dt>
                    <dd>
                      <code>repeat seed in 1..100</code>
                      <code>{'  gen 100 {seed} > $'}</code>
                      <code>end</code>
                    </dd>
                  </div>
                </dl>
                <p className="muted small">
                  ‘파일’에 등록한 생성기를 사용하세요. <code>group 그룹명</code>
                  으로 생성할 그룹을 지정할 수 있습니다.
                </p>
              </details>
            </section>
            <section
              className="card test-execution-panel"
              aria-label="테스트 실행 설정"
            >
              <SectionHeading
                title="테스트 실행"
                description="범위와 실행할 작업을 선택하세요."
              />
              <label>
                실행 범위
                <Select
                  value={runAllSets ? 'all' : 'current'}
                  disabled={busy}
                  onChange={(e) => setAllSets(e.target.value === 'all')}
                >
                  <option value="current">현재 세트 · {selected}</option>
                  {setNames.length > 1 && (
                    <option value="all">
                      모든 테스트 세트 · {setNames.length}개
                    </option>
                  )}
                </Select>
              </label>
              <p className="muted small test-execution-scope">
                {runAllSets ? (
                  `모든 테스트 세트 ${setNames.length}개에 적용합니다.`
                ) : (
                  <>
                    <strong>{selected}</strong> 세트에만 적용합니다.
                  </>
                )}
              </p>
              <div className="test-execution-choice">
                <button
                  className="button primary"
                  disabled={!can(data.problem, 'prepare') || busy}
                  onClick={() => void execute('full')}
                >
                  <Icon name="play" />
                  입력·정답 생성
                </button>
                <p className="muted small">
                  입력을 검사하고 Main 풀이로 정답까지 생성합니다.
                </p>
                <label className="checkbox generation-auto-apply">
                  <input
                    type="checkbox"
                    checked={autoApply}
                    disabled={!editable || busy}
                    onChange={(e) => setAutoApply(e.target.checked)}
                  />
                  <span>
                    성공하면 내 작업 사본에 자동 반영
                    <small>
                      입력·정답 생성에만 적용합니다. 실행 이후 저장 자료가
                      바뀌면 반영하지 않습니다.
                    </small>
                  </span>
                </label>
              </div>
              <div className="test-execution-choice">
                <button
                  className="button"
                  disabled={!can(data.problem, 'prepare') || busy}
                  onClick={() => void execute('inputs')}
                >
                  <Icon name="check" />
                  전체 테스트 검사
                </button>
                <p className="muted small">
                  등록 입력과 스크립트 생성 입력을 Validator로 검사합니다. 정답
                  생성과 자동 반영 없이 입력만 확인합니다.
                </p>
              </div>
              <p className="muted small test-execution-note">
                <Icon name="arrow" size={15} />
                실행하면 결과 화면으로 바로 이동합니다.
              </p>
            </section>
          </div>
          <RecentExecutions category="prepare" />
          <section className="card no-padding">
            <div className="card-heading">
              <div>
                <h3>
                  등록 테스트 <span className="count">{rows.length}</span>
                </h3>
                <p>
                  각 테스트의 ‘입력·출력 보기’ 버튼에서 내용을 확인할 수
                  있습니다.
                </p>
                <p id="test-sample-guidance">
                  {doc.info.interactive
                    ? '인터랙티브 예제는 테스트 편집에서 공개할 대화 내용을 별도로 입력하세요.'
                    : '입력·출력을 등록한 뒤 ‘지문 예제’를 선택하면 문제 지문에 예제 입출력으로 표시됩니다.'}{' '}
                  <Link to={`/problems/${data.problem.id}/review`}>
                    문제 미리보기에서 확인
                  </Link>
                </p>
              </div>
              <div className="actions">
                <button
                  className="button"
                  disabled={!editable || busy || rows.length < 2}
                  onClick={() => openPanel('reordering')}
                >
                  <Icon name="menu" />
                  순서 변경
                </button>
                <button className="button" onClick={() => openPanel('groups')}>
                  <Icon name="folder" />
                  그룹 관리{doc.info.points_enabled ? ' · 서브태스크' : ''}
                </button>
                <button
                  className="button"
                  disabled={!editable}
                  onClick={() => openPanel('editing')}
                >
                  <Icon name="plus" />
                  직접 입력
                </button>
              </div>
            </div>
            <FileDropZone
              multiple
              accept=".in,.out,.a"
              disabled={!editable || busy}
              onFiles={importFiles}
              label="입출력 파일을 끌어 놓으세요"
              hint="같은 이름의 .in 입력과 .out 또는 .a 출력을 현재 테스트 세트에 추가합니다."
            >
              <label
                className={`button ${!editable || busy ? 'disabled' : ''}`}
              >
                <Icon name="upload" />
                입출력 파일 선택
                <input
                  aria-label="입출력 파일 선택"
                  className="sr-only"
                  type="file"
                  accept=".in,.out,.a"
                  multiple
                  disabled={!editable || busy}
                  onChange={(e) => {
                    void importFiles(Array.from(e.target.files || []));
                    e.target.value = '';
                  }}
                />
              </label>
            </FileDropZone>
            {rows.length ? (
              <>
                <div className="download-panel">
                  <DownloadActions
                    problemId={data.problem.id}
                    files={testDownloads(selected, rows)}
                    selectedFiles={testDownloads(
                      selected,
                      rows.filter((test) =>
                        selectedIndices.includes(test.index),
                      ),
                    )}
                    filename={`${selected.slice(0, 85)}-tests.zip`}
                    allLabel="이 세트 전체 다운로드"
                    selectionLabel={`선택 다운로드${selectedIndices.length ? ` (${selectedIndices.length}개 테스트)` : ''}`}
                    note="실제 채점용 입력(.in)과 기대 출력(.out)을 번호별로 묶습니다. 아직 생성되지 않은 파일과 지문 표시용 값은 포함하지 않습니다."
                  />
                </div>
                <BulkTests
                  key={contextKey}
                  setName={selected}
                  indices={selectedIndices}
                  reset={() => setSelection({ name: selected, indices: [] })}
                />
                <div className="table-scroll">
                  <table className="data-table tests-table">
                    <thead>
                      <tr>
                        <th>
                          <input
                            aria-label="현재 페이지 테스트 전체 선택"
                            type="checkbox"
                            checked={
                              paging.items.length > 0 &&
                              paging.items.every((test) =>
                                selectedIndices.includes(test.index),
                              )
                            }
                            onChange={(e) =>
                              setSelection({
                                name: selected,
                                indices: e.target.checked
                                  ? [
                                      ...new Set([
                                        ...selectedIndices,
                                        ...paging.items.map((t) => t.index),
                                      ]),
                                    ]
                                  : selectedIndices.filter(
                                      (index) =>
                                        !paging.items.some(
                                          (test) => test.index === index,
                                        ),
                                    ),
                              })
                            }
                          />
                        </th>
                        <th>번호</th>
                        <th>테스트 내용</th>
                        <th>그룹</th>
                        {doc.info.points_enabled && <th>점수</th>}
                        <th>지문 예제</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {paging.items.map((test) => (
                        <tr key={test.index}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`테스트 ${test.index} 선택`}
                              checked={selectedIndices.includes(test.index)}
                              onChange={(e) =>
                                setSelection({
                                  name: selected,
                                  indices: e.target.checked
                                    ? [...selectedIndices, test.index]
                                    : selectedIndices.filter(
                                        (index) => index !== test.index,
                                      ),
                                })
                              }
                            />
                          </td>
                          <td>
                            <Badge>#{test.index}</Badge>
                            <div className="subtext">
                              {rows.indexOf(test) + 1}번째
                            </div>
                          </td>
                          <td>
                            <strong className="small">
                              {test.description || '등록 테스트'}
                            </strong>
                            <div className="subtext code-text">
                              {test.command || '직접 입력'}
                              {test.answer_sha && ' · 기대 출력 있음'}
                            </div>
                            <button
                              className="button small test-content-button"
                              aria-label={`테스트 ${test.index} 입력·출력 보기`}
                              aria-haspopup="dialog"
                              onClick={() => openPanel('editing', test)}
                            >
                              <Icon name="file" size={15} />
                              입력·출력 보기
                            </button>
                            <div className="actions test-download-actions">
                              <BlobDownload
                                problemId={data.problem.id}
                                sha={test.input_sha}
                                filename={`${String(test.index).padStart(4, '0')}.in`}
                                label="입력 다운로드"
                              />
                              <BlobDownload
                                problemId={data.problem.id}
                                sha={test.answer_sha}
                                filename={`${String(test.index).padStart(4, '0')}.out`}
                                label="기대 출력 다운로드"
                              />
                            </div>
                          </td>
                          <td>
                            <Select
                              disabled={!editable || !set.groups_enabled}
                              aria-label={`테스트 ${test.index} 그룹`}
                              value={test.group}
                              onChange={(e) =>
                                mutate((d) => {
                                  const item = Object.values(
                                    d.testsets[selected].tests,
                                  ).find((t) => t.index === test.index);
                                  if (item) item.group = e.target.value;
                                })
                              }
                            >
                              <option value="">미지정</option>
                              {Object.keys(set.groups).map((g) => (
                                <option key={g}>{g}</option>
                              ))}
                            </Select>
                          </td>
                          {doc.info.points_enabled && (
                            <td>
                              <input
                                aria-label={`테스트 ${test.index} 점수`}
                                className="tiny-input"
                                type="number"
                                min={0}
                                step={0.01}
                                value={test.points}
                                disabled={!editable}
                                onChange={(e) =>
                                  mutate((d) => {
                                    const item = Object.values(
                                      d.testsets[selected].tests,
                                    ).find((t) => t.index === test.index);
                                    if (item)
                                      item.points = Number(e.target.value);
                                  })
                                }
                              />
                            </td>
                          )}
                          <td>
                            <label className="checkbox">
                              <input
                                type="checkbox"
                                aria-label={`테스트 ${test.index} 지문 예제로 표시`}
                                aria-describedby="test-sample-guidance"
                                checked={test.sample}
                                disabled={
                                  !editable ||
                                  (doc.info.interactive &&
                                    !test.sample &&
                                    (test.statement_input == null ||
                                      test.statement_output == null))
                                }
                                onChange={(e) =>
                                  mutate((d) => {
                                    const item = Object.values(
                                      d.testsets[selected].tests,
                                    ).find((t) => t.index === test.index);
                                    if (item) item.sample = e.target.checked;
                                  })
                                }
                              />
                              {test.sample && <Badge tone="accent">예제</Badge>}
                            </label>
                          </td>
                          <td>
                            <button
                              className="icon-button"
                              disabled={!editable}
                              aria-label={`테스트 ${test.index} 제거`}
                              onClick={() =>
                                mutate((d) => {
                                  for (const [key, value] of Object.entries(
                                    d.testsets[selected].tests,
                                  ))
                                    if (value.index === test.index)
                                      delete d.testsets[selected].tests[key];
                                  if (d.testsets[selected].order)
                                    d.testsets[selected].order = d.testsets[
                                      selected
                                    ].order.filter(
                                      (index) => index !== test.index,
                                    );
                                })
                              }
                            >
                              <Icon name="trash" size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination {...paging} label="등록 테스트" />
              </>
            ) : (
              <Empty
                icon="tests"
                title="아직 등록한 테스트가 없습니다."
                description="직접 입력, 파일 업로드 또는 생성 스크립트로 테스트를 준비하세요."
              />
            )}
          </section>
        </>
      )}
      {removal && impact && (
        <Modal
          title="테스트 세트를 삭제할까요?"
          className="test-set-removal-modal"
          onClose={closeRemoval}
          footer={
            <>
              <button
                type="button"
                className="button"
                disabled={Boolean(pendingRemoval)}
                onClick={closeRemoval}
              >
                취소
              </button>
              <button
                type="button"
                className="button danger"
                disabled={
                  Boolean(pendingRemoval) ||
                  removalChanged ||
                  Boolean(removalIssue) ||
                  busy ||
                  workspaceBusy
                }
                onClick={confirmRemoval}
              >
                세트 삭제 확인
              </button>
            </>
          }
        >
          <p>
            <strong className="test-set-removal-name">{removal.name}</strong>{' '}
            세트를 내 작업 사본에서 삭제합니다.
          </p>
          <dl className="test-set-removal-impact">
            <div>
              <dt>등록 테스트</dt>
              <dd>{impact.tests}개</dd>
            </div>
            <div>
              <dt>테스트 그룹</dt>
              <dd>{impact.groups}개</dd>
            </div>
            <div>
              <dt>생성 스크립트</dt>
              <dd>{impact.script ? '함께 삭제' : '없음'}</dd>
            </div>
            <div>
              <dt>풀이의 그룹별 기대 판정</dt>
              <dd>{impact.solutions}개 풀이 참조 정리</dd>
            </div>
            <div>
              <dt>공개 자료</dt>
              <dd>{impact.materials}개 자료의 세트 참조 정리</dd>
            </div>
          </dl>
          {pendingRemoval ? (
            <Notice>삭제를 작업 사본에 반영하고 있습니다.</Notice>
          ) : removalChanged ? (
            <Notice tone="error">
              문제, 테스트 자료 또는 권한이 변경되었습니다. 취소한 뒤 삭제할
              내용을 다시 확인해 주세요.
            </Notice>
          ) : removalIssue ? (
            <Notice tone="error">{removalIssue}</Notice>
          ) : null}
          <p className="muted small">
            저장해야 변경이 적용됩니다. 기존 실행 기록과 원본 입력·정답 파일은
            삭제하지 않습니다.
          </p>
        </Modal>
      )}
      {reordering && set && panelContext === contextKey && (
        <TestOrder
          key={contextKey}
          testset={set}
          onClose={() => setReordering(false)}
          onApply={(order) => {
            if (
              !editable ||
              order.length !== rows.length ||
              order.some((index) => !availableIndices.has(index))
            ) {
              notify(
                '테스트 목록이 변경되었습니다. 순서 변경 창을 다시 열어 주세요.',
                true,
              );
              setReordering(false);
              return;
            }
            mutate((d) => {
              d.testsets[selected].order = order;
            });
            setReordering(false);
            notify(
              '테스트 순서를 작업 사본에 반영했습니다. 저장 후 실행하면 적용됩니다.',
            );
          }}
        />
      )}
      {editing !== false && set && panelContext === contextKey && (
        <TestEditor
          key={contextKey}
          test={editing}
          testset={selected}
          onClose={() => setEditing(false)}
        />
      )}{' '}
      {groups && set && panelContext === contextKey && (
        <GroupEditor
          key={contextKey}
          testset={selected}
          onClose={() => setGroups(false)}
        />
      )}
    </div>
  );
}
export function TestEditor({
  test,
  testset,
  onClose,
}: {
  test: Test | null;
  testset: string;
  onClose: () => void;
}) {
  const { data, document: doc, editable, mutate } = useWorkspace();
  const active = useRef(true);
  const latestTests = useRef(doc.testsets[testset].tests);
  useLayoutEffect(() => {
    latestTests.current = doc.testsets[testset].tests;
  }, [doc, testset]);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const [index, setIndex] = useState(
    test?.index ||
      Math.max(
        0,
        ...Object.values(doc.testsets[testset].tests).map((t) => t.index),
      ) + 1,
  );
  const [input, setInput] = useState('');
  const [limited, setLimited] = useState({
    input: Boolean(test),
    answer: Boolean(test),
  });
  const [answer, setAnswer] = useState('');
  const [description, setDescription] = useState(test?.description || '');
  const [sample, setSample] = useState(test?.sample || false);
  const [displayOnly, setDisplayOnly] = useState(
    test?.statement_input != null || test?.statement_output != null,
  );
  const [displayInput, setDisplayInput] = useState(test?.statement_input ?? '');
  const [displayOutput, setDisplayOutput] = useState(
    test?.statement_output ?? '',
  );
  const [verifyDisplay, setVerifyDisplay] = useState(
    test?.verify_statement_io ?? true,
  );
  const [answerChanged, setAnswerChanged] = useState(false);
  const [busy, setBusy] = useState(Boolean(test));
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    if (test) {
      Promise.all([
        test.input_sha
          ? blobPreview(data.problem.id, test.input_sha, abort.signal)
          : Promise.resolve({ text: '', truncated: false, binary: false }),
        test.answer_sha
          ? blobPreview(data.problem.id, test.answer_sha, abort.signal)
          : Promise.resolve({ text: '', truncated: false, binary: false }),
      ])
        .then(([inp, ans]) => {
          if (!abort.signal.aborted) {
            setInput(inp.text);
            setAnswer(ans.text);
            setLimited({
              input: inp.truncated || inp.binary,
              answer: ans.truncated || ans.binary,
            });
          }
        })
        .catch((e) => {
          if (!abort.signal.aborted) setError(e.message);
        })
        .finally(() => {
          if (!abort.signal.aborted) setBusy(false);
        });
    }
    return () => {
      abort.abort();
    };
  }, [test, data.problem.id]);
  async function submit() {
    if (!editable || busy) return;
    const signature = JSON.stringify(doc.testsets[testset].tests);
    if (!Number.isInteger(index) || index < 1 || index > 1000) {
      setError('테스트 번호는 1~1000의 정수여야 합니다.');
      return;
    }
    if (
      Object.values(doc.testsets[testset].tests).some(
        (t) => t.index === index && t.index !== test?.index,
      )
    ) {
      setError('같은 번호의 테스트가 있습니다.');
      return;
    }
    setBusy(true);
    try {
      const inp =
        test?.input_sha && !changed
          ? { sha256: test.input_sha }
          : await upload(data.problem.id, automaticToLf(input));
      const ans =
        test?.answer_sha && !answerChanged
          ? { sha256: test.answer_sha }
          : answer
            ? await upload(data.problem.id, automaticToLf(answer))
            : null;
      const normalized = await normalizeTestBlobs(
        data.problem.id,
        [inp.sha256, ans?.sha256].filter((hash): hash is string => !!hash),
      );
      if (!active.current) return;
      if (JSON.stringify(latestTests.current) !== signature)
        throw new Error(
          '편집하는 동안 테스트 자료가 변경되었습니다. 창을 다시 열어 주세요.',
        );
      const item: Test = {
        index,
        input_sha: normalized[inp.sha256] ?? inp.sha256,
        answer_sha: ans ? (normalized[ans.sha256] ?? ans.sha256) : null,
        command: changed ? '' : test?.command || '',
        group: test?.group || '',
        points: test?.points || 0,
        description,
        sample,
        ...(displayOnly || (sample && doc.info.interactive)
          ? {
              statement_input: automaticToLf(displayInput),
              statement_output: automaticToLf(displayOutput),
              verify_statement_io: !doc.info.interactive && verifyDisplay,
            }
          : {}),
      };
      mutate((d) => {
        if (JSON.stringify(d.testsets[testset].tests) !== signature) return;
        if (test)
          for (const [key, value] of Object.entries(d.testsets[testset].tests))
            if (value.index === test.index)
              delete d.testsets[testset].tests[key];
        d.testsets[testset].tests[String(index)] = item;
        if (test && d.testsets[testset].order)
          d.testsets[testset].order = d.testsets[testset].order.map((value) =>
            value === test.index ? index : value,
          );
      });
      onClose();
    } catch (e) {
      if (active.current) setError((e as Error).message);
    } finally {
      if (active.current) setBusy(false);
    }
  }
  return (
    <Modal
      wide
      title={test ? `테스트 #${test.index} · 입력·출력` : '직접 입력 테스트'}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          <button className="button" disabled={busy} onClick={onClose}>
            닫기
          </button>
          {editable && (
            <button
              className="button primary"
              disabled={busy}
              onClick={() => void submit()}
            >
              작업 사본에 반영
            </button>
          )}
        </>
      }
    >
      <p className="muted small">
        입력·기대 출력과 표시용 입출력의 CRLF·CR은 저장할 때 LF로 자동
        보정합니다. 공백과 마지막 줄바꿈 유무는 유지하며 바이너리 파일은
        변경하지 않습니다.
      </p>
      {test && (
        <div className="actions">
          <BlobDownload
            problemId={data.problem.id}
            sha={test.input_sha}
            filename={`${String(test.index).padStart(4, '0')}.in`}
            label="저장된 입력 다운로드"
          />
          <BlobDownload
            problemId={data.problem.id}
            sha={test.answer_sha}
            filename={`${String(test.index).padStart(4, '0')}.out`}
            label="저장된 기대 출력 다운로드"
          />
        </div>
      )}
      <fieldset disabled={!editable || busy} className="form-grid">
        <label>
          테스트 번호
          <input
            type="number"
            min={1}
            max={1000}
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
          />
        </label>
        <label>
          설명
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={sample}
            onChange={(e) => setSample(e.target.checked)}
          />
          문제 지문에 예제로 표시
        </label>
      </fieldset>
      {sample && (
        <section className="scoped-expectations">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={doc.info.interactive || displayOnly}
              disabled={doc.info.interactive || !editable || busy}
              onChange={(e) => {
                setDisplayOnly(e.target.checked);
                if (
                  e.target.checked &&
                  test?.statement_input == null &&
                  test?.statement_output == null
                ) {
                  setDisplayInput(limited.input ? '' : input);
                  setDisplayOutput(limited.answer ? '' : answer);
                }
              }}
            />
            지문 표시용 입출력을 별도로 작성
          </label>
          {(doc.info.interactive || displayOnly) && (
            <>
              <div className="form-grid">
                <CodeEditor
                  textFormatTools
                  label="지문 표시용 입력"
                  value={displayInput}
                  onChange={setDisplayInput}
                  rows={6}
                  readOnly={!editable || busy}
                />
                <CodeEditor
                  textFormatTools
                  label="지문 표시용 출력"
                  value={displayOutput}
                  onChange={setDisplayOutput}
                  rows={6}
                  readOnly={!editable || busy}
                />
              </div>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={!doc.info.interactive && verifyDisplay}
                  onChange={(e) => setVerifyDisplay(e.target.checked)}
                  disabled={doc.info.interactive || !editable || busy}
                />
                입력·정답 생성 시 표시용 입출력도 검증
              </label>
              <p className="muted small">
                {doc.info.interactive
                  ? '공개할 대화 예제를 직접 작성하고 확인하세요. 비공개 테스트 입력과 Interactor 참고 자료는 예제로 사용하지 않습니다.'
                  : '실제 채점 입력·정답은 위 표시값으로 바꾸지 않습니다. 검증을 켜면 Validator와 Main을 실행하고 표시용 출력이 Checker를 통과하는지 확인합니다.'}
              </p>
            </>
          )}
        </section>
      )}
      {test?.command && (
        <p className="muted code-text">생성 명령: {test.command}</p>
      )}
      <div className="form-grid">
        <CodeEditor
          textFormatTools={!limited.input}
          value={input}
          onChange={(value) => {
            setInput(value);
            setChanged(true);
          }}
          label="테스트 입력"
          rows={10}
          readOnly={!editable || busy || limited.input}
        />
        <CodeEditor
          textFormatTools={!limited.answer}
          value={answer}
          onChange={(value) => {
            setAnswer(value);
            setAnswerChanged(true);
          }}
          label={
            doc.info.interactive
              ? 'Interactor 참고 자료 · 선택'
              : '기대 출력 · 작성 중 참고용 (선택)'
          }
          rows={10}
          readOnly={!editable || busy || limited.answer}
        />
      </div>
      {(limited.input || limited.answer) && !busy && (
        <Notice>
          큰 파일 또는 바이너리는 앞부분만 표시하며 직접 편집하지 않습니다. 원본
          다운로드와 테스트 파일 업로드를 이용하세요. 다른 설정을 저장해도 원본
          입출력은 유지됩니다.
        </Notice>
      )}
      <p className="muted small">
        {doc.info.interactive
          ? '이 값은 Interactor가 읽는 참고 자료로 전달됩니다. 입력·정답 생성에서도 이 자료를 유지하며, Main과 Interactor의 대화 내용을 기대 출력으로 덮어쓰지 않습니다. Interactor가 참고 자료를 사용하지 않으면 비워 두세요.'
          : '입력한 기대 출력은 작성 중 참고용입니다. ‘입력·정답 생성’을 실행하면 validator 검사 후 Main 풀이 출력으로 교체됩니다. 생성 결과를 작업 사본에 반영하면 교체한 기대 출력이 저장됩니다.'}
      </p>
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}
function GroupEditor({
  testset,
  onClose,
}: {
  testset: string;
  onClose: () => void;
}) {
  const { document: doc, mutate, editable } = useWorkspace();
  const [name, setName] = useState('');
  const groups = doc.testsets[testset].groups;
  const tests = doc.testsets[testset].tests;
  const totalPoints = Object.values(tests).reduce(
    (sum, test) => sum + test.points,
    0,
  );
  return (
    <Modal
      wide
      title="테스트 그룹"
      onClose={onClose}
      footer={
        <button className="button primary" onClick={onClose}>
          확인
        </button>
      }
    >
      <label className="checkbox">
        <input
          type="checkbox"
          disabled={!editable}
          checked={doc.testsets[testset].groups_enabled}
          onChange={(e) =>
            mutate((d) => {
              d.testsets[testset].groups_enabled = e.target.checked;
              if (!e.target.checked)
                for (const test of Object.values(d.testsets[testset].tests))
                  test.group = '';
            })
          }
        />
        테스트 그룹 사용
      </label>
      {!doc.info.points_enabled && (
        <p className="muted">
          점수 정책과 피드백 범위, 선행 그룹 의존성을 지정합니다. 그룹별 점수는
          등록 테스트 점수에서 결정합니다.
        </p>
      )}
      {doc.info.points_enabled && (
        <Notice>
          <strong>서브태스크 배점 · 현재 세트 {totalPoints}점</strong>
          <p>
            각 테스트의 그룹을 지정한 뒤 배점을 입력하세요. 그룹 전체를 통과해야
            점수를 받으며, 배점은 그룹 내 테스트 점수의 합계입니다.
          </p>
          <p>
            ZOJ IOI 점수제용 · 함께 내보낼 세트의 배점 합계 100점 · 서브태스크별
            최고 점수 합산
          </p>
        </Notice>
      )}
      <div className="inline-form">
        <input
          aria-label="새 그룹 이름"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="subtask-1"
        />
        <button
          className="button"
          disabled={!editable || !name || Boolean(groups[name])}
          onClick={() => {
            mutate((d) => {
              d.testsets[testset].groups[name] = {
                points_policy: 'COMPLETE_GROUP',
                feedback_policy: 'COMPLETE',
                dependencies: [],
              };
            });
            setName('');
          }}
        >
          그룹 추가
        </button>
      </div>
      {Object.entries(groups).map(([key, g]) => (
        <div className="group-row" key={key}>
          <strong>{key}</strong>
          <div className="form-grid">
            {doc.info.points_enabled &&
              g.points_policy === 'COMPLETE_GROUP' && (
                <label>
                  서브태스크 배점
                  <input
                    aria-label={`${key} 서브태스크 배점`}
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={groupPoints(tests, key)}
                    disabled={!editable || !groupTests(tests, key).length}
                    onChange={(e) => {
                      const points = Number(e.target.value);
                      mutate((d) => {
                        allocateGroupPoints(
                          d.testsets[testset].tests,
                          key,
                          points,
                        );
                      });
                    }}
                  />
                  <small>
                    {groupTests(tests, key).length
                      ? `${groupTests(tests, key).length}개 테스트 전체 통과 시 획득`
                      : '테스트 목록에서 이 그룹에 테스트를 먼저 배정하세요.'}
                  </small>
                </label>
              )}
            <label>
              점수 정책
              <Select
                value={g.points_policy}
                disabled={!editable}
                onChange={(e) =>
                  mutate((d) => {
                    d.testsets[testset].groups[key].points_policy = e.target
                      .value as 'COMPLETE_GROUP' | 'EACH_TEST';
                  })
                }
              >
                <option value="COMPLETE_GROUP">그룹 전체 통과</option>
                <option value="EACH_TEST">테스트별 점수</option>
              </Select>
            </label>
            <label>
              피드백
              <Select
                value={g.feedback_policy}
                disabled={!editable}
                onChange={(e) =>
                  mutate((d) => {
                    d.testsets[testset].groups[key].feedback_policy = e.target
                      .value as 'NONE' | 'POINTS' | 'ICPC' | 'COMPLETE';
                  })
                }
              >
                {['NONE', 'POINTS', 'ICPC', 'COMPLETE'].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </Select>
            </label>
            <label>
              의존 그룹
              <input
                value={g.dependencies.join(', ')}
                disabled={!editable}
                onChange={(e) =>
                  mutate((d) => {
                    d.testsets[testset].groups[key].dependencies =
                      e.target.value
                        .split(',')
                        .map((n) => n.trim())
                        .filter(Boolean);
                  })
                }
                placeholder="subtask-1, subtask-2"
              />
            </label>
            <button
              className="button danger"
              disabled={!editable}
              onClick={() =>
                mutate((d) => {
                  delete d.testsets[testset].groups[key];
                  for (const source of Object.values(d.solutions)) {
                    if (source.group_tags?.[testset]) {
                      delete source.group_tags[testset][key];
                      if (!Object.keys(source.group_tags[testset]).length)
                        delete source.group_tags[testset];
                    }
                    if (!d.testsets[key]) delete source.extra_tags[key];
                  }
                  for (const test of Object.values(d.testsets[testset].tests))
                    if (test.group === key) test.group = '';
                  for (const group of Object.values(d.testsets[testset].groups))
                    group.dependencies = group.dependencies.filter(
                      (n) => n !== key,
                    );
                })
              }
            >
              그룹 제거
            </button>
          </div>
        </div>
      ))}
    </Modal>
  );
}
