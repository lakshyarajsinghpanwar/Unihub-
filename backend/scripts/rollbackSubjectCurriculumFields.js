const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Subject = require('../models/Subject');

dotenv.config({ path: '../.env' });

const CURRICULUM_FIELDS = [
    'credits',
    'theoryHours',
    'practicalHours',
    'tutorialHours',
    'internalMarks',
    'externalMarks',
    'practicalMarks',
    'examType',
    'isTheory',
    'isPractical',
    'elective',
    'prerequisite'
];

const rollback = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
        console.log('MongoDB connected for rollback.');

        const before = await Subject.countDocuments({});
        console.log(`Subjects before rollback: ${before}`);

        const result = await Subject.updateMany(
            { $or: CURRICULUM_FIELDS.map(f => ({ [f]: { $exists: true } })) },
            { $unset: CURRICULUM_FIELDS.reduce((acc, f) => ({ ...acc, [f]: '' }), {}) }
        );
        console.log(`Unset curriculum fields on ${result.modifiedCount} documents.`);

        const after = await Subject.countDocuments({});
        console.log(`Subjects after rollback: ${after}`);

        const withCredits = await Subject.countDocuments({ credits: { $exists: true } });
        console.log(`Documents still containing 'credits': ${withCredits}`);

        process.exit(0);
    } catch (error) {
        console.error('Error rolling back subjects:', error);
        process.exit(1);
    }
};

rollback();
