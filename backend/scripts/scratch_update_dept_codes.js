const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const Department = require('../models/Department');

const DEPT_UPDATES = {
    'Computer Science & Engineering': '705',
    'Information Technology': '706',
    'Artificial Intelligence & Data Science': '707',
    'Electronics & Communication Engineering': '708',
    'Mechanical Engineering': '709',
    'Civil Engineering': '710',
    'Electrical Engineering': '711'
};

async function updateDepts() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✓ Connected to MongoDB');

    for (const [name, code] of Object.entries(DEPT_UPDATES)) {
        const res = await Department.updateMany({ name }, { $set: { code } });
        console.log(`Updated ${name} -> code: ${code} (${res.modifiedCount} updated)`);
    }

    const updated = await Department.find({ name: { $in: Object.keys(DEPT_UPDATES) } }, 'name code shortForm').lean();
    console.log('\nVerified updated departments:');
    console.log(JSON.stringify(updated, null, 2));

    await mongoose.disconnect();
}

updateDepts().catch(console.error);
