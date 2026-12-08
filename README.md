# @sinaedle/design-system

Color, typography and radius tokens for Sinaedle projects, for **Web** (TS/CSS) and **Flutter** (Dart), from one source.

- [How it fits together](#how-it-fits-together)
- [Project tokens: design_tokens.json](#project-tokens-design_tokensjson)
- [Web](#web)
- [Flutter](#flutter)
- [Web ↔ Flutter cheat sheet](#web--flutter-cheat-sheet)
- [Maintaining this library](#maintaining-this-library)

## How it fits together

| | Where | Who edits it |
|---|---|---|
| **Core tokens**: grey/danger/success/warning/info/alpha color scales, typography scale (sizes, weights, line heights, letter spacing), radius, Pretendard font | this repository, `tokens/core.json` | design system maintainers |
| **Project tokens**: `main05`–`sub95` and any project colors, the typography map (`heading1` → `28-Bold`, ...) | each project, `design_tokens.json` | each project |

Each platform merges the core tokens with the project's, the same way:

- **Web**: `createColor(...)` and `createTypography(...)` inject CSS variables and `typo-*` classes at runtime.
- **Flutter**: `dart run sinaedle_design_system:generate` writes a Dart file with `AppColors` and `AppTypography`.

A product with both a web and a Flutter app keeps a copy of the same `design_tokens.json` in each repository. Change both copies together.

## Project tokens: design_tokens.json

```json
{
  "color": {
    "light": {
      "main05": "#FFF5F2", "main10": "#FFE9E2", "...": "...", "main95": "#491500",
      "sub05": "#FDF6F6", "...": "...", "sub95": "#410F19",
      "accent50": "#4AA8D4",
      "subtleFill": "#0000000D"
    },
    "dark": {
      "main05": "#491500", "...": "...",
      "accent50": "#4AA8D4",
      "subtleFill": "#FFFFFF0D"
    }
  },
  "typography": {
    "display1": { "primitive": "72-ExtraBold" },
    "heading1": { "primitive": "28-Bold" },
    "body1": { "primitive": "18-Medium" },
    "bodyReading1": { "primitive": "16-Medium", "lineHeight": "170%" },
    "overline": { "primitive": "12-Medium", "letterSpacing": "10%" }
  }
}
```

### color

- `light` and `dark` are required. Any other key (e.g. `sepia`) is an extra theme that only lists what differs from `light`.
- `light` must define the [required color tokens](#required-tokens-1) `main05`–`sub95`. Add any other token you need (`accent50`, `subtleFill`, ...).
- **`dark` must define exactly the same keys as `light`.** Otherwise a token would keep its light value in dark mode.
- [Core color tokens](#default-tokens) (`white`, `grey05`–`grey95`, `danger05`, ...) are included automatically. List one only to override it.
- Values are `#RRGGBB` or `#RRGGBBAA` (alpha last, e.g. `#0000000D` = black at 5%).
- Keys are camelCase (`main05`, `subtleFill`): they become CSS variables (`--main05`) and Dart fields (`colors.main05`).

### typography

- Must define the [required typography tokens](#required-tokens) (`display1`–`caption3`). Add any other token (`heading4`, `overline`, ...).
- `primitive`: `<size>-<weight>`. Sizes: `160` `144` `128` `112` `96` `80` `72` `64` `56` `48` `44` `40` `36` `32` `28` `26` `24` `22` `20` `18` `17` `16` `15` `14` `13` `12` `11` `10`. Weights: `Regular` `Medium` `SemiBold` `Bold` `ExtraBold`.
- `lineHeight` (optional): `130%` `140%` `150%` `170%`. Default depends on the size (130% up to 18px, 150% below).
- `letterSpacing` (optional): Figma percent of the font size, e.g. `"-1%"`. Default depends on the size.

### Validation

Web (`defineDesignTokens`) and Flutter (the generator) reject an invalid file with the same rules and list every problem, e.g.:

```
Invalid design tokens:
  - color.dark: missing "accent90" (defined in light)
  - typography.body1.primitive: unknown size 19
```

## Web

### Install

Install from a release tag. See [Tags](https://github.com/Sinaedle/Lib-DesignSystem/tags) for available versions.

```bash
npm install github:Sinaedle/Lib-DesignSystem#<tag>
```

To upgrade, run the same command with a newer tag.

### Quick Start

1. Load the static CSS once, in the app entry (e.g. `main.ts`):

   ```ts
   import '@sinaedle/design-system/pretendard.css'; // registers Pretendard and sets it as the default font-family
   import '@sinaedle/design-system/tokens.css';     // radius CSS variables
   ```

2. Put `design_tokens.json` in the project (e.g. `src/shared/styles/design_tokens.json`) and create the color and typography systems from it. JSON imports need `resolveJsonModule` (on by default with Vite and `@vue/tsconfig`).

   ```ts
   // src/shared/styles/colors.ts
   import type { ColorKeyOf, ThemeNameOf } from '@sinaedle/design-system';
   import { createColor, defineDesignTokens } from '@sinaedle/design-system';
   import designTokens from './design_tokens.json';

   const colorSystem = createColor(defineDesignTokens(designTokens).color);

   export const { cssVar, colors, themes, isTheme, getTheme, setTheme, onThemeChange } = colorSystem;
   export type Theme = ThemeNameOf<typeof colorSystem>;
   export type ColorKey = ColorKeyOf<typeof colorSystem>;
   ```

   ```ts
   // src/shared/styles/fonts.ts
   import { createTypography, defineDesignTokens } from '@sinaedle/design-system';
   import designTokens from './design_tokens.json';

   export const TYPO_MAP = defineDesignTokens(designTokens).typography;
   export const typo = createTypography(TYPO_MAP);
   export type TypoKey = keyof typeof TYPO_MAP;
   ```

   Import `colors.ts` once in the entry so the CSS variables exist before the first render:

   ```ts
   // main.ts
   import '@/shared/styles/colors';
   ```

   `defineDesignTokens` throws on [invalid tokens](#validation), so a broken file fails at startup instead of rendering wrong colors.

3. Use them:

   ```vue
   <script setup lang="ts">
   import { typo } from '@/shared/styles/fonts';
   </script>

   <template>
     <h1 :class="typo.heading1">Title</h1>
     <button class="primary">OK</button>
   </template>

   <style scoped>
   .primary {
     background: var(--main50);
     color: var(--white);
     border-radius: var(--radius-m);
   }
   </style>
   ```

A web-only project can also pass TS maps to `createColor` and `createTypography` instead of JSON, as in the sections below. Use `design_tokens.json` when a Flutter app shares the tokens.

### Typography

Token-based typography. Map semantic tokens to typographic primitives — only the tokens you map get injected as styles.

#### Setup

```ts
import { createTypography } from '@sinaedle/design-system';
import type { RequiredTypoTokens, TypoMap } from '@sinaedle/design-system';

export const TYPO_MAP = {
  display1: { primitive: '72-ExtraBold' },
  display2: { primitive: '64-ExtraBold' },
  display3: { primitive: '56-ExtraBold' },
  title1: { primitive: '48-Bold' },
  title2: { primitive: '40-Bold' },
  title3: { primitive: '32-Bold' },
  heading1: { primitive: '28-Bold' },
  heading2: { primitive: '26-Bold' },
  heading3: { primitive: '24-Bold' },
  body1: { primitive: '18-Medium' },
  body2: { primitive: '16-Medium' },
  body3: { primitive: '14-Medium' },
  bodyReading1: { primitive: '16-Medium', lineHeight: '170%' },
  bodyReading2: { primitive: '16-Regular', lineHeight: '170%' },
  bodyReading3: { primitive: '14-Medium', lineHeight: '170%' },
  label1: { primitive: '15-SemiBold' },
  label2: { primitive: '14-SemiBold' },
  label3: { primitive: '13-SemiBold' },
  caption1: { primitive: '12-SemiBold' },
  caption2: { primitive: '12-Regular' },
  caption3: { primitive: '11-Regular' },
} as const satisfies TypoMap;

export const typo: Record<RequiredTypoTokens, string> = createTypography(TYPO_MAP);
```

#### Usage

```ts
typo.body1  // 'typo-body1' → use as a class name
```

#### Token Spec

```ts
type TypoSpec = {
  primitive: `${TypoSize}-${TypoWeight}`;     // e.g. '14-Regular'
  lineHeight?: '130%' | '140%' | '150%' | '170%';
  letterSpacing?: `${number}%` | number;      // Figma percent (of font-size), e.g. '-1%' or -1
};
```

`letterSpacing` is output in `em` (`-1%` → `-0.01em`), matching Figma. When omitted, a size-based default is used.

`TypoSpec` and `LineHeightPercentage` are exported for typing individual specs.

- `TypoSize`: `160`, `144`, `128`, `112`, `96`, `80`, `72`, `64`, `56`, `48`, `44`, `40`, `36`, `32`, `28`, `26`, `24`, `22`, `20`, `18`, `17`, `16`, `15`, `14`, `13`, `12`, `11`, `10`
- `TypoWeight`: `Regular`, `Medium`, `SemiBold`, `Bold`, `ExtraBold`

#### Required Tokens

These must all be defined in `TYPO_MAP` (TS error if missing):

```
display1,     display2,     display3
title1,       title2,       title3
heading1,     heading2,     heading3
body1,        body2,        body3
bodyReading1, bodyReading2, bodyReading3
label1,       label2,       label3
caption1,     caption2,     caption3
```

#### Adding Custom Tokens

```ts
export const TYPO_MAP = {
  // ...required tokens
  badge:    { primitive: '10-Bold' },
  overline: { primitive: '12-Medium', letterSpacing: '10%' },
} as const satisfies TypoMap<'badge' | 'overline'>;

export const typo: Record<RequiredTypoTokens | 'badge' | 'overline', string> = createTypography(TYPO_MAP);
// typo.badge, typo.overline available
```

#### Waiting for Fonts

```ts
import { waitForFonts } from '@sinaedle/design-system';

await waitForFonts();             // waits for font loads pending at call time
await waitForFonts('가나다 ABC');  // also starts loading the subsets this text needs
```

Pretendard is split by `unicode-range`, so a subset is fetched only when text using it is laid out. Call `waitForFonts()` after rendering, or pass `text` when you need fonts before layout (e.g. measuring text, drawing on canvas). It never rejects and resolves immediately outside the browser.

`fontsReady` is deprecated: it is created at import time and can resolve before the font is loaded.

### Color

Theme-based color system. Define color maps per theme — values are injected as CSS variables, scoped by a class on `<html>`.

#### Setup

```ts
import { createColor } from '@sinaedle/design-system';
import type { ColorMap } from '@sinaedle/design-system';

const COLOR_LIGHT_MAP = {
  main05: '#F2FBFB', main10: '#E6F7F7', main20: '#C0EDED', main30: '#9DE5E4',
  main40: '#6ED2D0', main50: '#3CAAAE', main60: '#2C8D8C', main70: '#236665',
  main80: '#114847', main90: '#0F302F', main95: '#081A1A',
  sub05: '#FDF8F8',  sub10: '#FAF2F2',  sub20: '#FBE7E7',  sub30: '#FFBCBC',
  sub40: '#DA1E28',  sub50: '#B11919',  sub60: '#750E13',  sub70: '#510B0F',
  sub80: '#3F090C',  sub90: '#330709',  sub95: '#1F0405',
} as const satisfies ColorMap;

const COLOR_DARK_MAP = {
  // same keys as light, different values
  // ...
} as const satisfies ColorMap;

export const { cssVar, colors, themes, isTheme, getTheme, setTheme, onThemeChange } = createColor({
  light: COLOR_LIGHT_MAP,
  dark: COLOR_DARK_MAP,
});
```

#### Usage

```ts
cssVar.main50     // 'var(--main50)'    → use in styles
colors.main50     // '#3CAAAE'          → value in the current theme
themes            // ['light', 'dark']  → all theme names (readonly)
isTheme('dark')   // true               → type guard for untrusted strings
setTheme('dark')  //                    → switches theme (toggles class on <html>)
getTheme()        // 'dark'             → current theme name
```

`light` is the default (no class on `<html>`). Other themes add a matching class (e.g. `<html class="dark">`).

- `setTheme` ignores unknown theme names at runtime and logs a warning.
- `color-scheme` is set to `dark` for the `dark` theme, so native UI (scrollbars, form controls) follows it. Other themes use `light`.
- `colors.*` values are fixed at the time of reading. Prefer `cssVar.*` in styles so they follow theme changes.

#### Watching Theme Changes

`getTheme()` returns a snapshot. Subscribe to keep UI state in sync:

```ts
const theme = ref(getTheme());
const unsubscribe = onThemeChange((next) => { theme.value = next; });
```

The listener is called only when the theme actually changes.

#### Persisting Theme

`isTheme` validates untrusted strings such as a saved value:

```ts
const stored = localStorage.getItem('theme');
setTheme(isTheme(stored) ? stored : 'light');
```

To avoid a flash of the light theme on load, apply the class before the app script runs. `createColor` reads the existing class on `<html>` as the initial theme:

```html
<!-- index.html, inside <head> -->
<script>
  try {
    const theme = localStorage.getItem('theme');
    if (theme && theme !== 'light') document.documentElement.classList.add(theme);
  } catch {}
</script>
```

#### System Theme

```ts
import { getSystemTheme, onSystemThemeChange } from '@sinaedle/design-system';

getSystemTheme()  // 'light' | 'dark' → OS preference ('light' outside the browser)

const unsubscribe = onSystemThemeChange((next) => setTheme(next));
```

#### Required Tokens

Both `light` and `dark` must define all of these (TS error if missing):

```
main05, main10, main20, main30, main40, main50, main60, main70, main80, main90, main95
sub05,  sub10,  sub20,  sub30,  sub40,  sub50,  sub60,  sub70,  sub80,  sub90,  sub95
```

#### Default Tokens

Pre-defined by the package:

```
white, black             ← reversed in dark
transparent              ← same in every theme (#00000000)
grey05       – grey95    ← reversed in dark
danger05     – danger95  ← reversed in dark
success05    – success95 ← reversed in dark
warning05    – warning95 ← reversed in dark
info05       – info95    ← reversed in dark
whiteAlpha05 – whiteAlpha90  ← same in every theme
blackAlpha05 – blackAlpha90  ← same in every theme
```

Alpha tokens always mean "N% white/black", so shadows, dimmed backdrops and image overlays look the same in every theme. For a fill that should flip between black and white (e.g. a subtle background tint), add a custom token:

```ts
// light
subtleFill: '#0000000D',
// dark
subtleFill: '#FFFFFF0D',
```

Override any of them per theme:

```ts
const COLOR_LIGHT_MAP = {
  // ...required tokens
  grey05: '#F8F8F8',   // overrides package default
} as const satisfies ColorMap;
```

#### Adding Custom Tokens

Extend `ColorMap` with extra token names. Both `light` and `dark` must define them:

```ts
const COLOR_LIGHT_MAP = {
  // ...required tokens
  accent: '#FF6B35',
} as const satisfies ColorMap<'accent'>;

const COLOR_DARK_MAP = {
  // ...required tokens
  accent: '#FF8C5A',
} as const satisfies ColorMap<'accent'>;

// cssVar.accent, colors.accent available
```

#### Adding Extra Themes

Any theme beyond `light` / `dark` is treated as a partial override on top of `light`. Only specify what differs:

```ts
import type { PartialColorMap } from '@sinaedle/design-system';

const COLOR_SEPIA_MAP = {
  main10: '#F4EFE6',
  main20: '#E6D9C3',
  // ...
  grey05: '#3A2C1D',
} as const satisfies PartialColorMap;

export const colorSystem = createColor({
  light: COLOR_LIGHT_MAP,
  dark: COLOR_DARK_MAP,
  sepia: COLOR_SEPIA_MAP,
});

colorSystem.setTheme('sepia');  // <html class="sepia">
```

Unspecified tokens fall back to `light`. Use `PartialColorMap<'accent'>` if your custom tokens are involved.

#### Type Helpers

```ts
import type { ThemeNameOf, ColorKeyOf } from '@sinaedle/design-system';

type ThemeName = ThemeNameOf<typeof colorSystem>;  // 'light' | 'dark' | 'sepia'
type ColorKey  = ColorKeyOf<typeof colorSystem>;   // 'main05' | ... | 'accent'
```

#### Utilities

```ts
import { withAlpha, hexToRgb, hexToRgba } from '@sinaedle/design-system';

withAlpha(cssVar.main50, 0.3)  // 'color-mix(in srgb, var(--main50) 30%, transparent)'
hexToRgb('#ffffff')            // 'rgb(255, 255, 255)'
hexToRgba('#e3e3e3', 0.3)      // 'rgba(227, 227, 227, 0.3)'
```

- `withAlpha` works with any CSS color, including CSS variables, so it follows theme changes. Prefer it over `hexToRgba(colors.xxx, ...)`.
- `hexToRgb` / `hexToRgba` accept 3, 4, 6 and 8-digit HEX and return `''` for invalid input. Alpha in the input is ignored (`hexToRgba` uses its `alpha` argument).
- Alpha arguments are clamped to `[0, 1]`.

### Radius

Radius tokens are defined as CSS variables in `tokens.css`. Reference them from TS with `radius`:

```ts
import '@sinaedle/design-system/tokens.css';
import { radius, RADIUS_TOKENS } from '@sinaedle/design-system';
import type { RadiusToken } from '@sinaedle/design-system';

radius.m       // 'var(--radius-m)'
RADIUS_TOKENS  // ['4xs', '3xs', '2xs', 'xs', 's', 'm', 'l', 'xl', '2xl']
```

| Token | Value |
|---|---|
| `4xs` | 2px |
| `3xs` | 4px |
| `2xs` | 6px |
| `xs` | 8px |
| `s` | 10px |
| `m` | 12px |
| `l` | 16px |
| `xl` | 20px |
| `2xl` | 24px |

## Flutter

The `flutter/` folder of this repository is the Dart package `sinaedle_design_system`. It contains:

- `SdsFont`: the bundled Pretendard font (Regular 400 – ExtraBold 800)
- `SdsRadius`: radius tokens
- the generator that turns your `design_tokens.json` into `AppColors` and `AppTypography`

Requires Flutter 3.27 or later.

### Setup

#### 1. Add the dependency

```yaml
# pubspec.yaml
dependencies:
  sinaedle_design_system:
    git:
      url: https://github.com/Sinaedle/Lib-DesignSystem.git
      ref: <tag>        # same tags as the npm package, e.g. 1.5.0
      path: flutter
```

If the repository is private, use the SSH URL (`git@github.com:Sinaedle/Lib-DesignSystem.git`) or make sure `git` can authenticate to GitHub on every machine and in CI.

To work on the design system and an app at the same time, point to a local checkout instead (do not commit this):

```yaml
  sinaedle_design_system:
    path: ../Lib-DesignSystem/flutter
```

Then run `flutter pub get`.

#### 2. Add design_tokens.json

Put `design_tokens.json` at the project root (next to `pubspec.yaml`). If a web app of the same product already has one, copy it as is. See [the format](#project-tokens-design_tokensjson).

#### 3. Generate the Dart tokens

Run at the project root:

```bash
dart run sinaedle_design_system:generate --output lib/app/theme/design_tokens.g.dart
```

| Option | Default | |
|---|---|---|
| `--input <path>` | `design_tokens.json` | the project token file |
| `--output <path>` | `lib/design_tokens.g.dart` | the generated Dart file |
| `--prefix <Name>` | `App` | class names: `<Name>Colors`, `<Name>Typography` |
| `--check` | | do not write; exit 1 if the file is missing or out of date |

Commit the generated file. Run the command again whenever:

- `design_tokens.json` changes, or
- you upgrade `sinaedle_design_system` (core tokens may have changed).

To catch a forgotten run, add the same command with `--check` to CI.

Do not edit the generated file by hand: the next run overwrites it.

#### 4. Build the ThemeData

Create a light and a dark `ThemeData` from the generated colors. Three things are required:

- `fontFamily: SdsFont.family`: applies Pretendard to every text, Material widgets included.
- `extensions: [colors]`: makes `AppColors.of(context)` return the colors of the current theme.
- a `ColorScheme` built from the tokens, so Material widgets (`FilledButton`, `TextField`, `AppBar`, ...) use your colors instead of Material defaults.

```dart
// lib/app/theme/app_theme.dart
import 'package:flutter/material.dart';
import 'package:sinaedle_design_system/sinaedle_design_system.dart';

import 'design_tokens.g.dart';

class AppTheme {
  AppTheme._();

  static final ThemeData light = _build(AppColors.light, Brightness.light);
  static final ThemeData dark = _build(AppColors.dark, Brightness.dark);

  static ThemeData _build(AppColors c, Brightness brightness) {
    // `white`/`black` and the grey scale flip in dark mode (`white` is #000000 in dark),
    // so the same mapping works for both themes.
    final scheme = ColorScheme(
      brightness: brightness,
      primary: c.main50,
      onPrimary: c.white,
      primaryContainer: c.main10,
      onPrimaryContainer: c.main90,
      secondary: c.sub50,
      onSecondary: c.white,
      secondaryContainer: c.sub10,
      onSecondaryContainer: c.sub90,
      error: c.danger70,
      onError: c.white,
      errorContainer: c.danger10,
      onErrorContainer: c.danger90,
      surface: c.white,
      onSurface: c.grey95,
      onSurfaceVariant: c.grey70,
      surfaceContainerLowest: c.white,
      surfaceContainerLow: c.grey05,
      surfaceContainer: c.grey05,
      surfaceContainerHigh: c.grey10,
      surfaceContainerHighest: c.grey10,
      outline: c.grey40,
      outlineVariant: c.grey20,
      shadow: c.staticBlack, // a project token: black in every theme
      scrim: c.staticBlack,
      inverseSurface: c.grey95,
      onInverseSurface: c.white,
      inversePrimary: c.main30,
    );

    return ThemeData(
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor: c.white,
      fontFamily: SdsFont.family,
      extensions: [c],
    );
  }
}
```

The mapping above matches a web app that uses `--white` as the page background, `--grey95` as the text color and `--main50` for primary buttons. Adjust it to your design, using only tokens. `staticBlack` is not a core token: define one in your project (`"staticBlack": "#000000"` in both `light` and `dark`) or use `Colors.black`.

#### 5. Register the themes

```dart
MaterialApp(
  theme: AppTheme.light,
  darkTheme: AppTheme.dark,
  themeMode: ThemeMode.system, // follow the OS, like getSystemTheme() on the web
  // ...
);
```

To let users choose, keep a `ThemeMode` in your state (Riverpod, `ValueNotifier`, ...) and pass it to `themeMode`. Persist it like the web `localStorage` value, e.g. with `shared_preferences`.

### Usage

#### Text

```dart
import '../../app/theme/design_tokens.g.dart';

const Text('Title', style: AppTypography.heading1);
```

- Every style is `const`, with the size, weight, line height and letter spacing of the web `typo-*` class of the same name.
- Styles have no color. Without one, text uses the theme's text color (`onSurface`), which switches with the theme.
- Line height uses `TextLeadingDistribution.even`, which places the extra space above and below the text like CSS `line-height`.

#### Colors

```dart
final colors = AppColors.of(context);

Text('Error', style: AppTypography.caption1.copyWith(color: colors.danger70));

Container(
  color: colors.grey05,
  child: Icon(Icons.star, color: colors.main50),
);

// alpha, like withAlpha(cssVar.main50, 0.3) on the web
colors.main50.withValues(alpha: 0.3);
```

- Every token, core and project, is a field of `AppColors`: `colors.grey95`, `colors.main50`, `colors.subtleFill`, ...
- `AppColors.of(context)` returns the colors of the current theme and makes the widget rebuild when the theme changes. A widget that uses it cannot be `const`.
- Avoid `AppColors.light.main50` in widgets: it ignores the current theme. Use it only where there is no `BuildContext` and the color must not change with the theme.

#### Radius

```dart
BorderRadius.circular(SdsRadius.m) // 12
```

`4xs` → `SdsRadius.xs4`, `3xs` → `xs3`, `2xs` → `xs2`, `2xl` → `xl2` (Dart names cannot start with a digit).

#### Extra themes

An extra theme in `design_tokens.json` (e.g. `sepia`) becomes `AppColors.sepia`. Build a `ThemeData` from it like the others. `AppColors.themes` maps every theme name to its colors (`{'light': ..., 'dark': ..., 'sepia': ...}`), for example to restore a saved theme name.

### Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Text is not in Pretendard | `fontFamily` is `'Pretendard'`. Use `SdsFont.family`: fonts from a package are registered as `packages/sinaedle_design_system/Pretendard`. |
| Colors stay light in dark mode | `extensions: [c]` is missing from one `ThemeData`, or a widget uses `AppColors.light` directly. Without the extension, `AppColors.of` falls back to `light` or `dark` by brightness. |
| `dart run sinaedle_design_system:generate` cannot find the package | Run `flutter pub get` first, and run both at the project root (next to `pubspec.yaml`). |
| `design_tokens.json is invalid` | The generator lists every problem. See [Validation](#validation). |
| CI fails with `... is out of date` | Run the generator and commit the result. |
| A token change does not show after hot reload | `AppTheme.light` is a `static final`, created once. Hot restart. |

## Web ↔ Flutter cheat sheet

| Web | Flutter |
|---|---|
| `import '@sinaedle/design-system/pretendard.css'` | `ThemeData(fontFamily: SdsFont.family)` |
| `createColor(defineDesignTokens(json).color)` | `dart run sinaedle_design_system:generate` → `AppColors` |
| `createTypography(defineDesignTokens(json).typography)` | `dart run sinaedle_design_system:generate` → `AppTypography` |
| `:class="typo.heading1"` | `style: AppTypography.heading1` |
| `var(--main50)`, `cssVar.main50` | `AppColors.of(context).main50` |
| `colors.main50` (value now) | `AppColors.of(context).main50` |
| `withAlpha(cssVar.main50, 0.3)` | `colors.main50.withValues(alpha: 0.3)` |
| `var(--radius-m)`, `radius.m` | `SdsRadius.m` |
| `setTheme('dark')` | `MaterialApp(themeMode: ThemeMode.dark)` |
| `getSystemTheme()`, `onSystemThemeChange` | `ThemeMode.system` (or `MediaQuery.platformBrightnessOf(context)`) |
| `themes`, `isTheme(name)` | `AppColors.themes`, `AppColors.themes.containsKey(name)` |

## Maintaining this library

### Core tokens

Shared values live in `tokens/core.json`. After editing it, run:

```bash
npm run generate
```

It rewrites the generated files of both platforms: `src/color/constants.ts`, `src/typography/constants.ts`, `src/radius/constants.ts`, `src/styles/tokens.css`, `flutter/lib/src/generated/*.dart`. Do not edit those by hand. `npm run build` runs `npm run generate:check` first and fails if any of them is out of date.

Notes on the core colors:

- `grey05` (and `danger05`, `success05`, ...) is the background shade of its scale.
- `white`/`black` and the grey and state scales flip in dark mode (`white` is `#000000` in dark).
- `whiteAlpha*`/`blackAlpha*` mean "N% white/black" and stay the same in every theme. Reversing them would turn subtle effects (e.g. `blackAlpha05` shadows) into strong ones. A fill that should flip between black and white belongs in the project tokens (e.g. `subtleFill`).
- `transparent` is `#00000000` in every theme. On the web it is the same as the CSS keyword `transparent`; in Flutter it is `Colors.transparent`. It exists so code can use a token everywhere, e.g. a button's resting background (`var(--transparent)`, `colors.transparent`).

### Releasing

1. Bump `version` in `package.json`.
2. `npm run generate`: also writes the version into `flutter/pubspec.yaml`, so both packages share one version.
3. `npm run build`
4. Commit, tag with the version (e.g. `1.5.0`) and push the tag.

Then in each project:

- Web: `npm install github:Sinaedle/Lib-DesignSystem#<tag>`
- Flutter: change `ref` in `pubspec.yaml`, run `flutter pub get`, then run the generator again.

### Font license

Pretendard is licensed under the SIL Open Font License 1.1: `src/fonts/PRETENDARD_LICENSE` and `flutter/fonts/PRETENDARD_LICENSE`.
