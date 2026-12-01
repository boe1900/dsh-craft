import React, { useMemo } from 'react';
import {
  decodeXmlEntities,
  parseRefAttrs,
  parseXmlFragment,
  sanitizeSafeHref,
  type XmlNode,
} from '../../../shared/doc-xml.js';
import type { DocAsk, DocRef } from '../../../shared/schema.js';
import { IconCheck, KindGlyph, kindDisplayName } from '../CraftIcons.js';
import { ExcalidrawRenderer } from './ExcalidrawRenderer.js';
import { MathExpr } from './MathExpr.js';

export interface RichInlineContext {
  asks?: DocAsk[];
  embeddedWhiteboards?: Record<string, unknown>;
  onSelectAsk?: (askId: string, chosenValue: string) => void;
  onOpenRef?: (ref: DocRef) => void;
  onJumpFootnote?: (refNum: string) => void;
}

export const RichInlineXml: React.FC<{
  xml: string;
  ctx: RichInlineContext;
}> = ({ xml, ctx }) => {
  const nodes = useMemo(() => parseXmlFragment(xml), [xml]);

  const renderNodes = (list: Array<XmlNode | string>, keyPrefix: string): React.ReactNode[] =>
    list.map((node, idx) => {
      const k = `${keyPrefix}-${idx}`;
      if (typeof node === 'string') return <React.Fragment key={k}>{node}</React.Fragment>;

      switch (node.tag) {
        case 'p':
          return <React.Fragment key={k}>{renderNodes(node.children, k)}</React.Fragment>;
        case 'b':
        case 'strong':
          return <strong key={k}>{renderNodes(node.children, k)}</strong>;
        case 'i':
        case 'em':
          return <em key={k}>{renderNodes(node.children, k)}</em>;
        case 'u':
          return <u key={k}>{renderNodes(node.children, k)}</u>;
        case 's':
        case 'del':
          return <del key={k}>{renderNodes(node.children, k)}</del>;
        case 'code':
          return (
            <code key={k} className="adk-inline-code">
              {renderNodes(node.children, k)}
            </code>
          );
        case 'mark':
          return (
            <mark key={k} className="adk-inline-mark">
              {renderNodes(node.children, k)}
            </mark>
          );
        case 'a': {
          const safeHref = sanitizeSafeHref(node.attrs.href);
          return (
            <a
              key={k}
              href={safeHref}
              target={safeHref.startsWith('#') ? undefined : '_blank'}
              rel="noopener noreferrer"
              style={{ color: 'var(--adk-accent)', textDecoration: 'underline' }}
            >
              {renderNodes(node.children, k)}
            </a>
          );
        }
        case 'math':
          return (
            <MathExpr
              key={k}
              tex={decodeXmlEntities(node.rawInner)}
              display={node.attrs.display === 'block'}
            />
          );
        case 'footnote': {
          const r = node.attrs.ref ?? '1';
          return (
            <sup key={k}>
              <button
                type="button"
                className="adk-footnote-sup"
                onClick={() => ctx.onJumpFootnote?.(r)}
              >
                [{r}]
              </button>
            </sup>
          );
        }
        case 'ref': {
          const ref = parseRefAttrs(node);
          if (!ref) return null;
          if (ref.embed && ref.targetKind === 'whiteboard') {
            const scene = ctx.embeddedWhiteboards?.[ref.artifactId] as
              | Record<string, unknown>
              | undefined;
            if (scene) {
              return (
                <div key={k} style={{ margin: '10px 0' }}>
                  <ExcalidrawRenderer
                    scene={scene}
                    frameId={ref.frame}
                    title={ref.label ?? `Whiteboard · ${ref.artifactId}`}
                    onOpenFull={ctx.onOpenRef ? () => ctx.onOpenRef?.(ref) : undefined}
                  />
                </div>
              );
            }
          }
          const displayLabel = ref.label ?? ref.artifactId;
          const kindLabel =
            ref.targetKind === 'whiteboard'
              ? '白板'
              : ref.targetKind === 'verify'
                ? '验证报告'
                : ref.targetKind === 'report'
                  ? '数据报表'
                  : ref.targetKind === 'storyboard'
                    ? '视频脚本'
                    : kindDisplayName(ref.targetKind);
          const subTag = ref.subId ? `${ref.subId}` : kindLabel;
          return (
            <button
              key={k}
              type="button"
              className="adk-ref-chip"
              onClick={() => ctx.onOpenRef?.(ref)}
            >
              <span style={{ color: 'var(--adk-accent)', display: 'inline-flex', alignItems: 'center' }}>
                <KindGlyph kind={ref.targetKind} size={12} />
              </span>
              <span>{displayLabel}</span>
              <span className="adk-ref-tag">{subTag}</span>
            </button>
          );
        }
        case 'ask': {
          const askId = node.attrs.id ?? k;
          const stored = ctx.asks?.find((a) => a.askId === askId);
          const recommend = node.attrs.recommend ?? stored?.recommend;
          const chosen = stored?.chosenValue ?? node.attrs.chosen;
          const options = node.children
            .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'option')
            .map((opt) => ({
              value: opt.attrs.value ?? '',
              label: opt.rawInner.trim() || opt.attrs.value || '',
            }));

          return (
            <span key={k} className="adk-inline-ask">
              {options.map((opt) => {
                const isChosen = chosen === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className="adk-ask-pill"
                    data-chosen={isChosen ? 'true' : undefined}
                    onClick={() => ctx.onSelectAsk?.(askId, opt.value)}
                  >
                    <span
                      className="adk-radio-dot"
                      data-checked={isChosen}
                      style={{ width: 12, height: 12 }}
                    />
                    <span>{opt.label}</span>
                    {recommend === opt.value && <span className="adk-ask-rec">推荐</span>}
                    {isChosen && stored?.submitted && <IconCheck size={11} />}
                  </button>
                );
              })}
            </span>
          );
        }
        case 'br':
          return <br key={k} />;
        default:
          return <React.Fragment key={k}>{renderNodes(node.children, k)}</React.Fragment>;
      }
    });

  return <>{renderNodes(nodes, 'root')}</>;
};
