import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from '@rstest/core';
import { ArtifactStore } from '../src/host/store.js';
import {
  extractMarkdownFromBlocks,
  normalizeXmlForLitexml,
  parseDocXml,
  parseXmlFragment,
  preserveUneditedDocXml,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
  sanitizeSvgMarkup,
  serializeDocToXml,
  updateAskInXml,
} from '../src/shared/doc-xml.js';
import {
  docXmlToTiptapJson,
  tiptapJsonToDocXml,
  tiptapJsonToLiveHeadings,
} from '../src/client/components/doc/tiptapCodec.js';

const PULSEWATCH_SAMPLE_XML = `<doc>
  <h1 id="GgQtu1Ci">PulseWatch 边缘延迟与可用性监控架构</h1>
  <p id="3KcR1S_d">本文档演示 <b>Artideck</b> 的 <code>document</code> 产物能力。</p>
  <alert id="F24eWjvE" type="note">
    <p>本页嵌入了 <ref whiteboard="pulsewatch-topology" />、并关联 <ref artboard="pulsewatch-screens" group="alert-policy" />。</p>
  </alert>
  <p id="yJ1NmOAE"><ref whiteboard="pulsewatch-topology" to="FhohXN5ouIm8rt7NO2vpE" frame="f-pipeline" embed="true" /></p>
  <mermaid id="Hh8pSSuD">
    sequenceDiagram
      participant Edge as 边缘探针
      participant Eval as 阈值引擎
      Edge-&gt;&gt;Eval: 上报采样批次
  </mermaid>
  <chart id="fWVRJASo"><![CDATA[{
    "version": 1,
    "type": "bar",
    "title": "各区域 P99 延迟对比 (ms)",
    "x": "region",
    "series": [
      { "key": "before", "label": "改造前" },
      { "key": "after", "label": "改造后" }
    ],
    "highlight": "after",
    "data": [
      { "region": "东京", "before": 312, "after": 148 }
    ]
  }]]></chart>
  <steps id="nSXtSfS9">
    <step id="s_1" title="探针侧退避"><p>公式 <math display="block">d(n) = \\min(30000, 500 \\cdot 2^n)</math></p></step>
  </steps>
  <table id="al92fZ0Z">
    <tr><th><p>级别</p></th><th><p>阈值</p></th></tr>
    <tr><td><p><b>P1</b></p></td><td><p><mark>P99 &gt; 280ms</mark></p></td></tr>
  </table>
  <p id="zSLS3hXU">抑制策略：<ask id="alert-suppression" recommend="adaptive"><option value="fixed">固定 15 分钟</option><option value="adaptive">自适应冷却</option></ask></p>
  <details id="PBc1gPsN" summary="查看代码" open="false">
    <codeblock lang="ts">export const threshold = 280;</codeblock>
  </details>
  <hr id="JznKW_1S" />
  <footnote-section id="VBoIPGMJ">
    <def ref="1">灰度样本统计口径。</def>
  </footnote-section>
</doc>`;

