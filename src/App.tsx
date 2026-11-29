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
import { Empty, Icon, Modal, Notice, SectionHeading } from './components/ui';
import Login from './pages/Login';
import AuthGuard from './components/AuthGuard';
import PasswordForm from './components/PasswordForm';
import SiteFooter from './components/SiteFooter';
import PasswordSetupGuidance from './components/PasswordSetupGuidance';
import EditorHome from './pages/EditorHome';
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
      <li>
        <a
          className="zoj-header__item zoj-header__item--shortcut"
          href="https://zoj.kr"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="ZOJ 바로가기 (새 탭)"
          onClick={onNavigate}
        >
          ZOJ 바로가기 <span aria-hidden="true">↗</span>
        </a>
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
              EDITOR
            </Link>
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
      {pathname === '/' ? (
        <SiteFooter />
      ) : (
        <footer className="app-footer">
          <span>ZOJ Editor · 검증된 문제를 만드는 공간</span>
          <div className="app-footer-links">
            <nav aria-label="서비스 바로가기">
              <a href="https://zoj.kr/">홈</a>
              <a href="https://contest.zoj.kr/">대회</a>
              <a href="https://editor.zoj.kr/" aria-current="true">
                에디터
              </a>
              <a href="https://zoj.kr/services/problems/">문제</a>
            </nav>
            <nav aria-label="서비스 안내">
              <a href="https://zoj.kr/services/editor/">에디터 소개</a>
              <a href="https://zoj.kr/support/">지원 안내</a>
              <a href="https://zoj.kr/support/privacy/">개인정보처리방침</a>
            </nav>
          </div>
        </footer>
      )}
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
function Help() {
  const entries = [
    [
      '01',
      '문제 만들기',
      '기본 정보와 시간·메모리 제한을 정하고, 언어별 지문을 작성합니다. 파일 영역에 생성기·validator·checker를 끌어 놓아 추가하세요. 지문에는 이미지를 끌어 놓거나 붙여넣을 수 있습니다.',
    ],
    [
      '02',
      '입력과 기대 출력 생성',
      'Main 풀이를 지정합니다. 입출력 파일을 끌어 놓거나 직접 입력·생성 스크립트로 테스트를 준비하세요. 생성 스크립트는 validator로 입력을 확인하고 Main 풀이로 기대 출력을 생성합니다. 생성 결과를 작업 사본에 반영하세요.',
    ],
    [
      '03',
      '의도한 판정 검증',
      '풀이마다 MA·OK·WA·TL·ML 등의 기대 판정을 설정합니다. 전체 검증에서 테스트별 실제 판정과 CPU 시간·메모리를 확인하세요. 오답 풀이가 정답으로 통과하면 테스트를 보강해야 합니다.',
    ],
    [
      '04',
      '함께 검수하기',
      '권한을 받은 동료는 개인 작업 사본에서 편집합니다. 저장은 개인 작업 사본에, 커밋은 공유 리비전에 반영됩니다. 최신 변경은 업데이트로 가져오고 같은 항목의 충돌은 해결한 뒤 커밋하세요.',
    ],
    [
      '05',
      '패키지 만들기',
      '변경을 커밋한 뒤 검증 후 패키지 생성을 요청합니다. 모든 입력과 기대 판정, 구성요소 자체 테스트를 확인한 후 problem.xml·소스·생성 테스트를 담은 ZIP을 제공합니다.',
    ],
  ];
  return (
    <div className="page-container help-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">ZOJ EDITOR</span>
          <h1>Editor 이용안내</h1>
          <p>문제 작성, 테스트 생성, 풀이 검증과 패키지 생성 순서입니다.</p>
        </div>
      </div>
      <section className="card guide-workflow">
        {entries.map(([number, title, desc]) => (
          <div key={number}>
            <span>{number}</span>
            <div>
              <h2>{title}</h2>
              <p>{desc}</p>
            </div>
          </div>
        ))}
      </section>
      <section className="card">
        <SectionHeading title="생성 스크립트와 풀이 태그" />
        <div className="help-columns">
          <div>
            <h3>테스트 생성 명령</h3>
            <pre>gen 100 42 &gt; 1{'\n'}gen 100 43 &gt; $</pre>
            <p>
              첫 토큰은 등록한 생성기 파일명입니다. 마지막의 숫자는 테스트 번호,
              $는 다음 빈 번호입니다. 셸 연산자는 실행하지 않습니다.
            </p>
            <h3>단일 검증</h3>
            <p>
              코드를 붙여넣고 파일명·ZOJ 언어·기대 판정을 지정하면 해당 코드만
              검증합니다. 확장자는 자동으로 붙습니다. 기대 판정이 모두 일치하면
              실행 결과에서 내 풀이에 추가하거나 버릴 수 있습니다. 추가한 풀이는
              커밋해야 공유됩니다.
            </p>
            <h3>스트레스 테스트</h3>
            <p>
              <code>gen 20 {'{seed}'}</code>와 기준 풀이·비교 풀이를 지정하면
              유효한 입력을 반복 생성합니다. 반례를 찾으면 입력·기대 출력·실제
              출력을 저장하며 테스트로 추가할 수 있습니다.
            </p>
            <h3>실행 기록 확인</h3>
            <p>
              각 작업 화면의 최근 실행 기록에서 상태와 결과를 확인하세요. 기록을
              누르면 실행 결과에서 해당 작업이 열립니다. 기록은 한 페이지에
              10개씩 표시합니다.
            </p>
          </div>
          <div>
            <dl>
              <dt>MA · Main</dt>
              <dd>기대 출력 생성에 사용할 기준 정답</dd>
              <dt>OK</dt>
              <dd>선택한 테스트를 모두 통과할 풀이</dd>
              <dt>WA / TL / ML / RE / PE</dt>
              <dd>해당 판정을 실제로 재현해야 하는 풀이</dd>
              <dt>RJ</dt>
              <dd>정답이 아닌 판정이 발생해야 하는 풀이</dd>
              <dt>TO / TM</dt>
              <dd>정답 또는 TLE / TLE 또는 MLE 허용</dd>
              <dt>NR</dt>
              <dd>검증 실행에서 제외하고 소스만 보관</dd>
            </dl>
          </div>
        </div>
      </section>
      <section className="card">
        <SectionHeading title="검증 결과 읽기" />
        <p>
          CPU 시간은 풀이가 계산에 사용한 시간입니다. 경과 시간은 대기 등을
          포함한 실제 흐른 시간입니다. 메모리는 실행 프로세스와 자식 프로세스의
          사용량을 확인합니다.
        </p>
        <p>
          Editor 워커와 대회 채점 서버는 서로 다른 실행 환경입니다. 시간 제한의
          최종 기준은 문제를 배포할 채점 서버에서도 확인하세요.
        </p>
        <p>
          입력·출력·소스·실행 기록은 서버에 저장됩니다. 자료를 수정한 뒤에는
          과거 결과를 현재 자료의 검증으로 간주하지 마세요.
        </p>
      </section>
      <section className="card">
        <SectionHeading title="참고 자료" />
        <p>문제 제작 흐름은 공개된 Polygon 문서에 맞춰 구현했습니다.</p>
        <a
          className="text-link"
          href="https://codeforces.github.io/polygon-misc/API"
          target="_blank"
          rel="noreferrer"
        >
          Polygon 공식 API 문서
          <Icon name="arrow" size={15} />
        </a>
        <a
          className="text-link"
          href="https://github.com/MikeMirzayanov/testlib"
          target="_blank"
          rel="noreferrer"
        >
          공식 testlib 라이브러리
          <Icon name="arrow" size={15} />
        </a>
      </section>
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
      { path: '/help', element: <Help /> },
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
