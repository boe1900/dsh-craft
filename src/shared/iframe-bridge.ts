/**
 * Lightweight self-contained iframe bridge injected into Artboard & HTML Bench
 * srcDoc pages. Provides:
 * - DOM hover/click inspection with [data-art-id] / [data-testid] / CSS path + React Fiber hint
 * - Form control state capture & restoration by element id
 * - Declarative tweaks synchronization (--tweak-* CSS vars + window.__CRAFT_TWEAKS__)
 * - Uncaught runtime error / unhandled rejection reporting
 * - Content size & overflow measurement
 */
import { RYUGI_HTML_RUNTIME } from './ryugi-html-runtime.js';

export function buildIframeBridgeSource(options: {
  variantId?: string;
  props?: Record<string, unknown>;
  sharedTokensCss?: string;
  initialControlState?: Record<string, string | number | boolean>;
  initialTweaks?: Record<string, string | number | boolean>;
}): string {
  const safeJson = (val: unknown) =>
    JSON.stringify(val ?? {}).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

  const tokensTag = options.sharedTokensCss
    ? `<style id="craft-shared-tokens">${options.sharedTokensCss.replace(/<\/style/gi, '<\\/style')}</style>`
    : '';

  return `${tokensTag}
<script>
(function () {
  if (window.__CRAFT_BRIDGE_INSTALLED__) return;
  window.__CRAFT_BRIDGE_INSTALLED__ = true;

  var VARIANT_ID = ${safeJson(options.variantId ?? 'main')};
  window.__CRAFT_PROPS__ = ${safeJson(options.props ?? {})};
  window.ryugiProps = window.__CRAFT_PROPS__;
  window.ryugiTweaks = window.__CRAFT_TWEAKS__ = ${safeJson(options.initialTweaks ?? {})};

  var inspectMode = false;
  var hoverBox = null;
  var restoring = false;

  function applyTweaks(tweaks) {
    if (!tweaks || typeof tweaks !== 'object') return;
    window.ryugiTweaks = window.__CRAFT_TWEAKS__ = tweaks;
    var root = document.documentElement;
    for (var key in tweaks) {
      if (!Object.prototype.hasOwnProperty.call(tweaks, key)) continue;
      var val = tweaks[key];
      root.style.setProperty('--tweak-' + key, String(val));
      root.setAttribute('data-tweak-' + key, String(val));
    }
    try {
      document.dispatchEvent(new CustomEvent('craft-tweaks', { detail: tweaks }));
      document.dispatchEvent(new CustomEvent('ryugi-tweaks', { detail: tweaks }));
    } catch (_) {}
  }

  function restoreControlState(state) {
    if (!state || typeof state !== 'object') return;
    restoring = true;
    for (var id in state) {
      if (!Object.prototype.hasOwnProperty.call(state, id)) continue;
      var el = document.getElementById(id);
      if (!el) continue;
      var val = state[id];
      var custom = el.getAttribute('data-ryugi-control');
      if (custom) {
        el[custom] = val;
        el.dispatchEvent(new CustomEvent('ryugi-change', { bubbles: true, detail: { [custom]: val } }));
        continue;
      }
      if (el.type === 'checkbox' || el.type === 'radio') {
        el.checked = Boolean(val);
      } else {
        el.value = String(val);
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    restoring = false;
  }

  function collectControlState() {
    var out = {};
    var els = document.querySelectorAll('input[id], select[id], textarea[id], [data-ryugi-control][id]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var custom = el.getAttribute('data-ryugi-control');
      if (custom) {
        out[el.id] = el[custom];
      } else if (el.type === 'checkbox' || el.type === 'radio') {
        out[el.id] = Boolean(el.checked);
      } else if (el.type === 'range' || el.type === 'number') {
        var n = Number(el.value);
        out[el.id] = Number.isFinite(n) ? n : el.value;
      } else {
        out[el.id] = el.value;
      }
    }
    return out;
  }

  function computeSelector(el) {
    var artId = el.getAttribute && el.getAttribute('data-art-id');
    if (artId) return '[data-art-id="' + artId.replace(/"/g, '\\"') + '"]';
    var testId = el.getAttribute && el.getAttribute('data-testid');
    if (testId) return '[data-testid="' + testId.replace(/"/g, '\\"') + '"]';
    if (el.id) return '#' + CSS.escape(el.id);
    var parts = [];
    var cur = el;
    while (cur && cur.nodeType === 1 && cur.tagName !== 'HTML' && parts.length < 5) {
      var tag = cur.tagName.toLowerCase();
      if (tag === 'body') { parts.unshift('body'); break; }
      var p = cur.parentElement;
      if (p) {
        var sibs = Array.prototype.filter.call(p.children, function (c) { return c.tagName === cur.tagName; });
        if (sibs.length > 1) {
          tag += ':nth-of-type(' + (sibs.indexOf(cur) + 1) + ')';
        }
      }
      parts.unshift(tag);
      cur = p;
    }
    return parts.join(' > ') || 'body';
  }

  function findReactComponent(el) {
    try {
      var keys = Object.keys(el);
      for (var i = 0; i < keys.length; i++) {
        if (keys[i].indexOf('__reactFiber$') === 0) {
          var fiber = el[keys[i]];
          while (fiber) {
            if (typeof fiber.type === 'function') {
              return fiber.type.displayName || fiber.type.name || undefined;
            }
            fiber = fiber.return;
          }
        }
      }
    } catch (_) {}
    return undefined;
  }

  function ensureHoverBox() {
    if (hoverBox) return hoverBox;
    hoverBox = document.createElement('div');
    hoverBox.style.cssText =
      'position:fixed;pointer-events:none;z-index:2147483647;border:2px solid #3186ff;background:rgba(49,134,255,0.12);border-radius:4px;display:none;transition:all 60ms ease;';
    document.body && document.body.appendChild(hoverBox);
    return hoverBox;
  }

  function post(type, payload) {
    try {
      window.parent.postMessage({ source: 'dsh-craft-iframe', variantId: VARIANT_ID, type: type, payload: payload }, '*');
    } catch (_) {}
  }

  document.addEventListener('input', function () {
    if (!restoring) post('STATE_CHANGE', { controlState: collectControlState() });
  }, true);
  for (var eventType of ['ryugi-change', 'craft-control-snapshot']) {
    document.addEventListener(eventType, function () {
      if (!restoring) post('STATE_CHANGE', { controlState: collectControlState() });
    });
  }
  document.addEventListener('change', function () {
    if (!restoring) post('STATE_CHANGE', { controlState: collectControlState() });
  }, true);

  function highlight(target) {
    var rect = target.getBoundingClientRect();
    var box = ensureHoverBox();
    box.style.display = 'block';
    box.style.left = rect.left + 'px';
    box.style.top = rect.top + 'px';
    box.style.width = rect.width + 'px';
    box.style.height = rect.height + 'px';
  }

  document.addEventListener('mousemove', function (e) {
    if (!inspectMode) return;
    var target = document.elementFromPoint(e.clientX, e.clientY);
    if (target && target !== hoverBox && target !== document.documentElement) highlight(target);
  }, true);

  document.addEventListener('click', function (e) {
    if (!inspectMode) return;
    e.preventDefault();
    e.stopPropagation();
    var target = e.target;
    if (!target || !target.getBoundingClientRect) return;
    var vw = Math.max(window.innerWidth, 1);
    var vh = Math.max(window.innerHeight, 1);
    var text = (target.innerText || target.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 120);
    var rect = target.getBoundingClientRect();
    post('ELEMENT_PICKED', {
      viewport: { w: vw, h: vh },
      rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
      route: location.pathname === 'srcdoc' ? '/' : location.pathname || '/',
      tag: target.tagName.toLowerCase(),
      selector: computeSelector(target),
      reactComponent: findReactComponent(target),
      quote: text || undefined,
      xRatio: Math.min(Math.max(e.clientX / vw, 0), 1),
      yRatio: Math.min(Math.max(e.clientY / vh, 0), 1),
      computedStyle: {
        color: getComputedStyle(target).color,
        backgroundColor: getComputedStyle(target).backgroundColor,
        fontSize: getComputedStyle(target).fontSize,
        padding: getComputedStyle(target).padding
      }
    });
  }, true);

  window.addEventListener('message', function (e) {
    var msg = e.data;
    if (e.source !== window.parent || !msg || msg.target !== 'dsh-craft-iframe') return;
    if (msg.type === 'SET_INSPECT_MODE') {
      inspectMode = Boolean(msg.enabled);
      if (!inspectMode && hoverBox) hoverBox.style.display = 'none';
    } else if (msg.type === 'LOCATE_HTML_COMMENT') {
      var found;
      try { found = msg.selector ? document.querySelector(msg.selector) : document.body; } catch (_) { return; }
      if (!found) return;
      found.scrollIntoView({ block: 'center', behavior: 'instant' });
      requestAnimationFrame(function () {
        highlight(found);
        setTimeout(function () { if (!inspectMode && hoverBox) hoverBox.style.display = 'none'; }, 1800);
      });
    } else if (msg.type === 'RESTORE_STATE') {
      restoreControlState(msg.controlState);
    } else if (msg.type === 'APPLY_TWEAKS') {
      applyTweaks(msg.tweakValues);
    } else if (msg.type === 'APPLY_CSS_TWEAK') {
      var el = document.querySelector(msg.selector);
      if (el) el.style[msg.property] = msg.toValue;
    } else if (msg.type === 'REMOVE_ELEMENT') {
      var rem = document.querySelector(msg.selector);
      if (rem) rem.style.display = 'none';
    }
  });

  window.addEventListener('error', function (e) {
    post('RUNTIME_ERROR', { message: e.message || 'Script error' });
  });
  window.addEventListener('unhandledrejection', function (e) {
    post('RUNTIME_ERROR', { message: String(e.reason || 'Unhandled promise rejection') });
  });

  function init() {
    applyTweaks(window.__CRAFT_TWEAKS__);
    restoreControlState(${safeJson(options.initialControlState ?? {})});
    var clipped = document.documentElement.scrollWidth > window.innerWidth + 2 ||
                  document.documentElement.scrollHeight > window.innerHeight + 2;
    post('LOADED', {
      clipped: clipped,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
</script>`;
}

/** Inject the Craft bridge snippet cleanly into an arbitrary HTML document. */
export function injectIframeBridge(
  html: string,
  options: Parameters<typeof buildIframeBridgeSource>[0],
): string {
  const runtime = /<ryugi-[a-z]|<meta\b[^>]*\bryugi-ui\b/i.test(html) ? RYUGI_HTML_RUNTIME : '';
  const snippet = runtime + buildIframeBridgeSource(options);
  const section = /<(?:head|body)\b[^>]*>/i;
  if (section.test(html)) {
    return html.replace(section, (opening) => `${opening}\n${snippet}`);
  }
  const doctype = /^\s*<!doctype\s[^>]*>/i;
  if (doctype.test(html)) {
    return html.replace(doctype, (opening) => `${opening}\n${snippet}`);
  }
  return `${snippet}\n${html}`;
}
