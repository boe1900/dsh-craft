export async function exportDocumentPdf(frame: HTMLIFrameElement | null, title: string, xml: string): Promise<void> {
  const source = frame?.contentDocument;
  const content = source?.querySelector<HTMLElement>('.rich-editor__content');
  if (!source || !content) throw new Error('文档正在加载，请稍后再导出。');
  if (document.getElementById('adk-print-root')) throw new Error('请先关闭当前打印窗口。');

  const holder = document.createElement('div');
  holder.id = 'adk-print-root';
  holder.setAttribute('aria-hidden', 'true');
  const shadow = holder.attachShadow({ mode: 'open' });
  for (const style of source.head.querySelectorAll('style')) shadow.append(style.cloneNode(true));

  const article = document.importNode(content, true);
  article.removeAttribute('contenteditable');
  for (const details of article.querySelectorAll('details')) details.open = true;
  const images = content.querySelectorAll('img');
  for (const [index, copy] of [...article.querySelectorAll('img')].entries()) {
    const img = images[index]!;
    const url = img.currentSrc || img.src;
    if (!url) continue;
    copy.removeAttribute('srcset');
    copy.loading = 'eager';
    copy.src = url;
  }

  const draft = new DOMParser().parseFromString(xml, 'application/xml');
  for (const snippet of draft.querySelectorAll('code-snippet[id]')) {
    const id = snippet.getAttribute('id')!;
    const block = article.querySelector(`[data-block-id="${CSS.escape(id)}"]`);
    const files = snippet.querySelectorAll(':scope > file');
    if (!block || files.length === 0) continue;
    block.replaceChildren();
    for (const file of files) {
      const filename = document.createElement('strong');
      filename.textContent = file.getAttribute('name');
      const code = document.createElement('pre');
      code.textContent = file.textContent;
      block.append(filename, code);
    }
  }
  for (const chrome of article.querySelectorAll(
    '.dsh-diagram-open, .rcs-copy-btn, .rcs-edit-overlay, [data-comment-action], button[aria-label="复制代码"], button[aria-label="Copy code"]',
  )) chrome.remove();

  const shell = document.createElement('div');
  shell.className = 'dsh-embed-shell dsh-print-document';
  shell.dataset.theme = content.closest('[data-theme]')?.getAttribute('data-theme') ?? 'light';
  const layout = document.createElement('style');
  layout.textContent = `
    .dsh-print-document { display: block; min-height: 0; width: auto; print-color-adjust: exact; }
    .dsh-print-document .rich-editor__content { box-sizing: border-box; padding: 0; max-width: none; }
    .dsh-print-document h1, .dsh-print-document h2, .dsh-print-document h3 { break-after: avoid; }
    .dsh-print-document pre { white-space: pre-wrap; overflow-wrap: anywhere; }
    .dsh-print-document table { max-width: 100%; }
    .dsh-print-document th, .dsh-print-document td { overflow-wrap: anywhere; }
    .dsh-print-document tr, .dsh-print-document .dsh-embedded-wb,
    .dsh-print-document .rich-mermaid-wrapper, .dsh-print-document .rich-chart-wrapper { break-inside: avoid; }
    .dsh-print-document img, .dsh-print-document svg { max-width: 100%; }
  `;
  shell.append(article);
  shadow.append(layout, shell);

  const pageStyle = document.createElement('style');
  pageStyle.textContent = '@page { size: A4; margin: 15mm; }';
  const previousTitle = document.title;
  const cleanup = () => {
    window.removeEventListener('afterprint', cleanup);
    holder.remove();
    pageStyle.remove();
    document.title = previousTitle;
  };

  try {
    document.head.append(pageStyle);
    document.body.append(holder);
    await Promise.all([
      source.fonts.ready,
      document.fonts.ready,
      ...Array.from(article.querySelectorAll<HTMLImageElement>('img[src]'), (img) => img.decode().catch(() => {})),
    ]);
    document.title = title;
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
  } catch (error) {
    cleanup();
    throw error;
  }
}
