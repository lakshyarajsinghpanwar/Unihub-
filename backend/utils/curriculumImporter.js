const Subject = require('../models/Subject');
const { validateCurriculum } = require('./curriculumValidator');

const compoundKey = (record) =>
    `${record.program}|${record.course}|${record.department}|${record.specialization}|${record.year}|${record.semester}|${record.subjectCode}`;

const existingIndex = (docs) => {
    const map = new Map();
    docs.forEach((d) => {
        map.set(
            `${d.program}|${d.course}|${d.department}|${d.specialization || 'Core'}|${d.year}|${d.semester}|${d.subjectCode}`,
            d
        );
    });
    return map;
};

/**
 * Safely inserts or updates curriculum records WITHOUT deleting existing records.
 *
 * - Upserts keyed on the compound uniqueness key
 *   (program + course + department + specialization + year + semester + subjectCode),
 *   so existing subjects are updated in place and new ones inserted; nothing is removed.
 * - Skips records that fail validation and reports them.
 * - `dryRun: true` (default) performs read-only classification (insert/update/unchanged)
 *   and never writes to the database.
 *
 * @param {object[]} records array of raw subject records
 * @param {{ dryRun?: boolean }} options
 * @returns {Promise<object>} import report
 */
const importCurriculum = async (records, { dryRun = true } = {}) => {
    const result = validateCurriculum(records);

    const report = {
        dryRun,
        valid: result.valid,
        total: records.length,
        validated: result.records.length,
        skipped: records.length - result.records.length,
        created: 0,
        updated: 0,
        unchanged: 0,
        errors: result.errors,
        warnings: result.warnings,
        operations: []
    };

    if (!result.valid || result.records.length === 0) {
        return report;
    }

    if (dryRun) {
        const existing = await Subject.find({})
            .select('program course department specialization year semester subjectCode subjectName credits isLab isTheory isPractical')
            .lean();
        const existingByIdentity = existingIndex(existing);

        for (const r of result.records) {
            const key = compoundKey(r);
            const doc = existingByIdentity.get(key);
            if (doc) {
                const changed =
                    doc.subjectName !== r.subjectName ||
                    Number(doc.credits || 0) !== Number(r.credits || 0) ||
                    (doc.isLab || false) !== r.isLab ||
                    (doc.isTheory || false) !== r.isTheory ||
                    (doc.isPractical || false) !== r.isPractical;
                if (changed) report.updated += 1;
                else report.unchanged += 1;
                report.operations.push({ key, action: changed ? 'update' : 'unchanged' });
            } else {
                report.created += 1;
                report.operations.push({ key, action: 'insert' });
            }
        }
        return report;
    }

    const ops = result.records.map((r) => ({
        updateOne: {
            filter: {
                program: r.program,
                course: r.course,
                department: r.department,
                specialization: r.specialization,
                year: r.year,
                semester: r.semester,
                subjectCode: r.subjectCode
            },
            update: {
                $set: {
                    subjectName: r.subjectName,
                    credits: r.credits,
                    isTheory: r.isTheory,
                    isPractical: r.isPractical,
                    isLab: r.isLab
                }
            },
            upsert: true
        }
    }));

    const res = await Subject.bulkWrite(ops, { ordered: false });
    report.created = res.upsertedCount;
    report.updated = res.modifiedCount;
    report.unchanged = (res.matchedCount || 0) - res.modifiedCount;
    report.operations = [];
    return report;
};

module.exports = { importCurriculum };
