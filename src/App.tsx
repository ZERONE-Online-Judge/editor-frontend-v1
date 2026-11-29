import ZojTransfer from './pages/ZojTransfer';
import './ProductExperience.css';
import {
  createElement,
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
} from 'react';
import {
  createBrowserRouter,
  Link,
  Navigate,
  NavLink,
  Outlet,
  RouterProvider,
  useNavigate,
  useLocation,
  useNavigationType,
  useParams,
} from 'react-router-dom';
import { api, patch } from './lib/api';
import { securityUrl } from './lib/sharedLogin';
import { useAuth } from './lib/authContext';
import type { User } from './lib/types';
import { Empty, Icon, Modal, Notice } from './components/ui';
import Login from './pages/Login';
import AuthGuard from './components/AuthGuard';
import PasswordForm from './components/PasswordForm';
import SiteFooter from './components/SiteFooter';
import PasswordSetupGuidance from './components/PasswordSetupGuidance';
import EditorHome from './pages/EditorHome';
import { EditorContact, EditorHelp } from './pages/EditorHelp';
import Problems from './pages/Problems';
const ServiceMasterProblems = lazy(
  () => import('./pages/ServiceMasterProblems'),
);
const ProblemWorkspace = lazy(() => import('./pages/Workspace'));
function EditorHeaderLinks({
  showManagement,
  onNavigate,
}: {
  showManagement: boolean;
  onNavigate?: () => void;
}) {
  return (
    <>
      <li>
        <NavLink className="zoj-header__item" to="/" end onClick={onNavigate}>
          홈
        </NavLink>
      </li>
      <li>
        <NavLink
          className="zoj-header__item"
          to="/problems"
          onClick={onNavigate}
        >
          문제
        </NavLink>
      </li>
      {showManagement && (
        <li>
          <NavLink
            className="zoj-header__item"
            to="/service-master/problems"
            onClick={onNavigate}
          >
            제작 현황
          </NavLink>
        </li>
      )}
      <li>
        <NavLink className="zoj-header__item" to="/help" onClick={onNavigate}>
          도움말
        </NavLink>
      </li>
    </>
  );
}

