const stylesheet = new URL('./zoj-site-footer.css', import.meta.url);
const mark = new URL('./zoj-mark.png', import.meta.url);
const footer = document.createElement('template');

footer.innerHTML = `
  <footer class="zoj-footer" hidden>
    <div class="zoj-footer-container">
      <div class="zoj-footer-main">
        <div class="zoj-footer-brand">
          <a href="https://zoj.kr/" aria-label="ZOJ 홈으로" class="zoj-footer-logo">
            <img alt="" width="40" height="40">
            <span>ZOJ<span>Zerone Online Judge</span></span>
          </a>
          <p>프로그래밍 대회, 문제 제작, 알고리즘 풀이</p>
          <div class="zoj-footer-brand-links">
            <a class="zoj-footer-contact" href="mailto:zoj.service@gmail.com">zoj.service@gmail.com <span aria-hidden="true">↗</span></a>
            <a class="zoj-footer-contact" href="https://editor.zoj.kr/">에디터 바로가기 <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <div class="zoj-footer-navigation">
          <nav aria-label="둘러보기">
            <h2>둘러보기</h2>
            <a href="https://zoj.kr/services/contest/">ZOJ Contest 소개</a>
            <a href="https://zoj.kr/services/editor/">ZOJ Editor 소개</a>
            <a href="https://zoj.kr/services/problems/">ZOJ Problems 소개</a>
            <a href="https://contest.zoj.kr/contests">대회 목록</a>
            <a href="https://zoj.kr/notices/">공지사항</a>
          </nav>
          <nav aria-label="지원">
            <h2>지원</h2>
            <a href="https://zoj.kr/support/">이용 안내</a>
            <a href="https://zoj.kr/support/help/">자주 묻는 질문</a>
            <a href="https://zoj.kr/judge-status/">채점 안내</a>
            <a href="https://zoj.kr/support/contact/">서비스 문의</a>
            <a href="https://zoj.kr/support/privacy/">개인정보처리방침</a>
          </nav>
        </div>
      </div>
      <details class="zoj-footer-team">
        <summary><span>제작진 <span>TEAM ZERONE</span></span><span class="zoj-footer-plus" aria-hidden="true">+</span></summary>
        <div>
          <div><strong>손동열</strong><span>Infra · DevOps · Backend</span><a href="mailto:sdy423@hanyang.ac.kr">sdy423@hanyang.ac.kr</a></div>
          <div><strong>조성민</strong><span>Frontend</span><a href="mailto:sjo480524@hanyang.ac.kr">sjo480524@hanyang.ac.kr</a></div>
          <div><strong>여지훈</strong><span>Design</span><a href="mailto:zasc90@hanyang.ac.kr">zasc90@hanyang.ac.kr</a></div>
          <div><strong>조영은</strong><span>Design</span><a href="mailto:fgfg1025@hanyang.ac.kr">fgfg1025@hanyang.ac.kr</a></div>
        </div>
      </details>
      <div class="zoj-footer-bottom">
        <p>© ${new Date().getFullYear()} Zerone Online Judge</p>
        <div>
          <a href="https://github.com/ZERONE-Online-Judge">GitHub <span aria-hidden="true">↗</span></a>
          <button type="button">맨 위로 <span aria-hidden="true">↑</span></button>
        </div>
      </div>
    </div>
  </footer>
`;

class ZojSiteFooter extends HTMLElement {
  constructor() {
    super();

    const root = this.attachShadow({ mode: 'open' });
    const content = footer.content.cloneNode(true);
    const region = content.querySelector('footer');
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = stylesheet;
    const show = () => { region.hidden = false; };
    css.addEventListener('load', show, { once: true });
    css.addEventListener('error', show, { once: true });

    content.querySelector('img').src = mark;
    content.querySelector('button').addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
      document.querySelector('header a')?.focus({ preventScroll: true });
    });
    root.append(css, content);
  }
}

if (!customElements.get('zoj-site-footer')) {
  customElements.define('zoj-site-footer', ZojSiteFooter);
}
