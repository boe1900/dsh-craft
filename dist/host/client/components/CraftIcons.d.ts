import React from 'react';
export interface IconProps {
    size?: number;
    className?: string;
}
export declare const IconSlides: React.FC<IconProps>;
export declare const IconArtboard: React.FC<IconProps>;
export declare const IconHtml: React.FC<IconProps>;
export declare const IconDocument: React.FC<IconProps>;
export declare const IconWhiteboard: React.FC<IconProps>;
export declare const IconVerify: React.FC<IconProps>;
export declare const IconSparkles: React.FC<IconProps>;
export declare const IconComment: React.FC<IconProps>;
export declare const IconSliders: React.FC<IconProps>;
export declare const IconGrid: React.FC<IconProps>;
export declare const IconExpand: React.FC<IconProps>;
export declare const IconPlay: React.FC<IconProps>;
export declare const IconPointer: React.FC<IconProps>;
export declare const IconTextBox: React.FC<IconProps>;
export declare const IconDownload: React.FC<IconProps>;
export declare const IconChevronLeft: React.FC<IconProps>;
export declare const IconChevronRight: React.FC<IconProps>;
export declare const IconClose: React.FC<IconProps>;
export declare const IconCheck: React.FC<IconProps>;
export declare const IconSearch: React.FC<IconProps>;
export declare const IconArrowUp: React.FC<IconProps>;
export declare const IconArrowUpRight: React.FC<IconProps>;
export declare const IconEyeOff: React.FC<IconProps>;
export declare const IconPin: React.FC<IconProps>;
export declare function KindGlyph({ kind, size, }: {
    kind: string;
    size?: number;
}): React.ReactElement;
export declare function kindDisplayName(kind: string): string;
