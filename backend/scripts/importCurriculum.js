const fs = require('fs');
const mongoose = require('mongoose');
require('dotenv').config({ path: '../.env' });
const { importCurriculum } = require('../utils/curriculumImporter');

const APPLY = process.argv.includes('--apply') || process.argv.includes('--import');

const run = async () => {
    const positional = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
    const filePath = positional[0];

    if (!filePath || !fs.existsSync(filePath)) {
        console.error('Usage: node scripts/importCurriculum.js <curriculum.json> [--apply]');
        console.error('  <curriculum.json> : single curriculum JSON file (array of subject records,');
        console.error('                     or an object with a "records" array)');
        console.error('  --apply           : apply changes (default is DRY RUN with no writes)');
        console.error('  --import          : alias for --apply');
        process.exit(1);
    }

    let parsed;
    try {
        parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (error) {
        console.error('Failed to parse JSON file:', error.message);
        process.exit(1);
    }
    let records = parsed;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Array.isArray(parsed.records)) {
        records = parsed.records;
    }
    if (!Array.isArray(records)) {
        console.error('Curriculum file must contain a JSON array of subject records (or { "records": [...] }).');
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
    console.log(`Connected to MongoDB. mode=${APPLY ? 'IMPORT' : 'DRY RUN'} (${records.length} records)`);

    const report = await importCurriculum(records, { dryRun: !APPLY });
    console.log(JSON.stringify(report, null, 2));

    if (!report.valid) {
        console.error(`\nCurriculum rejected: ${report.errors.length} validation error(s). No records imported.`);
        process.exit(1);
    }

    if (!APPLY) {
        console.log('\nDry run complete — no database writes performed. Re-run with --apply to import.');
    } else {
        console.log('\nImport complete — no records were deleted.');
    }
    process.exit(0);
};

run().catch((error) => {
    console.error('Import failed:', error);
    process.exit(1);
});
