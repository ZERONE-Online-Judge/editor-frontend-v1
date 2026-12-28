const serviceDestinations = [
  { product: 'home', label: '홈', href: 'https://zoj.kr/' },
  {
    product: 'problems',
    label: '문제집',
    href: 'https://problems.zoj.kr/problems',
  },
  {
    product: 'contest',
    label: '대회',
    href: 'https://contest.zoj.kr/contests',
  },
  {
    product: 'editor',
    label: '에디터',
    href: 'https://editor.zoj.kr/problems',
  },
  {
    product: 'developer',
    label: '디벨로퍼 센터',
    href: 'https://developer.zoj.kr/',
  },
];
const serviceUrl = (id, path) =>
  new URL(
    '/' + path,
    serviceDestinations.find((item) => item.product === id).href,
  ).href;

const stylesheet = new URL('./zoj-site-footer.css?v=149eb58d9b41', import.meta.url);
const mark = new URL('../v5/zoj-mark.png', import.meta.url);
const footer = document.createElement('template');
const home = serviceDestinations.find(({ product }) => product === 'home');
const notices = ['공지사항', serviceUrl('home', 'notices/')];
const privacy = ['개인정보처리방침', serviceUrl('home', 'support/privacy/')];
const judge = ['채점 안내', serviceUrl('contest', 'judge-status')];
const profiles = {
  home: {
    description: '프로그래밍 대회, 문제 제작, 알고리즘 풀이',
    explore: [
      ['ZOJ 둘러보기', serviceUrl('home', '#explore')],
      ['코딩 테스트란?', serviceUrl('home', '#coding-test')],
      ['ZOJ에서 열린 대회', serviceUrl('home', '#past-contests')],
      ['ZOJ 소개', serviceUrl('home', 'about/')],
      ['대회 소개', serviceUrl('home', 'services/contest/')],
      ['에디터 소개', serviceUrl('home', 'services/editor/')],
      ['문제집 소개', serviceUrl('home', 'services/problems/')],
      notices,
    ],
    support: [
      ['도움말', serviceUrl('home', 'support/help/')],
      ['문의', serviceUrl('home', 'support/contact/')],
      privacy,
    ],
  },
  contest: {
    description: '프로그래밍 대회',
    explore: [['대회 목록', serviceUrl('contest', 'contests')], notices, judge],
    support: [
      ['대회 참가 규정', serviceUrl('contest', 'support/rules')],
      ['대회 도움말', serviceUrl('contest', 'support/help')],
      ['대회 개최 문의', serviceUrl('contest', 'support/host')],
      ['대회 문의', serviceUrl('contest', 'support/contact')],
      privacy,
    ],
  },
  editor: {
    description: '알고리즘 문제 제작과 검증',
    explore: [
      ['내 문제', serviceUrl('editor', 'problems')],
      ['에디터 소개', serviceUrl('editor', '')],
      ['제작 가이드', serviceUrl('editor', 'help')],
      ['채점 안내', serviceUrl('editor', 'judge-status')],
      notices,
    ],
    support: [
      ['에디터 도움말', serviceUrl('editor', 'help/faq')],
      ['에디터 문의', serviceUrl('editor', 'help/contact')],
      privacy,
    ],
  },
  problems: {
    description: '알고리즘 문제 풀이와 학습',
    explore: [
      ['문제 목록', serviceUrl('problems', 'problems')],
      ['문제셋', serviceUrl('problems', 'problems/workbooks')],
      ['그룹', serviceUrl('problems', 'problems/groups')],
      ['제출 현황', serviceUrl('problems', 'problems/status')],
      notices,
    ],
    support: [
      ['채점 안내', serviceUrl('problems', 'judge-status')],
      ['문제집 도움말', serviceUrl('problems', 'help')],
      ['문의', serviceUrl('problems', 'support/contact?service=problems')],
      privacy,
    ],
  },
  admin: {
    description: 'ZOJ 서비스 운영',
    explore: [
      ['대시보드', 'https://admin.zoj.kr/'],
      ['채점 관리', 'https://admin.zoj.kr/judge'],
      notices,
    ],
    support: [
      ['도움말', serviceUrl('home', 'support/help/')],
      ['문의', serviceUrl('home', 'support/contact/')],
      privacy,
    ],
  },
};

