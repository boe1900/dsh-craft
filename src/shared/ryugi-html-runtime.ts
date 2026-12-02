// shortcut: implements the controls used by the native PulseWatch fixture. Extend when another native artifact needs a new tag.
export const RYUGI_HTML_RUNTIME = String.raw`
<style>
  ryugi-card { display: block; border: 1px solid #8882; border-radius: 9px; background: var(--pw-panel, Canvas); }
  ryugi-divider { display: block; border-bottom: 1px solid #8882; }
  ryugi-text[type=secondary] { color: var(--pw-muted, GrayText); }
  ryugi-tag { font-size: 12px; color: #008779; background: #1ac3a51f; padding: 3px 7px; border-radius: 4px; }
  ryugi-icon { display: inline-flex; font-size: 22px; }
  .craft-ryugi-control { color: inherit; font: inherit; }
  ryugi-select, ryugi-slider-input, ryugi-progress, ryugi-alert { display: block; }
  ryugi-select > select, ryugi-slider-input > input[type=number], ryugi-button > button {
    background: var(--pw-panel, Canvas); border: 1px solid #8884; border-radius: 8px;
    padding: 5px 10px; min-height: 30px;
  }
  ryugi-select > select { width: 100%; }
  ryugi-slider-input { display: flex; align-items: center; gap: 14px; min-width: 0; }
  ryugi-slider-input > input[type=range] { flex: 1; min-width: 0; accent-color: currentColor; }
  ryugi-slider-input > input[type=number] { width: 84px; }
  ryugi-segmented { display: inline-flex; gap: 3px; padding: 3px; border-radius: 10px; background: #8881; }
  ryugi-segmented[block] { display: flex; }
  ryugi-segmented button { flex: 1; white-space: nowrap; border: 0; border-radius: 8px; background: transparent; padding: 4px 8px; }
  ryugi-segmented button[aria-pressed=true] { background: var(--pw-panel, Canvas); font-weight: 600; }
  ryugi-button > button, ryugi-segmented button { cursor: pointer; }
  ryugi-button[size=small] > button, ryugi-segmented[size=small] button { font-size: 12px; min-height: 24px; padding-block: 2px; }
  ryugi-checkbox label { display: inline-flex; align-items: baseline; gap: 5px; }
  ryugi-switch input { appearance: none; width: 36px; height: 22px; margin: 0; border-radius: 20px; background: #8888; cursor: pointer; }
  ryugi-switch input::before { content: ''; display: block; width: 16px; height: 16px; margin: 3px; border-radius: 50%; background: white; }
  ryugi-switch input:checked { background: #252525; }
  ryugi-switch input:checked::before { transform: translateX(14px); }
  ryugi-progress { text-align: right; font-size: 11px; }
  ryugi-progress progress { display: block; width: 100%; height: 7px; accent-color: currentColor; }
  ryugi-alert { border: 1px solid #13a8703d; border-radius: 8px; background: #13a8700e; padding: 10px 13px; font-size: 13px; }
  ryugi-alert[type=error] { border-color: #d2242460; background: #d2242414; }
  ryugi-alert > small { display: block; color: var(--pw-muted, GrayText); font-size: inherit; }
</style>
<script>
(function () {
  function make(tag, props) {
    return Object.assign(document.createElement(tag), { className: 'craft-ryugi-control' }, props);
  }

  function upgrade(host) {
    const text = host.textContent.trim();
    const tag = host.localName.slice(6);
    const controlLabel = host.getAttribute('aria-label') || host.previousElementSibling?.textContent.trim() || text || host.id;
    const disable = host.hasAttribute('disabled');
    let sync;
    let property = 'value';
    let value = host.getAttribute('value') ?? '';
    const change = (next) => {
      value = next;
      sync(next);
      host.dispatchEvent(new CustomEvent('ryugi-change', { bubbles: true, detail: { [property]: next } }));
    };

    if (tag === 'slider-input' || tag === 'input') {
      const types = tag === 'slider-input' ? ['range', 'number'] : [host.getAttribute('type') || 'text'];
      const inputs = types.map((type) => {
        const input = make('input', { type, disabled: disable });
        input.setAttribute('aria-label', controlLabel);
        for (const key of ['min', 'max', 'step', 'placeholder']) {
          if (host.hasAttribute(key)) input.setAttribute(key, host.getAttribute(key));
        }
        input.addEventListener('input', () => {
          if (tag !== 'slider-input') change(input.value);
          else if (Number.isFinite(input.valueAsNumber)) change(input.valueAsNumber);
        });
        return input;
      });
      sync = (next) => inputs.forEach((input) => { input.value = String(next); });
      host.replaceChildren(...inputs);
    } else if (tag === 'select' || tag === 'segmented') {
      const options = Array.from(host.children, (option) => [option.getAttribute('value') ?? '', option.textContent.trim()]);
      if (tag === 'select') {
        const select = make('select', { disabled: disable });
        select.setAttribute('aria-label', controlLabel);
        select.append(...options.map(([value, text]) => make('option', { value, text })));
        select.addEventListener('change', () => change(select.value));
        sync = (next) => { select.value = String(next); };
        host.replaceChildren(select);
      } else {
        const buttons = options.map(([value, textContent]) => {
          const button = make('button', { type: 'button', value, textContent, disabled: disable });
          button.addEventListener('click', () => change(value));
          return button;
        });
        sync = (next) => buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.value === String(next))));
        host.replaceChildren(...buttons);
      }
    } else if (tag === 'switch' || tag === 'checkbox') {
      property = 'checked';
      value = host.hasAttribute('checked');
      const input = make('input', { type: 'checkbox', disabled: disable });
      if (tag === 'switch') input.setAttribute('role', 'switch');
      input.setAttribute('aria-label', controlLabel);
      input.addEventListener('change', () => change(input.checked));
      sync = (next) => { input.checked = Boolean(next); };
      const label = make('label');
      label.append(input, text);
      host.replaceChildren(label);
    } else if (tag === 'button') {
      const button = make('button', { type: 'button', textContent: text, disabled: disable });
      host.replaceChildren(button);
      button.addEventListener('click', () => queueMicrotask(() => {
        host.dispatchEvent(new CustomEvent('craft-control-snapshot', { bubbles: true }));
      }));
      new MutationObserver(() => { button.disabled = host.hasAttribute('disabled'); })
        .observe(host, { attributes: true, attributeFilter: ['disabled'] });
    } else if (tag === 'progress') {
      const progress = make('progress', { max: 100 });
      const label = make('span');
      host.replaceChildren(label, progress);
      const render = () => {
        progress.value = Number(host.getAttribute('percent')) || 0;
        label.textContent = progress.value + '%';
      };
      Object.defineProperty(host, 'percent', { set(next) { host.setAttribute('percent', next); render(); } });
      render();
    } else if (tag === 'alert') {
      const title = make('strong');
      const description = make('small');
      host.replaceChildren(title, description);
      const render = () => {
        title.textContent = host.getAttribute('title');
        description.textContent = host.getAttribute('description');
      };
      for (const prop of ['type', 'description']) {
        Object.defineProperty(host, prop, { set(next) { host.setAttribute(prop, next); render(); } });
      }
      new MutationObserver(render).observe(host, { attributes: true, attributeFilter: ['title', 'description', 'type'] });
      render();
    } else if (tag === 'icon' && host.getAttribute('name') === 'activity') {
      host.textContent = '⌁';
      host.setAttribute('aria-hidden', 'true');
    }
    if (!sync) return;
    Object.defineProperty(host, property, {
      get: () => value,
      set(next) { value = next; sync(next); },
    });
    host.setAttribute('data-ryugi-control', property);
    sync(value);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('ryugi-slider-input, ryugi-input, ryugi-select, ryugi-segmented, ryugi-switch, ryugi-checkbox, ryugi-button, ryugi-progress, ryugi-alert, ryugi-icon').forEach(upgrade);
    const notify = (message) => {
      const status = make('div', { textContent: [message.title, message.description].filter(Boolean).join(' · ') });
      status.setAttribute('role', 'status');
      status.style.cssText = 'position:fixed;z-index:1000;top:16px;right:16px;padding:10px 14px;background:Canvas;color:CanvasText;border:1px solid #8884;border-radius:9px';
      document.body.append(status);
      setTimeout(() => status.remove(), 2500);
    };
    window.ryugiToast ??= { success: notify, info: notify, warning: notify, error: notify };
    document.dispatchEvent(new CustomEvent('ryugi-ui:ready'));
  }, { once: true });
})();
</script>`;
