# Cloud GPU Price Index — Open Dataset

A daily snapshot of public cloud GPU list prices, normalized to **USD per GPU per hour** and published by [TensorFare](https://tensorfare.com).

- **Dataset page:** https://starzx.github.io/tensorfare-gpu-price-index/
- **Live comparison:** https://tensorfare.com/gpu-list
- **H100 price analysis:** https://tensorfare.com/blog/h100-price-per-hour-2026
- **Methodology:** https://tensorfare.com/methodology
- **Cost calculator:** https://tensorfare.com/tools/calculator
- **JSON API:** https://tensorfare.com/api/prices

## Latest snapshot

**Snapshot:** 2026-12-27 · **Offers:** 2,907 · **Providers:** 43 · **GPU models:** 156 · **Platform × location pairs:** 408

| GPU model | Offers | Platforms | Min $/GPU/h | Median $/GPU/h | On-demand median | Spot median |
|---|---:|---:|---:|---:|---:|---:|
| H100 | 133 | 24 | $0.98 | $8.26 | $10.00 | $3.93 |
| H200 | 140 | 20 | $1.87 | $10.00 | $10.00 | $3.19 |
| B200 | 103 | 16 | $2.53 | $14.00 | $14.00 | $5.43 |
| A100 | 213 | 15 | $0.52 | $3.05 | $3.54 | $1.00 |
| RTX 4090 | 77 | 16 | $0.16 | $0.62 | $0.80 | $0.38 |
| RTX 5090 | 52 | 13 | $0.25 | $0.65 | $0.70 | $0.51 |
| L40S | 95 | 24 | $0.38 | $2.24 | $3.50 | $0.70 |
| L4 | 78 | 13 | $0.11 | $0.70 | $0.82 | $0.46 |

Medians include both on-demand and Spot offers unless a column says otherwise. Spot instances can be reclaimed, and listed availability can change at any time — verify the final price and terms with the provider before purchasing.

## Files

- [`data/latest.json`](data/latest.json) — full snapshot: summary, per-model stats and every offer.
- [`data/latest.csv`](data/latest.csv) — flat table of offers for spreadsheets, SQL and notebooks.

### Field overview

| Field | Description |
|---|---|
| `offer_id` | TensorFare offer identifier |
| `model` | Canonical GPU model name |
| `provider_model_name` | Model name as listed by the provider |
| `platform` / `platform_label` | Provider slug and display name |
| `price_usd_per_gpu_hour` | Public list price in USD per GPU-hour |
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
const res = await fetch('https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.json');
const data = await res.json();
const h100 = data.offers.filter(o => o.model === 'H100' && !o.spot);
console.log(data.summary, h100.slice(0, 5));
```

```sql
-- DuckDB / SQLite after downloading data/latest.csv
SELECT model,
       COUNT(*) AS offers,
       ROUND(MIN(price_usd_per_gpu_hour), 2) AS min_price,
       ROUND(AVG(price_usd_per_gpu_hour), 2) AS avg_price
FROM 'latest.csv'
WHERE spot = 0
GROUP BY model
ORDER BY offers DESC
LIMIT 10;
```

### Live API

For current prices between snapshots, use the public API: `GET https://tensorfare.com/api/prices?limit=500&offset=0` (max 500 rows per request). See https://tensorfare.com/api-docs for parameters and terms.

## Notes

- Prices are public list rates shown by cloud GPU providers and marketplaces, normalized to USD per GPU-hour where the provider quotes multi-GPU instances.
- Storage, taxes and egress fees are not included unless explicitly listed on TensorFare; a lower GPU rate is not always the lowest landed cost.
- Data is provided for research and comparison. Please link to [TensorFare](https://tensorfare.com) when you use it.
- Update cadence: snapshots are refreshed daily via GitHub Actions; `generated_at` and `updated_at` show exact times.
