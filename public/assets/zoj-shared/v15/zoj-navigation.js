const hosts = {
  home: 'zoj.kr',
  problems: 'problems.zoj.kr',
  contest: 'contest.zoj.kr',
  editor: 'editor.zoj.kr',
  admin: 'admin.zoj.kr',
  sso: 'sso.zoj.kr',
};
const products = [
  ['home', '홈'],
  ['problems', '문제집'],
  ['contest', '대회'],
  ['editor', '에디터'],
];
const catalogViews = [
  ['단계별로 풀기', '/problems/steps'],
  ['알고리즘별로 풀기', '/problems/algorithms'],
];
// Desktop tabs and the mobile groups are built from the same destinations.
const sections = {
  home: [],
  problems: [
    ['추천 문제', '/problems/recommendations', '문제 풀이'],
    ['문제 목록', '/problems', '문제 풀이'],
    ['문제셋', '/problems/workbooks', '문제 풀이'],
    ['제출 현황', '/problems/status', '활동'],
    ['랭킹', '/problems/rankings', '활동'],
    ['그룹', '/problems/groups', '활동'],
    ['커뮤니티', '/problems/community', '활동'],
    ['코드 입력기', '/problems/editor', '활동'],
    ['문제 제안', '/problems/publish', '활동'],
    ['티어 안내', '/problems/tiers', '이용 안내'],
    ['지원 언어', '/judge-status', '이용 안내'],
    ['도움말', '/help', '이용 안내'],
  ],
  editor: [
    ['내 문제', '/problems', '문제 제작'],
    ['제작 가이드', '/help', '문제 제작'],
    ['지원 언어', '/judge-status', '이용 안내'],
    ['도움말', '/help/faq', '이용 안내'],
  ],
  contest: [
    ['대회 목록', '/contests', '대회 참여'],
    ['대회 규칙', '/support/rules', '대회 참여'],
    ['ZOJ 인증 대회', '/support/certification', '대회 참여'],
    ['지원 언어', '/judge-status', '이용 안내'],
    ['도움말', '/support/help', '이용 안내'],
    ['대회 개최 문의', '/support/host', '대회 참여'],
  ],
  admin: [],
  sso: [],
};
const productIcons = {
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  problems:
    'M12 6C9 4 6 4 2 4v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2Zm0 0v15',
  contest:
    'M6 3h12v5c0 5-3 8-6 8s-6-3-6-8ZM6 5H2c0 4 1 6 5 7M18 5h4c0 4-1 6-5 7M12 16v5m-4 0h8',
  editor: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 3l-4 18',
};
const url = (product, path) => 'https://' + hosts[product] + path;
const homeInfo = [
  ['ZOJ 둘러보기', url('home', '/#explore')],
  ['코딩 테스트란?', url('home', '/#coding-test')],
  ['ZOJ에서 열린 대회', url('home', '/#past-contests')],
  ['ZOJ 도움말', url('home', '/support/help/')],
];
const contacts = {
  home: '/support/contact/',
  editor: '/help/contact',
  contest: '/support/contact',
  problems: '/support/contact',
  admin: '/support/contact',
  sso: '/support/contact',
};
const notice = ['공지사항', url('home', '/notices/')];
// Each service owns the default page served at its root.
const paths = products.map(([id, label]) => [label, url(id, '/')]);
const icon = (d) =>
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  d +
  '"/></svg>';
// One snapshot for the header, mobile sheet, search and the notice list.
// Navigation can remount on each route change, but the read queue belongs to the page.
const noticeEndpoint = url('sso', '/api/header-session/notices');
let noticeState = null;
class NoticeBadge extends HTMLElement {
  connectedCallback() {
    this.render();
  }
  render() {
    const id = this.getAttribute('notice-id');
    const visible = id ? noticeState?.unread.has(id) : noticeState?.unread.size;
    this.hidden = !visible;
    this.textContent = visible ? 'NEW' : '';
    this.setAttribute('data-no-i18n', '');
    this.setAttribute('aria-label', id ? '읽지 않은 공지' : '읽지 않은 공지 있음');
  }
}
if (!customElements.get('zoj-notice-badge'))
  customElements.define('zoj-notice-badge', NoticeBadge);

