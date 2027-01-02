import { connectSelect } from '../v18/zoj-select.js?v=fe16f9c82de6';
import { translate as translateCommon } from './messages.js?v=ed021397a309';

const languages = {
  ko: ['한국어', '언어 변경'],
  en: ['English', 'Change language'],
  ja: ['日本語', '言語を変更'],
  'zh-CN': ['简体中文', '切换语言'],
};
const key = 'zoj_language';
const shared = /(^|\.)zoj\.kr$/.test(window.location.hostname);
const valid = value => Object.hasOwn(languages, value);
function read() {
  try {
    const cookie = document.cookie.match(/(?:^|;\s*)zoj_language=([^;]+)/)?.[1];
    if (valid(cookie)) return cookie;
  } catch { /* Embedded login may have restricted cookie access. */ }
  try {
    const local = window.localStorage.getItem(key);
    if (valid(local)) return local;
  } catch { /* Storage is optional. */ }
  return 'ko';
}

let locale = read();
let stored = locale;
document.documentElement.lang = locale;
function choose(value) {
  if (!valid(value)) return;
  try {
    const domain = shared ? '; Domain=zoj.kr' : '';
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = key + '=' + value + '; Max-Age=31536000; Path=/; SameSite=Lax' + domain + secure;
  } catch { /* Allow a session-only choice. */ }
  try { window.localStorage.setItem(key, value); } catch { /* Private mode. */ }
  stored = read();
  apply(value);
}

