import { defaultDarkColors, defaultLightColors } from './constants';

/** `{main50}`: a reference to another token of the same theme. */
const REFERENCE = /^\{([A-Za-z][A-Za-z0-9]*)\}$/;

/** The token a value refers to, or null for a plain color. */
export const referenceOf = (value: string): string | null => REFERENCE.exec(value)?.[1] ?? null;

type Themes = { palette?: object; light: object; dark: object } & Record<string, object | undefined>;

/**
 * Merge every theme with the core tokens, before references are resolved:
 * light and dark over the core defaults and the project `palette` (the same in every theme),
 * extra themes over light. Light, dark, then extra themes, in this order: `palette` is not a theme.
 *
 * An extra theme inherits light's references, not their values, so `"primary": "{main50}"` in light
 * becomes the main50 of the extra theme.
 */
export const mergeThemes = (themes: Themes): Record<string, Record<string, string>> => {
  const palette = themes.palette ?? {};
  const light = { ...defaultLightColors, ...palette, ...themes.light } as Record<string, string>;
  const merged: Record<string, Record<string, string>> = {
    light,
    dark: { ...defaultDarkColors, ...palette, ...themes.dark } as Record<string, string>,
  };
  for (const theme of Object.keys(themes)) {
    if (theme === 'light' || theme === 'dark' || theme === 'palette') continue;
    merged[theme] = { ...light, ...themes[theme] } as Record<string, string>;
  }
  return merged;
};

/**
 * Replace every `{token}` in one merged theme by the color it leads to, following chains.
 *
 * Errors are reported only for the keys in `own` (the tokens the theme itself defines),
 * so a mistake inherited by an extra theme is reported once, at its source.
 */
export const resolveReferences = (
  theme: string,
  merged: Record<string, string>,
  own: object,
): { colors: Record<string, string>; errors: string[] } => {
  const colors: Record<string, string> = {};
  const failed = new Set<string>();
  const errors: string[] = [];
  const report = (key: string, message: string) => {
    if (Object.prototype.hasOwnProperty.call(own, key)) errors.push(`color.${theme}.${key}: ${message}`);
  };

  const resolve = (key: string, path: string[]): string | null => {
    if (key in colors) return colors[key];
    if (failed.has(key)) return null;
    const target = referenceOf(merged[key]);
    if (target === null) return (colors[key] = merged[key]);

    if (path.includes(target)) {
      const cycle = [...path.slice(path.indexOf(target)), target];
      cycle.slice(0, -1).forEach((k) => failed.add(k));
      const culprit = cycle.find((k) => Object.prototype.hasOwnProperty.call(own, k)) ?? key;
      report(culprit, `circular reference ${cycle.map((k) => `{${k}}`).join(' → ')}`);
      return null;
    }
    if (!Object.prototype.hasOwnProperty.call(merged, target)) {
      failed.add(key);
      report(key, `"{${target}}" refers to an unknown token`);
      return null;
    }
    const value = resolve(target, [...path, target]);
    if (value === null) {
      failed.add(key);
      return null;
    }
    return (colors[key] = value);
  };

  for (const key of Object.keys(merged)) resolve(key, [key]);
  return { colors, errors };
};
