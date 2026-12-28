import TrashDialog, { type TrashTarget } from './TrashDialog';
import './ProblemTrash.css';
import Pagination from '../components/Pagination';
import type { Page } from '../lib/pagination';
import Select from '../components/Select';
import { FileDropZone } from '../components/FileDropZone';
import { permissionsOf } from '../lib/permissions';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError, bytes, patch, post, put, time } from '../lib/api';
import { useAuth } from '../lib/authContext';
import { accountHandleLabel } from '../lib/accountLabel';
import type { Problem, Folder } from '../lib/types';
import { folderPath, folderDescendants } from '../lib/organization';
import { Badge, Empty, Icon, Modal, Notice } from '../components/ui';
import PackageImportSummary, {
  type ImportReport,
} from '../components/PackageImportSummary';
import PackageJudgeCompatibility from '../components/PackageJudgeCompatibility';
import { languageChangeKey } from '../lib/importCompatibility';
import {
  FolderInvitations,
  NewSharedFolder,
  SharedFolderMembers,
} from '../components/SharedFolders';
import type { SharedFolderTab } from '../components/SharedFolders';
import SharedFolderOverview from '../components/SharedFolderOverview';
import SharedFolderHistory from '../components/SharedFolderHistory';
import FolderPackageExport from '../components/FolderPackageExport';
import {
  folderRoles,
  shareScopeChanges,
  canEditFolder,
  canOrganizeProblem,
  folderDestinations,
} from '../lib/sharedFolders';

type CatalogPage = Page<Problem> & {
  navigation: { total: number; folders: Record<string, number> };
};
const emptyCatalog: CatalogPage = {
  items: [],
  total: 0,
  page: 1,
  page_size: 20,
  pages: 1,
  navigation: { total: 0, folders: {} },
};

