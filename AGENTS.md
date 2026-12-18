## Project rules

- Audio analysis runs entirely in the browser (`src/lib/audio/*`, `src/lib/analysis.ts`); keep DSP pure and free of React so it stays unit-testable in vitest.
- Verdict, reliability and quality thresholds live only in `src/lib/analysis.ts` decision functions; `src/test/analysis.test.ts` pins them — update both together.
- Demo preset clips are synthesized procedurally from seeds (`src/lib/audio/presets.ts`), never shipped as audio files, so they stay reproducible.
- The app has no sign-in (the user had login removed): scan history, settings, saved voices and the user's trained model persist in the visitor's own browser via `src/lib/store.ts` and `src/lib/model.ts` (localStorage, sync reads through useSyncExternalStore); audio blobs are never persisted. There is no backend; app code does not use any server database.
- Console pages are `src/routes/_console.*.tsx` under the pathless `_console` layout (sidebar shell) and open without any gate.
- Speaker matching lives in `src/lib/voiceprint.ts` (voiceprint extraction, similarity, MATCH/POSSIBLE thresholds, MAX_VOICES); `src/test/voiceprint.test.ts` pins them — update both together.
- The voice library stores voiceprints only (never audio) in the browser via `src/lib/store.ts`; scans attach the result as `ScanReport.voiceMatch`.
- The animated page background is the user's reference video kept in the repo (`public/background.mp4` + `public/background-poster.jpg`, compressed with ffmpeg), so the app also runs from the GitHub copy; `NebulaBackground` shows the poster for reduced-motion users.
- The built-in voice dataset (Kaggle Fake-or-Real, half human, half AI) is generated, never hand-edited: `tools/download-dataset.py` picks the clips, `tools/build-dataset.ts` writes `public/voice-dataset.json` (voiceprints, labels, detector scores) and `src/data/dataset-model.json` (detector weights and measured accuracy) using the app's own `src/lib/model.ts` features, so browser and training features cannot drift apart.
- Every accuracy figure shown in the UI is read from `src/data/dataset-model.json`; never type one in. `accuracy` is the held-out split, `crossSourceAcc` the unseen-speaker/generator check — show both where accuracy is explained.
- Dataset audio lives in the repo as `public/dataset/voices-NN.mp3` (50 clips each, addressed by `sprite` + `offset`) so the app can also play them from the GitHub/Vercel copy; user-saved voices still store voiceprints only.
- `runAnalysis` scores uploads and recordings with the user's trained model if present, otherwise the dataset model; presets (and `{ model: null }`) use the pitch heuristic, which the preset tests pin.
