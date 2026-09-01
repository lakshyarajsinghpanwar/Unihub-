const mongoose = require('mongoose');
require('dotenv').config();

const FeeStructure = require('../models/FeeStructure');
const StudentFee = require('../models/StudentFee');
const FeeTransaction = require('../models/FeeTransaction');
const User = require('../models/User');

async function migrateAndCleanFeeStructures() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB.');

        // 1. Drop old indexes on FeeStructure to ensure new unique compound index applies cleanly
        try {
            console.log('Rebuilding FeeStructure indexes...');
            await FeeStructure.collection.dropIndexes();
            await FeeStructure.syncIndexes();
            console.log('FeeStructure indexes synced successfully.');
        } catch (err) {
            console.log('Index rebuild notice:', err.message);
        }

        // 2. Set default program and specialization on all existing FeeStructures
        console.log('Migrating existing FeeStructure documents...');
        await FeeStructure.updateMany(
            { $or: [{ program: { $exists: false } }, { program: null }, { program: '' }] },
            { $set: { program: 'UG' } }
        );
        await FeeStructure.updateMany(
            { $or: [{ specialization: { $exists: false } }, { specialization: null }, { specialization: '' }] },
            { $set: { specialization: 'Core' } }
        );

        // 3. Set default program and specialization on all existing StudentFee documents
        console.log('Migrating existing StudentFee documents...');
        await StudentFee.updateMany(
            { $or: [{ program: { $exists: false } }, { program: null }, { program: '' }] },
            { $set: { program: 'UG' } }
        );
        await StudentFee.updateMany(
            { $or: [{ specialization: { $exists: false } }, { specialization: null }, { specialization: '' }] },
            { $set: { specialization: 'Core' } }
        );

        // 4. Normalize UG / B.Tech / CSE / Core / 2026-2027 / Semester 1
        console.log('Normalizing UG / B.Tech / CSE / Core / 2026-2027 / Semester 1 fee structure...');
        const targetScope = {
            program: 'UG',
            course: 'B.Tech',
            department: 'Computer Science & Engineering',
            specialization: 'Core',
            academicYear: '2026-2027',
            semester: 1
        };

        // Expected components
        const targetComponents = [
            { name: 'Examination Fee', amount: 3000 },
            { name: 'Tuition Fee', amount: 48000 },
            { name: 'Library Fee', amount: 2000 }
        ];

        // Delete any extra / conflicting active components for this scope
        await FeeStructure.deleteMany({
            ...targetScope,
            name: { $nin: targetComponents.map(c => c.name) }
        });

        // Upsert the 3 exact components
        for (const comp of targetComponents) {
            await FeeStructure.findOneAndUpdate(
                { ...targetScope, name: comp.name },
                { ...targetScope, name: comp.name, amount: comp.amount, isActive: true },
                { upsert: true, new: true }
            );
        }

        // 5. Update Rahul Nishad's student fee record to ensure exact component alignment
        const rahul = await User.findOne({ email: '20261050001@university.edu' });
        if (rahul) {
            console.log('Synchronizing Rahul Nishad fee account...');
            let rahulFee = await StudentFee.findOne({
                student: rahul._id,
                academicYear: '2026-2027',
                semester: 1
            });

            if (rahulFee) {
                rahulFee.program = 'UG';
                rahulFee.course = 'B.Tech';
                rahulFee.department = 'Computer Science & Engineering';
                rahulFee.specialization = 'Core';
                rahulFee.totalFees = 53000;
                rahulFee.components = [
                    { name: 'Examination Fee', amount: 3000, paidAmount: 3000 },
                    { name: 'Tuition Fee', amount: 48000, paidAmount: 48000 },
                    { name: 'Library Fee', amount: 2000, paidAmount: 2000 }
                ];
                // Ensure paidAmount matches transactions
                const txns = await FeeTransaction.find({ studentFee: rahulFee._id, status: 'success' });
                const paidTotal = txns.reduce((sum, t) => sum + (t.amount || 0), 0);
                rahulFee.paidAmount = paidTotal;
                rahulFee.status = paidTotal >= 53000 ? 'Paid' : (paidTotal > 0 ? 'Partially Paid' : 'Pending');
                await rahulFee.save();
            }
        }

        // Summary verify
        const sem1Structures = await FeeStructure.find(targetScope).sort({ name: 1 });
        console.log('Active Sem 1 Fee Structures:');
        console.table(sem1Structures.map(s => ({
            program: s.program,
            course: s.course,
            department: s.department,
            specialization: s.specialization,
            academicYear: s.academicYear,
            semester: s.semester,
            name: s.name,
            amount: s.amount,
            isActive: s.isActive
        })));
        const total = sem1Structures.reduce((sum, s) => sum + s.amount, 0);
        console.log(`Total Sem 1 Fees: ₹${total.toLocaleString('en-IN')}`);

        console.log('Fee structures migration and cleanup complete.');
    } catch (err) {
        console.error('Migration error:', err);
    } finally {
        await mongoose.disconnect();
    }
}

migrateAndCleanFeeStructures();
