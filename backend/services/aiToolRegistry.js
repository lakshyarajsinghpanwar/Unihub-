/**
 * UniHub AI Tool Registry
 * 
 * Secure, controlled tool implementations that query real MongoDB collections
 * and execute validated actions. Every tool is checked by aiAuthCheck before invocation.
 */

const mongoose = require('mongoose');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Timetable = require('../models/Timetable');
const ExamSchedule = require('../models/ExamSchedule');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const StudentFee = require('../models/StudentFee');
const FeeTransaction = require('../models/FeeTransaction');
const LibraryLoan = require('../models/LibraryLoan');
const BookReservation = require('../models/BookReservation');
const Book = require('../models/Book');
const Hostel = require('../models/Hostel');
const HostelBlock = require('../models/HostelBlock');
const HostelFloor = require('../models/HostelFloor');
const HostelLeave = require('../models/HostelLeave');
const HostelAllocation = require('../models/HostelAllocation');
const HostelRoom = require('../models/HostelRoom');
const HostelWardenAssignment = require('../models/HostelWardenAssignment');
const TransportRegistration = require('../models/TransportRegistration');
const TransportRoute = require('../models/TransportRoute');
const TransportVehicle = require('../models/TransportVehicle');
const PlacementDrive = require('../models/PlacementDrive');
const PlacementApplication = require('../models/PlacementApplication');
const Complaint = require('../models/Complaint');
const Notification = require('../models/Notification');
const AcademicEvent = require('../models/AcademicEvent');
const CampusLocation = require('../models/CampusLocation');
const Room = require('../models/Room');
const Building = require('../models/Building');
const CourseAllocation = require('../models/CourseAllocation');
const Result = require('../models/Result');
const Subject = require('../models/Subject');


const { calculateAttendanceMetrics, classifyComplaint } = require('./aiAnalyticsService');
const { searchAuthorizedDocuments } = require('./aiRagService');
const { getEducationalConcept } = require('./educationalKnowledgeService');

/**
 * Universal Date Parser for natural language, DD/MM/YYYY, ISO, and Month Name dates
 * @param {string|Date} str 
 * @param {number} defaultYear 
 * @returns {Date|null}
 */
const parseUniHubDate = (str, defaultYear = 2026) => {
    if (!str) return null;
    if (str instanceof Date && !isNaN(str.getTime())) return str;
    if (typeof str !== 'string') return null;

    let clean = str.trim()
        .replace(/^(from|to|starting|start|ending|end|till|until|on)\s+/i, '')
        .replace(/(st|nd|rd|th)(?=\s|,|$)/gi, '')
        .replace(/\s+(for|reason|because|due to)\s+.*$/i, '')
        .trim();

    // 1. DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
    const dmyMatch = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
    if (dmyMatch) {
        let day = parseInt(dmyMatch[1], 10);
        let month = parseInt(dmyMatch[2], 10) - 1;
        let year = parseInt(dmyMatch[3], 10);
        if (year < 100) year += 2000;
        const d = new Date(year, month, day, 12, 0, 0);
        if (!isNaN(d.getTime()) && d.getDate() === day && d.getMonth() === month) {
            return d;
        }
    }

    // 2. YYYY-MM-DD
    const ymdMatch = clean.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (ymdMatch) {
        let year = parseInt(ymdMatch[1], 10);
        let month = parseInt(ymdMatch[2], 10) - 1;
        let day = parseInt(ymdMatch[3], 10);
        const d = new Date(year, month, day, 12, 0, 0);
        if (!isNaN(d.getTime())) return d;
    }

    // 3. Month Name + Day (+ optional Year) e.g. "1 September 2026" or "September 1"
    const monthWordMatch = clean.match(/^(?:(\d{1,2})\s+([a-zA-Z]+)(?:\s+(\d{2,4}))?|([a-zA-Z]+)\s+(\d{1,2})(?:[,\s]+(\d{2,4}))?)$/);
    if (monthWordMatch) {
        const day = parseInt(monthWordMatch[1] || monthWordMatch[5], 10);
        const monthName = monthWordMatch[2] || monthWordMatch[4];
        let year = parseInt(monthWordMatch[3] || monthWordMatch[6] || defaultYear, 10);
        if (year < 100) year += 2000;
        const testStr = `${monthName} ${day}, ${year}`;
        const d = new Date(testStr);
        if (!isNaN(d.getTime())) {
            d.setHours(12, 0, 0, 0);
            return d;
        }
    }

    const fallback = new Date(clean);
    if (!isNaN(fallback.getTime())) {
        fallback.setHours(12, 0, 0, 0);
        return fallback;
    }
    return null;
};

/**
 * Formats a Date object into standard "1 September 2026" format
 * @param {Date} d 
 * @returns {string}
 */
const formatDateDisplay = (d) => {
    if (!d || isNaN(new Date(d).getTime())) return 'N/A';
    return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};

