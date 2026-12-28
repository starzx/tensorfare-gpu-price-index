# Data Dictionary — TensorFare GPU Cloud Pricing Snapshot

This dictionary describes `data/latest.json`, `data/latest.csv`, `data/latest-live.csv` and `data/export-metadata.json`. The dataset is a **daily snapshot of publicly listed cloud GPU prices**, normalized to USD per single GPU per hour and published under [CC BY 4.0](LICENSE).

## Stable coverage vs snapshot counts

- **Stable coverage claim:** 20+ cloud platforms and 140+ GPU models.
- **Snapshot counts** (`summary.offers`, `summary.live_offers`, `summary.stale_offers`, `summary.platforms`, `summary.models`, `summary.platform_region_pairs`) describe only the current snapshot and change as providers and listings change.
- **Provider** = a distinct cloud platform represented by `offer.platform`.
- **Offer** = one provider/model/region/billing-mode listing. Multi-GPU instance prices are divided by GPU count.
- **GPU model** = canonical model name after spelling variants are merged.
- **Spot** = interruptible capacity, flagged separately from on-demand.
- **freshness_status** = collector freshness state at export time: `live` or `stale`. `live` means the offer was observed by a live-collection path at export time; it is **not** a guarantee that the offer is still purchasable, in stock, or unchanged when read.

## Files

| File | Contents |
|---|---|
| `data/latest.json` | Full snapshot: top-level metadata, summary (including live/stale counts), per-model stats and every offer (live and stale) with `freshness_status`. |
| `data/latest.csv` | Flat table of **all** offers (live and stale), same offer fields as JSON, including `freshness_status`. |
| `data/latest-live.csv` | Live-only subset filtered at export time by `freshness_status = 'live'`; use this as the standard input for live-snapshot research. |
| `data/export-metadata.json` | Export timestamp, source API, script/commit, filters, counts and SHA-256 checksums for `latest.json`, `latest.csv` and `latest-live.csv`. |

## Top-level JSON fields

| Field | Type | Description |
|---|---|---|
| `name` | string | Dataset name: `TensorFare Cloud GPU Price Index`. |
| `version` | string | Snapshot version in `YYYY-MM` (for example `2026-12`). |
| `snapshot_date` | string | UTC date of this export (`YYYY-MM-DD`); matches each offer's `snapshot_date`. |
| `description` | string | Short dataset description. |
| `source` | string | Live comparison page the snapshot is derived from. |
| `dataset_url` | string | Human-readable dataset landing page. |
| `api_url` | string | Free anonymous API endpoint used for between-snapshot access. |
| `mcp_url` | string | Streamable HTTP MCP endpoint for AI agents. |
| `live_csv_url` | string | Raw URL of the live-only CSV export. |
| `export_metadata_url` | string | Raw URL of the export metadata. |
| `license` | string | `CC-BY-4.0`. |
| `license_url` | string | Canonical CC BY 4.0 license URL. |
| `license_scope` | string | Plain-language scope of the license. |
| `generated_at` | string | Snapshot export time in ISO 8601 UTC. |
| `last_price_updated_at` | string | Latest `updated_at` across offers in this snapshot. |
| `summary` | object | Counts for this snapshot: `offers`, `live_offers`, `stale_offers`, `platforms`, `models`, `platform_region_pairs`, `spot_offers`, `on_demand_offers`. |
| `definitions` | object | Definitions of provider, offer, GPU model, Spot, freshness_status and snapshot_date. |
| `notes` | string[] | Usage, freshness, license and limitation notes. |
| `model_stats` | object | Per-model aggregates for selected flagship models: `offers`, `platforms`, min/median/max USD per GPU-hour, and separate on-demand/Spot summaries. Computed on all offers in `latest.json` (live and stale). |
| `offers` | object[] | One row per offer; fields below. |

## Offer fields (JSON and CSV columns)

