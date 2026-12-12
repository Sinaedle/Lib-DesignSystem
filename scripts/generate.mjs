#!/usr/bin/env node
// Generates the shared (core) token code of every platform from tokens/core.json.
// Product themes (main/sub/... colors, typography map) are not here: each project
// defines its own design_tokens.json (see README "Project tokens").
//
//   node scripts/generate.mjs           write generated files
//   node scripts/generate.mjs --check   fail if a generated file is missing or out of date
//
// Outputs
//   Web (TS/CSS):   src/color/constants.ts, src/typography/constants.ts, src/radius/constants.ts, src/styles/tokens.css
//   Flutter (Dart): flutter/lib/src/generated/core.g.dart, flutter/lib/src/generated/core_data.g.dart,
//                   flutter/pubspec.yaml version

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');

const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const core = readJson('tokens/core.json');
const pkg = readJson('package.json');

const DART_PACKAGE = 'sinaedle_design_system';
const TS_HEADER = '// AUTO-GENERATED from tokens/core.json by scripts/generate.mjs. Do not edit.\n';
const CSS_HEADER = '/* AUTO-GENERATED from tokens/core.json by scripts/generate.mjs. Do not edit. */\n';
const DART_HEADER = '// AUTO-GENERATED from tokens/core.json by scripts/generate.mjs. Do not edit.\n';

// ─────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────
const errors = [];
const fail = (msg) => errors.push(msg);
const HEX = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;
const IDENT = /^[a-z][A-Za-z0-9]*$/;

// Palette: one color per name, the same in every theme. What changes with the theme is which
// palette color each semantic color refers to.
const { palette } = core;
for (const [k, v] of Object.entries(palette)) {
  if (!IDENT.test(k)) fail(`palette: "${k}" must be a camelCase identifier`);
  if (!HEX.test(v)) fail(`palette.${k}: "${v}" must be #RRGGBB or #RRGGBBAA`);
}

// Semantic colors: names by role, each a reference "{token}" to a palette token or a required
// project token (main05, sub50, ...), chosen per theme. Not to another semantic color, so no cycles.
const REFERENCE = /^\{([A-Za-z][A-Za-z0-9]*)\}$/;
const { light: semanticLight, dark: semanticDark } = core.semanticColor;
const referable = new Set([...Object.keys(palette), ...core.requiredColorTokens]);
for (const [name, map] of Object.entries(core.semanticColor)) {
  for (const [k, v] of Object.entries(map)) {
    if (!IDENT.test(k)) fail(`semanticColor.${name}: "${k}" must be a camelCase identifier`);
    if (referable.has(k)) fail(`semanticColor.${name}: "${k}" is already a palette or required token`);
    const target = REFERENCE.exec(v)?.[1];
    if (!target || !referable.has(target)) {
      fail(`semanticColor.${name}.${k}: "${v}" must be {token}, a palette or required token`);
    }
  }
}
for (const k of Object.keys(semanticLight)) if (!(k in semanticDark)) fail(`semanticColor.dark: missing "${k}"`);
for (const k of Object.keys(semanticDark)) if (!(k in semanticLight)) fail(`semanticColor.dark: unexpected "${k}"`);

// Core colors: the palette, then the semantic colors. References are resolved with the project
// tokens by createColor and the Flutter generator.
const coreLight = { ...palette, ...semanticLight };
const coreDark = { ...palette, ...semanticDark };

const typo = core.typography;
for (const size of typo.sizes) {
  const lh = typo.lineHeightBySize[size];
  if (!lh) fail(`typography.lineHeightBySize: missing ${size}`);
  else for (const p of typo.lineHeights) if (typeof lh[p] !== 'number') fail(`typography.lineHeightBySize.${size}: missing ${p}`);
  if (!typo.lineHeights.includes(typo.defaultLineHeightBySize[size])) fail(`typography.defaultLineHeightBySize.${size}: invalid`);
  if (typeof typo.letterSpacingPercentBySize[size] !== 'number') fail(`typography.letterSpacingPercentBySize: missing ${size}`);
}
for (const [token, px] of Object.entries(core.radius)) {
  if (!/^[0-9]?[a-z]+$/.test(token)) fail(`radius: invalid token "${token}"`);
  if (typeof px !== 'number') fail(`radius.${token}: must be a number`);
}

