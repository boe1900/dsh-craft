import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from '@rstest/core';
import { ArtifactStore } from '../src/host/store.js';
import {
  extractMarkdownFromBlocks,
  parseDocXml,
  serializeDocToXml,
  updateAskInXml,
} from '../src/shared/doc-xml.js';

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

    const patchedXml = updateAskInXml(PULSEWATCH_SAMPLE_XML, 'alert-suppression', 'fixed');
    expect(patchedXml).toContain('chosen="fixed"');
  });
});
