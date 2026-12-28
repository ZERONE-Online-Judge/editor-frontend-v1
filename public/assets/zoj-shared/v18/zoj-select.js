// Shadow DOM adapter for the ZOJ single-select control. The original select
// remains the source for form submission, reset and constraint validation.
export function connectSelect(select) {
  const doc = select.ownerDocument;
  const events = new AbortController();
  const on = (target, name, fn, capture = false) =>
    target.addEventListener(name, fn, { capture, signal: events.signal });
  const trigger = doc.createElement('button');
  trigger.type = 'button';
  trigger.id = select.id + '-trigger';
  trigger.className = 'zoj-select';
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-required', String(select.required));
  const label = select.labels[0];
  if (label) label.htmlFor = trigger.id;
  const menu = doc.createElement('div');
  menu.id = select.id + '-menu';
  menu.className = 'zoj-select-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-labelledby', label?.id || trigger.id);
  trigger.setAttribute('aria-controls', menu.id);
  select.hidden = true;
  select.after(trigger, menu);
  const options = Array.from(select.options).filter(option => !option.hidden);
  let active = -1;
  let search = '', lastKey = 0;

  function sync() {
    trigger.textContent = select.selectedOptions[0]?.label ?? '';
    trigger.disabled = select.disabled;
    trigger.removeAttribute('aria-invalid');
    options.forEach((option, i) => menu.children[i].setAttribute('aria-selected', String(option.selected)));
  }
  function close() {
    if (menu.hidePopover && menu.matches(':popover-open')) menu.hidePopover();
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
    trigger.dataset.open = 'false';
    search = '';
  }
  function activate(index, scroll = false) {
    if (!options[index] || options[index].disabled) return;
    if (active >= 0) menu.children[active].dataset.active = 'false';
    active = index;
    const item = menu.children[index];
    item.dataset.active = 'true';
    trigger.setAttribute('aria-activedescendant', item.id);
    if (scroll) item.scrollIntoView({ block: 'nearest' });
  }
  function place() {
    if (menu.hidden) return;
    const rect = trigger.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const upwards = below < 160 && above > below;
    const width = Math.min(rect.width, window.innerWidth - 24);
    menu.style.width = width + 'px';
    menu.style.left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)) + 'px';
    menu.style.maxHeight = Math.max(80, Math.min(304, upwards ? above : below)) + 'px';
    menu.style.top = upwards ? 'auto' : rect.bottom + 6 + 'px';
    menu.style.bottom = upwards ? window.innerHeight - rect.top + 6 + 'px' : 'auto';
  }
  function open() {
    if (trigger.matches(':disabled') || !menu.hidden) return;
    sync();
    menu.hidden = false;
    if (menu.showPopover) {
      menu.popover = 'manual';
      menu.showPopover();
    }
    trigger.dataset.open = 'true';
    trigger.setAttribute('aria-expanded', 'true');
    place();
    const index = options.findIndex(option => option.selected && !option.disabled);
    activate(index >= 0 ? index : options.findIndex(option => !option.disabled), true);
  }
  function choose(index) {
    const option = options[index];
    if (!option || option.disabled || select.matches(':disabled')) return;
    close();
    select.value = option.value;
    select.dispatchEvent(new window.Event('input', { bubbles: true }));
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
    trigger.focus({ preventScroll: true });
  }
  function move(start, direction) {
    for (let step = 1; step <= options.length; step++) {
      const index = (start + direction * step + options.length) % options.length;
      if (!options[index].disabled) return activate(index, true);
    }
  }
  for (const [i, option] of options.entries()) {
    const item = doc.createElement('div');
    item.id = menu.id + '-' + i;
    item.className = 'zoj-select-option';
    item.setAttribute('role', 'option');
    item.setAttribute('aria-disabled', String(option.disabled));
    item.textContent = option.label;
    on(item, 'pointermove', e => { if (e.pointerType === 'mouse') activate(i); });
    on(item, 'click', () => choose(i));
    menu.append(item);
  }
  on(trigger, 'click', () => {
    trigger.focus({ preventScroll: true });
    if (menu.hidden) open();
    else close();
  });
  on(trigger, 'keydown', event => {
    const key = event.key;
    if (event.isComposing || event.ctrlKey || event.metaKey) return;
    if (key === 'Tab') return close();
    if (key === 'Escape' && !menu.hidden) {
      event.preventDefault();
      event.stopPropagation();
      return close();
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(key)) {
      event.preventDefault();
      const wasOpen = !menu.hidden;
      open();
      if (key === 'Home') move(-1, 1);
      else if (key === 'End') move(0, -1);
      else if (wasOpen && [' ', 'Enter'].includes(key)) choose(active);
      else if (wasOpen) move(active, key === 'ArrowDown' ? 1 : -1);
    } else if (key.length === 1 && !event.altKey) {
      event.preventDefault();
      open();
      search = (Date.now() - lastKey > 650 ? '' : search) + key.toLowerCase();
      lastKey = Date.now();
      activate(options.findIndex(o => !o.disabled && o.label.toLowerCase().startsWith(search)), true);
    }
  });
  const outside = event => {
    if (menu.hidden) return;
    const path = event.composedPath();
    if (!path.includes(trigger) && !path.includes(menu)) close();
  };
  on(doc, 'pointerdown', outside, true);
  on(doc, 'focusin', outside, true);
  on(menu, 'mousedown', e => e.preventDefault());
  on(window, 'scroll', place, true);
  on(window, 'resize', place);
  on(select, 'change', sync);
  on(select.form, 'reset', () => { close(); window.queueMicrotask(sync); });
  on(select, 'invalid', event => {
    event.preventDefault();
    open();
    trigger.setAttribute('aria-invalid', 'true');
    trigger.focus({ preventScroll: false });
  });
  close();
  sync();
  return () => {
    events.abort();
    close();
    if (label) label.htmlFor = select.id;
    trigger.remove();
    menu.remove();
  };
}
