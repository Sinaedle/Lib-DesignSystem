// Generates a project's Dart color and typography tokens from its design_tokens.json,
// merged with the core tokens of this package, exactly as the web `createColor` does.
//
//   dart run sinaedle_design_system:generate [options]
//
//   --input <path>    project token file (default: design_tokens.json)
//   --output <path>   generated Dart file (default: lib/design_tokens.g.dart)
//   --prefix <name>   class name prefix: <prefix>Colors, <prefix>Typography (default: App)
//   --check           do not write; exit 1 if the output is missing or out of date
//
// design_tokens.json:
//   {
//     "color": {
//       "palette": { "main05": "#FFF5F2", ... },            (optional) the same in every theme
//       "light": { "bgHighlight": "{main05}", ... }, "dark": { ... }, "<extra theme>": { ... }
//     },
//     "typography": { "body1": { "primitive": "18-Medium", "lineHeight": "170%", "letterSpacing": "-1%" }, ... }
//   }

import 'dart:convert';
import 'dart:io';

import 'package:sinaedle_design_system/src/generated/core_data.g.dart';

void main(List<String> args) {
  final options = _parseArgs(args);
  final input = options['input'] ?? 'design_tokens.json';
  final output = options['output'] ?? 'lib/design_tokens.g.dart';
  final prefix = options['prefix'] ?? 'App';
  final check = options.containsKey('check');

  final file = File(input);
  if (!file.existsSync()) _exit('Token file not found: $input');

  final Object? json;
  try {
    json = jsonDecode(file.readAsStringSync());
  } on FormatException catch (e) {
    _exit('$input is not valid JSON: ${e.message}');
  }

  final tokens = _validate(json, input);
  final code = _generate(tokens, prefix: prefix, source: input);

  final out = File(output);
  final current = out.existsSync() ? out.readAsStringSync().replaceAll('\r\n', '\n') : null;
  if (current == code) {
    stdout.writeln('$output is up to date.');
    return;
  }
  if (check) _exit('$output is out of date. Run `dart run sinaedle_design_system:generate`.');

  out.parent.createSync(recursive: true);
  out.writeAsStringSync(code);
  stdout.writeln('wrote $output');
}

// ─────────────────────────────────────────────
// Validation: the same rules for every project, so light/dark never drift apart.
// ─────────────────────────────────────────────
class _Tokens {
  _Tokens(this.colorThemes, this.typography);

  /// theme name → token → hex, merged with the core tokens and with every `{token}` resolved.
  /// Always has light and dark, light first, then extra themes.
  final Map<String, Map<String, String>> colorThemes;
  final Map<String, Map<String, Object?>> typography;
}

final _hex = RegExp(r'^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$');
final _reference = RegExp(r'^\{([A-Za-z][A-Za-z0-9]*)\}$');
final _ident = RegExp(r'^[a-z][A-Za-z0-9]*$');
const _reserved = {
  'assert', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'do', 'else', 'enum',
  'extends', 'false', 'final', 'finally', 'for', 'if', 'in', 'is', 'new', 'null', 'rethrow', 'return',
  'super', 'switch', 'this', 'throw', 'true', 'try', 'var', 'void', 'while', 'with', 'hashCode',
  'runtimeType', 'type', 'lerp', 'copyWith', 'of', 'themes', 'light', 'dark',
};

