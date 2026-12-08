/// Sinaedle design system for Flutter.
///
/// Core values come from `tokens/core.json` in this repository, the same source
/// as the web package `@sinaedle/design-system`. Each project defines its own
/// colors and typography in a `design_tokens.json` and generates its Dart
/// classes with:
///
///     dart run sinaedle_design_system:generate --prefix App
///
/// Do not edit `src/generated/`; change `tokens/core.json` and run
/// `npm run generate` at the repository root.
library;

export 'src/generated/core.g.dart';
