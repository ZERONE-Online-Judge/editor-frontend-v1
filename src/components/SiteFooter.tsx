import { createElement, useEffect } from 'react';

export default function SiteFooter() {
  useEffect(() => {
    if (window.customElements.get('zoj-site-footer')) return;
    const moduleId = 'zoj-site-footer-module';
    if (document.getElementById(moduleId)) return;
    const script = document.createElement('script');
    script.id = moduleId;
    script.type = 'module';
    script.src = '/assets/zoj-shared/v13/zoj-site-footer.js?v=9422ab4b6a8f';
    document.head.append(script);
  }, []);

  return createElement('zoj-site-footer', { product: 'editor' });
}
