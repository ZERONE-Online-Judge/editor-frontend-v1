const badgeTemplate = document.createElement('template');
const styleUrl = new URL('./zoj-service-master-badge.css', import.meta.url);
badgeTemplate.innerHTML = `
  <link rel="stylesheet" href="${styleUrl.href}">
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false">
    <path fill="#087bd4" d="M8.6 1.9a2 2 0 0 1 2.8 0l1.1 1.1 1.6-.1a2 2 0 0 1 2 2l-.1 1.6 1.1 1.1a2 2 0 0 1 0 2.8L16 11.6l.1 1.6a2 2 0 0 1-2 2l-1.6-.1-1.1 1.1a2 2 0 0 1-2.8 0l-1.1-1.1-1.6.1a2 2 0 0 1-2-2l.1-1.6-1.1-1.1a2 2 0 0 1 0-2.8L4 6.6l-.1-1.6a2 2 0 0 1 2-2l1.6.1z" transform="translate(0 .9)"/>
    <path d="m6.6 10 2.2 2.3 4.6-4.7" fill="none" stroke="white" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

class ZojServiceMasterBadge extends HTMLElement {
  connectedCallback() {
    if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', '서비스 관리자');
    if (!this.hasAttribute('title')) this.title = '서비스 관리자';
    this.setAttribute('role', 'img');
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' }).append(badgeTemplate.content.cloneNode(true));
  }
}

if (!customElements.get('zoj-service-master-badge')) {
  customElements.define('zoj-service-master-badge', ZojServiceMasterBadge);
}
