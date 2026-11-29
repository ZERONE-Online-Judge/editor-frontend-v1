class ZojHandleEnrollment extends HTMLElement {
  static observedAttributes = ['sso-origin'];
  #listeners;
  #request;
  #recheck = false;
  #retry;
  #dialog;
  #frame;
  #verifying = false;

  connectedCallback() {
    this.#listeners = new window.AbortController();
    const { signal } = this.#listeners;
    window.addEventListener('focus', this.#check, { signal });
    window.addEventListener('pageshow', this.#check, { signal });
    document.addEventListener('visibilitychange', this.#check, { signal });
    window.addEventListener('message', this.#onMessage, { signal });
    void this.#check();
  }

  disconnectedCallback() {
    this.#listeners?.abort();
    this.#request?.abort();
    window.clearTimeout(this.#retry);
    this.#close();
  }

  attributeChangedCallback(_name, previous, current) {
    if (!this.isConnected || previous === current) return;
    this.#request?.abort();
    this.#close();
    void this.#check();
  }

  #origin() {
    const value = this.getAttribute('sso-origin');
    if (!value) return null;
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
      return url.origin;
    } catch {
      return null;
    }
  }

  #onMessage = (event) => {
    if (event.source !== this.#frame?.contentWindow || event.origin !== this.#origin()) return;
    if (!['zoj:handle-enrolled', 'zoj:handle-session-ended'].includes(event.data?.type)) return;
    this.#verifying = true;
    void this.#check();
  };

  #check = async () => {
    const origin = this.#origin();
    const client = this.getAttribute('client');
    if (!origin || !client || !this.isConnected || document.hidden) return;
    if (this.#request) {
      this.#recheck = true;
      return;
    }
    window.clearTimeout(this.#retry);
    const request = new window.AbortController();
    this.#request = request;
    const timeout = window.setTimeout(() => request.abort(), 6000);
    try {
      const url = this.getAttribute('session-url') ?? new URL('/api/header-session', origin);
      const response = await fetch(url, { credentials: 'include', cache: 'no-store', signal: request.signal });
      if (!response.ok) return;
      const { data } = await response.json();
      if (request.signal.aborted || !this.isConnected || typeof data?.signed_in !== 'boolean') return;
      if (data.handle_required === true) {
        if (!this.#dialog?.open) this.#open(origin, client);
      } else if (this.#dialog?.open && (data.account?.handle || !data.signed_in)) {
        const eventName = data.account?.handle ? 'zoj:handle-enrolled' : 'zoj:handle-session-ended';
        this.#close();
        window.dispatchEvent(new window.Event(eventName));
      }
    } catch {
      // Recheck on focus, or retry while confirming a completed registration.
    } finally {
      window.clearTimeout(timeout);
      this.#request = null;
      if (this.#recheck) {
        this.#recheck = false;
        void this.#check();
      } else if (this.#verifying && this.#dialog?.open && this.isConnected && !document.hidden) {
        this.#retry = window.setTimeout(this.#check, 1500);
      }
    }
  };

  #open(origin, client) {
    const dialog = document.createElement('dialog');
    dialog.className = 'zoj-handle-enrollment';
    dialog.setAttribute('aria-label', 'ZOJ 아이디 등록');
    dialog.setAttribute('closedby', 'none');
    dialog.addEventListener('cancel', (event) => event.preventDefault());
    const frame = document.createElement('iframe');
    frame.title = 'ZOJ 아이디 등록 양식';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-top-navigation-by-user-activation');
    const url = new URL('/register-id', origin);
    url.searchParams.set('client', client);
    const { pathname, search, hash } = window.location;
    url.searchParams.set('next', pathname + search + hash);
    url.searchParams.set('embed', '1');
    frame.src = url.href;
    dialog.append(frame);
    this.#dialog = dialog;
    this.#frame = frame;
    this.append(dialog);
    dialog.showModal();
  }

  #close() {
    this.#verifying = false;
    this.#dialog?.close();
    this.#dialog?.remove();
    this.#dialog = null;
    this.#frame = null;
  }
}

if (!customElements.get('zoj-handle-enrollment')) {
  customElements.define('zoj-handle-enrollment', ZojHandleEnrollment);
}