_Tokens _validate(Object? json, String source) {
  final errors = <String>[];
  void fail(String msg) => errors.add(msg);
  void checkIdent(String where, String key, {bool themeName = false}) {
    final reserved = _reserved.contains(key) && !(themeName && (key == 'light' || key == 'dark'));
    if (!_ident.hasMatch(key) || reserved) {
      fail('$where: "$key" must be a camelCase identifier and not a reserved name');
    }
  }

  if (json is! Map<String, Object?>) _exit('$source: top level must be an object');
  final color = json['color'];
  final typography = json['typography'];
  if (color is! Map<String, Object?>) _exit('$source: "color" must be an object');
  if (typography is! Map<String, Object?>) _exit('$source: "typography" must be an object');

  final themes = <String, Map<String, String>>{};
  for (final entry in color.entries) {
    final name = entry.key;
    final map = entry.value;
    checkIdent('color', name, themeName: true);
    if (map is! Map<String, Object?>) {
      fail('color.$name: must be an object');
      continue;
    }
    final resolved = <String, String>{};
    for (final token in map.entries) {
      checkIdent('color.$name', token.key);
      final value = token.value;
      if (name == 'palette' && (value is! String || !_hex.hasMatch(value))) {
        fail('color.palette.${token.key}: "$value" must be #RRGGBB or #RRGGBBAA');
      } else if (value is! String || !(_hex.hasMatch(value) || _reference.hasMatch(value))) {
        fail('color.$name.${token.key}: "$value" must be #RRGGBB, #RRGGBBAA or {token}');
      } else {
        resolved[token.key] = value;
      }
    }
    themes[name] = resolved;
  }

  // The palette: colors that are the same in every theme. Not a theme itself.
  final palette = themes.remove('palette') ?? const <String, String>{};
  final light = themes['light'];
  final dark = themes['dark'];
  if (light == null || dark == null) {
    fail('color: needs "light" and "dark"');
  } else {
    for (final key in requiredColorTokens) {
      if (!light.containsKey(key) && !palette.containsKey(key)) {
        fail('color.light: missing required "$key" (in palette or light)');
      }
    }
    for (final theme in const ['light', 'dark']) {
      for (final key in themes[theme]!.keys) {
        if (palette.containsKey(key) || corePaletteTokens.contains(key)) {
          fail('color.$theme.$key: a palette color; set it in "palette", the same in every theme');
        }
      }
    }
    // Dark must define every light key, or a token silently keeps its light value in dark mode.
    for (final key in light.keys) {
      if (!dark.containsKey(key)) fail('color.dark: missing "$key" (defined in light)');
    }
    for (final key in dark.keys) {
      if (!light.containsKey(key)) fail('color.dark: "$key" is not defined in light');
    }
    for (final theme in themes.entries) {
      if (theme.key == 'light' || theme.key == 'dark') continue;
      for (final key in theme.value.keys) {
        if (!light.containsKey(key) && !palette.containsKey(key) && !coreLightColors.containsKey(key)) {
          fail('color.${theme.key}: "$key" is not defined in light');
        }
      }
    }
  }

  final typo = <String, Map<String, Object?>>{};
  for (final key in requiredTypoTokens) {
    if (!typography.containsKey(key)) fail('typography: missing required "$key"');
  }
  for (final entry in typography.entries) {
    final where = 'typography.${entry.key}';
    checkIdent('typography', entry.key);
    final spec = entry.value;
    if (spec is! Map<String, Object?>) {
      fail('$where: must be an object');
      continue;
    }
    final primitive = spec['primitive'];
    final parts = primitive is String ? primitive.split('-') : const <String>[];
    if (parts.length != 2) {
      fail('$where.primitive: must look like "16-Medium"');
    } else {
      if (!fontSizes.contains(int.tryParse(parts[0]))) {
        fail('$where.primitive: size ${parts[0]} is not one of ${fontSizes.join(', ')}');
      }
      if (!fontWeights.containsKey(parts[1])) {
        fail('$where.primitive: weight "${parts[1]}" is not one of ${fontWeights.keys.join(', ')}');
      }
    }
    final lineHeight = spec['lineHeight'];
    if (lineHeight != null && !lineHeights.contains(lineHeight)) {
      fail('$where.lineHeight: must be one of ${lineHeights.join(', ')}');
    }
    final letterSpacing = spec['letterSpacing'];
    if (letterSpacing != null && _percent(letterSpacing) == null) {
      fail('$where.letterSpacing: must be a number or "<number>%"');
    }
    typo[entry.key] = spec;
  }

  // References, once the values are well-formed: unknown tokens and cycles.
  // Same merge as the web createColor: core defaults, then the project; extra themes start from
  // light before resolving, so an inherited "{main50}" becomes the extra theme's own main50.
  // Light first, dark second, then extra themes, as the web createColor orders them.
  final resolved = <String, Map<String, String>>{};
  if (errors.isEmpty) {
    final rawLight = {...coreLightColors, ...palette, ...themes['light']!};
    final raw = <String, Map<String, String>>{
      'light': rawLight,
      'dark': {...coreDarkColors, ...palette, ...themes['dark']!},
      for (final e in themes.entries)
        if (e.key != 'light' && e.key != 'dark') e.key: {...rawLight, ...e.value},
    };
    for (final e in raw.entries) {
      final own = (e.key == 'light' || e.key == 'dark' ? e.value : themes[e.key]!).keys.toSet();
      resolved[e.key] = _resolveReferences(e.key, e.value, own, fail);
    }
  }

  if (errors.isNotEmpty) _exit('$source is invalid:\n  - ${errors.join('\n  - ')}');
  return _Tokens(resolved, typo);
}

