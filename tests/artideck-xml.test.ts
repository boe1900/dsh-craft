import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from '@rstest/core';
import { ArtifactStore } from '../src/host/store.js';
import { parseDeckXml, patchDeckSlideXml, serializeSlidesToXml } from '../src/shared/deck-xml.js';
import { parseVerifyXml, serializeVerifyToXml } from '../src/shared/verify-xml.js';

const PULSEWATCH_DECK_XML = `<deck title="PulseWatch 2.0 技术发布" lang="zh" cover="cover">
  <theme name="paper" appearance="light" accent="#0f766e" transition="view" />
  <slide id="cover" layout="cover">
    <kicker>PulseWatch 2.0</kicker>
    <h1>让延迟波动在秒级可见</h1>
    <subtitle>从中心轮询到全球边缘聚合</subtitle>
    <notes>开场介绍</notes>
  </slide>
  <group id="results" title="核心收益与对比">
    <slide id="numbers" layout="fact">
      <big value="148 ms" unit="东京 P99" />
      <fact value="-52%" label="误报率" />
    </slide>
    <slide id="topology-slide" layout="two-cols">
      <h2>实时拓扑与数据报表</h2>
      <col>
        <p>详情参见 <ref document="pulsewatch-arch">架构文档</ref>。</p>
      </col>
      <col>
        <embed whiteboard="pulsewatch-topology" frame="f-pipeline" />
      </col>
    </slide>
  </group>
</deck>`;

const PULSEWATCH_VERIFY_XML = `<verify title="PulseWatch 2.0 发布前验证报告">
  <p>在本地 Node <code>v24.14.1</code> 环境下对核心阈值判定进行实测。</p>
  <claim id="threshold-logic" judge="agent" from="local macOS" capturedAt="2026-12-01T06:55:12Z">
    <title>连续 3 周期阈值判定全部通过</title>
    <result><code>4 passed (4)</code></result>
    <table>
      <tr><th>用例</th><th>状态</th></tr>
      <tr><td>single-spike</td><td>PASS</td></tr>
    </table>
    <output>PASS single-spike
4 passed (4)</output>
  </claim>
  <claim id="human-signoff" judge="human">
    <title>人工确认告警文案</title>
    <ask>确认 5-30 分钟冷却文案清晰</ask>
  </claim>
  <gap id="prod-probes">
    <title>生产边缘探针联通性</title>
    <why>缺少生产 Token</why>
    <needs>提供预发布 Token</needs>
  </gap>
  <ref artboard="pulsewatch-screens" group="verify-mobile" />
</verify>`;

describe('Artideck deck.xml and verify.xml codecs + store persistence', () => {
  let tmpDir: string | undefined;

  afterEach(async () => {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
      tmpDir = undefined;
    }
  });

  it('parses and serializes deck.xml with groups, metrics, and embedded whiteboards', async () => {
    const parsed = parseDeckXml(PULSEWATCH_DECK_XML);
    expect(parsed.title).toBe('PulseWatch 2.0 技术发布');
    expect(parsed.accentColor).toBe('#0f766e');
    expect(parsed.groups).toHaveLength(1);
    expect(parsed.slides).toHaveLength(3);
    expect(parsed.slides[2]!.blocks.some((b) => b.type === 'artifact_embed' && b.embedTarget?.artifactId === 'pulsewatch-topology')).toBe(true);

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-adk-xml-'));
    const store = new ArtifactStore(tmpDir);
    const created = await store.create({
      id: 'pulsewatch-launch',
      sessionId: 's1',
      title: 'PulseWatch 2.0 技术发布',
      payload: { kind: 'slides', xml: PULSEWATCH_DECK_XML, slides: [] },
    });
    expect(created.artifact.payload.kind).toBe('slides');

    const fresh = new ArtifactStore(tmpDir);
    const reloaded = await fresh.require('pulsewatch-launch');
    if (reloaded.payload.kind !== 'slides') throw new Error('expected slides');
    expect(reloaded.payload.slides).toHaveLength(3);
    const reXml = serializeSlidesToXml(reloaded.payload, reloaded.title);
    expect(reXml).toContain('pulsewatch-topology');
  });

  it('writes native slide overlays and notes while preserving neighboring markup', () => {
    const xml = '<deck title="Test" cover="main"><theme fragment="rise"/>' +
      '<slide id="main" layout="cover"><p>Same</p><p>Same</p><h1>Say <mark>hi</mark></h1></slide>' +
      '<slide id="other" layout="end"><h1>Bye</h1></slide></deck>';
    const original = parseDeckXml(xml).slides[0]!;
    const changed = patchDeckSlideXml(xml, original, {
      ...original, free: true, notes: 'Remember < this',
      blocks: [
        original.blocks[0]!,
        { ...original.blocks[1]!, content: 'Different' },
        original.blocks[2]!,
        { blockId: 'overlay', type: 'text', content: 'Hello < world', slot: 'main', style: { x: 100, y: 70, w: 250 } },
      ],
    });
    expect(changed).toContain('<theme fragment="rise"/>');
    expect(changed).toContain('<p>Same</p><p id="main_txt_2">Different</p><h1>Say <mark>hi</mark></h1>');
    expect(changed).toContain('<slide id="other" layout="end"><h1>Bye</h1></slide>');
    expect(parseDeckXml(changed).slides[0]).toMatchObject({
      free: true, notes: 'Remember < this',
      blocks: [
        { content: 'Same' },
        { content: 'Different' },
        { content: 'Say hi' },
        { blockId: 'overlay', content: 'Hello < world', style: { x: 100, y: 70, w: 250 } },
      ],
    });
  });

  it('parses and persists verify.xml + extracted evidence/*.txt files', async () => {
    const parsed = parseVerifyXml(PULSEWATCH_VERIFY_XML);
    expect(parsed.claims).toHaveLength(2);
    expect(parsed.claims[0]!.status).toBe('verified');
    expect(parsed.gaps).toHaveLength(1);
    expect(parsed.refs[0]?.artifactId).toBe('pulsewatch-screens');

    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-ver-xml-'));
    const store = new ArtifactStore(tmpDir);
    await store.create({
      id: 'pulsewatch-release-check',
      sessionId: 's1',
      title: 'PulseWatch 验证',
      payload: { kind: 'verify', xml: PULSEWATCH_VERIFY_XML, claims: [] },
    });

    const evText = await fs.readFile(
      path.join(tmpDir, '.dsh-artifacts', 'verify', 'pulsewatch-release-check', 'evidence', 'threshold-logic.txt'),
      'utf8',
    );
    expect(evText).toContain('4 passed (4)');

    const fresh = new ArtifactStore(tmpDir);
    const reloaded = await fresh.require('pulsewatch-release-check');
    if (reloaded.payload.kind !== 'verify') throw new Error('expected verify');
    expect(reloaded.payload.claims[0]?.rawOutput).toContain('4 passed (4)');
    expect(serializeVerifyToXml(reloaded.payload, reloaded.title)).toContain('<output src="evidence/threshold-logic.txt" />');
  });
});
