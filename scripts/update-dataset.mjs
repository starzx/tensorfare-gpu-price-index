// Refresh the public TensorFare Cloud GPU Price Index snapshot and generated pages.
// Usage: node scripts/update-dataset.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const API = process.env.TENSORFARE_API || 'https://tensorfare.com/api/prices';
const PAGE = 500;
const ZENODO_RECORDS = {
    '2026-12': {
        versionDoi: '10.5281/zenodo.25735442',
        conceptDoi: '10.5281/zenodo.25735441',
    },
};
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

const generatedAt = new Date().toISOString();
const snapshotDate = generatedAt.slice(0, 10);
const datasetVersion = snapshotDate.slice(0, 7);
const zenodoRecord = ZENODO_RECORDS[datasetVersion] || null;
const zenodoVersionDoiUrl = zenodoRecord ? `https://doi.org/${zenodoRecord.versionDoi}` : null;
const zenodoConceptDoiUrl = zenodoRecord ? `https://doi.org/${zenodoRecord.conceptDoi}` : null;
const readmeDoiLine = zenodoRecord
    ? `- **DOI (version ${datasetVersion}):** ${zenodoVersionDoiUrl} · **Concept DOI (all versions):** ${zenodoConceptDoiUrl}`
    : '- **DOI:** Not yet assigned for this snapshot';

const FRESHNESS_VALUES = new Set(['live', 'stale']);
for (const r of rows) {
    if (!FRESHNESS_VALUES.has(r.freshness_status)) {
        throw new Error(`Unexpected freshness_status for offer ${r.id}: ${r.freshness_status}`);
    }
}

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
    original_price: r.original_price == null ? null : Number(r.original_price),
    original_unit: r.original_unit || '',
    original_gpu_count: Number(r.original_gpu_count) || Number(r.gpu_count) || 1,
    fx_rate_to_usd: r.fx_rate_to_usd == null ? null : Number(r.fx_rate_to_usd),
    fx_rate_date: r.fx_rate_date || '',
    fx_rate_source: r.fx_rate_source || '',
    billing_unit: r.billing_unit || 'gpu_hour',
    pricing_type: r.pricing_type || (Number(r.spot) === 1 ? 'spot' : 'on_demand'),
    spot: Number(r.spot) === 1,
    freshness_status: r.freshness_status,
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
    snapshot_date: snapshotDate,
})).sort((a, b) =>
    a.model.localeCompare(b.model) ||
    a.price_usd_per_gpu_hour - b.price_usd_per_gpu_hour ||
    a.platform.localeCompare(b.platform)
);

const liveOffers = offers.filter((o) => o.freshness_status === 'live');
const staleOffers = offers.filter((o) => o.freshness_status !== 'live');
const freshnessCounts = {
    live: liveOffers.length,
    stale: staleOffers.length,
};