export default function Problems() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const location = params.get('folder') || 'all';
  const folderId = location === 'all' || location === 'root' ? null : location;
  const [catalog, setCatalog] = useState<CatalogPage>(emptyCatalog);
  const rows = catalog.items;
  const [folders, setFolders] = useState<Folder[]>([]);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const pageKey = `${location}/${filter}/${search}`;
  const [pageSelection, setPageSelection] = useState({ key: '', page: 1 });
  const page = pageSelection.key === pageKey ? pageSelection.page : 1;
  const [hideTags, setHideTags] = useState(() => {
    try {
      return (
        window.localStorage.getItem('zoj-editor.hide-problem-tags') !== 'false'
      );
    } catch {
      return true;
    }
  });
  const [fetching, setLoading] = useState(true);
  const [loadedKey, setLoadedKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [create, setCreate] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const [moveIds, setMoveIds] = useState<string[] | null>(null);
  const [folderEdit, setFolderEdit] = useState<Folder | 'new' | null>(null);
  const [trash, setTrash] = useState<TrashTarget | null>(null);
  const [deleting, setDeleting] = useState<Folder | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const requestKey = `${pageKey}/${page}/${refreshTick}`;
  const loading =
    fetching || loadedKey !== requestKey || query.trim() !== search;
  const [newShared, setNewShared] = useState(false);
  const [sharing, setSharing] = useState<SharedFolderTab | null>(null);
  const [shareMove, setShareMove] = useState<{
    ids: string[];
    destination: string | null;
  } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  function refresh() {
    setLoading(true);
    setSelection([]);
    setRefreshTick((t) => t + 1);
    return Promise.resolve();
  }
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const parameters = new URLSearchParams({
      location,
      scope: filter === 'mine' || filter === 'shared' ? filter : 'all',
      deleted: String(filter === 'deleted'),
      q: search,
      page: String(page),
      page_size: '20',
    });
    Promise.all([
      api<CatalogPage>(`/problems/catalog?${parameters}`, {
        signal: controller.signal,
      }),
      api<Folder[]>('/folders', { signal: controller.signal }),
    ])
      .then(([problems, tree]) => {
        if (active) {
          setCatalog(problems);
          setFolders(tree);
          setSelection([]);
          setError('');
        }
      })
      .catch((e) => {
        if (active && !controller.signal.aborted) {
          setError(e.message);
          setCatalog(emptyCatalog);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setLoadedKey(requestKey);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [location, filter, search, page, requestKey]);
  const path = folderPath(folders, folderId);
  const current = folders.find((f) => f.id === folderId);
  const creatable = current?.can_create !== false && (!folderId || !!current);
  const importFromLink = params.get('action') === 'import';
  const writable = canEditFolder(current) && (!folderId || !!current);
  const sharedRoot = current?.workspace_id
    ? folders.find((f) => f.id === current.workspace_id)
    : undefined;
  const showHistory = !!sharedRoot && params.get('view') === 'revisions';
  const visible = rows;
  const paging = {
    ...catalog,
    onPageChange: (next: number) => {
      setPageSelection({ key: pageKey, page: next });
      setSelection([]);
    },
  };
  const inTrash = filter === 'deleted';
  const selectable = paging.items.filter((p) =>
    p.deleted ? p.role === 'OWNER' : canOrganizeProblem(p),
  );
  const children = folders.filter((f) => f.parent_id === folderId);
  function chooseFolder(id: string) {
    setParams(id === 'all' ? {} : { folder: id });
    setQuery('');
    setSelection([]);
    setFolderMenuOpen(false);
  }
  async function move(
    ids: string[],
    destination: string | null,
    confirmed = false,
  ) {
    if (busy) return;
    if (
      !confirmed &&
      shareScopeChanges(
        rows,
        ids,
        folders.find((f) => f.id === destination),
      )
    ) {
      setShareMove({ ids, destination });
      setMoveIds(null);
      setError('');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await post('/folders/move-problems', {
        problem_ids: ids,
        folder_id: destination,
        share_confirmed: confirmed,
      });
      setMoveIds(null);
      setShareMove(null);
      setMessage(
        `${ids.length}개 문제를 ${
          destination
            ? folderPath(folders, destination)
                .map((f) => f.name)
                .join(' / ')
            : '분류되지 않은 문제'
        }로 옮겼습니다.`,
      );
      await refresh();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'share_confirmation_required') {
        setShareMove({ ids, destination });
        setMoveIds(null);
        setError('');
      } else setError((e as Error).message);
    } finally {
      setBusy(false);
      setDragging(null);
    }
  }
  function drop(event: React.DragEvent, destination: string | null) {
    event.preventDefault();
    const id = event.dataTransfer.getData('application/x-zoj-problem');
    if (id && rows.some((p) => p.id === id && !p.deleted))
      void move(selection.includes(id) ? selection : [id], destination);
  }
  function tree(
    parent: string | null,
    depth = 0,
    shared = false,
  ): React.ReactNode {
    return folders
      .filter(
        (f) =>
          f.parent_id === parent &&
          (parent !== null || !!f.workspace_id === shared),
      )
      .map((f) => (
        <div key={f.id}>
          <button
            className={`folder-nav-item ${location === f.id ? 'selected' : ''}`}
            style={{ paddingLeft: 14 + depth * 16 }}
            onClick={() => chooseFolder(f.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => drop(e, f.id)}
          >
            <Icon name="folder" size={17} />
            <span>
              <span translate="no">{f.name}</span>
              {!parent && f.workspace_role && (
                <small className="folder-role-label">
                  {folderRoles[f.workspace_role]}
                </small>
              )}
            </span>
            <small>{catalog.navigation.folders[f.id] || 0}</small>
          </button>
          {tree(f.id, depth + 1, shared)}
        </div>
      ));
  }
  return (
    <div className="page-container problem-library">
      <div className="page-heading">
        <div>
          <span className="eyebrow">ZOJ EDITOR</span>
          <h1>내 문제</h1>
          <p>문제 제작부터 검증, 대회 등록까지 한곳에서 관리하세요.</p>
        </div>
        <div className="actions">
          {user?.is_service_master === true && (
            <Link className="button" to="/service-master/problems">
              제작 현황
            </Link>
          )}
          <Link className="button" to="/problems/zoj-transfer">
            대회 등록 및 업데이트
          </Link>
          <button
            className="button"
            disabled={!creatable}
            onClick={() => setImporting(true)}
          >
            <Icon name="upload" />
            패키지 가져오기
          </button>
          <button
            className="button primary"
            disabled={!creatable}
            onClick={() => setCreate(true)}
          >
            <Icon name="plus" />새 문제
          </button>
        </div>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}
      <FolderInvitations
        refreshTick={refreshTick}
        onAccepted={(id) => {
          chooseFolder(id);
          void refresh();
        }}
      />
      <button
        type="button"
        className="button library-folder-toggle"
        aria-expanded={folderMenuOpen}
        aria-controls="problem-folder-navigation"
        onClick={() => setFolderMenuOpen((open) => !open)}
      >
        <Icon name="folder" size={17} />
        <span>폴더 탐색</span>
        <Icon name="down" size={16} />
      </button>
      <div className="project-layout">
        <aside
          className={`card folder-sidebar ${dragging ? 'accepts-drop' : ''}`}
          id="problem-folder-navigation"
          data-expanded={folderMenuOpen}
          aria-label="내 프로젝트 폴더"
        >
          <div className="folder-sidebar-heading">
            <strong>내 폴더</strong>
            <button
              className="icon-button"
              aria-label="새 폴더 만들기"
              onClick={() => {
                chooseFolder('root');
                setFolderEdit('new');
              }}
            >
              <Icon name="plus" />
            </button>
          </div>
          <button
            className={`folder-nav-item ${location === 'all' ? 'selected' : ''}`}
            onClick={() => chooseFolder('all')}
          >
            <Icon name="box" size={17} />
            전체 문제<small>{catalog.navigation.total}</small>
          </button>
          <button
            className={`folder-nav-item ${location === 'root' ? 'selected' : ''}`}
            onClick={() => chooseFolder('root')}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => drop(e, null)}
          >
            <Icon name="folder" size={17} />
            <span>분류되지 않은 문제</span>
          </button>
          <div className="folder-tree">{tree(null)}</div>
          <p className="folder-hint">개인 폴더 정리는 나에게만 적용됩니다.</p>
          <div className="folder-sidebar-heading shared-sidebar-heading">
            <strong>공유 작업 폴더</strong>
            <button
              className="icon-button"
              aria-label="공유 작업 폴더 만들기"
              onClick={() => setNewShared(true)}
            >
              <Icon name="plus" />
            </button>
          </div>
          <div className="folder-tree">{tree(null, 0, true)}</div>
          {!folders.some((f) => f.workspace_id) && (
            <p className="folder-hint">
              팀 폴더에서 구성원과 문제별 접근 권한을 관리합니다.
            </p>
          )}
          <p className="folder-hint">
            공유 폴더의 문제 이동과 정리는 구성원 모두에게 적용됩니다.
          </p>
        </aside>
        <div className="project-content">
          <div className="folder-heading">
            <nav className="folder-breadcrumb" aria-label="폴더 경로">
              <button onClick={() => chooseFolder('all')}>전체 문제</button>
              {location === 'root' && <span> / 분류되지 않은 문제</span>}
              {path.map((f) => (
                <span key={f.id}>
                  {' '}
                  /{' '}
                  <button
                    onClick={() => chooseFolder(f.id)}
                    translate="no"
                    aria-current={f.id === folderId ? 'page' : undefined}
                  >
                    {f.name}
                  </button>
                </span>
              ))}
              <span className="folder-problem-count">
                {catalog.total}개 문제
              </span>
            </nav>
            <div className="actions">
              {current && filter !== 'deleted' && (
                <button
                  className="button small"
                  onClick={() =>
                    setParams((previous) => {
                      const next = new URLSearchParams(previous);
                      next.set('action', 'export');
                      next.delete('export');
                      return next;
                    })
                  }
                >
                  <Icon name="download" size={15} />
                  패키지 일괄 다운로드
                </button>
              )}
              <button
                className="button small"
                disabled={!writable}
                onClick={() => setFolderEdit('new')}
              >
                <Icon name="plus" size={15} />
                폴더 만들기
              </button>
              {current && writable && (
                <>
                  <button
                    className="text-button"
                    disabled={
                      current.id === current.workspace_id && !current.can_manage
                    }
                    onClick={() => setFolderEdit(current)}
                  >
                    폴더 편집
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`${current.name} 폴더 삭제`}
                    disabled={
                      current.id === current.workspace_id &&
                      current.workspace_role !== 'OWNER'
                    }
                    onClick={() => setDeleting(current)}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
          {sharedRoot && (
            <SharedFolderOverview
              key={sharedRoot.id}
              folder={sharedRoot}
              nested={current?.id !== sharedRoot.id}
              refreshTick={refreshTick}
              onOpen={setSharing}
            />
          )}
          {sharedRoot && (
            <div
              className="segmented folder-history-tabs"
              aria-label="팀 폴더 화면"
            >
              <button
                aria-pressed={!showHistory}
                className={!showHistory ? 'selected' : ''}
                onClick={() => setParams({ folder: folderId! })}
              >
                문제 목록
              </button>
              <button
                aria-pressed={showHistory}
                className={showHistory ? 'selected' : ''}
                onClick={() =>
                  setParams({ folder: folderId!, view: 'revisions' })
                }
              >
                리비전
              </button>
            </div>
          )}
          {showHistory && folderId ? (
            <SharedFolderHistory
              key={`history-${folderId}`}
              folderId={folderId}
            />
          ) : (
            <>
              {folderId && !current && !loading && (
                <Notice>
                  접근할 수 없거나 삭제된 폴더입니다. 전체 문제에서 다시
                  선택하세요.
                </Notice>
              )}
              {!query && filter !== 'deleted' && children.length > 0 && (
                <div className="folder-grid">
                  {children.map((f) => (
                    <button
                      className="folder-tile"
                      key={f.id}
                      onClick={() => chooseFolder(f.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => drop(e, f.id)}
                    >
                      <Icon name="folder" size={24} />
                      <span>
                        <strong translate="no">{f.name}</strong>
                        <small>
                          {catalog.navigation.folders[f.id] || 0}개 문제
                        </small>
                      </span>
                      <Icon name="arrow" size={16} />
                    </button>
                  ))}
                </div>
              )}
              <div className="problem-toolbar">
                <div className="segmented" aria-label="문제 분류">
                  {[
                    ['all', '모두'],
                    ['mine', '내 문제'],
                    ['shared', '공유받음'],
                    ['deleted', '휴지통'],
                  ].map(([key, label]) => (
                    <button
                      aria-pressed={filter === key}
                      className={filter === key ? 'selected' : ''}
                      key={key}
                      onClick={() => {
                        setFilter(key);
                        setSelection([]);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="problem-view-tools">
                  <label className="search-field">
                    <Icon name="search" />
                    <input
                      aria-label="문제 검색"
                      placeholder="모든 폴더에서 검색"
                      maxLength={200}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={hideTags}
                      onChange={(e) => {
                        const hidden = e.target.checked;
                        setHideTags(hidden);
                        try {
                          window.localStorage.setItem(
                            'zoj-editor.hide-problem-tags',
                            String(hidden),
                          );
                        } catch {
                          // The current view still works when storage is disabled.
                        }
                      }}
                    />
                    태그 숨기기
                  </label>
                  <button
                    className="text-button"
                    onClick={() => void refresh()}
                  >
                    새로고침
                  </button>
                </div>
              </div>
              <section className="card problem-list" data-trash={inTrash}>
                {inTrash && !loading && selectable.length > 0 && (
                  <div className="list-caption trash-actions">
                    <strong>
                      {selection.length
                        ? selection.length + '개 선택'
                        : '내가 소유한 문제만 영구 삭제할 수 있습니다.'}
                    </strong>
                    {selection.length > 0 ? (
                      <button
                        className="button small trash-delete"
                        disabled={busy}
                        onClick={() => setTrash({ ids: selection })}
                      >
                        <Icon name="trash" size={15} />
                        선택 삭제
                      </button>
                    ) : (
                      <button
                        className="button small trash-delete"
                        disabled={busy}
                        onClick={() => setTrash({ ids: null })}
                      >
                        <Icon name="trash" size={15} />
                        휴지통 비우기
                      </button>
                    )}
                  </div>
                )}
                {!inTrash && selection.length > 0 && (
                  <div className="list-caption">
                    <strong>{selection.length}개 선택</strong>
                    <button
                      className="button small"
                      disabled={busy}
                      onClick={() => setMoveIds(selection)}
                    >
                      <Icon name="folder" size={15} />
                      선택한 문제 이동
                    </button>
                  </div>
                )}
                {loading ? (
                  <div className="loading">문제를 불러오고 있습니다.</div>
                ) : visible.length ? (
                  <div className="table-scroll">
                    <table className="data-table problems-table">
                      <thead>
                        <tr>
                          <th className="check-cell">
                            <input
                              type="checkbox"
                              aria-label="표시된 문제 모두 선택"
                              disabled={!selectable.length || busy}
                              checked={
                                !!selectable.length &&
                                selectable.every((p) =>
                                  selection.includes(p.id),
                                )
                              }
                              onChange={(e) =>
                                setSelection(
                                  e.target.checked
                                    ? selectable.map((p) => p.id)
                                    : [],
                                )
                              }
                            />
                          </th>
                          <th>문제</th>
                          <th>소유자와 권한</th>
                          <th>리비전</th>
                          <th>마지막 수정</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {paging.items.map((p) => (
                          <tr
                            key={p.id}
                            draggable={
                              !p.deleted && !busy && canOrganizeProblem(p)
                            }
                            onDragStart={(e) => {
                              e.dataTransfer.setData(
                                'application/x-zoj-problem',
                                p.id,
                              );
                              e.dataTransfer.effectAllowed = 'move';
                              setDragging(p.id);
                            }}
                            onDragEnd={() => setDragging(null)}
                          >
                            <td className="check-cell">
                              <input
                                type="checkbox"
                                disabled={busy || !selectable.includes(p)}
                                aria-label={`${p.name} 선택`}
                                checked={selection.includes(p.id)}
                                onChange={(e) =>
                                  setSelection((ids) =>
                                    e.target.checked
                                      ? [...ids, p.id]
                                      : ids.filter((id) => id !== p.id),
                                  )
                                }
                              />
                            </td>
                            <td className="problem-name-cell">
                              {p.deleted ? (
                                <strong className="problem-title">
                                  {p.name}
                                </strong>
                              ) : (
                                <Link
                                  className="problem-title"
                                  to={`/problems/${p.id}/overview`}
                                >
                                  {p.name}
                                </Link>
                              )}
                              <div className="subtext" translate="no">
                                {p.slug}
                                {p.note && ` / ${p.note}`}
                              </div>
                              {(location === 'all' || query) && p.folder_id && (
                                <button
                                  className="problem-folder-link"
                                  translate="no"
                                  onClick={() => chooseFolder(p.folder_id!)}
                                >
                                  <Icon name="folder" size={12} />
                                  {folderPath(folders, p.folder_id)
                                    .map((f) => f.name)
                                    .join(' / ')}
                                </button>
                              )}
                              {!hideTags && p.tags.length > 0 && (
                                <div className="inline-tags">
                                  {p.tags.map((tag) => (
                                    <Badge key={tag}>{tag}</Badge>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td>
                              <div>{accountHandleLabel(p.owner)}</div>
                              <Badge
                                tone={p.role === 'OWNER' ? 'accent' : 'neutral'}
                              >
                                {p.role === 'OWNER'
                                  ? '소유자'
                                  : permissionsOf(p).length
                                    ? '기능별 권한'
                                    : '읽기 전용'}
                              </Badge>
                            </td>
                            <td>
                              <div className="revision-cell">
                                <Icon name="branch" size={14} />r{p.revision}
                              </div>
                              {p.modified && (
                                <div className="subtext amber">
                                  작업 사본 변경됨
                                </div>
                              )}
                            </td>
                            <td className="subtext">{time(p.updated_at)}</td>
                            <td className="problem-actions-cell">
                              {p.deleted ? (
                                p.role === 'OWNER' && (
                                  <div className="actions">
                                    <button
                                      className="button small"
                                      disabled={busy}
                                      onClick={() => {
                                        setBusy(true);
                                        void patch(
                                          `/problems/${p.id}/deleted`,
                                          { deleted: false },
                                        )
                                          .then(refresh)
                                          .catch((e) => setError(e.message))
                                          .finally(() => setBusy(false));
                                      }}
                                    >
                                      복원
                                    </button>
                                    <button
                                      className="button small trash-delete"
                                      disabled={busy}
                                      aria-label={p.name + ' 영구 삭제'}
                                      onClick={() =>
                                        setTrash({ ids: [p.id], name: p.name })
                                      }
                                    >
                                      영구 삭제
                                    </button>
                                  </div>
                                )
                              ) : (
                                <div className="actions">
                                  <button
                                    className="icon-button"
                                    disabled={!canOrganizeProblem(p)}
                                    aria-label={`${p.name} 폴더 이동`}
                                    onClick={() => setMoveIds([p.id])}
                                  >
                                    <Icon name="folder" size={17} />
                                  </button>
                                  <Link
                                    className="icon-button"
                                    aria-label={`${p.name} 열기`}
                                    to={`/problems/${p.id}/overview`}
                                  >
                                    <Icon name="arrow" />
                                  </Link>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty
                    title={
                      inTrash && !query
                        ? '휴지통이 비어 있습니다.'
                        : query
                          ? '검색 결과가 없습니다.'
                          : '이 폴더에 아직 문제가 없습니다.'
                    }
                    description={
                      inTrash
                        ? query
                          ? '다른 검색어를 입력해 보세요.'
                          : '휴지통으로 옮긴 문제가 여기에 표시됩니다.'
                        : creatable
                          ? '새 문제를 만들거나 다른 폴더의 문제를 옮겨 보세요.'
                          : '이 폴더의 자료를 열람할 수 있습니다. 문제 추가 권한은 폴더 구성원 설정에서 변경합니다.'
                    }
                    action={
                      filter !== 'deleted' &&
                      !query &&
                      creatable && (
                        <button
                          className="button primary"
                          onClick={() => setCreate(true)}
                        >
                          <Icon name="plus" />새 문제 만들기
                        </button>
                      )
                    }
                  />
                )}
                {!loading && <Pagination {...paging} label="문제 목록" />}
              </section>
            </>
          )}
        </div>
      </div>
      {current &&
        user &&
        (params.get('action') === 'export' || params.has('export')) && (
          <FolderPackageExport
            key={`${user.id}/${current.id}`}
            folder={current}
            exportId={params.get('export')}
            onSelect={(id) =>
              setParams((previous) => {
                const next = new URLSearchParams(previous);
                next.set('action', 'export');
                if (id) next.set('export', id);
                else next.delete('export');
                return next;
              })
            }
            onClose={() =>
              setParams((previous) => {
                const next = new URLSearchParams(previous);
                if (next.get('action') === 'export') next.delete('action');
                next.delete('export');
                return next;
              })
            }
          />
        )}
      {newShared && (
        <NewSharedFolder
          onClose={() => setNewShared(false)}
          onCreated={(id) => {
            setNewShared(false);
            chooseFolder(id);
            void refresh();
          }}
        />
      )}
      {sharing && sharedRoot && (
        <SharedFolderMembers
          key={`${sharedRoot.id}-${sharing}`}
          folder={sharedRoot}
          initialTab={sharing}
          onClose={() => setSharing(null)}
          onChanged={() => void refresh()}
          onLeft={() => {
            setSharing(null);
            chooseFolder('all');
            void refresh();
          }}
        />
      )}
      {shareMove && (
        <Modal
          title="공유 범위를 바꾸어 이동할까요?"
          onClose={() => {
            if (!busy) setShareMove(null);
          }}
          footer={
            <>
              <button
                className="button"
                disabled={busy}
                onClick={() => setShareMove(null)}
              >
                취소
              </button>
              <button
                className="button primary"
                disabled={busy}
                onClick={() =>
                  void move(shareMove.ids, shareMove.destination, true)
                }
              >
                {busy ? '옮기는 중…' : '공유 범위 확인 · 이동'}
              </button>
            </>
          }
        >
          <p>
            <strong>{shareMove.ids.length}개 문제</strong>를{' '}
            <strong>
              {shareMove.destination
                ? folderPath(folders, shareMove.destination)
                    .map((f) => f.name)
                    .join(' / ')
                : '개인 영역'}
            </strong>
            으로 옮깁니다.
          </p>
          <p>
            새 공유 폴더의 모든 구성원이 문제 자료에 접근하게 됩니다. 이전 공유
            폴더를 통한 접근은 해제되며 문제별 직접 공유와 원래 소유권은
            유지됩니다.
          </p>
          <Notice>
            공유 범위를 바꾸는 이동은 문제 소유자만 할 수 있습니다.
          </Notice>
          {error && <Notice tone="error">{error}</Notice>}
        </Modal>
      )}
      {create && (
        <CreateProblem
          folderId={folderId}
          onClose={() => setCreate(false)}
          onCreated={(id) => navigate(`/problems/${id}/overview`)}
        />
      )}
      {(importing || (importFromLink && creatable)) && (
        <ImportProblem
          folderId={folderId}
          onClose={() => {
            setImporting(false);
            if (importFromLink) {
              const next = new URLSearchParams(params);
              next.delete('action');
              setParams(next, { replace: true });
            }
            void refresh();
          }}
          onCreated={(id) => navigate(`/problems/${id}/overview`)}
        />
      )}
      {moveIds && (
        <MoveModal
          folders={folders}
          initial={folderId}
          busy={busy}
          error={error}
          count={moveIds.length}
          onClose={() => setMoveIds(null)}
          onMove={(id) => void move(moveIds, id)}
        />
      )}
      {folderEdit && (
        <FolderModal
          folders={folders}
          folder={folderEdit === 'new' ? null : folderEdit}
          parent={folderId}
          onClose={() => setFolderEdit(null)}
          onSaved={() => {
            setFolderEdit(null);
            void refresh();
          }}
        />
      )}
      {trash && (
        <TrashDialog
          target={trash}
          onClose={() => setTrash(null)}
          onDeleted={(count) => {
            setTrash(null);
            setMessage(
              '문제 ' + count.toLocaleString() + '개를 영구 삭제했습니다.',
            );
            if (trash.ids === null || count === paging.items.length) {
              setPageSelection({
                key: pageKey,
                page: trash.ids === null ? 1 : Math.max(1, page - 1),
              });
            }
            void refresh();
          }}
        />
      )}
      {deleting && (
        <Modal
          title="폴더 삭제"
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button className="button" onClick={() => setDeleting(null)}>
                취소
              </button>
              <button
                className="button danger"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void api(`/folders/${deleting.id}`, { method: 'DELETE' })
                    .then(() => {
                      chooseFolder(deleting.parent_id || 'root');
                      setDeleting(null);
                      return refresh();
                    })
                    .catch((e) => setError(e.message))
                    .finally(() => setBusy(false));
                }}
              >
                폴더 삭제
              </button>
            </>
          }
        >
          <p>
            <strong translate="no">{deleting.name}</strong> 폴더를 삭제합니다.{' '}
            {deleting.id === deleting.workspace_id
              ? '공유 작업 폴더는 모든 하위 폴더와 문제(휴지통 포함)를 옮겨 비운 뒤 소유자만 삭제할 수 있습니다.'
              : '문제와 하위 폴더는 상위 위치로 옮겨지며, 문제 자체는 삭제되지 않습니다.'}
          </p>
          {error && <Notice tone="error">{error}</Notice>}
        </Modal>
      )}
    </div>
  );
}
function FolderOptions({
  folders,
  exclude,
}: {
  folders: Folder[];
  exclude?: string;
}) {
  const excluded = exclude
    ? folderDescendants(folders, exclude)
    : new Set<string>();
  return (
    <>
      {folders
        .filter((f) => !excluded.has(f.id))
        .map((f) => (
          <option key={f.id} value={f.id}>
            {folderPath(folders, f.id)
              .map((p) => p.name)
              .join(' / ')}
          </option>
        ))}
    </>
  );
}
function MoveModal({
  folders,
  initial,
  busy,
  error,
  count,
  onClose,
  onMove,
}: {
  folders: Folder[];
  initial: string | null;
  busy: boolean;
  error: string;
  count: number;
  onClose: () => void;
  onMove: (id: string | null) => void;
}) {
  const [destination, setDestination] = useState(initial || '');
  return (
    <Modal
      title={`${count}개 문제 이동`}
      onClose={onClose}
      footer={
        <>
          <button className="button" disabled={busy} onClick={onClose}>
            취소
          </button>
          <button
            className="button primary"
            disabled={busy}
            onClick={() => onMove(destination || null)}
          >
            {busy ? '옮기는 중…' : '여기로 이동'}
          </button>
        </>
      }
    >
      <label>
        이동할 폴더
        <Select
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
        >
          <option value="">분류되지 않은 문제</option>
          <FolderOptions folders={folderDestinations(folders)} />
        </Select>
      </label>
      <p className="muted">
        문제 주소와 작업 사본은 유지됩니다. 공유 폴더 안의 이동은 구성원
        모두에게 적용되며, 공유 범위가 바뀌면 다음 단계에서 확인합니다.
      </p>
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}
function FolderModal({
  folders,
  folder,
  parent,
  onClose,
  onSaved,
}: {
  folders: Folder[];
  folder: Folder | null;
  parent: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(folder?.name || '');
  const [destination, setDestination] = useState(
    folder?.parent_id || (!folder ? parent : null) || '',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    setBusy(true);
    try {
      const values = { name, parent_id: destination || null };
      if (folder) await put(`/folders/${folder.id}`, values);
      else await post('/folders', values);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={folder ? '폴더 편집' : '새 폴더 만들기'}
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            취소
          </button>
          <button
            className="button primary"
            disabled={busy || !name.trim()}
            onClick={() => void save()}
          >
            {folder ? '저장' : '폴더 만들기'}
          </button>
        </>
      }
    >
      <label>
        폴더 이름
        <input
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          placeholder="예: 2026 대회"
        />
      </label>
      <label>
        상위 폴더
        <Select
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
        >
          {(!folder?.workspace_id || folder.id === folder.workspace_id) && (
            <option value="">최상위</option>
          )}
          <FolderOptions
            folders={
              folder?.id === folder?.workspace_id && folder
                ? []
                : folderDestinations(folders, folder)
            }
            exclude={folder?.id}
          />
        </Select>
      </label>
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}
function CreateProblem({
  onClose,
  onCreated,
  folderId,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
  folderId: string | null;
}) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      const p = await post<Problem>('/problems', {
        name,
        slug,
        folder_id: folderId,
      });
      onCreated(p.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="새 문제 만들기"
      onClose={onClose}
      footer={
        <>
          <button className="button" onClick={onClose}>
            취소
          </button>
          <button
            className="button primary"
            disabled={busy || !name || !slug}
            onClick={() => void submit()}
          >
            문제 만들기
          </button>
        </>
      }
    >
      <p className="muted">
        빈 작업 사본을 만들고 필요한 자료를 차례로 추가합니다.
      </p>
      <label>
        문제 이름
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="예: 두 수의 합"
          maxLength={200}
        />
      </label>
      <label>
        문제 식별자
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="a-plus-b"
          pattern="[a-z][a-z0-9-]{1,63}"
        />
        <small>영문 소문자·숫자·하이픈으로 지정하세요.</small>
      </label>
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}
function packageSize(value: number) {
  return value >= 1024 ** 3 ? `${value / 1024 ** 3}GiB` : bytes(value);
}
function ImportProblem({
  onClose,
  onCreated,
  folderId,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
  folderId: string | null;
}) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [limits, setLimits] = useState<{
    archive_bytes: number;
    entry_bytes: number;
    uncompressed_bytes: number;
  } | null>(null);
  const [imported, setImported] = useState<{
    id: string;
    document_hash?: string;
    import_report?: ImportReport;
  } | null>(null);
  const [languageSelection, setLanguageSelection] = useState<string[]>([]);
  const compatibility = imported?.import_report?.zoj_compatibility;
  const needsCompatibility = Boolean(compatibility?.changes.length);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api<{
      archive_bytes: number;
      entry_bytes: number;
      uncompressed_bytes: number;
    }>('/imports/limits')
      .then((value) => {
        if (active) setLimits(value);
      })
      .catch(() => {
        if (active)
          setError(
            '패키지 업로드 한도를 불러오지 못했습니다. 창을 다시 열어 주세요.',
          );
      });
    return () => {
      active = false;
    };
  }, []);
  async function submit() {
    if (!file || !limits || file.size > limits.archive_bytes) return;
    setBusy(true);
    setError('');
    try {
      const result = await api<{
        id: string;
        document_hash?: string;
        import_report?: ImportReport;
      }>(
        `/imports?name=${encodeURIComponent(name)}&slug=${encodeURIComponent(slug)}${folderId ? `&folder_id=${folderId}` : ''}`,
        { method: 'POST', body: file },
      );
      setImported(result);
      setLanguageSelection(
        (result.import_report?.zoj_compatibility?.changes || [])
          .filter((row) => row.to_language)
          .map((row) => languageChangeKey(row.kind, row.name)),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function applyLanguages() {
    if (!imported?.document_hash || !compatibility || !languageSelection.length)
      return;
    setBusy(true);
    setError('');
    try {
      await api(`/problems/${imported.id}/import-language-settings`, {
        method: 'POST',
        body: JSON.stringify({
          document_hash: imported.document_hash,
          changes: compatibility.changes
            .filter(
              (row) =>
                row.to_language &&
                languageSelection.includes(
                  languageChangeKey(row.kind, row.name),
                ),
            )
            .map((row) => ({
              kind: row.kind,
              name: row.name,
              language: row.to_language,
            })),
        }),
      });
      onCreated(imported.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      wide={needsCompatibility}
      title={
        needsCompatibility
          ? 'ZOJ 채점기 호환성 맞추기'
          : imported
            ? '문제 가져오기 완료'
            : '문제 패키지 가져오기'
      }
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        imported ? (
          <>
            <button className="button" disabled={busy} onClick={onClose}>
              목록으로
            </button>
            <button
              className={needsCompatibility ? 'button' : 'button primary'}
              disabled={busy}
              onClick={() => onCreated(imported.id)}
            >
              {needsCompatibility ? '현재 언어로 열기' : '문제 열기'}
            </button>
            {needsCompatibility && (
              <button
                className="button primary"
                disabled={
                  busy || !languageSelection.length || !imported.document_hash
                }
                onClick={() => void applyLanguages()}
              >
                {busy
                  ? '설정 적용 중…'
                  : `선택한 ${languageSelection.length}개 적용 후 열기`}
              </button>
            )}
          </>
        ) : (
          <>
            <button className="button" disabled={busy} onClick={onClose}>
              취소
            </button>
            <button
              className="button primary"
              disabled={
                busy ||
                !file ||
                !name ||
                !slug ||
                !limits ||
                file.size > limits.archive_bytes
              }
              onClick={() => void submit()}
            >
              {busy ? '가져오는 중…' : '문제 등록'}
            </button>
          </>
        )
      }
    >
      {imported ? (
        <>
          {needsCompatibility && compatibility && (
            <PackageJudgeCompatibility
              plan={compatibility}
              selected={languageSelection}
              onChange={setLanguageSelection}
              busy={busy}
            />
          )}
          {imported.import_report ? (
            <PackageImportSummary report={imported.import_report} />
          ) : (
            <p>문제를 가져왔습니다. 문제 열기를 눌러 자료를 확인하세요.</p>
          )}
          {error && <Notice tone="error">{error}</Notice>}
        </>
      ) : (
        <>
          <p className="muted">
            Editor 패키지 또는 problem.xml과 생성된 테스트가 포함된 Polygon
            Linux ZIP을 올리세요.
          </p>
          <label>
            문제 이름
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            문제 식별자
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="a-plus-b"
            />
          </label>
          <FileDropZone
            showSelection={false}
            accept=".zip"
            disabled={busy}
            onFiles={(files) => {
              setFile(files[0]);
              setError('');
            }}
            label={file?.name || 'ZIP 파일을 끌어 놓으세요'}
            hint={
              file
                ? `${bytes(file.size)} · 문제 등록을 눌러야 가져옵니다.`
                : '파일을 선택한 뒤 내용을 확인하고 문제를 등록하세요.'
            }
          >
            <label className={`button ${busy ? 'disabled' : ''}`}>
              <Icon name="upload" />
              ZIP 파일 선택
              <input
                aria-label="문제 패키지 ZIP 파일 선택"
                className="sr-only"
                type="file"
                accept=".zip"
                disabled={busy}
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  setError('');
                  e.target.value = '';
                }}
              />
            </label>
            <small>
              {limits
                ? `ZIP 최대 ${packageSize(limits.archive_bytes)} · 파일당 ${packageSize(limits.entry_bytes)}`
                : '업로드 한도 확인 중…'}
            </small>
          </FileDropZone>
          {file && limits && file.size > limits.archive_bytes && (
            <Notice tone="error">
              ZIP 파일은 {packageSize(limits.archive_bytes)} 이하여야 합니다.
            </Notice>
          )}
          {error && <Notice tone="error">{error}</Notice>}
        </>
      )}
    </Modal>
  );
}
