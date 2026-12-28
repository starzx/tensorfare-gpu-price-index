// Refresh the public TensorFare Cloud GPU Price Index snapshot and generated pages.
// Usage: node scripts/update-dataset.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const API = process.env.TENSORFARE_API || 'https://tensorfare.com/api/prices';
const PAGE = 500;
const all = [];
let offset = 0;
for (let i = 0; i < 20; i++) {
    const res = await fetch(`${API}?limit=${PAGE}&offset=${offset}`, {
        headers: { 'User-Agent': 'TensorFare-open-dataset/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} at offset ${offset}`);
    const json = await res.json();
    if (!json.ok || !Array.isArray(json.data)) {
        throw new Error('API error: ' + JSON.stringify(json).slice(0, 200));
    }
    all.push(...json.data);
    console.log('fetched offset', offset, 'rows', json.data.length);
    if (json.data.length < PAGE) break;
    offset += PAGE;
}
const byId = new Map();
for (const r of all) byId.set(r.id, r);
const rows = [...byId.values()];
if (rows.length < 500) throw new Error('too few rows: ' + rows.length);

const round2 = (n) => Math.round(n * 100) / 100;
const median = (arr) => {
    const a = arr.filter(Number.isFinite).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : round2((a[m - 1] + a[m]) / 2);
};

const offers = rows.map((r) => ({
    offer_id: r.id,
    model: r.canonical_model || r.model,
    provider_model_name: r.provider_model_name || r.model,
    platform: r.platform,
    platform_label: r.platform_label,
    price_usd_per_gpu_hour: round2(r.price),
    currency: r.currency || 'USD',
    billing_unit: r.billing_unit || 'gpu_hour',
    pricing_type: r.pricing_type || (Number(r.spot) === 1 ? 'spot' : 'on_demand'),
    spot: Number(r.spot) === 1,
    gpu_count: Number(r.gpu_count) || 1,
    gpu_memory: r.gpu_memory || '',
    gpu_memory_gb: Number(r.gpu_memory_num) || null,
    gpu_vendor: r.gpu_vendor || '',
    cpu_cores: Number(r.cpu_cores) || 0,
    system_memory: r.memory || '',
    disk_space: r.disk_space || '',
    location: r.location || '',
    availability_status: r.availability_status || '',
    min_term_months: Number(r.min_term_months) || 0,
    updated_at: r.updated_at || '',
})).sort((a, b) =>
    a.model.localeCompare(b.model) ||
    a.price_usd_per_gpu_hour - b.price_usd_per_gpu_hour ||
    a.platform.localeCompare(b.platform)
);

const lastUpdated = offers.map((o) => o.updated_at).filter(Boolean).sort().pop() || '';
const providers = new Set(offers.map((o) => o.platform)).size;
const models = new Set(offers.map((o) => o.model)).size;
const regions = new Set(offers.map((o) => `${o.platform}|${o.location}`)).size;
const generatedAt = new Date().toISOString();
const snapshotDate = generatedAt.slice(0, 10);
const datasetVersion = snapshotDate.slice(0, 7);

const watchModels = ['H100', 'H200', 'B200', 'B300', 'A100', 'RTX 4090', 'RTX 5090', 'L40S', 'L4', 'RTX PRO 6000'];
const modelStats = {};
for (const m of watchModels) {
    const list = offers.filter((o) => o.model === m);
    if (!list.length) continue;
    const od = list.filter((o) => !o.spot);
    const sp = list.filter((o) => o.spot);
    const platforms = [...new Set(list.map((o) => o.platform_label))].sort();
    modelStats[m] = {
        offers: list.length,
        platforms,
        min_usd_per_gpu_hour: Math.min(...list.map((o) => o.price_usd_per_gpu_hour)),
        median_usd_per_gpu_hour: median(list.map((o) => o.price_usd_per_gpu_hour)),
        max_usd_per_gpu_hour: Math.max(...list.map((o) => o.price_usd_per_gpu_hour)),
        on_demand: od.length ? {
            offers: od.length,
            min: Math.min(...od.map((o) => o.price_usd_per_gpu_hour)),
            median: median(od.map((o) => o.price_usd_per_gpu_hour)),
        } : null,
        spot: sp.length ? {
            offers: sp.length,
            min: Math.min(...sp.map((o) => o.price_usd_per_gpu_hour)),
            median: median(sp.map((o) => o.price_usd_per_gpu_hour)),
        } : null,
    };
}

const dataset = {
    name: 'TensorFare Cloud GPU Price Index',
    version: datasetVersion,
    description: 'Daily snapshot of public cloud GPU list prices normalized to USD per GPU per hour.',
    source: 'https://tensorfare.com/gpu-list',
    dataset_url: 'https://tensorfare.com/datasets/gpu-cloud-pricing',
    api_url: 'https://tensorfare.com/api/prices',
    mcp_url: 'https://tensorfare.com/mcp',
    license: 'CC-BY-4.0',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    license_scope: 'Covers the TensorFare-compiled, standardized snapshot and documentation only; does not license third-party trademarks, logos, or original provider web pages.',
    generated_at: generatedAt,
    last_price_updated_at: lastUpdated,
    summary: {
        offers: offers.length,
        platforms: providers,
        models,
        platform_region_pairs: regions,
        spot_offers: offers.filter((o) => o.spot).length,
        on_demand_offers: offers.filter((o) => !o.spot).length,
    },
    definitions: {
        provider: 'A distinct cloud GPU platform represented in the snapshot (counted from offer.platform).',
        offer: 'One provider/model/region/billing-mode listing; prices are normalized to USD per single GPU per hour.',
        gpu_model: 'Canonical GPU model name after spelling variants are merged.',
        spot: 'Interruptible capacity, flagged separately from on-demand; availability can change at any time.',
    },
    notes: [
        'Prices are public list rates normalized to USD per GPU per hour; taxes, storage and egress are not included unless stated.',
        'Spot/interruptible offers are flagged separately; availability can change at any time.',
        'Verify the final rate, fees and availability with the provider before purchasing.',
        'CC BY 4.0 covers the TensorFare-compiled snapshot only; third-party trademarks, logos and original source pages are not licensed. Check source terms before reusing third-party content.',
    ],
    model_stats: modelStats,
    offers,
};

fs.writeFileSync(path.join(DATA_DIR, 'latest.json'), JSON.stringify(dataset, null, 2) + '\n');

const cols = [
    'offer_id', 'model', 'provider_model_name', 'platform', 'platform_label',
    'price_usd_per_gpu_hour', 'currency', 'billing_unit', 'pricing_type', 'spot',
    'gpu_count', 'gpu_memory', 'gpu_memory_gb', 'gpu_vendor', 'cpu_cores',
    'system_memory', 'disk_space', 'location', 'availability_status',
    'min_term_months', 'updated_at',
];
const escCsv = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const csv = [cols.join(',')]
    .concat(offers.map((o) => cols.map((c) => escCsv(o[c])).join(',')))
    .join('\n') + '\n';
fs.writeFileSync(path.join(DATA_DIR, 'latest.csv'), csv);

const escHtml = (s) => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const usd = (n) => (n == null ? '—' : `$${Number(n).toFixed(2)}`);
const num = (n) => Number(n).toLocaleString('en-US');
const readmeModels = ['H100', 'H200', 'B200', 'A100', 'RTX 4090', 'RTX 5090', 'L40S', 'L4'];
const statRow = (m) => {
    const s = modelStats[m];
    if (!s) return '';
    return `| ${m} | ${num(s.offers)} | ${s.platforms.length} | ${usd(s.min_usd_per_gpu_hour)} | ${usd(s.median_usd_per_gpu_hour)} | ${usd(s.on_demand?.median)} | ${usd(s.spot?.median)} |`;
};
const tableRows = readmeModels.map(statRow).filter(Boolean).join('\n');

const readme = `# Cloud GPU Price Index — Open Dataset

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
- **License:** [CC BY 4.0](LICENSE) · **Citation:** [\`CITATION.cff\`](CITATION.cff) · **Changelog:** [\`CHANGELOG.md\`](CHANGELOG.md)

## Latest snapshot

**Snapshot:** ${snapshotDate} · **Version:** ${datasetVersion} · **Offers:** ${num(offers.length)} · **Providers:** ${providers} · **GPU models:** ${models} · **Platform × location pairs:** ${num(regions)}

Stable coverage across the dataset: **20+ cloud platforms and 140+ GPU models**. Live counts above describe this snapshot only and change as providers and listings change.

| GPU model | Offers | Platforms | Min $/GPU/h | Median $/GPU/h | On-demand median | Spot median |
|---|---:|---:|---:|---:|---:|---:|
${tableRows}

Medians include both on-demand and Spot offers unless a column says otherwise. Spot instances can be reclaimed, and listed availability can change at any time — verify the final price and terms with the provider before purchasing.

## Files

- [\`data/latest.json\`](data/latest.json) — full snapshot: summary, per-model stats and every offer.
- [\`data/latest.csv\`](data/latest.csv) — flat table of offers for spreadsheets, SQL and notebooks.
- [\`DATA_DICTIONARY.md\`](DATA_DICTIONARY.md) — complete field definitions for the top-level JSON, offers and CSV.
- [\`CHANGELOG.md\`](CHANGELOG.md) — dataset versions and notable schema/content changes.

### Field overview

See [\`DATA_DICTIONARY.md\`](DATA_DICTIONARY.md) for full definitions. Common fields:

| Field | Description |
|---|---|
| \`offer_id\` | TensorFare offer identifier |
| \`model\` | Canonical GPU model name |
| \`provider_model_name\` | Model name as listed by the provider |
| \`platform\` / \`platform_label\` | Provider slug and display name |
| \`price_usd_per_gpu_hour\` | USD-normalized public list price per single GPU-hour (converted when the provider quotes another currency or unit) |
| \`currency\` / \`billing_unit\` | Currency and billing basis of the provider's original quote (for example \`EUR\`/\`gpu_hour\`, \`CNY\`/\`server_hour\`) |
| \`pricing_type\` / \`spot\` | On-demand or Spot / interruptible offer |
| \`gpu_count\` | GPUs represented by the offer; price is normalized per GPU |
| \`gpu_memory_gb\` | Memory per GPU, when listed |
| \`gpu_vendor\` | GPU vendor (e.g. NVIDIA) |
| \`cpu_cores\` / \`system_memory\` / \`disk_space\` | Host specs, when listed |
| \`location\` | Provider region or location label |
| \`availability_status\` | Availability state reported by the provider |
| \`updated_at\` | Time the price was last observed (UTC) |

## Quick start

\`\`\`js
// Node.js 18+
const res = await fetch('https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.json');
const data = await res.json();
const h100 = data.offers.filter(o => o.model === 'H100' && !o.spot);
console.log(data.summary, h100.slice(0, 5));
\`\`\`

\`\`\`sql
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
\`\`\`

### Live API

For current prices between snapshots, use the public API: \`GET https://tensorfare.com/api/prices?limit=500&offset=0\` (max 500 rows per request). See https://tensorfare.com/api-docs for parameters and terms.

### For AI agents (MCP)

Connect any Streamable HTTP MCP client to \`https://tensorfare.com/mcp\` — no API key required. Available tools: \`search_gpu_prices\`, \`get_price_index_summary\` and \`get_methodology\`. See https://tensorfare.com/mcp for client configuration.

## Notes

- Prices are public list rates shown by cloud GPU providers and marketplaces, normalized to USD per GPU-hour where the provider quotes multi-GPU instances. The \`currency\` and \`billing_unit\` fields preserve the provider's original quote currency and billing basis; \`price_usd_per_gpu_hour\` is the USD-normalized reference price.
- Storage, taxes and egress fees are not included unless explicitly listed on TensorFare; a lower GPU rate is not always the lowest landed cost.
- **License scope:** CC BY 4.0 covers the TensorFare-compiled, standardized snapshot and documentation in this repository. It does not grant rights to third-party trademarks, logos, or original provider web pages; third-party source terms may also apply. Please cite TensorFare (see \`CITATION.cff\`, \`LICENSE\`) and link to [TensorFare](https://tensorfare.com) when you use it.
- **Limitations:** prices and availability change; Spot capacity can be reclaimed; offers can differ by region, GPU memory, host configuration and minimum term. The dataset is provided without warranty — verify final pricing and terms with the provider.
- Update cadence: snapshots are refreshed daily by \`scripts/update-dataset.mjs\` in the scheduled workflow; \`generated_at\` and \`updated_at\` show exact times.
`;
fs.writeFileSync(path.join(ROOT, 'README.md'), readme);

const docsRows = readmeModels.map((m) => {
    const s = modelStats[m];
    if (!s) return '';
    return `<tr><td>${escHtml(m)}</td><td>${num(s.offers)}</td><td>${usd(s.min_usd_per_gpu_hour)}</td><td>${usd(s.median_usd_per_gpu_hour)}</td><td>${usd(s.on_demand?.median)}</td><td>${usd(s.spot?.median)}</td></tr>`;
}).filter(Boolean).join('\n');
const h100 = modelStats.H100;
const h100Count = h100 ? h100.offers : 0;
const pagesTitle = 'Cloud GPU Price Index — Open Dataset (USD per GPU-hour) | TensorFare';
const pagesDesc = `Open dataset of public cloud GPU prices in USD per GPU-hour: daily snapshot of ${num(offers.length)} listings across ${providers} providers, with H100, H200, B200, A100 and RTX price stats.`;
const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'TensorFare Cloud GPU Price Index',
    description: `Daily snapshot of public cloud GPU list prices normalized to USD per GPU per hour, covering H100, H200, B200, A100, RTX 4090, RTX 5090, L40S and ${models} GPU models across ${providers} providers. CC BY 4.0 covers the TensorFare-compiled standardized snapshot only.`,
    url: 'https://starzx.github.io/tensorfare-gpu-price-index/',
    sameAs: ['https://github.com/starzx/tensorfare-gpu-price-index', 'https://tensorfare.com/datasets/gpu-cloud-pricing'],
    isBasedOn: 'https://tensorfare.com/gpu-list',
    version: datasetVersion,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    citation: 'https://github.com/starzx/tensorfare-gpu-price-index/blob/main/CITATION.cff',
    creator: { '@type': 'Organization', name: 'TensorFare', url: 'https://tensorfare.com' },
    publisher: { '@type': 'Organization', name: 'TensorFare', url: 'https://tensorfare.com' },
    dateModified: snapshotDate,
    temporalCoverage: snapshotDate,
    keywords: ['GPU pricing', 'cloud GPU', 'H100 price', 'A100 price', 'B200 price', 'Spot instances', 'open dataset'],
    distribution: [
        { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: 'https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.json' },
        { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: 'https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.csv' },
    ],
};
const docsHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(pagesTitle)}</title>
<meta name="description" content="${escHtml(pagesDesc)}">
<link rel="canonical" href="https://starzx.github.io/tensorfare-gpu-price-index/">
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#0b1220;color:#e5edf7;font:16px/1.65 system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}
main{max-width:920px;margin:0 auto;padding:40px 20px 64px}a{color:#86efac}h1{font-size:2rem;line-height:1.2;margin:0 0 12px}h2{margin-top:36px;font-size:1.35rem}p{color:#c7d2e1}.lead{font-size:1.08rem}.stats{display:flex;flex-wrap:wrap;gap:12px;margin:24px 0}.stat{flex:1 1 150px;background:#111c30;border:1px solid #22314a;border-radius:12px;padding:14px}.stat b{display:block;font-size:1.5rem;color:#86efac}.stat span{font-size:.85rem;color:#94a3b8}table{width:100%;border-collapse:collapse;margin:16px 0;font-size:.95rem}th,td{padding:9px 10px;border-bottom:1px solid #22314a;text-align:right}th:first-child,td:first-child{text-align:left}th{color:#94a3b8;font-weight:600}code{background:#111c30;padding:2px 6px;border-radius:5px;font-size:.9em}.card{background:#111c30;border:1px solid #22314a;border-radius:12px;padding:18px;margin:18px 0}footer{margin-top:40px;color:#94a3b8;font-size:.88rem}
</style>
<script type="application/ld+json">
${JSON.stringify(jsonLd)}
</script>
</head>
<body>
<main>
<p><a href="https://tensorfare.com/gpu-list">TensorFare</a> · Open dataset</p>
<h1>Cloud GPU Price Index — Open Dataset</h1>
<p class="lead">A daily snapshot of public cloud GPU list prices, normalized to USD per GPU per hour. Built for researchers, developers and procurement teams comparing H100, H200, B200, A100 and consumer GPUs.</p>
<div class="stats">
<div class="stat"><b>${num(offers.length)}</b><span>public offers</span></div>
<div class="stat"><b>${providers}</b><span>platforms</span></div>
<div class="stat"><b>${models}</b><span>GPU models</span></div>
<div class="stat"><b>${num(h100Count)}</b><span>H100 quotes</span></div>
</div>
<h2>H100 and flagship GPU prices</h2>
<table>
<thead><tr><th>GPU model</th><th>Offers</th><th>Min $/GPU/h</th><th>Median $/GPU/h</th><th>On-demand median</th><th>Spot median</th></tr></thead>
<tbody>
${docsRows}
</tbody>
</table>
<p>Snapshot date: ${snapshotDate}. Spot instances can be reclaimed and availability can change at any time; confirm the final price and terms with the provider.</p>
<h2>Download the data</h2>
<div class="card">
<p><a href="https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.csv">Download latest.csv</a> · <a href="https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.json">Download latest.json</a> · <a href="https://github.com/starzx/tensorfare-gpu-price-index">View on GitHub</a> · <a href="https://tensorfare.com/datasets/gpu-cloud-pricing">Dataset page</a> · <a href="https://github.com/starzx/tensorfare-gpu-price-index/blob/main/DATA_DICTIONARY.md">Data dictionary</a> · <a href="https://github.com/starzx/tensorfare-gpu-price-index/blob/main/CITATION.cff">Citation</a></p>
<p>Fields include <code>model</code>, <code>platform_label</code>, <code>price_usd_per_gpu_hour</code>, <code>spot</code>, <code>gpu_memory_gb</code>, <code>location</code> and <code>updated_at</code>. Prices are public list rates; storage, taxes and egress are not included unless noted. CC BY 4.0 covers the TensorFare-compiled snapshot only; third-party trademarks and source pages are not licensed.</p>
</div>
<h2>Live prices and analysis</h2>
<ul>
<li><a href="https://tensorfare.com/gpu-list">Live cloud GPU price comparison</a></li>
<li><a href="https://tensorfare.com/gpu-compare/h100-vs-h200">H100 vs H200 cloud GPU price comparison</a></li>
<li><a href="https://tensorfare.com/blog/h100-price-per-hour-2026">H100 price per hour in 2026: on-demand and Spot ranges</a></li>
<li><a href="https://tensorfare.com/compare">Cloud GPU provider comparisons</a></li>
<li><a href="https://tensorfare.com/tools/calculator">GPU cost calculator</a></li>
<li><a href="https://tensorfare.com/gpu-vs-api">Self-host GPU vs API break-even calculator</a></li>
<li><a href="https://tensorfare.com/mcp">MCP endpoint for AI agents</a> (<code>https://tensorfare.com/mcp</code>, no API key)</li>
<li><a href="https://tensorfare.com/api-docs">Public API documentation</a></li>
<li><a href="https://tensorfare.com/methodology">Methodology</a></li>
<li><a href="https://tensorfare.com/datasets/gpu-cloud-pricing">Dataset landing page, license scope and citation guidance</a></li>
</ul>
<footer>Data published by <a href="https://tensorfare.com">TensorFare</a> under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> (TensorFare-compiled snapshot only; third-party trademarks and source pages excluded); cite via <a href="https://github.com/starzx/tensorfare-gpu-price-index/blob/main/CITATION.cff">CITATION.cff</a>. Snapshot ${snapshotDate} (version ${datasetVersion}); latest values are on the live price list.</footer>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'docs', 'index.html'), docsHtml);

console.log('TOTAL', offers.length, 'lastUpdated', lastUpdated, 'generated', generatedAt);
console.log(JSON.stringify(dataset.summary, null, 2));