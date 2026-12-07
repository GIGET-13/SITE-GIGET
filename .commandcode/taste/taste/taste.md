# Taste
- Standardizes on Biome for linting/formatting in JS projects; prefers removing ESLint entirely in favor of Biome. Confidence: 0.9
- Wants knip installed and configured in every project (backend, frontend) to catch unused dependencies/exports. Confidence: 0.85
- Prefers copying configuration conventions from existing sibling/reference repos in the monorepo (e.g. `../api`, `../viaedomo`) rather than inventing new setups. Confidence: 0.8
- Expects fixes to be fully applied — no skipping suggested fixes, no leaving checks failing ("sans tricher"); running `lint`/`knip` must end clean. Confidence: 0.9
- Rejects "cheating" workarounds: unused deps/exports/files must be genuinely deleted or de-exported, not silenced via `ignoreDependencies`/`ignoreFiles`/`ignoreIssues` config. Confidence: 0.75
- Accepts setting up tooling config first without fixing the issues it surfaces when explicitly scoped that way (separate config work from error cleanup). Confidence: 0.6
- Pastes raw command output (knip/lint logs) as the task brief and expects the agent to triage all of it, item by item. Confidence: 0.75
- Communicates in French and expects French replies. Confidence: 0.8
- After large refactors, asks explicitly to prove nothing was broken: run the test suite and exercise every page/route for runtime errors, not just lint/build passing. Confidence: 0.6