footer.innerHTML = `
  <footer class="zoj-footer" hidden>
    <div class="zoj-footer-container">
      <div class="zoj-footer-main">
        <div class="zoj-footer-brand">
          <a href="${home.href}" aria-label="ZOJ 홈으로" class="zoj-footer-logo">
            <img alt="" width="40" height="40">
            <span>ZOJ</span>
          </a>
          <p class="zoj-footer-description"></p>
          <div class="zoj-footer-brand-links">
            <a class="zoj-footer-contact" href="mailto:zoj.service@gmail.com">zoj.service@gmail.com <span aria-hidden="true">↗</span></a>
            <nav class="zoj-footer-service-links" aria-label="서비스 바로가기">
              ${serviceDestinations.map(({ href, label }) => `<a href="${href}">${label}</a>`).join('')}
            </nav>
          </div>
        </div>
        <div class="zoj-footer-navigation">
          <nav aria-label="둘러보기">
            <h2>둘러보기</h2>
          </nav>
          <nav aria-label="지원">
            <h2>지원</h2>
          </nav>
        </div>
      </div>
      <details class="zoj-footer-team">
        <summary><span>제작진 <span>TEAM ZERONE</span></span><span class="zoj-footer-plus" aria-hidden="true">+</span></summary>
        <div>
          <div><strong>손동열</strong><span>인프라 · DevOps · 백엔드</span><a href="mailto:sdy423@hanyang.ac.kr">sdy423@hanyang.ac.kr</a></div>
          <div><strong>조성민</strong><span>프론트엔드</span><a href="mailto:sjo480524@hanyang.ac.kr">sjo480524@hanyang.ac.kr</a></div>
          <div><strong>여지훈</strong><span>디자인</span><a href="mailto:zasc90@hanyang.ac.kr">zasc90@hanyang.ac.kr</a></div>
          <div><strong>조영은</strong><span>디자인</span><a href="mailto:fgfg1025@hanyang.ac.kr">fgfg1025@hanyang.ac.kr</a></div>
        </div>
      </details>
      <div class="zoj-footer-bottom">
        <p>© ${new Date().getFullYear()} ZOJ</p>
        <div>
          <a href="https://github.com/ZERONE-Online-Judge">GitHub <span aria-hidden="true">↗</span></a>
          <button type="button">맨 위로 <span aria-hidden="true">↑</span></button>
        </div>
      </div>
    </div>
  </footer>
`;

class ZojSiteFooter extends HTMLElement {
  static observedAttributes = ['hide-judge-management'];

  constructor() {
    super();

    const root = this.attachShadow({ mode: 'open' });
    const content = footer.content.cloneNode(true);
    const region = content.querySelector('footer');
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = stylesheet;
    const show = () => {
      region.hidden = false;
    };
    css.addEventListener('load', show, { once: true });
    css.addEventListener('error', show, { once: true });

    content.querySelector('img').src = mark;
    content.querySelector('button').addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
      });
      document.querySelector('header a')?.focus({ preventScroll: true });
    });
    root.append(css, content);
  }

  connectedCallback() {
    this.#renderLinks();
  }

  attributeChangedCallback() {
    if (this.isConnected) this.#renderLinks();
  }

  #renderLinks() {
    const product = this.getAttribute('product');
    const profile = profiles[product] ?? profiles.home;
    this.shadowRoot.querySelector('.zoj-footer-description').textContent =
      profile.description;
    const columns = this.shadowRoot.querySelectorAll(
      '.zoj-footer-navigation nav',
    );
    [profile.explore, profile.support].forEach((links, index) => {
      const column = columns[index];
      column.querySelectorAll('a').forEach((link) => link.remove());
      for (const [text, href] of links) {
        if (
          product === 'admin' &&
          href === 'https://admin.zoj.kr/judge' &&
          this.hasAttribute('hide-judge-management')
        )
          continue;
        const link = document.createElement('a');
        link.href = href;
        link.textContent = text;
        column.append(link);
      }
    });
  }
}

if (!customElements.get('zoj-site-footer')) {
  customElements.define('zoj-site-footer', ZojSiteFooter);
}