const lastUpdated = offers.map((o) => o.updated_at).filter(Boolean).sort().pop() || '';
const providers = new Set(offers.map((o) => o.platform)).size;
const models = new Set(offers.map((o) => o.model)).size;
const regions = new Set(offers.map((o) => `${o.platform}|${o.location}`)).size;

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
    snapshot_date: snapshotDate,
    description: 'Daily snapshot of public cloud GPU list prices normalized to USD per GPU per hour.',
    source: 'https://tensorfare.com/gpu-list',
    dataset_url: 'https://tensorfare.com/datasets/gpu-cloud-pricing',
    api_url: 'https://tensorfare.com/api/prices',
    mcp_url: 'https://tensorfare.com/mcp',
    live_csv_url: 'https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest-live.csv',
    export_metadata_url: 'https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/export-metadata.json',
    license: 'CC-BY-4.0',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    license_scope: 'Covers the TensorFare-compiled, standardized snapshot and documentation only; does not license third-party trademarks, logos, or original provider web pages.',
    generated_at: generatedAt,
    last_price_updated_at: lastUpdated,
    summary: {
        offers: offers.length,
        live_offers: liveOffers.length,
        stale_offers: staleOffers.length,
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
        freshness_status: 'Collector freshness state at export time: live or stale. live means observed by a live-collection path at export time; it is not a guarantee that the offer is still available or that the price is unchanged when read.',
        snapshot_date: 'UTC date on which this snapshot was exported.',
    },
    notes: [
        'Prices are public list rates normalized to USD per GPU per hour; taxes, storage and egress are not included unless stated.',
        'Spot/interruptible offers are flagged separately; availability can change at any time.',
        'latest.csv includes both live and stale offers, identified by freshness_status; latest-live.csv contains only offers with freshness_status=live at export time.',
        'freshness_status=live describes the collector state at export time only; it does not guarantee the offer is currently purchasable, in stock or unchanged when you read it.',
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
    'snapshot_date', 'freshness_status', 'original_price', 'original_unit',
    'original_gpu_count', 'fx_rate_to_usd', 'fx_rate_date', 'fx_rate_source',
];
const escCsv = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const writeCsv = (filename, list) => {
    const csv = [cols.join(',')]
        .concat(list.map((o) => cols.map((c) => escCsv(o[c])).join(',')))
        .join('\n') + '\n';
    fs.writeFileSync(path.join(DATA_DIR, filename), csv);
    return Buffer.from(csv, 'utf8');
};
const allCsvBuffer = writeCsv('latest.csv', offers);
const liveCsvBuffer = writeCsv('latest-live.csv', liveOffers);
const latestJsonBuffer = fs.readFileSync(path.join(DATA_DIR, 'latest.json'));
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const scriptCommit = process.env.GITHUB_SHA || (() => {
    try {
        return execSync('git rev-parse HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
        return 'unknown';
    }
})();
const exportMetadata = {
    schema_version: '1.1.0',
    dataset_name: dataset.name,
    version: datasetVersion,
    snapshot_date: snapshotDate,
    export_time: generatedAt,
    generated_at: generatedAt,
    source_api: API,
    script: 'scripts/update-dataset.mjs',
    script_commit: scriptCommit,
    filters: {
        'latest.csv': { freshness_status: 'all (live and stale)' },
        'latest-live.csv': { freshness_status: 'live' },
    },
    counts: {
        total_offers: offers.length,
        live_offers: liveOffers.length,
        stale_offers: staleOffers.length,
        freshness_status: freshnessCounts,
    },
    freshness_definition: 'freshness_status is the collector freshness state at export time. live means observed by a live-collection path at export time, not a guarantee that the offer is currently available or that its price is unchanged.',
    files: {
        'latest.json': { rows: offers.length, bytes: latestJsonBuffer.length, sha256: sha256(latestJsonBuffer) },
        'latest.csv': { rows: offers.length, bytes: allCsvBuffer.length, sha256: sha256(allCsvBuffer) },
        'latest-live.csv': { rows: liveOffers.length, bytes: liveCsvBuffer.length, sha256: sha256(liveCsvBuffer) },
    },
};
fs.writeFileSync(path.join(DATA_DIR, 'export-metadata.json'), JSON.stringify(exportMetadata, null, 2) + '\n');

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
${readmeDoiLine}

## Latest snapshot

**Snapshot:** ${snapshotDate} · **Version:** ${datasetVersion} · **Offers:** ${num(offers.length)} (${num(liveOffers.length)} live, ${num(staleOffers.length)} stale) · **Providers:** ${providers} · **GPU models:** ${models} · **Platform × location pairs:** ${num(regions)}

Stable coverage across the dataset: **20+ cloud platforms and 140+ GPU models**. Snapshot counts above describe this export only and change as providers and listings change.

| GPU model | Offers | Platforms | Min $/GPU/h | Median $/GPU/h | On-demand median | Spot median |
|---|---:|---:|---:|---:|---:|---:|
${tableRows}

Medians include both on-demand and Spot offers unless a column says otherwise, and the table above includes live and stale offers. For live-only analysis use [\`data/latest-live.csv\`](data/latest-live.csv) or filter \`freshness_status = 'live'\`. Spot instances can be reclaimed, and listed availability can change at any time — verify the final price and terms with the provider before purchasing.

## Files

- [\`data/latest.json\`](data/latest.json) — full snapshot: summary, per-model stats and every offer (live and stale, with \`freshness_status\`).
- [\`data/latest.csv\`](data/latest.csv) — flat table of all offers for spreadsheets, SQL and notebooks, including \`freshness_status\`.
- [\`data/latest-live.csv\`](data/latest-live.csv) — live-only subset exported with \`freshness_status = 'live'\`; use this as the standard input for live-snapshot research.
- [\`data/export-metadata.json\`](data/export-metadata.json) — export timestamp, filters, counts, script commit and SHA-256 checksums.
- [\`DATA_DICTIONARY.md\`](DATA_DICTIONARY.md) — complete field definitions for the top-level JSON, offers and CSV.
- [\`CHANGELOG.md\`](CHANGELOG.md) — dataset versions and notable schema/content changes.

### Field overview

See [\`DATA_DICTIONARY.md\`](DATA_DICTIONARY.md) for full definitions. Common fields:

| Field | Description |
|---|---|
| \`offer_id\` | TensorFare offer identifier |
| \`snapshot_date\` | UTC export date of this snapshot |
| \`freshness_status\` | \`live\` or \`stale\` collector state at export time; \`live\` does not guarantee current availability or price |
| \`model\` | Canonical GPU model name |
| \`provider_model_name\` | Model name as listed by the provider |
| \`platform\` / \`platform_label\` | Provider slug and display name |
| \`price_usd_per_gpu_hour\` | USD-normalized public list price per single GPU-hour (converted when the provider quotes another currency or unit) |
| \`currency\` / \`original_price\` / \`original_unit\` | Provider's original quote currency, amount and billing period |
| \`original_gpu_count\` | GPU count in the provider's original quote |
| \`fx_rate_to_usd\` / \`fx_rate_date\` / \`fx_rate_source\` | FX conversion rate, date and source when conversion to USD is used |
| \`billing_unit\` | Provider's original billing basis (for example \`gpu_hour\`, \`server_hour\`, \`server_month\`) |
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
const res = await fetch('https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest-live.csv');
const csv = await res.text(); // or use data/latest.json and filter freshness_status === 'live'
const data = await (await fetch('https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.json')).json();
const liveH100 = data.offers.filter(o => o.model === 'H100' && !o.spot && o.freshness_status === 'live');
console.log(data.summary, liveH100.slice(0, 5));
\`\`\`

\`\`\`sql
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
\`\`\`

### Live API

For current prices between snapshots, use the public API: \`GET https://tensorfare.com/api/prices?limit=500&offset=0\` (max 500 rows per request). See https://tensorfare.com/api-docs for parameters and terms.

### For AI agents (MCP)

Connect any Streamable HTTP MCP client to \`https://tensorfare.com/mcp\` — no API key required. Available tools: \`search_gpu_prices\`, \`get_price_index_summary\` and \`get_methodology\`. See https://tensorfare.com/mcp for client configuration.

## Citation

${zenodoRecord
    ? `If you use version ${datasetVersion}, cite the Zenodo archive:\n\n> TensorFare. (${snapshotDate.slice(0, 4)}). *TensorFare Cloud GPU Price Index* (Version ${datasetVersion}) [Data set]. Zenodo. ${zenodoVersionDoiUrl}\n\nThe concept DOI ${zenodoConceptDoiUrl} always resolves to the latest version. Machine-readable metadata is in [CITATION.cff](CITATION.cff); the CC BY 4.0 attribution and change-notice requirements still apply.`
    : `This snapshot does not have a Zenodo DOI yet. Cite the versioned GitHub Release and [CITATION.cff](CITATION.cff) until a DOI is assigned.`}

## Notes

- Prices are public list rates shown by cloud GPU providers and marketplaces, normalized to USD per GPU-hour where the provider quotes multi-GPU instances. The \`currency\`, \`original_price\`, \`original_unit\`, \`original_gpu_count\`, \`fx_rate_to_usd\`, \`fx_rate_date\` and \`fx_rate_source\` fields preserve the provider's original quote and conversion details; \`price_usd_per_gpu_hour\` is the USD-normalized reference price.
- \`freshness_status\` is the collector state at export time: \`live\` or \`stale\`. A \`live\` flag does not guarantee that the offer is still purchasable or that its price is unchanged when you read it; verify with the provider.
- Storage, taxes and egress fees are not included unless explicitly listed on TensorFare; a lower GPU rate is not always the lowest landed cost.
- **License scope:** CC BY 4.0 covers the TensorFare-compiled, standardized snapshot and documentation in this repository. It does not grant rights to third-party trademarks, logos, or original provider web pages; third-party source terms may also apply. Please cite TensorFare (see \`CITATION.cff\`, \`LICENSE\`) and link to [TensorFare](https://tensorfare.com) when you use it.
- **Limitations:** prices and availability change; Spot capacity can be reclaimed; offers can differ by region, GPU memory, host configuration and minimum term. The dataset is provided without warranty — verify final pricing and terms with the provider.
- Update cadence: snapshots are refreshed daily by \`scripts/update-dataset.mjs\` in the scheduled workflow; \`generated_at\` and \`updated_at\` show exact times, and \`data/export-metadata.json\` records filters, counts, script commit and checksums.
`;
fs.writeFileSync(path.join(ROOT, 'README.md'), readme);

const docsRows = readmeModels.map((m) => {
    const s = modelStats[m];
    if (!s) return '';
    return `<tr><td>${escHtml(m)}</td><td>${num(s.offers)}</td><td>${usd(s.min_usd_per_gpu_hour)}</td><td>${usd(s.median_usd_per_gpu_hour)}</td><td>${usd(s.on_demand?.median)}</td><td>${usd(s.spot?.median)}</td></tr>`;
}).filter(Boolean).join('\n');
const pagesTitle = 'Cloud GPU Price Index — Open Dataset (USD per GPU-hour) | TensorFare';
const pagesDesc = `Open dataset of public cloud GPU prices in USD per GPU-hour: daily snapshot of ${num(offers.length)} listings across ${providers} providers, with H100, H200, B200, A100 and RTX price stats.`;
const docsSameAs = ['https://github.com/starzx/tensorfare-gpu-price-index', 'https://tensorfare.com/datasets/gpu-cloud-pricing'];
if (zenodoVersionDoiUrl) docsSameAs.push(zenodoVersionDoiUrl);
const docsCitation = zenodoVersionDoiUrl
    ? `TensorFare. (${snapshotDate.slice(0, 4)}). TensorFare Cloud GPU Price Index (Version ${datasetVersion}) [Data set]. Zenodo. ${zenodoVersionDoiUrl}`
    : 'https://github.com/starzx/tensorfare-gpu-price-index/blob/main/CITATION.cff';
const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'TensorFare Cloud GPU Price Index',
    description: `Daily snapshot of public cloud GPU list prices normalized to USD per GPU per hour, covering H100, H200, B200, A100, RTX 4090, RTX 5090, L40S and ${models} GPU models across ${providers} providers. CC BY 4.0 covers the TensorFare-compiled standardized snapshot only.`,
    url: 'https://starzx.github.io/tensorfare-gpu-price-index/',
    sameAs: docsSameAs,
    ...(zenodoVersionDoiUrl ? { identifier: zenodoVersionDoiUrl } : {}),
    isBasedOn: 'https://tensorfare.com/gpu-list',
    version: datasetVersion,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    citation: docsCitation,
    creator: { '@type': 'Organization', name: 'TensorFare', url: 'https://tensorfare.com' },
    publisher: { '@type': 'Organization', name: 'TensorFare', url: 'https://tensorfare.com' },
    dateModified: snapshotDate,
    temporalCoverage: snapshotDate,
    keywords: ['GPU pricing', 'cloud GPU', 'H100 price', 'A100 price', 'B200 price', 'Spot instances', 'open dataset'],
    distribution: [
        { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: 'https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.json' },
        { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: 'https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.csv' },
        { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: 'https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest-live.csv' },
        { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: 'https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/export-metadata.json' },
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
<div class="stat"><b>${num(liveOffers.length)}</b><span>live offers</span></div>
<div class="stat"><b>${num(staleOffers.length)}</b><span>stale offers</span></div>
<div class="stat"><b>${providers}</b><span>platforms</span></div>
<div class="stat"><b>${models}</b><span>GPU models</span></div>
</div>
<h2>H100 and flagship GPU prices</h2>
<table>
<thead><tr><th>GPU model</th><th>Offers</th><th>Min $/GPU/h</th><th>Median $/GPU/h</th><th>On-demand median</th><th>Spot median</th></tr></thead>
<tbody>
${docsRows}
</tbody>
</table>
<p>Snapshot date: ${snapshotDate}. <code>freshness_status</code> records the collector state at export time only: a <code>live</code> flag does not guarantee the offer is still available or the price is unchanged when you read it. Spot instances can be reclaimed; confirm the final price and terms with the provider.</p>
<h2>Download the data</h2>
<div class="card">
${zenodoRecord ? `<p><strong>DOI (version ${datasetVersion}):</strong> <a href="${zenodoVersionDoiUrl}">${zenodoRecord.versionDoi}</a> · <strong>Concept DOI (all versions):</strong> <a href="${zenodoConceptDoiUrl}">${zenodoRecord.conceptDoi}</a></p>` : ''}
<p><a href="https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest-live.csv">Download latest-live.csv</a> · <a href="https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.csv">Download latest.csv</a> · <a href="https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/latest.json">Download latest.json</a> · <a href="https://raw.githubusercontent.com/starzx/tensorfare-gpu-price-index/main/data/export-metadata.json">Download export-metadata.json</a> · <a href="https://github.com/starzx/tensorfare-gpu-price-index">View on GitHub</a> · <a href="https://tensorfare.com/datasets/gpu-cloud-pricing">Dataset page</a> · <a href="https://github.com/starzx/tensorfare-gpu-price-index/blob/main/DATA_DICTIONARY.md">Data dictionary</a> · <a href="https://github.com/starzx/tensorfare-gpu-price-index/blob/main/CITATION.cff">Citation</a></p>
<p><code>latest.csv</code> keeps all offers with <code>freshness_status</code> (<code>live</code> or <code>stale</code>); <code>latest-live.csv</code> contains only <code>live</code> offers at export time and is the standard input for live-snapshot research. Fields include <code>snapshot_date</code>, <code>freshness_status</code>, <code>model</code>, <code>platform_label</code>, <code>price_usd_per_gpu_hour</code>, <code>currency</code>, <code>original_price</code>, <code>fx_rate_to_usd</code>, <code>spot</code>, <code>gpu_memory_gb</code>, <code>location</code> and <code>updated_at</code>. Prices are public list rates; storage, taxes and egress are not included unless noted. CC BY 4.0 covers the TensorFare-compiled snapshot only; third-party trademarks and source pages are not licensed.</p>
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
<footer>Data published by <a href="https://tensorfare.com">TensorFare</a> under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> (TensorFare-compiled snapshot only; third-party trademarks and source pages excluded); cite via <a href="${zenodoVersionDoiUrl || 'https://github.com/starzx/tensorfare-gpu-price-index/blob/main/CITATION.cff'}">${zenodoRecord ? `DOI ${zenodoRecord.versionDoi}` : 'CITATION.cff'}</a>. Snapshot ${snapshotDate} (version ${datasetVersion}); latest values are on the live price list.</footer>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'docs', 'index.html'), docsHtml);

console.log('TOTAL', offers.length, 'LIVE', liveOffers.length, 'STALE', staleOffers.length, 'lastUpdated', lastUpdated, 'generated', generatedAt);
console.log(JSON.stringify(dataset.summary, null, 2));