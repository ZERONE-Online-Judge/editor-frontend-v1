// Load before the first stylesheet. All ZOJ hosts share this display preference,
// including the sign-in iframe. It is independent of the code editor preference.
(() => {
  'use strict';
  const key = 'zoj_theme';
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const lightColor = meta?.content;
  const shared = /(^|\.)zoj\.kr$/.test(window.location.hostname);

  function read() {
    try {
      const choice = document.cookie.match(/(?:^|;\s*)zoj_theme=(dark|light)(?:;|$)/);
      if (choice) return choice[1];
    } catch { /* Storage may be disabled in an embedded document. */ }
    try {
      return window.localStorage.getItem(key) === 'dark' ? 'dark' : 'light';
    } catch {
      return root.dataset.zojTheme || 'light';
    }
  }

  function apply(theme) {
    root.dataset.zojTheme = theme;
    if (meta) meta.content = theme === 'dark' ? '#141414' : lightColor;
    for (const control of document.querySelectorAll('zoj-theme-toggle')) {
      control.update();
    }
  }

  function toggle() {
    const theme = root.dataset.zojTheme === 'dark' ? 'light' : 'dark';
    const domain = shared ? '; Domain=zoj.kr' : '';
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    try {
      document.cookie = key + '=' + theme + '; Path=/; Max-Age=31536000; SameSite=Lax' + domain + secure;
    } catch { /* Fall back to this origin. */ }
    try { window.localStorage.setItem(key, theme); } catch { /* Keep the in-page choice. */ }
    apply(theme);
  }

  class ThemeToggle extends HTMLElement {
    connectedCallback() {
      if (!this.button) {
        this.button = document.createElement('button');
        this.button.type = 'button';
        this.button.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"
          stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path class="zs-moon" d="M20.8 14.1A9 9 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9Z"/>
          <g class="zs-sun"><circle cx="12" cy="12" r="4"/>
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>
          </g></svg>`;
        this.button.addEventListener('click', toggle);
        this.append(this.button);
      }
      this.update();
    }

    update() {
      const label = root.dataset.zojTheme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
      this.button.title = label;
      this.button.setAttribute('aria-label', label);
    }
  }

  customElements.define('zoj-theme-toggle', ThemeToggle);
  const sync = () => apply(read());
  sync();
  window.addEventListener('pageshow', sync);
  window.addEventListener('focus', sync);
  window.addEventListener('storage', (event) => { if (event.key === key) sync(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
})();
