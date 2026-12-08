import { RADIUS_TOKENS } from './constants';

export { RADIUS_TOKENS };

export type RadiusToken = typeof RADIUS_TOKENS[number];

/**
 * CSS variable references for radius tokens.
 * Requires `@sinaedle/design-system/tokens.css` to be imported.
 *
 * @example
 * radius.m  // 'var(--radius-m)'
 */
export const radius = Object.freeze(
  Object.fromEntries(RADIUS_TOKENS.map((token) => [token, `var(--radius-${token})`])),
) as Readonly<Record<RadiusToken, string>>;
