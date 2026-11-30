# Anyminus Motion Design — 1.0.0

Isolated motion-only branch. Do not merge into main: it intentionally contains no application or production deploy workflows.

Five deterministic Remotion compositions, each in portrait 1080×1920 and landscape 1920×1080, 6 seconds / 30 fps. MP4 H.264, silent draft, plus still previews. InfiniteWave uses a periodic background and mark scale. SonicPulse is an illustrative rhythmic pulse, not audio analysis. The vector logo is the five-surface v1.2 reconstruction (not a pixel-identical raster master).

## Local
```sh
npm install
npm run studio
npx remotion render src/index.jsx LiquidRibbon-Vertical out/LiquidRibbon-Vertical.mp4 --gl=swangle
```

## GitHub Actions
Push to motion-design to start the rendering matrix. Download the per-composition artifacts from the Actions run page. No secrets, app deploy, release, or third-party AI video generation. Check Remotion license eligibility before commercial use. Copy only approved outputs or assets into production separately.

## Public Motion Studio

https://anyminus.github.io/app/motion/

After all ten renders succeed, the publish job updates the generated-only motion-media branch atomically. The main Pages workflow then assembles the public gallery while retaining normal production CI gates. Every later production deployment includes the same persistent videos. No formal release is created. Do not merge this source branch into main.
