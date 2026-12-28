import { connectSelect } from './zoj-select.js?v=fe16f9c82de6';

const endpoint = 'https://sso.zoj.kr/api/public/contact-inquiries';
const services = {
  common: '공통 서비스',
  home: 'ZOJ Home',
  contest: 'ZOJ Contest',
  editor: 'ZOJ Editor',
  sso: 'ZOJ SSO',
  problems: 'ZOJ Problems',
};
const styles = new URL('./zoj-contact-form.css?v=282354e1158d', import.meta.url);
const template = document.createElement('template');
template.innerHTML = `
  <section class="contact-page" aria-labelledby="contact-title" hidden>
    <header class="contact-heading">
      <h1 id="contact-title">서비스 문의</h1>
      <p>궁금한 점이나 이용 중 겪은 문제를 남겨 주세요. 입력한 이메일로 답변을 보내드립니다.</p>
    </header>
    <form class="contact-form">
      <fieldset>
        <legend class="sr-only">문의 내용</legend>
        <div class="contact-service">
          <label for="service" id="service-label">문의할 서비스 <span aria-hidden="true">*</span></label>
          <select id="service" name="service" required hidden>
            <option value="" hidden>서비스를 선택해 주세요</option>
            ${Object.entries(services)
              .map(
                ([value, title]) =>
                  `<option value="${value}">${title}</option>`,
              )
              .join('')}
          </select>
        </div>
        <label>제목 <span aria-hidden="true">*</span>
          <input name="title" maxlength="150" required>
        </label>
        <div class="contact-row">
          <label>이름 <span aria-hidden="true">*</span>
            <input name="name" autocomplete="name" maxlength="80" required>
          </label>
          <label>이메일 <span aria-hidden="true">*</span>
            <input type="email" name="email" autocomplete="email" maxlength="254" required>
          </label>
        </div>
        <label>문의 내용 <span aria-hidden="true">*</span>
          <textarea name="message" rows="6" maxlength="4000" required></textarea>
        </label>
        <p class="contact-note">이름과 이메일은 문의를 처리하고 답변을 보내는 데 사용합니다. <a href="https://zoj.kr/support/privacy/">개인정보처리방침</a></p>
        <button type="submit">문의 보내기</button>
      </fieldset>
      <p class="contact-feedback" role="status" hidden></p>
    </form>
  </section>`;

class ZojContactForm extends HTMLElement {
  static observedAttributes = ['heading-hidden'];

  #form;
  #feedback;
  #request;
  #detachSelect;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    const content = template.content.cloneNode(true);
    const page = content.querySelector('section');
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = styles;
    const reveal = () => {
      page.hidden = false;
    };
    css.addEventListener('load', reveal, { once: true });
    css.addEventListener('error', reveal, { once: true });
    this.#form = content.querySelector('form');
    this.#feedback = content.querySelector('.contact-feedback');
    const hosting = window.location.pathname.replace(/\/$/, '') === '/support/host';
    const requested = new window.URLSearchParams(window.location.search).get('service');
    const preset = hosting
      ? 'contest'
      : requested === 'admin' ? 'common' : requested;
    const service = this.#form.elements.namedItem('service');
    if (Object.hasOwn(services, preset)) {
      for (const option of service.options)
        option.defaultSelected = option.value === preset;
    }
    if (hosting) {
      service.closest('.contact-service').hidden = true;
      const title = this.#form.elements.namedItem('title');
      title.maxLength = 140;
      title.placeholder = '대회명';
      this.#form.elements.namedItem('message').placeholder =
        '주최 기관, 일정, 인원, 운영 방식과 문의 사항';
    }
    this.#form.addEventListener('input', (event) => {
      event.target.setCustomValidity?.('');
      this.#feedback.hidden = true;
      this.#notify();
    });
    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.#submit();
    });
    root.append(css, content);
  }

  connectedCallback() {
    this.#updateHeading();
    const service = this.#form.elements.namedItem('service');
    if (!service.closest('.contact-service').hidden) {
      this.#detachSelect = connectSelect(service);
    }
    this.#notify();
  }

  attributeChangedCallback() {
    this.#updateHeading();
  }

  #updateHeading() {
    const page = this.shadowRoot?.querySelector('.contact-page');
    const heading = this.shadowRoot?.querySelector('.contact-heading');
    if (!page || !heading) return;
    const hidden = this.hasAttribute('heading-hidden');
    heading.hidden = hidden;
    if (hidden) {
      page.removeAttribute('aria-labelledby');
      page.setAttribute('aria-label', '서비스 문의');
    } else {
      page.removeAttribute('aria-label');
      page.setAttribute('aria-labelledby', 'contact-title');
    }
  }

  disconnectedCallback() {
    this.#detachSelect?.();
    this.#request?.abort();
  }

  #notify() {
    const dirty = ['title', 'name', 'email', 'message'].some(
      (field) => this.#form.elements.namedItem(field).value.length > 0,
    );
    this.dispatchEvent(
      new window.CustomEvent('zoj:contact-state', {
        detail: { dirty, pending: Boolean(this.#request) },
        bubbles: true,
      }),
    );
  }

  #message(text, tone) {
    this.#feedback.dataset.tone = tone;
    this.#feedback.textContent = text;
    this.#feedback.hidden = false;
  }

  async #submit() {
    if (this.#request) return;
    const data = Object.fromEntries(new window.FormData(this.#form));
    for (const [field, value] of Object.entries(data)) {
      data[field] = value.trim();
      if (!data[field]) {
        const control = this.#form.elements.namedItem(field);
        control.setCustomValidity('이 항목을 입력해 주세요.');
        control.reportValidity();
        return;
      }
    }

    if (this.#form.elements.namedItem('service').closest('.contact-service').hidden) {
      data.service = 'contest';
      data.title = '[대회 개최] ' + data.title;
    }
    const request = new AbortController();
    const fieldset = this.#form.querySelector('fieldset');
    const submit = this.#form.querySelector('button[type="submit"]');
    this.#request = request;
    fieldset.disabled = true;
    this.#form.setAttribute('aria-busy', 'true');
    submit.textContent = '보내는 중…';
    this.#feedback.hidden = true;
    this.#notify();
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'omit',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(data),
        signal: window.AbortSignal.any([
          request.signal,
          window.AbortSignal.timeout(12_000),
        ]),
      });
      const result = await response.json().catch(() => null);
      if (request.signal.aborted) return;
      if (response.status === 201 && result?.data) {
        this.#form.reset();
        this.#message(
          '문의를 접수했습니다. 입력한 이메일로 답변을 보내드릴게요.',
          'success',
        );
      } else {
        const message = result?.error?.message;
        this.#message(
          typeof message === 'string' && message
            ? message
            : '문의 접수에 실패했습니다. 잠시 후 다시 시도해 주세요.',
          'error',
        );
      }
    } catch {
      if (!request.signal.aborted)
        this.#message(
          '문의 서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
          'error',
        );
    } finally {
      this.#request = undefined;
      fieldset.disabled = false;
      this.#form.removeAttribute('aria-busy');
      submit.textContent = '문의 보내기';
      this.#notify();
    }
  }
}

if (!customElements.get('zoj-contact-form'))
  customElements.define('zoj-contact-form', ZojContactForm);
