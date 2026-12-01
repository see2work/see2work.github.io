# See2Work

Research project page for **See2Work**, a benchmark for visual professional work.

The site includes 120 task descriptions, nine professional domains, the leaderboard, research findings, papers and an interactive nine-character stage.

## Preview locally

Requires Python 3. From this directory run:

```sh
python3 scripts/preview.py
```

On Windows, use `py -3 scripts/preview.py`.

Then open http://127.0.0.1:8000/. Keep the terminal open while viewing.
The preview server supports byte ranges so video seeking works locally.
Serve the directory over HTTP; directly opening `index.html` does not support the JavaScript modules and data requests.

## Hosting

This is a static HTML/CSS/JavaScript site. All runtime libraries, fonts, images and data are included locally. No model API key, package installation or backend is required. The interactive stage uses WebGL where available and has a static fallback.

GitHub Pages publishes the root of the `main` branch. `.nojekyll` keeps the assets unchanged.

## Task data

The 120 public task URLs retain their original IDs. Their instructions and rubrics
come directly from `see2work-links-hf-candidate`, with the mapping to release IDs
and SHA-256 fingerprints in `assets/data/task-release.json`. The downloadable
`TASK.md` and `rubric.json` preserve the candidate bytes. Task bundles embed the
same content; the browser renders the English source directly without translation
dictionaries.

Display cards are derived from the candidate because the release has no standalone
task-card file. Existing titles, occupations, domain/scenario labels and difficulty
labels remain catalog metadata. Requirements and deliverables come from the final
commission and rubric, including required engineering files excluded from assessment.
The input manifest combines the candidate's `input-sources.csv` with its retained
input inventory. The task catalogue hosts source metadata. The featured dossiers additionally include short,
credited video excerpts and document thumbnails under `assets/media/featured/`.
`assets/media/coffee/` contains full-length web previews, eight source recordings,
and the delivered REAPER project record for the Coffee Run case study.
The standalone RPP requires its original `Media/` folder; web audio previews do
not replace that collected project. Source and derivative records accompany both showcases.

Run `python3 scripts/verify-task-release.py` to check all 120 tasks and their
downloadable representations. To import another verified candidate snapshot, run
`scripts/sync-final-candidate.py --help` for its required source arguments.
