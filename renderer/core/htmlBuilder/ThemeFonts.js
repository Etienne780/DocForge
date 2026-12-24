import { getThemeValue } from '@data/DocThemeManager.js';

// Font stacks of the theme typography (typography-body / typography-heading).

export const FONT_STACKS = {
  system: `-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`,
  serif:  `Georgia, 'Times New Roman', serif`,
  mono:   `ui-monospace, 'Cascadia Code', 'Fira Code', monospace`,
};

export const FONT_MONO_STACK = `ui-monospace, 'Cascadia Code', 'Fira Code', monospace`;

/** @returns {string} the body font stack of the theme */
export function getBodyFontStack(theme) {
  return FONT_STACKS[getThemeValue(theme, 'typography-body') ?? 'system'] ?? FONT_STACKS.system;
}
