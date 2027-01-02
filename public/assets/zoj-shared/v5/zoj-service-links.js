import { serviceDestinations } from './zoj-service-destinations.js?v=51c37adb309a';

const template = document.createElement('template');
template.innerHTML = `
  <details class="zoj-header__services">
    <summary class="zoj-header__action zoj-header__services-toggle" aria-label="서비스 바로가기">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
           stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"
           aria-hidden="true" focusable="false">
        <rect x="4" y="4" width="6" height="6" rx="1.4" />
        <rect x="14" y="4" width="6" height="6" rx="1.4" />
        <rect x="4" y="14" width="6" height="6" rx="1.4" />
        <rect x="14" y="14" width="6" height="6" rx="1.4" />
      </svg>
      <span class="zoj-header__action-label">서비스 바로가기</span>
    </summary>
    <nav class="zoj-header__services-menu" aria-label="서비스 바로가기">
      ${serviceDestinations.map(({ product, href, label }) =>
        `<a class="zoj-header__item" data-product="${product}" href="${href}">${label}</a>`,
      ).join('')}
    </nav>
  </details>
`;

class ZojServiceLinks extends HTMLElement {
  static observedAttributes = ['product'];

  #details;
  #listeners;

  connectedCallback() {
    if (!this.#details) {
      this.append(template.content.cloneNode(true));
      this.#details = this.querySelector('details');
    }
    this.#updateCurrent();
    this.#listeners = new AbortController();
    const options = { signal: this.#listeners.signal };
    this.ownerDocument.addEventListener('click', (event) => {
      if (this.#details.open && !event.composedPath().includes(this)) {
        this.#details.open = false;
      }
    }, options);
    this.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.#details.open) return;
      event.preventDefault();
      event.stopPropagation();
      this.#details.open = false;
      this.#details.querySelector('summary').focus();
    }, options);
  }

  disconnectedCallback() {
    this.#listeners?.abort();
  }

  attributeChangedCallback() {
    this.#updateCurrent();
  }

  #updateCurrent() {
    if (!this.#details) return;
    const product = this.getAttribute('product');
    for (const link of this.#details.querySelectorAll('a')) {
      if (link.dataset.product === product) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }
}

if (!customElements.get('zoj-service-links')) {
  customElements.define('zoj-service-links', ZojServiceLinks);
}
