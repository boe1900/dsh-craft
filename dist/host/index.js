import schemastery from "@deepseek-ai/schemastery";
import promises from "node:fs/promises";
import { createRequire } from "node:module";
import node_path from "node:path";
import { fileURLToPath } from "node:url";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { createHash, randomUUID } from "node:crypto";
import node_fs, { constants } from "node:fs";
import { z } from "zod";
import { parse } from "pele";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { SaxesParser } from "saxes";
import { execFile } from "node:child_process";
import node_os from "node:os";
import { promisify } from "node:util";
const CRAFT_RPC_CHANNEL = '/dsh-craft';
const CRAFT_DOCUMD_VIEWER_PATH = '/dsh-craft-documd';
const CRAFT_DOCUMENT_ASSET_PATH = '/dsh-craft-document';
const CRAFT_PPT_MASTER_ASSET_PATH = '/dsh-craft-ppt-master';
const ACTIVE_ARTIFACT_KINDS = [
    'slides',
    'html',
    'document'
];
function isActiveArtifactKind(kind) {
    return ACTIVE_ARTIFACT_KINDS.some((active)=>active === kind);
}
function formatAnchor(anchor) {
    switch(anchor.kind){
        case 'slide_block':
            {
                const position = void 0 === anchor.xRatio || void 0 === anchor.yRatio ? '' : ` (x ${Math.round(100 * anchor.xRatio)}%, y ${Math.round(100 * anchor.yRatio)}%)`;
                const blocks = anchor.blockIds.length ? `, blocks [${anchor.blockIds.join(', ')}]` : '';
                return `slide ${anchor.slideId}${blocks}${position}`;
            }
        case 'html_page':
            return `HTML page ${anchor.route}`;
        case 'element':
            if (anchor.html) return `HTML page ${anchor.html.route}, selector ${anchor.selector}${anchor.quote ? `, text ${JSON.stringify(anchor.quote)}` : ''}`;
            return `variant ${anchor.variantId}, selector ${anchor.selector}${anchor.reactComponent ? ` (${anchor.reactComponent})` : ''}`;
        case 'verify_item':
            return `verify item ${anchor.itemId}`;
    }
}
function buildFeedbackNoticeText(artifact) {
    const lines = [
        `[Craft 反馈] Artifact: "${artifact.title}" (id: ${artifact.id}, kind: ${artifact.payload.kind}, rev: ${artifact.rev})`
    ];
    const unconsumed = artifact.pendingHumanChanges.filter((c)=>c.seq > artifact.agentAckedSeq);
    if (unconsumed.length > 0) {
        lines.push(`- 用户未消费的直接编辑 (${unconsumed.length}项):`);
        for (const ch of unconsumed.slice(0, 10))lines.push(`  * [${ch.targetType}] ${ch.targetId}.${ch.field}: ${JSON.stringify(ch.previousValue)} -> ${JSON.stringify(ch.currentValue)}`);
    }
    if ('artboard' === artifact.payload.kind) {
        const p = artifact.payload;
        lines.push(`- Artboard 轮次状态: ${p.roundStatus}`);
        if (p.selectedVariantId) lines.push(`- 已选方案: ${p.selectedVariantId}`);
        for (const grp of p.groups){
            if (grp.selectedVariantId) lines.push(`  * 分组 "${grp.title}" (${grp.id}) 已选: ${grp.selectedVariantId}`);
            if (grp.verdict && 'pending' !== grp.verdict) lines.push(`  * 验收组 "${grp.title}" (${grp.id}) 结论: ${grp.verdict}`);
        }
        if (p.inspectorTweaks.length > 0) {
            lines.push(`- Inspector 样式微调 (${p.inspectorTweaks.length}项):`);
            for (const tw of p.inspectorTweaks.slice(0, 8))lines.push(`  * ${tw.variantId} ${tw.selector}: ${tw.property} = ${tw.toValue}`);
        }
        if (p.removedElements.length > 0) {
            lines.push(`- 用户标记移除元素 (${p.removedElements.length}项):`);
            for (const rm of p.removedElements.slice(0, 8))lines.push(`  * ${rm.variantId} ${rm.selector}`);
        }
    } else if ('verify' === artifact.payload.kind) {
        const p = artifact.payload;
        lines.push(`- 验收总结论: ${p.overallVerdict}`);
        const rejected = p.claims.filter((c)=>'reject' === c.userVerdict);
        if (rejected.length > 0) {
            lines.push(`- 人工驳回项 (${rejected.length}条):`);
            for (const c of rejected)lines.push(`  * [${c.id}] ${c.claim}`);
        }
    }
    const runtimeWarnings = artifact.diagnostics.runtimeIssues;
    if (runtimeWarnings.length > 0) {
        lines.push(`- 浏览器运行时诊断 (${runtimeWarnings.length}条):`);
        for (const w of runtimeWarnings.slice(0, 6))lines.push(`  * [${w.code}] ${w.location ?? ''} ${w.message}`.trim());
    }
    const openForAgent = artifact.comments.filter((c)=>'open' === c.status && 'agent' === c.waitingOn);
    if (openForAgent.length > 0) {
        lines.push(`- 未解决批注 (${openForAgent.length}条):`);
        for (const [idx, c] of openForAgent.entries()){
            const latestText = c.replies.length > 0 ? c.replies[c.replies.length - 1].body : c.body;
            lines.push(`  ${idx + 1}. [comment_id: ${c.id} | 锚点: ${formatAnchor(c.anchor)}${c.orphan ? ' (孤儿锚点)' : ''}]: "${latestText}"`);
        }
    }
    if ('slides' === artifact.payload.kind && artifact.payload.pptMaster) lines.push('调用 artifact_get 的 feedback 视图，按 slideId 找到对应 sourcePath，修改源 SVG，再用 artifact_ppt_master 传最新 snapshotRev 发布并回复批注。');
    else lines.push('请先调用 artifact_get 确认用户最新编辑与 snapshotRev，再按需调用对应增量工具更新并在完成时回复对应 comment_id。');
    return lines.join('\n');
}
function getOptionalService(ctx, serviceName) {
    const getter = ctx;
    try {
        return getter.get?.(serviceName) ?? getter.root?.get?.(serviceName);
    } catch  {
        return;
    }
}
async function deliverFeedbackWake(ctx, artifact) {
    const sid = artifact.sessionId;
    const agentsSvc = getOptionalService(ctx, 'agents');
    let agent = agentsSvc?.get?.(sid);
    if (!agent) {
        const controller = getOptionalService(ctx, 'sessionController');
        agent = await controller?.resolveAgent?.(sid);
    }
    if (!agent || agent.meta?.origin === 'subagent') return {
        delivered: false
    };
    const text = buildFeedbackNoticeText(artifact);
    const message = createUserMessage({
        content: [
            {
                type: 'text',
                text
            }
        ],
        source: {
            kind: 'user'
        }
    });
    if ('idle' === agent.status && 'function' == typeof agent.followup) {
        agent.followup(message);
        return {
            delivered: true,
            mode: 'followup'
        };
    }
    if ('function' == typeof agent.inject) {
        agent.inject(message);
        return {
            delivered: true,
            mode: 'inject'
        };
    }
    if ('function' == typeof agent.steer) {
        agent.steer(message);
        return {
            delivered: true,
            mode: 'steer'
        };
    }
    if ('function' == typeof agent.followup) {
        agent.followup(message);
        return {
            delivered: true,
            mode: 'followup'
        };
    }
    return {
        delivered: false
    };
}
const CRAFT_PROMPT_SECTION = '## dsh-craft 交互式产物\n\n按用户要交付的产物选型。`document` 用于说明和评审，`html` 用于可交互页面，`slides` 用于演示。普通请求只读取必要证据，直接生成选定产物。\n\n- PPT 默认根据用户描述自由设计。用户选了内置模板时，用 `artifact_ppt_master` 创建并传入相应 `templateId`。简洁白底对应 `clean-white`，商务蓝对应 `business-blue`，深色科技对应 `dark-tech`。按工具返回的模板说明写页面，Craft 在发布时套用共用母版。\n\n- 创建 Markdown 文档时，用 `artifact_create({kind:"document", title, markdown})`。长文档可以先创建标题和初始内容，再用 `artifact_patch_doc` 传完整 Markdown 或工作区中的 `.md` 文件。文档由 docu.md Viewer 只读预览，Markdown 是唯一真源。\n- 创建 HTML 或幻灯片时，用 `artifact_create` 的顶层 `kind` 和 `title` 打开卡片并获取格式和 `draftPath`。用宿主文件工具写草稿，按返回的发布调用传 `sourceFile` 和 `snapshotRev`。HTML 或幻灯片已有完整原生文件时，创建时可直接传 `sourceFile`。\n- Markdown 文档需要图表、架构图或版式时，若当前会话的 Skill 目录包含 `documd-visuals`，先用 `skill({name:"documd-visuals"})` 加载，再按其资源目录读取相关指南和示例。若不可用，直接使用标准 Markdown。保持图形数据内联，避免引用无法随文档转发的外部资源。\n- 用户选择 ppt-master 时，第一步用 `artifact_ppt_master({title:"演示标题"})` 初始化项目。材料齐全时，改写返回的封面草稿，用 `coverPublishArgs` 发布封面，再按需读取图表、可编辑数据或流程页的上游参考。需要 PowerPoint 原生图表或表格时设置 `nativeChartsAndTables:true`。每完成一页，把 SVG 写入 `svgDir`，登记到 `rosterPath`，立即用上次返回的 `previewArgs` 更新同一份 PPT，再写下一页。所有页面完成后，用最新的 `publishArgs` 校验并发布整稿。PPTX 通过 Craft 界面按需导出。用户要求交付 PPTX 时，在整稿发布调用加 `exportPptx:true`，直接交付返回的 `pptxPath`。\n- Markdown 文档当前不提供批注、编辑、Ask、Ref 或导出能力。需要结构图时直接在 Markdown 中使用 Mermaid 或 docu.md 支持的 Markdown 语法。\n- 收到反馈时用 `artifact_get({artifactId, view:"feedback"})` 获取来源路径和版本。修改文档时替换完整 Markdown，并传最新 `snapshotRev`。';
function registerCraftPrompt(ctx) {
    const sp = ctx.systemPrompt;
    if (!sp?.section) return;
    ctx.effect(()=>sp.section({
            name: 'dsh-craft',
            order: 45,
            text: CRAFT_PROMPT_SECTION,
            interpolate: false
        }));
}
const VOID_TAGS = new Set([
    'hr',
    'br',
    'img',
    'ref',
    'footnote'
]);
const RAW_TEXT_TAGS = new Set([
    'mermaid',
    'codeblock',
    'math'
]);
function decodeXmlEntities(input) {
    return input.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_m, n)=>String.fromCharCode(Number(n))).replace(/&#x([0-9a-fA-F]+);/g, (_m, hex)=>String.fromCharCode(parseInt(hex, 16)));
}
function escapeXmlAttr(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escapeXmlText(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function parseAttributes(raw) {
    const attrs = {};
    const attrRe = /([a-zA-Z_][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while(null !== (m = attrRe.exec(raw)))attrs[m[1]] = decodeXmlEntities(m[2] ?? m[3] ?? '');
    return attrs;
}
function findTagClose(xml, openLt) {
    let gt = openLt + 1;
    let inQuote = null;
    while(gt < xml.length){
        const ch = xml[gt];
        if (inQuote) {
            if (ch === inQuote) inQuote = null;
        } else if ('"' === ch || "'" === ch) inQuote = ch;
        else if ('>' === ch) return gt;
        else if ('<' === ch && !inQuote) break;
        gt++;
    }
    return -1;
}
function isPlausibleOpenTag(inner) {
    return /^[A-Za-z_][A-Za-z0-9_:-]*(?:\s+[\s\S]*)?$/.test(inner);
}
function readRawXmlText(raw) {
    let text = '';
    let offset = 0;
    for (const match of raw.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)){
        text += decodeXmlEntities(raw.slice(offset, match.index)) + match[1];
        offset = match.index + match[0].length;
    }
    return text + decodeXmlEntities(raw.slice(offset));
}
function parseXmlFragment(xml) {
    const root = [];
    const stack = [];
    const pushNode = (node)=>{
        const parent = stack[stack.length - 1];
        if (parent) parent.children.push(node);
        else root.push(node);
    };
    let i = 0;
    const len = xml.length;
    while(i < len){
        const lt = xml.indexOf('<', i);
        if (-1 === lt) {
            const txt = decodeXmlEntities(xml.slice(i));
            if (txt) pushNode(txt);
            break;
        }
        if (lt > i) {
            const txt = decodeXmlEntities(xml.slice(i, lt));
            if (txt) pushNode(txt);
        }
        if (xml.startsWith('<!--', lt)) {
            const end = xml.indexOf('-->', lt + 4);
            i = -1 === end ? len : end + 3;
            continue;
        }
        if (xml.startsWith('<![CDATA[', lt)) {
            const end = xml.indexOf(']]>', lt + 9);
            pushNode(-1 === end ? xml.slice(lt + 9) : xml.slice(lt + 9, end));
            i = -1 === end ? len : end + 3;
            continue;
        }
        if (xml.startsWith('</', lt)) {
            const closeMatch = xml.slice(lt).match(/^<\/([A-Za-z_][A-Za-z0-9_:-]*)\s*>/);
            if (closeMatch) {
                const closeTag = closeMatch[1].toLowerCase();
                const closeEnd = lt + closeMatch[0].length;
                let matchIdx = -1;
                for(let s = stack.length - 1; s >= 0; s--)if (stack[s].tag === closeTag) {
                    matchIdx = s;
                    break;
                }
                if (-1 !== matchIdx) while(stack.length > matchIdx){
                    const popped = stack.pop();
                    pushNode({
                        tag: popped.tag,
                        attrs: popped.attrs,
                        children: popped.children,
                        rawInner: xml.slice(popped.innerStartIdx, lt),
                        rawOuter: xml.slice(popped.startIdx, closeEnd),
                        offset: popped.startIdx
                    });
                }
                i = closeEnd;
                continue;
            }
            pushNode('<');
            i = lt + 1;
            continue;
        }
        const nextCh = xml[lt + 1] ?? '';
        if (!/[A-Za-z_]/.test(nextCh)) {
            pushNode('<');
            i = lt + 1;
            continue;
        }
        const gt = findTagClose(xml, lt);
        if (-1 === gt) {
            pushNode('<');
            i = lt + 1;
            continue;
        }
        const rawTagContent = xml.slice(lt + 1, gt).trim();
        const selfClosingExplicit = rawTagContent.endsWith('/');
        const cleanContent = selfClosingExplicit ? rawTagContent.slice(0, -1).trim() : rawTagContent;
        if (!isPlausibleOpenTag(cleanContent)) {
            pushNode('<');
            i = lt + 1;
            continue;
        }
        const spaceIdx = cleanContent.search(/\s/);
        const tagName = (-1 === spaceIdx ? cleanContent : cleanContent.slice(0, spaceIdx)).toLowerCase();
        const attrStr = -1 === spaceIdx ? '' : cleanContent.slice(spaceIdx + 1);
        const attrs = parseAttributes(attrStr);
        const isVoid = selfClosingExplicit || VOID_TAGS.has(tagName);
        if (isVoid) {
            pushNode({
                tag: tagName,
                attrs,
                children: [],
                rawInner: '',
                rawOuter: xml.slice(lt, gt + 1),
                offset: lt
            });
            i = gt + 1;
            continue;
        }
        if (RAW_TEXT_TAGS.has(tagName)) {
            const closeRe = new RegExp(`<!\\[CDATA\\[[\\s\\S]*?\\]\\]>|</${tagName}\\s*>`, 'gi');
            const rest = xml.slice(gt + 1);
            let closeHit = closeRe.exec(rest);
            while(closeHit?.[0].startsWith('<![CDATA['))closeHit = closeRe.exec(rest);
            if (closeHit) {
                const rawInner = rest.slice(0, closeHit.index);
                const endPos = gt + 1 + closeHit.index + closeHit[0].length;
                pushNode({
                    tag: tagName,
                    attrs,
                    children: [
                        readRawXmlText(rawInner)
                    ],
                    rawInner,
                    rawOuter: xml.slice(lt, endPos),
                    offset: lt
                });
                i = endPos;
                continue;
            }
        }
        stack.push({
            tag: tagName,
            attrs,
            children: [],
            startIdx: lt,
            innerStartIdx: gt + 1
        });
        i = gt + 1;
    }
    while(stack.length > 0){
        const popped = stack.pop();
        pushNode({
            tag: popped.tag,
            attrs: popped.attrs,
            children: popped.children,
            rawInner: xml.slice(popped.innerStartIdx),
            rawOuter: xml.slice(popped.startIdx),
            offset: popped.startIdx
        });
    }
    return root;
}
function extractPlainText(nodes) {
    const parts = [];
    for (const n of nodes)if ('string' == typeof n) parts.push(n);
    else if ('ref' === n.tag) {
        const inner = extractPlainText(n.children).trim();
        const target = n.attrs.artboard ?? n.attrs.html ?? n.attrs.verify ?? n.attrs.report ?? n.attrs.storyboard ?? n.attrs.document ?? n.attrs.slides ?? '';
        parts.push(inner || target);
    } else if ('ask' === n.tag) {
        const opts = n.children.filter((c)=>'string' != typeof c && 'option' === c.tag).map((c)=>extractPlainText(c.children).trim());
        parts.push(`[${opts.join(' / ')}]`);
    } else parts.push(extractPlainText(n.children));
    return parts.join('').replace(/\s+/g, ' ').trim();
}
const REF_KIND_KEYS = [
    'artboard',
    'html',
    'document',
    'slides',
    'verify',
    'report',
    'storyboard'
];
function parseRefAttrs(node) {
    for (const kindKey of REF_KIND_KEYS){
        const artifactId = node.attrs[kindKey];
        if (artifactId) {
            const label = extractPlainText(node.children).trim() || void 0;
            return {
                targetKind: kindKey,
                artifactId,
                subId: node.attrs.block ?? node.attrs.group ?? node.attrs.frame ?? node.attrs.shot ?? void 0,
                label,
                group: node.attrs.group,
                block: node.attrs.block,
                frame: node.attrs.frame,
                to: node.attrs.to,
                shot: node.attrs.shot,
                embed: 'true' === node.attrs.embed
            };
        }
    }
    return null;
}
const PPT_TEMPLATE_IDS = [
    'clean-white',
    'business-blue',
    'dark-tech'
];
const PPT_TEMPLATES = {
    'clean-white': {
        name: '简洁白底',
        background: '#FFFFFF',
        accent: '#475569',
        ink: '#172033'
    },
    'business-blue': {
        name: '商务蓝',
        background: '#F2F6FD',
        accent: '#245CBF',
        ink: '#14284E'
    },
    'dark-tech': {
        name: '深色科技',
        background: '#111827',
        accent: '#54DCC4',
        ink: '#F3F8FF'
    }
};
const StableIdSchema = z.string().min(1).max(64).regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/, 'Invalid stable identifier');
z["enum"]([
    'slides',
    'artboard',
    'html',
    'document',
    'verify'
]);
const HtmlViewportSchema = z.object({
    w: z.number().positive(),
    h: z.number().positive()
});
const CommentAnchorSchema = z.discriminatedUnion('kind', [
    z.object({
        kind: z.literal('slide_block'),
        slideId: z.string(),
        blockIds: z.array(z.string()).default([]),
        xRatio: z.number().min(0).max(1).optional(),
        yRatio: z.number().min(0).max(1).optional(),
        quote: z.string().max(240).optional()
    }),
    z.object({
        kind: z.literal('element'),
        variantId: z.string(),
        selector: z.string(),
        reactComponent: z.string().optional(),
        sourceLocation: z.object({
            file: z.string(),
            line: z.number().int().positive().optional()
        }).optional(),
        xRatio: z.number().min(0).max(1),
        yRatio: z.number().min(0).max(1),
        quote: z.string().max(240).optional(),
        html: z.object({
            route: z.string(),
            viewport: HtmlViewportSchema,
            rect: z.object({
                x: z.number(),
                y: z.number(),
                w: z.number(),
                h: z.number()
            }).optional(),
            tag: z.string().optional()
        }).optional()
    }),
    z.object({
        kind: z.literal('html_page'),
        route: z.string(),
        viewport: HtmlViewportSchema
    }),
    z.object({
        kind: z.literal('verify_item'),
        itemId: z.string()
    })
]);
const CommentMessageSchema = z.object({
    id: z.string(),
    author: z["enum"]([
        'user',
        'agent'
    ]),
    body: z.string(),
    createdAt: z.string()
});
const CommentPinSchema = z.object({
    id: z.string(),
    author: z["enum"]([
        'user',
        'agent'
    ]),
    anchor: CommentAnchorSchema,
    body: z.string(),
    status: z["enum"]([
        'open',
        'resolved'
    ]).default('open'),
    waitingOn: z["enum"]([
        'agent',
        'human'
    ]).default('agent'),
    unreadByAgent: z.boolean().default(true),
    orphan: z.boolean().default(false),
    createdAt: z.string(),
    updatedAt: z.string(),
    replies: z.array(CommentMessageSchema).default([])
});
const HumanChangeEntrySchema = z.object({
    seq: z.number().int().positive(),
    targetType: z["enum"]([
        'slide',
        'slide_block',
        'slide_order',
        'artboard_tweak',
        'html_tweak'
    ]),
    targetId: z.string(),
    field: z.string(),
    previousValue: z.unknown().optional(),
    currentValue: z.unknown().optional(),
    editedAt: z.string()
});
const DiagnosticItemSchema = z.object({
    code: z.string(),
    severity: z["enum"]([
        'error',
        'warning'
    ]),
    source: z["enum"]([
        'static',
        'browser'
    ]),
    location: z.string().optional(),
    message: z.string()
});
const ArtifactDiagnosticsSchema = z.object({
    staticIssues: z.array(DiagnosticItemSchema).default([]),
    runtimeIssues: z.array(DiagnosticItemSchema).default([]),
    browserCheckedRev: z.number().int().min(0).default(0)
});
const ThemeColorRefSchema = z.union([
    z["enum"]([
        'paper',
        'surface',
        'ink',
        'muted',
        'faint',
        'accent',
        'info'
    ]),
    z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Expected #RRGGBB or #RRGGBBAA')
]);
const SlideBlockStyleSchema = z.object({
    x: z.number().min(0).max(1280).optional(),
    y: z.number().min(0).max(720).optional(),
    w: z.union([
        z.number().min(20).max(1280),
        z.literal('fill')
    ]).optional(),
    h: z.number().min(20).max(720).optional(),
    fit: z["enum"]([
        'clip',
        'shrink'
    ]).optional(),
    size: z.number().min(8).max(400).optional(),
    weight: z.number().int().min(100).max(900).optional(),
    font: z.string().max(80).optional(),
    leading: z.number().min(0.8).max(3).optional(),
    tracking: z.number().min(-20).max(100).optional(),
    align: z["enum"]([
        'left',
        'center',
        'right',
        'justify'
    ]).optional(),
    color: ThemeColorRefSchema.optional(),
    pad: z.number().min(0).max(200).optional(),
    fill: ThemeColorRefSchema.optional(),
    opacity: z.number().min(0).max(100).optional(),
    radius: z.number().min(0).max(360).optional(),
    border: z["enum"]([
        'solid',
        'dashed',
        'dotted'
    ]).optional(),
    shadow: z.string().max(64).optional()
});
const SlideBlockSchema = z.object({
    blockId: StableIdSchema,
    type: z["enum"]([
        'title',
        'subtitle',
        'label',
        'bullets',
        'text',
        'code',
        'magic_move',
        'callout',
        'metric',
        'quote',
        'mermaid',
        'math',
        'image',
        'html_embed',
        'artifact_embed'
    ]),
    content: z.string(),
    items: z.array(z.string()).optional(),
    codeLang: z.string().optional(),
    codeHighlightLines: z.string().optional(),
    codeDiff: z.boolean().optional(),
    magicSteps: z.array(z.string()).min(2).optional(),
    embedTarget: z.object({
        kind: z.string().optional(),
        artifactId: z.string(),
        frame: z.string().optional(),
        subId: z.string().optional()
    }).optional(),
    step: z.union([
        z.number().int().min(1),
        z.literal('with')
    ]).optional(),
    steps: z.boolean().optional(),
    morphKey: z.string().optional(),
    slot: z["enum"]([
        'header',
        'main',
        'left',
        'right',
        'footer'
    ]).default('main'),
    style: SlideBlockStyleSchema.optional()
});
const SlideLayoutSchema = z["enum"]([
    'cover',
    'section',
    'statement',
    'two_column',
    'image',
    'quote',
    'fact',
    'code',
    'metrics_grid',
    'end',
    'blank'
]);
const SlideTransitionSchema = z["enum"]([
    'view',
    'fade',
    'slide-left',
    'slide-up',
    'none'
]);
const SlideSchema = z.object({
    slideId: StableIdSchema,
    sourceFile: z.string().optional(),
    layout: SlideLayoutSchema,
    title: z.string().optional(),
    groupId: z.string().optional(),
    free: z.boolean().default(false),
    hidden: z.boolean().default(false),
    zoom: z.number().min(0.3).max(1).optional(),
    transition: SlideTransitionSchema.optional(),
    notes: z.string().default(''),
    blocks: z.array(SlideBlockSchema)
});
const SlideGroupSchema = z.object({
    id: StableIdSchema,
    title: z.string()
});
const SlidesPayloadSchema = z.object({
    kind: z.literal('slides'),
    pptMaster: z.object({
        projectDir: z.string(),
        templateId: z["enum"](PPT_TEMPLATE_IDS).optional(),
        assetBase: z.string(),
        snapshot: z.string().uuid(),
        exportReady: z.boolean(),
        nativeChartsAndTables: z.boolean().default(false)
    }).optional(),
    xml: z.string().optional(),
    aspectRatio: z["enum"]([
        '16:9',
        '4:3'
    ]).default('16:9'),
    themePreset: z["enum"]([
        'paper',
        'mono'
    ]).default('paper'),
    theme: z["enum"]([
        'auto',
        'light',
        'dark'
    ]).default('auto'),
    accentColor: z.string().default('#3186ff'),
    defaultTransition: SlideTransitionSchema.default('view'),
    groups: z.array(SlideGroupSchema).default([]),
    slides: z.array(SlideSchema).default([])
});
const ArtboardVariantSchema = z.object({
    id: StableIdSchema,
    title: z.string(),
    summary: z.string().optional(),
    page: z.string().optional(),
    recommended: z.boolean().default(false),
    deviceFrame: z["enum"]([
        'desktop',
        'phone',
        'tablet',
        'component'
    ]).default('component'),
    w: z.number().int().min(120).max(2560).default(640),
    h: z.number().int().min(120).max(2560).default(400),
    x: z.number().optional(),
    y: z.number().optional(),
    html: z.string(),
    props: z.record(z.string(), z.unknown()).optional()
});
const ArtboardGroupSchema = z.object({
    id: StableIdSchema,
    title: z.string(),
    mode: z["enum"]([
        'organize',
        'choose',
        'verify'
    ]).default('choose'),
    variantIds: z.array(z.string()),
    recommendedVariantId: z.string().optional(),
    selectedVariantId: z.string().optional(),
    verdict: z["enum"]([
        'pending',
        'pass',
        'reject'
    ]).optional(),
    from: z.string().optional(),
    capturedAt: z.string().optional()
});
const ArtboardFlowEdgeSchema = z.object({
    id: StableIdSchema,
    from: z.string(),
    to: z.string(),
    label: z.string().max(32).optional()
});
const ArtboardFlowConditionSchema = z.object({
    id: StableIdSchema,
    text: z.string(),
    x: z.number().optional(),
    y: z.number().optional()
});
const InspectorTweakSchema = z.object({
    variantId: z.string(),
    selector: z.string(),
    property: z.string(),
    fromValue: z.string(),
    toValue: z.string()
});
const ArtboardPageSchema = z.object({
    id: StableIdSchema,
    name: z.string()
});
const ArtboardNoteSchema = z.object({
    id: StableIdSchema,
    kind: z["enum"]([
        'title',
        'sticky',
        'condition'
    ]).default('sticky'),
    page: z.string().optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    text: z.string(),
    description: z.string().optional(),
    color: z.string().optional(),
    beside: z.string().optional()
});
const ArtboardPayloadSchema = z.object({
    kind: z.literal('artboard'),
    prompt: z.string().default(''),
    roundStatus: z["enum"]([
        'draft',
        'submitted'
    ]).default('draft'),
    sharedTokensCss: z.string().optional(),
    activePage: z.string().optional(),
    pages: z.array(ArtboardPageSchema).optional(),
    notes: z.array(ArtboardNoteSchema).optional(),
    selectedVariantId: z.string().optional(),
    variants: z.array(ArtboardVariantSchema).min(1).max(12),
    groups: z.array(ArtboardGroupSchema).default([]),
    edges: z.array(ArtboardFlowEdgeSchema).default([]),
    conditions: z.array(ArtboardFlowConditionSchema).default([]),
    inspectorTweaks: z.array(InspectorTweakSchema).default([]),
    removedElements: z.array(z.object({
        variantId: z.string(),
        selector: z.string(),
        text: z.string().optional()
    })).default([])
});
const TweakControlDefSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('color'),
        default: z.string(),
        label: z.string().optional(),
        section: z.string().optional(),
        options: z.array(z.string()).max(32).optional()
    }),
    z.object({
        type: z.literal('range'),
        default: z.number(),
        min: z.number(),
        max: z.number(),
        step: z.number().positive().default(1),
        label: z.string().optional(),
        section: z.string().optional()
    }),
    z.object({
        type: z.literal('number'),
        default: z.number(),
        min: z.number().optional(),
        max: z.number().optional(),
        step: z.number().positive().optional(),
        label: z.string().optional(),
        section: z.string().optional()
    }),
    z.object({
        type: z.literal('boolean'),
        default: z.boolean(),
        label: z.string().optional(),
        section: z.string().optional()
    }),
    z.object({
        type: z.literal('enum'),
        default: z.string(),
        options: z.array(z.union([
            z.string(),
            z.object({
                value: z.string(),
                label: z.string()
            })
        ])).min(1).max(32),
        label: z.string().optional(),
        section: z.string().optional()
    }),
    z.object({
        type: z.literal('text'),
        default: z.string().max(512),
        label: z.string().optional(),
        section: z.string().optional()
    })
]);
const HtmlBenchPayloadSchema = z.object({
    kind: z.literal('html'),
    html: z.string(),
    controlState: z.record(z.string(), z.union([
        z.string(),
        z.number(),
        z.boolean()
    ])).default({}),
    tweakSchema: z.record(z.string(), TweakControlDefSchema).optional(),
    tweakValues: z.record(z.string(), z.union([
        z.string(),
        z.number(),
        z.boolean()
    ])).default({})
});
const DocRefSchema = z.object({
    targetKind: z.string(),
    artifactId: z.string(),
    subId: z.string().optional(),
    label: z.string().optional(),
    group: z.string().optional(),
    block: z.string().optional(),
    frame: z.string().optional(),
    to: z.string().optional(),
    shot: z.string().optional(),
    embed: z.boolean().optional()
});
const DocumentPayloadSchema = z.object({
    kind: z.literal('document'),
    markdown: z.string()
});
const VerifyClaimSchema = z.object({
    id: StableIdSchema,
    judge: z["enum"]([
        'agent',
        'human'
    ]).default('agent'),
    claim: z.string(),
    resultSummary: z.string().optional(),
    copiedScalars: z.array(z.string()).default([]),
    command: z.string().optional(),
    from: z.string().optional(),
    capturedAt: z.string().optional(),
    status: z["enum"]([
        'verified',
        'failed',
        'unverified'
    ]),
    rawOutput: z.string().optional(),
    outputSrc: z.string().optional(),
    detailXml: z.string().optional(),
    askText: z.string().optional(),
    userVerdict: z["enum"]([
        'pending',
        'pass',
        'reject',
        'waive'
    ]).default('pending'),
    humanLockedRejected: z.boolean().default(false)
});
const VerifyGapSchema = z.object({
    id: StableIdSchema,
    title: z.string(),
    why: z.string(),
    needs: z.string(),
    waived: z.boolean().default(false)
});
const VerifyPayloadSchema = z.object({
    kind: z.literal('verify'),
    xml: z.string().optional(),
    summaryXml: z.string().optional(),
    refs: z.array(DocRefSchema).optional(),
    approvedVariantHtml: z.string().optional(),
    builtUrlOrHtml: z.string().optional(),
    linkedArtifactIds: z.array(z.string()).default([]),
    claims: z.array(VerifyClaimSchema).default([]),
    gaps: z.array(VerifyGapSchema).default([]),
    overallVerdict: z["enum"]([
        'pending',
        'pass',
        'reject'
    ]).default('pending')
});
const ArtifactPayloadSchema = z.discriminatedUnion('kind', [
    SlidesPayloadSchema,
    ArtboardPayloadSchema,
    HtmlBenchPayloadSchema,
    DocumentPayloadSchema,
    VerifyPayloadSchema
]);
const ArtifactSchema = z.object({
    id: z.string(),
    sessionId: z.string(),
    title: z.string(),
    rev: z.number().int().min(1),
    lastEditedBy: z["enum"]([
        'user',
        'agent'
    ]).default('agent'),
    updatedAt: z.string(),
    humanEditSeq: z.number().int().min(0).default(0),
    agentAckedSeq: z.number().int().min(0).default(0),
    pendingHumanChanges: z.array(HumanChangeEntrySchema).default([]),
    diagnostics: ArtifactDiagnosticsSchema.default({}),
    payload: ArtifactPayloadSchema,
    comments: z.array(CommentPinSchema).default([])
});
const SlidePatchOpSchema = z.discriminatedUnion('op', [
    z.object({
        op: z.literal('replaceSlide'),
        slide: SlideSchema
    }),
    z.object({
        op: z.literal('insertSlideAfter'),
        afterSlideId: z.string().nullable(),
        slide: SlideSchema
    }),
    z.object({
        op: z.literal('deleteSlide'),
        slideId: z.string()
    }),
    z.object({
        op: z.literal('reorderSlides'),
        slideIds: z.array(z.string()).min(1)
    }),
    z.object({
        op: z.literal('patchBlock'),
        slideId: z.string(),
        blockId: z.string(),
        patch: SlideBlockSchema.partial().omit({
            blockId: true
        })
    }),
    z.object({
        op: z.literal('setTheme'),
        themePreset: z["enum"]([
            'paper',
            'mono'
        ]).optional(),
        theme: z["enum"]([
            'auto',
            'light',
            'dark'
        ]).optional(),
        accentColor: z.string().optional(),
        aspectRatio: z["enum"]([
            '16:9',
            '4:3'
        ]).optional()
    })
]);
const CommentReplyInputSchema = z.object({
    commentId: z.string(),
    reply: z.string(),
    resolve: z.boolean().default(true)
});
function mapDeckLayout(raw) {
    switch((raw ?? '').toLowerCase()){
        case 'cover':
            return 'cover';
        case 'section':
            return 'section';
        case 'statement':
            return 'statement';
        case 'two-cols':
        case 'two_column':
        case 'two-column':
            return 'two_column';
        case 'image':
            return 'image';
        case 'quote':
            return 'quote';
        case 'fact':
            return 'fact';
        case 'code':
            return 'code';
        case 'metrics_grid':
        case 'metrics-grid':
            return 'metrics_grid';
        case 'end':
            return 'end';
        default:
            return 'blank';
    }
}
function parseSlideElement(el, slideIdx, groupId, sources) {
    const slideId = el.attrs.id || `slide_${slideIdx + 1}`;
    const layout = mapDeckLayout(el.attrs.layout);
    const blocks = [];
    let notes = '';
    let blkCounter = 0;
    let currentNode;
    const nextId = (prefix)=>{
        const fallback = `${slideId}_${prefix}_${++blkCounter}`;
        const id = currentNode.attrs.id || fallback;
        blockNodes.set(id, currentNode);
        return id;
    };
    const blockNodes = new Map();
    const collectChildren = (children, slot = 'main')=>{
        for (const child of children){
            if ('string' == typeof child) continue;
            currentNode = child;
            const tag = child.tag;
            if ('notes' === tag) {
                notes = extractPlainText(child.children).trim();
                continue;
            }
            if ('kicker' === tag || 'label' === tag) {
                blocks.push({
                    blockId: nextId('lbl'),
                    type: 'label',
                    content: extractPlainText(child.children).trim(),
                    slot
                });
                continue;
            }
            if ('h1' === tag || 'h2' === tag || 'h3' === tag) {
                blocks.push({
                    blockId: nextId('ttl'),
                    type: 'h3' === tag ? 'subtitle' : 'title',
                    content: extractPlainText(child.children).trim(),
                    ...child.attrs.morph ? {
                        morphKey: child.attrs.morph
                    } : {},
                    slot
                });
                continue;
            }
            if ('subtitle' === tag) {
                blocks.push({
                    blockId: nextId('sub'),
                    type: 'subtitle',
                    content: extractPlainText(child.children).trim(),
                    slot
                });
                continue;
            }
            if ('p' === tag) {
                const iconNode = child.children.find((c)=>'string' != typeof c && 'icon' === c.tag);
                const iconName = iconNode?.attrs.name ?? '';
                const iconPrefix = iconName.includes('check') || iconName.includes('shield') ? '✓ ' : iconName.includes('alert') || iconName.includes('warn') ? '⚠ ' : iconName ? '✦ ' : '';
                const text = `${iconPrefix}${extractPlainText(child.children).trim()}`.trim();
                const refNode = child.children.find((c)=>'string' != typeof c && 'ref' === c.tag);
                const parsedRef = refNode ? parseRefAttrs(refNode) : null;
                if (text) blocks.push({
                    blockId: nextId('txt'),
                    type: 'text',
                    content: text,
                    ...'true' === child.attrs.step ? {
                        step: 1
                    } : {},
                    ...parsedRef ? {
                        embedTarget: {
                            kind: parsedRef.targetKind,
                            artifactId: parsedRef.artifactId,
                            ...parsedRef.subId ? {
                                subId: parsedRef.subId
                            } : {}
                        }
                    } : {},
                    slot
                });
                continue;
            }
            if ('ul' === tag || 'ol' === tag) {
                const items = child.children.filter((c)=>'string' != typeof c && 'li' === c.tag).map((li)=>extractPlainText(li.children).trim()).filter(Boolean);
                blocks.push({
                    blockId: nextId('bul'),
                    type: 'bullets',
                    content: items.join('\n'),
                    items,
                    ...'true' === child.attrs.steps ? {
                        steps: true
                    } : {},
                    slot
                });
                continue;
            }
            if ('big' === tag || 'fact' === tag) {
                const val = child.attrs.value ?? extractPlainText(child.children).trim();
                const label = child.attrs.unit ?? child.attrs.label ?? '';
                blocks.push({
                    blockId: nextId('met'),
                    type: 'metric',
                    content: label ? `${val}\n${label}` : val,
                    ...'big' === tag ? {
                        style: {
                            size: 56
                        }
                    } : {},
                    slot
                });
                continue;
            }
            if ('magic' === tag) {
                const steps = child.children.filter((c)=>'string' != typeof c && 'step' === c.tag).map((st)=>decodeXmlEntities(st.rawInner).replace(/^\n+|\n+$/g, ''));
                if (steps.length >= 2) blocks.push({
                    blockId: nextId('mag'),
                    type: 'magic_move',
                    content: steps[0] ?? '',
                    codeLang: child.attrs.lang ?? 'ts',
                    magicSteps: steps,
                    slot
                });
                else if (1 === steps.length) blocks.push({
                    blockId: nextId('cod'),
                    type: 'code',
                    content: steps[0] ?? '',
                    codeLang: child.attrs.lang ?? 'ts',
                    slot
                });
                continue;
            }
            if ('mermaid' === tag) {
                const content = child.children.filter((line)=>'string' == typeof line).join('').trim();
                blocks.push({
                    blockId: nextId('diagram'),
                    type: 'mermaid',
                    content,
                    slot
                });
                continue;
            }
            if ('code' === tag || 'codeblock' === tag || 'pre' === tag) {
                blocks.push({
                    blockId: nextId('cod'),
                    type: 'code',
                    content: decodeXmlEntities(child.rawInner).replace(/^\n+|\n+$/g, ''),
                    codeLang: child.attrs.lang ?? 'ts',
                    slot
                });
                continue;
            }
            if ('quote' === tag) {
                const nextSiblingCite = children.find((c)=>'string' != typeof c && 'cite' === c.tag);
                const quoteText = extractPlainText(child.children).trim();
                const citeText = nextSiblingCite ? extractPlainText(nextSiblingCite.children).trim() : '';
                blocks.push({
                    blockId: nextId('quo'),
                    type: 'quote',
                    content: citeText ? `${quoteText}\n— ${citeText}` : quoteText,
                    slot
                });
                continue;
            }
            if ('cite' !== tag) {
                if ('embed' === tag || 'ref' === tag) {
                    const ref = parseRefAttrs(child);
                    if (ref) blocks.push({
                        blockId: nextId('emb'),
                        type: 'artifact_embed',
                        content: ref.label || `${ref.targetKind}:${ref.artifactId}`,
                        embedTarget: {
                            kind: ref.targetKind,
                            artifactId: ref.artifactId,
                            ...ref.frame ? {
                                frame: ref.frame
                            } : {},
                            ...ref.subId ? {
                                subId: ref.subId
                            } : {}
                        },
                        slot
                    });
                    continue;
                }
            }
        }
    };
    const cols = el.children.filter((c)=>'string' != typeof c && 'col' === c.tag);
    if (cols.length >= 2) {
        const nonCol = el.children.filter((c)=>'string' == typeof c || 'col' !== c.tag);
        collectChildren(nonCol, 'header');
        collectChildren(cols[0].children, 'left');
        collectChildren(cols[1].children, 'right');
        for(let i = 2; i < cols.length; i++)collectChildren(cols[i].children, 'main');
    } else collectChildren(el.children, 'main');
    for (const block of blocks){
        const node = blockNodes.get(block.blockId);
        sources?.set(block.blockId, node);
        const style = {
            ...block.style
        };
        for (const [name, schema] of Object.entries(SlideBlockStyleSchema.shape)){
            const attr = node.attrs[name];
            if (void 0 === attr) continue;
            const parsed = schema.safeParse(attr);
            const typed = parsed.success ? parsed : schema.safeParse(Number(attr));
            if (typed.success) Object.assign(style, {
                [name]: typed.data
            });
        }
        if (Object.keys(style).length) block.style = style;
        const rawStep = node.attrs.step;
        if ('with' === rawStep || rawStep && /^\d+$/.test(rawStep) && Number(rawStep) >= 1) block.step = 'with' === rawStep ? rawStep : Number(rawStep);
    }
    const zoom = Number(el.attrs.zoom);
    const transition = SlideTransitionSchema.safeParse(el.attrs.transition);
    return {
        slideId,
        layout,
        ...groupId ? {
            groupId
        } : {},
        ...el.attrs.title ? {
            title: el.attrs.title
        } : {},
        free: 'true' === el.attrs.free,
        hidden: 'true' === el.attrs.hidden,
        ...zoom >= 0.3 && zoom <= 1 ? {
            zoom
        } : {},
        ...transition.success ? {
            transition: transition.data
        } : {},
        notes,
        blocks
    };
}
function parseDeckXml(xml) {
    const top = parseXmlFragment(xml);
    const deckEl = top.find((n)=>'string' != typeof n && 'deck' === n.tag);
    const rootChildren = deckEl ? deckEl.children : top;
    const themeEl = rootChildren.find((n)=>'string' != typeof n && 'theme' === n.tag);
    const themePreset = themeEl?.attrs.name === 'mono' ? 'mono' : 'paper';
    const appearance = themeEl?.attrs.appearance;
    const theme = 'dark' === appearance || 'light' === appearance ? appearance : 'auto';
    const accentColor = themeEl?.attrs.accent || '#3186ff';
    const transition = SlideTransitionSchema.safeParse(themeEl?.attrs.transition);
    const groups = [];
    const slides = [];
    for (const child of rootChildren)if ('string' != typeof child) {
        if ('slide' === child.tag) slides.push(parseSlideElement(child, slides.length));
        else if ('group' === child.tag) {
            const gid = child.attrs.id || `grp_${groups.length + 1}`;
            groups.push({
                id: gid,
                title: child.attrs.title || gid
            });
            for (const gs of child.children)if ('string' != typeof gs && 'slide' === gs.tag) slides.push(parseSlideElement(gs, slides.length, gid));
        }
    }
    return {
        title: deckEl?.attrs.title,
        aspectRatio: deckEl?.attrs.aspect === '4:3' ? '4:3' : '16:9',
        defaultTransition: transition.success ? transition.data : 'view',
        themePreset,
        theme,
        accentColor,
        groups,
        slides
    };
}
function xmlAttributes(attrs) {
    return Object.entries(attrs).map(([name, value])=>void 0 === value ? '' : ` ${name}="${escapeXmlAttr(String(value))}"`).join('');
}
function slideAttributes(slide) {
    return {
        id: slide.slideId,
        layout: 'two_column' === slide.layout ? 'two-cols' : slide.layout,
        title: slide.title,
        free: slide.free ? 'true' : void 0,
        hidden: slide.hidden ? 'true' : void 0,
        zoom: slide.zoom,
        transition: slide.transition
    };
}
function serializeSlideBlocksToXml(slide) {
    const indent = '    ';
    const lines = [];
    const emitBlock = (b, pad)=>{
        const start = lines.length;
        switch(b.type){
            case 'label':
                lines.push(`${pad}<kicker>${escapeXmlText(b.content)}</kicker>`);
                break;
            case 'title':
                lines.push(`${pad}<h1>${escapeXmlText(b.content)}</h1>`);
                break;
            case 'subtitle':
                lines.push(`${pad}<subtitle>${escapeXmlText(b.content)}</subtitle>`);
                break;
            case 'text':
                lines.push(`${pad}<p>${escapeXmlText(b.content)}</p>`);
                break;
            case 'bullets':
                {
                    const items = b.items ?? b.content.split('\n').filter(Boolean);
                    lines.push(`${pad}<ul${b.steps ? ' steps="true"' : ''}>`);
                    for (const it of items)lines.push(`${pad}  <li>${escapeXmlText(it)}</li>`);
                    lines.push(`${pad}</ul>`);
                    break;
                }
            case 'metric':
                {
                    const [val = '', ...rest] = b.content.split('\n');
                    const lbl = rest.join(' ');
                    const big = (b.style?.size ?? 0) >= 50;
                    lines.push(`${pad}<${big ? 'big' : 'fact'} value="${escapeXmlAttr(val)}" ${big ? 'unit' : 'label'}="${escapeXmlAttr(lbl)}" />`);
                    break;
                }
            case 'magic_move':
                {
                    const steps = b.magicSteps ?? [
                        b.content
                    ];
                    lines.push(`${pad}<magic lang="${escapeXmlAttr(b.codeLang ?? 'ts')}">`);
                    for (const st of steps)lines.push(`${pad}  <step><![CDATA[${st}]]></step>`);
                    lines.push(`${pad}</magic>`);
                    break;
                }
            case 'mermaid':
                lines.push(`${pad}<mermaid>${escapeXmlText(b.content)}</mermaid>`);
                break;
            case 'code':
                lines.push(`${pad}<codeblock lang="${escapeXmlAttr(b.codeLang ?? 'ts')}"><![CDATA[${b.content}]]></codeblock>`);
                break;
            case 'quote':
                {
                    const parts = b.content.split(/\n—\s*/);
                    lines.push(`${pad}<quote>${escapeXmlText(parts[0] ?? b.content)}</quote>`);
                    if (parts[1]) lines.push(`${pad}<cite>${escapeXmlText(parts[1])}</cite>`);
                    break;
                }
            case 'artifact_embed':
                if (b.embedTarget) {
                    const kind = b.embedTarget.kind || 'document';
                    const frameAttr = b.embedTarget.frame ? ` frame="${escapeXmlAttr(b.embedTarget.frame)}"` : '';
                    lines.push(`${pad}<embed ${kind}="${escapeXmlAttr(b.embedTarget.artifactId)}"${frameAttr} />`);
                }
                break;
            default:
                if (b.content) lines.push(`${pad}<p>${escapeXmlText(b.content)}</p>`);
                break;
        }
        if (lines[start]) {
            const { size, ...style } = b.style ?? {};
            const attributes = {
                id: b.blockId,
                step: b.step,
                morph: b.morphKey,
                ...style,
                ...'metric' === b.type && 56 === size ? {} : {
                    size
                }
            };
            lines[start] = lines[start].replace(/^(\s*<[\w-]+)/, (tag)=>tag + xmlAttributes(attributes));
        }
    };
    const positioned = (b)=>slide.free && b.style?.x !== void 0;
    if ('two_column' === slide.layout) {
        const headers = slide.blocks.filter((b)=>'header' === b.slot || positioned(b));
        const lefts = slide.blocks.filter((b)=>!positioned(b) && ('left' === b.slot || 'main' === b.slot));
        const rights = slide.blocks.filter((b)=>!positioned(b) && 'right' === b.slot);
        for (const b of headers)emitBlock(b, indent);
        lines.push(`${indent}<col>`);
        for (const b of lefts)emitBlock(b, `${indent}  `);
        lines.push(`${indent}</col>`);
        lines.push(`${indent}<col>`);
        for (const b of rights)emitBlock(b, `${indent}  `);
        lines.push(`${indent}</col>`);
    } else for (const b of slide.blocks)emitBlock(b, indent);
    if (slide.notes) lines.push(`${indent}<notes>${escapeXmlText(slide.notes)}</notes>`);
    return `  <slide${xmlAttributes(slideAttributes(slide))}>\n${lines.join('\n')}\n  </slide>`;
}
function patchDeckSlideXml(xml, before, after) {
    const isNode = (node)=>'string' != typeof node;
    const top = parseXmlFragment(xml).filter(isNode);
    const nodes = (top.find((node)=>'deck' === node.tag)?.children ?? top).filter(isNode);
    const slides = nodes.flatMap((node)=>'group' === node.tag ? node.children.filter(isNode) : [
            node
        ]).filter((node)=>'slide' === node.tag);
    const index = slides.findIndex((node, i)=>(node.attrs.id || `slide_${i + 1}`) === before.slideId);
    const node = slides[index];
    if (!node) return xml;
    const sources = new Map();
    parseSlideElement(node, index, before.groupId, sources);
    const close = node.rawOuter.match(/<\/slide\s*>$/i)?.[0];
    if (!close) return xml;
    const open = node.rawOuter.slice(0, node.rawOuter.length - node.rawInner.length - close.length);
    const replaceAttrs = (tag, current, updates)=>{
        const attrs = {
            ...current,
            ...updates
        };
        return `<${tag}${xmlAttributes(attrs)}>`;
    };
    const edits = [];
    const append = [];
    const replace = (child, content)=>{
        edits.push({
            offset: child.offset - node.offset - open.length,
            length: child.rawOuter.length,
            content
        });
    };
    if (before.notes !== after.notes) {
        const notes = node.children.filter(isNode).find((child)=>'notes' === child.tag);
        const content = after.notes ? `<notes>${escapeXmlText(after.notes)}</notes>` : '';
        if (notes) replace(notes, content);
        else if (content) append.push(content);
    }
    const oldBlocks = new Map(before.blocks.map((block)=>[
            block.blockId,
            block
        ]));
    for (const block of after.blocks){
        const previous = oldBlocks.get(block.blockId);
        if (previous === block || previous && JSON.stringify(previous) === JSON.stringify(block)) continue;
        const source = sources.get(block.blockId);
        if (source || !previous) if (source && previous) {
            const changedText = previous.content !== block.content || JSON.stringify(previous.items) !== JSON.stringify(block.items);
            let innerText = source.rawInner;
            const attrs = {
                ...block.style,
                id: block.blockId
            };
            if (changedText && 'metric' === block.type) {
                const [value = '', ...label] = block.content.split('\n');
                Object.assign(attrs, {
                    value,
                    ['big' === source.tag ? 'unit' : 'label']: label.join(' ')
                });
            } else if (changedText && 'bullets' === block.type) innerText = (block.items ?? []).map((item)=>`<li>${escapeXmlText(item)}</li>`).join('');
            else if (changedText) innerText = escapeXmlText(block.content);
            replace(source, replaceAttrs(source.tag, source.attrs, attrs) + innerText + `</${source.tag}>`);
        } else {
            const snippet = serializeSlideBlocksToXml({
                ...after,
                layout: 'blank',
                notes: '',
                blocks: [
                    block
                ]
            });
            append.push(snippet.slice(snippet.indexOf('>') + 1, snippet.lastIndexOf('</slide>')).trim());
        }
    }
    let inner = node.rawInner;
    for (const edit of edits.sort((a, b)=>b.offset - a.offset))inner = inner.slice(0, edit.offset) + edit.content + inner.slice(edit.offset + edit.length);
    if (append.length) inner = inner.trimEnd() + `\n    ${append.join('\n    ')}\n  `;
    const beforeAttrs = slideAttributes(before);
    const afterAttrs = slideAttributes(after);
    const updated = Object.fromEntries(Object.entries(afterAttrs).filter(([key, value])=>beforeAttrs[key] !== value));
    const opening = Object.keys(updated).length ? replaceAttrs('slide', node.attrs, updated) : open;
    return xml.slice(0, node.offset) + opening + inner + close + xml.slice(node.offset + node.rawOuter.length);
}
function serializeSlidesToXml(payload, title) {
    const lines = [
        `<deck title="${escapeXmlAttr(title || 'Slides')}" lang="zh"${'4:3' === payload.aspectRatio ? ' aspect="4:3"' : ''}>`,
        `  <theme name="${payload.themePreset}" appearance="${payload.theme}" accent="${escapeXmlAttr(payload.accentColor)}" transition="${payload.defaultTransition}" />`
    ];
    const groupMap = new Map(payload.groups.map((g)=>[
            g.id,
            g
        ]));
    const emittedGroups = new Set();
    for (const slide of payload.slides)if (slide.groupId && groupMap.has(slide.groupId)) {
        if (emittedGroups.has(slide.groupId)) continue;
        emittedGroups.add(slide.groupId);
        const grp = groupMap.get(slide.groupId);
        lines.push(`  <group id="${escapeXmlAttr(grp.id)}" title="${escapeXmlAttr(grp.title)}">`);
        for (const gs of payload.slides.filter((s)=>s.groupId === grp.id))lines.push(serializeSlideBlocksToXml(gs));
        lines.push("  </group>");
    } else lines.push(serializeSlideBlocksToXml(slide));
    lines.push('</deck>');
    return lines.join('\n');
}
const MAX_MARKDOWN_BYTES = 8388608;
function extractMarkdownTitle(markdown) {
    const match = markdown.match(/^\s*#\s+(.+?)\s*#*\s*$/m);
    return match?.[1]?.trim() || void 0;
}
async function readMarkdownSource(filename, workspaceDir, artifactsDir) {
    const source = node_path.resolve(workspaceDir, filename);
    const roots = [
        workspaceDir,
        artifactsDir
    ].filter((dir)=>{
        const relative = node_path.relative(dir, source);
        return relative && '..' !== relative && !relative.startsWith(`..${node_path.sep}`) && !node_path.isAbsolute(relative);
    });
    if (!roots.length || '.md' !== node_path.extname(source).toLowerCase()) throw new Error('sourceFile must be a .md file inside the current workspace or its Craft artifact directory.');
    const resolved = await promises.realpath(source);
    const realRoots = await Promise.all(roots.map((dir)=>promises.realpath(dir)));
    if (!realRoots.some((dir)=>{
        const relative = node_path.relative(dir, resolved);
        return relative && '..' !== relative && !relative.startsWith(`..${node_path.sep}`) && !node_path.isAbsolute(relative);
    })) throw new Error('sourceFile resolves outside the current workspace and its Craft artifact directory.');
    const stat = await promises.stat(resolved);
    if (!stat.isFile() || stat.size > MAX_MARKDOWN_BYTES) throw new Error('sourceFile must be a regular Markdown file of at most 8 MiB.');
    return promises.readFile(resolved, 'utf8');
}
const TweakManifestSchema = z.object({
    version: z.literal(1).default(1),
    controls: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/), TweakControlDefSchema)
});
const TWEAK_SCRIPT_REGEX = /<script\b[^>]*\bdata-(?:craft|ryugi)-tweaks\b[^>]*>([\s\S]*?)<\/script>/i;
function parseTweaksFromHtml(html) {
    const match = TWEAK_SCRIPT_REGEX.exec(html);
    if (!match) return {
        controls: {},
        errors: []
    };
    let rawJson;
    try {
        rawJson = JSON.parse(match[1].trim());
    } catch (err) {
        return {
            controls: {},
            errors: [
                `Invalid JSON in data-craft-tweaks: ${err instanceof Error ? err.message : String(err)}`
            ]
        };
    }
    const parsed = TweakManifestSchema.safeParse(rawJson);
    if (!parsed.success) return {
        controls: {},
        errors: parsed.error.issues.map((i)=>`${i.path.join('.')}: ${i.message}`)
    };
    const keys = Object.keys(parsed.data.controls);
    if (keys.length > 32) return {
        controls: {},
        errors: [
            `Too many tweak controls (${keys.length} > max 32)`
        ]
    };
    return {
        controls: parsed.data.controls,
        errors: []
    };
}
function resolveTweakValues(schema, existing) {
    if (!schema) return existing ? {
        ...existing
    } : {};
    const result = {};
    for (const [key, def] of Object.entries(schema)){
        const candidate = existing?.[key];
        result[key] = isTweakValueValid(def, candidate) ? candidate : def.default;
    }
    return result;
}
function isTweakValueValid(def, val) {
    switch(def.type){
        case 'color':
            return 'string' == typeof val && /^#[0-9a-fA-F]{6}$/.test(val);
        case 'range':
            return 'number' == typeof val && Number.isFinite(val) && val >= def.min && val <= def.max;
        case 'number':
            return 'number' == typeof val && Number.isFinite(val) && (void 0 === def.min || val >= def.min) && (void 0 === def.max || val <= def.max);
        case 'boolean':
            return 'boolean' == typeof val;
        case 'enum':
            return 'string' == typeof val && def.options.some((opt)=>'string' == typeof opt ? opt === val : opt.value === val);
        case 'text':
            return 'string' == typeof val && val.length <= 512;
    }
}
function parseVerifyXml(xml, readEvidence) {
    const top = parseXmlFragment(xml);
    const root = top.find((n)=>'string' != typeof n && 'verify' === n.tag);
    const children = root ? root.children : top;
    const summaryParts = [];
    const refs = [];
    const linkedArtifactIds = new Set();
    const claims = [];
    const gaps = [];
    for (const node of children)if ('string' != typeof node) {
        if ('p' === node.tag) {
            summaryParts.push(node.rawOuter);
            continue;
        }
        if ('ref' === node.tag) {
            const ref = parseRefAttrs(node);
            if (ref) {
                refs.push(ref);
                linkedArtifactIds.add(ref.artifactId);
            }
            continue;
        }
        if ('claim' === node.tag) {
            const id = node.attrs.id || `claim_${claims.length + 1}`;
            const judge = 'human' === node.attrs.judge ? 'human' : 'agent';
            const titleEl = node.children.find((c)=>'string' != typeof c && 'title' === c.tag);
            const resultEl = node.children.find((c)=>'string' != typeof c && 'result' === c.tag);
            const outputEl = node.children.find((c)=>'string' != typeof c && 'output' === c.tag);
            const askEl = node.children.find((c)=>'string' != typeof c && 'ask' === c.tag);
            const detailParts = node.children.filter((c)=>'string' != typeof c && ('p' === c.tag || 'table' === c.tag)).map((c)=>c.rawOuter);
            for (const pNode of node.children)if ('string' != typeof pNode) {
                for (const sub of pNode.children)if ('string' != typeof sub && 'ref' === sub.tag) {
                    const parsedRef = parseRefAttrs(sub);
                    if (parsedRef) {
                        refs.push(parsedRef);
                        linkedArtifactIds.add(parsedRef.artifactId);
                    }
                }
            }
            const outputSrc = outputEl?.attrs.src;
            const inlineOutput = outputEl ? extractPlainText(outputEl.children).trim() : '';
            const rawOutput = (outputSrc ? readEvidence?.(outputSrc) : void 0) ?? (inlineOutput || void 0);
            const resultText = resultEl ? extractPlainText(resultEl.children).trim() : void 0;
            const copiedScalars = resultText ? [
                resultText
            ] : [];
            claims.push({
                id,
                judge,
                claim: titleEl ? extractPlainText(titleEl.children).trim() : id,
                ...resultText ? {
                    resultSummary: resultText
                } : {},
                copiedScalars,
                ...node.attrs.from ? {
                    from: node.attrs.from
                } : {},
                ...node.attrs.capturedAt ? {
                    capturedAt: node.attrs.capturedAt
                } : {},
                status: 'human' === judge ? 'unverified' : rawOutput ? 'verified' : 'unverified',
                ...rawOutput ? {
                    rawOutput
                } : {},
                ...outputSrc ? {
                    outputSrc
                } : {},
                ...detailParts.length > 0 ? {
                    detailXml: detailParts.join('\n')
                } : {},
                ...askEl ? {
                    askText: extractPlainText(askEl.children).trim()
                } : {},
                userVerdict: 'pending',
                humanLockedRejected: false
            });
            continue;
        }
        if ('gap' === node.tag) {
            const id = node.attrs.id || `gap_${gaps.length + 1}`;
            const titleEl = node.children.find((c)=>'string' != typeof c && 'title' === c.tag);
            const whyEl = node.children.find((c)=>'string' != typeof c && 'why' === c.tag);
            const needsEl = node.children.find((c)=>'string' != typeof c && 'needs' === c.tag);
            gaps.push({
                id,
                title: titleEl ? extractPlainText(titleEl.children).trim() : id,
                why: whyEl ? extractPlainText(whyEl.children).trim() : '',
                needs: needsEl ? extractPlainText(needsEl.children).trim() : '',
                waived: false
            });
        }
    }
    return {
        title: root?.attrs.title,
        ...summaryParts.length > 0 ? {
            summaryXml: summaryParts.join('\n')
        } : {},
        linkedArtifactIds: [
            ...linkedArtifactIds
        ],
        refs,
        claims,
        gaps
    };
}
function serializeVerifyToXml(payload, title) {
    const lines = [
        `<verify title="${escapeXmlAttr(title || 'Verify Report')}">`
    ];
    if (payload.summaryXml) lines.push(`  ${payload.summaryXml}`);
    for (const c of payload.claims){
        const attrs = [
            `id="${escapeXmlAttr(c.id)}"`,
            `judge="${c.judge}"`,
            ...c.from ? [
                `from="${escapeXmlAttr(c.from)}"`
            ] : [],
            ...c.capturedAt ? [
                `capturedAt="${escapeXmlAttr(c.capturedAt)}"`
            ] : []
        ].join(' ');
        lines.push(`  <claim ${attrs}>`);
        lines.push(`    <title>${escapeXmlText(c.claim)}</title>`);
        if (c.resultSummary) lines.push(`    <result><code>${escapeXmlText(c.resultSummary)}</code></result>`);
        if (c.detailXml) lines.push(`    ${c.detailXml}`);
        if (c.askText) lines.push(`    <ask>${escapeXmlText(c.askText)}</ask>`);
        if (c.outputSrc || c.rawOutput) {
            const src = c.outputSrc ?? `evidence/${c.id}.txt`;
            lines.push(`    <output src="${escapeXmlAttr(src)}" />`);
        }
        lines.push('  </claim>');
    }
    for (const g of payload.gaps){
        lines.push(`  <gap id="${escapeXmlAttr(g.id)}">`);
        lines.push(`    <title>${escapeXmlText(g.title)}</title>`);
        lines.push(`    <why>${escapeXmlText(g.why)}</why>`);
        lines.push(`    <needs>${escapeXmlText(g.needs)}</needs>`);
        lines.push('  </gap>');
    }
    for (const r of payload.refs ?? []){
        const gAttr = r.group ? ` group="${escapeXmlAttr(r.group)}"` : '';
        lines.push(`  <ref ${r.targetKind}="${escapeXmlAttr(r.artifactId)}"${gAttr} />`);
    }
    lines.push('</verify>');
    return lines.join('\n');
}
const NativeMessageSchema = z.object({
    id: z.string(),
    author: z["enum"]([
        'human',
        'agent'
    ]),
    text: z.string(),
    at: z.string(),
    deleted: z.boolean().optional()
}).passthrough();
const NativeThreadSchema = z.object({
    id: z.string(),
    anchor: z.record(z.string(), z.unknown()),
    status: z["enum"]([
        'open',
        'resolved'
    ]),
    statusAt: z.string().optional(),
    statusBy: z["enum"]([
        'human',
        'agent'
    ]).optional(),
    messages: z.array(NativeMessageSchema)
}).passthrough();
function readAnchor(kind, anchor, saved) {
    let candidate;
    if ('slides' === kind) candidate = {
        ...saved?.anchor,
        kind: 'slide_block',
        slideId: anchor.slide
    };
    else if ('page' === anchor.kind) candidate = {
        kind: 'html_page',
        route: anchor.route,
        viewport: anchor.viewport
    };
    else if ('element' === anchor.kind) candidate = {
        xRatio: 0.5,
        yRatio: 0.5,
        ...saved?.anchor,
        kind: 'element',
        variantId: 'html-bench',
        selector: anchor.selector,
        quote: 'string' == typeof anchor.text ? anchor.text.slice(0, 240) : void 0,
        html: {
            route: anchor.route,
            viewport: anchor.viewport,
            rect: anchor.rect,
            tag: anchor.tag
        }
    };
    const result = CommentAnchorSchema.safeParse(candidate);
    return result.success ? result.data : void 0;
}
function writeAnchor(kind, anchor, prior) {
    if ('slides' === kind && 'slide_block' === anchor.kind) return {
        ...prior,
        slide: anchor.slideId
    };
    if ('html' === kind && 'html_page' === anchor.kind) return {
        ...prior,
        kind: 'page',
        route: anchor.route,
        viewport: anchor.viewport
    };
    if ('html' === kind && 'element' === anchor.kind && anchor.html) return {
        ...prior,
        ...anchor.html,
        kind: 'element',
        selector: anchor.selector,
        text: 'string' == typeof prior?.text && prior.text.slice(0, 240) === anchor.quote ? prior.text : anchor.quote
    };
}
function nativeThreads(raw) {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : Array.isArray(parsed?.threads) ? parsed.threads : [];
}
function readArtifactComments(kind, raw, state) {
    return nativeThreads(raw).flatMap((thread)=>{
        if (!thread || 'object' != typeof thread) return [];
        if (!('messages' in thread)) return [
            thread
        ];
        const parsed = NativeThreadSchema.safeParse(thread);
        if (!parsed.success) return [];
        const { id, anchor, status, statusAt, messages } = parsed.data;
        const [first, ...replies] = messages.filter((message)=>!message.deleted);
        if (!first) return [];
        const last = replies.at(-1) ?? first;
        const waitingOn = 'human' === last.author ? 'agent' : 'human';
        const saved = state && Object.hasOwn(state, id) ? state[id] : void 0;
        const decoded = readAnchor(kind, anchor, saved);
        if (!decoded) return [];
        return [
            {
                id,
                author: 'human' === first.author ? 'user' : 'agent',
                anchor: decoded,
                body: first.text,
                status,
                waitingOn: saved?.waitingOn ?? waitingOn,
                unreadByAgent: saved?.unreadByAgent ?? ('agent' === waitingOn && 'open' === status),
                orphan: saved?.orphan ?? false,
                createdAt: first.at,
                updatedAt: statusAt && statusAt > last.at ? statusAt : last.at,
                replies: replies.map(({ id, author, text, at })=>({
                        id,
                        author: 'human' === author ? 'user' : 'agent',
                        body: text,
                        createdAt: at
                    }))
            }
        ];
    });
}
function writeArtifactComments(kind, pins, previous, deletedCommentId) {
    const byId = new Map(pins.map((pin)=>[
            pin.id,
            pin
        ]));
    const state = Object.create(null);
    const comments = [];
    const writeThread = (pin, prior)=>{
        const anchor = writeAnchor(kind, pin.anchor, prior?.anchor);
        if (!anchor) return void comments.push(pin);
        state[pin.id] = {
            waitingOn: pin.waitingOn,
            unreadByAgent: pin.unreadByAgent,
            orphan: pin.orphan,
            anchor: 'slide_block' === pin.anchor.kind || 'element' === pin.anchor.kind ? pin.anchor : void 0
        };
        const first = prior?.messages.find((message)=>!message.deleted);
        const messages = [
            {
                id: first?.id ?? 'm_' + pin.id,
                author: pin.author,
                body: pin.body,
                createdAt: pin.createdAt
            },
            ...pin.replies
        ];
        const byMessage = new Map(messages.map((message)=>[
                message.id,
                message
            ]));
        const encode = (message, previous)=>({
                ...previous,
                id: message.id,
                author: 'user' === message.author ? 'human' : 'agent',
                text: message.body,
                at: message.createdAt,
                ...previous?.name ? {} : {
                    name: 'user' === message.author ? '你' : 'Agent'
                }
            });
        const merged = prior?.messages.map((message)=>{
            const next = byMessage.get(message.id);
            if (!next) return message;
            byMessage.delete(message.id);
            return encode(next, message);
        }) ?? [];
        const statusChanged = prior?.status !== pin.status;
        comments.push({
            ...prior,
            id: pin.id,
            anchor,
            status: pin.status,
            statusAt: statusChanged ? pin.updatedAt : prior?.statusAt ?? pin.updatedAt,
            statusBy: statusChanged ? messages.at(-1)?.author === 'user' ? 'human' : 'agent' : prior?.statusBy,
            messages: [
                ...merged,
                ...[
                    ...byMessage.values()
                ].map((message)=>encode(message))
            ]
        });
    };
    for (const raw of nativeThreads(previous)){
        if (void 0 !== deletedCommentId && raw && 'object' == typeof raw && 'id' in raw && raw.id === deletedCommentId) continue;
        const parsed = NativeThreadSchema.safeParse(raw);
        if (!parsed.success) {
            if (raw && 'object' == typeof raw && 'messages' in raw) comments.push(raw);
            continue;
        }
        const pin = byId.get(parsed.data.id);
        if (pin) {
            byId.delete(pin.id);
            writeThread(pin, parsed.data);
        } else comments.push(raw);
    }
    for (const pin of byId.values())writeThread(pin);
    return {
        comments,
        state
    };
}
const ARTIFACT_KINDS = [
    'document',
    'html',
    'slides',
    'artboard',
    'verify'
];
const NATIVE_FILES = {
    document: 'document.md',
    slides: 'deck.xml',
    html: 'index.html'
};
function isNativeKind(kind) {
    return Object.hasOwn(NATIVE_FILES, kind);
}
function assertSafeSegment(id, label = 'id') {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(id)) throw new Error(`Invalid ${label} "${id}"`);
    return id;
}
function artifactDirPath(rootDir, kind, artifactId) {
    assertSafeSegment(artifactId, 'artifactId');
    return node_path.join(rootDir, kind, artifactId);
}
async function writeFileAtomic(targetPath, content) {
    await promises.mkdir(node_path.dirname(targetPath), {
        recursive: true
    });
    const tmp = `${targetPath}.tmp.${process.pid}.${randomUUID().slice(0, 8)}`;
    await promises.writeFile(tmp, content, 'utf8');
    await promises.rename(tmp, targetPath);
}
async function pruneStaleFiles(dir, keepNames, ext) {
    let entries;
    try {
        entries = await promises.readdir(dir, {
            withFileTypes: true
        });
    } catch (err) {
        if (err?.code === 'ENOENT') return;
        throw err;
    }
    for (const entry of entries)if (entry.isFile() && entry.name.endsWith(ext) && !keepNames.has(entry.name)) await promises.rm(node_path.join(dir, entry.name), {
        force: true
    });
}
function parseCommentsRaw(raw) {
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.threads)) return parsed.threads;
    return [];
}
function assembleArtifact(meta, comments, payload) {
    return ArtifactSchema.parse({
        id: meta.id,
        sessionId: meta.sessionId,
        title: meta.title,
        rev: meta.rev,
        updatedAt: meta.updatedAt,
        lastEditedBy: meta.lastEditedBy,
        humanEditSeq: meta.humanEditSeq,
        agentAckedSeq: meta.agentAckedSeq,
        pendingHumanChanges: meta.pendingHumanChanges,
        diagnostics: meta.diagnostics,
        comments,
        payload
    });
}
function resolveRelativeUnder(baseDir, rel) {
    const normalized = node_path.normalize(rel).replace(/^[/\\]+/, '');
    const resolved = node_path.resolve(baseDir, normalized);
    if (!resolved.startsWith(node_path.resolve(baseDir) + node_path.sep)) return;
    return resolved;
}
function readPayloadFromFiles(dir, meta, readText) {
    const pm = meta.payloadMeta ?? {};
    const requireText = (filePath)=>{
        const val = readText(filePath);
        if (void 0 === val) throw new Error(`Missing artifact file: ${filePath}`);
        return val;
    };
    switch(meta.kind){
        case 'document':
            {
                const markdown = requireText(node_path.join(dir, 'document.md'));
                return {
                    kind: 'document',
                    markdown
                };
            }
        case 'html':
            {
                const html = requireText(node_path.join(dir, 'index.html'));
                const { controls } = parseTweaksFromHtml(html);
                const previous = pm;
                const tweakSchema = Object.keys(controls).length ? controls : previous.tweakSchema;
                return {
                    kind: 'html',
                    ...pm,
                    html,
                    tweakSchema,
                    tweakValues: resolveTweakValues(tweakSchema, previous.tweakValues)
                };
            }
        case 'slides':
            {
                if (void 0 !== pm.pptMaster) return {
                    kind: 'slides',
                    pptMaster: pm.pptMaster,
                    slides: pm.slidesSnapshot,
                    aspectRatio: pm.aspectRatio
                };
                const xmlRaw = readText(node_path.join(dir, 'deck.xml'));
                if (void 0 !== xmlRaw) {
                    const parsed = parseDeckXml(xmlRaw);
                    const matchesSnapshot = void 0 === pm.deckDigest || pm.deckDigest === createHash('sha256').update(xmlRaw).digest('hex');
                    const slides = matchesSnapshot && Array.isArray(pm.slidesSnapshot) ? pm.slidesSnapshot : parsed.slides;
                    return {
                        kind: 'slides',
                        xml: xmlRaw,
                        aspectRatio: (matchesSnapshot ? pm.aspectRatio : void 0) ?? parsed.aspectRatio,
                        themePreset: parsed.themePreset,
                        theme: parsed.theme,
                        accentColor: parsed.accentColor,
                        defaultTransition: (matchesSnapshot ? pm.defaultTransition : void 0) ?? parsed.defaultTransition,
                        groups: parsed.groups,
                        slides
                    };
                }
                const deck = JSON.parse(requireText(node_path.join(dir, 'deck.json')));
                return {
                    kind: 'slides',
                    ...deck
                };
            }
        case 'artboard':
            {
                const canvas = JSON.parse(requireText(node_path.join(dir, 'canvas.json')));
                const tokensCss = readText(node_path.join(dir, 'pages', 'tokens.css'));
                const variants = (canvas.variants ?? []).map((v)=>{
                    const vid = assertSafeSegment(String(v.id ?? ''), 'variantId');
                    const html = requireText(node_path.join(dir, 'variants', `${vid}.html`));
                    return {
                        ...v,
                        html
                    };
                });
                return {
                    ...canvas,
                    kind: 'artboard',
                    ...void 0 !== tokensCss && !canvas.sharedTokensCss ? {
                        sharedTokensCss: tokensCss
                    } : {},
                    variants
                };
            }
        case 'verify':
            {
                const xmlRaw = readText(node_path.join(dir, 'verify.xml'));
                if (void 0 !== xmlRaw) {
                    const parsed = parseVerifyXml(xmlRaw, (rel)=>{
                        const target = resolveRelativeUnder(dir, rel);
                        return target ? readText(target) : void 0;
                    });
                    const claimOverrides = new Map((pm.claimMeta ?? []).map((c)=>[
                            c.id,
                            c
                        ]));
                    const claims = parsed.claims.map((c)=>{
                        const ov = claimOverrides.get(c.id);
                        return ov ? {
                            ...c,
                            ...ov
                        } : c;
                    });
                    return {
                        kind: 'verify',
                        xml: xmlRaw,
                        summaryXml: parsed.summaryXml,
                        refs: parsed.refs,
                        linkedArtifactIds: pm.linkedArtifactIds ?? parsed.linkedArtifactIds,
                        approvedVariantHtml: pm.approvedVariantHtml,
                        builtUrlOrHtml: pm.builtUrlOrHtml,
                        claims,
                        gaps: pm.gaps ?? parsed.gaps,
                        overallVerdict: pm.overallVerdict ?? 'pending'
                    };
                }
                const verify = JSON.parse(requireText(node_path.join(dir, 'verify.json')));
                return {
                    kind: 'verify',
                    ...verify
                };
            }
    }
}
function readOptionalSync(filePath) {
    try {
        return node_fs.readFileSync(filePath, 'utf8');
    } catch (err) {
        if (err?.code === 'ENOENT') return;
        throw err;
    }
}
function nativeArtifactMeta(kind, artifactId, raw, updatedAt) {
    const title = 'document' === kind ? extractMarkdownTitle(raw) : 'slides' === kind ? parseDeckXml(raw).title : 'html' === kind ? raw.match(/<title\b[^>]*>([^<]*)<\/title\s*>/i)?.[1]?.trim() : JSON.parse(raw).appState?.name;
    return {
        version: 1,
        id: artifactId,
        sessionId: 'standalone',
        title: 'string' == typeof title && title.trim() ? title.trim() : artifactId,
        kind,
        rev: 1,
        updatedAt,
        lastEditedBy: 'user',
        humanEditSeq: 0,
        agentAckedSeq: 0,
        pendingHumanChanges: [],
        diagnostics: {
            staticIssues: [],
            runtimeIssues: [],
            browserCheckedRev: 0
        }
    };
}
function readStoredComments(meta, raw) {
    if ('document' === meta.kind) return [];
    return 'html' === meta.kind || 'slides' === meta.kind ? readArtifactComments(meta.kind, raw, meta.commentState) : parseCommentsRaw(raw);
}
function readArtifactSync(rootDir, artifactId) {
    assertSafeSegment(artifactId, 'artifactId');
    for (const kind of ARTIFACT_KINDS){
        const dir = artifactDirPath(rootDir, kind, artifactId);
        const metaRaw = readOptionalSync(node_path.join(dir, 'meta.json'));
        try {
            let meta;
            if (void 0 !== metaRaw) meta = JSON.parse(metaRaw);
            else {
                if (!isNativeKind(kind)) continue;
                const file = node_path.join(dir, NATIVE_FILES[kind]);
                const raw = readOptionalSync(file);
                if (void 0 === raw) continue;
                meta = nativeArtifactMeta(kind, artifactId, raw, node_fs.statSync(file).mtime.toISOString());
            }
            const comments = readStoredComments(meta, readOptionalSync(node_path.join(dir, 'comments.json')));
            const payload = readPayloadFromFiles(dir, meta, readOptionalSync);
            return assembleArtifact(meta, comments, payload);
        } catch  {
            break;
        }
    }
}
async function readArtifactAsync(rootDir, artifactId) {
    assertSafeSegment(artifactId, 'artifactId');
    for (const kind of ARTIFACT_KINDS){
        const dir = artifactDirPath(rootDir, kind, artifactId);
        const metaPath = node_path.join(dir, 'meta.json');
        let metaRaw;
        try {
            metaRaw = await promises.readFile(metaPath, 'utf8');
        } catch (err) {
            if (err?.code !== 'ENOENT') throw err;
            if (!isNativeKind(kind)) continue;
        }
        const fileMap = new Map();
        const loadOpt = async (p)=>{
            try {
                fileMap.set(p, await promises.readFile(p, 'utf8'));
            } catch (err) {
                if (err?.code !== 'ENOENT') throw err;
            }
        };
        let meta;
        if (void 0 !== metaRaw) meta = JSON.parse(metaRaw);
        else {
            if (!isNativeKind(kind)) continue;
            const file = node_path.join(dir, NATIVE_FILES[kind]);
            await loadOpt(file);
            const raw = fileMap.get(file);
            if (void 0 === raw) continue;
            meta = nativeArtifactMeta(kind, artifactId, raw, (await promises.stat(file)).mtime.toISOString());
        }
        await loadOpt(node_path.join(dir, 'comments.json'));
        if ('document' === meta.kind || 'html' === meta.kind || 'slides' === meta.kind) {
            if (void 0 !== metaRaw) await loadOpt(node_path.join(dir, NATIVE_FILES[meta.kind]));
            if ('slides' === meta.kind && !fileMap.has(node_path.join(dir, 'deck.xml'))) await loadOpt(node_path.join(dir, 'deck.json'));
        } else if ('verify' === meta.kind) {
            await loadOpt(node_path.join(dir, 'verify.xml'));
            await loadOpt(node_path.join(dir, 'verify.json'));
            const evDir = node_path.join(dir, 'evidence');
            try {
                const evFiles = await promises.readdir(evDir, {
                    withFileTypes: true
                });
                await Promise.all(evFiles.filter((f)=>f.isFile()).map((f)=>loadOpt(node_path.join(evDir, f.name))));
            } catch (err) {
                if (err?.code !== 'ENOENT') throw err;
            }
        } else if ('artboard' === meta.kind) {
            await loadOpt(node_path.join(dir, 'canvas.json'));
            await loadOpt(node_path.join(dir, 'pages', 'tokens.css'));
            const canvasRaw = fileMap.get(node_path.join(dir, 'canvas.json'));
            if (canvasRaw) {
                const cv = JSON.parse(canvasRaw);
                await Promise.all((cv.variants ?? []).map((v)=>loadOpt(node_path.join(dir, 'variants', `${assertSafeSegment(v.id, 'variantId')}.html`))));
            }
        }
        const comments = readStoredComments(meta, fileMap.get(node_path.join(dir, 'comments.json')));
        const payload = readPayloadFromFiles(dir, meta, (p)=>fileMap.get(p));
        return assembleArtifact(meta, comments, payload);
    }
}
async function listArtifactsOnDisk(rootDir, sessionId) {
    const items = [];
    for (const kind of ARTIFACT_KINDS){
        const kindDir = node_path.join(rootDir, kind);
        let entries;
        try {
            entries = await promises.readdir(kindDir, {
                withFileTypes: true
            });
        } catch (err) {
            if (err?.code === 'ENOENT') continue;
            throw err;
        }
        for (const entry of entries)if (entry.isDirectory()) try {
            const art = await readArtifactAsync(rootDir, entry.name);
            if (art && (!sessionId || art.sessionId === sessionId)) items.push(art);
        } catch  {}
    }
    items.sort((a, b)=>b.updatedAt.localeCompare(a.updatedAt));
    return items;
}
async function writeArtifactSplitAtomic(rootDir, artifact, deletedCommentId) {
    const normalized = ArtifactSchema.parse(artifact);
    const dir = artifactDirPath(rootDir, normalized.payload.kind, normalized.id);
    await promises.mkdir(dir, {
        recursive: true
    });
    const commentsPath = node_path.join(dir, 'comments.json');
    const nativeComments = 'html' === normalized.payload.kind || 'slides' === normalized.payload.kind ? writeArtifactComments(normalized.payload.kind, normalized.comments, readOptionalSync(commentsPath), deletedCommentId) : void 0;
    let payloadMeta;
    switch(normalized.payload.kind){
        case 'document':
            await writeFileAtomic(node_path.join(dir, 'document.md'), normalized.payload.markdown);
            break;
        case 'html':
            {
                const { kind: _k, html, ...rest } = normalized.payload;
                await writeFileAtomic(node_path.join(dir, 'index.html'), html);
                payloadMeta = rest;
                break;
            }
        case 'slides':
            {
                if (normalized.payload.pptMaster) {
                    payloadMeta = {
                        pptMaster: normalized.payload.pptMaster,
                        slidesSnapshot: normalized.payload.slides,
                        aspectRatio: normalized.payload.aspectRatio
                    };
                    break;
                }
                const deckXml = normalized.payload.xml ?? serializeSlidesToXml(normalized.payload, normalized.title);
                await writeFileAtomic(node_path.join(dir, 'deck.xml'), deckXml);
                payloadMeta = {
                    aspectRatio: normalized.payload.aspectRatio,
                    defaultTransition: normalized.payload.defaultTransition,
                    slidesSnapshot: normalized.payload.slides,
                    deckDigest: createHash('sha256').update(deckXml).digest('hex')
                };
                break;
            }
        case 'artboard':
            {
                const { kind: _k, variants, ...canvasMeta } = normalized.payload;
                const variantsDir = node_path.join(dir, 'variants');
                const keepVariants = new Set();
                const compactVariants = [];
                for (const v of variants){
                    const safeVid = assertSafeSegment(v.id, 'variantId');
                    const fileName = `${safeVid}.html`;
                    keepVariants.add(fileName);
                    await writeFileAtomic(node_path.join(variantsDir, fileName), v.html);
                    const { html: _h, ...rest } = v;
                    compactVariants.push(rest);
                }
                await pruneStaleFiles(variantsDir, keepVariants, '.html');
                if (normalized.payload.sharedTokensCss) await writeFileAtomic(node_path.join(dir, 'pages', 'tokens.css'), normalized.payload.sharedTokensCss);
                await writeFileAtomic(node_path.join(dir, 'canvas.json'), `${JSON.stringify({
                    ...canvasMeta,
                    variants: compactVariants
                }, null, 2)}\n`);
                break;
            }
        case 'verify':
            {
                const vp = normalized.payload;
                const evDir = node_path.join(dir, 'evidence');
                const keepEv = new Set();
                for (const c of vp.claims)if (c.rawOutput) {
                    const fileName = c.outputSrc ? node_path.basename(c.outputSrc) : `${assertSafeSegment(c.id, 'claimId')}.txt`;
                    keepEv.add(fileName);
                    await writeFileAtomic(node_path.join(evDir, fileName), c.rawOutput);
                }
                await pruneStaleFiles(evDir, keepEv, '.txt');
                const verifyXml = vp.xml ?? serializeVerifyToXml(vp, normalized.title);
                await writeFileAtomic(node_path.join(dir, 'verify.xml'), verifyXml);
                payloadMeta = {
                    linkedArtifactIds: vp.linkedArtifactIds,
                    approvedVariantHtml: vp.approvedVariantHtml,
                    builtUrlOrHtml: vp.builtUrlOrHtml,
                    overallVerdict: vp.overallVerdict,
                    gaps: vp.gaps,
                    claimMeta: vp.claims.map((c)=>({
                            id: c.id,
                            copiedScalars: c.copiedScalars,
                            command: c.command,
                            status: c.status,
                            userVerdict: c.userVerdict,
                            humanLockedRejected: c.humanLockedRejected
                        }))
                };
                break;
            }
    }
    const persistedComments = 'document' === normalized.payload.kind ? [] : nativeComments?.comments ?? normalized.comments;
    await writeFileAtomic(commentsPath, `${JSON.stringify({
        version: 1,
        threads: persistedComments
    }, null, 2)}\n`);
    const meta = {
        version: 1,
        id: normalized.id,
        sessionId: normalized.sessionId,
        kind: normalized.payload.kind,
        title: normalized.title,
        rev: normalized.rev,
        updatedAt: normalized.updatedAt,
        lastEditedBy: normalized.lastEditedBy,
        humanEditSeq: normalized.humanEditSeq,
        agentAckedSeq: normalized.agentAckedSeq,
        pendingHumanChanges: normalized.pendingHumanChanges,
        diagnostics: normalized.diagnostics,
        ...payloadMeta ? {
            payloadMeta
        } : {},
        ...nativeComments ? {
            commentState: nativeComments.state
        } : {}
    };
    await writeFileAtomic(node_path.join(dir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
    return normalized;
}
function validateVerifyClaims(claims) {
    const issues = [];
    const seen = new Set();
    const normalizedClaims = claims.map((claim)=>{
        if (seen.has(claim.id)) issues.push({
            code: 'E_DUPLICATE_ID',
            severity: 'error',
            source: 'static',
            location: claim.id,
            message: `Duplicate verify claim id "${claim.id}".`
        });
        seen.add(claim.id);
        if ('agent' !== claim.judge) return claim;
        const missingMeta = [];
        if (!claim.from) missingMeta.push('from');
        if (!claim.rawOutput) missingMeta.push('rawOutput');
        const unanchoredScalars = (claim.copiedScalars ?? []).filter((scalar)=>!claim.rawOutput || !claim.rawOutput.includes(scalar));
        if (missingMeta.length > 0 || unanchoredScalars.length > 0) {
            const reasons = [];
            if (missingMeta.length > 0) reasons.push(`missing ${missingMeta.join(', ')}`);
            if (unanchoredScalars.length > 0) reasons.push(`scalars not found in rawOutput: ${unanchoredScalars.join(', ')}`);
            issues.push({
                code: 'E_VERIFY_UNANCHORED',
                severity: 'warning',
                source: 'static',
                location: claim.id,
                message: `Claim "${claim.id}" downgraded to unverified (${reasons.join('; ')}).`
            });
            if ('verified' === claim.status) return {
                ...claim,
                status: 'unverified'
            };
        }
        return claim;
    });
    return {
        normalizedClaims,
        issues
    };
}
function checkMermaid(source, location, issues) {
    try {
        parse(source.trim());
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        issues.push({
            code: 'E_MERMAID_PARSE',
            severity: 'error',
            source: 'static',
            location,
            message: message.slice(0, 350)
        });
    }
}
function runStaticDiagnostics(artifact, lookup) {
    const issues = [];
    const p = artifact.payload;
    if ('slides' === p.kind) {
        const slideIds = new Set();
        const groupIds = new Set(p.groups.map((g)=>g.id));
        for (const slide of p.slides){
            if (slideIds.has(slide.slideId)) issues.push({
                code: 'E_DUPLICATE_ID',
                severity: 'error',
                source: 'static',
                location: slide.slideId,
                message: `Duplicate slideId "${slide.slideId}".`
            });
            slideIds.add(slide.slideId);
            if (slide.groupId && !groupIds.has(slide.groupId)) issues.push({
                code: 'W_UNKNOWN_GROUP',
                severity: 'warning',
                source: 'static',
                location: slide.slideId,
                message: `Slide "${slide.slideId}" references unknown groupId "${slide.groupId}".`
            });
            const blockIds = new Set();
            for (const block of slide.blocks){
                if ('mermaid' === block.type) checkMermaid(block.content, `${slide.slideId}:${block.blockId}`, issues);
                if (blockIds.has(block.blockId)) issues.push({
                    code: 'E_DUPLICATE_ID',
                    severity: 'error',
                    source: 'static',
                    location: `${slide.slideId}:${block.blockId}`,
                    message: `Duplicate blockId "${block.blockId}" on slide "${slide.slideId}".`
                });
                blockIds.add(block.blockId);
                if (slide.free && (block.style?.x === void 0 || block.style?.y === void 0 || block.style?.w === void 0)) issues.push({
                    code: 'W_FREE_COORDS_MISSING',
                    severity: 'warning',
                    source: 'static',
                    location: `${slide.slideId}:${block.blockId}`,
                    message: `Block "${block.blockId}" on free slide "${slide.slideId}" is missing x/y/w coordinates.`
                });
                if ('artifact_embed' === block.type && block.embedTarget && lookup) {
                    const target = lookup(block.embedTarget.artifactId);
                    if (!target) issues.push({
                        code: 'W_BROKEN_REF',
                        severity: 'warning',
                        source: 'static',
                        location: `${slide.slideId}:${block.blockId}`,
                        message: `Embedded artifact "${block.embedTarget.artifactId}" was not found.`
                    });
                }
            }
        }
    } else if ('artboard' === p.kind) {
        const variantIds = new Set();
        for (const v of p.variants){
            if (variantIds.has(v.id)) issues.push({
                code: 'E_DUPLICATE_ID',
                severity: 'error',
                source: 'static',
                location: v.id,
                message: `Duplicate variant id "${v.id}".`
            });
            variantIds.add(v.id);
        }
        const nodeIds = new Set([
            ...variantIds,
            ...p.conditions.map((c)=>c.id)
        ]);
        for (const edge of p.edges)if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) issues.push({
            code: 'W_BROKEN_FLOW_EDGE',
            severity: 'warning',
            source: 'static',
            location: edge.id,
            message: `Flow edge "${edge.id}" references missing node (${edge.from} -> ${edge.to}).`
        });
        for (const grp of p.groups)if ('verify' === grp.mode && (!grp.from || !grp.capturedAt)) issues.push({
            code: 'W_VERIFY_METADATA_MISSING',
            severity: 'warning',
            source: 'static',
            location: grp.id,
            message: `Verify group "${grp.id}" should specify both "from" and "capturedAt".`
        });
    } else if ('html' === p.kind) {
        const { errors } = parseTweaksFromHtml(p.html);
        for (const err of errors)issues.push({
            code: 'E_TWEAKS_MANIFEST',
            severity: 'error',
            source: 'static',
            location: 'data-craft-tweaks',
            message: err
        });
    } else if ('document' === p.kind) {
        if (!p.markdown.trim()) issues.push({
            code: 'W_EMPTY_DOCUMENT',
            severity: 'warning',
            source: 'static',
            location: 'document.md',
            message: 'Markdown document is empty.'
        });
    } else if ('verify' === p.kind) {
        const { issues: claimIssues } = validateVerifyClaims(p.claims);
        issues.push(...claimIssues);
    }
    return issues;
}
function detectSlideHumanOverwrites(pendingHumanChanges, slideId, nextSlide) {
    const warnings = [];
    const relevant = pendingHumanChanges.filter((c)=>'slide' === c.targetType && c.targetId === slideId || 'slide_block' === c.targetType && c.targetId.startsWith(`${slideId}:`));
    if (0 === relevant.length) return warnings;
    if (!nextSlide) {
        warnings.push({
            code: 'W_HUMAN_EDIT_OVERWRITTEN',
            severity: 'warning',
            source: 'static',
            location: slideId,
            message: `Slide "${slideId}" was edited by the user and then deleted by the agent.`
        });
        return warnings;
    }
    for (const change of relevant)if ('slide' === change.targetType) {
        const nextVal = nextSlide[change.field];
        if (!deepEqual(nextVal, change.currentValue)) warnings.push({
            code: 'W_HUMAN_EDIT_OVERWRITTEN',
            severity: 'warning',
            source: 'static',
            location: slideId,
            message: `On slide "${slideId}", user set ${change.field} to ${JSON.stringify(change.currentValue)}; patch changed it to ${JSON.stringify(nextVal)}.`
        });
    } else if ('slide_block' === change.targetType) {
        const blockId = change.targetId.slice(slideId.length + 1);
        const nextBlock = nextSlide.blocks.find((b)=>b.blockId === blockId);
        if (!nextBlock) {
            warnings.push({
                code: 'W_HUMAN_EDIT_OVERWRITTEN',
                severity: 'warning',
                source: 'static',
                location: change.targetId,
                message: `On slide "${slideId}", user edited block "${blockId}", which is no longer present after patch.`
            });
            continue;
        }
        const nextVal = readFieldPath(nextBlock, change.field);
        if (!deepEqual(nextVal, change.currentValue)) warnings.push({
            code: 'W_HUMAN_EDIT_OVERWRITTEN',
            severity: 'warning',
            source: 'static',
            location: change.targetId,
            message: `On slide "${slideId}" block "${blockId}", user set ${change.field} to ${JSON.stringify(change.currentValue)}; patch changed it to ${JSON.stringify(nextVal)}.`
        });
    }
    return warnings;
}
function readFieldPath(obj, fieldPath) {
    let cur = obj;
    for (const seg of fieldPath.split('.')){
        if (!cur || 'object' != typeof cur) return;
        cur = cur[seg];
    }
    return cur;
}
function deepEqual(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}
new Set([
    'bar',
    'line',
    'area',
    'pie',
    'scatter'
]);
class ConflictError extends Error {
    code = 'CONFLICT';
    latestArtifact;
    constructor(message, latestArtifact){
        super(message);
        this.name = 'ConflictError';
        this.latestArtifact = latestArtifact;
    }
}
class UnconsumedHumanEditsError extends Error {
    code = 'E_UNCONSUMED_HUMAN_EDITS';
    changes;
    constructor(artifactId, changes){
        super(`Artifact "${artifactId}" has ${changes.length} unconsumed human edit(s). Call artifact_get first to inspect user edits before patching.`);
        this.name = 'UnconsumedHumanEditsError';
        this.changes = changes;
    }
}
class UnreadCommentError extends Error {
    code = 'E_REJECT_OPEN';
    constructor(message){
        super(message);
        this.name = 'UnreadCommentError';
    }
}
class ArtifactStore {
    workspaceDir;
    rootDir;
    cache = new Map();
    listeners = new Set();
    artifactWrites = new Map();
    constructor(workspaceRoot, artifactsSubdir = '.dsh-artifacts'){
        this.workspaceDir = node_path.resolve(workspaceRoot);
        this.rootDir = node_path.resolve(this.workspaceDir, artifactsSubdir);
    }
    get baseDir() {
        return this.rootDir;
    }
    documentPaths(artifactId) {
        const dir = artifactDirPath(this.rootDir, 'document', artifactId);
        return {
            markdownPath: node_path.join(dir, 'document.md')
        };
    }
    onUpdate(listener) {
        this.listeners.add(listener);
        return ()=>this.listeners.delete(listener);
    }
    emitUpdate(artifact) {
        for (const listener of this.listeners)try {
            listener(artifact);
        } catch  {}
    }
    lookupSync = (artifactId)=>{
        if (this.cache.has(artifactId)) return this.cache.get(artifactId);
        const parsed = readArtifactSync(this.rootDir, artifactId);
        if (parsed) this.cache.set(artifactId, parsed);
        return parsed;
    };
    async read(artifactId) {
        await this.artifactWrites.get(artifactId);
        const parsed = await readArtifactAsync(this.rootDir, artifactId);
        if (parsed) this.cache.set(artifactId, parsed);
        return parsed;
    }
    async require(artifactId) {
        const artifact = await this.read(artifactId);
        if (!artifact) throw new Error(`Artifact "${artifactId}" not found.`);
        return artifact;
    }
    async listBySession(sessionId) {
        return listArtifactsOnDisk(this.rootDir, sessionId);
    }
    async writeAtomic(artifact, expectedRev, deletedCommentId) {
        const save = async ()=>{
            const normalized = await writeArtifactSplitAtomic(this.rootDir, artifact, deletedCommentId);
            this.cache.set(normalized.id, normalized);
            this.emitUpdate(normalized);
            return normalized;
        };
        if (void 0 === expectedRev) return save();
        const queued = this.artifactWrites.get(artifact.id) ?? Promise.resolve();
        const write = queued.then(async ()=>{
            const latest = await readArtifactAsync(this.rootDir, artifact.id);
            if (null === expectedRev && latest) throw new Error(`Artifact "${artifact.id}" already exists.`);
            if (null !== expectedRev && latest?.rev !== expectedRev) {
                if (!latest) throw new Error(`Artifact "${artifact.id}" no longer exists.`);
                throw new ConflictError(`Artifact "${artifact.id}" changed. Expected revision ${expectedRev}, found ${latest.rev}.`, latest);
            }
            return save();
        });
        const done = write.then(()=>{}, ()=>{});
        this.artifactWrites.set(artifact.id, done);
        try {
            return await write;
        } finally{
            if (this.artifactWrites.get(artifact.id) === done) this.artifactWrites.delete(artifact.id);
        }
    }
    finalizeAgentArtifact(artifact) {
        let next = artifact;
        if ('slides' === next.payload.kind) {
            let sp = next.payload;
            if (sp.xml && 0 === sp.slides.length) {
                const parsed = parseDeckXml(sp.xml);
                sp = {
                    ...sp,
                    themePreset: parsed.themePreset,
                    theme: parsed.theme,
                    accentColor: parsed.accentColor,
                    defaultTransition: parsed.defaultTransition,
                    aspectRatio: parsed.aspectRatio,
                    groups: parsed.groups.length > 0 ? parsed.groups : sp.groups,
                    slides: parsed.slides
                };
            }
            if (0 === sp.slides.length) throw new Error('Slides payload requires at least 1 slide (or valid deck.xml).');
            if (!sp.xml && !sp.pptMaster) sp = {
                ...sp,
                xml: serializeSlidesToXml(sp, next.title)
            };
            next = {
                ...next,
                payload: sp
            };
        }
        if ('artboard' === next.payload.kind) {
            if ((next.payload.pages?.length ?? 0) > 0 && !next.payload.activePage) next = {
                ...next,
                payload: {
                    ...next.payload,
                    activePage: next.payload.pages[0].id
                }
            };
        }
        if ('verify' === next.payload.kind) {
            let vp = next.payload;
            if (vp.xml && 0 === vp.claims.length) {
                const parsed = parseVerifyXml(vp.xml);
                vp = {
                    ...vp,
                    summaryXml: vp.summaryXml ?? parsed.summaryXml,
                    refs: (vp.refs?.length ?? 0) > 0 ? vp.refs : parsed.refs,
                    linkedArtifactIds: vp.linkedArtifactIds.length > 0 ? vp.linkedArtifactIds : parsed.linkedArtifactIds,
                    claims: parsed.claims,
                    gaps: vp.gaps.length > 0 ? vp.gaps : parsed.gaps
                };
            }
            const { normalizedClaims } = validateVerifyClaims(vp.claims);
            const updatedVp = {
                ...vp,
                claims: normalizedClaims
            };
            next = {
                ...next,
                payload: {
                    ...updatedVp,
                    xml: updatedVp.xml ?? serializeVerifyToXml(updatedVp, next.title)
                }
            };
        }
        if ('html' === next.payload.kind) {
            const parsed = parseTweaksFromHtml(next.payload.html);
            const tweakSchema = Object.keys(parsed.controls).length > 0 ? parsed.controls : next.payload.tweakSchema;
            next = {
                ...next,
                payload: {
                    ...next.payload,
                    tweakSchema,
                    tweakValues: resolveTweakValues(tweakSchema, next.payload.tweakValues)
                }
            };
        }
        if ('document' === next.payload.kind) next = {
            ...next,
            payload: {
                kind: 'document',
                markdown: next.payload.markdown
            }
        };
        const staticIssues = runStaticDiagnostics(next, this.lookupSync);
        const updatedComments = markOrphanedComments(next);
        return {
            ...next,
            comments: updatedComments,
            diagnostics: {
                ...next.diagnostics,
                staticIssues
            }
        };
    }
    async create(input) {
        const id = input.id ?? `art_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
        const now = new Date().toISOString();
        const initial = ArtifactSchema.parse({
            id,
            sessionId: input.sessionId,
            title: input.title,
            rev: 1,
            lastEditedBy: 'agent',
            updatedAt: now,
            humanEditSeq: 0,
            agentAckedSeq: 0,
            pendingHumanChanges: [],
            diagnostics: {
                staticIssues: [],
                runtimeIssues: [],
                browserCheckedRev: 0
            },
            payload: input.payload,
            comments: []
        });
        const finalized = this.finalizeAgentArtifact(initial);
        const saved = await this.writeAtomic(finalized, null);
        return {
            artifact: saved,
            warnings: saved.diagnostics.staticIssues
        };
    }
    async getForAgent(artifactId, ackHumanChanges = true) {
        const current = await this.require(artifactId);
        const unconsumedHumanChanges = current.pendingHumanChanges.filter((c)=>c.seq > current.agentAckedSeq);
        const hasUnread = current.comments.some((c)=>c.unreadByAgent);
        const needsAck = ackHumanChanges && (current.agentAckedSeq < current.humanEditSeq || hasUnread);
        if (!needsAck) return {
            artifact: current,
            snapshotRev: current.rev,
            unconsumedHumanChanges
        };
        const updated = {
            ...current,
            agentAckedSeq: current.humanEditSeq,
            comments: current.comments.map((c)=>c.unreadByAgent ? {
                    ...c,
                    unreadByAgent: false
                } : c)
        };
        const saved = await this.writeAtomic(updated, current.rev);
        return {
            artifact: saved,
            snapshotRev: saved.rev,
            unconsumedHumanChanges
        };
    }
    assertSourceRevision(current, snapshotRev) {
        if (snapshotRev !== current.rev) throw new ConflictError(`Artifact "${current.id}" changed. Review revision ${current.rev} and merge it into the draft before publishing.`, current);
    }
    async patchSlides(input) {
        const current = await this.require(input.artifactId);
        if ('slides' !== current.payload.kind) throw new Error(`Artifact "${input.artifactId}" is ${current.payload.kind}, not slides.`);
        if (Boolean(current.payload.pptMaster) !== Boolean(input.pptMasterDeck)) throw new Error('Use the publishing tool for this deck’s engine.');
        if (void 0 !== input.xml || input.pptMasterDeck) this.assertSourceRevision(current, input.snapshotRev);
        const unconsumed = current.pendingHumanChanges.filter((c)=>c.seq > current.agentAckedSeq);
        if (unconsumed.length > 0 && !input.overwriteReason) throw new UnconsumedHumanEditsError(input.artifactId, unconsumed);
        let slides = [
            ...current.payload.slides
        ];
        let nextPayload = {
            ...current.payload
        };
        const overwriteWarnings = [];
        if (input.pptMasterDeck) {
            nextPayload = input.pptMasterDeck;
            slides = nextPayload.slides;
        }
        if (void 0 !== input.xml) {
            const { title: _title, ...deck } = parseDeckXml(input.xml);
            slides = deck.slides;
            nextPayload = {
                ...nextPayload,
                ...deck
            };
            const byId = new Map(slides.map((slide)=>[
                    slide.slideId,
                    slide
                ]));
            for (const slide of current.payload.slides)overwriteWarnings.push(...detectSlideHumanOverwrites(current.pendingHumanChanges, slide.slideId, byId.get(slide.slideId) ?? null));
        }
        for (const op of input.ops ?? [])switch(op.op){
            case 'replaceSlide':
                {
                    const idx = slides.findIndex((s)=>s.slideId === op.slide.slideId);
                    if (-1 === idx) throw new Error(`Slide "${op.slide.slideId}" not found.`);
                    overwriteWarnings.push(...detectSlideHumanOverwrites(current.pendingHumanChanges, op.slide.slideId, op.slide));
                    slides[idx] = op.slide;
                    break;
                }
            case 'insertSlideAfter':
                if (slides.some((s)=>s.slideId === op.slide.slideId)) throw new Error(`Slide "${op.slide.slideId}" already exists.`);
                if (null === op.afterSlideId) slides.unshift(op.slide);
                else {
                    const idx = slides.findIndex((s)=>s.slideId === op.afterSlideId);
                    if (-1 === idx) throw new Error(`afterSlideId "${op.afterSlideId}" not found.`);
                    slides.splice(idx + 1, 0, op.slide);
                }
                break;
            case 'deleteSlide':
                {
                    const idx = slides.findIndex((s)=>s.slideId === op.slideId);
                    if (-1 === idx) throw new Error(`Slide "${op.slideId}" not found.`);
                    if (slides.length <= 1) throw new Error('Cannot delete the last slide in a deck.');
                    overwriteWarnings.push(...detectSlideHumanOverwrites(current.pendingHumanChanges, op.slideId, null));
                    slides.splice(idx, 1);
                    break;
                }
            case 'reorderSlides':
                {
                    const map = new Map(slides.map((s)=>[
                            s.slideId,
                            s
                        ]));
                    const reordered = op.slideIds.map((id)=>{
                        const found = map.get(id);
                        if (!found) throw new Error(`Unknown slideId "${id}" in reorderSlides.`);
                        map.delete(id);
                        return found;
                    });
                    slides = [
                        ...reordered,
                        ...map.values()
                    ];
                    break;
                }
            case 'patchBlock':
                {
                    const idx = slides.findIndex((s)=>s.slideId === op.slideId);
                    if (-1 === idx) throw new Error(`Slide "${op.slideId}" not found.`);
                    const targetSlide = slides[idx];
                    const bIdx = targetSlide.blocks.findIndex((b)=>b.blockId === op.blockId);
                    if (-1 === bIdx) throw new Error(`Block "${op.blockId}" not found on slide "${op.slideId}".`);
                    const updatedSlide = {
                        ...targetSlide,
                        blocks: targetSlide.blocks.map((b, i)=>i === bIdx ? {
                                ...b,
                                ...op.patch,
                                style: op.patch.style ? {
                                    ...b.style,
                                    ...op.patch.style
                                } : b.style
                            } : b)
                    };
                    overwriteWarnings.push(...detectSlideHumanOverwrites(current.pendingHumanChanges, op.slideId, updatedSlide));
                    slides[idx] = updatedSlide;
                    break;
                }
            case 'setTheme':
                nextPayload = {
                    ...nextPayload,
                    ...void 0 !== op.themePreset ? {
                        themePreset: op.themePreset
                    } : {},
                    ...void 0 !== op.theme ? {
                        theme: op.theme
                    } : {},
                    ...void 0 !== op.accentColor ? {
                        accentColor: op.accentColor
                    } : {},
                    ...void 0 !== op.aspectRatio ? {
                        aspectRatio: op.aspectRatio
                    } : {}
                };
                break;
        }
        const updatedComments = input.replyToComments ? applyAgentReplies(current, input.replyToComments, input.snapshotRev) : current.comments;
        const updatedSlidesPayload = {
            ...nextPayload,
            slides
        };
        const next = this.finalizeAgentArtifact({
            ...current,
            rev: current.rev + 1,
            lastEditedBy: 'agent',
            updatedAt: new Date().toISOString(),
            payload: {
                ...updatedSlidesPayload,
                xml: nextPayload.pptMaster ? void 0 : input.xml ?? serializeSlidesToXml(updatedSlidesPayload, current.title)
            },
            comments: updatedComments
        });
        if (overwriteWarnings.length > 0) next.diagnostics.staticIssues.push(...overwriteWarnings);
        const saved = await this.writeAtomic(next, current.rev);
        return {
            artifact: saved,
            warnings: saved.diagnostics.staticIssues
        };
    }
    async updateHtml(input) {
        const current = await this.require(input.artifactId);
        if (void 0 !== input.snapshotRev) this.assertSourceRevision(current, input.snapshotRev);
        let nextPayload;
        if ('html' === current.payload.kind) nextPayload = {
            ...current.payload,
            html: input.html
        };
        else if ('artboard' === current.payload.kind) {
            const targetId = input.variantId ?? current.payload.variants[0]?.id;
            const idx = current.payload.variants.findIndex((v)=>v.id === targetId);
            if (-1 === idx) throw new Error(`Artboard variant "${targetId}" not found.`);
            const variants = current.payload.variants.map((v, i)=>i === idx ? {
                    ...v,
                    html: input.html
                } : v);
            nextPayload = {
                ...current.payload,
                variants,
                ...void 0 !== input.sharedTokensCss ? {
                    sharedTokensCss: input.sharedTokensCss
                } : {}
            };
        } else throw new Error(`Artifact "${input.artifactId}" (${current.payload.kind}) does not support HTML updates.`);
        const updatedComments = input.replyToComments ? applyAgentReplies(current, input.replyToComments, input.snapshotRev) : current.comments;
        const next = this.finalizeAgentArtifact({
            ...current,
            rev: current.rev + 1,
            lastEditedBy: 'agent',
            updatedAt: new Date().toISOString(),
            payload: nextPayload,
            comments: updatedComments
        });
        const saved = await this.writeAtomic(next, current.rev);
        return {
            artifact: saved,
            warnings: saved.diagnostics.staticIssues
        };
    }
    async patchDoc(input) {
        const current = await this.require(input.artifactId);
        if ('document' !== current.payload.kind) throw new Error(`Artifact "${input.artifactId}" is ${current.payload.kind}, not document.`);
        if (void 0 !== input.snapshotRev && input.snapshotRev !== current.rev) throw new ConflictError(`Document "${input.artifactId}" changed. Review revision ${current.rev} before publishing.`, current);
        const next = this.finalizeAgentArtifact({
            ...current,
            rev: current.rev + 1,
            lastEditedBy: 'agent',
            updatedAt: new Date().toISOString(),
            payload: {
                kind: 'document',
                markdown: input.markdown
            },
            comments: []
        });
        const saved = await this.writeAtomic(next, current.rev);
        return {
            artifact: saved,
            warnings: saved.diagnostics.staticIssues
        };
    }
    async patchVerify(input) {
        const current = await this.require(input.artifactId);
        if ('verify' !== current.payload.kind) throw new Error(`Artifact "${input.artifactId}" is ${current.payload.kind}, not verify.`);
        const existingClaims = new Map(current.payload.claims.map((c)=>[
                c.id,
                c
            ]));
        for (const incoming of input.upsertClaims ?? []){
            const prev = existingClaims.get(incoming.id);
            if (prev && prev.humanLockedRejected) existingClaims.set(incoming.id, {
                ...incoming,
                userVerdict: 'reject',
                humanLockedRejected: true
            });
            else existingClaims.set(incoming.id, {
                ...incoming,
                userVerdict: prev?.userVerdict ?? incoming.userVerdict,
                humanLockedRejected: prev?.humanLockedRejected ?? false
            });
        }
        const existingGaps = new Map(current.payload.gaps.map((g)=>[
                g.id,
                g
            ]));
        for (const gap of input.upsertGaps ?? []){
            const prev = existingGaps.get(gap.id);
            existingGaps.set(gap.id, {
                ...gap,
                waived: prev?.waived ?? gap.waived
            });
        }
        const updatedComments = input.replyToComments ? applyAgentReplies(current, input.replyToComments, input.snapshotRev) : current.comments;
        const mergedVerify = {
            ...current.payload,
            ...void 0 !== input.builtUrlOrHtml ? {
                builtUrlOrHtml: input.builtUrlOrHtml
            } : {},
            claims: [
                ...existingClaims.values()
            ],
            gaps: [
                ...existingGaps.values()
            ]
        };
        const next = this.finalizeAgentArtifact({
            ...current,
            rev: current.rev + 1,
            lastEditedBy: 'agent',
            updatedAt: new Date().toISOString(),
            payload: {
                ...mergedVerify,
                xml: serializeVerifyToXml(mergedVerify, current.title)
            },
            comments: updatedComments
        });
        const saved = await this.writeAtomic(next);
        return {
            artifact: saved,
            warnings: saved.diagnostics.staticIssues
        };
    }
    async resolveComments(input) {
        const current = await this.require(input.artifactId);
        const updatedComments = applyAgentReplies(current, input.resolutions.map((r)=>({
                ...r,
                resolve: true
            })), input.snapshotRev);
        const next = {
            ...current,
            rev: current.rev + 1,
            lastEditedBy: 'agent',
            updatedAt: new Date().toISOString(),
            comments: updatedComments
        };
        return this.writeAtomic(next, current.rev);
    }
    async applyUserEdit(req) {
        const current = await this.require(req.artifactId);
        if (current.rev !== req.expectedRev) throw new ConflictError(`Revision conflict on "${req.artifactId}": expected ${req.expectedRev}, disk has ${current.rev}.`, current);
        const now = new Date().toISOString();
        let seq = current.humanEditSeq;
        const pending = [
            ...current.pendingHumanChanges
        ];
        const recordChange = (targetType, targetId, field, previousValue, currentValue)=>{
            seq += 1;
            const existingIdx = pending.findIndex((c)=>c.targetType === targetType && c.targetId === targetId && c.field === field);
            if (-1 !== existingIdx && pending[existingIdx].seq > current.agentAckedSeq) pending[existingIdx] = {
                ...pending[existingIdx],
                seq,
                currentValue,
                editedAt: now
            };
            else pending.push({
                seq,
                targetType,
                targetId,
                field,
                previousValue,
                currentValue,
                editedAt: now
            });
        };
        let nextPayload = current.payload;
        const m = req.mutation;
        if ('slides' === current.payload.kind && current.payload.pptMaster && m.kind.startsWith('slides_')) throw new Error('Edit the ppt-master source project and publish it again.');
        if ('slides_edit' === m.kind && 'slides' === current.payload.kind) nextPayload = {
            ...current.payload,
            slides: current.payload.slides.map((s)=>{
                if (s.slideId !== m.slideId) return s;
                for (const [k, v] of Object.entries(m.patch))recordChange('slide', s.slideId, k, s[k], v);
                return {
                    ...s,
                    ...m.patch
                };
            })
        };
        else if ('slides_block_add' === m.kind && 'slides' === current.payload.kind) {
            const block = SlideBlockSchema.parse(m.block);
            const slide = current.payload.slides.find((item)=>item.slideId === m.slideId);
            if (!slide || slide.blocks.some((item)=>item.blockId === block.blockId)) throw new Error('Slide is missing or block ID is already used.');
            if (!slide.free) recordChange('slide', slide.slideId, 'free', slide.free, true);
            recordChange('slide_block', `${slide.slideId}:${block.blockId}`, 'add', void 0, block);
            nextPayload = {
                ...current.payload,
                slides: current.payload.slides.map((item)=>item === slide ? {
                        ...item,
                        free: true,
                        blocks: [
                            ...item.blocks,
                            block
                        ]
                    } : item)
            };
        } else if ('slides_block_edit' === m.kind && 'slides' === current.payload.kind) nextPayload = {
            ...current.payload,
            slides: current.payload.slides.map((s)=>{
                if (s.slideId !== m.slideId) return s;
                if (m.free && !s.free) recordChange('slide', s.slideId, 'free', s.free, true);
                return {
                    ...s,
                    ...m.free ? {
                        free: true
                    } : {},
                    blocks: s.blocks.map((b)=>{
                        if (b.blockId !== m.blockId) return b;
                        for (const [k, v] of Object.entries(m.patch))if ('style' === k && v && 'object' == typeof v) for (const [sk, sv] of Object.entries(v))recordChange('slide_block', `${s.slideId}:${b.blockId}`, `style.${sk}`, b.style?.[sk], sv);
                        else recordChange('slide_block', `${s.slideId}:${b.blockId}`, k, b[k], v);
                        return {
                            ...b,
                            ...m.patch,
                            style: m.patch.style && 'object' == typeof m.patch.style ? {
                                ...b.style,
                                ...m.patch.style
                            } : b.style
                        };
                    })
                };
            })
        };
        else if ('slides_reorder' === m.kind && 'slides' === current.payload.kind) {
            const map = new Map(current.payload.slides.map((s)=>[
                    s.slideId,
                    s
                ]));
            const prevOrder = current.payload.slides.map((s)=>s.slideId);
            const reordered = m.slideIds.map((id)=>map.get(id)).filter((s)=>Boolean(s));
            for (const s of map.values())if (!m.slideIds.includes(s.slideId)) reordered.push(s);
            recordChange('slide_order', current.id, 'order', prevOrder, reordered.map((s)=>s.slideId));
            const reorderedPayload = {
                ...current.payload,
                slides: reordered
            };
            nextPayload = {
                ...reorderedPayload,
                xml: serializeSlidesToXml(reorderedPayload, current.title)
            };
        } else if ('slides_xml_replace' === m.kind && 'slides' === current.payload.kind) {
            const parsed = parseDeckXml(m.xml);
            if (0 === parsed.slides.length) throw new Error('deck.xml must contain at least one <slide>.');
            recordChange('slide', current.id, 'xml', current.payload.slides.length, parsed.slides.length);
            nextPayload = {
                ...current.payload,
                xml: m.xml,
                themePreset: parsed.themePreset,
                theme: parsed.theme,
                accentColor: parsed.accentColor,
                defaultTransition: parsed.defaultTransition,
                aspectRatio: parsed.aspectRatio,
                groups: parsed.groups,
                slides: parsed.slides
            };
        } else if ('html_control_state' === m.kind && 'html' === current.payload.kind) nextPayload = {
            ...current.payload,
            controlState: {
                ...current.payload.controlState,
                ...m.controlState
            }
        };
        else if ('html_tweak_values' === m.kind && 'html' === current.payload.kind) {
            const nextTweaks = resolveTweakValues(current.payload.tweakSchema, {
                ...current.payload.tweakValues,
                ...m.tweakValues
            });
            recordChange('html_tweak', current.id, 'tweakValues', current.payload.tweakValues, nextTweaks);
            nextPayload = {
                ...current.payload,
                tweakValues: nextTweaks
            };
        } else if ('artboard_select' === m.kind && 'artboard' === current.payload.kind) nextPayload = {
            ...current.payload,
            selectedVariantId: m.groupId ? current.payload.selectedVariantId : m.variantId,
            groups: current.payload.groups.map((g)=>g.id === m.groupId ? {
                    ...g,
                    selectedVariantId: m.variantId
                } : g)
        };
        else if ('artboard_select_page' === m.kind && 'artboard' === current.payload.kind) nextPayload = {
            ...current.payload,
            activePage: m.pageId
        };
        else if ('artboard_withdraw' === m.kind && 'artboard' === current.payload.kind) nextPayload = {
            ...current.payload,
            roundStatus: 'draft'
        };
        else if ('artboard_inspector_tweak' === m.kind && 'artboard' === current.payload.kind) {
            const filtered = current.payload.inspectorTweaks.filter((t)=>!(t.variantId === m.tweak.variantId && t.selector === m.tweak.selector && t.property === m.tweak.property));
            recordChange('artboard_tweak', m.tweak.variantId, `${m.tweak.selector}:${m.tweak.property}`, m.tweak.fromValue, m.tweak.toValue);
            nextPayload = {
                ...current.payload,
                inspectorTweaks: [
                    ...filtered,
                    m.tweak
                ]
            };
        } else if ('artboard_remove_element' === m.kind && 'artboard' === current.payload.kind) nextPayload = {
            ...current.payload,
            removedElements: [
                ...current.payload.removedElements,
                {
                    variantId: m.variantId,
                    selector: m.selector,
                    text: m.text
                }
            ]
        };
        else if ('verify_claim_verdict' === m.kind && 'verify' === current.payload.kind) {
            const nextClaims = current.payload.claims.map((c)=>{
                if (c.id !== m.claimId) return c;
                const locked = 'reject' === m.verdict ? true : 'pass' === m.verdict || 'waive' === m.verdict ? false : c.humanLockedRejected;
                return {
                    ...c,
                    userVerdict: m.verdict,
                    humanLockedRejected: locked
                };
            });
            nextPayload = {
                ...current.payload,
                claims: nextClaims
            };
        } else if ('verify_gap_waive' === m.kind && 'verify' === current.payload.kind) nextPayload = {
            ...current.payload,
            gaps: current.payload.gaps.map((g)=>g.id === m.gapId ? {
                    ...g,
                    waived: m.waived
                } : g)
        };
        else if ('verify_overall_verdict' === m.kind && 'verify' === current.payload.kind) nextPayload = {
            ...current.payload,
            overallVerdict: m.verdict
        };
        else if ('verify_xml_replace' === m.kind && 'verify' === current.payload.kind) {
            const parsed = parseVerifyXml(m.xml);
            nextPayload = {
                ...current.payload,
                xml: m.xml,
                summaryXml: parsed.summaryXml,
                refs: parsed.refs,
                linkedArtifactIds: parsed.linkedArtifactIds,
                claims: parsed.claims,
                gaps: parsed.gaps
            };
        } else throw new Error(`Unsupported mutation "${m.kind}" for payload "${current.payload.kind}".`);
        const staticIssues = runStaticDiagnostics({
            ...current,
            payload: nextPayload
        }, this.lookupSync);
        if ('slides' === current.payload.kind && 'slides' === nextPayload.kind && current.payload.xml && ('slides_edit' === m.kind || 'slides_block_add' === m.kind || 'slides_block_edit' === m.kind)) {
            const before = current.payload.slides.find((slide)=>slide.slideId === m.slideId);
            const after = nextPayload.slides.find((slide)=>slide.slideId === m.slideId);
            if (before && after) nextPayload = {
                ...nextPayload,
                xml: patchDeckSlideXml(current.payload.xml, before, after)
            };
        }
        const next = {
            ...current,
            rev: current.rev + 1,
            lastEditedBy: 'user',
            updatedAt: now,
            humanEditSeq: seq,
            pendingHumanChanges: pending,
            payload: nextPayload,
            diagnostics: {
                ...current.diagnostics,
                staticIssues
            }
        };
        return this.writeAtomic(next, current.rev);
    }
    async addComment(input) {
        const current = await this.require(input.artifactId);
        if ('document' === current.payload.kind) throw new Error('Markdown Documents do not support comments.');
        if (current.rev !== input.expectedRev) throw new ConflictError(`Revision conflict on "${input.artifactId}": expected ${input.expectedRev}, disk has ${current.rev}.`, current);
        const now = new Date().toISOString();
        const pin = {
            id: `c_${randomUUID().replace(/-/g, '').slice(0, 8)}`,
            author: 'user',
            anchor: input.anchor,
            body: input.body,
            status: 'open',
            waitingOn: 'agent',
            unreadByAgent: true,
            orphan: false,
            createdAt: now,
            updatedAt: now,
            replies: []
        };
        return this.writeAtomic({
            ...current,
            rev: current.rev + 1,
            lastEditedBy: 'user',
            updatedAt: now,
            comments: [
                ...current.comments,
                pin
            ]
        }, current.rev);
    }
    async replyCommentAsUser(input) {
        const current = await this.require(input.artifactId);
        if ('document' === current.payload.kind) throw new Error('Markdown Documents do not support comments.');
        if (current.rev !== input.expectedRev) throw new ConflictError(`Revision conflict on "${input.artifactId}": expected ${input.expectedRev}, disk has ${current.rev}.`, current);
        const now = new Date().toISOString();
        const comments = current.comments.map((c)=>{
            if (c.id !== input.commentId) return c;
            return {
                ...c,
                status: 'open',
                waitingOn: 'agent',
                unreadByAgent: true,
                updatedAt: now,
                replies: [
                    ...c.replies,
                    {
                        id: `r_${randomUUID().slice(0, 8)}`,
                        author: 'user',
                        body: input.body,
                        createdAt: now
                    }
                ]
            };
        });
        return this.writeAtomic({
            ...current,
            rev: current.rev + 1,
            lastEditedBy: 'user',
            updatedAt: now,
            comments
        }, current.rev);
    }
    async deleteComment(input) {
        const current = await this.require(input.artifactId);
        if ('document' === current.payload.kind) throw new Error('Markdown Documents do not support comments.');
        const comments = current.comments.filter((comment)=>comment.id !== input.commentId);
        if (comments.length === current.comments.length) return current;
        if (current.rev !== input.expectedRev) throw new ConflictError(`Revision conflict on "${input.artifactId}": expected ${input.expectedRev}, disk has ${current.rev}.`, current);
        return this.writeAtomic({
            ...current,
            comments,
            rev: current.rev + 1,
            lastEditedBy: 'user',
            updatedAt: new Date().toISOString()
        }, current.rev, input.commentId);
    }
    async applyFeedbackSubmission(req) {
        let working = await this.require(req.artifactId);
        if (working.rev !== req.expectedRev) throw new ConflictError(`Revision conflict on "${req.artifactId}": expected ${req.expectedRev}, disk has ${working.rev}.`, working);
        const now = new Date().toISOString();
        let payload = working.payload;
        if ('artboard' === payload.kind) payload = {
            ...payload,
            roundStatus: 'withdraw' === req.action ? 'draft' : 'submitted',
            ...void 0 !== req.selectedVariantId ? {
                selectedVariantId: req.selectedVariantId
            } : {}
        };
        else if ('verify' === payload.kind && void 0 !== req.overallVerdict) payload = {
            ...payload,
            overallVerdict: req.overallVerdict
        };
        let comments = [
            ...working.comments
        ];
        for (const c of req.newComments ?? [])comments.push({
            id: `c_${randomUUID().replace(/-/g, '').slice(0, 8)}`,
            author: 'user',
            anchor: c.anchor,
            body: c.body,
            status: 'open',
            waitingOn: 'agent',
            unreadByAgent: true,
            orphan: false,
            createdAt: now,
            updatedAt: now,
            replies: []
        });
        if (req.replyToComment) comments = comments.map((c)=>c.id === req.replyToComment.commentId ? {
                ...c,
                status: 'open',
                waitingOn: 'agent',
                unreadByAgent: true,
                updatedAt: now,
                replies: [
                    ...c.replies,
                    {
                        id: `r_${randomUUID().slice(0, 8)}`,
                        author: 'user',
                        body: req.replyToComment.body,
                        createdAt: now
                    }
                ]
            } : c);
        working = {
            ...working,
            rev: working.rev + 1,
            lastEditedBy: 'user',
            updatedAt: now,
            payload,
            comments
        };
        return this.writeAtomic(working, req.expectedRev);
    }
    async reportRuntimeDiagnostics(req) {
        const current = await this.require(req.artifactId);
        if (req.rev < current.rev) return current;
        const next = {
            ...current,
            diagnostics: {
                ...current.diagnostics,
                runtimeIssues: req.issues.map((i)=>({
                        ...i,
                        source: 'browser'
                    })),
                browserCheckedRev: req.rev
            }
        };
        return this.writeAtomic(next, current.rev);
    }
}
function applyAgentReplies(artifact, replies, snapshotRev) {
    if (void 0 !== snapshotRev && snapshotRev < artifact.rev) {
        const hasUnreadAfterSnapshot = artifact.comments.some((c)=>c.unreadByAgent);
        if (hasUnreadAfterSnapshot) throw new UnreadCommentError('New human comment/reply arrived after your last artifact_get snapshot. Call artifact_get first.');
    }
    const replyMap = new Map(replies.map((r)=>[
            r.commentId,
            r
        ]));
    const now = new Date().toISOString();
    return artifact.comments.map((pin)=>{
        const req = replyMap.get(pin.id);
        if (!req) return pin;
        if (req.resolve && pin.unreadByAgent) throw new UnreadCommentError(`Cannot resolve comment "${pin.id}" while it holds an unread human message. Call artifact_get first.`);
        if (req.resolve && 'verify_item' === pin.anchor.kind && 'verify' === artifact.payload.kind) {
            const itemId = pin.anchor.itemId;
            const claim = artifact.payload.claims.find((c)=>c.id === itemId);
            if (claim && (claim.humanLockedRejected || 'reject' === claim.userVerdict)) throw new UnreadCommentError(`Cannot resolve comment "${pin.id}" on rejected verify item "${claim.id}". Wait for the human to pass or waive it.`);
        }
        const willResolve = Boolean(req.resolve);
        return {
            ...pin,
            status: willResolve ? 'resolved' : 'open',
            waitingOn: 'human',
            unreadByAgent: false,
            updatedAt: now,
            replies: [
                ...pin.replies,
                {
                    id: `r_${randomUUID().slice(0, 8)}`,
                    author: 'agent',
                    body: req.reply,
                    createdAt: now
                }
            ]
        };
    });
}
function markOrphanedComments(artifact) {
    return artifact.comments.map((pin)=>{
        const a = pin.anchor;
        let alive = true;
        if ('slide_block' === a.kind && 'slides' === artifact.payload.kind) {
            const slide = artifact.payload.slides.find((s)=>s.slideId === a.slideId);
            if (slide) {
                if (a.blockIds.length > 0) alive = a.blockIds.some((id)=>slide.blocks.some((b)=>b.blockId === id));
            } else alive = false;
        } else if ('element' === a.kind && 'artboard' === artifact.payload.kind) alive = artifact.payload.variants.some((v)=>v.id === a.variantId);
        else if ('verify_item' === a.kind && 'verify' === artifact.payload.kind) alive = artifact.payload.claims.some((c)=>c.id === a.itemId) || artifact.payload.gaps.some((g)=>g.id === a.itemId);
        return alive ? pin : {
            ...pin,
            orphan: true
        };
    });
}
const MAX_SOURCE_BYTES = 8388608;
function contains(root, file) {
    const relative = node_path.relative(root, file);
    return Boolean(relative) && '..' !== relative && !relative.startsWith(`..${node_path.sep}`) && !node_path.isAbsolute(relative);
}
async function readArtifactSource(filename, workspaceDir, artifactsDir, extensions, argument = 'sourceFile') {
    const source = node_path.resolve(workspaceDir, filename);
    const roots = [
        workspaceDir,
        artifactsDir
    ].filter((dir)=>contains(dir, source));
    if (!extensions.includes(node_path.extname(source).toLowerCase()) || 0 === roots.length) throw new Error(`${argument} must be a ${extensions.join(' or ')} file inside the current workspace or its Craft artifact directory.`);
    const resolved = await promises.realpath(source);
    const realRoots = await Promise.all(roots.map((dir)=>promises.realpath(dir)));
    if (!realRoots.some((dir)=>contains(dir, resolved))) throw new Error(`${argument} resolves outside the current workspace and its Craft artifact directory.`);
    const file = await promises.open(resolved, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
        const stat = await file.stat();
        if (!stat.isFile() || stat.size > MAX_SOURCE_BYTES) throw new Error(`${argument} must be a regular file of at most 8 MiB.`);
        const bytes = Buffer.alloc(stat.size + 1);
        let length = 0;
        while(length < bytes.length){
            const { bytesRead } = await file.read(bytes, length, bytes.length - length, length);
            if (!bytesRead) break;
            length += bytesRead;
        }
        const after = await file.stat();
        if (length !== stat.size || after.size !== stat.size || after.mtimeMs !== stat.mtimeMs) throw new Error(`${argument} changed while it was being read. Retry after the file has been saved.`);
        return new TextDecoder('utf-8', {
            fatal: true
        }).decode(bytes.subarray(0, length));
    } finally{
        await file.close();
    }
}
function validateArtifactXml(xml, filename, rootTag) {
    let root;
    const parser = new SaxesParser();
    parser.on('opentag', (tag)=>{
        root ??= tag.name;
    });
    parser.on('doctype', ()=>{
        throw new Error('DOCTYPE is not supported.');
    });
    try {
        parser.write(xml).close();
        if (root !== rootTag) throw new Error(`Expected one <${rootTag}> root element.`);
    } catch (error) {
        throw new Error(`Invalid XML in ${filename}: ${error instanceof Error ? error.message : String(error)}`);
    }
    return xml;
}
var manifest_namespaceObject = /*#__PURE__*/ JSON.parse('{"H":{"version":"6.10.1","filename":"ppt-master-skill-v6.10.1.zip","url":"https://github.com/hugohe3/ppt-master/releases/download/v6.10.1/ppt-master-skill-v6.10.1.zip","sha256":"52675f5e4ce0e01996660a6adfb586ce47017683dd609b59b616ae286bff9e0d"},"o":{"version":"6.0.3","filename":"pyyaml-6.0.3.tar.gz","url":"https://files.pythonhosted.org/packages/05/8e/961c0007c59b8dd7729d542c61a4d537767a59645b82a0b521206e1e25c2/pyyaml-6.0.3.tar.gz","sha256":"d76623373421df22fb4cf8817020cbb7ef15c725b9d5e45f17e189bfc384190f"}}');
const bundledAssetsDir = node_path.resolve(node_path.dirname(fileURLToPath(import.meta.url)), '../../vendor/ppt-master');
const run = promisify(execFile);
const SVG_LIMIT = 33554432;
const DECK_LIMIT = 67108864;
const PAGE_NAME = /^(\d{2,4})[_-][a-zA-Z0-9_-]{1,115}\.svg$/;
const ASSET_EXTENSIONS = new Set([
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.gif',
    '.svg'
]);
const TemplateIdSchema = z["enum"](PPT_TEMPLATE_IDS);
const TEMPLATE_MARKER = 'craft-template.json';
const TEMPLATE_PAGE = '01_blank.svg';
const PAGE_STYLE_ATTR = /^(?:fill(?:-.+)?|stroke(?:-.+)?|color|opacity|visibility)$/;
const PAGE_TEXT_ATTR = /^(?:font-.+|text-anchor|letter-spacing|word-spacing)$/;
const PPT_MASTER_GUIDE = 'Start a new Craft Quick Generate deck with artifact_ppt_master({title:"…"}). This initializes the project and returns a cover SVG draft and exact coverPublishArgs.\nWhen the brief is complete, adapt coverSvg using the template instructions in this result when present. Save it to coverPath with the SVG lang set, then call artifact_ppt_master with coverPublishArgs. Start the remaining pages after the cover preview.\nWhen a page needs an upstream reference, request it through artifact_ppt_master({references:[…]}). Choose chart for SVG charts, native-data for editable chart/table metadata and flow for diagrams. Use the returned pythonPath for optional scripts such as icon_sync.py for project-local icons.\nSave each page in svgDir with a zero-padded filename. Add each filename and stable page ID to rosterPath. Keep the ID when renaming a file. Use notes/<svg-stem>.md for speaker notes.\nAfter saving each complete page and its roster entry, immediately call artifact_ppt_master with the latest previewArgs before starting the next page. This updates the same artifact with all pages written so far. If the revision changed, read the latest snapshotRev with artifact_get and retry.\nFor editable charts or tables, author the upstream native-data markers and set nativeChartsAndTables:true. After all pages are previewed, use the latest publishArgs to run the final check and publish the full deck. Fix any reported blocking issues in their source pages and retry the same call. For a requested PPTX file, add exportPptx:true to that call and deliver the returned pptxPath. Otherwise export on demand from the Craft menu.\nFor revisions, use artifact_get with view:"feedback", edit the affected source pages and republish with replyToComments.';
const PPT_MASTER_REFERENCE_TOPICS = [
    'chart',
    'native-data',
    'flow'
];
const REFERENCE_FILES = {
    chart: [
        'references/executor-chart.md',
        'workflows/stages/verify-charts.md'
    ],
    'native-data': [
        'references/native-data-interface.md',
        "scripts/docs/native-data.md"
    ],
    flow: [
        'references/executor-structure.md',
        'references/topology-assembly.md'
    ]
};
function inside(root, filename) {
    const relative = node_path.relative(root, filename);
    return '..' !== relative && !relative.startsWith('..' + node_path.sep) && !node_path.isAbsolute(relative);
}
async function readFile(root, filename, limit) {
    const resolved = await promises.realpath(filename);
    if (!inside(root, resolved)) throw new Error('File resolves outside its allowed directory.');
    const file = await promises.open(resolved, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
        const before = await file.stat();
        if (!before.isFile() || before.size > limit) throw new Error('File is not a regular file within its size limit.');
        const bytes = Buffer.alloc(before.size + 1);
        let offset = 0;
        while(offset < bytes.length){
            const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
            if (!bytesRead) break;
            offset += bytesRead;
        }
        const after = await file.stat();
        if (offset !== before.size || after.mtimeMs !== before.mtimeMs || after.size !== before.size) throw new Error('File changed during publishing. Retry after saving.');
        return bytes.subarray(0, offset);
    } finally{
        await file.close();
    }
}
async function python(executable, args, timeout = 90000, env) {
    try {
        const { stdout } = await run(executable, args, {
            timeout,
            maxBuffer: 4194304,
            windowsHide: true,
            env
        });
        return stdout;
    } catch (error) {
        const failure = error;
        if ('ENOENT' === failure.code) throw new Error('Python executable not found: ' + executable, {
            cause: error
        });
        if (failure.killed) throw new Error('ppt-master exceeded the command time limit.', {
            cause: error
        });
        throw new Error(((failure.stdout?.slice(-4500) ?? '') + '\n' + (failure.stderr?.slice(-2500) ?? '')).trim() || failure.message, {
            cause: error
        });
    }
}
async function resolvePptMasterPython() {
    const configured = process.env.CRAFT_PPT_MASTER_PYTHON;
    const dshHome = process.env.DSH_HOME;
    const runtimeRoots = [
        process.env.DSH_PRIMARY_RUNTIME,
        dshHome && node_path.join(dshHome, 'dsh-runtimes', 'dsh-primary-runtime')
    ];
    const bundled = runtimeRoots.filter((root)=>Boolean(root)).map((root)=>node_path.join(root, 'dependencies', 'python', ...'win32' === process.platform ? [
            'python.exe'
        ] : [
            'bin',
            'python3'
        ]));
    const system = 'win32' === process.platform ? 'python' : 'python3';
    const candidates = configured ? [
        configured
    ] : [
        ...new Set([
            ...bundled,
            system
        ])
    ];
    const failures = [];
    for (const executable of candidates)try {
        const output = await python(executable, [
            '-I',
            '-c',
            'import sys, pptx, lxml, PIL, numpy; assert (3, 10) <= sys.version_info[:2] <= (3, 14), sys.version; print(sys.executable)'
        ], 10000);
        const pythonPath = output.trim();
        if (!node_path.isAbsolute(pythonPath)) throw new Error('Python did not report an absolute executable path.');
        return pythonPath;
    } catch (error) {
        failures.push(executable + '\n' + (error instanceof Error ? error.message : String(error)));
    }
    throw new Error('ppt-master requires Python 3.10–3.14 with python-pptx, lxml, Pillow and numpy. Report this prerequisite to the user or configure CRAFT_PPT_MASTER_PYTHON in the host environment.\n' + failures.join('\n'));
}
let installing;
const pptMasterCache = ()=>node_path.join(process.env.XDG_CACHE_HOME || node_path.join(node_os.homedir(), '.cache'), 'dsh-craft', 'ppt-master');
async function readBundledAsset(asset) {
    const archive = await promises.readFile(node_path.join(bundledAssetsDir, asset.filename)).catch((error)=>{
        if ('ENOENT' !== error.code) throw error;
        throw new Error('Missing bundled ' + asset.filename + '. Install a packaged Craft release or run npm run prepare:ppt-master in a source checkout.', {
            cause: error
        });
    });
    if (createHash('sha256').update(archive).digest('hex') !== asset.sha256) throw new Error('Checksum mismatch for bundled ' + asset.filename);
    return archive;
}
function getPptMasterRuntime() {
    installing ??= installPptMaster().catch((error)=>{
        installing = void 0;
        throw error;
    });
    return installing;
}
async function installPptMaster() {
    const engine = manifest_namespaceObject.H;
    const pythonPath = await resolvePptMasterPython();
    const cache = pptMasterCache();
    const installed = node_path.join(cache, engine.version);
    const skillRoot = node_path.join(installed, 'ppt-master', 'skills', 'ppt-master');
    let marker;
    try {
        marker = await promises.readFile(node_path.join(installed, 'sha256'), 'utf8');
    } catch (error) {
        if ('ENOENT' !== error.code) throw error;
    }
    if (marker !== engine.sha256) {
        const archive = await readBundledAsset(engine);
        await promises.mkdir(cache, {
            recursive: true
        });
        const staging = await promises.mkdtemp(node_path.join(cache, 'install-'));
        try {
            const zip = node_path.join(staging, engine.filename);
            await promises.writeFile(zip, archive);
            await python(pythonPath, [
                '-I',
                '-m',
                'zipfile',
                '-e',
                zip,
                staging
            ]);
            await promises.unlink(zip);
            await promises.writeFile(node_path.join(staging, 'sha256'), engine.sha256);
            try {
                await promises.rename(staging, installed);
            } catch (error) {
                if (await promises.readFile(node_path.join(installed, 'sha256'), 'utf8').catch(()=>'') !== engine.sha256) throw error;
            }
        } finally{
            await promises.rm(staging, {
                recursive: true,
                force: true
            });
        }
    }
    return {
        pythonPath,
        skillPath: node_path.join(skillRoot, 'SKILL.md')
    };
}
async function loadPptMasterReferences(topics) {
    const { skillPath } = await getPptMasterRuntime();
    const files = [
        ...new Set(topics.flatMap((topic)=>REFERENCE_FILES[topic]))
    ];
    const sections = await Promise.all(files.map(async (file)=>{
        const content = await promises.readFile(node_path.join(node_path.dirname(skillPath), file), 'utf8');
        return '## Upstream reference — ' + file + '\n\n' + content;
    }));
    return sections.join('\n\n');
}
let yamlSetup;
async function prepareTemplateYaml(executable) {
    try {
        await python(executable, [
            '-I',
            '-c',
            'import yaml'
        ], 10000);
        return;
    } catch  {
        const yaml = manifest_namespaceObject.o;
        const source = 'pyyaml-' + yaml.version;
        const cache = pptMasterCache();
        const target = node_path.join(cache, source + '-' + yaml.sha256.slice(0, 12));
        const library = (dir)=>node_path.join(dir, source, 'lib');
        const probe = (dir)=>python(executable, [
                '-I',
                '-c',
                'import sys; sys.path.insert(0, sys.argv[1]); import yaml',
                library(dir)
            ], 10000);
        if (await probe(target).then(()=>true, ()=>false)) return library(target);
        const archive = await readBundledAsset(yaml);
        await promises.mkdir(cache, {
            recursive: true
        });
        const staging = await promises.mkdtemp(node_path.join(cache, 'pyyaml-'));
        try {
            const tarball = node_path.join(staging, yaml.filename);
            await promises.writeFile(tarball, archive);
            await python(executable, [
                '-I',
                '-m',
                'tarfile',
                '-e',
                tarball,
                staging
            ]);
            await promises.unlink(tarball);
            await probe(staging);
            try {
                await promises.rename(staging, target);
            } catch  {
                await probe(target);
            }
            return library(target);
        } finally{
            await promises.rm(staging, {
                recursive: true,
                force: true
            });
        }
    }
}
async function preparePptMasterProject(workspaceDir, title, aspectRatio, templateId) {
    if (templateId && '16:9' !== aspectRatio) throw new Error('Built-in PPT templates use the 16:9 canvas.');
    const templateRoot = templateId ? node_path.resolve(node_path.dirname(fileURLToPath(import.meta.url)), '../../templates/ppt-master', templateId) : void 0;
    const templateSpecText = templateRoot ? (await promises.readFile(node_path.join(templateRoot, 'templates', 'design_spec.md'), 'utf8')).trim() : void 0;
    const runtime = await getPptMasterRuntime();
    const skill = node_path.dirname(runtime.skillPath);
    let yamlPath;
    if (templateRoot) {
        yamlSetup ??= prepareTemplateYaml(runtime.pythonPath).catch((cause)=>{
            yamlSetup = void 0;
            throw new Error('Could not prepare PyYAML for PPT templates. ' + String(cause), {
                cause
            });
        });
        yamlPath = await yamlSetup;
    }
    const workspace = await promises.realpath(workspaceDir);
    const projects = node_path.join(workspace, 'projects');
    await promises.mkdir(projects, {
        recursive: true
    });
    const projectRoot = await promises.realpath(projects);
    if (!inside(workspace, projectRoot)) throw new Error('ppt-master projects must stay inside the current workspace.');
    const name = 'craft-ppt-' + randomUUID() + '_' + new Date().toISOString().slice(0, 10).replaceAll('-', '');
    const projectDir = node_path.join(projectRoot, name);
    const svgDir = node_path.join(projectDir, 'svg_output');
    const coverFile = '01_cover.svg';
    const rosterPath = node_path.join(projectDir, 'craft-slides.json');
    const is43 = '4:3' === aspectRatio;
    const [width, height] = is43 ? [
        1024,
        768
    ] : [
        1280,
        720
    ];
    await python(runtime.pythonPath, [
        node_path.join(skill, "scripts", 'project_manager.py'),
        'init',
        name,
        '--dir',
        projectRoot,
        '--format',
        is43 ? 'ppt43' : 'ppt169',
        '--quick-generate'
    ]);
    if (templateRoot) try {
        await python(runtime.pythonPath, [
            node_path.join(skill, "scripts", 'apply_template.py'),
            projectDir,
            '--root',
            templateRoot
        ], 90000, yamlPath ? {
            ...process.env,
            PYTHONPATH: yamlPath
        } : void 0);
        await promises.writeFile(node_path.join(projectDir, TEMPLATE_MARKER), JSON.stringify(templateId), {
            flag: 'wx'
        });
    } catch (error) {
        await promises.rm(projectDir, {
            recursive: true,
            force: true
        });
        throw error;
    }
    await promises.writeFile(rosterPath, JSON.stringify({
        [coverFile]: 'cover'
    }, null, 2) + '\n', {
        flag: 'wx'
    });
    return {
        ...runtime,
        projectDir,
        svgDir,
        rosterPath,
        ...templateId ? {
            templateId,
            templateSpecPath: node_path.join(projectDir, 'templates', 'design_spec.deck.' + templateId + '.md'),
            templateSpecText
        } : {},
        coverPath: node_path.join(svgDir, coverFile),
        coverSvg: [
            `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial" data-pptx-page-role="cover">`,
            ...templateId ? [] : [
                `  <rect id="background" data-pptx-role="background" x="0" y="0" width="${width}" height="${height}" fill="#F8F9FB"/>`
            ],
            `  <g id="cover-title" data-pptx-bounds="96 ${height / 2 - 80} ${width - 192} 120">`,
            `    <text x="96" y="${height / 2}" font-size="56" font-weight="bold" fill="${templateId ? PPT_TEMPLATES[templateId].ink : '#162235'}">${escapeXmlText(title)}</text>`,
            '  </g>',
            '</svg>'
        ].join('\n')
    };
}
function inspectSvg(xml, canvas) {
    const parser = new SaxesParser({
        xmlns: true
    });
    const assets = [];
    let depth = 0;
    let result;
    parser.on('doctype', ()=>{
        throw new Error('SVG documents must omit DOCTYPE.');
    });
    parser.on('opentag', (tag)=>{
        depth += 1;
        if (!result) {
            const [x, y, w, h] = (tag.attributes.viewBox?.value ?? '').trim().split(/[\s,]+/).map(Number);
            if ('svg' !== tag.local || 'http://www.w3.org/2000/svg' !== tag.uri || 0 !== x || 0 !== y || !Number.isFinite(w) || !Number.isFinite(h) || !(w > 0 && h > 0) || w / h !== 16 / 9 && w / h !== 4 / 3) throw new Error('Each SVG requires a 16:9 or 4:3 viewBox starting at 0 0.');
            const viewBox = [
                x,
                y,
                w,
                h
            ].join(' ');
            if (canvas && canvas !== viewBox) throw new Error('All pages must use the same viewBox.');
            result = {
                canvas: viewBox,
                aspectRatio: w / h === 4 / 3 ? '4:3' : '16:9',
                assets,
                rootAttributes: Object.fromEntries(Object.values(tag.attributes).map(({ name, value })=>[
                        name,
                        value
                    ])),
                bodyStart: parser.position,
                bodyEnd: parser.position,
                contentTags: []
            };
        }
        if ([
            "script",
            'foreignObject',
            'iframe'
        ].includes(tag.local)) throw new Error('Unsupported active content in SVG.');
        if (2 === depth && ![
            'defs',
            'style',
            'metadata',
            'title',
            'desc'
        ].includes(tag.local)) result.contentTags.push({
            name: tag.local,
            end: parser.position,
            selfClosing: tag.isSelfClosing,
            attributes: tag.attributes
        });
        if ('use' === tag.local && tag.attributes['data-icon']) {
            const icon = tag.attributes['data-icon'].value;
            if (!/^[a-z0-9][a-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(icon)) throw new Error('data-icon must be a project-local library/name identifier.');
            assets.push('icons/' + icon + '.svg');
        }
        for (const attribute of Object.values(tag.attributes)){
            if (/^on/i.test(attribute.local) || 'xml' === attribute.prefix && 'base' === attribute.local) throw new Error('Unsupported active content or base path in SVG.');
            if ('image' !== tag.local || 'href' !== attribute.local) continue;
            const href = attribute.value;
            if (/^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/.test(href)) continue;
            if (!/^\.\.\/(?:images|icons)\/[A-Za-z0-9_./-]+$/.test(href)) throw new Error('SVG image href must use ../images/, ../icons/ or embedded raster data.');
            const relative = href.slice(3);
            if (relative.split('/').some((part)=>!part || '.' === part || '..' === part) || !ASSET_EXTENSIONS.has(node_path.extname(relative).toLowerCase())) throw new Error('Invalid SVG image asset path.');
            assets.push(relative);
        }
    });
    parser.on('closetag', (tag)=>{
        depth -= 1;
        if (result && !tag.isSelfClosing && 0 === depth) result.bodyEnd = xml.lastIndexOf('</', parser.position);
    });
    parser.write(xml).close();
    if (!result) throw new Error('SVG is empty.');
    return result;
}
function applySlideTemplate(xml, page, frame, template, lang) {
    const attrs = {
        ...template.rootAttributes
    };
    for (const [key, value] of Object.entries(page.rootAttributes))if (key.startsWith('xmlns:')) attrs[key] = value;
    if (lang) attrs.lang = lang;
    const pageStyle = Object.entries(page.rootAttributes).filter(([key, value])=>(PAGE_STYLE_ATTR.test(key) || PAGE_TEXT_ATTR.test(key)) && value !== attrs[key]);
    let body = xml.slice(page.bodyStart, page.bodyEnd);
    for (const tag of page.contentTags.reverse()){
        const supportsText = [
            'svg',
            'g',
            'text',
            'tspan'
        ].includes(tag.name);
        const inherited = pageStyle.filter(([key])=>!Object.hasOwn(tag.attributes, key) && (supportsText || !PAGE_TEXT_ATTR.test(key))).map(([key, value])=>` ${key}="${escapeXmlAttr(value)}"`).join('');
        const offset = tag.end - page.bodyStart - (tag.selfClosing ? 2 : 1);
        body = body.slice(0, offset) + inherited + body.slice(offset);
    }
    const attributes = Object.entries(attrs).map(([key, value])=>`${key}="${escapeXmlAttr(value)}"`).join(' ');
    const background = frame.slice(template.bodyStart, template.bodyEnd);
    return `<svg ${attributes}>${background}${body}</svg>`;
}
async function readOptional(root, filename, limit) {
    try {
        return await readFile(root, filename, limit);
    } catch (error) {
        if ('ENOENT' !== error.code) throw error;
    }
}
async function copyPptMasterSources(project, stage, names, frame) {
    const dir = node_path.join(project, 'svg_output');
    await promises.mkdir(node_path.join(stage, 'svg_output'));
    await promises.mkdir(node_path.join(stage, 'notes'));
    let canvas;
    let aspectRatio = '16:9';
    let size = 0;
    const copiedAssets = new Set();
    const notes = new Map();
    const template = frame ? inspectSvg(frame, '0 0 1280 720') : void 0;
    let lang;
    for (const name of names){
        let svg = await readFile(project, node_path.join(dir, name), SVG_LIMIT);
        if (frame && template) {
            const xml = svg.toString('utf8');
            const page = inspectSvg(xml, template.canvas);
            if (name === names[0]) {
                const attrs = page.rootAttributes;
                lang = attrs.lang ?? attrs['xml:lang'];
            }
            svg = Buffer.from(applySlideTemplate(xml, page, frame, template, lang));
        }
        const inspected = inspectSvg(svg.toString('utf8'), canvas);
        canvas = inspected.canvas;
        aspectRatio = inspected.aspectRatio;
        size += svg.length;
        if (size > DECK_LIMIT) throw new Error('ppt-master source project exceeds 64 MiB.');
        await promises.writeFile(node_path.join(stage, 'svg_output', name), svg);
        for (const relative of inspected.assets){
            if (copiedAssets.has(relative)) continue;
            const bytes = await readOptional(project, node_path.join(project, relative), SVG_LIMIT);
            if (!bytes) throw new Error(`${name}: project asset not found: ${relative}`);
            size += bytes.length;
            if (size > DECK_LIMIT) throw new Error('ppt-master source project exceeds 64 MiB.');
            const target = node_path.join(stage, relative);
            await promises.mkdir(node_path.dirname(target), {
                recursive: true
            });
            await promises.writeFile(target, bytes);
            copiedAssets.add(relative);
        }
        const noteName = name.slice(0, -4) + '.md';
        const note = await readOptional(project, node_path.join(project, 'notes', noteName), 65536);
        if (note) await promises.writeFile(node_path.join(stage, 'notes', noteName), note);
        notes.set(name, note?.toString('utf8').trimEnd() ?? '');
    }
    return {
        aspectRatio,
        notes
    };
}
const QUALITY_REPORT = 'validation/svg_quality_report.json';
async function validatePptMasterSource(pythonPath, skill, stage) {
    try {
        await python(pythonPath, [
            node_path.join(skill, "scripts", 'svg_quality_checker.py'),
            stage,
            '--quick-generate',
            '--canonical-authoring',
            '--stage',
            'final',
            '--json'
        ]);
    } catch (error) {
        const report = await readOptional(stage, node_path.join(stage, QUALITY_REPORT), SVG_LIMIT);
        if (report) {
            const blocking = JSON.parse(report.toString('utf8')).categories?.blocking?.issues;
            if (blocking?.length) {
                const issues = blocking.slice(0, 16).map(({ file, message })=>`${file || 'Project'}: ${message}`);
                if (blocking.length > issues.length) issues.push(`${blocking.length - issues.length} more blocking issues.`);
                throw new Error('ppt-master final validation failed. Fix the reported source pages and retry publish.\n' + issues.join('\n'), {
                    cause: error
                });
            }
        }
        throw error;
    }
}
async function compilePptMasterSource(pythonPath, skill, stage, withNotes, nativeChartsAndTables) {
    await python(pythonPath, [
        node_path.join(skill, "scripts", 'svg_to_pptx.py'),
        stage,
        '--quick-generate',
        withNotes ? '--with-notes' : '--no-notes',
        '-o',
        node_path.join(stage, 'deck.pptx'),
        ...nativeChartsAndTables ? [
            '--native-charts-and-tables'
        ] : []
    ]);
    return readFile(stage, node_path.join(stage, 'deck.pptx'), DECK_LIMIT);
}
async function stagePptMasterDeck(options) {
    const workspace = await promises.realpath(options.workspaceDir);
    const project = await promises.realpath(node_path.resolve(workspace, options.projectDir));
    if (!inside(workspace, project)) throw new Error('ppt-master project must be inside the current workspace.');
    const marker = await readOptional(project, node_path.join(project, TEMPLATE_MARKER), 256);
    const templateId = marker ? TemplateIdSchema.parse(JSON.parse(marker.toString('utf8'))) : void 0;
    if (options.previousTemplate && templateId !== options.previousTemplate.id) throw new Error('Use the original PPT template project when republishing.');
    const frame = templateId ? (await readFile(project, node_path.join(project, 'templates', TEMPLATE_PAGE), SVG_LIMIT)).toString('utf8') : void 0;
    const dir = node_path.join(project, 'svg_output');
    if (await promises.realpath(dir) !== dir) throw new Error('svg_output must be a project directory.');
    const names = (await promises.readdir(dir)).filter((name)=>name.endsWith('.svg'));
    if (!names.length || names.length > 100 || names.some((name)=>!PAGE_NAME.test(name))) throw new Error('svg_output requires 1–100 SVG pages with simple filenames.');
    const prefixes = names.map((name)=>PAGE_NAME.exec(name)[1]);
    if (new Set(prefixes).size !== names.length || prefixes.some((prefix)=>prefix.length !== prefixes[0].length)) throw new Error('Use unique, equally padded numeric prefixes for slide filenames.');
    names.sort();
    const roster = z.record(z.string(), StableIdSchema).parse(JSON.parse((await readFile(project, node_path.join(project, 'craft-slides.json'), 65536)).toString('utf8')));
    const ids = names.map((name)=>assertSafeSegment(roster[name] ?? '', 'slideId'));
    if (new Set(ids).size !== names.length) throw new Error('craft-slides.json must give every source page a unique stable ID.');
    const { pythonPath, skillPath } = await getPptMasterRuntime();
    const skill = node_path.dirname(skillPath);
    const stage = await promises.mkdtemp(node_path.join(await promises.realpath(node_os.tmpdir()), 'craft-ppt-master-'));
    const snapshot = randomUUID();
    const destination = node_path.join(artifactDirPath(options.baseDir, 'slides', options.artifactId), 'ppt-master', snapshot);
    try {
        const { aspectRatio, notes } = await copyPptMasterSources(project, stage, names, frame);
        const slides = names.map((name, index)=>({
                slideId: ids[index],
                sourceFile: node_path.posix.join('svg_output', name),
                notes: notes.get(name) ?? '',
                layout: 0 === index ? 'cover' : 'blank',
                blocks: []
            }));
        if (!options.previewOnly) await validatePptMasterSource(pythonPath, skill, stage);
        await python(pythonPath, [
            node_path.join(skill, "scripts", 'finalize_svg.py'),
            stage,
            '-q'
        ]);
        const pptxPath = options.exportPptx ? node_path.join(destination, 'deck.pptx') : void 0;
        if (pptxPath) {
            const bytes = await compilePptMasterSource(pythonPath, skill, stage, slides.some((slide)=>slide.notes), options.nativeChartsAndTables);
            await promises.mkdir(destination, {
                recursive: true
            });
            await promises.writeFile(pptxPath, bytes);
        }
        const source = node_path.join(destination, 'source');
        await promises.mkdir(source, {
            recursive: true
        });
        for (const dirName of [
            'svg_output',
            'notes',
            'images',
            'icons',
            'validation'
        ]){
            const from = node_path.join(stage, dirName);
            if (await promises.stat(from).then((stat)=>stat.isDirectory(), ()=>false)) await promises.cp(from, node_path.join(source, dirName), {
                recursive: true
            });
        }
        for (const [index, name] of names.entries()){
            const preview = await readFile(stage, node_path.join(stage, 'svg_final', name), SVG_LIMIT);
            await promises.writeFile(node_path.join(destination, ids[index] + '.svg'), preview);
        }
        const assetBase = [
            CRAFT_PPT_MASTER_ASSET_PATH,
            ...[
                options.sessionId,
                options.artifactId,
                snapshot
            ].map(encodeURIComponent)
        ].join('/');
        const payload = SlidesPayloadSchema.parse({
            kind: 'slides',
            aspectRatio,
            slides,
            pptMaster: {
                projectDir: node_path.relative(workspace, project) || '.',
                assetBase,
                snapshot,
                templateId,
                exportReady: options.exportPptx,
                nativeChartsAndTables: options.nativeChartsAndTables
            }
        });
        return {
            payload,
            pptxPath,
            cleanup: ()=>promises.rm(destination, {
                    recursive: true,
                    force: true
                })
        };
    } catch (error) {
        await promises.rm(destination, {
            recursive: true,
            force: true
        });
        throw error;
    } finally{
        await promises.rm(stage, {
            recursive: true,
            force: true
        });
    }
}
const pendingExports = new Map();
async function preparePptMasterExport(baseDir, artifactId, payload) {
    const { pptMaster } = payload;
    if (!pptMaster) throw new Error('The artifact does not use ppt-master.');
    const root = await promises.realpath(baseDir);
    const destination = node_path.join(artifactDirPath(root, 'slides', artifactId), 'ppt-master', assertSafeSegment(pptMaster.snapshot));
    if (await promises.realpath(destination) !== destination) throw new Error('Invalid ppt-master snapshot directory.');
    let pending = pendingExports.get(destination);
    if (!pending) {
        pending = exportSnapshot(destination, payload.slides, pptMaster.nativeChartsAndTables).finally(()=>pendingExports.delete(destination));
        pendingExports.set(destination, pending);
    }
    await pending;
}
async function exportSnapshot(destination, slides, nativeChartsAndTables) {
    const deckPath = node_path.join(destination, 'deck.pptx');
    try {
        const deck = await promises.lstat(deckPath);
        if (!deck.isFile() || deck.size > DECK_LIMIT) throw new Error('Invalid published PPTX file.');
        return;
    } catch (error) {
        if ('ENOENT' !== error.code) throw error;
    }
    const source = node_path.join(destination, 'source');
    try {
        if (await promises.realpath(source) !== source) throw new Error('Invalid ppt-master source directory.');
    } catch (error) {
        if ('ENOENT' !== error.code) throw error;
        throw new Error('此版本未保存导出所需的源文件，请重新发布后再导出。');
    }
    const names = slides.map((slide)=>node_path.posix.basename(slide.sourceFile ?? ''));
    if (!names.length || names.some((name)=>!PAGE_NAME.test(name))) throw new Error('Invalid ppt-master snapshot pages.');
    const { pythonPath, skillPath } = await getPptMasterRuntime();
    const skill = node_path.dirname(skillPath);
    const stage = await promises.mkdtemp(node_path.join(await promises.realpath(node_os.tmpdir()), 'craft-ppt-export-'));
    const temporaryDeck = node_path.join(destination, 'deck-' + randomUUID() + '.tmp');
    try {
        const { notes } = await copyPptMasterSources(source, stage, names);
        const report = await readOptional(source, node_path.join(source, QUALITY_REPORT), SVG_LIMIT);
        if (report) {
            await promises.mkdir(node_path.join(stage, 'validation'));
            await promises.writeFile(node_path.join(stage, QUALITY_REPORT), report);
        } else await validatePptMasterSource(pythonPath, skill, stage);
        const bytes = await compilePptMasterSource(pythonPath, skill, stage, [
            ...notes.values()
        ].some(Boolean), nativeChartsAndTables);
        await promises.writeFile(temporaryDeck, bytes, {
            flag: 'wx'
        });
        await promises.rename(temporaryDeck, deckPath);
    } finally{
        await Promise.all([
            promises.rm(stage, {
                recursive: true,
                force: true
            }),
            promises.rm(temporaryDeck, {
                force: true
            })
        ]);
    }
}
async function readPptMasterAsset(baseDir, artifactId, snapshot, file) {
    const root = await promises.realpath(baseDir);
    const assetRoot = node_path.join(artifactDirPath(root, 'slides', artifactId), 'ppt-master', assertSafeSegment(snapshot));
    if ('deck.pptx' !== file) assertSafeSegment(file.slice(0, -4), 'slideId');
    return readFile(root, node_path.join(assetRoot, file), 'deck.pptx' === file ? DECK_LIMIT : SVG_LIMIT);
}
const COMMENT_REPLY_ITEM = {
    type: 'object',
    additionalProperties: false,
    properties: {
        commentId: {
            type: 'string',
            required: true
        },
        reply: {
            type: 'string',
            required: true,
            description: 'What was changed or the answer to the comment.'
        }
    }
};
const COMMENT_REPLIES = {
    type: 'array',
    items: {
        ...COMMENT_REPLY_ITEM,
        properties: {
            ...COMMENT_REPLY_ITEM.properties,
            resolve: {
                type: 'boolean',
                description: 'Defaults to true. Set false if the thread needs a human reply.'
            }
        }
    }
};
function summarizeArtifactMeta(artifact, warnings = []) {
    const openComments = artifact.comments.filter((c)=>'open' === c.status).length;
    let itemCount = 0;
    itemCount = 'slides' === artifact.payload.kind ? artifact.payload.slides.length : 'document' === artifact.payload.kind ? Math.max(1, artifact.payload.markdown.split(/\r?\n/).length) : 1;
    return {
        artifactId: artifact.id,
        kind: artifact.payload.kind,
        title: artifact.title,
        rev: artifact.rev,
        itemCount,
        openComments,
        warningCount: warnings.length + artifact.diagnostics.runtimeIssues.length
    };
}
function formatWarningsText(warnings) {
    if (0 === warnings.length) return '';
    return '\n[Diagnostics]\n' + warnings.map((w)=>`- [${w.severity.toUpperCase()} ${w.code}] ${w.location ?? ''}: ${w.message}`).join('\n');
}
const sourceKinds = {
    html: {
        name: 'index.html',
        draft: 'draft.html',
        extensions: [
            '.html',
            '.htm'
        ],
        tool: 'artifact_update_html',
        guide: 'Write a self-contained HTML page with inline CSS/JS. Use stable IDs on controls and data-art-id on significant elements. Optional controls use data-craft-tweaks.'
    },
    slides: {
        name: 'deck.xml',
        draft: 'draft.deck.xml',
        extensions: [
            '.xml'
        ],
        tool: 'artifact_patch_slides',
        guide: 'Write <deck> with stable <slide id="..." layout="..."> IDs and <notes> for speaker notes. Use cover, fact, two-cols, code, quote or end as needed. Keep each slide focused. Use <col> for two-cols and CDATA for Mermaid or code.'
    }
};
function isSourceKind(kind) {
    return Object.hasOwn(sourceKinds, kind);
}
function sourcePaths(store, kind, artifactId) {
    const dir = artifactDirPath(store.baseDir, kind, artifactId);
    return {
        sourcePath: node_path.join(dir, sourceKinds[kind].name),
        draftPath: node_path.join(dir, sourceKinds[kind].draft)
    };
}
async function readSource(store, kind, filename) {
    const source = await readArtifactSource(filename, store.workspaceDir, store.baseDir, sourceKinds[kind].extensions);
    if (!source.trim()) throw new Error('sourceFile is empty.');
    return 'slides' === kind ? validateArtifactXml(source, filename, 'deck') : source;
}
const CreateArgsSchema = z.object({
    id: z.string().optional(),
    title: z.string().min(1),
    kind: z["enum"](ACTIVE_ARTIFACT_KINDS).optional(),
    payload: z.unknown().optional(),
    sourceFile: z.string().min(1).optional(),
    markdown: z.string().optional()
});
const InlineCreatePayloadSchema = z.object({
    kind: z.string().optional()
}).passthrough();
const ActivePayloadSchema = ArtifactPayloadSchema.refine((payload)=>isActiveArtifactKind(payload.kind), 'Artifact kind is paused.');
const PatchSlidesArgsSchema = z.object({
    artifactId: z.string().min(1),
    ops: z.array(SlidePatchOpSchema).min(1).optional(),
    sourceFile: z.string().min(1).optional(),
    replyToComments: z.array(CommentReplyInputSchema).optional(),
    snapshotRev: z.number().int().optional(),
    overwriteReason: z.string().optional()
}).refine((input)=>Boolean(input.ops) !== Boolean(input.sourceFile), 'Provide either ops or sourceFile.').refine((input)=>!input.sourceFile || void 0 !== input.snapshotRev, 'sourceFile requires snapshotRev.');
const UpdateHtmlArgsSchema = z.object({
    artifactId: z.string().min(1),
    html: z.string().min(1).optional(),
    sourceFile: z.string().min(1).optional(),
    replyToComments: z.array(CommentReplyInputSchema).optional(),
    snapshotRev: z.number().int().optional()
}).refine((input)=>Boolean(input.html) !== Boolean(input.sourceFile), 'Provide either html or sourceFile.').refine((input)=>!input.sourceFile || void 0 !== input.snapshotRev, 'sourceFile requires snapshotRev.');
const PatchDocArgsSchema = z.object({
    artifactId: z.string().min(1),
    markdown: z.string().optional(),
    sourceFile: z.string().min(1).optional(),
    snapshotRev: z.number().int().optional()
}).refine((input)=>void 0 !== input.markdown !== Boolean(input.sourceFile), 'Provide either markdown or sourceFile.').refine((input)=>!input.sourceFile || void 0 !== input.snapshotRev, 'sourceFile requires snapshotRev.');
const ResolveCommentsArgsSchema = z.object({
    artifactId: z.string().min(1),
    snapshotRev: z.number().int().optional(),
    resolutions: z.array(z.object({
        commentId: z.string(),
        reply: z.string()
    })).min(1)
});
function registerCraftTools(ctx, resolveStore) {
    const toolsRuntime = ctx.tools;
    if (!toolsRuntime?.register) return;
    const toolDefs = [
        defineTool({
            name: 'artifact_create',
            description: 'Create a Craft artifact and render its card. Documents are native Markdown previews. Pass markdown directly for a document, or omit it to create a starter document.',
            parameters: {
                id: {
                    type: 'string',
                    description: 'Optional lowercase kebab-case slug id'
                },
                title: {
                    type: 'string',
                    required: true,
                    description: 'Human-readable artifact title'
                },
                kind: {
                    type: 'string',
                    enum: ACTIVE_ARTIFACT_KINDS,
                    description: 'Artifact type. Set this when creating an artifact.'
                },
                payload: {
                    oneOf: [
                        {
                            type: 'object',
                            additionalProperties: true
                        },
                        {
                            type: 'string'
                        }
                    ],
                    description: 'Optional legacy inline content as an object or a JSON-encoded object. Omit for drafts and file-based creation.'
                },
                sourceFile: {
                    type: 'string',
                    description: 'A saved Markdown, index.html, or deck.xml file inside the workspace. Supply this when the native source already exists.'
                },
                markdown: {
                    type: 'string',
                    description: 'Native Markdown content for a document. The document is preview-only.'
                }
            },
            output: {
                schema: {
                    type: 'object',
                    additionalProperties: true
                },
                render: (args, value)=>{
                    const v = value;
                    const paths = v.markdownPath ? `\nPublished Markdown: ${v.markdownPath}` : v.sourcePath ? `\nPublished source: ${v.sourcePath}` : '';
                    const draftSteps = v.guide && v.draftPath && isSourceKind(v.kind) ? `\nUse DSH write with file_path=${JSON.stringify(v.draftPath)} and the draft source as content.\nThen call ${sourceKinds[v.kind].tool}(${JSON.stringify({
                        artifactId: v.artifactId,
                        sourceFile: v.draftPath,
                        snapshotRev: v.rev
                    })}).` : '';
                    return [
                        {
                            type: 'text',
                            text: `Created ${v.kind} artifact "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${paths}${draftSteps}${v.guide ? '\n\n' + v.guide : ''}${formatWarningsText(v.warnings ?? [])}`
                        }
                    ];
                },
                presentationMeta: (_args, value)=>value
            },
            async execute (args, exec) {
                const parsed = CreateArgsSchema.parse(args);
                let payload = parsed.payload;
                if ('string' == typeof payload) try {
                    payload = JSON.parse(payload);
                } catch  {
                    throw new Error('payload must be an object or its JSON encoding. For a draft, pass kind and title directly.');
                }
                const inline = void 0 === payload ? {} : InlineCreatePayloadSchema.parse(payload);
                if (parsed.kind && void 0 !== inline.kind && parsed.kind !== inline.kind) throw new Error('kind and payload.kind must match when both are provided.');
                const artifactKind = parsed.kind ?? inline.kind;
                if (!artifactKind) throw new Error('Set kind to html, slides, or document.');
                const input = {
                    ...inline,
                    kind: artifactKind
                };
                if (void 0 !== input.pptMaster) throw new Error('Use artifact_ppt_master to publish ppt-master slides.');
                const store = await resolveStore(exec);
                if ('document' === artifactKind) input.markdown = parsed.sourceFile ? await readMarkdownSource(parsed.sourceFile, store.workspaceDir, store.baseDir) : parsed.markdown ?? ('string' == typeof input.markdown ? input.markdown : `# ${parsed.title}\n`);
                const kind = 'string' == typeof input.kind && isSourceKind(input.kind) ? input.kind : void 0;
                if (parsed.sourceFile && 'document' !== artifactKind && !kind) throw new Error('sourceFile is for Markdown, HTML, or slides.');
                let starter = false;
                if (kind) {
                    const content = 'slides' === kind ? input.xml ?? input.slides : input.html;
                    if (parsed.sourceFile && void 0 !== content) throw new Error('Provide either sourceFile or inline content.');
                    if (parsed.sourceFile) {
                        const source = await readSource(store, kind, parsed.sourceFile);
                        if ('slides' === kind) input.xml = source;
                        else if ('html' === kind) input.html = source;
                    } else if (void 0 === content) {
                        starter = true;
                        if ('slides' === kind) input.xml = `<deck title="${parsed.title.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"><slide id="cover" layout="cover"><h1>${parsed.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</h1></slide></deck>`;
                        else if ('html' === kind) input.html = `<!doctype html><meta charset="utf-8"><title>${parsed.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</title><main><h1>${parsed.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</h1></main>`;
                    }
                }
                const sessionId = exec.agent?.id ?? 'default';
                const { artifact, warnings } = await store.create({
                    id: parsed.id,
                    sessionId,
                    title: parsed.title,
                    payload: ActivePayloadSchema.parse(input)
                });
                return {
                    ...summarizeArtifactMeta(artifact, warnings),
                    ...'document' === artifact.payload.kind ? {
                        markdownPath: store.documentPaths(artifact.id).markdownPath
                    } : {},
                    ...kind ? sourcePaths(store, kind, artifact.id) : {},
                    ...kind && starter ? {
                        guide: sourceKinds[kind].guide
                    } : {},
                    warnings
                };
            }
        }),
        defineTool({
            name: 'artifact_get',
            description: 'Read Artifact state and snapshotRev. Use view: "feedback" for pending comments, user edits, native source paths, and relevant document blocks.',
            parameters: {
                artifactId: {
                    type: 'string',
                    required: true,
                    description: 'Artifact ID to inspect'
                },
                view: {
                    type: 'string',
                    enum: [
                        'full',
                        'feedback'
                    ],
                    description: 'Use feedback for comments and source paths. Full returns the entire artifact.'
                },
                ackHumanChanges: {
                    type: 'boolean',
                    description: 'Mark unread human edits and comments as read (default true)'
                }
            },
            output: {
                schema: {
                    type: 'object',
                    additionalProperties: true
                },
                render: (_args, value)=>[
                        {
                            type: 'text',
                            text: JSON.stringify(value, null, 2)
                        }
                    ],
                presentationMeta: (_args, value)=>{
                    const { artifact, artifactId, title, kind, rev } = value;
                    return artifact ? summarizeArtifactMeta(artifact) : {
                        artifactId,
                        title,
                        kind,
                        rev
                    };
                }
            },
            async execute (args, exec) {
                const artifactId = z.string().min(1).parse(args.artifactId);
                const ack = 'boolean' == typeof args.ackHumanChanges ? args.ackHumanChanges : true;
                const store = await resolveStore(exec);
                const { payload } = await store.require(artifactId);
                if (!isActiveArtifactKind(payload.kind)) throw new Error('Artifact kind is paused.');
                const res = await store.getForAgent(artifactId, ack);
                const kind = res.artifact.payload.kind;
                const pptMaster = 'slides' === res.artifact.payload.kind && res.artifact.payload.pptMaster;
                const paths = pptMaster && 'slides' === res.artifact.payload.kind ? {
                    projectDir: node_path.resolve(store.workspaceDir, pptMaster.projectDir),
                    pages: res.artifact.payload.slides.map((s)=>({
                            slideId: s.slideId,
                            sourcePath: node_path.resolve(store.workspaceDir, pptMaster.projectDir, s.sourceFile)
                        }))
                } : 'document' === kind ? store.documentPaths(artifactId) : isSourceKind(kind) ? sourcePaths(store, kind, artifactId) : {};
                if ('feedback' === args.view) return JSON.parse(JSON.stringify({
                    ...summarizeArtifactMeta(res.artifact),
                    snapshotRev: res.snapshotRev,
                    unconsumedHumanChanges: res.unconsumedHumanChanges,
                    ...paths,
                    comments: res.artifact.comments.filter((c)=>'open' === c.status && 'agent' === c.waitingOn),
                    diagnostics: [
                        ...res.artifact.diagnostics.staticIssues,
                        ...res.artifact.diagnostics.runtimeIssues
                    ]
                }));
                return JSON.parse(JSON.stringify({
                    ...res,
                    ...paths
                }));
            }
        }),
        defineTool({
            name: 'artifact_ppt_master',
            description: 'For a new Craft Quick Generate deck, start with title. This returns an initialized project and a cover draft. Publish saved SVG pages with projectDir, or request specific upstream references with references.',
            parameters: {
                projectDir: {
                    type: 'string',
                    description: 'Workspace project directory containing svg_output and craft-slides.json.'
                },
                title: {
                    type: 'string',
                    description: 'Deck title. Without projectDir, initializes a new project and returns the cover draft and preview call.'
                },
                aspectRatio: {
                    type: 'string',
                    enum: [
                        '16:9',
                        '4:3'
                    ],
                    description: 'Canvas for a new project, defaults to 16:9.'
                },
                templateId: {
                    type: 'string',
                    enum: PPT_TEMPLATE_IDS,
                    description: 'Built-in 16:9 template for a new project. ' + PPT_TEMPLATE_IDS.map((id)=>id + ' = ' + PPT_TEMPLATES[id].name).join(', ')
                },
                references: {
                    type: 'array',
                    items: {
                        type: 'string',
                        enum: PPT_MASTER_REFERENCE_TOPICS
                    },
                    description: 'Return official authoring docs for these page types in one call.'
                },
                artifactId: {
                    type: 'string',
                    description: 'Existing ppt-master artifact to republish.'
                },
                snapshotRev: {
                    type: 'integer',
                    description: 'Latest artifact revision. Required when republishing.'
                },
                previewOnly: {
                    type: 'boolean',
                    description: 'Preview all saved pages on the same artifact after each new page. Skips final validation and PPTX compilation.'
                },
                exportPptx: {
                    type: 'boolean',
                    description: 'Also build a PPTX now when the user requests the file. Defaults to false.'
                },
                nativeChartsAndTables: {
                    type: 'boolean',
                    description: 'Export marked charts and tables as native PowerPoint objects.'
                },
                replyToComments: COMMENT_REPLIES
            },
            output: {
                schema: {
                    type: 'object',
                    additionalProperties: true
                },
                render: (_args, value)=>{
                    const { referenceText, templateSpecText, ...summary } = value;
                    return [
                        {
                            type: 'text',
                            text: JSON.stringify(summary, null, 2)
                        },
                        ...'string' == typeof templateSpecText ? [
                            {
                                type: 'text',
                                text: templateSpecText
                            }
                        ] : [],
                        ...'string' == typeof referenceText ? [
                            {
                                type: 'text',
                                text: referenceText
                            }
                        ] : []
                    ];
                },
                presentationMeta: (_args, value)=>'string' == typeof value.artifactId ? value : null
            },
            async execute (args, exec) {
                const input = z.object({
                    projectDir: z.string().min(1).optional(),
                    title: z.string().min(1).optional(),
                    aspectRatio: z["enum"]([
                        '16:9',
                        '4:3'
                    ]).default('16:9'),
                    templateId: z["enum"](PPT_TEMPLATE_IDS).optional(),
                    references: z.array(z["enum"](PPT_MASTER_REFERENCE_TOPICS)).optional(),
                    artifactId: z.string().min(1).optional(),
                    snapshotRev: z.number().int().optional(),
                    previewOnly: z.boolean().default(false),
                    exportPptx: z.boolean().default(false),
                    nativeChartsAndTables: z.boolean().optional(),
                    replyToComments: z.array(CommentReplyInputSchema).optional()
                }).parse(args);
                if (!input.projectDir) {
                    const retainedChartExport = input.nativeChartsAndTables ?? false;
                    const referenceText = input.references?.length ? await loadPptMasterReferences(input.references) : void 0;
                    if (!input.title) return {
                        ...await getPptMasterRuntime(),
                        guide: PPT_MASTER_GUIDE,
                        ...referenceText ? {
                            referenceText
                        } : {}
                    };
                    const store = await resolveStore(exec);
                    const project = await preparePptMasterProject(store.workspaceDir, input.title, input.aspectRatio, input.templateId);
                    return {
                        ...project,
                        guide: PPT_MASTER_GUIDE,
                        ...input.templateId ? {
                            templateGuide: 'Use the template instructions included in this result. Write 1280×720 SVG pages with transparent backgrounds and slide-local content. Craft applies the shared background and accent when publishing, including the PowerPoint master and blank layout.'
                        } : {},
                        coverPublishArgs: {
                            projectDir: project.projectDir,
                            title: input.title,
                            previewOnly: true,
                            nativeChartsAndTables: retainedChartExport
                        },
                        ...referenceText ? {
                            referenceText
                        } : {}
                    };
                }
                if (input.templateId) throw new Error('Select the template when initializing a project with title.');
                const store = await resolveStore(exec);
                const current = input.artifactId ? await store.require(input.artifactId) : void 0;
                const currentPptMaster = current?.payload.kind === 'slides' ? current.payload.pptMaster : void 0;
                if (current && !currentPptMaster) throw new Error('The artifact does not use ppt-master.');
                if (current && current.rev !== input.snapshotRev) throw new Error('Artifact changed. Read the latest snapshotRev with artifact_get.');
                if (!current && !input.title) throw new Error('Provide a title for a new artifact.');
                if (input.previewOnly && (input.exportPptx || input.replyToComments?.length)) throw new Error('Publish with final validation to export a PPTX or reply to comments.');
                const id = current?.id ?? 'art_' + randomUUID().replace(/-/g, '').slice(0, 12);
                const sessionId = current?.sessionId ?? exec.agent?.id ?? 'default';
                const staged = await stagePptMasterDeck({
                    ...input,
                    projectDir: input.projectDir,
                    workspaceDir: store.workspaceDir,
                    baseDir: store.baseDir,
                    artifactId: id,
                    sessionId,
                    previousTemplate: currentPptMaster ? {
                        id: currentPptMaster.templateId
                    } : void 0,
                    nativeChartsAndTables: input.nativeChartsAndTables ?? currentPptMaster?.nativeChartsAndTables ?? false
                });
                try {
                    const { artifact, warnings } = current ? await store.patchSlides({
                        artifactId: id,
                        snapshotRev: input.snapshotRev,
                        pptMasterDeck: staged.payload,
                        replyToComments: input.replyToComments
                    }) : await store.create({
                        id,
                        sessionId,
                        title: input.title,
                        payload: staged.payload
                    });
                    const pptMaster = staged.payload.pptMaster;
                    const publishArgs = {
                        projectDir: input.projectDir,
                        artifactId: id,
                        snapshotRev: artifact.rev,
                        nativeChartsAndTables: pptMaster.nativeChartsAndTables
                    };
                    return {
                        ...summarizeArtifactMeta(artifact, warnings),
                        warnings,
                        exportReady: pptMaster.exportReady,
                        ...pptMaster.templateId ? {
                            templateId: pptMaster.templateId
                        } : {},
                        ...staged.pptxPath ? {
                            pptxPath: staged.pptxPath,
                            downloadPath: pptMaster.assetBase + '/deck.pptx'
                        } : {},
                        ...input.previewOnly ? {
                            previewArgs: {
                                ...publishArgs,
                                previewOnly: true
                            },
                            publishArgs
                        } : {}
                    };
                } catch (error) {
                    await staged.cleanup();
                    throw error;
                }
            }
        }),
        defineTool({
            name: 'artifact_patch_slides',
            description: 'Publish a saved deck.xml by sourceFile and snapshotRev, or use ops for a small incremental slide edit.',
            parameters: {
                artifactId: {
                    type: 'string',
                    required: true
                },
                ops: {
                    type: 'array',
                    items: {
                        type: 'json'
                    }
                },
                sourceFile: {
                    type: 'string',
                    description: 'Saved deck.xml or draft.deck.xml. Requires snapshotRev.'
                },
                replyToComments: COMMENT_REPLIES,
                snapshotRev: {
                    type: 'integer',
                    description: 'snapshotRev obtained from artifact_get'
                },
                overwriteReason: {
                    type: 'string',
                    description: 'Explicit reason if overwriting unconsumed human edits'
                }
            },
            output: {
                schema: {
                    type: 'object',
                    additionalProperties: true
                },
                render: (_args, value)=>{
                    const v = value;
                    return [
                        {
                            type: 'text',
                            text: `Patched slides "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}`
                        }
                    ];
                },
                presentationMeta: (_args, value)=>value
            },
            async execute (args, exec) {
                const parsed = PatchSlidesArgsSchema.parse(args);
                const store = await resolveStore(exec);
                const { sourceFile, ...patch } = parsed;
                const xml = sourceFile ? await readSource(store, 'slides', sourceFile) : void 0;
                const { artifact, warnings } = await store.patchSlides({
                    ...patch,
                    xml
                });
                return {
                    ...summarizeArtifactMeta(artifact, warnings),
                    warnings
                };
            }
        }),
        defineTool({
            name: 'artifact_update_html',
            description: 'Update an HTML Bench while preserving comments, controlState, and valid tweakValues.',
            parameters: {
                artifactId: {
                    type: 'string',
                    required: true
                },
                html: {
                    type: 'string',
                    description: 'Inline HTML for small pages.'
                },
                sourceFile: {
                    type: 'string',
                    description: 'Saved index.html or draft.html. Requires snapshotRev.'
                },
                replyToComments: COMMENT_REPLIES,
                snapshotRev: {
                    type: 'integer'
                }
            },
            output: {
                schema: {
                    type: 'object',
                    additionalProperties: true
                },
                render: (_args, value)=>{
                    const v = value;
                    return [
                        {
                            type: 'text',
                            text: `Updated HTML for "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}`
                        }
                    ];
                },
                presentationMeta: (_args, value)=>value
            },
            async execute (args, exec) {
                const parsed = UpdateHtmlArgsSchema.parse(args);
                const store = await resolveStore(exec);
                if ('html' !== (await store.require(parsed.artifactId)).payload.kind) throw new Error('Expected an HTML Bench artifact.');
                const { sourceFile, ...patch } = parsed;
                const html = sourceFile ? await readSource(store, 'html', sourceFile) : patch.html;
                const { artifact, warnings } = await store.updateHtml({
                    ...patch,
                    html
                });
                return {
                    ...summarizeArtifactMeta(artifact, warnings),
                    warnings
                };
            }
        }),
        defineTool({
            name: 'artifact_patch_doc',
            description: "Replace a Document's complete Markdown source. Use markdown for inline content or sourceFile for a saved .md file. Documents are preview-only.",
            parameters: {
                artifactId: {
                    type: 'string',
                    required: true
                },
                markdown: {
                    type: 'string',
                    description: 'Complete Markdown document content.'
                },
                sourceFile: {
                    type: 'string',
                    description: 'Saved .md file inside the workspace or Craft artifact directory. Requires snapshotRev.'
                },
                snapshotRev: {
                    type: 'integer'
                }
            },
            output: {
                schema: {
                    type: 'object',
                    additionalProperties: true
                },
                render: (_args, value)=>{
                    const v = value;
                    return [
                        {
                            type: 'text',
                            text: `Updated Markdown document "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}`
                        }
                    ];
                },
                presentationMeta: (_args, value)=>value
            },
            async execute (args, exec) {
                const parsed = PatchDocArgsSchema.parse(args);
                const hasInline = void 0 !== parsed.markdown;
                if (hasInline === Boolean(parsed.sourceFile)) throw new Error('Provide either markdown or sourceFile.');
                if (parsed.sourceFile && void 0 === parsed.snapshotRev) throw new Error('sourceFile requires snapshotRev.');
                const store = await resolveStore(exec);
                const markdown = parsed.sourceFile ? await readMarkdownSource(parsed.sourceFile, store.workspaceDir, store.baseDir) : parsed.markdown;
                const { artifact, warnings } = await store.patchDoc({
                    artifactId: parsed.artifactId,
                    markdown,
                    snapshotRev: parsed.snapshotRev
                });
                return {
                    ...summarizeArtifactMeta(artifact, warnings),
                    markdownPath: store.documentPaths(artifact.id).markdownPath,
                    warnings
                };
            }
        }),
        defineTool({
            name: 'artifact_resolve_comments',
            description: 'Resolve open comments with Agent replies. Refuses if unread human follow-ups arrived after snapshotRev.',
            parameters: {
                artifactId: {
                    type: 'string',
                    required: true
                },
                snapshotRev: {
                    type: 'integer'
                },
                resolutions: {
                    type: 'array',
                    required: true,
                    items: COMMENT_REPLY_ITEM
                }
            },
            output: {
                schema: {
                    type: 'object',
                    additionalProperties: true
                },
                render: (_args, value)=>{
                    const v = value;
                    return [
                        {
                            type: 'text',
                            text: `Resolved comments on "${v.artifactId}" (rev: ${v.rev}, remaining open: ${v.openComments}).`
                        }
                    ];
                },
                presentationMeta: (_args, value)=>value
            },
            async execute (args, exec) {
                const parsed = ResolveCommentsArgsSchema.parse(args);
                const store = await resolveStore(exec);
                if (!isActiveArtifactKind((await store.require(parsed.artifactId)).payload.kind)) throw new Error('Artifact kind is paused.');
                const artifact = await store.resolveComments(parsed);
                return summarizeArtifactMeta(artifact);
            }
        })
    ];
    for (const toolDef of toolDefs)ctx.effect(()=>toolsRuntime.register(toolDef));
}
const host_name = 'dsh-craft';
const inject = [
    'connection'
];
const Config = schemastery.object({
    artifactsDir: schemastery.string().default('.dsh-artifacts')
});
const CRAFT_SERVICE = 'dshCraftService';
function host_getOptionalService(ctx, serviceName) {
    const getter = ctx;
    try {
        return getter.get?.(serviceName) ?? getter.root?.get?.(serviceName);
    } catch  {
        return;
    }
}
function createCraftService(ctx, artifactsDir = '.dsh-artifacts') {
    const stores = new Map();
    const globalListeners = new Set();
    const getStoreForWorkspace = (workspaceRoot)=>{
        const key = workspaceRoot || process.cwd();
        let store = stores.get(key);
        if (!store) {
            store = new ArtifactStore(key, artifactsDir);
            store.onUpdate((artifact)=>{
                ctx.emit?.('craft/updated', artifact);
                for (const l of globalListeners)l(artifact);
            });
            stores.set(key, store);
        }
        return store;
    };
    const resolveWorkspaceForSession = async (sessionId, agent)=>{
        const sid = sessionId ?? agent?.id;
        const liveAgent = agent ?? (sid ? host_getOptionalService(ctx, 'agents')?.get?.(sid) : void 0);
        const wd = host_getOptionalService(ctx, 'workingDirectory');
        if (liveAgent && wd?.ensure) try {
            const dir = await wd.ensure(liveAgent);
            if (dir) return dir;
        } catch  {}
        if (sid) {
            const sessions = host_getOptionalService(ctx, 'sessions');
            const rec = sessions?.get?.(sid);
            const cwd = rec?.meta?.cwd ?? rec?.cwd;
            if (cwd) return cwd;
        }
        return process.cwd();
    };
    return {
        artifactsDir,
        getStoreForWorkspace,
        async resolveStoreForSession (sessionId, agent) {
            const ws = await resolveWorkspaceForSession(sessionId, agent);
            return getStoreForWorkspace(ws);
        },
        async resolveStoreForArtifact (artifact) {
            const candidates = new Set(stores.values());
            candidates.add(getStoreForWorkspace(process.cwd()));
            for (const store of candidates){
                const current = await store.read(artifact.id);
                if (current?.sessionId === artifact.sessionId && current.updatedAt === artifact.updatedAt) return store;
            }
        },
        async listAllArtifacts () {
            const seenStores = new Set(stores.values());
            seenStores.add(getStoreForWorkspace(process.cwd()));
            const sessionsSvc = host_getOptionalService(ctx, 'sessions');
            const sessionRecords = sessionsSvc?.list?.() ?? (sessionsSvc?.values ? Array.from(sessionsSvc.values()) : []);
            for (const rec of sessionRecords){
                const cwd = rec?.meta?.cwd ?? rec?.cwd;
                if (cwd) seenStores.add(getStoreForWorkspace(cwd));
            }
            const deduped = new Map();
            for (const store of seenStores){
                const items = await store.listBySession(void 0);
                for (const item of items){
                    const prev = deduped.get(item.id);
                    if (!prev || item.updatedAt > prev.updatedAt) deduped.set(item.id, item);
                }
            }
            return Array.from(deduped.values()).sort((a, b)=>b.updatedAt.localeCompare(a.updatedAt));
        },
        onArtifactUpdated (listener) {
            globalListeners.add(listener);
            return ()=>globalListeners.delete(listener);
        }
    };
}
async function readDocumdViewerAsset(relativePath) {
    const here = node_path.dirname(fileURLToPath(import.meta.url));
    const packageRoot = (()=>{
        try {
            return node_path.dirname(createRequire(import.meta.url).resolve('@markdown-viewer/documd/package.json'));
        } catch  {
            return;
        }
    })();
    const candidates = [
        node_path.resolve(here, '../../documd-viewer', relativePath),
        node_path.resolve(here, '../documd-viewer', relativePath),
        node_path.resolve(process.cwd(), 'documd-viewer', relativePath),
        ...packageRoot ? [
            node_path.resolve(packageRoot, relativePath)
        ] : [],
        node_path.resolve(here, '../../node_modules/@markdown-viewer/documd', relativePath),
        node_path.resolve(here, '../../../node_modules/@markdown-viewer/documd', relativePath),
        node_path.resolve(process.cwd(), 'node_modules/@markdown-viewer/documd', relativePath)
    ];
    for (const filePath of candidates)try {
        return await promises.readFile(filePath);
    } catch  {}
    throw new Error(`docu.md asset not found: ${relativePath}`);
}
function documdContentType(relativePath) {
    const ext = node_path.extname(relativePath).toLowerCase();
    return ({
        '.html': 'text/html; charset=utf-8',
        '.js': "text/javascript; charset=utf-8",
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.woff': 'font/woff',
        '.woff2': 'font/woff2',
        '.ttf': 'font/ttf',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg'
    })[ext] ?? 'application/octet-stream';
}
function isWithinDirectory(root, target) {
    const relative = node_path.relative(node_path.resolve(root), node_path.resolve(target));
    return '' === relative || !relative.startsWith(`..${node_path.sep}`) && !node_path.isAbsolute(relative);
}
function makeRpcHandler(ctx, service) {
    return async (endpoint, rawPayload)=>{
        const payload = rawPayload ?? {};
        const sessionId = 'string' == typeof payload.sessionId && payload.sessionId.trim() ? payload.sessionId : void 0;
        try {
            if ('list' === endpoint && (true === payload.all || !sessionId)) {
                const artifacts = (await service.listAllArtifacts()).filter((item)=>isActiveArtifactKind(item.payload.kind));
                return {
                    status: 'ok',
                    data: {
                        artifacts
                    }
                };
            }
            const store = await service.resolveStoreForSession(sessionId);
            if ('get' === endpoint) {
                const artifactId = String(payload.artifactId ?? '');
                const artifact = sessionId ? await store.require(artifactId) : await store.read(artifactId) ?? (await service.listAllArtifacts()).find((item)=>item.id === artifactId);
                if (!artifact || !isActiveArtifactKind(artifact.payload.kind)) throw new Error(`Artifact "${artifactId}" is unavailable.`);
                return {
                    status: 'ok',
                    data: {
                        artifact
                    }
                };
            }
            if ('exportPptMaster' === endpoint) {
                if (!sessionId || 'string' != typeof payload.artifactId || 'string' != typeof payload.snapshot) throw new Error('Invalid ppt-master export request.');
                const artifact = await store.require(payload.artifactId);
                const slides = artifact.payload;
                if (artifact.sessionId !== sessionId || 'slides' !== slides.kind || slides.pptMaster?.snapshot !== payload.snapshot) throw new Error('演示版本已更新，请刷新后重新导出。');
                await preparePptMasterExport(store.baseDir, artifact.id, slides);
                const latest = await store.require(artifact.id);
                if ('slides' !== latest.payload.kind || latest.payload.pptMaster?.snapshot !== payload.snapshot) throw new Error('演示版本已更新，请刷新后重新导出。');
                return {
                    status: 'ok',
                    data: {
                        downloadPath: slides.pptMaster.assetBase + '/deck.pptx'
                    }
                };
            }
            if ('string' == typeof payload.artifactId) {
                const artifact = await store.require(payload.artifactId);
                if (!isActiveArtifactKind(artifact.payload.kind)) throw new Error('Artifact kind is paused.');
            }
            switch(endpoint){
                case 'list':
                    {
                        const artifacts = (await store.listBySession(sessionId)).filter((item)=>isActiveArtifactKind(item.payload.kind));
                        return {
                            status: 'ok',
                            data: {
                                artifacts
                            }
                        };
                    }
                case 'edit':
                    {
                        const artifact = await store.applyUserEdit(payload);
                        return {
                            status: 'ok',
                            data: {
                                artifact
                            }
                        };
                    }
                case 'comment':
                    {
                        const artifact = await store.addComment(payload);
                        return {
                            status: 'ok',
                            data: {
                                artifact
                            }
                        };
                    }
                case 'replyComment':
                    {
                        const artifact = await store.replyCommentAsUser(payload);
                        return {
                            status: 'ok',
                            data: {
                                artifact
                            }
                        };
                    }
                case 'deleteComment':
                    {
                        if ('string' != typeof payload.artifactId || 'number' != typeof payload.expectedRev || 'string' != typeof payload.commentId) throw new Error('Invalid comment deletion request.');
                        const artifact = await store.deleteComment({
                            artifactId: payload.artifactId,
                            expectedRev: payload.expectedRev,
                            commentId: payload.commentId
                        });
                        return {
                            status: 'ok',
                            data: {
                                artifact
                            }
                        };
                    }
                case 'submitFeedback':
                    {
                        const artifact = await store.applyFeedbackSubmission(payload);
                        const wake = await deliverFeedbackWake(ctx, artifact);
                        return {
                            status: 'ok',
                            data: {
                                artifact,
                                wake
                            }
                        };
                    }
                case 'reportDiagnostics':
                    {
                        const artifact = await store.reportRuntimeDiagnostics(payload);
                        return {
                            status: 'ok',
                            data: {
                                artifact
                            }
                        };
                    }
                default:
                    return {
                        status: 'error',
                        error: {
                            code: 'UNKNOWN_ENDPOINT',
                            message: `Unknown RPC endpoint: ${endpoint}`
                        }
                    };
            }
        } catch (err) {
            if (err instanceof ConflictError) return {
                status: 'error',
                error: {
                    code: err.code,
                    message: err.message,
                    latestArtifact: err.latestArtifact
                }
            };
            return {
                status: 'error',
                error: {
                    code: err?.code ?? 'INTERNAL_ERROR',
                    message: err instanceof Error ? err.message : String(err)
                }
            };
        }
    };
}
function registerHttpFallback(webCtx, rpcHandler, service) {
    const webServer = webCtx.webServer;
    if (!webServer?.register) return;
    webCtx.effect(()=>webServer.register({
            kind: 'prefix',
            path: CRAFT_PPT_MASTER_ASSET_PATH,
            handler: async (req, res)=>{
                if ('GET' !== req.method && 'HEAD' !== req.method) return void res.writeHead(405, {
                    Allow: 'GET, HEAD'
                }).end();
                const connection = host_getOptionalService(webCtx, 'connection');
                const rejection = connection?.requestRejection?.(req);
                if (void 0 !== rejection) return void res.writeHead(rejection).end();
                try {
                    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
                    const segments = pathname.slice(CRAFT_PPT_MASTER_ASSET_PATH.length + 1).split('/').map(decodeURIComponent);
                    const [sessionId, artifactId, snapshot, file] = segments;
                    if (4 !== segments.length || !sessionId || !artifactId || !snapshot || !file) throw new Error('Invalid asset path.');
                    const store = await service.resolveStoreForSession(sessionId);
                    const artifact = await store.require(artifactId);
                    const payload = artifact.payload;
                    if (artifact.sessionId !== sessionId || 'slides' !== payload.kind || payload.pptMaster?.snapshot !== snapshot) throw new Error('No published snapshot.');
                    const isDeck = 'deck.pptx' === file;
                    if (!isDeck && !payload.slides.some((slide)=>file === slide.slideId + '.svg')) throw new Error('No such asset.');
                    const bytes = await readPptMasterAsset(store.baseDir, artifactId, snapshot, file);
                    res.writeHead(200, {
                        'Content-Type': isDeck ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation' : 'image/svg+xml',
                        'Content-Length': bytes.length,
                        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
                        'X-Content-Type-Options': 'nosniff',
                        'Cache-Control': 'private, no-cache',
                        ...isDeck ? {
                            'Content-Disposition': 'attachment; filename="slides.pptx"'
                        } : {}
                    }).end('HEAD' === req.method ? void 0 : bytes);
                } catch  {
                    res.writeHead(404).end();
                }
            }
        }));
    webCtx.effect(()=>webServer.register({
            kind: 'prefix',
            path: CRAFT_RPC_CHANNEL,
            handler: async (req, res)=>{
                if ('POST' !== req.method) {
                    res.setHeader('Allow', 'POST');
                    res.writeHead(405);
                    res.end();
                    return;
                }
                const connection = host_getOptionalService(webCtx, 'connection');
                const rejection = connection?.requestRejection?.(req);
                if (void 0 !== rejection) {
                    res.writeHead(rejection);
                    res.end(401 === rejection ? 'unauthorized' : 'forbidden');
                    return;
                }
                const chunks = [];
                let total = 0;
                for await (const chunk of req){
                    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                    total += buf.length;
                    if (total > 8388608) {
                        res.writeHead(413);
                        res.end('payload too large');
                        return;
                    }
                    chunks.push(buf);
                }
                let body = {};
                try {
                    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                } catch  {
                    res.writeHead(400);
                    res.end('body is not JSON');
                    return;
                }
                const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
                const endpoint = pathname.startsWith(`${CRAFT_RPC_CHANNEL}/`) ? pathname.slice(CRAFT_RPC_CHANNEL.length + 1) : '';
                const result = await rpcHandler(endpoint, body.payload);
                res.writeHead(200, {
                    'Content-Type': 'application/json'
                });
                res.end(JSON.stringify({
                    type: 'server-response',
                    rpcId: body.rpcId,
                    result: {
                        ok: true,
                        value: result
                    }
                }));
            }
        }));
    const serveDocumdAssetRoute = async (req, res)=>{
        if ('GET' !== req.method && 'HEAD' !== req.method) return void res.writeHead(405, {
            Allow: 'GET, HEAD'
        }).end();
        const connection = host_getOptionalService(webCtx, 'connection');
        const rejection = connection?.requestRejection?.(req);
        if (void 0 !== rejection) return void res.writeHead(rejection).end();
        try {
            const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
            const relativePath = decodeURIComponent(pathname.slice(CRAFT_DOCUMD_VIEWER_PATH.length + 1));
            if (!relativePath || relativePath.includes('..') || relativePath.startsWith('/')) throw new Error('Invalid viewer asset.');
            const bytes = await readDocumdViewerAsset(relativePath);
            res.writeHead(200, {
                'Content-Type': documdContentType(relativePath),
                'Content-Length': bytes.length,
                'Cache-Control': 'viewer.html' === relativePath || 'viewer.js' === relativePath ? 'no-cache' : 'public, max-age=3600',
                'X-Content-Type-Options': 'nosniff'
            });
            res.end('HEAD' === req.method ? void 0 : bytes);
        } catch  {
            res.writeHead(404).end();
        }
    };
    const serveDocumentAssetRoute = async (req, res)=>{
        if ('GET' !== req.method && 'HEAD' !== req.method) return void res.writeHead(405, {
            Allow: 'GET, HEAD'
        }).end();
        const connection = host_getOptionalService(webCtx, 'connection');
        const rejection = connection?.requestRejection?.(req);
        if (void 0 !== rejection) return void res.writeHead(rejection).end();
        try {
            const url = new URL(req.url ?? '/', 'http://localhost');
            const pathname = decodeURIComponent(url.pathname);
            const parts = pathname.slice(CRAFT_DOCUMENT_ASSET_PATH.length + 1).split('/').filter(Boolean);
            const artifactId = assertSafeSegment(parts.shift() ?? '', 'artifactId');
            const artifact = (await service.listAllArtifacts()).find((item)=>item.id === artifactId && 'document' === item.payload.kind);
            if (!artifact) throw new Error('Document not found.');
            const store = await service.resolveStoreForArtifact(artifact);
            if (!store) throw new Error('Document store not found.');
            const documentDir = artifactDirPath(store.baseDir, 'document', artifactId);
            const requested = parts.length > 0 ? parts.join('/') : 'document.md';
            const queryPath = url.searchParams.get('path');
            const candidate = queryPath && queryPath.trim() ? queryPath : requested;
            const localPath = node_path.isAbsolute(candidate) ? node_path.resolve(candidate) : node_path.resolve(documentDir, candidate);
            if (!isWithinDirectory(documentDir, localPath)) throw new Error('Asset outside document directory.');
            const resolvedPath = await promises.realpath(localPath);
            if (!isWithinDirectory(await promises.realpath(documentDir), resolvedPath)) throw new Error('Asset resolves outside document directory.');
            const relativeResolvedPath = node_path.relative(await promises.realpath(documentDir), resolvedPath);
            if ('meta.json' === relativeResolvedPath || 'comments.json' === relativeResolvedPath) throw new Error('Internal artifact state is not a document asset.');
            const bytes = await promises.readFile(resolvedPath);
            const contentType = candidate.endsWith('.md') ? 'text/markdown; charset=utf-8' : documdContentType(candidate);
            res.writeHead(200, {
                'Content-Type': contentType,
                'Content-Length': bytes.length,
                'Cache-Control': 'private, no-cache',
                'X-Content-Type-Options': 'nosniff'
            });
            res.end('HEAD' === req.method ? void 0 : bytes);
        } catch  {
            res.writeHead(404).end();
        }
    };
    webCtx.effect(()=>webServer.register({
            kind: 'prefix',
            path: CRAFT_DOCUMD_VIEWER_PATH,
            handler: serveDocumdAssetRoute
        }));
    webCtx.effect(()=>webServer.register({
            kind: 'prefix',
            path: CRAFT_DOCUMENT_ASSET_PATH,
            handler: serveDocumentAssetRoute
        }));
}
function apply(ctx, config = {}) {
    const service = createCraftService(ctx, config.artifactsDir ?? '.dsh-artifacts');
    ctx.provide(CRAFT_SERVICE, service);
    const rpcHandler = makeRpcHandler(ctx, service);
    ctx.inject([
        'webServer'
    ], (webCtx)=>{
        registerHttpFallback(webCtx, rpcHandler, service);
        try {
            const conn = host_getOptionalService(ctx, 'connection');
            conn?.rpc?.handle?.(CRAFT_RPC_CHANNEL, async (endpoint, payload)=>({
                    ok: true,
                    value: await rpcHandler(endpoint, payload)
                }), {
                authority: 'trusted-host'
            });
        } catch  {}
    });
}
export { CRAFT_SERVICE, Config, apply, createCraftService, host_name as name, inject, registerCraftPrompt, registerCraftTools };
