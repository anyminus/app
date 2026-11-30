# Motion Studio

All motion graphics, marketing clips, logo reveals and previews must follow the current [Brandbook and Media Kit policy](brand-assets.md). Use the exact supplied master logo; animation may move the composition only within approved identity rules, not invent or replace the mark. Any new identity variant requires owner approval.

Public gallery: https://anyminus.github.io/app/motion/

The independent `motion-design` branch contains the Remotion source and render workflow. Every successful render exports 19 MP4 and 19 PNG previews and publishes the generated files to the dedicated `motion-media` branch. Only generated files live there. The production Pages workflow is triggered by the completed successful render workflow, retains its normal CI gates, and includes the gallery at /motion/ on every deployment. Initial bootstrap reads the last successful render's artifacts if the generated branch does not yet exist. Failure to retrieve motion assets does not block production Pages.

No production application source or release tag changes are required for gallery-only infrastructure. The website remains at /app/. Videos have native controls, loop, fullscreen where supported, direct MP4 download, and portrait/landscape switching. The app's CI/build number still advances as usual on Pages builds. No official GitHub Release is created.

Shareable routes: `#all/9:16`, `#product/9:16`, `#life/9:16`, `#logo/9:16`, `#logo/16:9`. Bare category hashes default to portrait. Browser history restores tab and format. Product and lifestyle clips are portrait only.
