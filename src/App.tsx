import './ProductExperience.css';
import {
  createElement,
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
} from 'react';
import type { CSSProperties, PropsWithChildren } from 'react';
import {
  useAccountEditorPreference,
  useEditorTheme,
} from '@zoj/code-editor/theme';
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
import { editorReturnPath, securityUrl } from './lib/sharedLogin';
import { useAuth } from './lib/authContext';
import { useEditorTitle } from './lib/pageTitle';
import type { User } from './lib/types';
import { Icon, Modal, Notice } from './components/ui';
import AuthGuard from './components/AuthGuard';
import PasswordForm from './components/PasswordForm';
import SiteFooter from './components/SiteFooter';
import PasswordSetupGuidance from './components/PasswordSetupGuidance';
import ServiceHelp from './ServiceHelp';
const ZojTransfer = lazy(() => import('./pages/ZojTransfer'));
const Login = lazy(() => import('./pages/Login'));
const EditorContact = lazy(() =>
  import('./pages/EditorHelp').then((m) => ({ default: m.EditorContact })),
);
const EditorHelp = lazy(() =>
  import('./pages/EditorHelp').then((m) => ({ default: m.EditorHelp })),
);
const EditorJudgeGuide = lazy(() => import('./pages/EditorJudgeGuide'));
const Problems = lazy(() => import('./pages/Problems'));

const ServiceMasterProblems = lazy(
  () => import('./pages/ServiceMasterProblems'),
);
const ProblemWorkspace = lazy(() => import('./pages/Workspace'));

type HeaderAuthConfig = {
  mode: string;
  sso_origin?: string;
};

type AccountLogoutEvent = CustomEvent<{
  waitUntil: (promise: Promise<void>) => void;
}>;

function EditorPage({
  title,
  children,
}: PropsWithChildren<{ title?: string }>) {
  useEditorTitle(title);
  return children;
}

function EditorHeaderLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      <li>
        <NavLink
          className="zoj-header__item"
          to="/problems"
          onClick={onNavigate}
        >
          문제
        </NavLink>
      </li>
      <li>
        <NavLink
          className="zoj-header__item"
          to="/help"
          end
          onClick={onNavigate}
        >
          도움말
        </NavLink>
      </li>
      <li>
        <NavLink
          className="zoj-header__item"
          to="/judge-status"
          end
          onClick={onNavigate}
        >
          채점 안내
        </NavLink>
      </li>
      <li>
        <NavLink
          className="zoj-header__item"
          to="/help/contact"
          end
          onClick={onNavigate}
        >
          문의
        </NavLink>
      </li>
    </>
  );
}

function EditorIndex() {
  const { search, hash } = useLocation();
  return <Navigate replace to={{ pathname: '/problems', search, hash }} />;
}

