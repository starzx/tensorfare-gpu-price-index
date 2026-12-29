# Data Card — TensorFare Cloud GPU Price Index

## Identity

- **Dataset:** TensorFare Cloud GPU Price Index
- **Version:** 2026-12
- **Snapshot date:** 2026-12-28
- **Export time:** 2026-12-28T11:26:18.992Z (UTC)
- **Last price observation:** 2026-12-28T08:17:01Z (UTC)
- **Publisher:** TensorFare (https://tensorfare.com)
- **Repository:** https://github.com/starzx/tensorfare-gpu-price-index
- **Release:** https://github.com/starzx/tensorfare-gpu-price-index/releases/tag/v2026.12
- **License:** CC BY 4.0 (see `LICENSE`)
- **DOI (version 2026-12):** [10.5281/zenodo.25735442](https://doi.org/10.5281/zenodo.25735442)
- **Concept DOI (all versions):** [10.5281/zenodo.25735441](https://doi.org/10.5281/zenodo.25735441)
- **Zenodo record:** https://zenodo.org/records/25735442

## What is in this version

| Item | Count / value |
|---|---:|
| All records (`data/latest.csv`, `data/latest.json`) | 3,018 |
| Live records (`data/latest-live.csv`) | 2,213 |
| Stale records | 805 |
| Platforms | 48 |
| GPU models | 158 |
| Platform × location pairs | 421 |
| On-demand records | 2,328 |
| Spot records | 690 |

Stable coverage claim for static brand copy: **20+ cloud platforms and 140+ GPU models**.

`freshness_status` describes coverage by a live collection path at export time. `live` does not guarantee the offer is currently available or that the price is unchanged. `latest.csv` keeps live and stale rows; use `latest-live.csv` for live-only snapshot analysis. Counts in this card describe this export only.

## Intended use

- Compare listed public cloud GPU prices for a dated snapshot.
- Research changes in list prices across GPU models, providers, regions, billing modes and on-demand/Spot offers.
- Feed applications, dashboards, notebooks and AI assistants through the JSON API or MCP endpoint.

## Out of scope and limitations

- Not a transaction quote, availability guarantee or provider endorsement. Verify final prices, fees and terms with the provider before purchasing.
- Stale rows remain in `latest.csv`/`latest.json` for traceability; do not treat the full 3,018 records as active prices.
- Currency normalization uses recorded FX fields when a provider quotes non-USD currency; see `DATA_DICTIONARY.md` and offer-level fields.
- Historical charts and Research Asset Packs have their own dated snapshots, evidence levels and limitations; do not mix them with this snapshot without labeling dates and scope.
- License scope covers the TensorFare-compiled, standardized snapshot and documentation only. It does not license third-party trademarks, logos, or original provider web pages.

## Provenance and refresh

- Source API: https://tensorfare.com/api/prices
- Export script: `scripts/update-dataset.mjs`
- Refresh workflow: `.github/workflows/refresh-dataset.yml`
- File counts and SHA-256 checksums: `data/export-metadata.json`
- Field definitions: `DATA_DICTIONARY.md`

## Citation

Cite the Zenodo archive for version 2026-12:

> TensorFare. (2026). *TensorFare Cloud GPU Price Index* (Version 2026-12) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.25735442

The concept DOI https://doi.org/10.5281/zenodo.25735441 always resolves to the latest version. Machine-readable metadata is in `CITATION.cff`; keep the CC BY 4.0 attribution and change-notice requirements when reusing the snapshot.