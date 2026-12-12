import { mergeThemes, resolveReferences } from './references'
import { generateTokenColor } from './generateTokenCss'
import { DefaultColorKey, RequiredColorTokens } from './tokens'

type PaletteKeys<T> = T extends { palette: infer P } ? Extract<keyof P, string> : never;

/**
 * `palette` (optional) holds colors that are the same in every theme, e.g. `main05`–`sub95`.
 * `light`, `dark` and extra themes hold what changes per theme, usually `{token}` references.
 */
export const createColor = <
  const Themes extends {
    palette?: Record<string, string>;
    light: object;
    dark: Record<keyof Themes['light'], string>;
  } & {
    [K in Exclude<keyof Themes, 'light' | 'dark' | 'palette'>]: Partial<Record<keyof Themes['light'] | PaletteKeys<Themes> | DefaultColorKey, string>>;
  },
>(themes: Themes) => {
  type ThemeName = Exclude<Extract<keyof Themes, string>, 'palette'>;
  type Extra = Exclude<keyof Themes['light'] | PaletteKeys<Themes>, RequiredColorTokens | DefaultColorKey>;
  type Keys = RequiredColorTokens | Extra | DefaultColorKey;

  // Core defaults merged in, then `{token}` references replaced by their colors.
  const raw = mergeThemes(themes);
  const merged = {} as Record<ThemeName, Record<string, string>>;
  const errors: string[] = [];
  for (const theme of Object.keys(raw)) {
    const own = (theme === 'light' || theme === 'dark' ? raw[theme] : (themes as Record<string, object>)[theme]) as object;
    const result = resolveReferences(theme, raw[theme], own);
    merged[theme as ThemeName] = result.colors;
    errors.push(...result.errors);
  }
  if (errors.length) {
    throw new Error(`[design-system] Invalid color references:\n  - ${errors.join('\n  - ')}`);
  }

  if (typeof document !== 'undefined') {
    injectStyles(merged);
  }

  const themeNames: readonly ThemeName[] = Object.freeze(Object.keys(merged) as ThemeName[]);
  const listeners = new Set<(theme: ThemeName) => void>();

  const isTheme = (value: unknown): value is ThemeName =>
    typeof value === 'string' && Object.prototype.hasOwnProperty.call(merged, value);

  // Pick up a theme class applied before this runs (e.g. by an inline script in index.html).
  const detectInitialTheme = (): ThemeName => {
    if (typeof document === 'undefined') return 'light' as ThemeName;
    const root = document.documentElement;
    return themeNames.find((name) => name !== 'light' && root.classList.contains(name))
      ?? ('light' as ThemeName);
  };

  let currentTheme = detectInitialTheme();
  let current: Record<string, string> = merged[currentTheme];

  const getTheme = (): ThemeName => currentTheme;

  const setTheme = (theme: ThemeName) => {
    if (!isTheme(theme)) {
      console.warn(`[design-system] Unknown theme "${String(theme)}". Available: ${themeNames.join(', ')}`);
      return;
    }

    const changed = theme !== currentTheme;
    currentTheme = theme;
    current = merged[theme];

    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      themeNames.forEach((name) => {
        root.classList.remove(name);
      });
      if (theme !== 'light') {
        root.classList.add(theme);
      }
    }

    if (changed) {
      listeners.forEach((listener) => listener(theme));
    }
  };

  const onThemeChange = (listener: (theme: ThemeName) => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const cssVar = new Proxy({} as Record<Keys, string>, {
    get: (_, key: string) => `var(--${key})`,
  });

  const colors = new Proxy({} as Record<Keys, string>, {
    get: (_, key: string) => current[key],
  });

  return { cssVar, colors, themes: themeNames, isTheme, getTheme, setTheme, onThemeChange };
};

const injectStyles = (
  merged: Record<string, Record<string, string>>
): void => {
  // A theme class on any element fixes the theme of its subtree, e.g. <div class="light"> in dark mode:
  // each theme defines every variable, and the nearest element that sets one wins.
  // `light` comes first, so a theme class on <html> overrides :root.
  const selectorOf = (name: string) => (name === 'light' ? ':root, .light' : `.${name}`);
  let css = '';
  for (const name in merged) {
    css += generateTokenColor(merged[name], selectorOf(name));
  }
  // Native UI (scrollbars, form controls) follows the theme. Set on every theme, not inherited,
  // so a fixed area (e.g. <div class="sepia"> inside .dark) gets its own.
  const lightSchemes = Object.keys(merged).filter((name) => name !== 'dark').map(selectorOf);
  css += `${lightSchemes.join(', ')} {\n  color-scheme: light;\n}\n`;
  css += '.dark {\n  color-scheme: dark;\n}\n';

  let style = document.querySelector<HTMLStyleElement>(
    'style[data-design-system="color"]',
  );
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('data-design-system', 'color');
    document.head.insertBefore(style, document.head.firstChild);
  }
  style.textContent = css;
};
