// Regression checks for scripts/validate-dataset.mjs.
// Usage: node scripts/test-dataset.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VALIDATOR = path.join(ROOT, 'scripts', 'validate-dataset.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-dataset-test-'));
const dataDir = path.join(tmp, 'data');
fs.mkdirSync(dataDir, { recursive: true });
for (const name of ['latest.json', 'latest.csv', 'latest-live.csv', 'export-metadata.json']) {
    const src = path.join(ROOT, 'data', name);
    if (!fs.existsSync(src)) {
        console.error(`Missing fixture source: ${src}`);
        process.exit(1);
    }
    fs.copyFileSync(src, path.join(dataDir, name));
}

function runValidator() {
    return spawnSync(process.execPath, [VALIDATOR], {
        env: { ...process.env, DATASET_ROOT: tmp },
        encoding: 'utf8',
    });
}

try {
    const valid = runValidator();
    if (valid.status !== 0) {
        console.error('Expected valid snapshot to pass validation');
        console.error(valid.stdout);
        console.error(valid.stderr);
        process.exit(1);
    }
    console.log('PASS: valid snapshot accepted');

    const livePath = path.join(dataDir, 'latest-live.csv');
    const lines = fs.readFileSync(livePath, 'utf8').split('\n');
    const rowIndex = lines.findIndex((line, i) => i > 0 && line.length > 0);
    if (rowIndex < 0) throw new Error('latest-live.csv has no data rows to mutate');
    if (!lines[rowIndex].includes(',live,')) {
        throw new Error('Could not find freshness_status=live field in first latest-live.csv row');
    }
    lines[rowIndex] = lines[rowIndex].replace(',live,', ',stale,');
    fs.writeFileSync(livePath, lines.join('\n'));

    const invalid = runValidator();
    if (invalid.status === 0) {
        console.error('Expected stale row in latest-live.csv to fail validation');
        process.exit(1);
    }
    if (!/freshness_status=stale/.test(invalid.stderr)) {
        console.error('Validation failed, but not with the expected stale-row error');
        console.error(invalid.stderr);
        process.exit(1);
    }
    console.log('PASS: stale row in latest-live.csv rejected');
} finally {
    fs.rmSync(tmp, { recursive: true, force: true });
}