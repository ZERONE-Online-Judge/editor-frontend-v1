// Load the provider only on a server-issued challenge. No background tracking
// or tokens in storage, URLs, client logs, or the parent frame.
let loading;
function provider() {
  if (window.turnstile?.render) return Promise.resolve(window.turnstile);
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      const timeout = window.setTimeout(failed, 12000);
      function failed() {
        window.clearTimeout(timeout);
        loading = null;
        script.remove();
        reject(new Error('인증을 불러오지 못했습니다. 다시 시도해 주세요.'));
      }
      script.onerror = failed;
      script.onload = () => {
        window.clearTimeout(timeout);
        if (window.turnstile?.render) resolve(window.turnstile);
        else failed();
      };
      document.head.append(script);
    });
  return loading;
}

const labels = {
  ko: [
    '자동화 방지 확인',
    '취소',
    '인증을 취소했습니다.',
    '인증을 완료하지 못했습니다. 다시 시도해 주세요.',
  ],
  en: [
    'Security check',
    'Cancel',
    'Verification cancelled.',
    'Verification failed. Please try again.',
  ],
  ja: [
    'セキュリティ確認',
    'キャンセル',
    '確認をキャンセルしました。',
    '確認できませんでした。もう一度お試しください。',
  ],
  zh: ['安全验证', '取消', '已取消验证。', '验证失败，请重试。'],
};

export function verifyHuman(details, signal) {
  const lang = document.documentElement.lang.split('-')[0];
  const [title, cancel, cancelled, failed] = labels[lang] || labels.ko;
  if (!details?.site_key || !details.action || signal?.aborted)
    throw new Error(failed);
  return new Promise((resolve, reject) => {
    const modal = document.createElement('dialog');
    modal.setAttribute('aria-label', title);
    const heading = document.createElement('strong');
    heading.textContent = title;
    const slot = document.createElement('div');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = cancel;
    modal.style.cssText =
      'box-sizing:border-box;border:1px solid #cdd2e055;border-radius:16px;width:min(358px,94vw);padding:20px;margin:auto;text-align:center;color:CanvasText;background:Canvas;box-shadow:0 16px 60px #16152d26;';
    slot.style.cssText =
      'display:flex;justify-content:center;margin:16px auto;min-height:65px';
    button.style.cssText =
      'border:0;background:transparent;color:#7468ec;cursor:pointer;font:inherit;font-weight:600;padding:8px 16px';
    modal.append(heading, slot, button);
    document.body.append(modal);
    let widget,
      done = false;
    function finish(token, message = failed) {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      if (widget != null) window.turnstile.remove(widget);
      modal.close();
      modal.remove();
      if (token) resolve(token);
      else reject(new Error(message));
    }
    const abort = () => finish(null, cancelled);
    const timer = window.setTimeout(() => finish(null), 120000);
    button.onclick = abort;
    modal.oncancel = abort;
    modal.onclose = abort;
    signal?.addEventListener('abort', abort, { once: true });
    modal.showModal();
    provider()
      .then((api) => {
        if (done) return;
        widget = api.render(slot, {
          sitekey: details.site_key,
          action: details.action,
          theme: 'auto',
          size: slot.clientWidth < 300 ? 'compact' : 'normal',
          language: ['ko', 'ja', 'en'].includes(lang) ? lang : 'auto',
          callback: (token) => finish(token),
          'error-callback': () => finish(null),
          'expired-callback': () => finish(null),
          'timeout-callback': () => finish(null),
        });
      })
      .catch(() => finish(null));
  });
}