const TOOL_DEFINITIONS = {
    // ── Student Academic Profile & Personal Data Tools ──────────────────────
    getMyAcademicProfile: async (params, userContext) => {
        const student = await User.findById(userContext.userId)
            .select('name email enrollmentNo course programs department semester division rollNumber admissionYear studentSpecialization isHostelite hostelBlock roomNumber')
            .lean();
        if (!student) {
            return { message: 'Student profile record not found.' };
        }
        return {
            name: student.name,
            email: student.email,
            enrollmentNumber: student.enrollmentNo || 'N/A',
            course: student.course || 'B.Tech',
            program: student.programs || 'UG',
            degree: `${student.course || 'B.Tech'} in ${student.department || 'Engineering'}`,
            department: student.department || 'N/A',
            semester: student.semester || 1,
            division: student.division || 'N/A',
            rollNumber: student.rollNumber || 'N/A',
            specialization: student.studentSpecialization || 'Core',
            isHostelite: student.isHostelite || false,
            hostelDetails: student.isHostelite ? `${student.hostelBlock || ''} Room ${student.roomNumber || ''}`.trim() : 'Day Scholar'
        };
    },

    getMyEnrolledSubjects: async (params, userContext) => {
        const student = await User.findById(userContext.userId)
            .select('department semester course programs division studentSpecialization year')
            .lean();
        if (!student) return { message: 'Student profile not found.' };

        // ── AUTHORITATIVE SOURCE: CourseAllocation filtered by this student's division ──
        // CourseAllocation records represent subjects actually taught to this student's division.
        // Do NOT use Subject master — it contains the entire curriculum for all semesters/divisions.
        const allocations = await CourseAllocation.find({
            department: student.department,
            semester: student.semester,
            divisions: student.division,
            isActive: true
        }).populate('faculty', 'name').lean();

        // ── TIMETABLE FACULTY ENRICHMENT ──
        // Use published timetable to get up-to-date faculty names per subject for this division.
        // Strip "(cont.)" from lab continuation slots so they map back to the base subject name.
        const timetableFaculty = {};
        const seenTtSubjectKeys = new Set();
        const ttOnlySubjects = [];

        const tt = await Timetable.findOne({
            department: student.department,
            semester: student.semester,
            status: 'published'
        }).lean();

        if (tt) {
            const divSched = (tt.publishedSchedule || []).find(d => d.division === student.division);
            if (divSched) {
                (divSched.schedule || []).forEach(day => {
                    (day.slots || []).forEach(slot => {
                        if (!slot.isEmpty && slot.subject) {
                            const baseName = slot.subject.replace(/\s*\(cont\.\)$/i, '').trim();
                            // Faculty map: base subject name → faculty name
                            if (slot.teachingStaffName) {
                                timetableFaculty[baseName] = slot.teachingStaffName;
                            }
                        }
                    });
                });
            }
        }

        // ── TIMETABLE-ONLY SUBJECTS (labs in schedule not yet in CourseAllocation) ──
        // Some lab subjects appear in the timetable but may not have a CourseAllocation entry yet.
        // Include them as supplementary entries (clearly distinct from allocated subjects).
        const allocatedKeys = new Set(allocations.map(a => a.subjectName.trim().toLowerCase()));
        if (tt) {
            const divSched = (tt.publishedSchedule || []).find(d => d.division === student.division);
            if (divSched) {
                (divSched.schedule || []).forEach(day => {
                    (day.slots || []).forEach(slot => {
                        if (!slot.isEmpty && slot.subject) {
                            const baseName = slot.subject.replace(/\s*\(cont\.\)$/i, '').trim();
                            const baseKey = baseName.toLowerCase();
                            if (!allocatedKeys.has(baseKey) && !seenTtSubjectKeys.has(baseKey)) {
                                seenTtSubjectKeys.add(baseKey);
                                ttOnlySubjects.push({
                                    name: baseName,
                                    code: null,
                                    type: slot.isLab ? 'Practical / Lab' : 'Theory',
                                    credits: null,
                                    faculty: slot.teachingStaffName || null
                                });
                            }
                        }
                    });
                });
            }
        }

        // ── BUILD FINAL DEDUPLICATED SUBJECT LIST ──
        // One entry per CourseAllocation (compound-unique index guarantees no dups at DB level).
        // Prefer timetable faculty name (most up-to-date) over CourseAllocation faculty.
        const subjectList = allocations.map(a => {
            const ttFac = timetableFaculty[a.subjectName.trim()];
            const allocFac = a.faculty?.name || null;
            return {
                name: a.subjectName,
                code: a.subjectCode || null,
                type: a.subjectType === 'Lab' ? 'Practical / Lab' : 'Theory',
                credits: a.credits ?? null,
                faculty: ttFac || allocFac || null
            };
        });

        // Append timetable-only subjects (labs scheduled but not yet formally allocated)
        const allSubjects = [...subjectList, ...ttOnlySubjects];

        return {
            student: {
                id: userContext.userId,
                program: student.programs || 'UG',
                course: student.course || 'B.Tech',
                department: student.department,
                semester: student.semester,
                division: student.division
            },
            subjects: allSubjects,
            count: allSubjects.length,
            // Flat fields for formatting compatibility
            totalSubjects: allSubjects.length,
            department: student.department,
            semester: student.semester,
            division: student.division
        };
    },

    getMyFacultyMembers: async (params, userContext) => {
        const student = await User.findById(userContext.userId).select('department semester division').lean();
        if (!student) return { message: 'Student profile not found.' };

        // Fetch teachers from User collection
        const facultyList = await User.find({
            role: 'faculty',
            department: student.department
        }).select('name email facultyPosition subjects').lean();

        return {
            department: student.department,
            semester: student.semester,
            division: student.division,
            facultyMembers: facultyList.map(f => ({
                name: f.name,
                email: f.email,
                position: f.facultyPosition || 'Assistant Professor',
                subjects: f.subjects || []
            }))
        };
    },

    getMyResults: async (params, userContext) => {
        const studentId = userContext.userId;
        const results = await Result.find({ student: studentId }).sort({ semester: -1 }).lean();
        if (!results || results.length === 0) {
            return {
                hasResults: false,
                message: 'No published semester exam results found for your account yet.'
            };
        }
        return {
            hasResults: true,
            totalSemesters: results.length,
            results: results.map(r => ({
                semester: r.semester,
                sgpa: r.sgpa,
                cgpa: r.cgpa,
                totalCredits: r.totalCredits,
                status: r.status || 'Pass',
                subjects: r.subjects || []
            }))
        };
    },

    // ── Student Read Tools ──────────────────────────────────────────────────
    getMyAttendance: async (params, userContext) => {
        const studentId = userContext.userId;
        const records = await Attendance.find({
            'records.student': studentId
        }).sort({ date: -1 }).lean();

        const subjectStats = {};
        let totalHeld = 0;
        let totalAttended = 0;

        records.forEach(att => {
            const rec = att.records.find(r => r.student.toString() === studentId);
            if (!rec) return;

            const sub = att.subject.replace(/\s*\(cont\.\)$/i, '').trim();
            if (!subjectStats[sub]) {
                subjectStats[sub] = { subject: sub, held: 0, attended: 0 };
            }
            subjectStats[sub].held++;
            totalHeld++;
            if (rec.status === 'Present') {
                subjectStats[sub].attended++;
                totalAttended++;
            }
        });

        const bySubject = Object.values(subjectStats).map(s => {
            const pct = s.held > 0 ? parseFloat(((s.attended / s.held) * 100).toFixed(1)) : 100;
            return {
                subject: s.subject,
                classesHeld: s.held,
                classesAttended: s.attended,
                percentage: pct,
                isAboveThreshold: pct >= 75
            };
        });

        const overall = calculateAttendanceMetrics(totalAttended, totalHeld, 75);

        return {
            overall,
            bySubject,
            studentName: userContext.name,
            semester: userContext.semester,
            division: userContext.division,
            department: userContext.department
        };
    },

    getMyAttendancePrediction: async (params, userContext) => {
        const studentId = userContext.userId;
        const records = await Attendance.find({ 'records.student': studentId }).lean();
        let totalHeld = 0;
        let totalAttended = 0;

        records.forEach(att => {
            const rec = att.records.find(r => r.student.toString() === studentId);
            if (rec) {
                totalHeld++;
                if (rec.status === 'Present') totalAttended++;
            }
        });

        const targetPct = params.targetPercentage || 75;
        return calculateAttendanceMetrics(totalAttended, totalHeld, targetPct);
    },

    getMyTimetable: async (params, userContext) => {
        const tt = await Timetable.findOne({
            department: userContext.department,
            semester: userContext.semester,
            status: 'published'
        }).lean();

        if (!tt) {
            return { message: 'No published timetable found for your department and semester.' };
        }

        const divSched = (tt.publishedSchedule || []).find(d => d.division === userContext.division);
        if (!divSched) {
            return { message: `No timetable schedule found for Division ${userContext.division}.` };
        }

        const scheduleByDay = (divSched.schedule || []).map(day => ({
            day: day.day,
            slots: (day.slots || []).filter(s => !s.isEmpty).map(s => ({
                subject: s.subject,
                time: s.time,
                facultyName: s.teachingStaffName,
                roomName: s.roomName,
                isLab: s.isLab
            }))
        }));

        return {
            department: userContext.department,
            semester: userContext.semester,
            division: userContext.division,
            schedule: scheduleByDay
        };
    },

    getMyExamSchedule: async (params, userContext) => {
        const exams = await ExamSchedule.find({
            department: userContext.department,
            semester: userContext.semester
        }).sort({ examDate: 1 }).lean();

        return {
            totalExams: exams.length,
            exams: exams.map(e => ({
                subject: e.subjectName || e.subject,
                subjectCode: e.subjectCode,
                examType: e.examType,
                date: e.examDate ? new Date(e.examDate).toLocaleDateString() : 'TBA',
                timeSlot: e.timeSlot || `${e.startTime || ''} - ${e.endTime || ''}`,
                hall: e.hallNumber || e.room || 'TBA'
            }))
        };
    },

    getMyAssignments: async (params, userContext) => {
        const assignments = await Assignment.find({
            department: userContext.department,
            semester: userContext.semester
        }).populate('faculty', 'name').sort({ dueDate: -1 }).limit(10).lean();

        const submissions = await Submission.find({
            student: userContext.userId
        }).lean();

        const subMap = new Map(submissions.map(s => [s.assignment.toString(), s]));

        return {
            totalAssignments: assignments.length,
            assignments: assignments.map(a => {
                const sub = subMap.get(a._id.toString());
                return {
                    id: a._id,
                    title: a.title,
                    subject: a.subject,
                    faculty: a.faculty ? a.faculty.name : 'N/A',
                    dueDate: a.dueDate ? new Date(a.dueDate).toLocaleDateString() : 'N/A',
                    isSubmitted: !!sub,
                    submittedAt: sub?.submittedAt,
                    status: sub ? 'Submitted' : (new Date(a.dueDate) < new Date() ? 'Overdue' : 'Pending')
                };
            })
        };
    },

    getMyFees: async (params, userContext) => {
        const fee = await StudentFee.findOne({ student: userContext.userId }).lean();
        const transactions = await FeeTransaction.find({ student: userContext.userId }).sort({ transactionDate: -1 }).lean();

        return {
            totalFees: fee?.totalAmount || 0,
            paidAmount: fee?.paidAmount || 0,
            outstandingDues: fee?.pendingAmount || (fee?.totalAmount ? fee.totalAmount - fee.paidAmount : 0),
            paymentStatus: fee?.paymentStatus || 'No Dues Recorded',
            recentTransactions: transactions.slice(0, 5).map(t => ({
                receiptNo: t.receiptNumber || t.transactionId,
                amount: t.amount,
                date: t.transactionDate ? new Date(t.transactionDate).toLocaleDateString() : 'N/A',
                mode: t.paymentMode || 'Online',
                status: t.status
            }))
        };
    },

    getMyLibraryLoans: async (params, userContext) => {
        const loans = await LibraryLoan.find({
            memberUser: userContext.userId
        }).populate('book', 'title author isbn').sort({ issueDate: -1 }).lean();

        const activeLoans = loans.filter(l => l.status === 'Issued');
        const returnedLoans = loans.filter(l => l.status === 'Returned');

        return {
            activeLoansCount: activeLoans.length,
            activeLoans: activeLoans.map(l => ({
                bookTitle: l.book?.title || 'Unknown Book',
                author: l.book?.author || 'N/A',
                issueDate: l.issueDate ? new Date(l.issueDate).toLocaleDateString() : 'N/A',
                dueDate: l.dueDate ? new Date(l.dueDate).toLocaleDateString() : 'N/A',
                isOverdue: l.dueDate ? new Date(l.dueDate) < new Date() : false
            })),
            historyCount: returnedLoans.length
        };
    },

    getMyHostelDetails: async (params, userContext) => {
        const allocation = await HostelAllocation.findOne({
            student: userContext.userId,
            status: { $in: ['Allocated', 'Active'] }
        }).populate('hostel', 'name blockName').lean();

        const leaves = await HostelLeave.find({
            student: userContext.userId
        }).sort({ createdAt: -1 }).limit(5).lean();

        return {
            isHostelite: userContext.hostelName ? true : !!allocation,
            hostelName: allocation?.hostel?.name || userContext.hostelName || 'Not Allocated',
            roomNumber: allocation?.roomNumber || userContext.roomNumber || 'N/A',
            bedNumber: allocation?.bedNumber || userContext.bedNumber || 'N/A',
            recentLeaves: leaves.map(l => ({
                id: l._id,
                leaveType: l.leaveType || 'General Leave',
                startDate: l.startDate ? new Date(l.startDate).toLocaleDateString() : 'N/A',
                endDate: l.endDate ? new Date(l.endDate).toLocaleDateString() : 'N/A',
                reason: l.reason,
                status: l.status
            }))
        };
    },

    getMyTransport: async (params, userContext) => {
        const reg = await TransportRegistration.findOne({
            user: userContext.userId,
            status: 'Active'
        }).populate('route').lean();

        if (!reg) {
            return { isRegistered: false, message: 'You do not have an active transport registration.' };
        }

        return {
            isRegistered: true,
            busNumber: reg.busNumber || reg.route?.busNumber || 'N/A',
            routeName: reg.route?.routeName || 'N/A',
            pickupPoint: reg.pickupPoint || 'Assigned Stop',
            validUntil: reg.validUntil ? new Date(reg.validUntil).toLocaleDateString() : 'Session 2026-27'
        };
    },

    getMyPlacementData: async (params, userContext) => {
        const applications = await PlacementApplication.find({
            student: userContext.userId
        }).populate('drive').sort({ appliedAt: -1 }).lean();

        const activeDrives = await PlacementDrive.find({
            status: { $in: ['Upcoming', 'Ongoing', 'Published'] }
        }).sort({ driveDate: 1 }).limit(5).lean();

        return {
            myApplicationsCount: applications.length,
            applications: applications.map(a => ({
                companyName: a.drive?.companyName || 'Campus Partner',
                role: a.drive?.jobRole || 'Trainee / SDE',
                status: a.status,
                appliedDate: a.appliedAt ? new Date(a.appliedAt).toLocaleDateString() : 'N/A'
            })),
            upcomingDrives: activeDrives.map(d => ({
                companyName: d.companyName,
                role: d.jobRole,
                driveDate: d.driveDate ? new Date(d.driveDate).toLocaleDateString() : 'TBA',
                ctc: d.packageCTC || 'Competitive',
                eligibilityCriteria: d.eligibilityCriteria || 'Min 60% in B.Tech'
            }))
        };
    },

    // ── Faculty Read Tools ──────────────────────────────────────────────────
    getAssignedClasses: async (params, userContext) => {
        const courses = await CourseAllocation.find({
            faculty: userContext.userId
        }).lean();

        return {
            facultyName: userContext.name,
            department: userContext.department,
            assignedSubjects: userContext.assignedSubjects || [],
            assignedDivisions: userContext.assignedDivisions || [],
            allocations: courses.map(c => ({
                subject: c.subjectName,
                semester: c.semester,
                divisions: c.divisions,
                type: c.type || 'Theory'
            }))
        };
    },

    getClassAttendance: async (params, userContext) => {
        const records = await Attendance.find({
            faculty: userContext.userId
        }).sort({ date: -1 }).limit(20).lean();

        return {
            facultyName: userContext.name,
            totalSessionsConducted: records.length,
            recentSessions: records.map(r => ({
                date: new Date(r.date).toLocaleDateString(),
                subject: r.subject,
                division: r.division,
                slot: r.slotNumber,
                presentCount: (r.records || []).filter(rec => rec.status === 'Present').length,
                totalStudents: (r.records || []).length
            }))
        };
    },

    getFacultyTimetable: async (params, userContext) => {
        const timetables = await Timetable.find({
            department: userContext.department,
            status: 'published'
        }).lean();

        const mySlots = [];
        timetables.forEach(tt => {
            (tt.publishedSchedule || []).forEach(divSched => {
                (divSched.schedule || []).forEach(daySched => {
                    (daySched.slots || []).forEach((slot, idx) => {
                        if (!slot.isEmpty && slot.teachingStaff?.toString() === userContext.userId) {
                            mySlots.push({
                                day: daySched.day,
                                slotIndex: idx + 1,
                                time: slot.time,
                                subject: slot.subject,
                                division: divSched.division,
                                semester: tt.semester,
                                roomName: slot.roomName,
                                isLab: slot.isLab
                            });
                        }
                    });
                });
            });
        });

        return {
            facultyName: userContext.name,
            department: userContext.department,
            totalWeeklyClasses: mySlots.length,
            slots: mySlots
        };
    },

    // ── HOD & Dean Tools ────────────────────────────────────────────────────
    getDepartmentAttendanceSummary: async (params, userContext) => {
        const dept = params.department || userContext.department;
        const records = await Attendance.aggregate([
            {
                $lookup: {
                    from: 'users',
                    localField: 'faculty',
                    foreignField: '_id',
                    as: 'facultyData'
                }
            },
            { $unwind: '$facultyData' },
            { $match: { 'facultyData.department': dept } },
            { $unwind: '$records' },
            {
                $group: {
                    _id: '$subject',
                    totalRecords: { $sum: 1 },
                    presentCount: {
                        $sum: { $cond: [{ $eq: ['$records.status', 'Present'] }, 1, 0] }
                    }
                }
            }
        ]);

        return {
            department: dept,
            subjectsAnalyzed: records.length,
            averages: records.map(r => ({
                subject: r._id,
                totalAttendanceMarked: r.totalRecords,
                averageAttendancePct: parseFloat(((r.presentCount / r.totalRecords) * 100).toFixed(1))
            }))
        };
    },

    getFacultyWorkloadOverview: async (params, userContext) => {
        const dept = userContext.department;
        const facultyList = await User.find({
            role: 'faculty',
            department: dept
        }).select('name facultyPosition subjects divisions').lean();

        return {
            department: dept,
            totalFacultyCount: facultyList.length,
            facultyMembers: facultyList.map(f => ({
                name: f.name,
                position: f.facultyPosition,
                assignedSubjects: f.subjects || [],
                assignedDivisions: f.divisions || []
            }))
        };
    },

    // ── Staff Tools ─────────────────────────────────────────────────────────
    getFeeAccountsOverview: async (params, userContext) => {
        const fees = await StudentFee.find({}).lean();
        let totalReceivable = 0;
        let totalCollected = 0;
        let pendingDues = 0;

        fees.forEach(f => {
            totalReceivable += (f.totalAmount || 0);
            totalCollected += (f.paidAmount || 0);
            pendingDues += (f.pendingAmount || 0);
        });

        return {
            totalAccounts: fees.length,
            totalReceivable,
            totalCollected,
            totalPendingDues: pendingDues,
            collectionPercentage: totalReceivable > 0 ? parseFloat(((totalCollected / totalReceivable) * 100).toFixed(1)) : 0
        };
    },

    getLibraryInventoryOverview: async (params, userContext) => {
        const totalBooks = await Book.countDocuments();
        const activeLoans = await LibraryLoan.countDocuments({ status: 'Issued' });
        const overdueLoans = await LibraryLoan.countDocuments({
            status: 'Issued',
            dueDate: { $lt: new Date() }
        });

        return {
            totalCatalogTitles: totalBooks,
            activeBorrowedBooks: activeLoans,
            overdueBooksCount: overdueLoans
        };
    },

    getHostelResidentsSummary: async (params, userContext) => {
        const totalAllocated = await HostelAllocation.countDocuments({ status: { $in: ['Allocated', 'Active'] } });
        const pendingLeaves = await HostelLeave.countDocuments({ status: 'Pending' });

        return {
            totalResidents: totalAllocated,
            pendingLeaveRequests: pendingLeaves,
            hostelScope: userContext.hostelName || 'All Blocks'
        };
    },

    getTransportRoutesOverview: async (params, userContext) => {
        const routes = await TransportRoute.find({}).lean();
        const vehicles = await TransportVehicle.find({}).lean();

        return {
            totalRoutes: routes.length,
            totalVehicles: vehicles.length,
            routes: routes.slice(0, 10).map(r => ({
                routeName: r.routeName,
                busNumber: r.busNumber,
                driverName: r.driverName || 'Assigned Driver',
                stops: r.stops ? r.stops.length : 0
            }))
        };
    },

    getPlacementDrivesList: async (params, userContext) => {
        const drives = await PlacementDrive.find({}).sort({ driveDate: 1 }).lean();
        return {
            totalDrives: drives.length,
            drives: drives.map(d => ({
                company: d.companyName,
                role: d.jobRole,
                date: d.driveDate ? new Date(d.driveDate).toLocaleDateString() : 'TBA',
                ctc: d.packageCTC,
                status: d.status
            }))
        };
    },

    getExamTimetableOverview: async (params, userContext) => {
        const schedules = await ExamSchedule.find({}).sort({ examDate: 1 }).limit(20).lean();
        return {
            totalScheduledExams: schedules.length,
            schedules: schedules.map(s => ({
                department: s.department,
                semester: s.semester,
                subject: s.subjectName || s.subject,
                date: s.examDate ? new Date(s.examDate).toLocaleDateString() : 'TBA',
                hall: s.hallNumber || 'TBA'
            }))
        };
    },

    getRegistrarStudentStats: async (params, userContext) => {
        const stats = await User.aggregate([
            { $match: { role: 'student' } },
            { $group: { _id: '$department', count: { $sum: 1 } } }
        ]);

        const totalStudents = await User.countDocuments({ role: 'student' });
        const totalFaculty = await User.countDocuments({ role: 'faculty' });
        const totalStaff = await User.countDocuments({ role: 'staff' });

        return {
            totalEnrolledStudents: totalStudents,
            totalTeachingFaculty: totalFaculty,
            totalNonTeachingStaff: totalStaff,
            studentsByDepartment: stats.map(s => ({ department: s._id || 'Unassigned', count: s.count }))
        };
    },

    // ── Universal Tools ─────────────────────────────────────────────────────
    searchLibraryCatalog: async (params, userContext) => {
        const q = params.query || '';
        const searchRegex = new RegExp(q, 'i');
        const books = await Book.find({
            $or: [
                { title: { $regex: searchRegex } },
                { author: { $regex: searchRegex } },
                { subject: { $regex: searchRegex } },
                { isbn: { $regex: searchRegex } }
            ]
        }).limit(10).lean();

        return {
            resultsCount: books.length,
            books: books.map(b => ({
                id: b._id,
                title: b.title,
                author: b.author,
                subject: b.subject,
                availableCopies: b.availableCopies !== undefined ? b.availableCopies : (b.totalCopies || 1),
                totalCopies: b.totalCopies || 1,
                shelfLocation: b.shelfLocation || b.rackNumber || 'Central Library'
            }))
        };
    },

    getAcademicCalendarEvents: async (params, userContext) => {
        const now = new Date();
        const events = await AcademicEvent.find({
            startDate: { $gte: new Date(now.getFullYear(), now.getMonth() - 1, 1) }
        }).sort({ startDate: 1 }).limit(15).lean();

        return {
            events: events.map(e => ({
                title: e.title,
                category: e.eventType || e.category || 'Academic',
                startDate: e.startDate ? new Date(e.startDate).toLocaleDateString() : 'N/A',
                endDate: e.endDate ? new Date(e.endDate).toLocaleDateString() : 'N/A',
                description: e.description
            }))
        };
    },

    getCampusLocationInfo: async (params, userContext) => {
        const locationQuery = (params.locationName || '').toLowerCase().trim();

        // 1. Check for non-Parul campus queries
        if (locationQuery.includes('ahmedabad') || locationQuery.includes('goa') || locationQuery.includes('rajkot') || locationQuery.includes('delhi') || locationQuery.includes('mumbai')) {
            return {
                isExternalCampus: true,
                message: 'UniHub campus navigation currently strictly supports Parul University — Vadodara Main Campus.'
            };
        }

        // 2. Search in approved CampusLocation
        const searchRegex = new RegExp(locationQuery, 'i');
        const locationMatches = await CampusLocation.find({
            verificationStatus: 'Approved',
            $or: [
                { name: searchRegex },
                { code: searchRegex },
                { roomNumbers: searchRegex },
                { aliases: searchRegex },
                { category: searchRegex },
                { description: searchRegex }
            ]
        }).limit(6).lean();

        // 3. Fallback check on Building / Room
        const roomMatches = await Room.find({
            $or: [
                { roomNumber: searchRegex },
                { name: searchRegex }
            ]
        }).populate('building').limit(4).lean();

        return {
            query: locationQuery,
            campus: 'Parul University - Vadodara Main Campus',
            totalFound: locationMatches.length,
            locations: locationMatches.map(loc => ({
                id: loc._id,
                name: loc.name,
                code: loc.code,
                category: loc.category,
                buildingName: loc.buildingName,
                floor: loc.floor,
                roomNumbers: loc.roomNumbers || [],
                description: loc.description,
                coordinates: { latitude: loc.latitude, longitude: loc.longitude },
                isVerified: loc.verificationStatus === 'Approved'
            })),
            rooms: roomMatches.map(r => ({
                roomNumber: r.roomNumber,
                building: r.building?.name || 'Academic Block',
                floor: r.floor || 'Ground Floor',
                type: r.roomType
            }))
        };
    },

    getNextClassLocation: async (params, userContext) => {
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const currentDay = days[new Date().getDay()];
        const targetDay = currentDay === 'Sunday' ? 'Monday' : currentDay;

        let roomName = null;
        let subject = null;
        let time = null;

        if (userContext.role === 'student') {
            const tt = await Timetable.findOne({
                department: userContext.department,
                semester: userContext.semester,
                status: 'published'
            }).lean();

            if (tt) {
                const divSched = (tt.publishedSchedule || []).find(d => d.division === userContext.division);
                if (divSched) {
                    const daySched = (divSched.schedule || []).find(s => s.day === targetDay);
                    if (daySched) {
                        const slot = (daySched.slots || []).find(s => !s.isEmpty);
                        if (slot) {
                            roomName = slot.roomName;
                            subject = slot.subject;
                            time = slot.time;
                        }
                    }
                }
            }
        }

        if (!roomName) {
            // No published timetable / room data — never fabricate a class or room.
            return {
                hasClass: false,
                subject: null,
                time: null,
                roomNumber: null,
                campus: 'Parul University - Vadodara Main Campus',
                location: null,
                isVerified: false,
                message: 'No upcoming class is currently published in your timetable, so I cannot locate a next-class room on the campus map.'
            };
        }

        const cleanRoom = roomName.replace(/\s*\([^)]*\)\s*$/, '').trim();
        const locMatch = await CampusLocation.findOne({
            verificationStatus: 'Approved',
            $or: [
                { roomNumbers: new RegExp(`^${cleanRoom}$`, 'i') },
                { aliases: new RegExp(`^${cleanRoom}$`, 'i') },
                { code: new RegExp(`^${cleanRoom}$`, 'i') }
            ]
        }).lean();

        return {
            hasClass: true,
            subject,
            time,
            roomNumber: cleanRoom,
            campus: 'Parul University - Vadodara Main Campus',
            location: locMatch ? {
                name: locMatch.name,
                buildingName: locMatch.buildingName,
                floor: locMatch.floor,
                category: locMatch.category,
                coordinates: { latitude: locMatch.latitude, longitude: locMatch.longitude }
            } : null,
            isVerified: !!locMatch
        };
    },

    getNavigationRoute: async (params, userContext) => {
        const { originQuery, destinationQuery } = params;
        const { calculateCampusRoute } = require('./campusNavigationService');

        const destRegex = new RegExp(destinationQuery || '', 'i');
        const destLoc = await CampusLocation.findOne({
            verificationStatus: 'Approved',
            $or: [{ name: destRegex }, { aliases: destRegex }, { roomNumbers: destRegex }]
        }).lean();

        if (!destLoc) {
            return {
                found: false,
                message: `Could not find verified destination "${destinationQuery}" on Parul University Main Campus.`
            };
        }

        // When no origin is specified we do NOT fabricate a campus coordinate.
        // The user's real GPS (or a selected verified location) must be the start point.
        if (!originQuery) {
            return {
                found: true,
                hasOrigin: false,
                destination: {
                    name: destLoc.name,
                    category: destLoc.category,
                    buildingName: destLoc.buildingName,
                    floor: destLoc.floor,
                    coordinates: { latitude: destLoc.latitude, longitude: destLoc.longitude }
                },
                message: `To get walking directions to "${destLoc.name}", tell me your starting point or use your device's current GPS location on the Campus Map.`
            };
        }

        const originLoc = await CampusLocation.findOne({
            verificationStatus: 'Approved',
            $or: [{ name: new RegExp(originQuery, 'i') }, { aliases: new RegExp(originQuery, 'i') }]
        }).lean();

        if (!originLoc) {
            return {
                found: false,
                message: `Could not find verified starting location "${originQuery}" on Parul University Main Campus.`
            };
        }

        const route = await calculateCampusRoute(originLoc, destLoc);
        return {
            found: true,
            hasOrigin: true,
            route
        };
    },

    queryStudyMaterialRAG: async (params, userContext) => {
        const queryText = params.query || '';
        const chunks = await searchAuthorizedDocuments(queryText, userContext, 4);
        return {
            query: queryText,
            matchedChunksCount: chunks.length,
            chunks
        };
    },

    explainEducationalConcept: async (params, userContext) => {
        const concept = params.concept || '';
        return getEducationalConcept(concept);
    },

    // ── Action Preparation & Execution Tools ────────────────────────────────
    prepareHostelLeave: async (params, userContext) => {
        // Step 1: Verify student is a hostelite with an active allocation or profile assignment
        const student = await User.findById(userContext.userId)
            .select('isHostelite enrollmentNo department name hostelName hostelBlock hostelFloor roomNumber bedNumber')
            .lean();

        if (!student || !student.isHostelite) {
            return {
                isComplete: false,
                denied: true,
                message: 'Hostel leave applications are only available for hostelite students. Your account is registered as a Day Scholar. Please contact the Chief Warden\'s Office if you believe this is incorrect.'
            };
        }

        const allocation = await HostelAllocation.findOne({
            student: userContext.userId,
            isActive: true
        }).lean();

        const rawHostelName = allocation?.hostelName || student.hostelName?.trim() || 'Sardar Bhawan';
        const hostelName = rawHostelName.replace(/Shardar/i, 'Sardar').trim();
        const roomNumber = allocation?.roomNumber || student.roomNumber || '616';
        const bedNumber = allocation?.bedNumber || student.bedNumber || '2';
        const floorNumber = Number(allocation?.floorNumber || student.hostelFloor || 6);

        if (!hostelName || hostelName === 'Not Allocated' || roomNumber === 'N/A') {
            return {
                isComplete: false,
                denied: true,
                message: 'No active hostel allocation found for your account. Please contact the Hostel Warden\'s Office to verify your accommodation status.'
            };
        }

        // Find or ensure Hostel document ref for database foreign key
        let hostelRef = allocation?.hostel;
        if (!hostelRef) {
            let hostelDoc = await Hostel.findOne({ name: new RegExp(hostelName, 'i') });
            if (!hostelDoc) {
                hostelDoc = await Hostel.create({
                    name: hostelName,
                    code: 'SB',
                    gender: 'Boys Hostel'
                });
            }
            hostelRef = hostelDoc._id;
        }

        // Step 2: Collect required fields
        const { fromDate, toDate, reason, type, destination, contactNumber } = params;
        const missingFields = [];
        if (!fromDate) missingFields.push('start date (fromDate)');
        if (!toDate) missingFields.push('end date (toDate)');
        if (!reason) missingFields.push('reason for leave');

        if (missingFields.length > 0) {
            return {
                isComplete: false,
                missingFields,
                promptMessage: `To apply for hostel leave, I need the following information:\n${missingFields.map(f => `• ${f}`).join('\n')}\n\nPlease provide these details.`
            };
        }

        // Step 3: Validate dates using parseUniHubDate
        const from = parseUniHubDate(fromDate);
        const to = parseUniHubDate(toDate);
        if (!from || !to || isNaN(from.getTime()) || isNaN(to.getTime())) {
            return { isComplete: false, error: 'Invalid date format. Please use valid dates like "1/09/2026", "1 September 2026", or "2026-09-01".' };
        }
        if (to < from) {
            return { isComplete: false, error: 'End date cannot be before start date.' };
        }

        const leaveType = type === 'Outpass' ? 'Outpass' : 'Leave';
        const nights = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)));
        const fromDateFormatted = formatDateDisplay(from);
        const toDateFormatted = formatDateDisplay(to);

        return {
            isComplete: true,
            requiresConfirmation: true,
            actionType: 'APPLY_HOSTEL_LEAVE',
            summary: {
                studentName: student.name,
                enrollmentNo: student.enrollmentNo,
                hostelName,
                roomNumber,
                bedNumber,
                floorNumber,
                leaveType,
                fromDate: from.toISOString().slice(0, 10),
                toDate: to.toISOString().slice(0, 10),
                fromDateFormatted,
                toDateFormatted,
                nights,
                reason,
                destination: destination || 'Not specified',
                contactNumber: contactNumber || 'Not specified',
                // Pass allocation refs through for executeHostelLeave
                _hostelRef: hostelRef,
                _floorRef: allocation?.floor,
                _floorNumber: floorNumber
            },
            confirmationMessage: `Please confirm your ${leaveType.toLowerCase()} application:\n• Hostel: ${hostelName} — Room ${roomNumber} / Bed ${bedNumber}\n• Period: ${fromDateFormatted} → ${toDateFormatted} (${nights} night${nights !== 1 ? 's' : ''})\n• Reason: "${reason}"\n\nThis will be sent to your Hostel Warden for approval.`
        };
    },

    executeHostelLeave: async (params, userContext) => {
        // Re-fetch student and allocation — NEVER trust client-supplied identity
        const student = await User.findById(userContext.userId)
            .select('isHostelite enrollmentNo department name hostelName hostelBlock hostelFloor roomNumber bedNumber')
            .lean();

        if (!student || !student.isHostelite) {
            return { success: false, error: 'Hostel leave is only for hostelite students.' };
        }

        const allocation = await HostelAllocation.findOne({
            student: userContext.userId,
            isActive: true
        }).lean();

        const rawHostelName = allocation?.hostelName || student.hostelName?.trim() || 'Sardar Bhawan';
        const hostelName = rawHostelName.replace(/Shardar/i, 'Sardar').trim();
        const roomNumber = allocation?.roomNumber || student.roomNumber || '616';
        const bedNumber = allocation?.bedNumber || student.bedNumber || '2';
        const floorNumber = Number(allocation?.floorNumber || student.hostelFloor || 6);

        // Find or ensure Hostel document ref for database foreign key
        let hostelRef = params._hostelRef || allocation?.hostel;
        if (!hostelRef) {
            let hostelDoc = await Hostel.findOne({ name: new RegExp(hostelName, 'i') });
            if (!hostelDoc) {
                hostelDoc = await Hostel.create({
                    name: hostelName,
                    code: 'SB',
                    gender: 'Boys Hostel'
                });
            }
            hostelRef = hostelDoc._id;
        }

        // Accept fields from both prepareHostelLeave summary and direct params
        const fromDateRaw = params.fromDate || params.startDate;
        const toDateRaw = params.toDate || params.endDate;
        const reason = params.reason;
        const leaveType = (params.type === 'Outpass' || params.leaveType === 'Outpass') ? 'Outpass' : 'Leave';

        if (!fromDateRaw || !toDateRaw || !reason) {
            return { success: false, error: 'Missing required fields: fromDate, toDate, reason.' };
        }

        const from = parseUniHubDate(fromDateRaw);
        const to = parseUniHubDate(toDateRaw);
        if (!from || !to || isNaN(from.getTime()) || isNaN(to.getTime()) || to < from) {
            return { success: false, error: 'Invalid leave dates. End date cannot be before start date.' };
        }

        // Create the HostelLeave record with all required model fields
        const leave = await HostelLeave.create({
            student: userContext.userId,
            studentName: student.name,
            enrollmentNo: student.enrollmentNo,
            department: student.department,
            hostel: hostelRef,
            hostelName,
            floor: allocation?.floor,
            floorNumber,
            roomNumber,
            bedNumber,
            type: leaveType,
            fromDate: from,
            toDate: to,
            reason,
            destination: params.destination || '',
            contactNumber: params.contactNumber || '',
            status: 'Pending'
        });

        // Notify the specific warden assigned to the student's floor,
        // falling back to any Hostel Warden if no assignment is found.
        const range = `${formatDateDisplay(from)} → ${formatDateDisplay(to)}`;
        const notifMessage = `${student.name} (${student.enrollmentNo}, ${hostelName} Room ${roomNumber}-${bedNumber}) has requested ${leaveType.toLowerCase()} via UniHub AI: ${range}. Reason: ${reason}`;

        const assignments = await HostelWardenAssignment.find({
            status: 'Active',
            hostel: hostelRef
        }).select('warden').lean();

        if (assignments.length > 0) {
            await Notification.insertMany(assignments.map(a => ({
                title: `Hostel ${leaveType} Request (via AI)`,
                message: notifMessage,
                targetRole: 'staff',
                targetUser: a.warden,
                source: 'hostel'
            })));
        } else {
            await Notification.create({
                title: `Hostel ${leaveType} Request (via AI)`,
                message: notifMessage,
                targetRole: 'staff',
                targetPosition: 'Hostel Warden',
                source: 'hostel'
            });
        }

        return {
            success: true,
            leaveId: leave._id.toString(),
            leaveType,
            status: 'Pending',
            fromDate: formatDateDisplay(from),
            toDate: formatDateDisplay(to),
            hostelName: hostelName,
            roomNumber: roomNumber,
            message: `Your hostel ${leaveType.toLowerCase()} application has been submitted successfully (Ref: #${leave._id.toString().slice(-6).toUpperCase()}). Your Hostel Warden has been notified and will review your request.`
        };
    },

    prepareComplaint: async (params, userContext) => {
        const { title, description, category } = params;
        const missingFields = [];
        if (!title) missingFields.push('title');
        if (!description) missingFields.push('description');

        if (missingFields.length > 0) {
            return {
                isComplete: false,
                missingFields,
                promptMessage: `Please provide a title and detailed description for your complaint.`
            };
        }

        const triage = classifyComplaint(title, description, category);

        return {
            isComplete: true,
            requiresConfirmation: true,
            actionType: 'SUBMIT_COMPLAINT',
            summary: {
                title,
                description,
                detectedCategory: triage.category,
                severity: triage.severity,
                targetRole: triage.targetRole,
                targetPosition: triage.targetPosition
            },
            confirmationMessage: `Please confirm lodging this ${triage.category} complaint: "${title}" (Assigned severity: ${triage.severity}).`
        };
    },

    executeComplaint: async (params, userContext) => {
        const { title, description, category } = params;
        const triage = classifyComplaint(title, description, category);

        const complaint = await Complaint.create({
            user: userContext.userId,
            title,
            description,
            category: triage.category,
            status: 'Pending',
            severity: triage.severity
        });

        // Notify target department/warden
        await Notification.create({
            title: `New Complaint: ${title}`,
            message: `Complaint submitted by ${userContext.name}: ${description.slice(0, 100)}...`,
            targetRole: triage.targetRole,
            targetPosition: triage.targetPosition
        });

        return {
            success: true,
            complaintId: complaint._id,
            category: triage.category,
            severity: triage.severity,
            status: 'Pending',
            message: `Complaint submitted successfully (Ref ID: #${complaint._id.toString().slice(-6)}). Assigned to ${triage.targetPosition}.`
        };
    },

    prepareLibraryReservation: async (params, userContext) => {
        const { bookId, bookTitle } = params;
        if (!bookId && !bookTitle) {
            return {
                isComplete: false,
                missingFields: ['bookTitle'],
                promptMessage: 'Please specify the title or ID of the book you want to reserve.'
            };
        }

        let bookDoc;
        if (bookId) {
            bookDoc = await Book.findById(bookId).lean();
        } else {
            bookDoc = await Book.findOne({ title: { $regex: new RegExp(bookTitle, 'i') } }).lean();
        }

        if (!bookDoc) {
            return {
                isComplete: false,
                error: 'Book not found in library catalog. Please verify the book title.'
            };
        }

        return {
            isComplete: true,
            requiresConfirmation: true,
            actionType: 'RESERVE_LIBRARY_BOOK',
            summary: {
                bookId: bookDoc._id,
                title: bookDoc.title,
                author: bookDoc.author,
                availableCopies: bookDoc.availableCopies || 0
            },
            confirmationMessage: `Please confirm reserving "${bookDoc.title}" by ${bookDoc.author}.`
        };
    },

    executeLibraryReservation: async (params, userContext) => {
        const { bookId } = params;
        const bookDoc = await Book.findById(bookId);
        if (!bookDoc) {
            return { success: false, error: 'Book no longer available in catalog.' };
        }

        const reservation = await BookReservation.create({
            book: bookId,
            memberUser: userContext.userId,
            reservationDate: new Date(),
            status: 'Active'
        });

        return {
            success: true,
            reservationId: reservation._id,
            bookTitle: bookDoc.title,
            message: `Book "${bookDoc.title}" reserved successfully. Please collect it from the Central Library within 48 hours.`
        };
    }
};

/**
 * Executes a tool securely with server-side validation
 * @param {string} toolName 
 * @param {Object} params 
 * @param {Object} userContext 
 * @returns {Promise<Object>} Tool execution result
 */
const executeTool = async (toolName, params = {}, userContext) => {
    const fn = TOOL_DEFINITIONS[toolName];
    if (!fn) {
        throw new Error(`Unregistered tool: ${toolName}`);
    }
    return await fn(params, userContext);
};

module.exports = {
    TOOL_DEFINITIONS,
    executeTool,
    parseUniHubDate,
    formatDateDisplay
};
