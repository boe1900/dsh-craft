import React from 'react';

export interface IconProps {
  size?: number;
  className?: string;
}

const baseSvg = (size: number, className?: string): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.45,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className,
  'aria-hidden': true,
});

export const IconSlides: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <rect x="2" y="3" width="12" height="8.5" rx="1.6" />
    <path d="M5.5 13.5h5M8 11.5v2" />
    <path d="M5 6.5h4M5 8.5h6" opacity="0.7" />
  </svg>
);

export const IconArtboard: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <rect x="2" y="2.5" width="5" height="11" rx="1.2" />
    <rect x="9" y="2.5" width="5" height="7" rx="1.2" />
    <path d="M9 12.2h5" opacity="0.65" />
  </svg>
);

export const IconHtml: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M5.5 5 2.5 8l3 3M10.5 5l3 3-3 3M9 3.8 7 12.2" />
  </svg>
);

export const IconDocument: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M4 2.2h5.8L12.8 5.2v8.6a.9.9 0 0 1-.9.9H4a.9.9 0 0 1-.9-.9V3.1a.9.9 0 0 1 .9-.9Z" />
    <path d="M9.5 2.4v3h3M5.3 7.8h5.4M5.3 10.4h4.2" />
  </svg>
);

export const IconWhiteboard: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <rect x="2.2" y="2.5" width="4.6" height="4.2" rx="1" />
    <rect x="9.2" y="9.3" width="4.6" height="4.2" rx="1" />
    <path d="M6.8 4.6h2.2a1.8 1.8 0 0 1 1.8 1.8v2.9" />
  </svg>
);

export const IconVerify: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M8 1.8 13.2 4v3.9c0 3.1-2.2 5.4-5.2 6.3-3-.9-5.2-3.2-5.2-6.3V4L8 1.8Z" />
    <path d="m5.6 8.1 1.6 1.6 3.3-3.4" />
  </svg>
);

export const IconSparkles: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M8 2.2 9.2 6 13 7.2 9.2 8.4 8 12.2 6.8 8.4 3 7.2 6.8 6 8 2.2Z" />
    <path d="M12.5 11.2v2.2M11.4 12.3h2.2" />
  </svg>
);

export const IconComment: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M3.2 3.2h9.6a1.2 1.2 0 0 1 1.2 1.2v6a1.2 1.2 0 0 1-1.2 1.2H7l-3.2 2.4v-2.4H3.2A1.2 1.2 0 0 1 2 10.4v-6a1.2 1.2 0 0 1 1.2-1.2Z" />
  </svg>
);

export const IconSliders: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" opacity="0.55" />
    <circle cx="5.5" cy="4.5" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="10.5" cy="8" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="6.5" cy="11.5" r="1.4" fill="currentColor" stroke="none" />
  </svg>
);

export const IconGrid: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <rect x="2.3" y="2.3" width="4.8" height="4.8" rx="1" />
    <rect x="8.9" y="2.3" width="4.8" height="4.8" rx="1" />
    <rect x="2.3" y="8.9" width="4.8" height="4.8" rx="1" />
    <rect x="8.9" y="8.9" width="4.8" height="4.8" rx="1" />
  </svg>
);

export const IconExpand: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M9.8 2.5h3.7v3.7M6.2 13.5H2.5V9.8M13.3 2.7 9.5 6.5M2.7 13.3l3.8-3.8" />
  </svg>
);

export const IconPlay: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M5 3.6 12.2 8 5 12.4V3.6Z" fill="currentColor" stroke="none" />
  </svg>
);

export const IconPointer: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}><path d="m3 2 10 5-4.6 1.4L7 13 3 2Z" /></svg>
);

export const IconTextBox: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}><path d="M3 3.5h10M8 3.5v9M5.5 12.5h5" /></svg>
);

export const IconDownload: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M8 2.5v7.5M5.2 7.4 8 10.2l2.8-2.8M3 13h10" />
  </svg>
);

export const IconChevronLeft: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M9.8 3.6 5.4 8l4.4 4.4" />
  </svg>
);

export const IconChevronRight: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M6.2 3.6 10.6 8l-4.4 4.4" />
  </svg>
);

export const IconClose: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M4 4 12 12M12 4 4 12" />
  </svg>
);

export const IconCheck: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="m3.5 8.2 3 3 6-6.2" />
  </svg>
);

export const IconSearch: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <circle cx="7" cy="7" r="4.3" />
    <path d="m10.3 10.3 3.1 3.1" />
  </svg>
);

export const IconArrowUp: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M8 12V4m-4 4 4-4 4 4" />
  </svg>
);

export const IconArrowUpRight: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M4.8 11.2 11.2 4.8M6.2 4.8h5v5" />
  </svg>
);

export const IconEyeOff: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="M2.5 2.5 13.5 13.5" />
    <path d="M6.3 4.8A6.3 6.3 0 0 1 8 4.6c3.2 0 5.4 3.4 5.4 3.4a9.7 9.7 0 0 1-1.9 2.2M4.3 6.1A8.8 8.8 0 0 0 2.6 8s2.2 3.4 5.4 3.4c.7 0 1.4-.1 2-.4" />
  </svg>
);

export const IconPin: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseSvg(size, className)}>
    <path d="m9.8 2.6 3.6 3.6-1.5 1.5-2-.6-2.5 2.5.4 2.1-1.2 1.2-2-2-2.6 2.6 2.6-2.6-2-2 1.2-1.2 2.1.4 2.5-2.5-.6-2 1.5-1.5Z" />
  </svg>
);

export function KindGlyph({
  kind,
  size = 14,
}: {
  kind: string;
  size?: number;
}): React.ReactElement {
  switch (kind) {
    case 'slides':
      return <IconSlides size={size} />;
    case 'artboard':
      return <IconArtboard size={size} />;
    case 'html':
      return <IconHtml size={size} />;
    case 'document':
      return <IconDocument size={size} />;
    case 'whiteboard':
      return <IconWhiteboard size={size} />;
    case 'verify':
      return <IconVerify size={size} />;
    default:
      return <IconSparkles size={size} />;
  }
}

export function kindDisplayName(kind: string): string {
  switch (kind) {
    case 'slides':
      return 'Slides';
    case 'artboard':
      return 'Artboard';
    case 'html':
      return 'HTML';
    case 'document':
      return 'Document';
    case 'whiteboard':
      return 'Whiteboard';
    case 'verify':
      return 'Verify';
    default:
      return kind;
  }
}
