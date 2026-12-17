# Cinetic Studio v3.0.0

The complete upstream standalone skill is vendored under `.agents/skills/cinetic-studio/`, pinned to [v3.0.0 / ba59853731b5c1a8053fcdc979120f62921ce040](https://github.com/Leonxlnx/cinetic/tree/ba59853731b5c1a8053fcdc979120f62921ce040/skills/cinetic-studio). MIT license included. Do not edit upstream files locally; update the entire folder as a reviewed version bump. Read SKILL.md and its relevant references before producing a film. Keep film-specific sources outside the skill directory.

For local rendering: Python 3.10+ and FFmpeg with libx264/ffprobe. Optional dependencies: `python -m pip install numpy scipy skia-python uharfbuzz opencv-python-headless`. Existing Remotion projects remain supported; Cinetic Studio is renderer-independent. Installation does not run a render or change production. See [upstream instructions](https://github.com/Leonxlnx/cinetic/blob/ba59853731b5c1a8053fcdc979120f62921ce040/README.md).
