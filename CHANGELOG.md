# Changelog

All notable changes to the TensorFare GPU Cloud Pricing Snapshot are documented here. The `version` field in `data/latest.json` uses `YYYY-MM`; Git tags/releases use `vYYYY.MM`.

## 2026-12-29 — Zenodo archive and DOI

- Published version `2026-12` to Zenodo: version DOI `10.5281/zenodo.25735442`, concept DOI `10.5281/zenodo.25735441`.
- Added the DOI to `CITATION.cff`, `DATA_CARD.md`, `README.md`, `docs/index.html` and the README/pages generator in `scripts/update-dataset.mjs`.
- No data files or schema changed in this metadata-only update.

## 2026-12-28 — Data Card and citation metadata alignment

- Added `DATA_CARD.md` covering snapshot scope, freshness semantics, limitations, license scope and citation; linked it from `README.md`.
- Aligned `CITATION.cff` `version` to `"2026-12"` (matching the dataset snapshot version and Release `v2026.12`).
- Updated `.zenodo.json` with `version`, live/stale description and license-scope notes. DOI remains pending until Zenodo publication.
- No data files or schema changed in this documentation-only update.

## 2026-12-28 — Snapshot schema 1.1.0 (freshness + live-only export)

- Added `freshness_status` (`live` / `stale`) and `snapshot_date` to every offer in `data/latest.json` and `data/latest.csv`; added `summary.live_offers` and `summary.stale_offers`.
- Added `data/latest-live.csv`: live-only subset filtered at export time by `freshness_status = 'live'`; `data/latest.csv` remains the complete snapshot including stale offers.
- Added `data/export-metadata.json` with export time, source API, script commit, filters, counts and SHA-256 checksums for `latest.json`, `latest.csv` and `latest-live.csv`.
- Added original quote and FX fields to offers/CSV: `original_price`, `original_unit`, `original_gpu_count`, `fx_rate_to_usd`, `fx_rate_date`, `fx_rate_source`.
- Updated `scripts/validate-dataset.mjs` to require freshness fields, verify `latest-live.csv` contains no stale rows, validate non-USD FX fields and check export metadata/checksums.
- Added `scripts/test-dataset.mjs` regression check proving a stale row injected into `latest-live.csv` fails validation; wired into the refresh workflow.
- Updated README, dataset card, data dictionary and workflow commit paths; clarified that `freshness_status=live` is an export-time collector state and does not guarantee current availability or price.

## 2026-12-28 — Version 2026-12

- Formalized the snapshot version as `2026-12` (`version` field in `data/latest.json`).
- Added `DATA_DICTIONARY.md` with top-level JSON, offer and CSV field definitions, stable coverage definitions and limitation notes.
- Added `scripts/validate-dataset.mjs` and wired it into the scheduled refresh workflow before committing a snapshot.
- Clarified CC BY 4.0 license scope: covers the TensorFare-compiled standardized snapshot and documentation only; third-party trademarks, logos and original provider web pages are excluded; third-party source terms may also apply.
- Updated dataset landing page and repository links to `https://tensorfare.com/datasets/gpu-cloud-pricing`.
- Added `api_url`, `license_url`, `license_scope`, `definitions` and `notes` metadata to `data/latest.json`.

## Earlier snapshots

Daily snapshots have been committed since December 2026 under `Refresh GPU price snapshot (YYYY-MM-DD)`. These earlier commits used the same core offer fields but did not carry a formal `version` field or this changelog; consult git history for earlier generated files and `CITATION.cff` for citation metadata.