class LanguagePicker extends HTMLElement {
  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <link rel="stylesheet" href="${new URL('../v18/zoj-select.css?v=0aef7f6fd4e9', import.meta.url)}">
      <link rel="stylesheet" href="${new URL('./zoj-language.css?v=745fa49f648e', import.meta.url)}">
      <form hidden>
        <label for="locale" id="lang-label" hidden></label>
        <select id="locale" hidden></select>
        <svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><path d="M2.5 12h19"/>
        </svg>
      </form>`;
    // Shadow stylesheets do not block first paint. Keep the native-sized
    // combobox hidden until its icon layout is available.
    const form = root.querySelector('form');
    const style = root.querySelector('link:last-of-type');
    const reveal = () => { form.hidden = false; };
    style.addEventListener('load', reveal, { once: true });
    style.addEventListener('error', reveal, { once: true });
    if (style.sheet) reveal();
    this.select = root.querySelector('select');
    for (const [code, [label]] of Object.entries(languages)) {
      const option = new window.Option(label, code);
      option.lang = code;
      this.select.add(option);
    }
    this.select.onchange = () => {
      if (this.select.value !== locale) choose(this.select.value);
    };
    form.onsubmit = event => event.preventDefault();
  }
  connectedCallback() {
    this.select.value = locale;
    this.detach = connectSelect(this.select);
    this.shadowRoot.querySelectorAll('[role=option]').forEach((item, i) => {
      item.lang = this.select.options[i].lang;
    });
    this.sync();
    window.addEventListener('zoj:languagechange', this.sync);
  }
  disconnectedCallback() {
    window.removeEventListener('zoj:languagechange', this.sync);
    this.detach?.();
  }
  sync = () => {
    const [name, label] = languages[locale];
    const button = this.shadowRoot.querySelector('button');
    this.shadowRoot.querySelector('label').textContent = label;
    button.setAttribute('aria-label', label + ' · ' + name);
    button.title = label + ' · ' + name;
    if (this.select.value !== locale) {
      this.select.value = locale;
      this.select.dispatchEvent(new window.Event('change'));
    }
  };
}
customElements.define('zoj-language', LanguagePicker);

// Translate only known interface copy, never form data, submissions or rich text.
// Keep the source for every changed node so switching languages preserves DOM
// identity, input state, and subsequent updates from the rendering framework.
const excluded = [
  'script','style','template','noscript','[contenteditable]:not([contenteditable=false])',
  // The verdict diagram contains localized sample labels, not submitted code.
  'pre:not([data-zoj-judge-section="verdicts"] .judge-verdict-visual)',
  'code:not([data-zoj-judge-section="verdicts"] .judge-verdict-visual > code)',
  'kbd','samp','math','.katex','.monaco-editor','.cm-editor','.view-lines',
  '[translate=no]','[data-no-i18n]','zoj-language','option:not([value])','[dir=auto]',
  '.zoj-statement','.prose','.markdown-body','.notice-body','.notice-content','.practice-user-text',
  '.solver-affiliations','.solver-status-message','.solver-card-link','.practice-detail-title > :not(.zoj-tier)',
  '.practice-catalog-heading a','.practice-catalog-source','.board-file','.board-thread h1','.board-article h1','.practice-post-title','.board-mark','.practice-group-post strong',
  '.zoj-header__account-identity','.zoj-header__account-name','.zoj-header__account-email','.zoj-header__account-handle',
  '.zoj-inbox-message','.team-name','.contest-name','.problem-title','.profile-bio',
  '.zoj-terms-more .zoj-terms-sections','.agreement-document',
  '.contest-public-hero-title','.zoj-problem-drawer__title','.contest-team-roster-name',
  '.practice-group-row-body > strong','a[href*="/notices/"] .title','.notice-title',
  '.board-content','.practice-post-meta .author-name',
  '.problem-statement','.statement-body','.markdown','.markdown-content','.user-content',
  '[data-user-content]', '.cm-content', '.CodeMirror', '.ql-editor',
].join(',');
const attributes = ['placeholder', 'aria-label', 'title', 'alt', 'aria-description', 'data-label'];
// Service modules register their own UI copy without shipping it to other apps.
let translateService;
window.zojRegisterTranslations = translator => {
  if (typeof translator !== 'function') return;
  translateService = translator;
  if (locale !== 'ko') render();
};
function translate(label, language, count) {
  if (language === 'ko') return label;
  return translateService?.(label, language, count) ?? translateCommon(label, language);
}
const sources = new WeakMap();
function update(node, attr = '') {
  const text = attr ? node.getAttribute(attr) : node.data;
  const record = sources.get(node);
  const prev = record?.[attr];
  const raw = text === prev?.output ? prev?.raw : text;
  if (!raw) {
    if (prev) delete record[attr];
    return;
  }
  if (!prev && !/[가-힣]/.test(raw)) return;
  const label = raw.trim().replace(/\s+/g, ' ');
  const previous = !attr && node.previousSibling;
  const count = previous?.nodeType === 3 && previous.data.trim();
  const value = label === '문제' && count && /^[0-9,]+$/.test(count)
    ? translate(count + label, locale).slice(count.length)
    : translate(label, locale, count || undefined);
  const output = label === value ? raw : raw.replace(raw.trim(), () => value);
  if (output === text && text === prev?.output) return;
  if (output !== raw) {
    const saved = record || {};
    saved[attr] = { raw, output };
    sources.set(node, saved);
  } else if (prev) delete record[attr];
  if (output === text) return;
  if (attr) node.setAttribute(attr, output);
  else node.data = output;
}

let observed = new WeakSet();
const observer = new window.MutationObserver(records => {
  for (const record of records) {
    const target = record.target.nodeType === 3 ? record.target.parentElement : record.target;
    if (!target || target.closest?.(excluded)) continue;
    if (record.type !== 'attributes' && target.localName === 'textarea') continue;
    if (record.attributeName === 'label' && target.localName !== 'optgroup') continue;
    if (record.attributeName === 'data-no-i18n') visit(target);
    else if (record.type === 'attributes') update(target, record.attributeName);
    else if (record.type === 'characterData') {
      update(record.target);
      const unit = record.target.nextSibling;
      if (sources.get(unit)?.['']) update(unit);
    }
    else for (const node of record.addedNodes) if (node.isConnected) visit(node);
  }
});
function visit(node) {
  if (node.nodeType === 3) {
    if (sources.has(node) || /[가-힣]/.test(node.data)) update(node);
    return;
  }
  if (node.nodeType !== 1 || node.matches(excluded)) return;
  if (node.localName === 'optgroup' && node.hasAttribute('label')) update(node, 'label');
  for (const attr of attributes) if (node.hasAttribute(attr)) update(node, attr);
  // Translate the field hint, never the text a user typed or its default value.
  if (node.localName === 'textarea') return;
  if (node.shadowRoot) observe(node.shadowRoot);
  for (let child = node.firstChild; child; child = child.nextSibling) visit(child);
}
function observe(root) {
  if (locale !== 'ko' && !observed.has(root)) {
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributeFilter: [...attributes, 'label', 'data-no-i18n'] });
    observed.add(root);
  }
  for (const node of root.children) visit(node);
}

function apply(next) {
  if (!valid(next) || next === locale) return;
  locale = next;
  document.documentElement.lang = locale;
  render();
  window.dispatchEvent(new window.CustomEvent('zoj:languagechange', { detail: { language: locale } }));
}
function refresh() {
  const value = read();
  if (value !== stored) {
    stored = value;
    apply(value);
  }
}
window.addEventListener('pageshow', refresh);
window.addEventListener('focus', refresh);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
window.addEventListener('storage', event => { if (event.key === key) refresh(); });
window.zojTranslate = text => translate(text, locale);

function render() {
  if (locale === 'ko') {
    observer.disconnect();
    observed = new WeakSet();
  }
  observe(document);
}

// The practice pledge can be the very first UI, before a header is mounted.
function mountDialogPicker(dialog) {
  if (!dialog.matches?.('dialog.zoj-agreement')) return;
  const row = dialog.querySelector('.zoj-agreement-kicker');
  if (row && !row.querySelector('zoj-language')) {
    const picker = document.createElement('zoj-language');
    picker.setAttribute('dialog', '');
    row.append(picker);
  }
}
new window.MutationObserver(records => {
  for (const record of records) record.addedNodes.forEach(mountDialogPicker);
}).observe(document.body, { childList: true });
document.querySelectorAll('dialog.zoj-agreement').forEach(mountDialogPicker);

// Lazy-loaded elements can acquire their shadow roots after initial mounting.
for (const name of ['zoj-site-footer', 'zoj-contact-form', 'zoj-header-account', 'zoj-inbox']) {
  customElements.whenDefined(name).then(() => {
    if (locale !== 'ko') document.querySelectorAll(name).forEach(visit);
  });
}
function start() {
  if (locale !== 'ko') render();
}
if (document.readyState === 'complete') start();
else window.addEventListener('DOMContentLoaded', start, { once: true });
