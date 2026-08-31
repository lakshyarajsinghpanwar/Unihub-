/**
 * UniHub AI Server-Side Authorization & Context Synthesis Layer
 * 
 * CRITICAL RULE:
 * The LLM is NEVER the security boundary.
 * All tool calls and data access scopes MUST be authorized here before execution.
 */

const User = require('../models/User');

/**
 * Builds the canonical, trusted user context from the authenticated database user
 * @param {Object} user - Decoded and authenticated user object from req.user
 * @returns {Object} Trusted AI execution context
 */
const buildUserContext = (user) => {
    if (!user) {
        throw new Error('Unauthenticated AI invocation');
    }

    return {
        userId: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role, // 'student' | 'faculty' | 'staff' | 'admin'
        
        // Position info
        facultyPosition: user.facultyPosition || null,
        staffPosition: user.staffPosition || null,
        staffType: user.staffType || null,
        adminRole: user.adminRole || null,
        
        // Academic & Department scope
        department: user.department || user.staffDepartment || user.adminDepartment || null,
        course: user.course || null,
        semester: user.semester || null,
        division: user.division || null,
        enrollmentNo: user.enrollmentNo || null,
        rollNumber: user.rollNumber || null,
        
        // Faculty teaching scope
        assignedSubjects: user.subjects || [],
        assignedDivisions: user.divisions || [],
        
        // Specific Staff scopes
        hostelName: user.hostelName || user.hostelBlock || null,
        hostelFloor: user.hostelFloor || null,
        permissions: user.permissions || [],
        
        // Is user Super Admin?
        isSuperAdmin: user.role === 'admin' && (!user.adminRole || user.adminRole === 'Super Admin' || (user.permissions && user.permissions.includes('Super Admin Full Access'))),
        isAcademicAdmin: user.role === 'admin' && user.adminRole === 'Academic Admin',
        isDeptAdmin: user.role === 'admin' && user.adminRole === 'Department Admin',
        isSystemAdmin: user.role === 'admin' && user.adminRole === 'System Admin'
    };
};

/**
 * Validates if the authenticated context is permitted to execute the given tool
 * @param {string} toolName - Name of the registered tool
 * @param {Object} params - Tool execution parameters
 * @param {Object} userContext - Trusted user context
 * @returns {{ allowed: boolean, reason?: string }}
 */
