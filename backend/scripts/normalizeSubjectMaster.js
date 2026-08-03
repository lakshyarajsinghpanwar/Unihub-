const mongoose = require('mongoose');
require('dotenv').config({ path: '../.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/unihub';

const UNIQUE_INDEX = { program: 1, course: 1, department: 1, specialization: 1, year: 1, semester: 1, subjectCode: 1 };

// Whether to actually delete redundant documents. Without this flag the script
// only validates and reports. This double-guards against accidental execution.
const APPLY = process.argv.includes('--apply');

const run = async () => {
    try {
        await mongoose.connect(MONGO_URI);
        console.log(`Connected to MongoDB. apply=${APPLY}`);
        const coll = mongoose.connection.db.collection('subjects');

        const total = await coll.countDocuments({});
        console.log(`\nSubjects before: ${total}`);

        // --- Step 1: exact duplicate documents (identical structural values + name + code + isLab) ---
        const exactGroups = await coll.aggregate([
            { $project: { key: { program: '$program', course: '$course', department: '$department', specialization: { $ifNull: ['$specialization', 'Core'] }, year: '$year', semester: '$semester', subjectName: '$subjectName', subjectCode: '$subjectCode', isLab: { $ifNull: ['$isLab', false] } } } },
            { $group: { _id: '$key', count: { $sum: 1 }, ids: { $push: '$_id' } } },
            { $match: { count: { $gt: 1 } } }
        ]).toArray();

        // --- Step 2: compound-key duplicates (Program+Course+Department+Specialization+Year+Semester+SubjectCode) ---
        const compoundGroups = await coll.aggregate([
            { $project: { key: { program: '$program', course: '$course', department: '$department', specialization: { $ifNull: ['$specialization', 'Core'] }, year: '$year', semester: '$semester', subjectCode: '$subjectCode' } } },
            { $group: { _id: '$key', count: { $sum: 1 }, ids: { $push: '$_id' } } },
            { $match: { count: { $gt: 1 } } }
        ]).toArray();

        // Exact duplicates are a subset of compound-key duplicates; resolve via compound groups
        // (which cover the uniqueness rule). Keep the earliest _id per group (ObjectId embeds a timestamp).
        const idsToDelete = [];
        compoundGroups.forEach(g => {
            const ids = [...g.ids].sort((a, b) => (a.toString() < b.toString() ? -1 : 1));
            const [keep, ...rest] = ids;
            rest.forEach(id => idsToDelete.push(id));
            console.log(`  compound-dup group x${g.count}: keep ${keep}, remove ${rest.length} (${g._id.program} | ${g._id.course} | ${g._id.department} | ${g._id.specialization} | Y${g._id.year} S${g._id.semester} | ${g._id.subjectCode})`);
        });

        // --- Step 3: ensure compound unique index exists ---
        const indexes = await coll.indexes();
        const hasUnique = indexes.some(i => i.unique && i.key && Object.keys(UNIQUE_INDEX).every(k => i.key[k] === 1) && Object.keys(i.key).length === Object.keys(UNIQUE_INDEX).length);
        console.log(`\nCompound unique index present: ${hasUnique}`);

        if (!APPLY) {
            console.log(`\nDRY RUN: ${idsToDelete.length} redundant document(s) would be removed. Pass --apply to execute.`);
            console.log('Index unchanged (not created/modified in dry run).');
            process.exit(0);
        }

        // --- Apply deletes ---
        if (idsToDelete.length > 0) {
            const res = await coll.deleteMany({ _id: { $in: idsToDelete } });
            console.log(`\nDeleted ${res.deletedCount} duplicate subject document(s).`);
        } else {
            console.log('\nNo duplicate documents to delete.');
        }

        // --- Ensure index (safe: duplicates already removed) ---
        if (!hasUnique) {
            const existing = indexes.find(i => i.key && i.key.subjectCode && Object.keys(i.key).length === 1);
            if (existing) {
                console.log(`Dropping non-compound unique index '${existing.name}' before creating the compound unique index.`);
                await coll.dropIndex(existing.name);
            }
            await coll.createIndex(UNIQUE_INDEX, { unique: true });
            console.log('Created compound unique index:', JSON.stringify(UNIQUE_INDEX));
        } else {
            console.log('Compound unique index already present; nothing to do.');
        }

        const after = await coll.countDocuments({});
        console.log(`\nSubjects after: ${after}`);
        console.log('Migration complete. No subject codes, names, labs, or curriculum values were modified.');
        process.exit(0);
    } catch (err) {
        console.error('Migration error:', err);
        process.exit(1);
    }
};

run();
