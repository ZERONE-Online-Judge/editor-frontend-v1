import './zoj-session-notice.js?v=589c973cf425';
import { readHeaderSession } from './zoj-header-session.js';
import '../v8/zoj-service-master-badge.js';
import { renderAvatar } from '../v11/zoj-avatar.js';

const userIcon = `
  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
    <circle cx="12" cy="7" r="3" />
    <path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2" />
  </svg>`;
const template = document.createElement('template');
template.innerHTML = `
  <a class="zoj-header__action zoj-header__account">
    ${userIcon}<span class="zoj-header__action-label"></span>
  </a>
  <button type="button" class="zoj-header__action zoj-header__account-trigger" aria-label="내 정보" aria-expanded="false" hidden>
    <span class="zs-photo" aria-hidden="true" hidden></span>${userIcon}<span class="zoj-header__action-label">내 정보</span>
  </button>
  <section class="zoj-header__account-menu" aria-label="내 정보 메뉴" hidden>
    <a class="zoj-header__account-summary" title="내 프로필">
      <span class="zoj-header__account-avatar" aria-hidden="true"></span>
      <div class="zoj-header__account-identity">
        <strong><b></b><zoj-service-master-badge hidden></zoj-service-master-badge></strong><div><span></span></div>
      </div>
    </a>
    <zoj-practice-summary hidden></zoj-practice-summary>
    <div class="zoj-header__account-actions">
      <a class="zoj-header__account-overview">
        ${userIcon}
        내 프로필
      </a>
      <a class="zoj-header__account-edit">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9.8 2h4.4l.55 2.6 1.6.93 2.54-.83 2.2 3.8-2 1.78v3.44l2 1.78-2.2 3.8-2.54-.83-1.6.93-.55 2.6H9.8l-.55-2.6-1.6-.93-2.54.83-2.2-3.8 2-1.78v-3.44l-2-1.78 2.2-3.8 2.54.83 1.6-.93Z"/>
          <circle cx="12" cy="12" r="3.2"/>
        </svg>
        계정 설정
      </a>
      <a class="zs-profile-link" href="https://contest.zoj.kr/contests?view=mine">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 3h12v5c0 5-3 8-6 8s-6-3-6-8ZM6 5H2v2a5 5 0 0 0 5 5M18 5h4v2a5 5 0 0 1-5 5M12 16v5m-4 0h8"/>
        </svg>
        내 대회
      </a>
      <a class="zs-profile-link" href="https://problems.zoj.kr/problems/groups?scope=mine">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="9" cy="7" r="4"/>
          <path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.2a4 4 0 0 1 0 7.6M18 15a5 5 0 0 1 4 5v1"/>
        </svg>
        내 그룹
      </a>
      <a class="zs-profile-link" href="https://problems.zoj.kr/problems/submissions">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 11a9 9 0 1 1 2.6 7.4M3 5v6h6M12 7v5l3 2"/>
        </svg>
        제출 기록
      </a>
      <a class="zs-profile-link" href="https://problems.zoj.kr/problems?state=marked">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4-7 4Z"/>
        </svg>
        북마크
      </a>
      <button type="button">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10 17l5-5-5-5m5 5H3m10-8h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/>
        </svg>
        <span>로그아웃</span>
      </button>
      <p role="status" hidden></p>
    </div>
  </section>
`;
let menuCount = 0;

class ZojHeaderAccount extends HTMLElement {
  static observedAttributes = [
    'href',
    'state',
    'handle',
    'email',
    'profile-url',
    'service-master',
  ];
  #elements;
  #profile;
  #canAccessAdmin = false;
  #dismiss;
  #profileRequest;
  #events;
  #scheduled = false;
  #logoutPending = false;

