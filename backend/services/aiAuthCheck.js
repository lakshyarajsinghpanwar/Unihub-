/**
 * UniHub AI Server-Side Authorization & Context Synthesis Layer
 * 
 * CRITICAL SECURITY PRINCIPLE:
 * The LLM is NEVER the security boundary.
 * All tool calls, data access scopes, and mutation actions MUST be authorized server-side
 * against trusted database user context before execution.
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
        adminRole: user.adminRole || (user.role === 'admin' ? 'Super Admin' : null),
        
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
        
        // Is user Admin / Super Admin?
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
const authorizeTool = (toolName, params = {}, userCtx) => {
    let userContext = userCtx;
    let actualParams = params;
    if (!userCtx && params && (params.role || params.userId || params.staffPosition)) {
        userContext = params;
        actualParams = {};
    }

    if (!userContext || !userContext.role) {
        return { allowed: false, reason: 'Missing authentication context' };
    }

    const { role, facultyPosition, staffPosition, adminRole, isSuperAdmin } = userContext;

    // ──────────────────────────────────────────────────────────────────────────
    // 1. STUDENT PERSONAL TOOLS (Strictly for Student Accounts only)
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
        'getMyExamCountdown',
        'getMyExamStudyPlan',
        'getStudentComplexExamStudyPlan',
        'getMyAttendanceRecoveryAdvice',
        'getStudentAcademicRiskAssessment',
        'getStudentProactiveSignals',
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
        'getLibraryRecommendations',
        'applyHostelLeave',
        'reserveLibraryBook',
        'submitStudentComplaint',
        'applyPlacementDrive',
        'requestTransportPass',
        // AI action tools — student personal operations
        'prepareHostelLeave',
        'executeHostelLeave',
        'prepareComplaint',
        'executeComplaint',
        'prepareLibraryReservation',
        'executeLibraryReservation'
    ];

    if (studentOnlyTools.includes(toolName)) {
        if (role !== 'student') {
            return { 
                allowed: false, 
                reason: `Tool '${toolName}' is intended for personal student accounts only. As a ${role.toUpperCase()}, use institutional oversight tools instead.` 
            };
        }
        // Strict boundary: verify student cannot query another student's ID
        if (params.studentId && params.studentId.toString() !== userContext.userId) {
            return { allowed: false, reason: 'Access Denied: You are not authorized to access another student’s records.' };
        }
        return { allowed: true };
    }

    // ──────────────────────────────────────────────────────────────────────────
    // 2. ADMIN UNIVERSITY-WIDE MANAGEMENT & INTELLIGENCE TOOLS
    // ──────────────────────────────────────────────────────────────────────────
    const adminTools = [
        'getAdminUniversityOverview',
        'getAdminStudentRiskAnalysis',
        'getDepartmentAcademicRiskOverview',
        'getAdminTodayPriorities',
        'getAdminTeachingStaffWorkload',
        'getAdminNonTeachingStaffDistribution',
        'getAdminTimetableConflicts',
        'getAdminTimetableProposal',
        'executeAdminPublishTimetableProposal',
        'getAdminComplaintsAnalysis',
        'getAdminDocumentVerificationsOverview',
        'getAdminCampusLocationsOverview',
        'getAdminSystemHealth',
        'getAdminFinancialOverview',
        'prepareAdminNotificationDraft',
        'executeAdminNotificationDraft',
        'prepareAdminCampusLocation',
        'executeAdminCampusLocation',
        'prepareAdminCalendarEvent',
        'executeAdminCalendarEvent',
        'prepareAdminCalendarFeeDeadlineWithNotifications',
        'executeAdminCalendarFeeDeadlineWithNotifications',
        'getAdminPendingLocationContributions',
        'executeAdminApproveLocationContribution',
        'executeAdminRejectLocationContribution',
        'getAiManagementMetrics',
        'getStaffMembersByPosition',
        'prepareAdminDocumentRequirement',
        'executeAdminDocumentRequirement',
        'prepareAdminSubject',
        'executeAdminSubject',
        'getAdminSubjectsQuery',
        'getSystemConfiguration',
        'prepareBuildingStructure',
        'executeBuildingStructure',
        'getAdminStudentsList'
    ];

    if (adminTools.includes(toolName)) {
        if (toolName === 'getAdminStudentsList' && (staffPosition === 'Registrar' || ['HOD', 'Dean'].includes(facultyPosition))) {
            return { allowed: true };
        }
        if (role !== 'admin') {
            return { allowed: false, reason: `Tool '${toolName}' requires Administrator authorization.` };
        }
        return { allowed: true };
    }

    // Staff & Faculty Leave Workflow (Only Faculty & Staff, denied for Student)
    const staffLeaveTools = [
        'prepareStaffLeave',
        'executeStaffLeave'
    ];
    if (staffLeaveTools.includes(toolName)) {
        if (!['faculty', 'staff', 'admin'].includes(role)) {
            return { allowed: false, reason: 'Access Denied: Staff leave workflows are restricted to faculty and staff accounts. Students must apply through Hostel Leave.' };
        }
        return { allowed: true };
    }

    // ──────────────────────────────────────────────────────────────────────────
    // 3. TEACHING STAFF (FACULTY, HOD & DEAN) TOOLS
    // ──────────────────────────────────────────────────────────────────────────
    const facultyCommonTools = [
        'getAssignedClasses',
        'getClassAttendance',
        'getAssignedAssignments',
        'getFacultyTimetable',
        'getFacultyExamSchedule',
        'getStudentProgressSummary',
        'getFacultyFeedbackSummary',
        'getFacultyStudentInterventionTriage'
    ];

    if (facultyCommonTools.includes(toolName)) {
        if (role !== 'faculty' && role !== 'admin') {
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
        'getSemesterApprovalStatus',
        'getTimetableImprovementSuggestions'
    ];

    if (hodDeanTools.includes(toolName)) {
        if (role === 'admin') return { allowed: true };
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
    // 4. NON-TEACHING STAFF ROLE TOOLS (Partitioned strictly by exact position)
    // ──────────────────────────────────────────────────────────────────────────
    
    // 4.1 Finance Officer
    const financeTools = [
        'getFeeAccountsOverview', 
        'getFinancialCollectionReport', 
        'getOutstandingDuesSummary', 
        'getFeeAlerts',
        'getStudentFeeAccountLookup',
        'getFinanceCollectionForecasting',
        'getFinanceFeeStructures',
        'prepareFinanceFeeStructure',
        'executeFinanceFeeStructure',
        'prepareFinanceFeeReminders',
        'executeFinanceFeeReminders',
        'prepareFinanceFeeRemindersByDepartment',
        'prepareFinanceFeeDeadline',
        'executeFinanceFeeDeadline'
    ];
    if (financeTools.includes(toolName)) {
        if (staffPosition !== 'Finance Officer' && role !== 'admin') {
            return { allowed: false, reason: 'Access restricted to Finance Officer or Administrator.' };
        }
        return { allowed: true };
    }

    // 4.2 Librarian
    const libraryStaffTools = [
        'getLibraryInventoryOverview', 
        'getOverdueBooksSummary', 
        'getLibraryMemberRecords', 
        'getIssuedBooksList',
        'getLibrarianOverdueLoans',
        'getLibraryDemandIntelligence',
        'prepareLibrarianOverdueNotification',
        'executeLibrarianOverdueNotification'
    ];
    if (libraryStaffTools.includes(toolName)) {
        if (staffPosition !== 'Librarian' && role !== 'admin') {
            return { allowed: false, reason: 'Access restricted to Librarian or Administrator.' };
        }
        return { allowed: true };
    }

    // 4.3 Hostel Warden
    const wardenTools = [
        'getHostelResidentsSummary', 
        'getPendingHostelLeaves', 
        'getHostelRoomAvailability', 
        'getHostelComplaintsList', 
        'getHostelVisitorLog',
        'getHostelOperationalIntelligence',
        'prepareWardenLeaveDecision',
        'executeWardenLeaveDecision'
    ];
    if (wardenTools.includes(toolName)) {
        if (!['Hostel Warden', 'Administrative Officer'].includes(staffPosition) && role !== 'admin') {
            return { allowed: false, reason: 'Access restricted to Hostel Warden or Administrator.' };
        }
        return { allowed: true };
    }

    // 4.4 Transport Manager
    const transportTools = [
        'getTransportVehiclesList', 
        'getTransportRoutesOverview', 
        'getTransportSchedulesSummary', 
        'getTransportMaintenanceStatus',
        'getTransportPendingRequests',
        'getTransportDemandIntelligence'
    ];
    if (transportTools.includes(toolName)) {
        if (staffPosition !== 'Transport Manager' && role !== 'admin') {
            return { allowed: false, reason: 'Access restricted to Transport Manager or Administrator.' };
        }
        return { allowed: true };
    }

    // 4.5 Placement Officer
    const placementTools = [
        'getPlacementDrivesList', 
        'getEligibleStudentsForDrive', 
        'getPlacementStatisticsOverview', 
        'getRegisteredCompanies',
        'getPlacementCandidateMatcher'
    ];
    if (placementTools.includes(toolName)) {
        if (staffPosition !== 'Placement Officer' && role !== 'admin') {
            return { allowed: false, reason: 'Access restricted to Placement Officer or Administrator.' };
        }
        return { allowed: true };
    }

    // 4.6 Examination Officer
    const examStaffTools = [
        'getExamTimetableOverview', 
        'getExamHallsOverview', 
        'getExamResultsPublicationStatus', 
        'getInternalMarksStatus'
    ];
    if (examStaffTools.includes(toolName)) {
        if (staffPosition !== 'Examination Officer' && role !== 'admin') {
            return { allowed: false, reason: 'Access restricted to Examination Officer or Administrator.' };
        }
        return { allowed: true };
    }

    // 4.7 Registrar
    const registrarTools = [
        'getRegistrarStudentStats',
        'getUniversityDepartmentsOverview',
        'getAcademicRegistrationSummary',
        'getRegistrarVerificationStats'
    ];
    if (registrarTools.includes(toolName)) {
        if (staffPosition !== 'Registrar' && role !== 'admin') {
            return { allowed: false, reason: 'Access restricted to Registrar or Administrator.' };
        }
        return { allowed: true };
    }

    // 4.8 Security Officer
    const securityTools = [
        'getSecurityOverview',
        'getSecurityIncidents',
        'getActiveVisitors',
        'getGateActivitySummary',
        'getSafetyReports',
        'getSecurityAlerts',
        'getSecurityAnomalyIntelligence',
        'prepareSecurityAlert',
        'executeSecurityAlert'
    ];
    if (securityTools.includes(toolName)) {
        if (staffPosition !== 'Security Officer' && role !== 'admin') {
            return { allowed: false, reason: 'Access restricted to Security Officer or Administrator.' };
        }
        return { allowed: true };
    }

    // ──────────────────────────────────────────────────────────────────────────
    // 5. UNIVERSAL SHARED TOOLS (Accessible to all authenticated UniHub users)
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
        'getCareerGuidanceInfo',
        'getMyVerificationStatus',
        'prepareUserCampusLocationSuggestion',
        'executeUserCampusLocationSuggestion',
        'updateUserAiPreference',
        'getUserAiPreferences',
        'getCampusBuildingInfo',
        'getDepartmentTimetable',
        'getFacultyByDepartment',
        'getUserNotifications'
    ];

    if (universalTools.includes(toolName)) {
        return { allowed: true };
    }

    // Campus Facilities management (building creation) — Admin or Administrative Officer
    const facilityManagerTools = [
        'prepareBuildingStructure',
        'executeBuildingStructure'
    ];
    if (facilityManagerTools.includes(toolName)) {
        if (role === 'admin' || staffPosition === 'Administrative Officer') {
            return { allowed: true };
        }
        return { allowed: false, reason: 'Building structure management requires Administrator or Administrative Officer authorization.' };
    }

    // Super Admin fallback for any other valid tools
    if (isSuperAdmin) {
        return { allowed: true };
    }

    return { allowed: false, reason: `Unauthorized or unrecognized tool: ${toolName}` };
};

module.exports = {
    buildUserContext,
    authorizeTool,
    checkToolAuthorization: authorizeTool
};
