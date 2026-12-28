# Data Dictionary — TensorFare GPU Cloud Pricing Snapshot

This dictionary describes `data/latest.json` and `data/latest.csv`. The dataset is a **daily snapshot of publicly listed cloud GPU prices**, normalized to USD per single GPU per hour and published under [CC BY 4.0](LICENSE).

## Stable coverage vs snapshot counts

- **Stable coverage claim:** 20+ cloud platforms and 140+ GPU models.
- **Snapshot counts** (`summary.offers`, `summary.platforms`, `summary.models`, `summary.platform_region_pairs`) describe only the current snapshot and change as providers and listings change.
- **Provider** = a distinct cloud platform represented by `offer.platform`.
- **Offer** = one provider/model/region/billing-mode listing. Multi-GPU instance prices are divided by GPU count.
- **GPU model** = canonical model name after spelling variants are merged.
- **Spot** = interruptible capacity, flagged separately from on-demand.

## Top-level JSON fields

| Field | Type | Description |
|---|---|---|
| `name` | string | Dataset name: `TensorFare Cloud GPU Price Index`. |
| `version` | string | Snapshot version in `YYYY-MM` (for example `2026-12`). |
| `description` | string | Short dataset description. |
| `source` | string | Live comparison page the snapshot is derived from. |
| `dataset_url` | string | Human-readable dataset landing page. |
| `api_url` | string | Free anonymous API endpoint used for between-snapshot access. |
| `mcp_url` | string | Streamable HTTP MCP endpoint for AI agents. |
| `license` | string | `CC-BY-4.0`. |
| `license_url` | string | Canonical CC BY 4.0 license URL. |
| `license_scope` | string | Plain-language scope of the license. |
| `generated_at` | string | Snapshot generation time in ISO 8601 UTC. |
| `last_price_updated_at` | string | Latest `updated_at` across offers in this snapshot. |
| `summary` | object | Counts for this snapshot: `offers`, `platforms`, `models`, `platform_region_pairs`, `spot_offers`, `on_demand_offers`. |
| `definitions` | object | Definitions of provider, offer, GPU model and Spot. |
| `notes` | string[] | Usage, license and limitation notes. |
| `model_stats` | object | Per-model aggregates for selected flagship models: `offers`, `platforms`, min/median/max USD per GPU-hour, and separate on-demand/Spot summaries. |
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
| `currency` | string | Billing currency of the provider's original quote (for example `USD`, `EUR`, `CNY`, `INR`); not necessarily the currency of `price_usd_per_gpu_hour`. |
| `billing_unit` | string | Billing basis of the provider's original quote (for example `gpu_hour`, `server_hour`, `server_month`); `price_usd_per_gpu_hour` is already normalized to per-GPU-hour. |
| `pricing_type` | string | `on_demand` or `spot`. |
| `spot` | boolean | `true` for Spot/interruptible offers, otherwise `false`. |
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

## CSV notes

`data/latest.csv` contains the offer fields above and no summary/metadata columns. `spot` is written as `true`/`false`; in SQLite/DuckDB, filter it explicitly (for example `WHERE spot = 'true'` or `WHERE spot = 0` depending on the loader's Boolean conversion).

## Refresh and versioning

- The snapshot is regenerated daily by `scripts/update-dataset.mjs`; each successful run produces a new `generated_at` and may not change prices.
- `version` uses `YYYY-MM` from the snapshot date. Tags and releases follow `vYYYY.MM` (for example `v2026.12`) and include a schema/validation check via `scripts/validate-dataset.mjs`.
- Schema changes must be documented in [CHANGELOG.md](CHANGELOG.md) and this dictionary in the same change.

## License boundary

CC BY 4.0 covers the TensorFare-compiled, standardized snapshot and documentation in this repository. It does **not** grant rights to third-party trademarks, logos, or original provider web pages. Third-party data sources may have their own website terms; check source terms for your intended use. Prices are public list rates, not negotiated contracts, and are provided without warranty.