# Cloud GPU Price Index — Open Dataset

A daily snapshot of public cloud GPU list prices, normalized to **USD per GPU per hour** and published by [TensorFare](https://tensorfare.com).

- **Dataset page:** https://tensorfare.com/datasets/gpu-cloud-pricing
- **Dataset card:** https://starzx.github.io/tensorfare-gpu-price-index/
- **Live comparison:** https://tensorfare.com/gpu-list
- **H100 price analysis:** https://tensorfare.com/blog/h100-price-per-hour-2026
- **Methodology:** https://tensorfare.com/methodology
- **Cost calculator:** https://tensorfare.com/tools/calculator
- **JSON API:** https://tensorfare.com/api/prices
- **API docs:** https://tensorfare.com/api-docs
- **MCP endpoint (for AI agents):** https://tensorfare.com/mcp
- **Press kit:** https://tensorfare.com/press
- **License:** [CC BY 4.0](LICENSE) · **Citation:** [`CITATION.cff`](CITATION.cff) · **Changelog:** [`CHANGELOG.md`](CHANGELOG.md)
- **DOI (version 2026-12):** https://doi.org/10.5281/zenodo.25735442 · **Concept DOI (all versions):** https://doi.org/10.5281/zenodo.25735441

## Latest snapshot

**Snapshot:** 2026-12-28 · **Version:** 2026-12 · **Offers:** 3,030 (2,225 live, 805 stale) · **Providers:** 48 · **GPU models:** 153 · **Platform × location pairs:** 424

Stable coverage across the dataset: **20+ cloud platforms and 140+ GPU models**. Snapshot counts above describe this export only and change as providers and listings change.

| GPU model | Offers | Platforms | Min $/GPU/h | Median $/GPU/h | On-demand median | Spot median |
|---|---:|---:|---:|---:|---:|---:|
| H100 | 188 | 27 | $1.35 | $7.33 | $10.00 | $3.05 |
| H200 | 147 | 25 | $1.93 | $10.00 | $10.00 | $3.19 |
| B200 | 103 | 18 | $2.53 | $14.00 | $14.00 | $5.31 |
| A100 | 215 | 15 | $0.54 | $3.05 | $3.61 | $0.98 |
| RTX 4090 | 82 | 16 | $0.16 | $0.60 | $0.63 | $0.34 |
| RTX 5090 | 53 | 13 | $0.25 | $0.65 | $0.70 | $0.55 |
| L40S | 98 | 28 | $0.48 | $2.04 | $2.79 | $0.69 |
| L4 | 76 | 13 | $0.11 | $0.71 | $0.83 | $0.46 |

Medians include both on-demand and Spot offers unless a column says otherwise, and the table above includes live and stale offers. For live-only analysis use [`data/latest-live.csv`](data/latest-live.csv) or filter `freshness_status = 'live'`. Spot instances can be reclaimed, and listed availability can change at any time — verify the final price and terms with the provider before purchasing.

## Files

- [`data/latest.json`](data/latest.json) — full snapshot: summary, per-model stats and every offer (live and stale, with `freshness_status`).
- [`data/latest.csv`](data/latest.csv) — flat table of all offers for spreadsheets, SQL and notebooks, including `freshness_status`.
- [`data/latest-live.csv`](data/latest-live.csv) — live-only subset exported with `freshness_status = 'live'`; use this as the standard input for live-snapshot research.
- [`data/export-metadata.json`](data/export-metadata.json) — export timestamp, filters, counts, script commit and SHA-256 checksums.
- [`DATA_DICTIONARY.md`](DATA_DICTIONARY.md) — complete field definitions for the top-level JSON, offers and CSV.
- [`CHANGELOG.md`](CHANGELOG.md) — dataset versions and notable schema/content changes.

### Field overview

See [`DATA_DICTIONARY.md`](DATA_DICTIONARY.md) for full definitions. Common fields:

| Field | Description |
|---|---|
| `offer_id` | TensorFare offer identifier |
| `snapshot_date` | UTC export date of this snapshot |
| `freshness_status` | `live` or `stale` collector state at export time; `live` does not guarantee current availability or price |
| `model` | Canonical GPU model name |
| `provider_model_name` | Model name as listed by the provider |
| `platform` / `platform_label` | Provider slug and display name |
| `price_usd_per_gpu_hour` | USD-normalized public list price per single GPU-hour (converted when the provider quotes another currency or unit) |
| `currency` / `original_price` / `original_unit` | Provider's original quote currency, amount and billing period |
| `original_gpu_count` | GPU count in the provider's original quote |
| `fx_rate_to_usd` / `fx_rate_date` / `fx_rate_source` | FX conversion rate, date and source when conversion to USD is used |
| `billing_unit` | Provider's original billing basis (for example `gpu_hour`, `server_hour`, `server_month`) |
| `pricing_type` / `spot` | On-demand or Spot / interruptible offer |
| `gpu_count` | GPUs represented by the offer; price is normalized per GPU |
| `gpu_memory_gb` | Memory per GPU, when listed |
| `gpu_vendor` | GPU vendor (e.g. NVIDIA) |
| `cpu_cores` / `system_memory` / `disk_space` | Host specs, when listed |
| `location` | Provider region or location label |
| `availability_status` | Availability state reported by the provider |
| `updated_at` | Time the price was last observed (UTC) |

## Quick start

```js
// Node.js 18+
const res = await fetch('https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest-live.csv');
const csv = await res.text(); // or use data/latest.json and filter freshness_status === 'live'
const data = await (await fetch('https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.json')).json();
const liveH100 = data.offers.filter(o => o.model === 'H100' && !o.spot && o.freshness_status === 'live');
console.log(data.summary, liveH100.slice(0, 5));
```

```sql
-- DuckDB / SQLite after downloading data/latest.csv or data/latest-live.csv
SELECT model,
       COUNT(*) AS offers,
       ROUND(MIN(price_usd_per_gpu_hour), 2) AS min_price,
       ROUND(AVG(price_usd_per_gpu_hour), 2) AS avg_price
FROM 'latest-live.csv'
WHERE spot = 0
GROUP BY model
ORDER BY offers DESC
LIMIT 10;
```

### Live API

For current prices between snapshots, use the public API: `GET https://tensorfare.com/api/prices?limit=500&offset=0` (max 500 rows per request). See https://tensorfare.com/api-docs for parameters and terms.

### For AI agents (MCP)

Connect any Streamable HTTP MCP client to `https://tensorfare.com/mcp` — no API key required. Available tools: `search_gpu_prices`, `get_price_index_summary` and `get_methodology`. See https://tensorfare.com/mcp for client configuration.

## Citation

If you use version 2026-12, cite the Zenodo archive:

> TensorFare. (2026). *TensorFare Cloud GPU Price Index* (Version 2026-12) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.25735442

The concept DOI https://doi.org/10.5281/zenodo.25735441 always resolves to the latest version. Machine-readable metadata is in [CITATION.cff](CITATION.cff); the CC BY 4.0 attribution and change-notice requirements still apply.

## Notes

- Prices are public list rates shown by cloud GPU providers and marketplaces, normalized to USD per GPU-hour where the provider quotes multi-GPU instances. The `currency`, `original_price`, `original_unit`, `original_gpu_count`, `fx_rate_to_usd`, `fx_rate_date` and `fx_rate_source` fields preserve the provider's original quote and conversion details; `price_usd_per_gpu_hour` is the USD-normalized reference price.
- `freshness_status` is the collector state at export time: `live` or `stale`. A `live` flag does not guarantee that the offer is still purchasable or that its price is unchanged when you read it; verify with the provider.
- Storage, taxes and egress fees are not included unless explicitly listed on TensorFare; a lower GPU rate is not always the lowest landed cost.
- **License scope:** CC BY 4.0 covers the TensorFare-compiled, standardized snapshot and documentation in this repository. It does not grant rights to third-party trademarks, logos, or original provider web pages; third-party source terms may also apply. Please cite TensorFare (see `CITATION.cff`, `LICENSE`) and link to [TensorFare](https://tensorfare.com) when you use it.
- **Limitations:** prices and availability change; Spot capacity can be reclaimed; offers can differ by region, GPU memory, host configuration and minimum term. The dataset is provided without warranty — verify final pricing and terms with the provider.
- Update cadence: snapshots are refreshed daily by `scripts/update-dataset.mjs` in the scheduled workflow; `generated_at` and `updated_at` show exact times, and `data/export-metadata.json` records filters, counts, script commit and checksums.
