const defaultContestOrigin = 'https://contest.zoj.kr';
const pollMs = 60_000;
const reminderWindowMs = 60 * 60_000;
const storageKey = 'zoj.contest-reminder.dismissed.v1';
const kst = 'Asia/Seoul';
const day = new Intl.DateTimeFormat('ko-KR', { timeZone: kst, month: 'long', day: 'numeric' });
const time = new Intl.DateTimeFormat('ko-KR', { timeZone: kst, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const calendarDay = new Intl.DateTimeFormat('ko-KR', { timeZone: kst, year: 'numeric', month: 'numeric', day: 'numeric' });

const template = document.createElement('template');
template.innerHTML = `
  <aside class="zoj-contest-reminder__card" aria-label="참가 대회 알림">
    <a class="zoj-contest-reminder__link">
      <span class="zoj-contest-reminder__icon" aria-hidden="true">
        <svg data-icon="upcoming" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 4 2 7m17-3 3 3M6 19l-2 2m14-2 2 2"/>
        </svg>
        <svg data-icon="live" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
          <circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.7" fill="currentColor" stroke="none"/>
        </svg>
      </span>
      <span class="zoj-contest-reminder__content">
        <span class="zoj-contest-reminder__label">내 참가 대회</span>
        <strong class="zoj-contest-reminder__title"></strong>
        <span class="zoj-contest-reminder__detail"></span>
        <span class="zoj-contest-reminder__action">
          대회로 이동
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 12h15m-6-6 6 6-6 6"/>
          </svg>
        </span>
      </span>
    </a>
    <button type="button" class="zoj-contest-reminder__close" aria-label="대회 알림 닫기">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
        <path d="m6 6 12 12M18 6 6 18"/>
      </svg>
    </button>
    <span class="zoj-contest-reminder__announcement" role="status"></span>
  </aside>
`;

function reminderDetail(reminder, phase, now) {
  const moment = phase === 'live' ? reminder.end : reminder.start;
  const date = calendarDay.format(moment) === calendarDay.format(now) ? '오늘' : day.format(moment);
  const clock = `${date} ${time.format(moment)}`;
  if (phase === 'live') return `진행 중 · ${clock} 종료`;
  const minutes = Math.ceil((reminder.start - now) / 60_000);
  return `${minutes === 60 ? '1시간' : `${minutes}분`} 후 시작 · ${clock}`;
}

function parseItems(items) {
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    if (typeof item?.contest_id !== 'string' || !item.contest_id ||
        typeof item.title !== 'string' || !item.title) return [];
    const start = Date.parse(item.start_at);
    const end = Date.parse(item.end_at);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) return [];
    return [{ id: item.contest_id, title: item.title, start, end }];
  }).sort((first, second) => first.start - second.start || first.id.localeCompare(second.id));
}

function readDismissed(viewer) {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(storageKey));
    if (saved?.viewer === viewer && Array.isArray(saved.keys)) return new Set(saved.keys);
  } catch {
    // A blocked or unavailable browser store still allows dismissal in this page.
  }
  return new Set();
}

class ContestReminder extends HTMLElement {
  static observedAttributes = ['current-contest-id', 'viewer-state'];

  #elements;
  #observer;
  #poll;
  #clock;
  #request;
  #viewer = null;
  #items = [];
  #dismissed = new Set();
  #displayedKey = null;
  #viewerState;
  #clockOffset = 0;

