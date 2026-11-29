const template = document.createElement('template');
template.innerHTML = `
  <a class="zoj-header__action zoj-header__account" aria-label="내 정보">
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
      <circle cx="12" cy="7" r="3" />
      <path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2" />
    </svg>
    <span class="zoj-header__action-label">내 정보</span>
  </a>
`;

class ZojHeaderAccount extends HTMLElement {
  static observedAttributes = ['href', 'state'];
  #link;
  #label;

  connectedCallback() {
    if (!this.#link) {
      this.replaceChildren(template.content.cloneNode(true));
      this.#link = this.querySelector('a');
      this.#label = this.#link.querySelector('span');
    }
    this.#update();
  }

  attributeChangedCallback() {
    this.#update();
  }

  #update() {
    if (!this.#link) return;
    const state = this.getAttribute('state');
    const label = state === 'checking' ? '계정' : state === 'signed-out' ? '로그인' : '내 정보';
    this.#label.textContent = label;
    this.#link.setAttribute('aria-label', label);
    if (this.hasAttribute('href')) this.#link.href = this.getAttribute('href');
    else this.#link.removeAttribute('href');
    if (state === 'checking') this.#link.setAttribute('aria-busy', 'true');
    else this.#link.removeAttribute('aria-busy');
  }
}

if (!customElements.get('zoj-header-account')) {
  customElements.define('zoj-header-account', ZojHeaderAccount);
}