/// Replaces every `{token}` of one merged theme by the color it leads to, following chains.
/// Errors are reported only for the keys in [own] (the tokens the theme itself defines), so a
/// mistake inherited by an extra theme is reported once, at its source.
Map<String, String> _resolveReferences(
  String theme,
  Map<String, String> merged,
  Set<String> own,
  void Function(String) fail,
) {
  final colors = <String, String>{};
  final failed = <String>{};
  void report(String key, String message) {
    if (own.contains(key)) fail('color.$theme.$key: $message');
  }

  String? resolve(String key, List<String> path) {
    if (colors.containsKey(key)) return colors[key];
    if (failed.contains(key)) return null;
    final target = _reference.firstMatch(merged[key]!)?.group(1);
    if (target == null) return colors[key] = merged[key]!;

    if (path.contains(target)) {
      final cycle = [...path.sublist(path.indexOf(target)), target];
      failed.addAll(cycle);
      final culprit = cycle.firstWhere(own.contains, orElse: () => key);
      report(culprit, 'circular reference ${cycle.map((k) => '{$k}').join(' → ')}');
      return null;
    }
    if (!merged.containsKey(target)) {
      failed.add(key);
      report(key, '"{$target}" refers to an unknown token');
      return null;
    }
    final value = resolve(target, [...path, target]);
    if (value == null) {
      failed.add(key);
      return null;
    }
    return colors[key] = value;
  }

  for (final key in merged.keys) {
    resolve(key, [key]);
  }
  return colors;
}

num? _percent(Object? value) => switch (value) {
      num n => n,
      String s => num.tryParse(s.endsWith('%') ? s.substring(0, s.length - 1) : s),
      _ => null,
    };

