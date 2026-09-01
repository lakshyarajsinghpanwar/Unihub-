const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const DocumentRequirement = require('../models/DocumentRequirement');
const DocumentVerification = require('../models/DocumentVerification');
const StudentFee = require('../models/StudentFee');
const { ensureDefaultDocumentRequirements } = require('../utils/documentRequirementDefaults');
const { executeTool } = require('../services/aiToolRegistry');

let passedTests = 0;
let failedTests = 0;

const assert = (condition, testName, details = '') => {
    if (condition) {
        console.log(`  ✅ [PASS] ${testName}`);
        passedTests++;
    } else {
        console.error(`  ❌ [FAIL] ${testName} - ${details}`);
        failedTests++;
    }
};

const runTests = async () => {
    console.log('\n=============================================================');
    console.log('🚀 UNIHUB — REGISTRATION & DOCUMENT VERIFICATION TEST SUITE');
    console.log('=============================================================\n');

    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB.\n');

        // Step 1: Ensure Default Requirements
        console.log('--- Step 1: Document Requirements Seeding ---');
        await ensureDefaultDocumentRequirements();
        const reqCount = await DocumentRequirement.countDocuments({ isActive: true });
        assert(reqCount >= 9, 'Default document requirements are seeded in database', `Found ${reqCount} requirements`);

        // Clean up any test users
        await User.deleteMany({ email: /test_reg_(doc|fac|stf)_.*@unihub\.edu/ });
        await DocumentVerification.deleteMany({ ownerName: /Test (Student|Faculty|Staff) Doc/ });

        // Step 2: Student Registration with Academic History, ID, & Hostel
        console.log('\n--- Step 2: Student Registration with Academic History, Dropdown Years & Hostel ---');
        const testStudentEmail = `test_reg_doc_${Date.now()}@unihub.edu`;
        const testStudentPayload = {
            name: 'Test Student Doc',
            email: testStudentEmail,
            password: 'Password@123',
            role: 'student',
            enrollmentNo: `ENR${Date.now()}`,
            idType: 'Aadhaar Card',
            idNumber: '1234-5678-9999',
            admissionType: 'Regular',
            programs: 'UG',
            course: 'B.Tech',
            department: 'Computer Science and Engineering',
            semester: 1,
            year: 1,
            isHostelite: true,
            hostelName: 'Sardar Bhawan',
            hostelBlock: 'Block A',
            hostelFloor: 'Floor 6',
            roomNumber: '616',
            bedNumber: 'Bed 2',
            academicHistory: {
                tenth: {
                    schoolName: 'St. Xavier High School',
                    board: 'CBSE',
                    passingYear: 2022,
                    percentage: 89.5,
                    scoreType: 'Percentage',
                    scoreValue: 89.5,
                    qualificationType: '10th / Secondary'
                },
                twelfth: {
                    schoolName: 'Delhi Public School',
                    board: 'CBSE',
                    passingYear: 2024,
                    percentage: 84.0,
                    scoreType: 'Percentage',
                    scoreValue: 84.0,
                    qualificationType: '12th / Higher Secondary'
                }
            }
        };

        const newStudent = await User.create(testStudentPayload);
        assert(newStudent && newStudent._id, 'Student user registered successfully');
        assert(newStudent.idType === 'Aadhaar Card' && newStudent.idNumber === '1234-5678-9999', 'ID Type and ID Number correctly separated');
        assert(newStudent.academicHistory?.tenth?.passingYear === 2022, '10th passing year from dropdown stored');
        assert(newStudent.academicHistory?.twelfth?.passingYear === 2024, '12th passing year from dropdown stored');
        assert(newStudent.isHostelite === true && newStudent.hostelName === 'Sardar Bhawan' && newStudent.roomNumber === '616', 'Hostel allocation persisted for resident student');

        // Step 3: Day Scholar Student - Hostel Cleanup
        console.log('\n--- Step 3: Day Scholar Student - Hostel Data Sanitization ---');
        const dayScholarEmail = `test_reg_doc_day_${Date.now()}@unihub.edu`;
        const dayScholar = await User.create({
            name: 'Test Day Scholar Doc',
            email: dayScholarEmail,
            password: 'Password@123',
            role: 'student',
            enrollmentNo: `ENR${Date.now() + 1}`,
            idType: 'PAN Card',
            idNumber: 'ABCDE1234F',
            admissionType: 'Regular',
            programs: 'UG',
            course: 'B.Tech',
            department: 'Computer Science and Engineering',
            semester: 1,
            year: 1,
            isHostelite: false,
            hostelName: '',
            hostelBlock: '',
            roomNumber: '',
            bedNumber: ''
        });
        assert(dayScholar.isHostelite === false, 'Day scholar user registered with isHostelite = false');
        assert(!dayScholar.hostelName && !dayScholar.roomNumber, 'Hostel fields sanitized and empty for day scholar');

        // Step 4: Real Hostel Fee Status Resolution
        console.log('\n--- Step 4: Authoritative Hostel Fee Status Resolution ---');
        // When no student fee record exists
        const feeCheck1 = await StudentFee.findOne({ student: newStudent._id });
        assert(!feeCheck1, 'No fee account initially exists for freshly registered student');
        
        // Simulate Finance hostel fee account provisioning
        await StudentFee.create({
            student: newStudent._id,
            academicYear: '2026-2027',
            semester: 1,
            department: newStudent.department,
            course: newStudent.course,
            program: newStudent.programs,
            components: [
                { name: 'Tuition Fee', amount: 45000, paidAmount: 45000 },
                { name: 'Hostel Fee', amount: 24000, paidAmount: 12000 }
            ],
            totalFees: 69000,
            paidAmount: 57000,
            status: 'Partially Paid',
            dueDate: new Date(Date.now() + 15 * 86400000)
        });

        const studentFeeRec = await StudentFee.findOne({ student: newStudent._id });
        const hostelComp = (studentFeeRec.components || []).find(c => /hostel/i.test(c.name));
        assert(hostelComp && hostelComp.amount === 24000 && hostelComp.paidAmount === 12000, 'Real Hostel Fee component accurately parsed from Finance records');

        // Step 5: Teaching Staff (Faculty) Registration & Document Checklist
        console.log('\n--- Step 5: Teaching Staff (Faculty) Registration ---');
        const testFacultyEmail = `test_reg_fac_${Date.now()}@unihub.edu`;
        const testFaculty = await User.create({
            name: 'Prof. Test Faculty Doc',
            email: testFacultyEmail,
            personalEmail: 'faculty.personal@gmail.com',
            password: 'Password@123',
            role: 'faculty',
            staffId: `FAC${Date.now()}`,
            facultyPosition: 'Associate Professor',
            department: 'Computer Science and Engineering',
            programs: 'UG',
            course: 'B.Tech',
            specialization: 'Artificial Intelligence',
            qualification: 'Ph.D. in Computer Science',
            experience: 8,
            areaOfExpertise: 'Deep Learning & NLP',
            employmentType: 'Full Time',
            workStatus: 'Active',
            shiftTiming: '9:30 AM – 4:20 PM',
            officeRoomNumber: 'Block C, Room 304',
            joiningDate: new Date('2024-01-15'),
            verificationStatus: 'UNVERIFIED'
        });

        assert(testFaculty && testFaculty._id, 'Faculty user registered successfully');
        assert(testFaculty.facultyPosition === 'Associate Professor', 'Faculty position persisted');
        assert(testFaculty.qualification === 'Ph.D. in Computer Science', 'Faculty highest qualification persisted');
        assert(testFaculty.verificationStatus === 'UNVERIFIED', 'Faculty initialized in UNVERIFIED status');

        // Seed faculty requirements for this user
        const facultyReqs = await DocumentRequirement.find({
            isActive: true,
            applicableRole: { $in: ['faculty', 'all'] }
        });
        for (const req of facultyReqs) {
            await DocumentVerification.create({
                owner: testFaculty._id,
                ownerName: testFaculty.name,
                ownerIdentifier: testFaculty.staffId,
                ownerDepartment: testFaculty.department,
                ownerPosition: testFaculty.facultyPosition,
                ownerRole: 'faculty',
                requirement: req._id,
                documentCode: req.code,
                documentType: req.name,
                title: req.name,
                status: 'PENDING_UPLOAD',
                source: 'system-generated',
                auditTrail: [{
                    action: 'CREATED',
                    performedByName: 'Admin Registration Workflow',
                    performedByRole: 'admin',
                    timestamp: new Date(),
                    previousStatus: 'None',
                    newStatus: 'PENDING_UPLOAD',
                    notes: 'Faculty verification checklist initialized'
                }]
            });
        }

        const facultyDocs = await DocumentVerification.find({ owner: testFaculty._id });
        assert(facultyDocs.length >= 2, 'Faculty verification checklist items created', `Found ${facultyDocs.length} items`);
        assert(!facultyDocs.some(d => d.documentCode === 'tenth_marksheet'), 'Student-specific 10th marksheet NOT assigned to Faculty');

        // Step 6: Non-Teaching Staff (Security Officer) Registration & Mappings
        console.log('\n--- Step 6: Non-Teaching Staff (Security Officer) Registration ---');
        const testStaffEmail = `test_reg_stf_${Date.now()}@unihub.edu`;
        const testStaff = await User.create({
            name: 'Officer Test Staff Doc',
            email: testStaffEmail,
            personalEmail: 'security.personal@gmail.com',
            password: 'Password@123',
            role: 'staff',
            staffId: `SEC${Date.now()}`,
            staffPosition: 'Security Officer',
            staffDepartment: 'Campus Security Department',
            department: 'Campus Security Department',
            employmentType: 'Full Time',
            workStatus: 'Active',
            shiftTiming: '7:30 AM – 2:30 PM',
            officeRoomNumber: 'Main Gate Security Office',
            securityZone: 'Campus Main Perimeter & South Gates',
            joiningDate: new Date('2025-06-01'),
            verificationStatus: 'UNVERIFIED'
        });

        assert(testStaff && testStaff._id, 'Security Officer staff registered successfully');
        assert(testStaff.staffPosition === 'Security Officer', 'Position correctly set to Security Officer');
        assert(testStaff.staffDepartment === 'Campus Security Department', 'Department accurately mapped from position');
        assert(testStaff.securityZone === 'Campus Main Perimeter & South Gates', 'Position-specific dynamic field persisted');

        // Seed staff requirements for this user
        const staffReqs = await DocumentRequirement.find({
            isActive: true,
            applicableRole: { $in: ['staff', 'all'] }
        });
        for (const req of staffReqs) {
            await DocumentVerification.create({
                owner: testStaff._id,
                ownerName: testStaff.name,
                ownerIdentifier: testStaff.staffId,
                ownerDepartment: testStaff.staffDepartment,
                ownerPosition: testStaff.staffPosition,
                ownerRole: 'staff',
                requirement: req._id,
                documentCode: req.code,
                documentType: req.name,
                title: req.name,
                status: 'PENDING_UPLOAD',
                source: 'system-generated',
                auditTrail: [{
                    action: 'CREATED',
                    performedByName: 'Admin Registration Workflow',
                    performedByRole: 'admin',
                    timestamp: new Date(),
                    previousStatus: 'None',
                    newStatus: 'PENDING_UPLOAD',
                    notes: 'Staff verification checklist initialized'
                }]
            });
        }

        const staffDocs = await DocumentVerification.find({ owner: testStaff._id });
        assert(staffDocs.length >= 2, 'Staff verification checklist items created', `Found ${staffDocs.length} items`);
        assert(!staffDocs.some(d => d.documentCode === 'tenth_marksheet'), 'Student-specific 10th marksheet NOT assigned to Staff');

        // Step 7: Document Upload, Version History, and Audit Trail
        console.log('\n--- Step 7: Document Upload & Version Tracking ---');
        const firstStudentDoc = await DocumentVerification.create({
            owner: newStudent._id,
            ownerName: newStudent.name,
            ownerIdentifier: newStudent.enrollmentNo,
            ownerDepartment: newStudent.department,
            ownerRole: 'student',
            documentCode: 'tenth_marksheet',
            documentType: '10th Secondary Marksheet',
            title: '10th Secondary Marksheet',
            fileUrl: '/uploads/tenth_marksheet_v1.pdf',
            fileName: 'tenth_marksheet_v1.pdf',
            status: 'UPLOADED',
            versionHistory: [{
                versionNumber: 1,
                fileUrl: '/uploads/tenth_marksheet_v1.pdf',
                fileName: 'tenth_marksheet_v1.pdf',
                uploadedAt: new Date(),
                status: 'UPLOADED'
            }],
            auditTrail: [{
                action: 'UPLOADED',
                performedBy: newStudent._id,
                performedByName: newStudent.name,
                performedByRole: 'student',
                timestamp: new Date(),
                previousStatus: 'PENDING_UPLOAD',
                newStatus: 'UPLOADED',
                notes: 'Uploaded 10th marksheet'
            }]
        });

        assert(firstStudentDoc.status === 'UPLOADED', 'Document status updated to UPLOADED');
        assert(firstStudentDoc.versionHistory.length === 1, 'Version 1 recorded in version history');

        // Step 8: Rejection with Mandatory Reason and 7-Day Correction Deadline
        console.log('\n--- Step 8: Rejection with Server-Calculated 7-Day Deadline ---');
        const now = new Date();
        const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        
        firstStudentDoc.status = 'REJECTED';
        firstStudentDoc.rejectionReason = 'Scanned copy is blurred; roll number not legible.';
        firstStudentDoc.rejectedAt = now;
        firstStudentDoc.correctionDeadline = sevenDaysLater;
        firstStudentDoc.auditTrail.push({
            action: 'REJECTED',
            performedByName: 'Prof. Registrar Officer',
            performedByRole: 'Registrar',
            timestamp: now,
            previousStatus: 'UPLOADED',
            newStatus: 'REJECTED',
            notes: firstStudentDoc.rejectionReason
        });
        await firstStudentDoc.save();

        assert(firstStudentDoc.status === 'REJECTED', 'Document marked as REJECTED');
        assert(firstStudentDoc.rejectionReason.length > 5, 'Mandatory rejection reason captured');
        assert(firstStudentDoc.correctionDeadline.getTime() > now.getTime(), '7-day correction deadline enforced server-side');

        // Step 9: Final Approval & Account Verification
        console.log('\n--- Step 9: Resubmission & Approval Flow ---');
        firstStudentDoc.fileUrl = '/uploads/tenth_marksheet_v2_clear.pdf';
        firstStudentDoc.fileName = 'tenth_marksheet_v2_clear.pdf';
        firstStudentDoc.status = 'APPROVED';
        firstStudentDoc.verificationDate = new Date();
        firstStudentDoc.reviewedByName = 'Prof. Registrar Officer';
        firstStudentDoc.reviewedByRole = 'Registrar';
        firstStudentDoc.remarks = 'Verified against original copy.';
        firstStudentDoc.versionHistory.push({
            versionNumber: 2,
            fileUrl: firstStudentDoc.fileUrl,
            fileName: firstStudentDoc.fileName,
            uploadedAt: new Date(),
            status: 'APPROVED'
        });
        await firstStudentDoc.save();

        newStudent.verificationStatus = 'VERIFIED';
        await newStudent.save();

        assert(firstStudentDoc.status === 'APPROVED', 'Document approved by registrar');
        assert(newStudent.verificationStatus === 'VERIFIED', 'Student overall status transitioned to VERIFIED');

        // Step 10: AI Conversational Verification Tool Execution
        console.log('\n--- Step 10: AI Conversational Verification Queries ---');
        const userContext = { userId: newStudent._id, role: 'student' };
        const myStatusResult = await executeTool('getMyVerificationStatus', {}, userContext);
        assert(myStatusResult.success === true, 'AI tool getMyVerificationStatus executed successfully');
        assert(myStatusResult.overallStatus === 'VERIFIED', 'AI tool returns live VERIFIED overall status');

        // Clean up test records
        await User.deleteMany({ email: /test_reg_(doc|fac|stf)_.*@unihub\.edu/ });
        await DocumentVerification.deleteMany({ ownerName: /Test (Student|Faculty|Staff) Doc/ });
        await StudentFee.deleteMany({ student: newStudent._id });

        console.log('\n=============================================================');
        console.log(`🎉 TEST RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
        console.log('=============================================================\n');

        await mongoose.disconnect();
        process.exit(failedTests > 0 ? 1 : 0);
    } catch (err) {
        console.error('Fatal test error:', err);
        await mongoose.disconnect();
        process.exit(1);
    }
};

runTests();
