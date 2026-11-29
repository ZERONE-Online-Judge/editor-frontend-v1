const template = document.createElement('template');
template.innerHTML = `
  <a class="zoj-header__action" href="https://admin.zoj.kr/" aria-label="관리자 대시보드" title="관리자 대시보드">
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18M9 9v11m4-4 2-2 2 1 2-2" />
    </svg>
    <span class="zoj-header__action-label">관리자</span>
  </a>`;

class ZojAdminShortcut extends HTMLElement {
  static observedAttributes = ['account-email', 'session-url'];

  #events;
  #request;

  connectedCallback() {
    this.replaceChildren(template.content.cloneNode(true));
    this.#events = new AbortController();
    const options = { signal: this.#events.signal };
    document.addEventListener('visibilitychange', this.#refresh, options);
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) void this.#refresh();
    }, options);
    window.addEventListener('zoj:handle-enrolled', this.#refresh, options);
    window.addEventListener('zoj:handle-session-ended', this.#clear, options);
    window.addEventListener('zoj-account-logged-out', this.#clear, options);
    void this.#refresh();
  }

  disconnectedCallback() {
    this.#events?.abort();
    this.#clear();
  }

  attributeChangedCallback(_name, previous, current) {
    if (previous === current) return;
    this.#clear();
    if (this.isConnected) void this.#refresh();
  }

  set allowed(value) {
    this.hidden = value !== true;
  }

  #clear = () => {
    this.#request?.abort();
    this.#request = undefined;
    this.allowed = false;
  };

  #refresh = async () => {
    const sessionUrl = this.getAttribute('session-url');
    if (!sessionUrl || document.hidden || this.#request) return;
    const request = new AbortController();
    this.#request = request;
    try {
      const response = await fetch(sessionUrl, {
        cache: 'no-store', credentials: 'include', signal: request.signal,
      });
      const data = response.ok ? (await response.json()).data : null;
      if (!request.signal.aborted) {
        const email = this.getAttribute('account-email');
        const sameAccount = !email || data?.account?.email?.toLowerCase() === email.toLowerCase();
        this.allowed = data?.signed_in === true && data?.can_access_admin === true && sameAccount;
      }
    } catch {
      if (!request.signal.aborted) this.allowed = false;
    } finally {
      if (this.#request === request) this.#request = undefined;
    }
  };
}

if (!customElements.get('zoj-admin-shortcut')) {
  customElements.define('zoj-admin-shortcut', ZojAdminShortcut);
}