// ─────────────────────────────────────────────
// Code generation
// ─────────────────────────────────────────────
String _generate(_Tokens tokens, {required String prefix, required String source}) {
  final colors = '${prefix}Colors';
  final typography = '${prefix}Typography';
  final fixedColors = '${prefix}FixedColors';

  final resolved = tokens.colorThemes;
  final keys = resolved['light']!.keys.toList();

  String dartColor(String hex) {
    final h = hex.substring(1).toUpperCase();
    final argb = h.length == 8 ? h.substring(6) + h.substring(0, 6) : 'FF$h';
    return 'Color(0x$argb)';
  }

  String instance(Map<String, String> map) =>
      '$colors(\n${keys.map((k) => '    $k: ${dartColor(map[k]!)},').join('\n')}\n  )';

  String textStyle(Map<String, Object?> spec) {
    final parts = (spec['primitive'] as String).split('-');
    final size = int.parse(parts[0]);
    final weight = fontWeights[parts[1]]!;
    final lineHeightKey = (spec['lineHeight'] as String?) ?? defaultLineHeightBySize[size]!;
    final lineHeightPx = lineHeightBySize[size]![lineHeightKey]!;
    final percent = spec['letterSpacing'] == null
        ? letterSpacingPercentBySize[size]!
        : _percent(spec['letterSpacing'])!;
    final spacing = num.parse((percent / 100 * size).toStringAsFixed(6));
    return '''TextStyle(
    fontFamily: SdsFont.family,
    fontSize: $size,
    fontWeight: FontWeight.w$weight,
    height: $lineHeightPx / $size, // ${lineHeightPx}px
    letterSpacing: $spacing, // $percent%
    leadingDistribution: TextLeadingDistribution.even,
  )''';
  }

  final b = StringBuffer()
    ..writeln('// AUTO-GENERATED from $source by `dart run sinaedle_design_system:generate`. Do not edit.')
    ..writeln('// ignore_for_file: lines_longer_than_80_chars')
    ..writeln()
    ..writeln("import 'package:material_ui/material_ui.dart';")
    ..writeln("import 'package:sinaedle_design_system/sinaedle_design_system.dart';")
    ..writeln()
    ..writeln('/// Color tokens: the core tokens of sinaedle_design_system merged with')
    ..writeln('/// this project\'s. Register as a [ThemeExtension] and read with')
    ..writeln('/// `$colors.of(context)`.')
    ..writeln('@immutable')
    ..writeln('class $colors extends ThemeExtension<$colors> {')
    ..writeln('  const $colors({')
    ..writeln(keys.map((k) => '    required this.$k,').join('\n'))
    ..writeln('  });')
    ..writeln()
    ..writeln(keys.map((k) => '  final Color $k;').join('\n'))
    ..writeln()
    ..writeln(resolved.entries.map((e) => '  static const ${e.key} = ${instance(e.value)};').join('\n\n'))
    ..writeln()
    ..writeln('  /// Theme names, as in the web `themes`.')
    ..writeln('  static const Map<String, $colors> themes = {')
    ..writeln(resolved.keys.map((n) => "    '$n': $n,").join('\n'))
    ..writeln('  };')
    ..writeln()
    ..writeln('  static $colors of(BuildContext context) =>')
    ..writeln('      Theme.of(context).extension<$colors>() ??')
    ..writeln('      (Theme.of(context).brightness == Brightness.dark ? dark : light);')
    ..writeln()
    ..writeln('  @override')
    ..writeln('  $colors copyWith({')
    ..writeln(keys.map((k) => '    Color? $k,').join('\n'))
    ..writeln('  }) {')
    ..writeln('    return $colors(')
    ..writeln(keys.map((k) => '      $k: $k ?? this.$k,').join('\n'))
    ..writeln('    );')
    ..writeln('  }')
    ..writeln()
    ..writeln('  @override')
    ..writeln('  $colors lerp(covariant ThemeExtension<$colors>? other, double t) {')
    ..writeln('    if (other is! $colors) return this;')
    ..writeln('    return $colors(')
    ..writeln(keys.map((k) => '      $k: Color.lerp($k, other.$k, t)!,').join('\n'))
    ..writeln('    );')
    ..writeln('  }')
    ..writeln('}')
    ..writeln()
    ..writeln('/// Shorthand for [$colors.of]: `context.colors.textStrong`.')
    ..writeln('extension ${colors}Context on BuildContext {')
    ..writeln('  $colors get colors => $colors.of(this);')
    ..writeln('}')
    ..writeln()
    ..writeln('/// Fixes the colors of a subtree, whatever the app theme: inside [child],')
    ..writeln('/// `$colors.of(context)` returns [colors]. For an area that must stay light')
    ..writeln('/// in dark mode: `$fixedColors(colors: $colors.light, child: ...)`.')
    ..writeln('///')
    ..writeln('/// Only the color tokens change. Material widgets inside still use the')
    ..writeln('/// app\'s ColorScheme; to fix those too, wrap with a `Theme` of a full')
    ..writeln('/// ThemeData instead, e.g. `Theme(data: AppTheme.light, child: ...)`.')
    ..writeln('class $fixedColors extends StatelessWidget {')
    ..writeln('  const $fixedColors({super.key, required this.colors, required this.child});')
    ..writeln()
    ..writeln('  /// The colors to use, e.g. `$colors.light`.')
    ..writeln('  final $colors colors;')
    ..writeln()
    ..writeln('  final Widget child;')
    ..writeln()
    ..writeln('  @override')
    ..writeln('  Widget build(BuildContext context) {')
    ..writeln('    final theme = Theme.of(context);')
    ..writeln('    return Theme(')
    ..writeln('      // Keeps the other extensions; a later entry of the same type replaces the earlier.')
    ..writeln('      data: theme.copyWith(extensions: [...theme.extensions.values, colors]),')
    ..writeln('      child: child,')
    ..writeln('    );')
    ..writeln('  }')
    ..writeln('}')
    ..writeln()
    ..writeln('/// Text styles. Same size, weight, line height and letter spacing as the')
    ..writeln('/// web `typo-*` classes. No color: combine with [$colors], e.g.')
    ..writeln('/// `$typography.body1.copyWith(color: colors.grey95)`.')
    ..writeln('abstract final class $typography {')
    ..writeln(tokens.typography.entries
        .map((e) => '  static const ${e.key} = ${textStyle(e.value)};')
        .join('\n\n'))
    ..writeln('}');
  return b.toString();
}

// ─────────────────────────────────────────────
// CLI helpers
// ─────────────────────────────────────────────
Map<String, String> _parseArgs(List<String> args) {
  const valued = {'input', 'output', 'prefix'};
  final result = <String, String>{};
  for (var i = 0; i < args.length; i++) {
    final arg = args[i];
    if (!arg.startsWith('--')) _exit('Unexpected argument: $arg');
    final eq = arg.indexOf('=');
    final name = arg.substring(2, eq == -1 ? null : eq);
    if (name == 'check') {
      result['check'] = '';
    } else if (valued.contains(name)) {
      final value = eq != -1 ? arg.substring(eq + 1) : (i + 1 < args.length ? args[++i] : null);
      if (value == null || value.isEmpty) _exit('--$name needs a value');
      result[name] = value;
    } else {
      _exit('Unknown option: --$name');
    }
  }
  if (result.containsKey('prefix') && !RegExp(r'^[A-Z][A-Za-z0-9]*$').hasMatch(result['prefix']!)) {
    _exit('--prefix must be PascalCase, e.g. App or Episode');
  }
  return result;
}

Never _exit(String message) {
  stderr.writeln(message);
  exit(1);
}