| Field | Type | Description |
|---|---|---|
| `offer_id` | integer | Stable TensorFare offer identifier. |
| `model` | string | Canonical GPU model name. |
| `provider_model_name` | string | Model name as listed by the provider. |
| `platform` | string | Provider slug (for example `runpod`, `vastai`, `aws`). |
| `platform_label` | string | Display name for the provider. |
| `price_usd_per_gpu_hour` | number | USD-normalized public list price per single GPU per hour (converted when the provider quotes another currency or billing unit). |
| `currency` | string | Currency of the provider's original quote (for example `USD`, `EUR`, `CNY`, `INR`); not necessarily the currency of `price_usd_per_gpu_hour` (which is always USD). |
| `original_price` | number | Price amount in the provider's original quote currency before normalization. |
| `original_unit` | string | Billing period of the provider's original quote (for example `hour` or `month`). |
| `original_gpu_count` | integer | GPU count represented by the provider's original quote. |
| `fx_rate_to_usd` | number/null | FX rate applied to convert the original quote currency to USD; null for native USD quotes without a conversion rate. |
| `fx_rate_date` | string | Date of the FX rate used, when applicable. |
| `fx_rate_source` | string | Source of the FX rate (for example `native_usd`, `frankfurter_ecb`). |
| `billing_unit` | string | Billing basis of the provider's original quote (for example `gpu_hour`, `server_hour`, `server_month`); `price_usd_per_gpu_hour` is already normalized to per-GPU-hour. |
| `pricing_type` | string | `on_demand` or `spot`. |
| `spot` | boolean | `true` for Spot/interruptible offers, otherwise `false`. |
| `freshness_status` | string | `live` or `stale` collector freshness state at export time; `live` does not guarantee current availability or price. |
| `gpu_count` | integer | GPUs represented by the listing; price is normalized per GPU. |
| `gpu_memory` | string | GPU memory as listed by the provider, when available. |
| `gpu_memory_gb` | number/null | GPU memory per GPU in GB after normalization, when available. |
| `gpu_vendor` | string | GPU vendor, for example `nvidia`. |
| `cpu_cores` | integer | CPU cores for the listed instance, when available; `0` if not listed. |
| `system_memory` | string | Host system memory, when available. |
| `disk_space` | string | Disk storage, when available. |
| `location` | string | Provider region or location label. |
| `availability_status` | string | Availability state reported by the provider. |
| `min_term_months` | integer | Minimum commitment in months; `0` when none is listed. |
| `updated_at` | string | Time the price was last observed in ISO 8601 UTC. |
| `snapshot_date` | string | UTC export date of this snapshot (`YYYY-MM-DD`); same for every row in one export. |

## Export metadata fields (`data/export-metadata.json`)

| Field | Type | Description |
|---|---|---|
| `schema_version` | string | `1.1.0`. |
| `dataset_name` / `version` / `snapshot_date` | string | Match `data/latest.json`. |
| `export_time` / `generated_at` | string | Export timestamp in ISO 8601 UTC; matches `latest.json.generated_at`. |
| `source_api` | string | Public API endpoint fetched for this snapshot. |
| `script` / `script_commit` | string | Generating script path and commit hash (GitHub run SHA or local `git rev-parse HEAD`). |
| `filters` | object | Declares `latest.csv` keeps all freshness states and `latest-live.csv` applies `freshness_status = 'live'`. |
| `counts` | object | `total_offers`, `live_offers`, `stale_offers` and `freshness_status` breakdown. |
| `freshness_definition` | string | Definition and non-guarantee disclaimer for `live`. |
| `files` | object | For `latest.json`, `latest.csv` and `latest-live.csv`: row count, byte size and SHA-256 checksum. |

## CSV notes

`data/latest.csv` and `data/latest-live.csv` share the same header: existing offer columns followed by `snapshot_date`, `freshness_status`, `original_price`, `original_unit`, `original_gpu_count`, `fx_rate_to_usd`, `fx_rate_date`, `fx_rate_source`. `spot` is written as `true`/`false`. `latest.csv` contains both live and stale offers; `latest-live.csv` contains only `freshness_status = 'live'` rows at export time. Neither file includes summary/metadata columns.

## Refresh and versioning

- The snapshot is regenerated daily by `scripts/update-dataset.mjs`; each successful run produces a new `generated_at` and may not change prices.
- `scripts/validate-dataset.mjs` checks JSON/CSV consistency, freshness counts, `latest-live.csv` live-only invariant, non-USD FX fields and metadata checksums; `scripts/test-dataset.mjs` verifies a stale row injected into `latest-live.csv` is rejected.
- `version` uses `YYYY-MM` from the snapshot date. Tags and releases follow `vYYYY.MM` (for example `v2026.12`).
- Schema changes must be documented in [CHANGELOG.md](CHANGELOG.md) and this dictionary in the same change.

## License boundary

CC BY 4.0 covers the TensorFare-compiled, standardized snapshot and documentation in this repository. It does **not** grant rights to third-party trademarks, logos, or original provider web pages. Third-party data sources may have their own website terms; check source terms for your intended use. Prices are public list rates, not negotiated contracts, and are provided without warranty. `freshness_status` reflects the collector state at export time only; verify current price, fees and availability with the provider before purchasing.