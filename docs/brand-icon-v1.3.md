# Brandbook / Media Kit — Icon presentation v1.3

## Icon presentation v1.3 — approved 2026-12-01

The owner approved a dark app-matched base (#101019, existing .app --base) with two soft violet #8837F8 radial glows at upper-left and lower-right, each 55% peak opacity and fading to zero at 60% radius. This replaces the old solid-black icon background in the v1.2 Brandbook/Media Kit; the official logo SVG v1.2 remains unchanged (Git blob 0968e90b6ef3d376db4b12aa92cca4ad8d865adf). Only icon presentation is v1.3, not application semver. Use [the exact composed icon](../src/brand/app-icon-v1.3.svg). Full-color icon and platform background layers use the same backdrop; transparent foregrounds, watermarks and optional monochrome remain unchanged. Preserve safe zones and OS masks. No change to theme palette or functional UI icons. Storybook AppIconsV13 includes actual shared AppBrandIcon and both surfaces; home header uses the same SVG. Technical raster exports via icons:generate/icons:native, including Android adaptive background PNG and Icon Composer background layer. PNG is RGB without pre-rounded corners. Native builds and external bot/GitHub avatar replacement require separate platform actions. CI and device acceptance pending. Original PDF v1.2 remains a historical source; this dated amendment supersedes its solid-black icon instruction only. Other brand standards remain in force.


![Approved application icon](../src/brand/app-icon-v1.3.svg)

| Format | Use |
|---|---|
| 1024 RGB PNG | iOS, Telegram avatar, App Store |
| 512 RGB PNG | Google Play |
| 192/512 PNG | web manifest, separate maskable safe zone |
| ICO / ICNS | desktop |
| Adaptive background/foreground | Android and Apple Icon Composer |
| Transparent PNG/SVG | unchanged master for overlays |

Generate using npm run icons:generate / npm run icons:native. The base and glows are approved for application icons only, not a replacement for the general product palette.
