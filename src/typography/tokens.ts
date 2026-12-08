import type { LINE_HEIGHTS, REQUIRED_TYPO_TOKENS, SIZES, WEIGHTS } from './constants';

export type TypoSize = typeof SIZES[number];
export type TypoWeight = keyof typeof WEIGHTS;
export type TypoPrimitive = `${TypoSize}-${TypoWeight}`;

export type LineHeightPercentage = typeof LINE_HEIGHTS[number];
export type LineHeightBySize = Record<typeof SIZES[number], Record<LineHeightPercentage, number>>;
export type LineHeightDefaultBySizeType = Record<typeof SIZES[number], LineHeightPercentage>;

export type TypoSpec = {
  primitive: TypoPrimitive;
  lineHeight?: LineHeightPercentage;
  letterSpacing?: `${number}%` | number;
};

export type RequiredTypoTokens = typeof REQUIRED_TYPO_TOKENS[number];

export type TypoMap<Extra extends string = never> =
  Record<RequiredTypoTokens | Extra, TypoSpec>;