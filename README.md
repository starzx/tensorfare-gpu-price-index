# Cloud GPU Price Index — Open Dataset

A daily snapshot of public cloud GPU list prices, normalized to **USD per GPU per hour** and published by [TensorFare](https://tensorfare.com).

- **Dataset page:** https://starzx.github.io/tensorfare-gpu-price-index/
- **Live comparison:** https://tensorfare.com/gpu-list
- **H100 price analysis:** https://tensorfare.com/blog/h100-price-per-hour-2026
- **Methodology:** https://tensorfare.com/methodology
- **Cost calculator:** https://tensorfare.com/tools/calculator
- **JSON API:** https://tensorfare.com/api/prices
- **API docs:** https://tensorfare.com/api-docs
- **MCP endpoint (for AI agents):** https://tensorfare.com/mcp
- **Press kit:** https://tensorfare.com/press
- **License:** [CC BY 4.0](LICENSE) · **Citation:** [`CITATION.cff`](CITATION.cff)

## Latest snapshot

**Snapshot:** 2026-12-28 · **Offers:** 3,018 · **Providers:** 48 · **GPU models:** 158 · **Platform × location pairs:** 421

| GPU model | Offers | Platforms | Min $/GPU/h | Median $/GPU/h | On-demand median | Spot median |
|---|---:|---:|---:|---:|---:|---:|
| H100 | 191 | 27 | $1.33 | $7.11 | $10.00 | $3.05 |
| H200 | 146 | 25 | $1.93 | $10.00 | $10.00 | $3.28 |
| B200 | 104 | 18 | $2.53 | $14.00 | $14.00 | $5.31 |
| A100 | 215 | 15 | $0.54 | $3.05 | $3.61 | $0.98 |
| RTX 4090 | 75 | 16 | $0.16 | $0.79 | $1.14 | $0.36 |
| RTX 5090 | 50 | 13 | $0.25 | $0.69 | $0.71 | $0.51 |
| L40S | 96 | 28 | $0.48 | $2.17 | $3.38 | $0.69 |
| L4 | 76 | 13 | $0.11 | $0.71 | $0.83 | $0.46 |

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

### For AI agents (MCP)

Connect any Streamable HTTP MCP client to `https://tensorfare.com/mcp` — no API key required. Available tools: `search_gpu_prices`, `get_price_index_summary` and `get_methodology`. See https://tensorfare.com/mcp for client configuration.

## Notes

- Prices are public list rates shown by cloud GPU providers and marketplaces, normalized to USD per GPU-hour where the provider quotes multi-GPU instances.
- Storage, taxes and egress fees are not included unless explicitly listed on TensorFare; a lower GPU rate is not always the lowest landed cost.
- Data is provided for research and comparison under the CC BY 4.0 license. Please cite TensorFare (see `CITATION.cff`) and link to [TensorFare](https://tensorfare.com) when you use it.
- Update cadence: snapshots are refreshed daily via GitHub Actions; `generated_at` and `updated_at` show exact times.
