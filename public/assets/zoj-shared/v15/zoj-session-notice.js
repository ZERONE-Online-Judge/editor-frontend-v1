// One top-layer notice, independent of the page or header being unmounted.
// Session adapters own credential cleanup and service-specific return paths.
let notice;

function dismiss() {
  if (!notice) return;
  notice.close();
  notice.remove();
  notice = undefined;
}

function signIn() {
  const account = document.querySelector('zoj-header-account[state="signed-out"]');
  const destination = account?.getAttribute('data-zoj-login-url') || account?.getAttribute('href');
  if (destination) {
    const url = new URL(destination, window.location.href);
    if (url.origin === window.location.origin || url.origin === 'https://sso.zoj.kr') {
      window.location.replace(url.href);
      return;
    }
  }
  window.location.replace('https://sso.zoj.kr/login');
}

function show(event) {
  if (document.querySelector('.zoj-account-suspension[open]')) return;
  const manual = event.type === 'zoj:logout-complete';
  // A revocation event can arrive before the logout POST completes.
  if (notice && (notice.dataset.manual === 'true' ||
      (!manual && (notice.dataset.routed === 'true' || !event.detail?.onLogin)))) return;
  dismiss();
  const { onLogin = signIn, onHome = () => window.location.replace('https://zoj.kr/') } = event.detail || {};
  const dialog = document.createElement('dialog');
  dialog.className = 'zoj-session-notice';
  dialog.dataset.manual = String(manual);
  dialog.dataset.routed = String(Boolean(event.detail?.onLogin));
  dialog.tabIndex = -1;
  dialog.setAttribute('aria-labelledby', 'zoj-session-title');
  dialog.setAttribute('aria-describedby', 'zoj-session-message');
  dialog.innerHTML = `
    <h2 id="zoj-session-title">로그아웃되었습니다</h2>
    <div id="zoj-session-message">
      <p></p>
      <p>계속 이용하려면 다시 로그인해 주세요.</p>
    </div>
    <div class="zoj-session-actions">
      <button type="button">메인으로 돌아가기</button>
      <button type="button">다시 로그인</button>
    </div>`;
  dialog.querySelector('p').textContent = manual
    ? '이 브라우저에서 ZOJ 통합 로그인 세션이 종료되었습니다.'
    : '로그인 유지 시간이 지났거나 다른 기기 또는 운영자가 세션을 종료했습니다.';
  const [home, login] = dialog.querySelectorAll('button');
  home.onclick = () => { dismiss(); onHome(); };
  login.onclick = () => { dismiss(); onLogin(); };
  dialog.oncancel = (e) => e.preventDefault();
  document.body.append(dialog);
  notice = dialog;
  dialog.showModal();
  dialog.focus({ preventScroll: true });
}

window.addEventListener('zoj:logout-complete', show);
window.addEventListener('zoj:session-lost', show);
window.addEventListener('zoj:session-restored', dismiss);
window.addEventListener('zoj:account-suspended', dismiss);