function Layout() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef(pathname);
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const menuToggle = useRef<HTMLElement>(null);
  const closeMenu = () => {
    if (mobileMenu.current) mobileMenu.current.open = false;
  };
  useEffect(() => {
    if (previousPath.current !== pathname && navigationType !== 'POP' && !hash)
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    previousPath.current = pathname;
  }, [pathname, hash, navigationType]);
  const { user, setUser } = useAuth();
  const [profile, setProfile] = useState(false);
  const [authMode, setAuthMode] = useState<string | null>(null);
  const sharedAuth = authMode !== 'local';
  useEffect(() => {
    let active = true;
    api<{ mode: string }>('/auth/config')
      .then((config) => {
        if (active) setAuthMode(config.mode);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [name, setName] = useState(user?.display_name || '');
  const [handle, setHandle] = useState(user?.handle || '');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  async function saveProfile() {
    try {
      const result = await patch<User>('/auth/profile', {
        display_name: name,
        handle,
      });
      setUser(result);
      setProfile(false);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="editor-app">
      <header className="app-header zoj-header">
        <div className="zoj-header__inner">
          <details
            key={pathname}
            className="zoj-header__mobile-menu"
            ref={mobileMenu}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || !event.currentTarget.open) return;
              event.preventDefault();
              closeMenu();
              menuToggle.current?.focus();
            }}
          >
            <summary
              className="zoj-header__toggle"
              aria-label="메뉴"
              ref={menuToggle}
            >
              <Icon name="menu" size={20} />
            </summary>
            <nav className="zoj-header__mobile-nav" aria-label="주 메뉴">
              <ul>
                <EditorHeaderLinks
                  showManagement={user?.is_service_master === true}
                  onNavigate={closeMenu}
                />
              </ul>
            </nav>
          </details>
          <div className="zoj-header__brand">
            <a
              className="zoj-header__home"
              href="https://zoj.kr/"
              aria-label="ZOJ 홈"
            >
              <img
                className="zoj-header__mark"
                src="/assets/zoj-shared/v2/zoj-mark.png"
                alt=""
                width="32"
                height="32"
              />
              <span className="zoj-header__name">ZOJ</span>
            </a>
            <Link
              className="zoj-header__product"
              to="/"
              aria-label="ZOJ Editor 홈"
            >
              Editor
            </Link>
            <span className="zoj-header__description">문제 제작</span>
          </div>
          <nav className="zoj-header__nav" aria-label="주 메뉴">
            <ul>
              <EditorHeaderLinks
                showManagement={user?.is_service_master === true}
              />
            </ul>
          </nav>
          <div className="zoj-header__actions" onClick={closeMenu}>
            {createElement('zoj-service-links', { product: 'editor' })}
            {user ? (
              <>
                <button
                  className="account-button zoj-header__action"
                  aria-label={`내 정보 · 설정 (${user.display_name})`}
                  title={`${user.display_name} · 내 정보 · 설정`}
                  onClick={() => {
                    if (authMode === 'sso') {
                      window.location.assign(securityUrl('profile'));
                      return;
                    }
                    setName(user.display_name);
                    setHandle(user.handle);
                    setError('');
                    setProfile(true);
                  }}
                >
                  <span>{user.display_name.slice(0, 1).toUpperCase()}</span>
                  <strong className="zoj-header__action-label">
                    {user.display_name}
                  </strong>
                </button>
                <Link
                  className="zoj-header__action"
                  to="/logout"
                  aria-label="로그아웃"
                >
                  <Icon name="logout" />
                </Link>
              </>
            ) : (
              <Link
                className="zoj-header__action"
                to="/login"
                aria-label="로그인"
              >
                <Icon name="user" size={17} />
                <span className="zoj-header__action-label">로그인</span>
              </Link>
            )}
          </div>
        </div>
      </header>
      {user && authMode && authMode !== 'sso' && (
        <PasswordSetupGuidance
          key={user.id}
          onSetup={() => {
            setProfile(false);
            if (sharedAuth) window.location.assign(securityUrl('password'));
            else setPasswordOpen(true);
          }}
        />
      )}
      <main className="app-main">
        <Outlet />
      </main>
      <SiteFooter />
      {passwordOpen && (
        <Modal
          title="비밀번호 등록 · 변경"
          className="password-modal"
          onClose={() => {
            if (!passwordBusy) setPasswordOpen(false);
          }}
          footer={
            <button
              className="button"
              disabled={passwordBusy}
              onClick={() => setPasswordOpen(false)}
            >
              닫기
            </button>
          }
        >
          <PasswordForm
            mode="set"
            email={user?.email || ''}
            onBusyChange={setPasswordBusy}
            onDone={() => {
              setPasswordOpen(false);
              setUser(null);
              navigate('/login?password=changed');
            }}
          />
        </Modal>
      )}
      {profile && (
        <Modal
          title="내 정보 · 설정"
          onClose={() => setProfile(false)}
          footer={
            <>
              <button className="button" onClick={() => setProfile(false)}>
                취소
              </button>
              <button
                className="button primary"
                onClick={() => void saveProfile()}
              >
                저장
              </button>
            </>
          }
        >
          <label>
            표시 이름
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Editor 아이디
            <input value={handle} onChange={(e) => setHandle(e.target.value)} />
            <small>
              3~40자의 영문·숫자·하이픈·밑줄을 사용하세요. 협업자가 이 아이디로
              권한을 추가할 수 있습니다.
            </small>
          </label>
          <label>
            인증된 이메일
            <input value={user?.email || ''} disabled />
          </label>
          {error && <Notice tone="error">{error}</Notice>}
          <button
            className="account-security-card"
            type="button"
            onClick={() => {
              setProfile(false);
              if (sharedAuth) window.location.assign(securityUrl('password'));
              else setPasswordOpen(true);
            }}
          >
            <span className="account-security-icon" aria-hidden="true">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <rect x="5" y="10" width="14" height="11" rx="3" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
              </svg>
            </span>
            <span>
              <strong>비밀번호 관리</strong>
              <small>이메일 또는 패스키 인증 후 등록·변경</small>
            </span>
            <Icon name="arrow" />
          </button>
          {sharedAuth && (
            <a className="account-security-card" href={securityUrl('passkeys')}>
              <span className="account-security-icon" aria-hidden="true">
                <Icon name="shield" />
              </span>
              <span>
                <strong>패스키 관리</strong>
                <small>ZOJ와 에디터에서 사용할 패스키 추가·삭제</small>
              </span>
              <Icon name="arrow" />
            </a>
          )}
        </Modal>
      )}
    </div>
  );
}
function WorkspaceRoute() {
  const { problemId } = useParams();
  return (
    <Suspense
      fallback={<div className="loading">작업 공간을 불러오고 있습니다.</div>}
    >
      <ProblemWorkspace key={problemId} />
    </Suspense>
  );
}
function Logout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void logout()
      .then(() => {
        if (active) navigate('/login', { replace: true });
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [logout, navigate]);
  return (
    <div className="page-container">
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : (
        <div className="loading">로그아웃하고 있습니다.</div>
      )}
    </div>
  );
}
const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: (
      <div className="page-container">
        <h1>화면을 불러오지 못했습니다.</h1>
        <Link to="/problems">문제 목록으로 이동</Link>
      </div>
    ),
    children: [
      { path: '/', element: <EditorHome /> },
      { path: '/login', element: <Login /> },
      { path: '/logout', element: <Logout /> },
      { path: '/help', element: <EditorHelp /> },
      { path: '/help/contact', element: <EditorContact /> },
      {
        element: <AuthGuard />,
        children: [
          { path: '/problems', element: <Problems /> },
          {
            path: '/service-master/problems',
            element: (
              <Suspense
                fallback={
                  <div className="loading">제작 현황을 불러오고 있습니다.</div>
                }
              >
                <ServiceMasterProblems />
              </Suspense>
            ),
          },
          { path: '/problems/zoj-transfer', element: <ZojTransfer /> },
          { path: '/problems/:problemId/:tab', element: <WorkspaceRoute /> },
          { path: '/problems/:problemId', element: <WorkspaceRoute /> },
          { path: '/contests', element: <Navigate to="/problems" replace /> },
        ],
      },
      {
        path: '*',
        element: (
          <div className="page-container">
            <Empty
              title="페이지를 찾을 수 없습니다."
              action={
                <Link className="button primary" to="/problems">
                  문제 목록
                </Link>
              }
            />
          </div>
        ),
      },
    ],
  },
]);
export default function App() {
  return <RouterProvider router={router} />;
}