describe('Artideck LiteXML (doc.xml) parser, serializer & store integration', () => {
  it('preserves native source formatting around blocks edited in Haklex', () => {
    const source = '<doc lang="zh">\n<!-- native metadata -->\n<p id="_a">Original</p>\n<p id="_b"><ref html="bench">Bench</ref></p>\n</doc>\n';
    const normalized = '<doc><p id="_a">Original</p><p id="_b"><ref kind="html" artifact="bench" label="Bench" /></p></doc>';
    const after = normalized.replace('Original', 'Edited');
    expect(preserveUneditedDocXml(source, normalized, normalized)).toBe(source);
    expect(preserveUneditedDocXml(source, normalized, after)).toBe(source.replace('Original', 'Edited'));
    const added = after.replace('</doc>', '<p id="_c">Added</p></doc>');
    expect(preserveUneditedDocXml(source, normalized, added)).toContain('<ref html="bench">Bench</ref>');
  });

  const dirs: string[] = [];

  afterEach(async () => {
    for (const d of dirs) {
      await fs.rm(d, { recursive: true, force: true });
    }
    dirs.length = 0;
  });

  it('parses all Artideck doc.xml tags faithfully with zero warnings', () => {
    const { blocks, warnings } = parseDocXml(PULSEWATCH_SAMPLE_XML);
    expect(warnings).toEqual([]);
    expect(blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'callout',
      'paragraph',
      'mermaid',
      'chart',
      'steps',
      'table',
      'paragraph',
      'details',
      'hr',
      'footnote_section',
    ]);

    const chart = blocks.find((b) => b.type === 'chart');
    expect(chart?.chartSpec?.title).toBe('各区域 P99 延迟对比 (ms)');

    const embedPara = blocks.find((b) => b.blockId === 'yJ1NmOAE');
    expect(embedPara?.refs?.[0]).toMatchObject({
      targetKind: 'whiteboard',
      artifactId: 'pulsewatch-topology',
      frame: 'f-pipeline',
      embed: true,
    });

    const askPara = blocks.find((b) => b.blockId === 'zSLS3hXU');
    expect(askPara?.asks?.[0]?.askId).toBe('alert-suppression');
    expect(askPara?.asks?.[0]?.recommend).toBe('adaptive');
    expect(askPara?.asks?.[0]?.options).toHaveLength(2);

    const serialized = serializeDocToXml(blocks);
    expect(serialized).toContain('<chart id="fWVRJASo">');
    expect(serialized).toContain('<steps id="nSXtSfS9">');

    const md = extractMarkdownFromBlocks(blocks);
    expect(md).toContain('# PulseWatch');
    expect(md).toContain('```mermaid');
  });

  it('keeps paragraph and heading alignment when the visual editor saves LiteXML', () => {
    const xml = '<doc><h1 id="title" align="center">标题</h1><p id="body" align="right">正文</p></doc>';
    const doc = docXmlToTiptapJson(xml);
    expect(doc.content?.map((node) => node.attrs?.textAlign)).toEqual(['center', 'right']);
    expect(tiptapJsonToDocXml(doc)).toContain('<h1 id="title" align="center">标题</h1>');
    expect(tiptapJsonToDocXml(doc)).toContain('<p id="body" align="right">正文</p>');
  });

  it('persists xml-only document creation and applies ask selection + whiteboard attach', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-docxml-'));
    dirs.push(tmp);
    const store = new ArtifactStore(tmp);

    const { artifact } = await store.create({
      id: 'pulsewatch-arch',
      sessionId: 's1',
      title: 'PulseWatch Arch',
      payload: {
        kind: 'document',
        xml: PULSEWATCH_SAMPLE_XML,
        blocks: [],
      },
    });

    expect(artifact.payload.kind).toBe('document');
    if (artifact.payload.kind !== 'document') throw new Error('unexpected');
    expect(artifact.payload.blocks.length).toBe(12);

    const afterAsk = await store.applyUserEdit({
      sessionId: 's1',
      artifactId: 'pulsewatch-arch',
      expectedRev: artifact.rev,
      mutation: {
        kind: 'doc_ask_select',
        blockId: 'zSLS3hXU',
        askId: 'alert-suppression',
        chosenValue: 'adaptive',
      },
    });
    if (afterAsk.payload.kind !== 'document') throw new Error('unexpected');
    expect(afterAsk.payload.blocks.find((b) => b.blockId === 'zSLS3hXU')?.asks?.[0]?.chosenValue).toBe('adaptive');
    expect(afterAsk.payload.xml).toContain('chosen="adaptive"');

    const afterWb = await store.applyUserEdit({
      sessionId: 's1',
      artifactId: 'pulsewatch-arch',
      expectedRev: afterAsk.rev,
      mutation: {
        kind: 'doc_attach_whiteboard',
        whiteboardId: 'pulsewatch-topology',
        scene: { type: 'excalidraw', elements: [{ id: 'f-pipeline', type: 'frame', x: 0, y: 0, width: 100, height: 100 }] },
      },
    });
    if (afterWb.payload.kind !== 'document') throw new Error('unexpected');
    expect(afterWb.payload.embeddedWhiteboards?.['pulsewatch-topology']).toBeTruthy();

    const patchedXml = updateAskInXml(PULSEWATCH_SAMPLE_XML, 'alert-suppression', { chosenValue: 'fixed' });
    expect(patchedXml).toContain('chosen="fixed"');
  });

  it('creates multi-page whiteboard artifacts, validates document frame refs, and records canvas edits', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-wb-'));
    dirs.push(tmp);
    const store = new ArtifactStore(tmp);

    const { artifact: wb } = await store.create({
      id: 'pulsewatch-topology',
      sessionId: 's1',
      title: 'PulseWatch Topology',
      payload: {
        kind: 'whiteboard',
        pages: [
          {
            id: 'main',
            name: '核心采集管线',
            scene: {
              type: 'excalidraw',
              version: 2,
              elements: [
                { id: 'f-pipeline', type: 'frame', x: 20, y: 72, width: 1660, height: 320, name: 'Pipeline' },
                { id: 'n-edge', type: 'rectangle', x: 40, y: 100, width: 190, height: 84, frameId: 'f-pipeline' },
              ],
            },
          },
          {
            id: 'p-failover',
            name: '跨区容灾切换',
            scene: { type: 'excalidraw', version: 2, elements: [] },
          },
        ],
      },
    });
    expect(wb.payload.kind).toBe('whiteboard');

    // Document referencing existing whiteboard & frame produces zero W_BROKEN_REF warnings
    const { warnings: docWarnings } = await store.create({
      id: 'arch-doc',
      sessionId: 's1',
      title: 'Arch Spec',
      payload: {
        kind: 'document',
        xml: `<doc><p id="p1"><ref whiteboard="pulsewatch-topology" frame="f-pipeline" embed="true" /></p></doc>`,
        blocks: [],
      },
    });
    expect(docWarnings).toEqual([]);

    // User draws/moves on whiteboard page + drops whiteboard_node comment
    const afterEdit = await store.applyUserEdit({
      sessionId: 's1',
      artifactId: 'pulsewatch-topology',
      expectedRev: wb.rev,
      mutation: {
        kind: 'whiteboard_scene_update',
        pageId: 'main',
        scene: {
          type: 'excalidraw',
          version: 2,
          elements: [
            { id: 'f-pipeline', type: 'frame', x: 20, y: 72, width: 1660, height: 320 },
            { id: 'n-edge', type: 'rectangle', x: 90, y: 120, width: 190, height: 84, frameId: 'f-pipeline' },
          ],
        },
      },
    });
    expect(afterEdit.pendingHumanChanges.some((c) => c.targetType === 'whiteboard_scene')).toBe(true);
    const anchor = { kind: 'whiteboard_node', pageId: 'main', elementId: 'n-edge', x: 92, y: 125 } as const;
    await store.addComment({
      artifactId: wb.id,
      expectedRev: afterEdit.rev,
      anchor,
      body: 'Check the edge node',
    });
    expect((await store.require(wb.id)).comments[0]?.anchor).toEqual(anchor);
  });

  it('preserves untouched XML losslessly on block edit, uses compact diff ledger, tolerates dirty < / &, and enforces URI/SVG sanitization', async () => {
    // 1. Dirty unescaped '<' & '&' tolerance
    const dirtyXml = `<doc>
      <p id="p1">条件为 x < 10 && y > 0 时触发</p>
      <math id="m1" display="block">a < b</math>
      <details id="d1" summary="配置" open="false" data-custom="keep-me"><codeblock lang="ts">const n = 1;</codeblock></details>
    </doc>`;
    const { blocks: dirtyBlocks, warnings } = parseDocXml(dirtyXml);
    expect(warnings).toEqual([]);
    expect(dirtyBlocks).toHaveLength(3);
    expect(dirtyBlocks[0]!.markdown).toContain('x < 10 && y > 0');
    expect(dirtyBlocks[1]!.markdown).toBe('a < b');

    // 2. Lossless round-trip on single-block edit & compact ledger on doc_xml_replace
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-lossless-'));
    dirs.push(tmp);
    const store = new ArtifactStore(tmp);
    const { artifact } = await store.create({
      id: 'lossless-doc',
      sessionId: 's1',
      title: 'Lossless Test',
      payload: { kind: 'document', xml: dirtyXml, blocks: [] },
    });

    const edited = await store.applyUserEdit({
      sessionId: 's1',
      artifactId: 'lossless-doc',
      expectedRev: artifact.rev,
      mutation: { kind: 'doc_block_edit', blockId: 'p1', markdown: '已修改的第一段' },
    });
    if (edited.payload.kind !== 'document') throw new Error('unexpected');
    // Untouched <details> preserves custom attributes verbatim!
    expect(edited.payload.xml).toContain('data-custom="keep-me"');
    expect(edited.payload.xml).toContain('open="false"');

    const replaced = await store.applyUserEdit({
      sessionId: 's1',
      artifactId: 'lossless-doc',
      expectedRev: edited.rev,
      mutation: {
        kind: 'doc_xml_replace',
        xml: `<doc><p id="p1">新版首段</p><p id="p2">新增段</p></doc>`,
      },
    });
    const lastChange = replaced.pendingHumanChanges[replaced.pendingHumanChanges.length - 1]!;
    expect(lastChange.field).toBe('xml_summary');
    expect(JSON.stringify(lastChange.currentValue)).toContain('changedIds');

    // 3. XSS / Protocol allowlists
    expect(sanitizeSafeHref('javascript:alert(1)')).toBe('#');
    expect(sanitizeSafeHref('data:text/html,<script>alert(1)</script>')).toBe('#');
    expect(sanitizeSafeHref('https://artideck.dev')).toBe('https://artideck.dev');

    expect(sanitizeSafeImageSrc('javascript:alert(1)')).toBeNull();
    expect(sanitizeSafeImageSrc('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(sanitizeSafeImageSrc('data:image/png;base64,iVBORw0KGgo=')).toBe('data:image/png;base64,iVBORw0KGgo=');
    expect(sanitizeSafeImageSrc('https://cdn.example.com/a.png')).toBe('https://cdn.example.com/a.png');

    const cleanedSvg = sanitizeSvgMarkup('<svg onload="alert(1)"><script>alert(1)</script><rect width="10" height="10"/></svg>');
    expect(cleanedSvg).not.toContain('<script');
    expect(cleanedSvg).not.toContain('onload=');
    expect(cleanedSvg).toContain('<rect');
  });

  it('preserves the XML of untouched blocks when they move in the visual editor', () => {
    const xml = '<doc lang="zh"><mermaid id="m1" data-origin="agent">flowchart LR\nA --> B</mermaid><p id="p1">正文</p></doc>';
    const doc = docXmlToTiptapJson(xml);
    const moved = { ...doc, content: [...(doc.content ?? [])].reverse() };
    const saved = tiptapJsonToDocXml(moved, xml);
    expect(saved).toContain('<doc lang="zh">');
    expect(saved).toContain('data-origin="agent"');
    expect(parseDocXml(saved).blocks.map((block) => block.blockId)).toEqual(['p1', 'm1']);
  });

  it('preserves chart JSON that contains a CDATA terminator', () => {
    const spec = { title: '字面量 ]]>', series: [], data: [] };
    const xml = tiptapJsonToDocXml({
      type: 'doc', content: [{ type: 'docChart', attrs: { blockId: 'chart', specJson: JSON.stringify(spec) } }],
    });
    expect(parseDocXml(xml).blocks[0]?.chartSpec).toEqual(spec);
  });

  it('keeps markup inside multi-file code and CDATA out of the HTML document structure', () => {
    const xml = `<doc lang="zh">
<!-- <![CDATA[comment text]]> -->
<code-snippet id="sample"><file name="refs.xml">
<![CDATA[<ref document="guide" /> &lt;]]></file></code-snippet>
<mermaid id="flow"><![CDATA[flowchart LR
A["Line<br/>Break"] --> B]]></mermaid>
<chart id="chart"><![CDATA[{"title":"Before > After"}]]></chart>
<p id="end">End</p>
</doc>`;
    const markup = normalizeXmlForLitexml(xml);
    expect(markup).toContain('<!-- <![CDATA[comment text]]> -->');
    expect(markup).toContain('&lt;ref document="guide" /&gt; &amp;lt;');
    expect(markup).toContain('A["Line&lt;br/&gt;Break"] --&gt; B');
    expect(markup).toContain('{"title":"Before &gt; After"}');
    expect(parseDocXml(markup).blocks.map((block) => block.blockId)).toEqual(['sample', 'flow', 'chart', 'end']);
    expect(parseXmlFragment('<file>prefix <![CDATA[<ref /> &lt;]]></file>')[0])
      .toMatchObject({ children: ['prefix ', '<ref /> &lt;'] });
  });

  it('round-trips PULSEWATCH_SAMPLE_XML through Tiptap JSON codec without losing rich nodes', () => {
    const json = docXmlToTiptapJson(PULSEWATCH_SAMPLE_XML);
    expect(json.type).toBe('doc');
    expect(json.content?.length).toBeGreaterThan(5);

    const headings = tiptapJsonToLiveHeadings(json);
    expect(headings.some((h) => h.text.includes('PulseWatch'))).toBe(true);

    const roundTripped = tiptapJsonToDocXml(json);
    expect(roundTripped).toContain('<alert id="F24eWjvE" type="note">');
    expect(roundTripped).toContain('whiteboard="pulsewatch-topology"');
    expect(roundTripped).toContain('<mermaid id="Hh8pSSuD">');
    expect(roundTripped).toContain('<chart id="fWVRJASo"><![CDATA[');
    expect(roundTripped).toContain('<b>Artideck</b>');
    expect(roundTripped).toContain('<code>document</code>');
  });

  it('reads the five Haklex banner types and defaults unknown types to note', () => {
    const types = ['note', 'tip', 'important', 'warning', 'caution'];
    const xml = `<doc>${[...types, 'unknown'].map((type) => `<banner type="${type}"><p>Notice</p></banner>`).join('')}</doc>`;
    const { blocks } = parseDocXml(xml);
    expect(blocks.map((block) => block.alertType)).toEqual([...types, 'note']);
  });

  it('recognizes Haklex banner/grid/code-snippet/pending without fallback warnings and flags chart/markdown issues', async () => {
    const extendedXml = `<doc>
      <banner type="note"><p>内部文档评审</p></banner>
      <grid cols="2"><cell><h3>A</h3><p>左栏</p></cell><cell><h3>B</h3><p>右栏</p></cell></grid>
      <code-snippet><file name="a.ts" lang="ts">export const x = 1;</file></code-snippet>
      <pending intent="待补充真实压测数据" />
    </doc>`;
    const { blocks, warnings } = parseDocXml(extendedXml);
    expect(warnings).toEqual([]);
    expect(blocks).toHaveLength(4);

    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-lint-'));
    dirs.push(tmp);
    const store = new ArtifactStore(tmp);
    const { warnings: diagWarnings } = await store.create({
      id: 'lint-doc',
      sessionId: 's1',
      title: 'Lint Check',
      payload: {
        kind: 'document',
        xml: `<doc>
          <p>请检查 **错误粗体** 与 \`raw-code\` 写法。</p>
          <pending intent="补齐基准数据" />
          <chart><![CDATA[{"version":1,"type":"bar","x":"region","series":[{"field":"p99"}],"data":[{"region":"Tokyo","p99":120}]}]]></chart>
        </doc>`,
        blocks: [],
      },
    });
    const codes = new Set(diagWarnings.map((w) => w.code));
    expect(codes.has('W_LITEXML_MARKDOWN_SYNTAX')).toBe(true);
    expect(codes.has('W_DOC_PENDING')).toBe(true);
    expect(codes.has('W_DOC_CHART_SPEC')).toBe(true);

    // Leading '_' / '-' NanoID blockIds emitted by Haklex are normalized to satisfy StableIdSchema
    const { artifact: nanoDoc } = await store.create({
      id: 'nanoid-doc',
      sessionId: 's1',
      title: 'NanoID Normalization',
      payload: {
        kind: 'document',
        xml: `<doc><p id="_leadingUnderscore">First</p><chart id="-leadingDash"><![CDATA[{"version":1,"type":"bar","x":"k","series":[{"key":"v"}],"data":[{"k":"a","v":1}]}]]></chart></doc>`,
        blocks: [],
      },
    });
    if (nanoDoc.payload.kind !== 'document') throw new Error('unexpected');
    expect(nanoDoc.payload.blocks[0]?.blockId).toBe('_leadingUnderscore');
    expect(nanoDoc.payload.blocks[1]?.blockId).toBe('-leadingDash');
  });
});
