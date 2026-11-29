import { serviceUrl } from './zoj-service-destinations.js';

const stylesheet = new URL('./zoj-public-notices.css', import.meta.url);
const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Seoul',
});
const template = document.createElement('template');
template.innerHTML = `
  <section aria-labelledby="notices-title">
    <div class="notices-inner">
      <header>
        <div><h2 id="notices-title">공지사항</h2><p>서비스 업데이트와 점검 안내</p></div>
        <a class="all-notices">전체 보기 <span aria-hidden="true">→</span></a>
      </header>
      <p class="status" role="status">공지사항을 불러오는 중입니다.</p>
      <button type="button" hidden>다시 확인하기</button>
      <ul hidden></ul>
    </div>
  </section>
`;

class ZojPublicNotices extends HTMLElement {
  #request;
  #timer;
  #signature;
  #list;
  #status;
  #retry;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = stylesheet;
    root.append(css, template.content.cloneNode(true));
    root.querySelector('.all-notices').href = serviceUrl('home', 'notices/');
    this.#list = root.querySelector('ul');
    this.#status = root.querySelector('.status');
    this.#retry = root.querySelector('button');
    this.#retry.addEventListener('click', () => void this.#load());
  }

  connectedCallback() {
    void this.#load();
    this.#timer = window.setInterval(() => {
      if (!document.hidden) void this.#load();
    }, 15_000);
  }

  disconnectedCallback() {
    window.clearInterval(this.#timer);
    this.#request?.abort();
    this.#request = undefined;
  }

  async #load() {
    if (this.#request) return;
    const request = new AbortController();
    this.#request = request;
    this.#retry.disabled = true;
    try {
      const response = await fetch('/api/public/service-notices', {
        credentials: 'omit', signal: request.signal,
      });
      if (!response.ok) throw new Error('Notice feed unavailable');
      const { data } = await response.json();
      const notices = Array.isArray(data) ? data : data?.items;
      if (!Array.isArray(notices)) throw new Error('Invalid notice feed');
      if (!request.signal.aborted) this.#render(notices);
    } catch {
      if (!request.signal.aborted) {
        this.#status.textContent = '공지사항을 불러오지 못했습니다.';
        this.#status.hidden = this.#retry.hidden = false;
      }
    } finally {
      if (this.#request === request) {
        this.#request = undefined;
        this.#retry.disabled = false;
      }
    }
  }

  #render(notices) {
    const latest = notices
      .filter((notice) => typeof notice?.service_notice_id === 'string' && typeof notice.title === 'string')
      .map((notice) => ({ id: notice.service_notice_id, title: notice.title, emergency: Boolean(notice.emergency), date: notice.published_at }))
      .sort((a, b) => Number(b.emergency) - Number(a.emergency) || Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 5);
    const signature = JSON.stringify(latest);
    if (signature !== this.#signature) {
      this.#list.replaceChildren(...latest.map(this.#row));
      this.#signature = signature;
    }
    this.#list.hidden = !latest.length;
    this.#retry.hidden = true;
    this.#status.hidden = Boolean(latest.length);
    this.#status.textContent = latest.length ? '' : '등록된 공지사항이 없습니다.';
  }

  #row(notice) {
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.href = serviceUrl('home', `notices/${encodeURIComponent(notice.id)}`);
    const badge = document.createElement('span');
    badge.className = notice.emergency ? 'badge emergency' : 'badge';
    badge.textContent = notice.emergency ? '긴급' : '공지';
    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = notice.title;
    const time = document.createElement('time');
    const date = new Date(notice.date);
    if (Number.isFinite(date.getTime())) {
      time.dateTime = notice.date;
      time.textContent = dateFormatter.format(date);
    }
    const arrow = document.createElement('span');
    arrow.className = 'arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';
    link.append(badge, title, time, arrow);
    row.append(link);
    return row;
  }
}

if (!customElements.get('zoj-public-notices')) {
  customElements.define('zoj-public-notices', ZojPublicNotices);
}
