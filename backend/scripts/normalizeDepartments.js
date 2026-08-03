const mongoose = require('mongoose');
require('dotenv').config({ path: '../.env' });
const { normalizeDepartmentName } = require('../utils/departmentUtils');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/unihub';

const runGlobalMigration = async () => {
    try {
        console.log('Connecting to MongoDB at:', MONGO_URI);
        await mongoose.connect(MONGO_URI);
        console.log('Connected to MongoDB successfully.');

        const db = mongoose.connection.db;
        const collections = await db.listCollections().toArray();

        let totalUpdated = 0;

        for (const colInfo of collections) {
            const colName = colInfo.name;
            const collection = db.collection(colName);

            // Find all documents with department, staffDepartment, adminDepartment, targetDepartment
            const docs = await collection.find({
                $or: [
                    { department: { $exists: true } },
                    { staffDepartment: { $exists: true } },
                    { adminDepartment: { $exists: true } },
                    { targetDepartment: { $exists: true } }
                ]
            }).toArray();

            let colUpdatedCount = 0;
            for (const doc of docs) {
                const updateFields = {};
                if (doc.department && typeof doc.department === 'string') {
                    const norm = normalizeDepartmentName(doc.department);
                    if (norm !== doc.department) {
                        updateFields.department = norm;
                    }
                }
                if (doc.staffDepartment && typeof doc.staffDepartment === 'string') {
                    const norm = normalizeDepartmentName(doc.staffDepartment);
                    if (norm !== doc.staffDepartment) {
                        updateFields.staffDepartment = norm;
                    }
                }
                if (doc.adminDepartment && typeof doc.adminDepartment === 'string') {
                    const norm = normalizeDepartmentName(doc.adminDepartment);
                    if (norm !== doc.adminDepartment) {
                        updateFields.adminDepartment = norm;
                    }
                }
                if (doc.targetDepartment && typeof doc.targetDepartment === 'string') {
                    const norm = normalizeDepartmentName(doc.targetDepartment);
                    if (norm !== doc.targetDepartment) {
                        updateFields.targetDepartment = norm;
                    }
                }

                if (Object.keys(updateFields).length > 0) {
                    await collection.updateOne({ _id: doc._id }, { $set: updateFields });
                    colUpdatedCount++;
                    totalUpdated++;
                }
            }

            if (colUpdatedCount > 0) {
                console.log(`Updated ${colUpdatedCount} documents in collection [${colName}].`);
            }
        }

        console.log(`\n✅ Global Migration Complete! Total documents updated across all collections: ${totalUpdated}`);
        process.exit(0);
    } catch (err) {
        console.error('Migration error:', err);
        process.exit(1);
    }
};

runGlobalMigration();