function trackNotices() {
  if (!window.fetch) return;
  const open = new Set();
  let current = null;
  let lastCheck = 0;
  let checking = false;
  async function load(id) {
    const options = {
      credentials: 'include',
      cache: 'no-store',
      signal: window.AbortSignal?.timeout?.(10000),
    };
    if (id) {
      options.method = 'POST';
      options.headers = { 'Content-Type': 'application/json' };
      options.body = JSON.stringify({ notice_id: id, account_id: noticeState.account });
      options.keepalive = true;
    }
    const response = await fetch(noticeEndpoint, options);
    if (!response.ok) throw new Error('Notice status unavailable');
    const data = (await response.json()).data;
    if (!Array.isArray(data?.unread_ids)) throw new Error('Invalid notice status');
    noticeState = { account: data.account_id, unread: new Set(data.unread_ids) };
    lastCheck = Date.now();
    document.querySelectorAll('zoj-notice-badge').forEach((item) => item.render());
  }
  async function update(refresh = false) {
    if (checking) return;
    checking = true;
    try {
      if (!lastCheck || refresh) await load();
      if (current && !document.hidden) open.add(current);
      // Serialize guest writes so each receipt includes the preceding cookie.
      for (const id of open) {
        open.delete(id);
        if (noticeState.unread.has(id)) await load(id);
      }
    } catch {
      // Leave the last confirmed badges in place. Retry on focus or the next poll.
      lastCheck = 0;
      open.clear();
    } finally {
      checking = false;
    }
  }
  if (window.location.origin === url('home', '')) {
    window.addEventListener('zoj:notice-open', ({ detail }) => {
      current = detail;
      if (!current || document.hidden) return;
      open.add(current);
      void update();
    });
  }
  function refresh() {
    if (document.hidden) return;
    const stale = Date.now() - lastCheck > 1000;
    if (stale || current) void update(stale);
  }
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', refresh);
  window.setInterval(refresh, 60_000);
  refresh();
}
trackNotices();

function link([title, href], active = false) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = title;
  if (href === notice[1]) a.append(document.createElement('zoj-notice-badge'));
  if (active) a.setAttribute('aria-current', 'page');
  return a;
}
// Compact detail views hide the tabs, but their destinations stay available
// in the footer. Counts and unread badges belong only in the header.
class ExploreLinks extends HTMLElement {
  connectedCallback() {
    const product = this.getAttribute('product');
    const tabs = sections[product] ?? [];
    let items = tabs.length
      ? tabs.map(([label, path]) => [label, url(product, path)])
      : paths;
    if (product === 'admin') {
      // The signed-in workspace already filters its navigation by permission.
      const entries = document.querySelectorAll('[data-admin-menu] a.nav-link');
      if (entries.length)
        items = Array.from(entries, (a) => [a.textContent.trim(), a.href]);
    }
    this.replaceChildren(...items.map((item) => link(item)));
  }
}
if (!customElements.get('zoj-explore-links'))
  customElements.define('zoj-explore-links', ExploreLinks);

// Reserve only the last measured width in this tab while SSO checks the
// account and admin shortcut. Never restore controls or identity from storage.
function reserveActions(header, signal) {
  if (!header) return;
  const key = 'zoj:header-width';
  try {
    const [viewport, width] = JSON.parse(window.sessionStorage.getItem(key) || '[]');
    if (viewport === window.innerWidth && Number.isFinite(width) && width > 0 && width < 320) {
      header.style.setProperty('--zs-pending-width', width + 'px');
    }
  } catch { /* Storage can be unavailable in private windows. */ }
  window.addEventListener('pagehide', () => {
    const actions = header.querySelector('.zoj-header__actions');
    if (!actions || actions.querySelector('zoj-header-account[state="checking"]')) return;
    const width = actions.getBoundingClientRect().width;
    if (!width) return;
    try {
      window.sessionStorage.setItem(key, JSON.stringify([window.innerWidth, width]));
    } catch { /* Optional layout hint. */ }
  }, { signal });
}

