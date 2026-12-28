# Changelog

All notable changes to the TensorFare GPU Cloud Pricing Snapshot are documented here. The `version` field in `data/latest.json` uses `YYYY-MM`; Git tags/releases use `vYYYY.MM`.

## 2026-12-28 — Version 2026-12

- Formalized the snapshot version as `2026-12` (`version` field in `data/latest.json`).
- Added `DATA_DICTIONARY.md` with top-level JSON, offer and CSV field definitions, stable coverage definitions and limitation notes.
- Added `scripts/validate-dataset.mjs` and wired it into the scheduled refresh workflow before committing a snapshot.
- Clarified CC BY 4.0 license scope: covers the TensorFare-compiled standardized snapshot and documentation only; third-party trademarks, logos and original provider web pages are excluded; third-party source terms may also apply.
- Updated dataset landing page and repository links to `https://tensorfare.com/datasets/gpu-cloud-pricing`.
- Added `api_url`, `license_url`, `license_scope`, `definitions` and `notes` metadata to `data/latest.json`.

## Earlier snapshots

Daily snapshots have been committed since December 2026 under `Refresh GPU price snapshot (YYYY-MM-DD)`. These earlier commits used the same core offer fields but did not carry a formal `version` field or this changelog; consult git history for earlier generated files and `CITATION.cff` for citation metadata.