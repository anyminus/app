# Motion Studio

Public gallery: https://anyminus.github.io/app/motion/

The independent `motion-design` branch contains the Remotion source and render workflow. Every successful render exports 10 MP4 and 10 PNG previews and publishes the generated files to the dedicated `motion-media` branch. Only generated files live there. The production Pages workflow is triggered by the completed successful render workflow, retains its normal CI gates, and includes the gallery at /motion/ on every deployment. Initial bootstrap reads the last successful render's artifacts if the generated branch does not yet exist. Failure to retrieve motion assets does not block production Pages.

No production application source or release tag changes are required for gallery-only infrastructure. The website remains at /app/. Videos have native controls, loop, fullscreen where supported, direct MP4 download, and portrait/landscape switching. The app's CI/build number still advances as usual on Pages builds. No official GitHub Release is created.
