const mongoose = require('mongoose');
const assert = require('assert');
require('dotenv').config();

const FeeStructure = require('../models/FeeStructure');
const StudentFee = require('../models/StudentFee');
const FeeTransaction = require('../models/FeeTransaction');
const User = require('../models/User');
const Program = require('../models/Program');
const Course = require('../models/Course');
const Department = require('../models/Department');
const Specialization = require('../models/Specialization');
const { executeTool } = require('../services/aiToolRegistry');
const { classifyIntent } = require('../services/aiGatewayService');
const { checkToolAuthorization } = require('../services/aiAuthCheck');

async function runTestSuite() {
    console.log('====================================================');
    console.log('UNIHUB FEE STRUCTURE MASTER MAPPING TEST SUITE');
    console.log('====================================================\n');

    await mongoose.connect(process.env.MONGO_URI);
    let passed = 0;
    let total = 0;

    const test = async (name, fn) => {
        total++;
        try {
            await fn();
            console.log(`✅ [PASS] ${name}`);
            passed++;
        } catch (err) {
            console.error(`❌ [FAIL] ${name}`);
            console.error(`   Error: ${err.message}\n`);
        }
    };

    // TEST 1: Academic Master Hierarchy Loaded
    await test('A. Academic Master Data Hierarchy contains valid Programs, Courses, Departments, Specializations', async () => {
        const [programs, courses, departments, specializations] = await Promise.all([
            Program.find({ isActive: true }),
            Course.find({ isActive: true }),
            Department.find({ isActive: true }),
            Specialization.find({ isActive: true })
        ]);
        assert(programs.length > 0, 'Programs should not be empty');
        assert(courses.length > 0, 'Courses should not be empty');
        assert(departments.length > 0, 'Departments should not be empty');
        assert(specializations.length > 0, 'Specializations should not be empty');
        assert(programs.some(p => p.name === 'UG'), 'UG program must exist');
        assert(courses.some(c => c.name === 'B.Tech'), 'B.Tech course must exist');
        assert(departments.some(d => d.name === 'Computer Science & Engineering'), 'CSE department must exist');
    });

    // TEST 2: Active CSE Core Semester 1 totals ₹53,000
    await test('I. Current CSE Core Semester 1 structure totals ₹53,000 with exactly 3 components', async () => {
        const sem1Fees = await FeeStructure.find({
            program: 'UG',
            course: 'B.Tech',
            department: 'Computer Science & Engineering',
            specialization: 'Core',
            academicYear: '2026-2027',
            semester: 1,
            isActive: true
        }).sort({ name: 1 });

        assert.strictEqual(sem1Fees.length, 3, 'Must have exactly 3 active fee components');
        const examFee = sem1Fees.find(s => s.name === 'Examination Fee');
        const tuitionFee = sem1Fees.find(s => s.name === 'Tuition Fee');
        const libraryFee = sem1Fees.find(s => s.name === 'Library Fee');

        assert(examFee && examFee.amount === 3000, 'Examination Fee must be ₹3,000');
        assert(tuitionFee && tuitionFee.amount === 48000, 'Tuition Fee must be ₹48,000');
        assert(libraryFee && libraryFee.amount === 2000, 'Library Fee must be ₹2,000');

        const totalSum = sem1Fees.reduce((sum, s) => sum + s.amount, 0);
        assert.strictEqual(totalSum, 53000, 'Total fees must be exactly ₹53,000');
    });

    // TEST 3: Duplicate Prevention on same academic scope
    await test('H. Duplicate prevention rejects identical academic scope + component name', async () => {
        let duplicateCaught = false;
        try {
            await FeeStructure.create({
                program: 'UG',
                course: 'B.Tech',
                department: 'Computer Science & Engineering',
                specialization: 'Core',
                academicYear: '2026-2027',
                semester: 1,
                name: 'Tuition Fee',
                amount: 48000
            });
        } catch (err) {
            duplicateCaught = true;
            assert(err.code === 11000 || err.message.includes('duplicate'), 'Expected duplicate key error');
        }
        assert(duplicateCaught, 'Duplicate active fee component must be rejected by database');
    });

    // TEST 4: Student Fee Matching using complete academic identity
    await test('J. Student receives the correct structure based on complete academic identity', async () => {
        const rahul = await User.findOne({ email: '20261050001@university.edu' });
        assert(rahul, 'Test student Rahul Nishad must exist');

        const rahulFee = await StudentFee.findOne({
            student: rahul._id,
            academicYear: '2026-2027',
            semester: 1
        });
        assert(rahulFee, 'Rahul fee account must exist');
        assert.strictEqual(rahulFee.program, 'UG');
        assert.strictEqual(rahulFee.course, 'B.Tech');
        assert.strictEqual(rahulFee.department, 'Computer Science & Engineering');
        assert.strictEqual(rahulFee.specialization, 'Core');
        assert.strictEqual(rahulFee.totalFees, 53000);
        assert.strictEqual(rahulFee.components.length, 3);
    });

    // TEST 5: Student Payment state & transactions preservation
    await test('K & L & M. Historical transactions intact, Paid in full state verified for Rahul', async () => {
        const rahul = await User.findOne({ email: '20261050001@university.edu' });
        const txns = await FeeTransaction.find({ student: rahul._id, status: 'success' });
        assert(txns.length > 0, 'Historical transaction records must be preserved');
        const txnTotal = txns.reduce((sum, t) => sum + t.amount, 0);
        assert.strictEqual(txnTotal, 53000, 'Transactions total must equal ₹53,000');

        const rahulFee = await StudentFee.findOne({ student: rahul._id, semester: 1 });
        const dueAmount = Math.max(0, rahulFee.totalFees - rahulFee.paidAmount);
        assert.strictEqual(dueAmount, 0, 'Rahul due amount must be ₹0 (Paid in Full)');
        assert.strictEqual(rahulFee.status, 'Paid');
    });

    // TEST 6: AI Tool Registry & Scoped Query
    await test('P1. AI Finance Assistant - Query fee structure for CSE Core Semester 1', async () => {
        const userContext = {
            userId: new mongoose.Types.ObjectId(),
            name: 'Test Finance Officer',
            role: 'staff',
            staffPosition: 'Finance Officer'
        };

        const auth = checkToolAuthorization('getFinanceFeeStructures', userContext);
        assert.strictEqual(auth.allowed, true, 'Finance Officer must be authorized for getFinanceFeeStructures');

        const result = await executeTool('getFinanceFeeStructures', {
            program: 'UG',
            course: 'B.Tech',
            department: 'Computer Science & Engineering',
            specialization: 'Core',
            semester: 1,
            academicYear: '2026-2027'
        }, userContext);

        assert(result.count === 3, 'Must return 3 active components');
        assert.strictEqual(result.totalFees, 53000, 'Total fees must be ₹53,000');
    });

    // TEST 7: AI Tool Registry - Prepare & Validate Master Data before Write
    await test('P2. AI Finance Assistant - Master Data Validation on Scoped Fee Write', async () => {
        const userContext = {
            userId: new mongoose.Types.ObjectId(),
            name: 'Test Finance Officer',
            role: 'staff',
            staffPosition: 'Finance Officer'
        };

        // Test with invalid program
        let invalidProgCaught = false;
        try {
            await executeTool('prepareFinanceFeeStructure', {
                program: 'NonExistentProgram',
                course: 'B.Tech',
                department: 'Computer Science & Engineering',
                specialization: 'Core',
                semester: 1,
                name: 'Test Fee',
                amount: 5000
            }, userContext);
        } catch (err) {
            invalidProgCaught = true;
            assert(err.message.includes('not registered in UniHub Academic Master Data'));
        }
        assert(invalidProgCaught, 'Invalid Program must be rejected by AI master data validation');

        // Test valid prepare with confirmation required
        const prep = await executeTool('prepareFinanceFeeStructure', {
            program: 'UG',
            course: 'B.Tech',
            department: 'Computer Science & Engineering',
            specialization: 'Core',
            semester: 1,
            academicYear: '2026-2027',
            name: 'Laboratory Fee',
            amount: 4000
        }, userContext);

        assert.strictEqual(prep.requiresConfirmation, true, 'Write operations must require confirmation');
        assert.strictEqual(prep.tool, 'executeFinanceFeeStructure');
        assert.strictEqual(prep.data.newTotalFee, 57000, 'Projected new total must be 53000 + 4000 = 57000');
    });

    // TEST 8: AI Intent Classification Routing
    await test('P3. AI Gateway Intent Classification for Fee Structure Queries and Creations', async () => {
        const userContext = {
            staffPosition: 'Finance Officer',
            role: 'staff'
        };

        const query1 = await classifyIntent('How much is the CSE Core semester 1 fee?', userContext);
        assert.strictEqual(query1.toolCandidate, 'getFinanceFeeStructures');

        const query2 = await classifyIntent('Show fee structures for B.Tech', userContext);
        assert.strictEqual(query2.toolCandidate, 'getFinanceFeeStructures');

        const create1 = await classifyIntent('Create an examination fee of 3000 for UG B.Tech CSE Core Semester 1', userContext);
        assert.strictEqual(create1.intent, 'action_request');
        assert.strictEqual(create1.toolCandidate, 'prepareFinanceFeeStructure');
        assert.strictEqual(create1.params.amount, 3000);
        assert.strictEqual(create1.params.program, 'UG');
        assert.strictEqual(create1.params.course, 'B.Tech');
    });

    console.log('\n====================================================');
    console.log(`TEST SUITE COMPLETE: ${passed}/${total} TESTS PASSED`);
    console.log('====================================================\n');

    await mongoose.disconnect();
    if (passed < total) process.exit(1);
}

runTestSuite().catch(err => {
    console.error('Test runner fatal error:', err);
    process.exit(1);
});
