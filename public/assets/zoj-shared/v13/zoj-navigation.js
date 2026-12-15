const hosts = {
  home: 'zoj.kr',
  problems: 'problems.zoj.kr',
  contest: 'contest.zoj.kr',
  editor: 'editor.zoj.kr',
  admin: 'admin.zoj.kr',
  sso: 'sso.zoj.kr',
};
const products = [
  ['home', '홈', '/'],
  ['problems', '문제집', '/problems'],
  ['contest', '대회', '/contests'],
  ['editor', '에디터', '/problems'],
];
const sections = {
  home: [],
  problems: [
    ['문제집 홈', '/'],
    ['문제 목록', '/problems'],
    ['문제셋', '/problems/workbooks'],
    ['제출 현황', '/problems/status'],
    ['그룹', '/problems/groups'],
    ['커뮤니티', '/problems/community'],
    ['문제 제안', '/problems/publish'],
    ['지원 언어', '/judge-status'],
    ['도움말', '/help'],
  ],
  editor: [
    ['에디터 소개', '/'],
    ['내 문제', '/problems'],
    ['제작 가이드', '/help'],
    ['지원 언어', '/judge-status'],
    ['도움말', '/help/faq'],
  ],
  contest: [
    ['대회 홈', '/'],
    ['대회 목록', '/contests'],
    ['참가 방법', '/support'],
    ['대회 규칙', '/support/rules'],
    ['지원 언어', '/judge-status'],
    ['도움말', '/support/help'],
    ['대회 개최 문의', '/support/host'],
  ],
  admin: [],
  sso: [],
};
const contacts = {
  home: '/support/contact/',
  editor: '/help/contact',
  contest: '/support/contact',
  problems: '/support/contact',
  admin: '/support/contact',
  sso: '/support/contact',
};
const url = (product, path) => 'https://' + hosts[product] + path;
const notice = ['공지사항', url('home', '/notices/')];
const paths = products.map(([id, label, path]) => [label, url(id, path)]);
const icon = (d) =>
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="' +
  d +
  '"/></svg>';
function link([title, href], active = false) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = title;
  if (active) a.setAttribute('aria-current', 'page');
  return a;
}
class SiteNavigation extends HTMLElement {
  connectedCallback() {
    this.controller?.abort();
    this.controller = new AbortController();
    const { signal } = this.controller;
    const product = this.getAttribute('product');
    if (!Object.hasOwn(sections, product)) return;
    const sub = sections[product];
    const support = [
      ['문의', url(product, contacts[product]) + '?service=' + product],
      notice,
    ];
    this.innerHTML = `
    <nav class="zs-global" aria-label="서비스"></nav>
    <div class="zs-tools"><nav class="zs-support" aria-label="지원"></nav>
      <button type="button" aria-label="검색" aria-haspopup="dialog">${icon('M19 10.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16.4 16.4 L21 21')}</button>
      <button type="button" class="zs-toggle" aria-label="메뉴" aria-haspopup="dialog">${icon('M3 6h18M3 12h18M3 18h18')}</button>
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
            path.startsWith('/problems/') &&
            current.startsWith(path + '/')) ||
          (path === '/problems/status' &&
            /^\/problems\/submissions(?:\/|$)/.test(current));
        return link([label, url(product, path)], active);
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
    const menuGroup = (entries) => {
      if (!entries.length) return;
      const group = document.createElement('div');
      group.append(...entries);
      results.append(group);
    };
    const matches = () => {
      const q = field.value.trim().toLowerCase();
      const items = [
        ...paths,
        ...support,
        ['ZOJ 소개', url('home', '/#explore')],
        ['코딩 테스트란?', url('home', '/#coding-test')],
        ['ZOJ에서 열린 대회', url('home', '/#past-contests')],
        ['ZOJ 도움말', url('home', '/support/help/')],
        ['계정 관리', url('sso', '/account')],
        ['개인정보처리방침', url('home', '/support/privacy/')],
      ];
      for (const [id, label] of products)
        for (const [title, path] of sections[id])
          items.push([label + ' · ' + title, url(id, path)]);
      const filtered = items
        .filter(([label]) => label.toLowerCase().includes(q))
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
    };
    function open(isSearch) {
      sheet.setAttribute('aria-label', isSearch ? '검색' : '메뉴');
      el('.zs-heading strong').textContent = isSearch ? '검색' : '메뉴';
      field.hidden = !isSearch;
      field.value = '';
      results.replaceChildren();
      if (isSearch) matches();
      else {
        menuGroup(primary());
        menuGroup(local());
        if (product === 'home')
          menuGroup([link(['도움말', url('home', '/support/help/')])]);
        menuGroup(support.map((x) => link(x)));
      }
      sheet.showModal();
      (isSearch ? field : el('.zs-heading button')).focus();
    }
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
      if (['ArrowDown', 'ArrowUp'].includes(e.key) && list.length) {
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