  connectedCallback() {
    if (!this.#elements) {
      this.hidden = true;
      this.append(template.content.cloneNode(true));
      this.#elements = {
        link: this.querySelector('.zoj-contest-reminder__link'),
        title: this.querySelector('.zoj-contest-reminder__title'),
        detail: this.querySelector('.zoj-contest-reminder__detail'),
        announcement: this.querySelector('.zoj-contest-reminder__announcement'),
      };
      this.querySelector('.zoj-contest-reminder__close').addEventListener('click', this.#dismiss);
    }
    this.#viewerState = this.#readViewerState();
    if (this.parentElement) {
      this.#observer = new window.MutationObserver(this.#syncViewerState);
      this.#observer.observe(this.parentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['state'] });
    }
    document.addEventListener('visibilitychange', this.#refresh);
    window.addEventListener('focus', this.#refresh);
    window.addEventListener('pageshow', this.#refresh);
    window.addEventListener('zoj-account-logged-out', this.#clearSession);
    this.#poll = window.setInterval(this.#refresh, pollMs);
    this.#clock = window.setInterval(() => {
      if (!document.hidden && this.#items.length) this.#render();
    }, 1_000);
    void this.#refresh();
  }

  disconnectedCallback() {
    this.#observer?.disconnect();
    document.removeEventListener('visibilitychange', this.#refresh);
    window.removeEventListener('focus', this.#refresh);
    window.removeEventListener('pageshow', this.#refresh);
    window.removeEventListener('zoj-account-logged-out', this.#clearSession);
    window.clearInterval(this.#poll);
    window.clearInterval(this.#clock);
    this.#clearSession();
  }

  attributeChangedCallback(name) {
    if (!this.isConnected || !this.#elements) return;
    if (name === 'viewer-state') this.#syncViewerState();
    else this.#render();
  }

  #readViewerState() {
    return this.getAttribute('viewer-state') ??
      this.parentElement?.querySelector('zoj-header-account')?.getAttribute('state');
  }

  #syncViewerState = () => {
    const state = this.#readViewerState();
    if (state === this.#viewerState) return;
    this.#viewerState = state;
    if (state === 'signed-out' || state === 'signed-in') this.#clearSession();
    if (state === 'signed-in') void this.#refresh();
  };

  #clearSession = () => {
    this.#request?.abort();
    this.#request = undefined;
    this.#viewer = null;
    this.#items = [];
    this.#dismissed = new Set();
    this.#render();
  };

  #origin() {
    return this.getAttribute('contest-origin') ||
      (this.getAttribute('product') === 'contest' ? window.location.origin : defaultContestOrigin);
  }

  #refresh = async () => {
    if (document.hidden || this.#request || this.#viewerState === 'signed-out') return;
    const controller = new AbortController();
    this.#request = controller;
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(new URL('/api/public/contest-reminders', this.#origin()), {
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Reminder status unavailable');
      const { data } = await response.json();
      if (this.#request !== controller) return;
      const viewer = typeof data?.viewer === 'string' && data.viewer ? data.viewer : null;
      if (viewer !== this.#viewer) {
        this.#viewer = viewer;
        this.#dismissed = viewer ? readDismissed(viewer) : new Set();
      }
      this.#items = viewer ? parseItems(data.items) : [];
      const serverTime = Date.parse(data?.server_time);
      this.#clockOffset = Number.isFinite(serverTime) ? serverTime - Date.now() : 0;
      this.#render();
    } catch {
      if (this.#request !== controller) return;
      this.#items = [];
      this.#render();
    } finally {
      window.clearTimeout(timeout);
      if (this.#request === controller) this.#request = undefined;
    }
  };

  #render() {
    const now = Date.now() + this.#clockOffset;
    const current = this.getAttribute('current-contest-id');
    let next;
    for (const item of this.#items) {
      if (item.id === current || now >= item.end || item.start - now > reminderWindowMs) continue;
      const phase = now < item.start ? 'upcoming' : 'live';
      const key = JSON.stringify([item.id, item.start, phase]);
      if (this.#dismissed.has(key)) continue;
      const candidate = { item, phase, key };
      if (phase === 'live') {
        next = candidate;
        break;
      }
      next ??= candidate;
    }
    if (!next) {
      this.hidden = true;
      if (this.#displayedKey) {
        this.#elements.link.removeAttribute('href');
        this.#elements.title.textContent = '';
        this.#elements.detail.textContent = '';
        this.#elements.announcement.textContent = '';
      }
      this.#displayedKey = null;
      return;
    }

    const { link, title, detail, announcement } = this.#elements;
    const detailText = reminderDetail(next.item, next.phase, now);
    if (detail.textContent !== detailText) detail.textContent = detailText;
    if (title.textContent !== next.item.title) title.textContent = next.item.title;
    if (next.key !== this.#displayedKey) {
      link.href = new URL(`/contests/${encodeURIComponent(next.item.id)}`, this.#origin()).href;
      this.dataset.phase = next.phase;
      this.#displayedKey = next.key;
      this.hidden = false;
      announcement.textContent = `${next.item.title} · ${detailText}`;
    }
  }

  #dismiss = () => {
    if (!this.#displayedKey) return;
    const keyboardFocus = this.contains(document.activeElement);
    this.#dismissed.add(this.#displayedKey);
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({
        viewer: this.#viewer, keys: [...this.#dismissed].slice(-30),
      }));
    } catch {
      // The in-memory dismissal still applies.
    }
    this.#render();
    if (keyboardFocus && this.hidden) {
      this.parentElement?.querySelector('a[href]')?.focus({ preventScroll: true });
    }
  };
}

if (!customElements.get('zoj-contest-reminder')) {
  customElements.define('zoj-contest-reminder', ContestReminder);
}
