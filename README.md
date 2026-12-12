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
    "palette": {
      "main05": "#FFF5F2", "main10": "#FFE9E2", "...": "...", "main95": "#491500",
      "sub05": "#FDF6F6", "...": "...", "sub95": "#410F19",
      "accent50": "#4AA8D4"
    },
    "light": { "bgHighlight": "{main05}" },
    "dark":  { "bgHighlight": "{main95}" }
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

- `palette`: plain colors, the same in every theme (`main05` is one color). It must define the [required color tokens](#required-tokens-1) `main05`–`sub95`; add any other color you need (`accent50`). Values are hex only, no references.
- `light` and `dark` (required): your own [semantic tokens](#semantic-tokens), which pick a palette color per theme (`bgHighlight` above). Components use semantic tokens. Both may be `{}` if the core semantic tokens are enough.
- **`dark` must define exactly the same keys as `light`.** Otherwise a token would keep its light value in dark mode.
- `light` and `dark` cannot redefine a palette color, yours or a [core](#default-tokens) one (`grey90`, `white`, ...): a palette color is the same in every theme. To add or change a color, use `palette`; to use a different color in one theme, change a semantic token:

  | To | Where | Example |
  |---|---|---|
  | add a color | `palette` | `"accent50": "#4AA8D4"` |
  | change a color, core ones included | `palette` | `"grey90": "#2A2A2A"` |
  | use another color in one theme | `light` and `dark` | `"bgElevated": "{white}"` / `"{grey80}"` |
  | add a role | `light` and `dark` | `"bgHighlight": "{main05}"` / `"{main95}"` |

  Overriding a core semantic token follows the same rule as any token: list it in both `light` and `dark`.
- Any other key (e.g. `sepia`) is an extra theme that only lists what differs from `light`. It may also replace palette colors (e.g. `"main50": "#B08A5C"`).
- `palette` is optional for compatibility: without it, put the palette colors in both `light` and `dark`, with the same values.
- [Core color tokens](#default-tokens) (`white`, `grey05`–`grey95`, `danger05`, ...) and [semantic tokens](#semantic-tokens) (`bgDefault`, `textDefault`, `bgBrand`, ...) are included automatically. List one only to override it: a core palette color in `palette`, a core semantic token in `light` and `dark`.
- Values are `#RRGGBB` or `#RRGGBBAA` (alpha last, e.g. `#0000000D` = black at 5%), or a [reference](#references) `{token}`.
- Keys are camelCase (`main05`, `bgHighlight`): they become CSS variables (`--main05`) and Dart fields (`colors.main05`).

#### References

A value `"{token}"` takes the color of another token of the **same theme**. Use it to name colors by role and pick a different palette color per theme:

```json
"color": {
  "palette": { "main40": "#6ED2D0", "main50": "#3CAAAE", "...": "..." },
  "light": { "bgHero": "{main50}", "bgHeroButton": "{bgHero}", "bgPromo": "{grey05}" },
  "dark":  { "bgHero": "{main40}", "bgHeroButton": "{bgHero}", "bgPromo": "{grey90}" },
  "sepia": { "main50": "#B08A5C" }
}
```

- A reference can point to any token of the theme: palette, core tokens (`{grey05}`), [semantic tokens](#semantic-tokens) (`{bgBrand}`), and another reference (`bgHeroButton` → `bgHero` → `main40`).
- It is resolved in the theme where it is used: a palette color is the same everywhere, but `{bgHero}` in `dark` is the `bgHero` of `dark`.
- An extra theme inherits light's references, not their colors: above, `sepia` changes only `main50`, so its `bgHero` and `bgHeroButton` become `#B08A5C`.
- Resolved when the tokens are created: CSS variables, `colors.*` and the generated Dart classes hold the final color. Changing a reference needs the same steps as changing a color (rebuild, rerun the generator).
- A reference to an unknown token, or one that leads back to itself (`a` → `b` → `a`), is invalid.
- `createColor` accepts references in TS maps too, and throws on an invalid one.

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
  - color.light.primary: "{main99}" refers to an unknown token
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
     background: var(--bgBrand);
     color: var(--textOnColor);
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

// Plain colors, the same in every theme.
const COLOR_PALETTE = {
  main05: '#F2FBFB', main10: '#E6F7F7', main20: '#C0EDED', main30: '#9DE5E4',
  main40: '#6ED2D0', main50: '#3CAAAE', main60: '#2C8D8C', main70: '#236665',
  main80: '#114847', main90: '#0F302F', main95: '#081A1A',
  sub05: '#FDF8F8',  sub10: '#FAF2F2',  sub20: '#FBE7E7',  sub30: '#FFBCBC',
  sub40: '#DA1E28',  sub50: '#B11919',  sub60: '#750E13',  sub70: '#510B0F',
  sub80: '#3F090C',  sub90: '#330709',  sub95: '#1F0405',
} as const satisfies ColorMap;

export const { cssVar, colors, themes, isTheme, getTheme, setTheme, onThemeChange } = createColor({
  palette: COLOR_PALETTE,
  // Your semantic tokens, per theme. The core ones (bgDefault, textDefault, bgBrand, ...) are included.
  light: { bgHighlight: '{main05}' },
  dark: { bgHighlight: '{main95}' },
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

#### Fixed Theme Area

For an area that must keep one theme whatever the page theme (e.g. always light in dark mode), put the theme name as a class on its root element:

```html
<div class="light">  <!-- light even when <html class="dark"> -->
  <PromoBanner />    <!-- var(--main50), cssVar.main50 here → light -->
</div>
```

- Works with every theme: `class="light"`, `class="dark"`, `class="sepia"`, ... Areas can nest.
- `color-scheme` follows the area too, so native UI (scrollbars, form controls) in it matches.
- Only CSS variables follow the area. `colors.*` returns the page theme set by `setTheme`, so use `cssVar.*` in the area.
- `setTheme` changes only the class on `<html>`; it does not touch these areas.
- Do not use the theme names (`light`, `dark`, ...) as class names for anything else.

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

Pre-defined by the package: the palette, and [semantic tokens](#semantic-tokens) on top of it.

```
white, black, transparent (#00000000)
grey05       – grey95
danger05     – danger95
success05    – success95
warning05    – warning95
info05       – info95
whiteAlpha05 – whiteAlpha90
blackAlpha05 – blackAlpha90
```

A palette color is the same in every theme: `white` is `#FFFFFF`, `grey95` is `#1C1C1C`, in light and dark. Do not use them in components: a component colored `var(--white)` stays white in dark mode. Use the semantic tokens (`var(--bgDefault)`), which pick a different palette color per theme.

Override any of them in your palette:

```ts
const COLOR_PALETTE = {
  // ...required tokens
  grey05: '#F8F8F8',   // overrides package default, in every theme
} as const satisfies ColorMap;
```

#### Semantic Tokens

Also pre-defined: colors named by role. Use these in components instead of palette names (`grey05`, `main50`), so a theme can change what a role looks like without touching the components:

```css
.card   { background: var(--bgElevated); border: 1px solid var(--borderDefault); }
.desc   { color: var(--textMuted); }
.submit { background: var(--bgBrand); color: var(--textOnColor); }
.submit:hover { background: var(--bgBrandHover); }
```

Each one is a [reference](#references) resolved with your tokens: `bgBrand` is `{main50}`, so it takes your `main50`. Override one like any core token, e.g. `"textOnColor": "{grey95}"` in both `light` and `dark` (each theme must list the same keys), or add your own semantic tokens next to them.

| Token | light | dark | Use for |
|---|---|---|---|
| `bgDefault` | `{white}` | `{grey95}` | page background |
| `bgSubtle` | `{grey05}` | `{whiteAlpha05}` | toast, chip, section |
| `bgMuted` | `{grey10}` | `{whiteAlpha10}` | filled control, skeleton |
| `bgMutedHover` | `{grey20}` | `{whiteAlpha20}` | neutral (bgMuted) button, hover |
| `bgMutedPressed` | `{grey20}` | `{whiteAlpha20}` | neutral (bgMuted) button or chip, pressed |
| `bgStrong` | `{grey20}` | `{grey80}` | skeleton, loading image, scrollbar thumb, track, drag handle |
| `bgStronger` | `{grey30}` | `{grey70}` | toggle off, disabled black chip |
| `bgStrongest` | `{grey40}` | `{grey60}` | scrollbar thumb while dragging |
| `bgNeutral` | `{grey50}` | `{grey50}` | neutral dot, skeleton shimmer |
| `bgElevated` | `{white}` | `{grey90}` | card, sheet, dialog |
| `bgElevatedSubtle` | `{grey05}` | `{grey90}` | grey floating surface: toast, dropdown panel (opaque, unlike bgSubtle) |
| `bgInverse` | `{grey90}` | `{grey10}` | black button, toast |
| `bgInverseHover` | `{grey95}` | `{grey05}` | black button, hover |
| `bgInversePressed` | `{grey95}` | `{grey05}` | black button, pressed |
| `bgInverseStrong` | `{grey95}` | `{grey05}` | selected black chip, active tab indicator |
| `bgDisabled` | `{grey10}` | `{whiteAlpha10}` | disabled control |
| `bgOverlay` | `{blackAlpha50}` | `{blackAlpha70}` | dimmed backdrop behind a modal |
| `bgHover` | `{grey05}` | `{whiteAlpha10}` | hover fill: list item, outlined grey button |
| `bgPressed` | `{grey05}` | `{whiteAlpha10}` | pressed fill: list item, chip, outlined grey button |
| `bgTintSubtle` | `{blackAlpha05}` | `{whiteAlpha05}` | translucent hover or tap tint over any surface |
| `bgTint` | `{blackAlpha10}` | `{whiteAlpha10}` | translucent fill or hover that adapts to the surface below |
| `textStrong` | `{grey95}` | `{grey05}` | titles |
| `textDefault` | `{grey90}` | `{grey10}` | body text, item titles, labels |
| `textSubtle` | `{grey80}` | `{grey30}` | subtitles, meta values |
| `textMuted` | `{grey70}` | `{grey50}` | descriptions, helper messages |
| `textAssistive` | `{grey60}` | `{grey70}` | captions, dates |
| `textDisabled` | `{grey40}` | `{grey80}` | placeholders, disabled text |
| `textHint` | `{grey50}` | `{grey70}` | hints, table headers, low-priority meta |
| `textDisabledSubtle` | `{grey30}` | `{grey80}` | disabled input value and icons, disabled tab |
| `textDisabledFaint` | `{grey20}` | `{grey90}` | disabled placeholder, disabled checkbox or radio label |
| `textInverse` | `{white}` | `{grey95}` | text on bgInverse |
| `textOnColor` | `{white}` | `{grey95}` | text and icons on bgBrand, bgDanger, bgSuccess, bgInfo |
| `textOnColorDisabled` | `{grey05}` | `{whiteAlpha50}` | text on bgBrandDisabled |
| `textOnWarning` | `{grey95}` | `{grey95}` | text and icons on bgWarning |
| `borderSubtle` | `{grey10}` | `{grey90}` | cards, list dividers |
| `borderFaint` | `{grey05}` | `{whiteAlpha05}` | faint card outline |
| `borderDefault` | `{grey20}` | `{grey80}` | outlined buttons, chips |
| `borderStrong` | `{grey30}` | `{grey70}` | inputs |
| `borderControl` | `{grey50}` | `{grey60}` | checkbox and radio outline |
| `borderInverse` | `{grey90}` | `{grey10}` | selected outlined black chip |
| `borderTint` | `{blackAlpha10}` | `{whiteAlpha10}` | outline of a color swatch or user-colored chip |
| `borderFocus` | `{main50}` | `{main50}` | focus ring |
| `bgBrand` | `{main50}` | `{main50}` | primary button |
| `bgBrandHover` | `{main60}` | `{main40}` | primary button, hover |
| `bgBrandPressed` | `{main60}` | `{main40}` | primary button, pressed |
| `bgBrandDisabled` | `{main30}` | `{main80}` | primary button, disabled |
| `bgBrandSubtle` | `{main05}` | `{main95}` | selected item, brand badge |
| `bgBrandSubtleHover` | `{main10}` | `{main90}` | outlined primary button, hover |
| `bgBrandSubtlePressed` | `{main10}` | `{main90}` | outlined primary button, pressed |
| `bgBrandMuted` | `{main10}` | `{main90}` | date range, selected neutral chip, brand status badge |
| `textBrand` | `{main50}` | `{main50}` | links, brand text |
| `textBrandStrong` | `{main60}` | `{main40}` | brand tag text |
| `textBrandDisabled` | `{main30}` | `{main70}` | brand text, disabled |
| `borderBrand` | `{main50}` | `{main50}` | outlined primary button, selected outline |
| `borderBrandSubtle` | `{main30}` | `{main70}` | highlighted card outline |
| `shadowSubtle` | `{blackAlpha05}` | `{blackAlpha20}` | card, dropdown shadow |
| `shadowDefault` | `{blackAlpha10}` | `{blackAlpha40}` | floating element shadow |
| `textDanger` | `{danger70}` | `{danger40}` | danger text |
| `bgDanger` | `{danger60}` | `{danger50}` | danger button, solid background |
| `bgDangerHover` | `{danger70}` | `{danger40}` | danger button, hover |
| `bgDangerPressed` | `{danger70}` | `{danger40}` | danger button, pressed |
| `bgDangerDisabled` | `{danger30}` | `{danger80}` | danger button, disabled |
| `bgDangerSubtle` | `{danger05}` | `{danger95}` | danger banner, badge background |
| `borderDanger` | `{danger70}` | `{danger40}` | danger input border |
| `textDangerDisabled` | `{danger30}` | `{danger80}` | error message, disabled |
| `borderDangerDisabled` | `{danger30}` | `{danger80}` | error input border, disabled |
| `textSuccess` | `{success70}` | `{success40}` | success text |
| `bgSuccess` | `{success60}` | `{success50}` | success button, solid background |
| `bgSuccessSubtle` | `{success05}` | `{success95}` | success banner, badge background |
| `borderSuccess` | `{success70}` | `{success40}` | success input border |
| `textWarning` | `{warning80}` | `{warning40}` | warning text |
| `bgWarning` | `{warning60}` | `{warning50}` | warning button, solid background |
| `bgWarningSubtle` | `{warning05}` | `{warning95}` | warning banner, badge background |
| `borderWarning` | `{warning70}` | `{warning40}` | warning input border |
| `textInfo` | `{info70}` | `{info40}` | info text |
| `bgInfo` | `{info60}` | `{info50}` | info button, solid background |
| `bgInfoSubtle` | `{info05}` | `{info95}` | info banner, badge background |
| `borderInfo` | `{info70}` | `{info40}` | info input border |

The light mapping follows a designed product (Episode): five text steps from `textStrong` to `textAssistive`, `grey10` dividers, `grey30` input borders, `main50` for everything brand. Pressed states use the hover colors (`*Pressed` = `*Hover`) until the app defines its own; they are separate tokens so they can diverge later.

How dark is mapped, following common dark-mode practice (Material, Primer, Atlassian), not yet reviewed by design:

- Backgrounds: a dark grey page (`grey95`), not pure black. Raised surfaces (`bgElevated`) are lighter, and subtle fills are white tints (`whiteAlpha05`, `whiteAlpha10`) so they work on any dark surface. `bgInverse` turns light (`grey10`).
- Text: the same five steps, from `grey05` down, keeping their order of contrast.
- Brand: `main50` in both themes for fills, text and borders. Hover goes lighter in dark (`main40`); disabled and subtle fills use dark steps (`main80`, `main95`).
- Status colors: one step lighter than in light (`danger40` text and border, `danger50` fill), so they keep their contrast on a dark background. Subtle fills use the darkest step (`*95`).
- Solid fills get dark text in dark (`textOnColor` is `grey95`), as Material's `onPrimary` does.
- Shadows and overlay are stronger (`blackAlpha40`, `blackAlpha70`) to stay visible on a dark page.

Contrast with Episode's `main50` (`#FF6B35`): text steps go from 17:1 to 3:1 in light and 15.9:1 to 3.8:1 in dark; `textMuted` and stronger stay at 4.5:1 or more. In light, `main50` as text (`textBrand`) and white on `main50` (`textOnColor` on `bgBrand`) are 2.8:1, below 4.5:1 for small text: a design choice to keep in mind for long or small text.

#### Adding Custom Tokens

A new color goes in the palette, once. A new role goes in `light` and `dark`, which must both define it:

```ts
const COLOR_PALETTE = {
  // ...required tokens
  accent50: '#FF6B35',
  accent40: '#FF8C5A',
} as const satisfies ColorMap<'accent50' | 'accent40'>;

createColor({
  palette: COLOR_PALETTE,
  light: { bgAccent: '{accent50}' },
  dark: { bgAccent: '{accent40}' },
});

// cssVar.bgAccent, colors.bgAccent (and cssVar.accent50, ...) available
```

#### Adding Extra Themes

Any theme beyond `light` / `dark` is treated as a partial override on top of `light`. Only specify what differs, usually semantic tokens; an extra theme may also replace palette colors:

```ts
export const colorSystem = createColor({
  palette: COLOR_PALETTE,
  light: {},
  dark: {},
  sepia: {
    bgDefault: '{main05}',   // semantic tokens
    textDefault: '{main95}',
    main10: '#F4EFE6',       // palette colors, in sepia only
  },
});

colorSystem.setTheme('sepia');  // <html class="sepia">
```

Unspecified tokens fall back to `light`.

#### Type Helpers

```ts
import type { ThemeNameOf, ColorKeyOf } from '@sinaedle/design-system';

type ThemeName = ThemeNameOf<typeof colorSystem>;  // 'light' | 'dark' | 'sepia'
type ColorKey  = ColorKeyOf<typeof colorSystem>;   // 'main05' | ... | 'accent'
```

#### Utilities

```ts
import { withAlpha, hexToRgb, hexToRgba } from '@sinaedle/design-system';

withAlpha(cssVar.bgBrand, 0.3) // 'color-mix(in srgb, var(--bgBrand) 30%, transparent)'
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
- the generator that turns your `design_tokens.json` into `AppColors`, `AppTypography` and `AppFixedColors`

Requires Flutter 3.47 or later. The generated file and the examples below import `package:material_ui/material_ui.dart`, which replaces the deprecated `package:flutter/material.dart`.

### Setup

#### 1. Add the dependency

```yaml
# pubspec.yaml
dependencies:
  material_ui: ^1.13.0  # the generated file imports it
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
| `--prefix <Name>` | `App` | class names: `<Name>Colors`, `<Name>Typography`, `<Name>FixedColors` |
| `--check` | | do not write; exit 1 if the file is missing or out of date |

Commit the generated file. Run the command again whenever:

- `design_tokens.json` changes, or
- you upgrade `sinaedle_design_system` (core tokens may have changed).

To catch a forgotten run, add the same command with `--check` to CI.

Do not edit the generated file by hand: the next run overwrites it.

#### 4. Build the ThemeData

Create a light and a dark `ThemeData` from the generated colors. Three things are required:

- `fontFamily: SdsFont.family`: applies Pretendard to every text, Material widgets included.
- `extensions: [colors]`: makes `context.colors` (`AppColors.of(context)`) return the colors of the current theme.
- a `ColorScheme` built from the tokens, so Material widgets (`FilledButton`, `TextField`, `AppBar`, ...) use your colors instead of Material defaults.

```dart
// lib/app/theme/app_theme.dart
import 'package:material_ui/material_ui.dart';
import 'package:sinaedle_design_system/sinaedle_design_system.dart';

import 'design_tokens.g.dart';

class AppTheme {
  AppTheme._();

  static final ThemeData light = _build(AppColors.light, Brightness.light);
  static final ThemeData dark = _build(AppColors.dark, Brightness.dark);

  static ThemeData _build(AppColors c, Brightness brightness) {
    // Semantic tokens only: each picks a different palette color in light and dark,
    // so the same mapping works for both themes.
    final scheme = ColorScheme(
      brightness: brightness,
      primary: c.bgBrand,
      onPrimary: c.textOnColor,
      primaryContainer: c.bgBrandSubtle,
      onPrimaryContainer: c.textBrand,
      secondary: c.bgBrand,
      onSecondary: c.textOnColor,
      error: c.bgDanger,
      onError: c.textOnColor,
      errorContainer: c.bgDangerSubtle,
      onErrorContainer: c.textDanger,
      surface: c.bgDefault,
      onSurface: c.textStrong,
      onSurfaceVariant: c.textMuted,
      surfaceContainerLowest: c.bgDefault,
      surfaceContainerLow: c.bgDefault,
      surfaceContainer: c.bgElevated,
      surfaceContainerHigh: c.bgElevated,
      surfaceContainerHighest: c.bgElevated,
      outline: c.borderStrong,
      outlineVariant: c.borderDefault,
      shadow: c.black, // palette: black in every theme
      scrim: c.black,
      inverseSurface: c.bgInverse,
      onInverseSurface: c.textInverse,
      inversePrimary: c.textBrand,
    );

    return ThemeData(
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor: c.bgDefault,
      fontFamily: SdsFont.family,
      extensions: [c],
    );
  }
}
```

The mapping above matches the web [semantic tokens](#semantic-tokens): `--bgDefault` for the page, `--textDefault` for text, `--bgBrand` for primary buttons. `ColorScheme` takes opaque colors, so it uses `bgElevated` rather than `bgSubtle`/`bgMuted` (white tints in dark). Adjust it to your design, using semantic tokens only.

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
Text('Error', style: AppTypography.caption1.copyWith(color: context.colors.textDanger));

Container(
  color: context.colors.bgSubtle,
  child: Icon(Icons.star, color: context.colors.textBrand),
);

// alpha, like withAlpha(cssVar.bgBrand, 0.3) on the web
context.colors.bgBrand.withValues(alpha: 0.3);

// many tokens in one build: read once
final colors = context.colors;
```

- Every token, core and project, is a field of `AppColors`: `colors.textDefault`, `colors.bgBrand`, `colors.main50`, ... Use the [semantic tokens](#semantic-tokens) in widgets: palette colors (`colors.grey05`, `colors.main50`) are the same in every theme.
- `context.colors` is a shorthand for `AppColors.of(context)` (a generated `BuildContext` extension, `AppColorsContext`). Both return the colors of the current theme and make the widget rebuild when the theme changes. A widget that uses them cannot be `const`.
- The extension is generated next to `AppColors`, so it comes with the same import. With another `--prefix` it is `<Name>ColorsContext`, and the getter is still `colors`.
- Avoid `AppColors.light.main50` in widgets: it ignores the current theme. Use it only where there is no `BuildContext` and the color must not change with the theme. For an area whose colors must not change, see [Fixed colors area](#fixed-colors-area).

#### Fixed colors area

For an area that must keep one theme whatever the app theme (e.g. always light in dark mode), wrap it with `AppFixedColors` (on the web, `<div class="light">`: see [Fixed Theme Area](#fixed-theme-area)). Inside it, `context.colors` (and `AppColors.of(context)`) returns the given colors, so the widgets in it need no change:

```dart
AppFixedColors(
  colors: AppColors.light, // or AppColors.dark, AppColors.sepia, ...
  child: const PromoBanner(), // context.colors here → light
);
```

- Only the color tokens change. Material widgets in the area (`FilledButton`, `TextField`, ...) and the default text color still follow the app's `ColorScheme`. To fix those too, wrap with the full `ThemeData` instead: `Theme(data: AppTheme.light, child: ...)`.
- Other `ThemeExtension`s of the app stay as they are.
- The class is named after `--prefix`: `<Name>FixedColors`.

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
| Colors stay light in dark mode | `extensions: [c]` is missing from one `ThemeData`, or a widget uses `AppColors.light` directly. Without the extension, `context.colors` (`AppColors.of`) falls back to `light` or `dark` by brightness. |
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
| `var(--textStrong)`, `cssVar.textStrong` | `context.colors.textStrong` |
| `colors.textStrong` (value now) | `context.colors.textStrong` |
| `withAlpha(cssVar.main50, 0.3)` | `colors.main50.withValues(alpha: 0.3)` |
| `var(--radius-m)`, `radius.m` | `SdsRadius.m` |
| `setTheme('dark')` | `MaterialApp(themeMode: ThemeMode.dark)` |
| `<div class="light">` (fixed theme area) | `AppFixedColors(colors: AppColors.light, child: ...)` |
| `getSystemTheme()`, `onSystemThemeChange` | `ThemeMode.system` (or `MediaQuery.platformBrightnessOf(context)`) |
| `themes`, `isTheme(name)` | `AppColors.themes`, `AppColors.themes.containsKey(name)` |

## Maintaining this library

### Core tokens

Shared values live in `tokens/core.json`. After editing it, run:

```bash
npm run generate
```

It rewrites the generated files of both platforms: `src/color/constants.ts`, `src/typography/constants.ts`, `src/radius/constants.ts`, `src/styles/tokens.css`, `flutter/lib/src/generated/*.dart`. Do not edit those by hand. `npm run build` runs `npm run generate:check` first and fails if any of them is out of date. `npm install` also runs the build (`prepare`), so it fails the same way until you run `npm run generate`.

Notes on the core colors:

- `palette` has one value per color, the same in every theme. `05` is the lightest step of a scale, `95` the darkest.
- `semanticColor` maps each role to a palette color (or a required project token such as `main50`) per theme, as `{token}`. It may not refer to another semantic token. Light and dark must list the same keys. Check contrast when changing a mapping: text tokens should stay at 4.5:1 on their background.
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