class SiteNavigation extends HTMLElement {
  static observedAttributes = [
    'data-workbook-count',
    'data-group-count',
    'data-invitation-count',
    'data-community-new',
  ];
  attributeChangedCallback() {
    this.updateBadges();
  }
  updateBadges() {
    if (this.getAttribute('product') !== 'problems') return;
    const community = url('problems', '/problems/community');
    for (const link of this.querySelectorAll('a[href="' + community + '"]')) {
      const existing = link.querySelector('.community-new');
      if (this.getAttribute('data-community-new') !== 'true')
        existing?.remove();
      else if (!existing) {
        const badge = document.createElement('span');
        badge.className = 'community-new';
        badge.setAttribute('aria-label', '새 글 있음');
        badge.textContent = 'NEW';
        link.append(badge);
      }
    }
    const href = url('problems', '/problems/groups');
    const workbooks = url('problems', '/problems/workbooks');
    for (const link of this.querySelectorAll(
      'a[href="' + href + '"], a[href="' + workbooks + '"]',
    )) {
      for (const badge of link.querySelectorAll('.group-nav-count'))
        badge.remove();
      const add = (value, label, invite = false) => {
        if (!/^\d+$/.test(value) || (invite && value === '0')) return;
        const badge = document.createElement('span');
        badge.className = 'group-nav-count' + (invite ? ' is-invited' : '');
        badge.title = label;
        badge.setAttribute('aria-label', label);
        badge.textContent = invite ? '초대 ' + value : value;
        link.append(badge);
      };
      if (link.getAttribute('href') === workbooks) {
        const count = this.getAttribute('data-workbook-count');
        add(count, '공개 및 내 문제셋 ' + count + '개');
        continue;
      }
      const count = this.getAttribute('data-group-count');
      const invitations = this.getAttribute('data-invitation-count');
      add(count, '내 그룹 ' + count + '개');
      add(invitations, '받은 초대 ' + invitations + '건', true);
    }
  }
  connectedCallback() {
    this.controller?.abort();
    this.controller = new AbortController();
    const { signal } = this.controller;
    const product = this.getAttribute('product');
    if (!Object.hasOwn(sections, product)) return;
    reserveActions(this.closest('header.zoj-header'), signal);
    const sub = sections[product];
    const account =
      product === 'sso' && window.location.pathname === '/account'
        ? ''
        : url('sso', '/account');
    const accountLinks = [
      ['내 프로필', account + '#overview'],
      ['계정 설정', account + '#profile'],
    ];
    const support = [
      ['문의', url(product, contacts[product]) + '?service=' + product],
      notice,
    ];
    this.innerHTML = `
    <nav class="zs-global" aria-label="서비스"></nav>
    <div class="zs-tools"><nav class="zs-support" aria-label="지원"></nav>
      <button type="button" aria-label="검색" aria-haspopup="dialog">${icon('M19 10.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16.4 16.4 L21 21')}</button>
      <zoj-theme-toggle></zoj-theme-toggle>
      <zoj-language></zoj-language>
      <button type="button" class="zs-toggle" aria-label="메뉴" aria-haspopup="dialog" aria-expanded="false">${icon('M3 6h18M3 12h18M3 18h18')}</button>
    </div>
    <nav class="zs-tabs" aria-label="서비스 메뉴"></nav>
    <dialog class="zs-sheet" aria-label="메뉴">
      <div class="zs-heading"><strong>메뉴</strong><button type="button" aria-label="닫기">${icon('M6 6l12 12 M6 18L18 6')}</button></div>
      <input type="search" aria-label="검색어" placeholder="서비스, 메뉴, 도움말 검색" autocomplete="off" />
      <div class="zs-results"></div>
    </dialog>`;
    const el = (s) => this.querySelector(s);
    const top = el('.zs-global'),
      tabs = el('.zs-tabs'),
      tools = el('.zs-support');
    const mobile = el('.zs-toggle'),
      search = el('.zs-tools button'),
      sheet = el('dialog'),
      field = el('input'),
      results = el('.zs-results');
    const primary = () =>
      paths.map((x, i) => link(x, products[i][0] === product));
    top.append(...primary());
    tools.append(...support.map((x) => link(x)));
    const local = () => {
      const current = window.location.pathname.replace(/\/+$/, '') || '/';
      return sub.map(([label, path]) => {
        const active =
          current === path ||
          (product === 'problems' &&
            path === '/problems' &&
            catalogViews.some(([, destination]) => current === destination)) ||
          (product === 'problems' &&
            path.startsWith('/problems/') &&
            current.startsWith(path + '/')) ||
          (path === '/problems/status' &&
            /^\/problems\/submissions(?:\/|$)/.test(current));
        const item = link([label, url(product, path)], active);
        if (product === 'problems' && path === '/problems/recommendations') {
          const badge = document.createElement('span');
          badge.className = 'weekly-new';
          badge.setAttribute('aria-label', '새 기능');
          badge.textContent = 'NEW';
          item.append(badge);
        }
        return item;
      });
    };
    let prevPath;
    const refresh = () => {
      if (prevPath === window.location.pathname) return;
      prevPath = window.location.pathname;
      const compact =
        (product === 'problems' && /^\/problems\/\d+\/?$/.test(prevPath)) ||
        (product === 'editor' && /^\/problems\/[^/]+/.test(prevPath));
      tabs.replaceChildren(...(compact ? [] : local()));
      this.updateBadges();
      const active = tabs.querySelector('[aria-current]');
      if (active)
        window.requestAnimationFrame(() => {
          tabs.scrollLeft =
            active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2;
        });
    };
    refresh();
    window.navigation?.addEventListener('currententrychange', refresh, {
      signal,
    });
    window.addEventListener('popstate', refresh, { signal });
    const menuGroup = (title, entries, kind = '') => {
      if (!entries.length) return;
      const group = document.createElement('nav');
      group.setAttribute('aria-label', title);
      group.className = 'zs-group ' + kind;
      const heading = document.createElement('h2');
      heading.textContent = title;
      group.append(heading, ...entries);
      results.append(group);
    };
    const showMenu = () => {
      menuGroup(
        '서비스 홈',
        paths.map(([label, href], i) => {
          const [id] = products[i];
          const item = link([id === 'home' ? 'ZOJ 홈' : label, href]);
          item.insertAdjacentHTML('afterbegin', icon(productIcons[id]));
          if (id === product) item.setAttribute('aria-current', 'location');
          return item;
        }),
        'zs-services',
      );
      const entries = local();
      const grouped = new Map();
      sub.forEach(([, , category], i) => {
        if (!category) return;
        if (!grouped.has(category)) grouped.set(category, []);
        grouped.get(category).push(entries[i]);
      });
      const guide = '이용 안내';
      for (const [category, links] of grouped) {
        if (category !== guide) menuGroup(category, links);
      }
      if (product === 'home')
        menuGroup(
          'ZOJ 알아보기',
          homeInfo.map((item) => link(item)),
        );
      if (product === 'admin')
        menuGroup('관리자', [link(['관리자 홈', url('admin', '/')])]);
      if (product === 'sso')
        menuGroup('통합 계정', accountLinks.map((item) => link(item)));
      menuGroup(guide, grouped.get(guide) || []);
      menuGroup(
        '고객 지원',
        support.map((item) => link(item)),
      );
      this.updateBadges();
    };
    const matches = () => {
      const q = field.value.trim().toLowerCase();
      const items = [
        ...paths,
        ...support,
        ...homeInfo,
        ...catalogViews.map(([title, path]) => [
          '문제집 / 문제 목록 / ' + title,
          url('problems', path),
        ]),
        ...accountLinks,
        ['개인정보처리방침', url('home', '/support/privacy/')],
      ];
      for (const [id, label] of products)
        for (const [title, path] of sections[id])
          items.push([label + ' / ' + title, url(id, path)]);
      const filtered = items
        .filter(
          ([label]) =>
            label.toLowerCase().includes(q) ||
            window.zojTranslate?.(label).toLowerCase().includes(q),
        )
        .map((item) => link(item));
      if (q)
        filtered.unshift(
          link([
            '문제집에서 “' + field.value.trim() + '” 검색',
            url(
              'problems',
              '/problems?q=' + encodeURIComponent(field.value.trim()),
            ),
          ]),
        );
      results.replaceChildren(...filtered);
      this.updateBadges();
    };
    const open = (isSearch) => {
      const title = isSearch ? '검색' : '전체 메뉴';
      sheet.classList.toggle('zs-drawer', !isSearch);
      sheet.setAttribute('aria-label', title);
      el('.zs-heading strong').textContent = title;
      field.hidden = !isSearch;
      field.value = '';
      results.replaceChildren();
      if (isSearch) matches();
      else showMenu();
      sheet.showModal();
      results.scrollTop = 0;
      (isSearch ? search : mobile).setAttribute('aria-expanded', 'true');
      (isSearch ? field : el('.zs-heading button')).focus();
    };
    sheet.onclose = () => {
      mobile.setAttribute('aria-expanded', 'false');
      search.setAttribute('aria-expanded', 'false');
    };
    const narrow = window.matchMedia?.('(max-width: 940px)');
    narrow?.addEventListener?.(
      'change',
      () => {
        if (
          !narrow.matches &&
          sheet.open &&
          sheet.classList.contains('zs-drawer')
        )
          sheet.close();
      },
      { signal },
    );
    el('.zs-heading button').onclick = () => sheet.close();
    sheet.onclick = (e) => {
      if (e.target.closest('a')) sheet.close();
      else if (e.target === sheet) {
        const b = sheet.getBoundingClientRect();
        if (
          e.clientX < b.left ||
          e.clientX > b.right ||
          e.clientY < b.top ||
          e.clientY > b.bottom
        )
          sheet.close();
      }
    };
    mobile.onclick = () => open(false);
    search.onclick = () => open(true);
    field.maxLength = 120;
    field.oninput = matches;
    sheet.onkeydown = (e) => {
      const list = [...results.querySelectorAll('a')];
      if (e.target === field && e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        list[0]?.click();
      }
      if (
        ['ArrowDown', 'ArrowUp'].includes(e.key) &&
        !e.isComposing &&
        list.length
      ) {
        e.preventDefault();
        const i = list.indexOf(document.activeElement);
        list[
          i < 0
            ? e.key === 'ArrowDown'
              ? 0
              : list.length - 1
            : (i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length
        ].focus();
      }
    };
    document.addEventListener(
      'keydown',
      (e) => {
        if (
          !(e.ctrlKey || e.metaKey) ||
          e.key.toLowerCase() !== 'k' ||
          e.defaultPrevented ||
          e.target.closest?.(
            'input,textarea,[contenteditable],.monaco-editor,[role="dialog"]',
          )
        )
          return;
        if (document.querySelector('dialog[open]')) return;
        e.preventDefault();
        open(true);
      },
      { signal },
    );
  }
  disconnectedCallback() {
    this.controller?.abort();
  }
}
if (!customElements.get('zoj-site-nav'))
  customElements.define('zoj-site-nav', SiteNavigation);
