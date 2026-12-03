import React from 'react';
import type { Slide, SlideBlock, SlidesPayload } from '../../shared/schema.js';
import { sanitizeSafeImageSrc } from '../../shared/doc-xml.js';
import { ExcalidrawRenderer } from './doc/ExcalidrawRenderer.js';
import { MathExpr } from './doc/MathExpr.js';
import { MermaidRenderer } from './doc/MermaidRenderer.js';

export const SLIDE_WIDTH = 1280;

export function getSlideHeight(payload: SlidesPayload): number {
  return payload.aspectRatio === '4:3' ? 960 : 720;
}

export function getSlideMaxSteps(slide: Slide): number {
  return Math.max(1, ...slide.blocks.map((block) => Math.max(
    typeof block.step === 'number' ? block.step : 1,
    block.type === 'bullets' && block.steps ? block.items?.length ?? 1 : 1,
    block.type === 'magic_move' ? block.magicSteps?.length ?? 1 : 1,
  )));
}

function slideColor(color: NonNullable<SlideBlock['style']>['color']): string | undefined {
  const palette: Record<string, string> = {
    ink: 'var(--slide-fg)',
    paper: 'var(--slide-bg)',
    surface: 'var(--slide-surface)',
    muted: 'var(--slide-muted)',
    faint: 'var(--slide-faint)',
    accent: 'var(--slide-accent)',
    info: 'var(--slide-info)',
  };
  return color && (palette[color] ?? color);
}

type SlideStageProps = {
  slide: Slide;
  payload: SlidesPayload;
  stepIndex: number;
  autoWhiteboards?: Record<string, unknown>;
  pageNumber?: number;
  canvasRef?: React.Ref<HTMLDivElement>;
  scale?: number;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
  onOpenReferencedArtifact?: (artifactId: string) => void;
  cursor?: React.CSSProperties['cursor'];
  blockProps?: (block: SlideBlock) => React.HTMLAttributes<HTMLDivElement>;
  renderBlock?: (block: SlideBlock, content: React.ReactNode) => React.ReactNode;
  children?: React.ReactNode;
};