const authorizeTool = (toolName, params = {}, userContext) => {
    if (!userContext || !userContext.role) {
        return { allowed: false, reason: 'Missing authentication context' };
    }

    const { role, facultyPosition, staffPosition, adminRole, isSuperAdmin } = userContext;

    // Super Admin has access to all authorized management tools
    if (isSuperAdmin) {
        return { allowed: true };
    }

    // ──────────────────────────────────────────────────────────────────────────
    // 1. STUDENT TOOLS
    // ──────────────────────────────────────────────────────────────────────────
    const studentOnlyTools = [
        'getMyAcademicProfile',
        'getMyEnrolledSubjects',
        'getMyFacultyMembers',
        'getMyAttendance',
        'getMyAttendancePrediction',
        'getMyMarks',
        'getMyResults',
        'getMyTimetable',
        'getMyExamSchedule',
        'getMyAssignments',
        'getMyFees',
        'getMyTransactions',
        'getMyReceipts',
        'getMyLibraryLoans',
        'getMyReservations',
        'getMyHostelDetails',
        'getMyHostelLeaves',
        'getMyTransport',
        'getMyPlacementData',
        'applyHostelLeave',
        'reserveLibraryBook',
        'submitStudentComplaint',
        'applyPlacementDrive',
        'requestTransportPass',
        // AI action tools — student can only act on behalf of themselves
        'prepareHostelLeave',
        'executeHostelLeave',
        'prepareComplaint',
        'executeComplaint',
        'prepareLibraryReservation',
        'executeLibraryReservation'
    ];


    if (studentOnlyTools.includes(toolName)) {
        if (role !== 'student') {
            return { allowed: false, reason: `Tool '${toolName}' is intended for student accounts only.` };
        }
        // Strict boundary: verify student cannot query another student's ID
        if (params.studentId && params.studentId.toString() !== userContext.userId) {
            return { allowed: false, reason: 'Access Denied: You are not authorized to access another student’s records.' };
        }
        return { allowed: true };
    }

    // ──────────────────────────────────────────────────────────────────────────
    // 2. TEACHING STAFF & HOD & DEAN TOOLS
    // ──────────────────────────────────────────────────────────────────────────
    const facultyCommonTools = [
        'getAssignedClasses',
        'getClassAttendance',
        'getAssignedAssignments',
        'getFacultyTimetable',
        'getFacultyExamSchedule',
        'getStudentProgressSummary',
        'getFacultyFeedbackSummary'
    ];

    if (facultyCommonTools.includes(toolName)) {
        if (role !== 'faculty') {
            return { allowed: false, reason: 'Faculty access required.' };
        }
        return { allowed: true };
    }

    const hodDeanTools = [
        'getDepartmentAttendanceSummary',
        'getDepartmentStudents',
        'getFacultyWorkloadOverview',
        'getCourseAllocations',
        'getDepartmentComplaints',
        'getSemesterApprovalStatus'
    ];

    if (hodDeanTools.includes(toolName)) {
        if (role !== 'faculty' || !['HOD', 'Dean'].includes(facultyPosition)) {
            return { allowed: false, reason: 'HOD or Dean authorization required for department analytics.' };
        }
        // Scope check: HOD can only query their own department
        if (facultyPosition === 'HOD' && params.department && params.department !== userContext.department) {
            return { allowed: false, reason: `Access restricted to your assigned department (${userContext.department}).` };
        }
        return { allowed: true };
    }

    // ──────────────────────────────────────────────────────────────────────────
    // 3. NON-TEACHING STAFF ROLE TOOLS
    // ──────────────────────────────────────────────────────────────────────────
    // 3.1 Finance Officer
    const financeTools = ['getFeeAccountsOverview', 'getFinancialCollectionReport', 'getOutstandingDuesSummary', 'getFeeAlerts'];
    if (financeTools.includes(toolName)) {
        if (staffPosition !== 'Finance Officer' && !isSuperAdmin) {
            return { allowed: false, reason: 'Access restricted to Finance Officer.' };
        }
        return { allowed: true };
    }

    // 3.2 Librarian
    const libraryStaffTools = ['getLibraryInventoryOverview', 'getOverdueBooksSummary', 'getLibraryMemberRecords', 'getIssuedBooksList'];
    if (libraryStaffTools.includes(toolName)) {
        if (staffPosition !== 'Librarian' && !isSuperAdmin) {
            return { allowed: false, reason: 'Access restricted to Librarian.' };
        }
        return { allowed: true };
    }

    // 3.3 Hostel Warden
    const wardenTools = ['getHostelResidentsSummary', 'getPendingHostelLeaves', 'getHostelRoomAvailability', 'getHostelComplaintsList', 'getHostelVisitorLog'];
    if (wardenTools.includes(toolName)) {
        if (staffPosition !== 'Hostel Warden' && staffPosition !== 'Administrative Officer' && !isSuperAdmin) {
            return { allowed: false, reason: 'Access restricted to Hostel Warden.' };
        }
        return { allowed: true };
    }

    // 3.4 Transport Manager
    const transportTools = ['getTransportVehiclesList', 'getTransportRoutesOverview', 'getTransportSchedulesSummary', 'getTransportMaintenanceStatus'];
    if (transportTools.includes(toolName)) {
        if (staffPosition !== 'Transport Manager' && !isSuperAdmin) {
            return { allowed: false, reason: 'Access restricted to Transport Manager.' };
        }
        return { allowed: true };
    }

    // 3.5 Placement Officer
    const placementTools = ['getPlacementDrivesList', 'getEligibleStudentsForDrive', 'getPlacementStatisticsOverview', 'getRegisteredCompanies'];
    if (placementTools.includes(toolName)) {
        if (staffPosition !== 'Placement Officer' && !isSuperAdmin) {
            return { allowed: false, reason: 'Access restricted to Placement Officer.' };
        }
        return { allowed: true };
    }

    // 3.6 Examination Officer
    const examStaffTools = ['getExamTimetableOverview', 'getExamHallsOverview', 'getExamResultsPublicationStatus', 'getInternalMarksStatus'];
    if (examStaffTools.includes(toolName)) {
        if (staffPosition !== 'Examination Officer' && !isSuperAdmin) {
            return { allowed: false, reason: 'Access restricted to Examination Officer.' };
        }
        return { allowed: true };
    }

    // 3.7 Registrar
    const registrarTools = ['getRegistrarStudentStats', 'getUniversityDepartmentsOverview', 'getAcademicRegistrationSummary'];
    if (registrarTools.includes(toolName)) {
        if (staffPosition !== 'Registrar' && !isSuperAdmin) {
            return { allowed: false, reason: 'Access restricted to Registrar.' };
        }
        return { allowed: true };
    }

    // ──────────────────────────────────────────────────────────────────────────
    // 4. UNIVERSAL SHARED TOOLS (Accessible to all authenticated users)
    // ──────────────────────────────────────────────────────────────────────────
    const universalTools = [
        'searchLibraryCatalog',
        'getAcademicCalendarEvents',
        'getUniversityAnnouncements',
        'getCampusLocationInfo',
        'getNextClassLocation',
        'getNavigationRoute',
        'queryStudyMaterialRAG',
        'explainEducationalConcept',
        'getCareerGuidanceInfo'
    ];

    if (universalTools.includes(toolName)) {
        return { allowed: true };
    }

    return { allowed: false, reason: `Unauthorized or unrecognized tool: ${toolName}` };
};

module.exports = {
    buildUserContext,
    authorizeTool
};
