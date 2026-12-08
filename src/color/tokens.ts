import type { defaultLightColors, REQUIRED_COLOR_TOKENS } from "./constants";

export type RequiredColorTokens = typeof REQUIRED_COLOR_TOKENS[number];

export type ThemeNameOf<T> = T extends { setTheme: (theme: infer N) => void } ? N : never;
export type ColorKeyOf<T> = T extends { colors: Record<infer K, string> } ? K : never;

export type DefaultColorKey = keyof typeof defaultLightColors;

export type ColorMap<Extra extends string = never> =
  & Record<RequiredColorTokens, string>
  & { [K in DefaultColorKey]?: string }
  & { [K in Exclude<Extra, RequiredColorTokens | DefaultColorKey>]: string };

export type PartialColorMap<Extra extends string = never> = Partial<ColorMap<Extra>>;