export const SlideStaticStage: React.FC<SlideStageProps> = ({
  slide, payload, stepIndex, autoWhiteboards, canvasRef, scale = 1, cursor,
  pageNumber, onClick, blockProps, renderBlock, children, onOpenReferencedArtifact,
}) => {
  const isDark = payload.theme === 'dark' || (payload.theme === 'auto'
    && typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const renderContent = (block: SlideBlock): React.ReactNode => {
    switch (block.type) {
      case 'title': return <h1>{block.content}</h1>;
      case 'subtitle': return <p>{block.content}</p>;
      case 'label': return <span>{block.content}</span>;
      case 'bullets': {
        const items = block.items ?? block.content.split('\n');
        return <ul>{items.slice(0, block.steps ? stepIndex : undefined).map((item, i) => <li key={i}>{item}</li>)}</ul>;
      }
      case 'code':
      case 'magic_move': {
        const steps = block.magicSteps;
        const code = block.type === 'magic_move' && steps?.length
          ? steps[Math.min(stepIndex - 1, steps.length - 1)]
          : block.content;
        return <pre><code>{code}</code></pre>;
      }
      case 'metric': {
        const [value, ...label] = block.content.split('\n');
        return <><strong>{value}</strong>{label.length > 0 && <small>{label.join('\n')}</small>}</>;
      }
      case 'quote': return <blockquote>{block.content}</blockquote>;
      case 'math': return <MathExpr tex={block.content} display />;
      case 'mermaid': return <MermaidRenderer code={block.content} controls={Boolean(blockProps)} />;
      case 'image': {
        const src = sanitizeSafeImageSrc(block.content);
        return src ? <img src={src} alt="" /> : block.content;
      }
      case 'artifact_embed': {
        const target = block.embedTarget;
        const scene = target && autoWhiteboards?.[target.artifactId] as Record<string, unknown> | undefined;
        if (scene && target) {
          return (
            <ExcalidrawRenderer
              scene={scene}
              frameId={target.frame}
              title={block.content}
              controls={Boolean(blockProps)}
              onOpenFull={onOpenReferencedArtifact && (() => onOpenReferencedArtifact(target.artifactId))}
            />
          );
        }
        if (target && onOpenReferencedArtifact) {
          return <button type="button" className="adk-ref-chip" onClick={(e) => {
            e.stopPropagation();
            onOpenReferencedArtifact(target.artifactId);
          }}>{block.content || target.artifactId}</button>;
        }
        return block.content;
      }
      default: return block.content;
    }
  };

  const placeBlock = (block: SlideBlock) => {
    if (typeof block.step === 'number' && block.step > stepIndex) return null;
    const style = block.style ?? {};
    const editable = blockProps?.(block);
    const positioned = slide.free && style.x !== undefined;
    const content = renderContent(block);
    return (
      <div
        {...editable}
        key={block.blockId}
        className={`adk-slide-block ${editable?.className ?? ''}`}
        data-block-kind={block.type}
        data-metric-hero={block.type === 'metric' && (style.size ?? 0) >= 50 ? true : undefined}
        style={{
          position: positioned ? 'absolute' : 'relative',
          left: positioned ? style.x : undefined,
          top: positioned ? style.y ?? 0 : undefined,
          width: positioned && style.w === 'fill' ? SLIDE_WIDTH - 74 - (style.x ?? 0) : style.w === 'fill' ? '100%' : style.w,
          height: style.h,
          fontSize: style.size,
          fontWeight: style.weight,
          fontFamily: style.font,
          lineHeight: style.leading,
          letterSpacing: style.tracking,
          textAlign: style.align,
          color: slideColor(style.color),
          backgroundColor: slideColor(style.fill),
          padding: style.pad,
          borderRadius: style.radius,
          opacity: style.opacity === undefined ? undefined : style.opacity / 100,
          border: style.border ? `1px ${style.border} currentColor` : undefined,
          boxShadow: style.shadow,
          ...editable?.style,
        }}
      >
        {renderBlock ? renderBlock(block, content) : content}
      </div>
    );
  };

  const positioned = slide.free ? slide.blocks.filter((block) => block.style?.x !== undefined) : [];
  const inFlow = slide.free ? slide.blocks.filter((block) => block.style?.x === undefined) : slide.blocks;

  const arrangeBlocks = () => {
    if (slide.layout === 'two_column') {
      return <>
        {inFlow.filter((b) => b.slot === 'header').map(placeBlock)}
        <div className="adk-slide-two-col">
          <div className="adk-slide-col">{inFlow.filter((b) => b.slot === 'left' || b.slot === 'main').map(placeBlock)}</div>
          <div className="adk-slide-col">{inFlow.filter((b) => b.slot === 'right').map(placeBlock)}</div>
        </div>
        {inFlow.filter((b) => b.slot === 'footer').map(placeBlock)}
      </>;
    }
    if (slide.layout === 'fact' || slide.layout === 'metrics_grid') {
      const isGridMetric = (b: SlideBlock) => b.type === 'metric' && (b.style?.size ?? 0) < 50;
      return <>
        {inFlow.filter((b) => !isGridMetric(b) && b.slot !== 'footer').map(placeBlock)}
        <div className="adk-slide-fact-grid">{inFlow.filter(isGridMetric).map(placeBlock)}</div>
        {inFlow.filter((b) => !isGridMetric(b) && b.slot === 'footer').map(placeBlock)}
      </>;
    }
    return inFlow.map(placeBlock);
  };

  return (
    <div
      ref={canvasRef}
      className="adk-slide-canvas"
      data-theme={isDark ? 'dark' : 'light'}
      data-theme-preset={payload.themePreset}
      data-layout={slide.layout}
      style={{
        height: getSlideHeight(payload),
        transform: scale === 1 ? undefined : `scale(${scale})`,
        cursor,
        ...(payload.accentColor ? { '--slide-accent': payload.accentColor } : {}),
      } as React.CSSProperties}
      onClick={onClick}
    >
      {payload.pptMaster ? <img
        src={payload.pptMaster.assetBase + '/' + encodeURIComponent(slide.slideId) + '.svg'}
        alt={slide.title ?? ''}
        draggable={false}
        style={{ display: 'block', width: '100%', height: '100%', pointerEvents: 'none' }}
      /> : <div className="adk-slide-content" style={slide.zoom ? { zoom: slide.zoom } : undefined}>
        {arrangeBlocks()}
        {positioned.map(placeBlock)}
      </div>}
      {!payload.pptMaster && pageNumber !== undefined && <span className="adk-slide-page-number" aria-hidden="true">
        <strong>{pageNumber}</strong> / {payload.slides.length}
      </span>}
      {children}
    </div>
  );
};
