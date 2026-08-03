const mongoose = require('mongoose');
require('dotenv').config({ path: '../.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/unihub';

const checkAllCollections = async () => {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('Connected to MongoDB.');
        const db = mongoose.connection.db;
        const collections = await db.listCollections().toArray();

        console.log('\n--- Distinct Department Field Values Across All Collections ---');
        for (const col of collections) {
            const name = col.name;
            try {
                const distinctDepts = await db.collection(name).distinct('department');
                if (distinctDepts && distinctDepts.length > 0) {
                    console.log(`Collection [${name}].department:`, distinctDepts);
                }
                const distinctStaffDepts = await db.collection(name).distinct('staffDepartment');
                if (distinctStaffDepts && distinctStaffDepts.length > 0) {
                    console.log(`Collection [${name}].staffDepartment:`, distinctStaffDepts);
                }
                const distinctTargetDepts = await db.collection(name).distinct('targetDepartment');
                if (distinctTargetDepts && distinctTargetDepts.length > 0) {
                    console.log(`Collection [${name}].targetDepartment:`, distinctTargetDepts);
                }
            } catch (err) {
                // collection doesn't have field
            }
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkAllCollections();
