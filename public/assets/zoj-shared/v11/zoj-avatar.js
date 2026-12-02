const avatarPath = /^\/api\/public\/avatars\/([^/]{1,1536})\/[0-9a-f]{64}\.webp$/;
const fallbackText = new WeakMap();

export function safeAvatarUrl(value, ssoOrigin = window.location.origin) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value, window.location.origin);
    const configuredOrigin = new URL(ssoOrigin, window.location.origin).origin;
    const trusted = url.origin === 'https://sso.zoj.kr' || url.origin === window.location.origin
      || url.origin === configuredOrigin;
    const match = avatarPath.exec(url.pathname);
    if (!trusted || !['http:', 'https:'].includes(url.protocol) || url.username || url.password
      || url.search || url.hash || !match) return null;
    const accountId = decodeURIComponent(match[1]);
    const characters = [...accountId];
    const unsafeCharacter = characters.some((character) => {
      const code = character.codePointAt(0);
      return character === '/' || character === '\\' || code < 32 || code === 127;
    });
    if (!accountId || characters.length > 128 || accountId === '.' || accountId === '..'
      || unsafeCharacter) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function renderAvatar(element, profile = {}, { ssoOrigin } = {}) {
  const emoji = profile?.avatar_emoji || '';
  const fallback = emoji || (profile?.handle || profile?.email || '').charAt(0).toUpperCase();
  fallbackText.set(element, fallback);
  const photo = safeAvatarUrl(profile?.avatar_url, ssoOrigin);
  element.dataset.emoji = String(Boolean(emoji));
  element.dataset.photo = String(Boolean(photo));
  element.hidden = !photo && !fallback;

  if (!photo) {
    element.replaceChildren(document.createTextNode(fallback));
    return;
  }
  const current = element.firstElementChild;
  if (current?.tagName === 'IMG' && current.getAttribute('src') === photo) return;

  const image = document.createElement('img');
  image.alt = '';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.style.cssText = 'display:block;width:100%;height:100%;object-fit:cover;border-radius:inherit;';
  image.addEventListener('error', () => {
    if (element.firstElementChild !== image) return;
    const currentFallback = fallbackText.get(element) || '';
    element.dataset.photo = 'false';
    element.hidden = !currentFallback;
    element.replaceChildren(document.createTextNode(currentFallback));
  }, { once: true });
  image.src = photo;
  element.replaceChildren(image);
}

class ZojAvatar extends HTMLElement {
  static observedAttributes = ['avatar-url', 'emoji', 'handle', 'email', 'sso-origin'];

  connectedCallback() {
    this.#render();
  }

  attributeChangedCallback() {
    this.#render();
  }

  #render() {
    renderAvatar(this, {
      avatar_url: this.getAttribute('avatar-url'),
      avatar_emoji: this.getAttribute('emoji'),
      handle: this.getAttribute('handle'),
      email: this.getAttribute('email'),
    }, { ssoOrigin: this.getAttribute('sso-origin') || window.location.origin });
  }
}

if (!customElements.get('zoj-avatar')) {
  customElements.define('zoj-avatar', ZojAvatar);
}
