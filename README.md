# See2Work

Research project page for **See2Work**, a benchmark for visual professional work.

The site includes 120 task descriptions, nine professional domains, the leaderboard, research findings, papers and an interactive nine-character stage.

## Preview locally

Requires Python 3. From this directory run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py -3 -m http.server 8000 --bind 127.0.0.1`.

Then open http://127.0.0.1:8000/. Keep the terminal open while viewing.
Serve the directory over HTTP; directly opening `index.html` does not support the JavaScript modules and data requests.

## Hosting

This is a static HTML/CSS/JavaScript site. All runtime libraries, fonts, images and data are included locally. No model API key, package installation or backend is required. The interactive stage uses WebGL where available and has a static fallback.

GitHub Pages publishes the root of the `main` branch. `.nojekyll` keeps the assets unchanged.