  connectedCallback() {
    if (!this.#elements) {
      this.replaceChildren(template.content.cloneNode(true));
      const menu = this.querySelector('section');
      const trigger = this.querySelector('.zoj-header__account-trigger');
      const logout = menu.querySelector('button');
      menu.id = 'zoj-header-account-menu-' + ++menuCount;
      trigger.setAttribute('aria-controls', menu.id);
      trigger.addEventListener('click', () => {
        if (menu.hidden) this.#openMenu();
        else this.#closeMenu();
      });
      logout.addEventListener('click', () => void this.#logout());
      this.#elements = {
        menu,
        practice: menu.querySelector('zoj-practice-summary'),
        trigger,
        logout,
        link: this.querySelector('.zoj-header__account'),
        summary: menu.querySelector('.zoj-header__account-summary'),
        overview: menu.querySelector('.zoj-header__account-overview'),
        edit: menu.querySelector('.zoj-header__account-edit'),
        avatar: menu.querySelector('.zoj-header__account-avatar'),
        handle: menu.querySelector('strong > b'),
        badge: menu.querySelector('zoj-service-master-badge'),
        email: menu.querySelector('.zoj-header__account-identity span'),
        status: menu.querySelector('[role="status"]'),
      };
    }
    this.#events = new AbortController();
    const options = { signal: this.#events.signal };
    document.addEventListener(
      'visibilitychange',
      () => {
        if (!document.hidden) this.#scheduleProfile();
      },
      options,
    );
    window.addEventListener(
      'pageshow',
      (event) => {
        if (event.persisted) this.#scheduleProfile();
      },
      options,
    );
    this.#update();
    this.#scheduleProfile();
  }

  disconnectedCallback() {
    this.#events?.abort();
    this.#abortProfile();
    this.#closeMenu();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    if (name === 'state' && newValue === 'signed-in' && oldValue === 'signed-out')
      window.dispatchEvent(new window.Event('zoj:session-restored'));
    const identityChanged =
      name === 'handle' &&
      (this.#profile ? this.#profile.handle !== newValue : Boolean(oldValue));
    if (
      name === 'profile-url' ||
      name === 'email' ||
      identityChanged ||
      (name === 'state' && newValue !== 'signed-in')
    ) {
      this.#abortProfile();
      this.#profile = null;
      this.#canAccessAdmin = false;
    }
    this.#update();
    if (
      name === 'state' ||
      name === 'profile-url' ||
      name === 'email' ||
      identityChanged
    )
      this.#scheduleProfile();
  }

  #abortProfile() {
    this.#profileRequest?.abort();
    this.#profileRequest = null;
  }

  #scheduleProfile() {
    if (!this.isConnected || !this.#elements || this.#scheduled) return;
    // React can set state, profile URL and identity in the same render.
    this.#scheduled = true;
    window.queueMicrotask(() => {
      this.#scheduled = false;
      if (!document.hidden) void this.#loadProfile();
    });
  }

  set profile(data) {
    this.#profile = data ?? null;
    this.#displayProfile();
  }

  #displayProfile(loading = false) {
    if (!this.#elements) return;
    const { avatar, handle, email, menu, badge } = this.#elements;
    const accountHandle = this.#profile?.handle || this.getAttribute('handle');
    const accountEmail = this.#profile?.email || this.getAttribute('email');
    renderAvatar(
      this.#elements.trigger.querySelector('.zs-photo'),
      {
        ...this.#profile,
        handle: accountHandle,
        email: accountEmail,
      },
      { ssoOrigin: this.getAttribute('profile-url') || window.location.origin },
    );
    renderAvatar(
      avatar,
      {
        ...this.#profile,
        handle: accountHandle,
        email: accountEmail,
      },
      { ssoOrigin: this.getAttribute('profile-url') || window.location.origin },
    );
    handle.textContent =
      accountHandle ||
      (loading && !accountEmail ? '계정 정보 확인 중…' : '아이디 미등록');
    email.textContent = accountEmail || '';
    email.hidden = !accountEmail;
    const { practice } = this.#elements;
    practice.setAttribute('account-email', accountEmail || '');
    practice.setAttribute('account-url', this.getAttribute('href') || '');
    badge.hidden =
      !(accountHandle || accountEmail) ||
      !(this.#canAccessAdmin || this.hasAttribute('service-master'));
    if (accountHandle) handle.after(badge);
    else email.after(badge);
    if (loading) menu.setAttribute('aria-busy', 'true');
    else menu.removeAttribute('aria-busy');
  }

  #update() {
    if (!this.#elements) return;
    const { link, trigger, summary, overview, edit } = this.#elements;
    const state = this.getAttribute('state');
    const signedIn = state === 'signed-in';
    const label =
      state === 'checking'
        ? '계정'
        : state === 'signed-out'
          ? '로그인'
          : '내 정보';
    const href = this.getAttribute('href');
    if (href) link.setAttribute('href', href);
    else link.removeAttribute('href');
    if (signedIn && href) {
      const account = href.split('#')[0];
      summary.href = overview.href = account + '#overview';
      edit.href = account + '#profile';
    } else {
      for (const anchor of [summary, overview, edit])
        anchor.removeAttribute('href');
    }
    link.querySelector('span').textContent = label;
    link.setAttribute('aria-label', label);
    link.hidden = signedIn;
    trigger.hidden = !signedIn;
    if (state === 'checking') link.setAttribute('aria-busy', 'true');
    else link.removeAttribute('aria-busy');
    if (!signedIn) this.#closeMenu();
    this.#displayProfile();
  }

  #openMenu() {
    const { trigger, menu } = this.#elements;
    trigger.setAttribute('aria-expanded', 'true');
    menu.hidden = false;
    this.#elements.practice.hidden = false;
    this.#dismiss = new AbortController();
    const options = { signal: this.#dismiss.signal };
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (!this.contains(event.target)) this.#closeMenu();
      },
      options,
    );
    document.addEventListener(
      'focusin',
      (event) => {
        if (!this.contains(event.target)) this.#closeMenu();
      },
      options,
    );
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        this.#closeMenu();
        trigger.focus();
      },
      options,
    );
    void this.#loadProfile();
  }

  #closeMenu() {
    if (!this.#elements) return;
    this.#dismiss?.abort();
    const { menu, trigger, status } = this.#elements;
    menu.hidden = true;
    this.#elements.practice.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    status.hidden = true;
  }

  async #loadProfile() {
    const url = this.getAttribute('profile-url');
    if (
      !url ||
      !this.isConnected ||
      this.getAttribute('state') !== 'signed-in' ||
      this.#profileRequest
    )
      return;
    const request = new AbortController();
    this.#profileRequest = request;
    this.#displayProfile(!this.#profile);
    try {
      const email = this.getAttribute('email');
      const data = await readHeaderSession(url, email, request.signal);
      if (this.#profileRequest !== request || request.signal.aborted) return;
      const handle = this.getAttribute('handle');
      const matches =
        data && (email || !handle || data.account.handle === handle);
      this.#profile = matches ? data.account : null;
      this.#canAccessAdmin = Boolean(matches && data.can_access_admin === true);
    } catch {
      // Keep the identity already provided by the active service session.
    } finally {
      if (this.#profileRequest === request) {
        this.#profileRequest = null;
        this.#displayProfile();
      }
    }
  }

  async #logout() {
    if (this.#logoutPending) return;
    const { logout, status, trigger, link } = this.#elements;
    const label = logout.querySelector('span');
    this.#logoutPending = true;
    logout.disabled = true;
    label.textContent = '로그아웃 중…';
    status.hidden = true;
    try {
      let pending;
      const local = !this.dispatchEvent(
        new window.CustomEvent('zoj-account-logout', {
          bubbles: true,
          cancelable: true,
          detail: {
            waitUntil(promise) {
              pending = Promise.resolve(promise);
            },
          },
        }),
      );
      if (local) {
        await pending;
      } else {
        const url = this.getAttribute('logout-url');
        if (!url)
          throw new Error(
            '로그아웃할 수 없습니다. 잠시 후 다시 시도해 주세요.',
          );
        const response = await fetch(url, {
          method: 'POST',
          credentials: 'include',
        });
        if (!response.ok)
          throw new Error('로그아웃하지 못했습니다. 다시 시도해 주세요.');
        this.dispatchEvent(
          new window.Event('zoj-account-logged-out', { bubbles: true }),
        );
        window.dispatchEvent(new window.Event('zoj:logout-complete'));
      }
      this.#closeMenu();
      (trigger.hidden ? link : trigger).focus({ preventScroll: true });
    } catch (error) {
      status.textContent =
        error instanceof Error
          ? error.message
          : '로그아웃하지 못했습니다. 다시 시도해 주세요.';
      status.hidden = false;
    } finally {
      this.#logoutPending = false;
      logout.disabled = false;
      label.textContent = '로그아웃';
    }
  }
}

if (!customElements.get('zoj-header-account')) {
  customElements.define('zoj-header-account', ZojHeaderAccount);
}
