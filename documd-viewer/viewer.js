(function () {
  'use strict';

  var SOURCE = 'dsh-craft-documd';
  var PARENT_SOURCE = 'dsh-craft-parent';
  var latestRev = -1;
  var renderQueue = Promise.resolve();
  var pendingRenderState = null;
  var renderDrainScheduled = false;
  var latestState = null;
  var latestMarkdown = '';
  var renderedMarkdown = null;
  var renderedArtifactId = null;
  var sourceMode = false;
  // This document contains several local diagram engines. A cold render can
  // take about 20 seconds, so ten seconds marks valid work as failed too soon.
  // Static Markdown is announced before this deadline and remains usable while
  // the diagram tasks continue in the background.
  var ASYNC_RESOURCE_TIMEOUT_MS = 30000;
  function friendlyAsyncType(type) {
    var labels = {
      mermaid: 'Mermaid 图表',
      plantuml: 'PlantUML 图表',
      graphviz: 'Graphviz 图表',
      dot: 'Graphviz 图表',
      vega: 'Vega 图表',
      'vega-lite': 'Vega-Lite 图表',
      echarts: 'ECharts 图表',
      infographic: '信息图',
      canvas: 'Canvas 图表',
      drawio: 'draw.io 图表',
      html: 'HTML 内容',
      svg: 'SVG 图形',
      image: '图片'
    };
    return labels[type] || type || '异步内容';
  }

  function localizeAsyncPlaceholders(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    root.querySelectorAll('.async-placeholder .async-text').forEach(function (node) {
      var text = String(node.textContent || '').trim();
      if (text === 'async_processing_message' || text === 'Processing') {
        var placeholder = node.closest('.async-placeholder');
        var type = placeholder && placeholder.getAttribute('data-plugin-type');
        node.textContent = '正在处理' + friendlyAsyncType(type) + '…';
      }
    });
  }

  function markAsyncPlaceholdersTimedOut(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return 0;
    var placeholders = root.querySelectorAll('.async-placeholder');
    var count = 0;
    placeholders.forEach(function (placeholder) {
      var type = placeholder.getAttribute('data-plugin-type');
      var text = placeholder.querySelector('.async-text');
      if (text) text.textContent = friendlyAsyncType(type) + '处理超时，已跳过';
      placeholder.setAttribute('data-async-timeout', 'true');
      placeholder.setAttribute('title', '异步内容处理超时，正文已先显示');
      count += 1;
    });
    return count;
  }

  function observeAsyncPlaceholders(root, onMutation) {
    if (!root || typeof MutationObserver === 'undefined') return null;
    var observer = new MutationObserver(function () {
      localizeAsyncPlaceholders(root);
      if (onMutation) onMutation();
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    localizeAsyncPlaceholders(root);
    if (onMutation) onMutation();
    return observer;
  }

  function installFetchTimeout() {
    if (typeof window.fetch !== 'function' || typeof window.AbortController !== 'function') return;
    if (window.fetch.__dshCraftTimeout) return;
    var nativeFetch = window.fetch.bind(window);
    var wrappedFetch = function (input, init) {
      var controller = new AbortController();
      var originalSignal = init && init.signal;
      var abortFromCaller = function () { controller.abort(); };
      if (originalSignal) {
        if (originalSignal.aborted) controller.abort();
        else originalSignal.addEventListener('abort', abortFromCaller, { once: true });
      }
      var nextInit = Object.assign({}, init || {}, { signal: controller.signal });
      var timer = window.setTimeout(function () { controller.abort(); }, ASYNC_RESOURCE_TIMEOUT_MS);
      return nativeFetch(input, nextInit).finally(function () {
        window.clearTimeout(timer);
        if (originalSignal) originalSignal.removeEventListener('abort', abortFromCaller);
      });
    };
    wrappedFetch.__dshCraftTimeout = true;
    window.fetch = wrappedFetch;
  }

  function post(type, payload) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(Object.assign({ source: SOURCE, type: type }, payload || {}), window.location.origin);
    }
  }

  function scrollToAnchor(anchor) {
    if (!anchor) return;
    var decoded = String(anchor).replace(/^#/, '');
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      // Keep the original fragment when it is not valid percent-encoding.
    }
    var target = document.getElementById(decoded);
    if (target) target.scrollIntoView({ block: 'start' });
  }

  // The renderer needs a <base> pointing at the document directory so relative
  // images and other resources can load. Without intercepting fragment links,
  // the browser resolves `#section` against that base and navigates the iframe
  // to `/dsh-craft-document/<id>/`, which serves the raw document.md file.
  function handleFragmentClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    var link = target.closest('a[href]');
    if (!link || !document.getElementById('markdown-content')?.contains(link)) return;
    var href = link.getAttribute('href') || '';
    if (!href.startsWith('#')) return;
    event.preventDefault();
    event.stopPropagation();
    navigateToAnchor(href.slice(1));
  }

  function handleHashNavigation() {
    if (window.location.hash) {
      var anchor = window.location.hash.slice(1);
      scrollToAnchor(anchor);
      try {
        anchor = decodeURIComponent(anchor);
      } catch {
        // Keep the encoded fragment when it is not valid percent-encoding.
      }
      post('ANCHOR_CHANGED', { anchor: anchor });
    }
  }

  function navigateToAnchor(anchor) {
    if (!anchor) return;
    var decoded = String(anchor).replace(/^#/, '');
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      // Keep the original fragment when it is not valid percent-encoding.
    }
    scrollToAnchor(decoded);
    try {
      var nextUrl = new URL(window.location.href);
      nextUrl.hash = decoded;
      window.history.pushState(null, '', nextUrl.href);
    } catch {
      // Some embedded WebViews do not expose session history for iframes.
    }
    post('ANCHOR_CHANGED', { anchor: decoded });
  }

  function collectHeadings() {
    var content = document.getElementById('markdown-content');
    if (!content || typeof content.querySelectorAll !== 'function') return [];
    return Array.prototype.map.call(content.querySelectorAll('h1, h2, h3, h4, h5, h6'), function (heading) {
      var id = heading.getAttribute('id') || '';
      var text = (heading.textContent || '').replace(/\s+/g, ' ').trim();
      var level = Number(String(heading.tagName || '').slice(1));
      return id && text && Number.isFinite(level) ? { id: id, text: text, level: level } : null;
    }).filter(Boolean);
  }

  function headingText(raw) {
    return String(raw || '')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]*>/g, '')
      .replace(/[\\`*_~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function headingSlug(text) {
    var slug = String(text || '').toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
    return slug || 'section';
  }

  function collectMarkdownHeadings(markdown) {
    var lines = String(markdown || '').split(/\r?\n/);
    var headings = [];
    var used = Object.create(null);
    var inFence = false;
    var inFrontmatter = lines[0] && lines[0].trim() === '---';
    for (var index = 0; index < lines.length; index += 1) {
      var line = lines[index];
      if (inFrontmatter) {
        if (index > 0 && line.trim() === '---') inFrontmatter = false;
        continue;
      }
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      var match = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (!match) continue;
      var text = headingText(match[2]);
      if (!text) continue;
      var id = headingSlug(text);
      var count = used[id] || 0;
      used[id] = count + 1;
      if (count > 0) id += '-' + count;
      headings.push({ id: id, text: text, level: match[1].length });
    }
    return headings;
  }

  function applySourceMode(enabled) {
    sourceMode = Boolean(enabled);
    document.documentElement.setAttribute('data-source-mode', sourceMode ? 'true' : 'false');
    var source = document.getElementById('markdown-source');
    if (source) source.textContent = latestMarkdown;
  }

  function applyFullLayout(enabled) {
    document.documentElement.setAttribute('data-full-layout', enabled ? 'true' : 'false');
  }

  function setZoom(value) {
    var zoom = Math.max(0.75, Math.min(1.5, Number(value) || 1));
    document.documentElement.style.zoom = String(zoom);
    post('ZOOM_CHANGED', { zoom: zoom });
  }

  function encodeBase64(value) {
    var bytes = new TextEncoder().encode(value);
    var binary = '';
    for (var offset = 0; offset < bytes.length; offset += 32768) {
      binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + 32768));
    }
    return btoa(binary);
  }

  function exportDocument(state, format) {
    if (!window.markdownCli) throw new Error('docu.md renderer is not ready');
    if (format === 'html') {
      return window.markdownCli.render(state).then(function (html) {
        post('EXPORT_RESULT', {
          artifactId: state.artifactId,
          format: format,
          filename: String(state.filename || 'document.md').replace(/\.(?:md|markdown)$/i, '.html'),
          mimeType: 'text/html;charset=utf-8',
          base64: encodeBase64(html)
        });
      });
    }
    if (format === 'docx' || format === 'epub') {
      var exporter = format === 'docx' ? window.markdownCli.renderDocx : window.markdownCli.renderEpub;
      return exporter(state).then(function (result) {
        post('EXPORT_RESULT', {
          artifactId: state.artifactId,
          format: format,
          filename: result.filename,
          mimeType: format === 'docx'
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : 'application/epub+zip',
          base64: result.base64
        });
      });
    }
    if (format === 'pdf') {
      return Promise.resolve(window.markdownCli.renderPdf(state)).then(function () {
        window.print();
        post('EXPORT_PRINT_READY', { artifactId: state.artifactId, format: format });
      });
    }
    throw new Error('Unsupported export format: ' + format);
  }

  function enqueueExport(state, format) {
    renderQueue = renderQueue.then(function () {
      return exportDocument(state, format);
    }).catch(function (error) {
      post('EXPORT_ERROR', {
        artifactId: state && state.artifactId,
        format: format,
        message: String(error && error.message || error)
      });
    });
  }

  document.addEventListener('click', handleFragmentClick, true);
  window.addEventListener('hashchange', handleHashNavigation);
  window.addEventListener('popstate', handleHashNavigation);
  installFetchTimeout();

  function renderState(state) {
    if (!state || typeof state.markdown !== 'string') return Promise.resolve();
    var previousState = latestState;
    var contentBeforeRender = document.getElementById('markdown-content');
    if (
      previousState &&
      previousState.artifactId === state.artifactId &&
      renderedArtifactId === state.artifactId &&
      renderedMarkdown === state.markdown &&
      contentBeforeRender &&
      contentBeforeRender.querySelector('.md-block')
    ) {
      latestState = state;
      document.title = state.title || state.filename || document.title;
      post('RENDERED', { artifactId: state.artifactId, rev: state.rev, phase: 'cached' });
      return Promise.resolve();
    }
    latestState = state;
    latestMarkdown = state.markdown;
    var rev = Number(state.rev);
    if (Number.isFinite(rev) && rev < latestRev) return Promise.resolve();
    if (Number.isFinite(rev)) latestRev = rev;

    var request = {
      markdown: state.markdown,
      filename: state.filename || 'document.md',
      title: state.title || state.filename || 'Markdown preview',
      theme: state.theme || 'default',
      language: 'zh',
      frontmatterDisplay: 'hide',
      tableMergeEmpty: true,
      tableLayout: 'center',
      imageLayout: 'center',
      diagramLayout: 'center',
      documentPath: state.documentPath || state.filename || 'document.md',
      documentDir: state.documentDir || '.',
      documentBaseUrl: state.documentBaseUrl || (window.location.origin + '/'),
      fileReadUrl: state.fileReadUrl || (window.location.origin + '/'),
      resourceBaseUrl: state.resourceBaseUrl || (window.location.origin + '/dsh-craft-documd/'),
    };

    post('HEADINGS', { artifactId: state.artifactId, rev: state.rev, headings: collectMarkdownHeadings(state.markdown), phase: 'early' });
    if (sourceMode) {
      applySourceMode(true);
      post('RENDERED', { artifactId: state.artifactId, rev: state.rev });
      return Promise.resolve();
    }

    var documentBase = document.getElementById('document-base');
    if (documentBase) {
      documentBase.setAttribute('href', request.documentBaseUrl.endsWith('/') ? request.documentBaseUrl : request.documentBaseUrl + '/');
    }

    if (!window.markdownCli || typeof window.markdownCli.snapshotDom !== 'function') {
      return Promise.reject(new Error('docu.md renderer is not ready'));
    }

    document.title = request.title;
    post('RENDERING', { artifactId: state.artifactId, rev: state.rev });
    var content = document.getElementById('markdown-content');
    var announcedStatic = false;
    var announceStatic = function () {
      if (announcedStatic || !content || !content.querySelector('.md-block')) return;
      announcedStatic = true;
      renderedMarkdown = state.markdown;
      renderedArtifactId = state.artifactId;
      post('HEADINGS', { artifactId: state.artifactId, rev: state.rev, headings: collectHeadings(), phase: 'static' });
      post('RENDERED', { artifactId: state.artifactId, rev: state.rev, phase: 'static' });
    };
    var observer = observeAsyncPlaceholders(content, announceStatic);
    var renderPromise = window.markdownCli.snapshotDom(request);
    var timeoutTimer = window.setTimeout(function () {
      var timedOut = markAsyncPlaceholdersTimedOut(content);
      if (timedOut > 0) {
        post('RENDER_WARNING', {
          artifactId: state.artifactId,
          rev: state.rev,
          message: timedOut + ' 个异步内容处理超时，已先显示正文。'
        });
      }
    }, ASYNC_RESOURCE_TIMEOUT_MS);
    return renderPromise.finally(function () {
      window.clearTimeout(timeoutTimer);
      if (observer) observer.disconnect();
    }).then(function () {
      announceStatic();
      post('HEADINGS', { artifactId: state.artifactId, rev: state.rev, headings: collectHeadings() });
      if (!announcedStatic) post('RENDERED', { artifactId: state.artifactId, rev: state.rev });
      if (state.anchor) scrollToAnchor(state.anchor);
      else handleHashNavigation();
    });
  }

  function drainRenderQueue() {
    var state = pendingRenderState;
    pendingRenderState = null;
    if (!state) {
      renderDrainScheduled = false;
      return Promise.resolve();
    }
    return renderState(state).catch(function (error) {
      post('RENDER_ERROR', { artifactId: state && state.artifactId, rev: state && state.rev, message: String(error && error.message || error) });
    }).then(function () {
      // Markdown generation can produce many revisions before the renderer
      // finishes. Render only the newest pending revision so old work cannot
      // build a backlog and make the viewer appear permanently busy.
      if (pendingRenderState) return drainRenderQueue();
      renderDrainScheduled = false;
    });
  }

  function enqueue(state) {
    pendingRenderState = state;
    if (!renderDrainScheduled) {
      renderDrainScheduled = true;
      renderQueue = renderQueue.then(drainRenderQueue);
    }
    return renderQueue;
  }

  window.addEventListener('message', function (event) {
    if (event.source !== window.parent) return;
    var message = event.data;
    if (!message || message.source !== PARENT_SOURCE) return;
    if (message.type === 'OPEN_DOCUMENT' || message.type === 'UPDATE_CONTENT') {
      enqueue(message.state);
    } else if (message.type === 'SCROLL_TO_ANCHOR') {
      navigateToAnchor(message.anchor);
    } else if (message.type === 'SET_ZOOM') {
      setZoom(message.zoom);
    } else if (message.type === 'SET_SOURCE_MODE') {
      if (message.enabled) {
        applySourceMode(true);
      } else if (sourceMode) {
        applySourceMode(false);
        if (latestState) enqueue(latestState);
      }
    } else if (message.type === 'SET_LAYOUT') {
      applyFullLayout(message.full);
    } else if (message.type === 'EXPORT_DOCUMENT') {
      enqueueExport(message.state || {}, message.format);
    }
  });

  post('READY');

  if (window.parent === window) {
    var params = new URLSearchParams(window.location.search);
    var artifactId = params.get('artifactId');
    if (artifactId) {
      var base = window.location.origin + '/dsh-craft-document/' + encodeURIComponent(artifactId) + '/';
      fetch(base + 'document.md').then(function (response) {
        if (!response.ok) throw new Error('Unable to load Markdown document');
        return response.text();
      }).then(function (markdown) {
        return enqueue({
          artifactId: artifactId,
          rev: 0,
          title: artifactId,
          markdown: markdown,
          filename: 'document.md',
          theme: 'default',
          documentBaseUrl: base,
          fileReadUrl: base + '__file',
          resourceBaseUrl: window.location.origin + '/dsh-craft-documd/'
        });
      }).catch(function (error) {
        post('RENDER_ERROR', { artifactId: artifactId, message: String(error && error.message || error) });
      });
    }
  }
})();
