export const PPT_TEMPLATE_IDS = ['clean-white', 'business-blue', 'dark-tech'] as const;
export type PptTemplateId = (typeof PPT_TEMPLATE_IDS)[number];

export const PPT_TEMPLATES: Record<PptTemplateId, { name: string; background: string; accent: string; ink: string }> = {
  'clean-white': { name: '简洁白底', background: '#FFFFFF', accent: '#475569', ink: '#172033' },
  'business-blue': { name: '商务蓝', background: '#F2F6FD', accent: '#245CBF', ink: '#14284E' },
  'dark-tech': { name: '深色科技', background: '#111827', accent: '#54DCC4', ink: '#F3F8FF' },
};
