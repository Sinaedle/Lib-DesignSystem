import { CORE_PALETTE_TOKENS, REQUIRED_COLOR_TOKENS, defaultLightColors } from './color/constants';
import { mergeThemes, referenceOf, resolveReferences } from './color/references';
import { LINE_HEIGHTS, REQUIRED_TYPO_TOKENS, SIZES, WEIGHTS } from './typography/constants';
import type { TypoSpec } from './typography/tokens';

type ColorThemesInput = {
  palette?: Record<string, string>;
  light: Record<string, string>;
  dark: Record<string, string>;
  [theme: string]: Record<string, string> | undefined;
};

type TypoInput = Record<string, {
  primitive: string;
  lineHeight?: string;
  letterSpacing?: string | number;
}>;

/** A project's design_tokens.json: its color themes and typography map. */
export type DesignTokensInput = {
  color: ColorThemesInput;
  typography: TypoInput;
};

const HEX = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;

/**
 * Validate a project's design_tokens.json and type it for `createColor` and `createTypography`.
 *
 * The same JSON feeds the Flutter app through `dart run sinaedle_design_system:generate`,
 * which applies the same rules, so web and app never disagree on what is valid:
 * - `palette` (optional) holds plain colors, the same in every theme; `light` and `dark` do not redefine
 *   a palette color, the project's or the core one (`grey90`): they hold semantic tokens
 * - `dark` defines exactly the keys of `light` (no token keeps its light value in dark mode)
 * - every required token is present
 * - colors are `#RRGGBB`, `#RRGGBBAA` or `{token}`, a reference to a token of the same theme
 *   that exists and does not lead back to itself
 * - typography uses a known size, weight and line height
 *
 * @throws Error listing every problem
 *
 * @example
 * import designTokens from './design_tokens.json';
 * const tokens = defineDesignTokens(designTokens);
 * export const { colors, setTheme } = createColor(tokens.color);
 * export const typo = createTypography(tokens.typography);
 */
export const defineDesignTokens = <
  const C extends ColorThemesInput,
  const T extends TypoInput,
>(tokens: { color: C; typography: T }): {
  color: C;
  typography: { [K in keyof T]: TypoSpec };
} => {
  const errors: string[] = [];
  const { color, typography } = tokens;
  const { light, dark } = color;
  const palette = color.palette ?? {};

  for (const [key, value] of Object.entries(palette)) {
    if (!HEX.test(value)) errors.push(`color.palette.${key}: "${value}" must be #RRGGBB or #RRGGBBAA`);
  }
  for (const [theme, map] of Object.entries(color)) {
    if (theme === 'palette' || !map) continue;
    for (const [key, value] of Object.entries(map)) {
      if (!HEX.test(value) && referenceOf(value) === null) {
        errors.push(`color.${theme}.${key}: "${value}" must be #RRGGBB, #RRGGBBAA or {token}`);
      }
    }
  }
  for (const key of REQUIRED_COLOR_TOKENS) {
    if (!(key in light) && !(key in palette)) errors.push(`color.light: missing required "${key}" (in palette or light)`);
  }
  for (const theme of ['light', 'dark'] as const) {
    for (const key of Object.keys(color[theme])) {
      if (key in palette || (CORE_PALETTE_TOKENS as readonly string[]).includes(key)) {
        errors.push(`color.${theme}.${key}: a palette color; set it in "palette", the same in every theme`);
      }
    }
  }
  for (const key of Object.keys(light)) {
    if (!(key in dark)) errors.push(`color.dark: missing "${key}" (defined in light)`);
  }
  for (const key of Object.keys(dark)) {
    if (!(key in light)) errors.push(`color.dark: "${key}" is not defined in light`);
  }
  for (const [theme, map] of Object.entries(color)) {
    if (theme === 'light' || theme === 'dark' || theme === 'palette' || !map) continue;
    for (const key of Object.keys(map)) {
      if (!(key in light) && !(key in palette) && !(key in defaultLightColors)) errors.push(`color.${theme}: "${key}" is not defined in light`);
    }
  }

  // References, once the values are well-formed: unknown tokens and cycles.
  if (!errors.length) {
    const merged = mergeThemes(color);
    for (const theme of Object.keys(merged)) {
      const own = theme === 'light' || theme === 'dark' ? merged[theme] : color[theme] ?? {};
      errors.push(...resolveReferences(theme, merged[theme], own).errors);
    }
  }

  for (const key of REQUIRED_TYPO_TOKENS) {
    if (!(key in typography)) errors.push(`typography: missing required "${key}"`);
  }
  for (const [key, spec] of Object.entries(typography)) {
    const [size, weight] = spec.primitive.split('-');
    if (!(SIZES as readonly number[]).includes(Number(size))) errors.push(`typography.${key}.primitive: unknown size ${size}`);
    if (!weight || !(weight in WEIGHTS)) errors.push(`typography.${key}.primitive: unknown weight "${weight}"`);
    if (spec.lineHeight !== undefined && !(LINE_HEIGHTS as readonly string[]).includes(spec.lineHeight)) {
      errors.push(`typography.${key}.lineHeight: must be one of ${LINE_HEIGHTS.join(', ')}`);
    }
    if (spec.letterSpacing !== undefined && Number.isNaN(parseFloat(String(spec.letterSpacing)))) {
      errors.push(`typography.${key}.letterSpacing: must be a number or "<number>%"`);
    }
  }

  if (errors.length) {
    throw new Error(`[design-system] Invalid design tokens:\n  - ${errors.join('\n  - ')}`);
  }
  return tokens as { color: C; typography: { [K in keyof T]: TypoSpec } };
};
