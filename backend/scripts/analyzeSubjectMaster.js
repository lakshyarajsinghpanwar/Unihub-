const mongoose = require('mongoose');
require('dotenv').config({ path: '../.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/unihub';

const STRUCTURAL_FIELDS = ['program', 'course', 'department', 'specialization', 'year', 'semester', 'subjectName', 'subjectCode'];

// Normalizes a value for structural comparison (missing specialization -> 'Core', missing isLab -> false)
const keyOf = (doc) => ({
    program: doc.program,
    course: doc.course,
    department: doc.department,
    specialization: doc.specialization || 'Core',
    year: doc.year,
    semester: doc.semester,
    subjectName: doc.subjectName,
    subjectCode: doc.subjectCode,
    isLab: doc.isLab === true
});

const run = async () => {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('Connected to MongoDB.');
        const db = mongoose.connection.db;
        const coll = db.collection('subjects');

        const total = await coll.countDocuments({});
        console.log('\n=== TOTAL SUBJECTS:', total, '===');

        // 1. Missing / empty structural fields
        console.log('\n--- 1. Missing/empty structural fields ---');
        let fieldIssues = 0;
        for (const f of STRUCTURAL_FIELDS) {
            const missing = await coll.countDocuments({ [f]: { $exists: false } });
            const empty = await coll.countDocuments({ [f]: { $in: ['', null] } });
            if (missing > 0 || empty > 0) {
                console.log(`  field '${f}': missing=${missing}, empty/null=${empty}`);
                fieldIssues++;
            }
        }
        if (!fieldIssues) console.log('  none');

        // 2. Labs
        console.log('\n--- 2. Labs ---');
        const labs = await coll.countDocuments({ isLab: true });
        const nameLab = await coll.countDocuments({ subjectName: { $regex: /lab/i } });
        console.log(`  isLab=true: ${labs}`);
        console.log(`  subjectName contains 'lab': ${nameLab}`);
        console.log(`  isLab=true but name has no 'lab': ${await coll.countDocuments({ isLab: true, subjectName: { $not: /lab/i } })}`);
        console.log(`  isLab=false but name has 'lab': ${await coll.countDocuments({ isLab: false, subjectName: /lab/i })}`);

        // 3. Exact duplicate documents (identical structural values + name + code + isLab)
        console.log('\n--- 3. EXACT duplicate documents ---');
        const exactGroups = await coll.aggregate([
            { $project: { key: { program: '$program', course: '$course', department: '$department', specialization: { $ifNull: ['$specialization', 'Core'] }, year: '$year', semester: '$semester', subjectName: '$subjectName', subjectCode: '$subjectCode', isLab: { $ifNull: ['$isLab', false] } } } },
            { $group: { _id: '$key', count: { $sum: 1 }, ids: { $push: '$_id' } } },
            { $match: { count: { $gt: 1 } } },
            { $sort: { count: -1 } }
        ]).toArray();
        const exactDupDocs = exactGroups.reduce((acc, g) => acc + (g.count - 1), 0);
        console.log(`  Duplicate groups: ${exactGroups.length}`);
        console.log(`  Redundant documents to remove (count-1): ${exactDupDocs}`);

        // 4. Compound-key duplicates (uniqueness rule: Program+Course+Department+Specialization+Year+Semester+SubjectCode)
        console.log('\n--- 4. COMPOUND-KEY duplicates (uniqueness rule) ---');
        const compoundGroups = await coll.aggregate([
            { $project: { key: { program: '$program', course: '$course', department: '$department', specialization: { $ifNull: ['$specialization', 'Core'] }, year: '$year', semester: '$semester', subjectCode: '$subjectCode' } } },
            { $group: { _id: '$key', count: { $sum: 1 }, ids: { $push: '$_id' } } },
            { $match: { count: { $gt: 1 } } },
            { $sort: { count: -1 } }
        ]).toArray();
        const compoundDupDocs = compoundGroups.reduce((acc, g) => acc + (g.count - 1), 0);
        console.log(`  Duplicate groups: ${compoundGroups.length}`);
        console.log(`  Redundant documents to remove (count-1): ${compoundDupDocs}`);
        compoundGroups.slice(0, 15).forEach(g => {
            console.log(`    x${g.count} ${g._id.program} | ${g._id.course} | ${g._id.department} | ${g._id.specialization} | Y${g._id.year} S${g._id.semester} | ${g._id.subjectCode}`);
        });

        // 5. Case/whitespace variant mappings
        console.log('\n--- 5. Case/whitespace variants in mapping fields ---');
        for (const f of ['program', 'course', 'department', 'specialization']) {
            const variants = await coll.aggregate([
                { $match: { [f]: { $type: 'string' } } },
                { $project: { norm: { $toLower: { $trim: { input: { $replaceAll: { input: `$${f}`, find: '  ', replacement: ' ' } } } } }, raw: `$${f}` } },
                { $group: { _id: '$norm', raws: { $addToSet: '$raw' } } },
                { $match: { $expr: { $gt: [{ $size: '$raws' }, 1] } } }
            ]).toArray();
            if (variants.length) {
                console.log(`  field '${f}': ${variants.length} variant set(s)`);
                variants.forEach(v => console.log(`    norm='${v._id}' -> ${JSON.stringify(v.raws)}`));
            } else {
                console.log(`  field '${f}': none`);
            }
        }

        // 6. Indexes on the collection
        console.log('\n--- 6. Indexes on subjects ---');
        const indexes = await coll.indexes();
        indexes.forEach(i => console.log('  ', JSON.stringify(i)));
        const hasUnique = indexes.some(i =>
            i.unique &&
            i.key && i.key.program && i.key.course && i.key.department && i.key.specialization &&
            i.key.year && i.key.semester && i.key.subjectCode
        );
        console.log(`  Compound unique index present: ${hasUnique ? 'YES' : 'NO'}`);

        console.log('\n=== SUMMARY ===');
        console.log(`  Exact duplicate docs to remove: ${exactDupDocs}`);
        console.log(`  Compound-key duplicate docs to remove: ${compoundDupDocs}`);
        console.log(`  Missing-field issues: ${fieldIssues}`);
        console.log(`  Compound unique index present: ${hasUnique}`);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

run();
