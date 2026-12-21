import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';
import { describe, expect, it } from '@rstest/core';

describe('docu.md viewer navigation', () => {
  it('keeps fragment links inside the rendered viewer when a document base is set', async () => {
    const source = await readFile(new URL('../documd-viewer/viewer.js', import.meta.url), 'utf8');
    expect(source).toContain("post('HEADINGS'");
    expect(source).toContain("phase: 'early'");
    expect(source).toContain("post('RENDERING'");
    expect(source).toContain('new URL(window.location.href)');
    expect(source).toContain("message.type === 'EXPORT_DOCUMENT'");
    expect(source).toContain('renderDocx');
    expect(source).toContain('renderEpub');
    expect(source).toContain('renderPdf');
    expect(source).toContain('window.print()');
    expect(source).toContain("message.type === 'SET_SOURCE_MODE'");
    expect(source).toContain('pendingRenderState');
    expect(source).toContain('Render only the newest pending revision');
    expect(source).toContain('ASYNC_RESOURCE_TIMEOUT_MS');
    expect(source).toContain('ASYNC_RESOURCE_TIMEOUT_MS = 30000');
    expect(source).toContain("post('RENDER_WARNING'");
    expect(source).toContain('installFetchTimeout');
    expect(source).toContain("phase: 'static'");
    expect(source).toContain('renderedMarkdown');
    let clickHandler: ((event: Record<string, unknown>) => void) | undefined;
    let hashHandler: (() => void) | undefined;
    let popstateHandler: (() => void) | undefined;
    let pushedUrl: string | undefined;
    let scrolledTo: string | undefined;
    const content = { contains: () => true };
    const heading = { scrollIntoView: () => { scrolledTo = 'section'; } };
    const window = {
      parent: null as unknown,
      location: { origin: 'http://localhost', href: 'http://localhost/dsh-craft-documd/viewer.html?artifactId=test', hash: '' },
      history: { pushState: (_state: unknown, _title: string, url: string) => { pushedUrl = url; } },
      addEventListener: (type: string, handler: () => void) => {
        if (type === 'hashchange') hashHandler = handler;
        if (type === 'popstate') popstateHandler = handler;
      },
      postMessage: () => {},
    };
    window.parent = window;
    const document = {
      addEventListener: (type: string, handler: (event: Record<string, unknown>) => void) => {
        if (type === 'click') clickHandler = handler;
      },
      getElementById: (id: string) => id === 'markdown-content' ? content : id === 'section' ? heading : null,
    };

    new Script(source).runInNewContext({ window, document, URLSearchParams, URL });
    expect(clickHandler).toBeDefined();
    expect(hashHandler).toBeDefined();
    expect(popstateHandler).toBeDefined();

    let prevented = false;
    let stopped = false;
    const link = { getAttribute: (name: string) => name === 'href' ? '#section' : null };
    clickHandler!({
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      target: { closest: () => link },
      preventDefault: () => { prevented = true; },
      stopPropagation: () => { stopped = true; },
    });

    expect(prevented).toBe(true);
    expect(stopped).toBe(true);
    expect(pushedUrl).toBe('http://localhost/dsh-craft-documd/viewer.html?artifactId=test#section');
    expect(scrolledTo).toBe('section');
  });
});