if (errors.length) {
  console.error(`tokens/core.json is invalid:\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
const outputs = new Map();
const emit = (path, content) => outputs.set(path, content);

const literal = (value, indent = 0, { quoteKeys = false } = {}) => {
  const pad = '  '.repeat(indent);
  const next = (v) => literal(v, indent + 1, { quoteKeys });
  if (Array.isArray(value)) return `[\n${value.map((v) => `${pad}  ${next(v)},`).join('\n')}\n${pad}]`;
  if (value && typeof value === 'object') {
    const keyOf = (k) => (!quoteKeys && /^[A-Za-z_$][\w$]*$/.test(k) ? k : /^\d+$/.test(k) && quoteKeys === 'dartInt' ? k : `'${k}'`);
    return `{\n${Object.entries(value).map(([k, v]) => `${pad}  ${keyOf(k)}: ${next(v)},`).join('\n')}\n${pad}}`;
  }
  return typeof value === 'string' ? `'${value}'` : String(value);
};
const bySize = (obj) => Object.fromEntries(typo.sizes.map((s) => [s, obj[s]]));
// '4xs' → 'xs4', '2xl' → 'xl2': Dart identifiers cannot start with a digit.
const dartRadiusName = (token) => token.replace(/^(\d)(.+)$/, '$2$1');

// ─────────────────────────────────────────────
// Web
// ─────────────────────────────────────────────
emit('src/color/constants.ts', `${TS_HEADER}
export const REQUIRED_COLOR_TOKENS = ${literal(core.requiredColorTokens)} as const;

/** Core palette colors: the same in every theme, so a project changes them in \`palette\`, not in a theme. */
export const CORE_PALETTE_TOKENS = ${literal(Object.keys(palette))} as const;

export const defaultLightColors = ${literal(coreLight)} as const;

export const defaultDarkColors = ${literal(coreDark)} as const;
`);

emit('src/typography/constants.ts', `${TS_HEADER}
import type { LineHeightBySize, LineHeightDefaultBySizeType } from './tokens';

export const REQUIRED_TYPO_TOKENS = ${literal(typo.requiredTokens)} as const;

export const WEIGHTS = ${literal(typo.weights)} as const;

export const SIZES = ${literal(typo.sizes)} as const;

export const LINE_HEIGHTS = ${literal(typo.lineHeights)} as const;

export const LINE_HEIGHT_BY_SIZE: LineHeightBySize = ${literal(bySize(typo.lineHeightBySize))};

export const LINE_HEIGHT_DEFAULT_BY_SIZE: LineHeightDefaultBySizeType = ${literal(bySize(typo.defaultLineHeightBySize))};

export const LETTER_SPACING_PERCENT_BY_SIZE: Record<typeof SIZES[number], number> = ${literal(bySize(typo.letterSpacingPercentBySize))};
`);

emit('src/radius/constants.ts', `${TS_HEADER}
export const RADIUS_PX = ${literal(core.radius)} as const;

export const RADIUS_TOKENS = ${literal(Object.keys(core.radius))} as const;
`);

emit('src/styles/tokens.css', `${CSS_HEADER}:root {
  /* radius */
${Object.entries(core.radius).map(([k, v]) => `  --radius-${k}: ${v}px;`).join('\n')}
}
`);

// ─────────────────────────────────────────────
// Flutter
// ─────────────────────────────────────────────
emit('flutter/lib/src/generated/core.g.dart', `${DART_HEADER}
/// Radius tokens in logical pixels. \`4xs\` is \`xs4\`, \`2xl\` is \`xl2\`.
abstract final class SdsRadius {
${Object.entries(core.radius).map(([k, v]) => `  static const double ${dartRadiusName(k)} = ${v};`).join('\n')}
}

/// Font family bundled with this package. Use as \`ThemeData(fontFamily: SdsFont.family)\`.
abstract final class SdsFont {
  static const String family = 'packages/${DART_PACKAGE}/${typo.fontFamily}';
}
`);

// Plain data (no Flutter import) for the project-token generator in bin/generate.dart.
const dartStrMap = (obj, indent) => literal(obj, indent, { quoteKeys: true });
const dartIntMap = (obj, indent) => literal(obj, indent, { quoteKeys: 'dartInt' });
emit('flutter/lib/src/generated/core_data.g.dart', `${DART_HEADER}
const Map<String, String> coreLightColors = ${dartStrMap(coreLight)};

const Map<String, String> coreDarkColors = ${dartStrMap(coreDark)};

const List<String> requiredColorTokens = ${literal(core.requiredColorTokens)};

/// Core palette colors: the same in every theme, so a project changes them in \`palette\`, not in a theme.
const List<String> corePaletteTokens = ${literal(Object.keys(palette))};

const List<String> requiredTypoTokens = ${literal(typo.requiredTokens)};

const Map<String, int> fontWeights = ${dartStrMap(typo.weights)};

const List<int> fontSizes = ${literal(typo.sizes)};

const List<String> lineHeights = ${literal(typo.lineHeights)};

const Map<int, Map<String, int>> lineHeightBySize = ${dartIntMap(bySize(typo.lineHeightBySize))};

const Map<int, String> defaultLineHeightBySize = ${dartIntMap(bySize(typo.defaultLineHeightBySize))};

const Map<int, num> letterSpacingPercentBySize = ${dartIntMap(bySize(typo.letterSpacingPercentBySize))};
`);

// Keep the Dart package version in step with the npm package.
const pubspecPath = 'flutter/pubspec.yaml';
emit(pubspecPath, readFileSync(join(ROOT, pubspecPath), 'utf8').replace(/^version: .*$/m, `version: ${pkg.version}`));

// ─────────────────────────────────────────────
// Write or check
// ─────────────────────────────────────────────
const normalize = (s) => s.replace(/\r\n/g, '\n');
const stale = [];
for (const [path, content] of outputs) {
  const abs = join(ROOT, path);
  const current = existsSync(abs) ? normalize(readFileSync(abs, 'utf8')) : null;
  if (current === normalize(content)) continue;
  if (CHECK) {
    stale.push(path);
  } else {
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
    console.log(`wrote ${path}`);
  }
}

if (CHECK && stale.length) {
  console.error(`Generated files are out of date. Run \`npm run generate\`:\n  - ${stale.join('\n  - ')}`);
  process.exit(1);
}
console.log(CHECK ? 'Generated files are up to date.' : `Done (${outputs.size} files checked).`);
