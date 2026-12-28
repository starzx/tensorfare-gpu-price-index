// Validate the generated public snapshot before it is committed by the refresh workflow.
// Usage: node scripts/validate-dataset.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JSON_PATH = path.join(ROOT, 'data', 'latest.json');
const CSV_PATH = path.join(ROOT, 'data', 'latest.csv');
const errors = [];

function check(condition, message) {
    if (!condition) errors.push(message);
}

if (!fs.existsSync(JSON_PATH)) errors.push('data/latest.json is missing');
if (!fs.existsSync(CSV_PATH)) errors.push('data/latest.csv is missing');

let data = null;
if (fs.existsSync(JSON_PATH)) {
    try {
        data = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
    } catch (e) {
        errors.push(`data/latest.json is not valid JSON: ${e.message}`);
    }
}

if (data) {
    check(typeof data.name === 'string' && data.name.length > 0, 'name must be a non-empty string');
    check(/^\d{4}-\d{2}$/.test(String(data.version || '')), 'version must match YYYY-MM');
    check(data.license === 'CC-BY-4.0', 'license must be CC-BY-4.0');
    check(data.license_url === 'https://creativecommons.org/licenses/by/4.0/', 'license_url must point to CC BY 4.0');
    check(typeof data.license_scope === 'string' && /trademark/i.test(data.license_scope), 'license_scope must clarify third-party trademark boundary');
    check(typeof data.generated_at === 'string' && !Number.isNaN(Date.parse(data.generated_at)), 'generated_at must be an ISO date');
    check(Array.isArray(data.offers), 'offers must be an array');

    const offers = Array.isArray(data.offers) ? data.offers : [];
    const summary = data.summary || {};
    check(offers.length > 0, 'offers must not be empty');
    check(summary.offers === offers.length, `summary.offers (${summary.offers}) must equal offers.length (${offers.length})`);
    check(summary.platforms === new Set(offers.map((o) => o.platform)).size, 'summary.platforms must match unique platform count');
    check(summary.models === new Set(offers.map((o) => o.model)).size, 'summary.models must match unique model count');
    check(summary.spot_offers + summary.on_demand_offers === offers.length, 'spot + on-demand counts must equal offers.length');

    const required = [
        'offer_id', 'model', 'provider_model_name', 'platform', 'platform_label',
        'price_usd_per_gpu_hour', 'currency', 'billing_unit', 'pricing_type', 'spot',
        'gpu_count', 'gpu_memory', 'gpu_memory_gb', 'gpu_vendor', 'cpu_cores',
        'system_memory', 'disk_space', 'location', 'availability_status',
        'min_term_months', 'updated_at',
    ];
    for (const [index, offer] of offers.entries()) {
        for (const field of required) {
            check(Object.prototype.hasOwnProperty.call(offer, field), `offer[${index}] missing field ${field}`);
        }
        check(Number.isFinite(offer.price_usd_per_gpu_hour) && offer.price_usd_per_gpu_hour > 0,
            `offer[${index}] price_usd_per_gpu_hour must be a positive number`);
        check(typeof offer.currency === 'string' && /^[A-Z]{3}$/.test(offer.currency),
            `offer[${index}] currency must be a 3-letter code (original quote currency)`);
        check(typeof offer.billing_unit === 'string' && offer.billing_unit.length > 0,
            `offer[${index}] billing_unit must be set`);
        check(offer.pricing_type === 'spot' || offer.pricing_type === 'on_demand',
            `offer[${index}] pricing_type must be spot or on_demand`);
        check(typeof offer.spot === 'boolean', `offer[${index}] spot must be boolean`);
        check(Number.isInteger(offer.gpu_count) && offer.gpu_count >= 1, `offer[${index}] gpu_count must be >= 1`);
        check(typeof offer.updated_at === 'string' && offer.updated_at.length > 0,
            `offer[${index}] updated_at must be set`);
    }
}

if (fs.existsSync(CSV_PATH)) {
    const csv = fs.readFileSync(CSV_PATH, 'utf8').trimEnd();
    const lines = csv ? csv.split('\n') : [];
    const header = lines[0] || '';
    check(header.startsWith('offer_id,model,'), 'CSV header must start with offer_id,model');
    if (data && Array.isArray(data.offers)) {
        check(lines.length - 1 === data.offers.length,
            `CSV data rows (${lines.length - 1}) must equal offers.length (${data.offers.length})`);
    }
}

if (errors.length) {
    console.error(`Dataset validation failed (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
    for (const message of errors.slice(0, 30)) console.error(`- ${message}`);
    process.exit(1);
}

const summary = data && data.summary ? data.summary : {};
console.log(`Dataset validation passed: ${summary.offers} offers, ${summary.platforms} platforms, ${summary.models} models, version ${data.version}`);