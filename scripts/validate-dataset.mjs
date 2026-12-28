// Validate the generated public snapshot before it is committed by the refresh workflow.
// Usage: node scripts/validate-dataset.mjs
// Optional: DATASET_ROOT=/path/to/fixture node scripts/validate-dataset.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.DATASET_ROOT
    ? path.resolve(process.env.DATASET_ROOT)
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JSON_PATH = path.join(ROOT, 'data', 'latest.json');
const CSV_PATH = path.join(ROOT, 'data', 'latest.csv');
const LIVE_CSV_PATH = path.join(ROOT, 'data', 'latest-live.csv');
const META_PATH = path.join(ROOT, 'data', 'export-metadata.json');
const errors = [];

function check(condition, message) {
    if (!condition) errors.push(message);
}

function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inQuotes) {
            if (ch === '"') {
                if (text[i + 1] === '"') {
                    field += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                field += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ',') {
            row.push(field);
            field = '';
        } else if (ch === '\n') {
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        } else if (ch !== '\r') {
            field += ch;
        }
    }
    if (field.length > 0 || row.length > 0) {
        row.push(field);
        rows.push(row);
    }
    return rows.filter((r) => r.some((v) => v.length > 0));
}

function sha256(filePath) {
    return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function readCsv(filePath, label) {
    if (!fs.existsSync(filePath)) {
        errors.push(`${label} is missing`);
        return null;
    }
    const rows = parseCsv(fs.readFileSync(filePath, 'utf8'));
    if (!rows.length) {
        errors.push(`${label} is empty`);
        return null;
    }
    return { header: rows[0], rows: rows.slice(1) };
}

if (!fs.existsSync(JSON_PATH)) errors.push('data/latest.json is missing');
if (!fs.existsSync(CSV_PATH)) errors.push('data/latest.csv is missing');
if (!fs.existsSync(LIVE_CSV_PATH)) errors.push('data/latest-live.csv is missing');
if (!fs.existsSync(META_PATH)) errors.push('data/export-metadata.json is missing');

let data = null;
if (fs.existsSync(JSON_PATH)) {
    try {
        data = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
    } catch (e) {
        errors.push(`data/latest.json is not valid JSON: ${e.message}`);
    }
}

const required = [
    'offer_id', 'model', 'provider_model_name', 'platform', 'platform_label',
    'price_usd_per_gpu_hour', 'currency', 'billing_unit', 'pricing_type', 'spot',
    'gpu_count', 'gpu_memory', 'gpu_memory_gb', 'gpu_vendor', 'cpu_cores',
    'system_memory', 'disk_space', 'location', 'availability_status',
    'min_term_months', 'updated_at', 'snapshot_date', 'freshness_status',
    'original_price', 'original_unit', 'original_gpu_count', 'fx_rate_to_usd',
    'fx_rate_date', 'fx_rate_source',
];

if (data) {
    check(typeof data.name === 'string' && data.name.length > 0, 'name must be a non-empty string');
    check(/^\d{4}-\d{2}$/.test(String(data.version || '')), 'version must match YYYY-MM');
    check(typeof data.snapshot_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.snapshot_date),
        'snapshot_date must be YYYY-MM-DD');
    check(data.license === 'CC-BY-4.0', 'license must be CC-BY-4.0');
    check(data.license_url === 'https://creativecommons.org/licenses/by/4.0/', 'license_url must point to CC BY 4.0');
    check(typeof data.license_scope === 'string' && /trademark/i.test(data.license_scope), 'license_scope must clarify third-party trademark boundary');
    check(typeof data.generated_at === 'string' && !Number.isNaN(Date.parse(data.generated_at)), 'generated_at must be an ISO date');
    check(data.generated_at && data.snapshot_date === data.generated_at.slice(0, 10),
        'snapshot_date must equal the UTC date of generated_at');
    check(Array.isArray(data.offers), 'offers must be an array');
    check(Array.isArray(data.notes) && data.notes.some((n) => /not a guarantee|does not guarantee|does not mean/i.test(String(n))),
        'notes must clarify that live freshness does not guarantee current availability or price');

    const offers = Array.isArray(data.offers) ? data.offers : [];
    const summary = data.summary || {};
    const liveOffers = offers.filter((o) => o.freshness_status === 'live');
    const staleOffers = offers.filter((o) => o.freshness_status === 'stale');
    check(offers.length > 0, 'offers must not be empty');
    check(summary.offers === offers.length, `summary.offers (${summary.offers}) must equal offers.length (${offers.length})`);
    check(summary.live_offers === liveOffers.length, `summary.live_offers (${summary.live_offers}) must equal live offers (${liveOffers.length})`);
    check(summary.stale_offers === staleOffers.length, `summary.stale_offers (${summary.stale_offers}) must equal stale offers (${staleOffers.length})`);
    check(summary.live_offers + summary.stale_offers === offers.length, 'live + stale counts must equal offers.length');
    check(summary.platforms === new Set(offers.map((o) => o.platform)).size, 'summary.platforms must match unique platform count');
    check(summary.models === new Set(offers.map((o) => o.model)).size, 'summary.models must match unique model count');
    check(summary.spot_offers + summary.on_demand_offers === offers.length, 'spot + on-demand counts must equal offers.length');

    for (const [index, offer] of offers.entries()) {
        for (const field of required) {
            check(Object.prototype.hasOwnProperty.call(offer, field), `offer[${index}] missing field ${field}`);
        }
        check(offer.freshness_status === 'live' || offer.freshness_status === 'stale',
            `offer[${index}] freshness_status must be live or stale`);
        check(offer.snapshot_date === data.snapshot_date,
            `offer[${index}] snapshot_date must match top-level snapshot_date`);
        check(Number.isFinite(offer.price_usd_per_gpu_hour) && offer.price_usd_per_gpu_hour > 0,
            `offer[${index}] price_usd_per_gpu_hour must be a positive number`);
        check(Number.isFinite(offer.original_price) && offer.original_price > 0,
            `offer[${index}] original_price must be a positive number`);
        check(typeof offer.original_unit === 'string' && offer.original_unit.length > 0,
            `offer[${index}] original_unit must be set`);
        check(Number.isInteger(offer.original_gpu_count) && offer.original_gpu_count >= 1,
            `offer[${index}] original_gpu_count must be >= 1`);
        check(typeof offer.currency === 'string' && /^[A-Z]{3}$/.test(offer.currency),
            `offer[${index}] currency must be a 3-letter code (original quote currency)`);
        if (offer.currency !== 'USD') {
            check(Number.isFinite(offer.fx_rate_to_usd) && offer.fx_rate_to_usd > 0,
                `offer[${index}] non-USD quote must include positive fx_rate_to_usd`);
            check(typeof offer.fx_rate_date === 'string' && offer.fx_rate_date.length > 0,
                `offer[${index}] non-USD quote must include fx_rate_date`);
            check(typeof offer.fx_rate_source === 'string' && offer.fx_rate_source.length > 0,
                `offer[${index}] non-USD quote must include fx_rate_source`);
        }
        check(typeof offer.billing_unit === 'string' && offer.billing_unit.length > 0,
            `offer[${index}] billing_unit must be set`);
        check(offer.pricing_type === 'spot' || offer.pricing_type === 'on_demand',
            `offer[${index}] pricing_type must be spot or on_demand`);
        check(typeof offer.spot === 'boolean', `offer[${index}] spot must be boolean`);
        check(Number.isInteger(offer.gpu_count) && offer.gpu_count >= 1, `offer[${index}] gpu_count must be >= 1`);
        check(typeof offer.updated_at === 'string' && offer.updated_at.length > 0,
            `offer[${index}] updated_at must be set`);
    }

    const liveIds = new Set(liveOffers.map((o) => String(o.offer_id)));
    const checkCsv = (csv, label, expectedRows) => {
        if (!csv) return;
        for (const field of required) {
            check(csv.header.includes(field), `${label} header is missing field ${field}`);
        }
        check(csv.rows.length === expectedRows, `${label} data rows (${csv.rows.length}) must equal expected rows (${expectedRows})`);
        const freshIdx = csv.header.indexOf('freshness_status');
        const idIdx = csv.header.indexOf('offer_id');
        const freshness = csv.rows.map((r) => r[freshIdx]);
        check(freshness.every((v) => v === 'live' || v === 'stale'), `${label} contains invalid freshness_status values`);
        return { freshIdx, idIdx, freshness };
    };

    const allCsv = readCsv(CSV_PATH, 'data/latest.csv');
    const allInfo = checkCsv(allCsv, 'data/latest.csv', offers.length);
    if (allInfo) {
        check(allInfo.freshness.filter((v) => v === 'live').length === liveOffers.length,
            'data/latest.csv live row count must match JSON live_offers');
        check(allInfo.freshness.filter((v) => v === 'stale').length === staleOffers.length,
            'data/latest.csv stale row count must match JSON stale_offers');
    }

    const liveCsv = readCsv(LIVE_CSV_PATH, 'data/latest-live.csv');
    const liveInfo = checkCsv(liveCsv, 'data/latest-live.csv', liveOffers.length);
    if (liveInfo) {
        const staleCount = liveInfo.freshness.filter((v) => v === 'stale').length;
        check(staleCount === 0, `data/latest-live.csv contains freshness_status=stale (${staleCount} stale row${staleCount === 1 ? '' : 's'})`);
        const csvIds = liveCsv.rows.map((r) => r[liveInfo.idIdx]);
        check(new Set(csvIds).size === csvIds.length, 'data/latest-live.csv contains duplicate offer_id rows');
        check(csvIds.length === liveIds.size && csvIds.every((id) => liveIds.has(id)),
            'data/latest-live.csv offer_id set must equal JSON freshness_status=live offers');
    }

    if (fs.existsSync(META_PATH)) {
        try {
            const meta = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
            check(meta.schema_version === '1.1.0', 'export-metadata.json schema_version must be 1.1.0');
            check(meta.snapshot_date === data.snapshot_date, 'export-metadata.json snapshot_date must match latest.json');
            check(meta.version === data.version, 'export-metadata.json version must match latest.json');
            check(meta.export_time === data.generated_at, 'export-metadata.json export_time must match latest.json generated_at');
            check(typeof meta.script_commit === 'string' && meta.script_commit.length > 0, 'export-metadata.json must include script_commit');
            check(meta.filters && meta.filters['latest-live.csv'] && meta.filters['latest-live.csv'].freshness_status === 'live',
                'export-metadata.json must declare latest-live.csv freshness_status=live filter');
            check(typeof meta.freshness_definition === 'string' && /not a guarantee|does not guarantee|not a guarantee/i.test(meta.freshness_definition),
                'export-metadata.json freshness_definition must clarify live is not a purchase guarantee');
            check(meta.counts && meta.counts.total_offers === offers.length, 'export-metadata.json counts.total_offers must match offers.length');
            check(meta.counts && meta.counts.live_offers === liveOffers.length, 'export-metadata.json counts.live_offers must match live offers');
            check(meta.counts && meta.counts.stale_offers === staleOffers.length, 'export-metadata.json counts.stale_offers must match stale offers');
            const expectedFiles = {
                'latest.json': JSON_PATH,
                'latest.csv': CSV_PATH,
                'latest-live.csv': LIVE_CSV_PATH,
            };
            for (const [name, filePath] of Object.entries(expectedFiles)) {
                const entry = meta.files && meta.files[name];
                check(Boolean(entry), `export-metadata.json files.${name} is missing`);
                if (entry && fs.existsSync(filePath)) {
                    check(entry.rows === (name === 'latest-live.csv' ? liveOffers.length : offers.length),
                        `export-metadata.json files.${name}.rows must match row count`);
                    check(entry.sha256 === sha256(filePath), `export-metadata.json files.${name}.sha256 must match file content`);
                }
            }
        } catch (e) {
            errors.push(`data/export-metadata.json is not valid JSON: ${e.message}`);
        }
    }
}

if (errors.length) {
    console.error(`Dataset validation failed (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
    for (const message of errors.slice(0, 40)) console.error(`- ${message}`);
    process.exit(1);
}

const summary = data && data.summary ? data.summary : {};
console.log(`Dataset validation passed: ${summary.offers} offers (${summary.live_offers} live, ${summary.stale_offers} stale), ${summary.platforms} platforms, ${summary.models} models, version ${data.version}`);