function Layout() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef(pathname);
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const menuToggle = useRef<HTMLElement>(null);
  const headerActions = useRef<HTMLDivElement>(null);
  const closeMenu = () => {
    if (mobileMenu.current) mobileMenu.current.open = false;
  };
  useEffect(() => {
    if (previousPath.current !== pathname && navigationType !== 'POP' && !hash)
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    previousPath.current = pathname;
  }, [pathname, hash, navigationType]);
  const { user, loading, setUser } = useAuth();
  const [profile, setProfile] = useState(false);
  const [authConfig, setAuthConfig] = useState<HeaderAuthConfig | null>(null);
  const authMode = authConfig?.mode;
  const ssoOrigin = authConfig?.sso_origin || 'https://sso.zoj.kr';
  const preference = useAccountEditorPreference(
    authMode === 'sso' ? ssoOrigin : null,
    user?.account_id,
  );
  const theme = useEditorTheme(preference);
  const sharedAuth = authMode !== 'local';
  const legacyProfile = authMode === 'local' || authMode === 'zoj';
  useEffect(() => {
    let active = true;
    api<HeaderAuthConfig>('/auth/config')
      .then((config) => {
        if (active) setAuthConfig(config);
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
  useEffect(() => {
    const control = headerActions.current?.querySelector('zoj-header-account');
    if (!control) return;
    function requestLogout(event: Event) {
      event.preventDefault();
      (event as AccountLogoutEvent).detail.waitUntil(
        Promise.resolve(navigate('/logout')),
      );
    }
    control.addEventListener('zoj-account-logout', requestLogout);
    return () =>
      control.removeEventListener('zoj-account-logout', requestLogout);
  }, [legacyProfile, navigate, user]);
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
                <EditorHeaderLinks onNavigate={closeMenu} />
              </ul>
            </nav>
          </details>
          <div className="zoj-header__brand">
            <a
              className="zoj-header__home"
              href="https://zoj.kr/"
              aria-label="ZOJ 홈"
              onClick={closeMenu}
            >
              <img
                className="zoj-header__mark"
                src="/assets/zoj-shared/v5/zoj-mark.png"
                alt=""
                width="32"
                height="32"
              />
              <span className="zoj-header__wordmark">
                <span className="zoj-header__name">ZOJ</span>
                <span className="zoj-header__product">Editor</span>
              </span>
            </a>
            <span className="zoj-header__description">문제 제작</span>
          </div>
          <nav className="zoj-header__nav" aria-label="주 메뉴">
            <ul>
              <EditorHeaderLinks />
            </ul>
          </nav>
          {createElement('zoj-site-nav', { product: 'editor', key: pathname })}
          <div
            className="zoj-header__actions"
            ref={headerActions}
            onClick={closeMenu}
          >
            {createElement('zoj-service-links', { product: 'editor' })}
            {authMode === 'sso' &&
              user &&
              createElement('zoj-admin-shortcut', {
                hidden: true,
                'account-email': user.email,
                'session-url': new URL('/api/header-session', ssoOrigin).href,
              })}
            {authMode === 'sso' &&
              user?.email &&
              createElement('zoj-inbox', { 'account-email': user.email })}
            {user && legacyProfile ? (
              <button
                className="zoj-header__action"
                type="button"
                aria-label="내 정보"
                onClick={() => {
                  setName(user.display_name);
                  setHandle(user.handle);
                  setError('');
                  setProfile(true);
                }}
              >
                <Icon name="user" size={17} />
                <span className="zoj-header__action-label">내 정보</span>
              </button>
            ) : (
              createElement('zoj-header-account', {
                state: loading ? 'checking' : user ? 'signed-in' : 'signed-out',
                href: loading
                  ? undefined
                  : user
                    ? authMode === 'sso'
                      ? `${ssoOrigin}/account?${new URLSearchParams({
                          client: 'editor',
                          next: editorReturnPath(),
                        })}`
                      : securityUrl('profile')
                    : '/login',
                'data-zoj-login-url':
                  authMode === 'sso' && !loading && !user
                    ? `${ssoOrigin}/login?${new URLSearchParams({
                        client: 'editor',
                        next: '/problems',
                      })}`
                    : undefined,
                'profile-url':
                  authMode === 'sso' && user
                    ? `${ssoOrigin}/api/header-session`
                    : undefined,
                handle: user?.handle,
                email: user?.email,
              })
            )}
          </div>
        </div>
        {createElement('zoj-contest-reminder')}
      </header>
      {authMode === 'sso' &&
        createElement('zoj-handle-enrollment', {
          client: 'editor',
          'sso-origin': ssoOrigin,
        })}
      {user && legacyProfile && (
        <PasswordSetupGuidance
          key={user.id}
          onSetup={() => {
            setProfile(false);
            if (sharedAuth) window.location.assign(securityUrl('password'));
            else setPasswordOpen(true);
          }}
        />
      )}
      <main
        className="app-main"
        style={
          preference
            ? ({
                '--code-bg': theme.surface.backgroundColor,
                '--code-fg': theme.surface.color,
                '--code-cursor': theme.surface.caretColor,
                '--code-selection': theme.selection,
                '--code-scheme': theme.surface.colorScheme,
              } as CSSProperties)
            : undefined
        }
      >
        <Suspense
          fallback={
            <div className="page-container" role="status">
              화면을 불러오는 중입니다.
            </div>
          }
        >
          <Outlet />
        </Suspense>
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
      {profile && user && legacyProfile && (
        <Modal
          title="내 정보 · 설정"
          onClose={() => setProfile(false)}
          footer={
            <>
              <Link
                className="button"
                to="/logout"
                onClick={() => setProfile(false)}
              >
                로그아웃
              </Link>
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
    <Suspense fallback={null}>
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
        if (!active) return;
        window.dispatchEvent(
          new window.CustomEvent('zoj:logout-complete', {
            detail: { onLogin: () => window.location.replace('/login') },
          }),
        );
        navigate('/problems', { replace: true });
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
const SourceImport = lazy(() => import('./pages/SourceImport'));
// Remove the one-use credential before the login return URL is constructed.
if (window.location.pathname === '/problems/source' && window.location.hash) {
  const transfer = new URLSearchParams(window.location.hash.slice(1)).get(
    'transfer',
  );
  if (transfer && /^[a-f0-9]{64}$/.test(transfer)) {
    sessionStorage.setItem('zoj:problem-transfer', transfer);
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname,
    );
  }
}

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: (
      <EditorPage title="화면을 불러오지 못했습니다">
        <div className="page-container">
          <h1>화면을 불러오지 못했습니다.</h1>
          <Link to="/problems">문제 목록으로 이동</Link>
        </div>
      </EditorPage>
    ),
    children: [
      {
        path: '/',
        element: <EditorIndex />,
      },
      {
        path: '/login',
        element: (
          <EditorPage title="로그인">
            <Login />
          </EditorPage>
        ),
      },
      {
        path: '/logout',
        element: (
          <EditorPage title="로그아웃">
            <Logout />
          </EditorPage>
        ),
      },
      {
        path: '/help/faq',
        element: (
          <EditorPage title="도움말">
            <ServiceHelp
              title="에디터 도움말"
              contact={<Link to="/help/contact">에디터 문의</Link>}
              questions={[
                {
                  title: '새 문제는 어디서 만드나요?',
                  items: [
                    '내 문제에서 새 문제를 만들거나 Polygon 패키지를 가져오세요.',
                  ],
                  links: <Link to="/problems">내 문제</Link>,
                },
                {
                  title: '풀이와 테스트는 어떻게 검증하나요?',
                  items: [
                    '예제와 테스트를 준비하고 정답 풀이를 실행하세요. 오답 풀이도 등록하면 예상한 판정이 나오는지 비교할 수 있어요.',
                  ],
                  links: (
                    <>
                      <Link to="/help">제작 가이드</Link>
                      <Link to="/judge-status">지원 언어</Link>
                    </>
                  ),
                },
                {
                  title: '대회에 문제를 어떻게 등록하나요?',
                  items: [
                    '검증한 버전으로 패키지를 만들고 결과물에서 대회와 부문을 선택하세요. 해당 대회의 문제 등록 권한이 필요해요.',
                  ],
                },
                {
                  title: 'Polygon에서 만든 문제도 쓸 수 있나요?',
                  items: [
                    'Polygon ZIP을 가져온 뒤 지문과 테스트를 확인하세요. ZOJ 대회에서 사용할 문제라면 풀이의 실행 시간과 메모리도 다시 확인해 주세요.',
                  ],
                },
                {
                  title: '문제집에 공개하려면 어떻게 하나요?',
                  items: [
                    '검증을 마친 문제의 공개를 요청하세요. 검토를 통과한 문제는 문제집의 공개 목록에 올라가요.',
                  ],
                  links: (
                    <a href="https://problems.zoj.kr/problems/publish">
                      문제 제안
                    </a>
                  ),
                },
              ]}
            >
              <Link to="/problems">내 문제</Link>
              <Link to="/help">제작 가이드</Link>
              <Link to="/judge-status">지원 언어</Link>
            </ServiceHelp>
          </EditorPage>
        ),
      },
      {
        path: '/help',
        element: (
          <EditorPage title="도움말">
            <EditorHelp />
          </EditorPage>
        ),
      },
      {
        path: '/judge-status',
        element: (
          <EditorPage title="채점 안내">
            <EditorJudgeGuide />
          </EditorPage>
        ),
      },
      {
        path: '/help/contact',
        element: (
          <EditorPage title="문의">
            <EditorContact />
          </EditorPage>
        ),
      },
      {
        element: <AuthGuard />,
        children: [
          {
            path: '/problems',
            element: (
              <EditorPage title="내 문제">
                <Problems />
              </EditorPage>
            ),
          },
          {
            path: '/service-master/problems',
            element: (
              <EditorPage title="문제 제작 현황">
                <Suspense fallback={null}>
                  <ServiceMasterProblems />
                </Suspense>
              </EditorPage>
            ),
          },
          {
            path: '/problems/source',
            element: (
              <EditorPage title="문제 가져오기">
                <SourceImport />
              </EditorPage>
            ),
          },
          {
            path: '/problems/zoj-transfer',
            element: (
              <EditorPage title="대회에 문제 등록 · 업데이트">
                <ZojTransfer />
              </EditorPage>
            ),
          },
          { path: '/problems/:problemId/:tab', element: <WorkspaceRoute /> },
          { path: '/problems/:problemId', element: <WorkspaceRoute /> },
          { path: '/contests', element: <Navigate to="/problems" replace /> },
        ],
      },
      {
        path: '*',
        element: (
          <iframe
            title="404 · ZOJ"
            src="/_zoj/errors/404"
            referrerPolicy="no-referrer"
            style={{
              position: 'fixed',
              inset: 0,
              width: '100%',
              height: '100%',
              border: 0,
              zIndex: 2147483647,
            }}
          />
        ),
      },
    ],
  },
]);
export default function App() {
  return <RouterProvider router={router} />;
}
