/**
 * UniHub Authoritative AI Capability Registry & Resolver
 *
 * Single source of truth for all implemented UniHub AI capabilities.
 * Defines metadata, supported roles, authorization requirements, operations (read vs write),
 * and dynamic role-aware capability discovery.
 */

const CAPABILITY_REGISTRY = [
    // ──────────────────────────────────────────────────────────────────────────
    // 1. STUDENT ACADEMIC & RESIDENTIAL CAPABILITIES
    // ──────────────────────────────────────────────────────────────────────────
    {
        id: 'getMyAcademicProfile',
        name: 'My Academic Profile',
        description: 'View authenticated student profile, program, semester, roll number, and enrolled details.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getMyAcademicProfile',
        examplePhrases: ['Show my academic profile', 'Who am I?', 'My student details']
    },
    {
        id: 'getMyAttendance',
        name: 'My Attendance Metrics & Prediction',
        description: 'Retrieve real-time attendance percentage, total held vs attended classes, and threshold margin.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getMyAttendance',
        examplePhrases: ['What is my attendance?', 'My attendance percentage', 'Am I below 75%?']
    },
    {
        id: 'getMyTimetable',
        name: 'My Class Timetable & Schedule',
        description: 'View current semester daily class schedule, subject timings, faculty names, and room numbers.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getMyTimetable',
        examplePhrases: ['Give me the timetable', 'Show my schedule', 'What classes do I have today?']
    },
    {
        id: 'getMyExamSchedule',
        name: 'My Examination Schedule & Countdown',
        description: 'View dates, times, course codes, and venues for upcoming mid-term and end-term examinations.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getMyExamSchedule',
        examplePhrases: ['When is my next exam?', 'Show my exam schedule', 'Exam countdown']
    },
    {
        id: 'getMyFees',
        name: 'My Fee Accounts & Dues',
        description: 'Check semester fee breakdown, paid amounts, outstanding balances, and due dates.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getMyFees',
        examplePhrases: ['What are my pending fees?', 'Check my fee balance', 'Do I have any fee dues?']
    },
    {
        id: 'getMyHostelDetails',
        name: 'My Hostel Allocation & Room Details',
        description: 'View allocated hostel name, block, floor, room number, and bed number.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getMyHostelDetails',
        examplePhrases: ['What is my hostel room number?', 'Show my hostel details']
    },
    {
        id: 'prepareHostelLeave',
        name: 'Apply for Hostel Leave / Outpass',
        description: 'Prepare and validate a student hostel leave or outpass application with date checking.',
        category: 'Action Execution',
        type: 'MUTATION',
        allowedRoles: ['student'],
        requiresConfirmation: true,
        implemented: true,
        handler: 'prepareHostelLeave',
        executionHandler: 'executeHostelLeave',
        examplePhrases: ['Apply for hostel leave', 'I need hostel leave for tomorrow', 'Apply for outpass']
    },
    {
        id: 'prepareComplaint',
        name: 'Submit Campus / Hostel Grievance',
        description: 'Draft and lodge a campus, hostel, or academic grievance with category classification.',
        category: 'Action Execution',
        type: 'MUTATION',
        allowedRoles: ['student', 'faculty', 'staff'],
        requiresConfirmation: true,
        implemented: true,
        handler: 'prepareComplaint',
        executionHandler: 'executeComplaint',
        examplePhrases: ['File a complaint', 'Submit a grievance about room maintenance']
    },

    // ──────────────────────────────────────────────────────────────────────────
    // 2. TEACHING STAFF (FACULTY) CAPABILITIES
    // ──────────────────────────────────────────────────────────────────────────
    {
        id: 'getAssignedClasses',
        name: 'My Assigned Subjects & Divisions',
        description: 'List courses, subjects, assigned divisions, and enrolled student counts for teaching faculty.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['faculty'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getAssignedClasses',
        examplePhrases: ['What classes am I teaching?', 'Show my assigned subjects', 'My teaching load']
    },
    {
        id: 'getFacultyTimetable',
        name: 'My Faculty Teaching Schedule',
        description: 'View weekly lecture and laboratory slots, classroom allocations, and day schedules.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['faculty'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getFacultyTimetable',
        examplePhrases: ['Show my teaching timetable', 'When is my next lecture?', 'My weekly schedule']
    },
    {
        id: 'getClassAttendance',
        name: 'Class Attendance & Student Roster',
        description: 'Review conducted classes, attendance percentages, and identify students with low attendance.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['faculty'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getClassAttendance',
        examplePhrases: ['Show attendance for my class', 'Which students have low attendance in my subject?']
    },
    {
        id: 'prepareStaffLeave',
        name: 'Apply for Staff / Faculty Leave',
        description: 'Prepare, validate, and submit a staff leave request (Casual, Medical, Earned, Emergency).',
        category: 'Action Execution',
        type: 'MUTATION',
        allowedRoles: ['faculty', 'staff'],
        requiresConfirmation: true,
        implemented: true,
        handler: 'prepareStaffLeave',
        executionHandler: 'executeStaffLeave',
        examplePhrases: ['I need leave for tomorrow', 'Apply for casual leave', 'Apply for leave']
    },

    // ──────────────────────────────────────────────────────────────────────────
    // 3. DEPARTMENT LEADERSHIP (HOD & DEAN)
    // ──────────────────────────────────────────────────────────────────────────
    {
        id: 'getDepartmentAttendanceSummary',
        name: 'Department Attendance Analytics',
        description: 'Aggregate attendance across all courses and sections in the department scope.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['faculty', 'admin'],
        allowedPositions: ['HOD', 'Dean'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getDepartmentAttendanceSummary',
        examplePhrases: ['Department attendance overview', 'Show CSE attendance summary']
    },
    {
        id: 'getFacultyWorkloadOverview',
        name: 'Department Faculty Workload',
        description: 'Teaching hours and subject distribution across faculty members in the department.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['faculty', 'admin'],
        allowedPositions: ['HOD', 'Dean'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getFacultyWorkloadOverview',
        examplePhrases: ['Faculty workload in CSE', 'Department teaching hour distribution']
    },

    // ──────────────────────────────────────────────────────────────────────────
    // 4. NON-TEACHING STAFF SPECIALIZED CAPABILITIES
    // ──────────────────────────────────────────────────────────────────────────
    {
        id: 'getFeeAccountsOverview',
        name: 'Institutional Fee Accounts & Collections',
        description: 'University-wide fee demand, collection totals, and pending dues distribution.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['staff', 'admin'],
        allowedPositions: ['Finance Officer'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getFeeAccountsOverview',
        examplePhrases: ['Fee collection report', 'Outstanding student fee balances']
    },
    {
        id: 'getLibraryInventoryOverview',
        name: 'Library Inventory & Circulation Overview',
        description: 'Total catalog count, available book copies, active loans, and overdue counts.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['staff', 'admin'],
        allowedPositions: ['Librarian'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getLibraryInventoryOverview',
        examplePhrases: ['Library inventory status', 'Overdue books count']
    },
    {
        id: 'getHostelResidentsSummary',
        name: 'Hostel Occupancy & Resident Census',
        description: 'Resident count, block-by-block room occupancy, and capacity status.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['staff', 'admin'],
        allowedPositions: ['Hostel Warden', 'Administrative Officer'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getHostelResidentsSummary',
        examplePhrases: ['Hostel occupancy report', 'Available hostel rooms']
    },
    {
        id: 'getPendingHostelLeaves',
        name: 'Pending Hostel Leave Review Queue',
        description: 'Review pending student leave and outpass applications awaiting warden decision.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['staff', 'admin'],
        allowedPositions: ['Hostel Warden', 'Administrative Officer'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getPendingHostelLeaves',
        examplePhrases: ['Pending hostel leave requests', 'Hostel leaves awaiting approval']
    },
    {
        id: 'getSecurityOverview',
        name: 'Campus Security & Incident Overview',
        description: 'Active incidents, security logs, visitor checkpoint entries, and gate logs.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['staff', 'admin'],
        allowedPositions: ['Security Officer'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getSecurityOverview',
        examplePhrases: ['Security overview', 'Open security incidents', 'Active campus visitors']
    },
    {
        id: 'getTransportRoutesOverview',
        name: 'Transport Routes & Fleet Status',
        description: 'Active bus routes, schedules, assigned vehicles, and student transit allocations.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['staff', 'admin'],
        allowedPositions: ['Transport Manager'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getTransportRoutesOverview',
        examplePhrases: ['Transport routes overview', 'Fleet maintenance status']
    },
    {
        id: 'getPlacementStatisticsOverview',
        name: 'Placement Drives & Statistics',
        description: 'Active corporate recruitment drives, participating students, and offer statistics.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['staff', 'admin'],
        allowedPositions: ['Placement Officer'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getPlacementStatisticsOverview',
        examplePhrases: ['Placement statistics overview', 'Upcoming placement drives']
    },

    // ──────────────────────────────────────────────────────────────────────────
    // 5. ADMINISTRATOR OVERSIGHT & GOVERNANCE CAPABILITIES
    // ──────────────────────────────────────────────────────────────────────────
    {
        id: 'getAdminStudentsList',
        name: 'Student Registry & Directory Lookup',
        description: 'Retrieve registered student records, enrollment numbers, cohort distribution, and counts.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin'],
        allowedPositions: ['Registrar'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getAdminStudentsList',
        examplePhrases: ['Give me the list of students', 'List students', 'How many students are registered?', 'Show student registry']
    },
    {
        id: 'getAdminNonTeachingStaffDistribution',
        name: 'Non-Teaching Staff Directory & Counts',
        description: 'Query operational staff members, positions, departments, contact info, and distributions.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getAdminNonTeachingStaffDistribution',
        examplePhrases: ['Give me the list of non-teaching staff', 'How many non-teaching staff do we have?', 'Show staff directory']
    },
    {
        id: 'getStaffMembersByPosition',
        name: 'Specific Staff Record / Profile Lookup',
        description: 'Lookup individual non-teaching staff records by position title, staff ID, or name.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin', 'staff'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getStaffMembersByPosition',
        examplePhrases: ['Who is the IT Administrator?', 'Show Finance Officer', 'Give details of Vikram Singh 20041090001']
    },
    {
        id: 'getFacultyByDepartment',
        name: 'Teaching Faculty Directory by Department',
        description: 'View teaching staff members, academic designations, and assigned subjects.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin', 'faculty', 'staff', 'student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getFacultyByDepartment',
        examplePhrases: ['Give me the teaching staff list', 'Show teaching staff of CSE', 'CSE Faculty members']
    },
    {
        id: 'getAdminTeachingStaffWorkload',
        name: 'Faculty Teaching Workload Analytics',
        description: 'Teaching hour allocations, assigned subjects, and section distributions for faculty.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getAdminTeachingStaffWorkload',
        examplePhrases: ['Faculty workload overview', 'Teaching staff workload distribution']
    },
    {
        id: 'getDepartmentTimetable',
        name: 'Department Timetable & Schedule',
        description: 'View published or active timetables for university academic departments and divisions.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin', 'faculty', 'staff', 'student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getDepartmentTimetable',
        examplePhrases: ['Give me the timetable', 'Show the timetable for 1CSE1', 'CSE timetable']
    },
    {
        id: 'getSystemConfiguration',
        name: 'System Configuration & Settings',
        description: 'Retrieve institutional configuration, security policies, maintenance mode, and session parameters.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getSystemConfiguration',
        examplePhrases: ['Give me the system configuration', 'Show system settings', 'Security configuration']
    },
    {
        id: 'getUserNotifications',
        name: 'Institutional Notifications & Alerts',
        description: 'Fetch recent administrative, academic, or security notifications and announcements.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin', 'faculty', 'staff', 'student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getUserNotifications',
        examplePhrases: ['Any new notifications?', 'Show recent alerts', 'What announcements have been made?']
    },
    {
        id: 'getAdminDocumentVerificationsOverview',
        name: 'Staff & Student Document Verifications Queue',
        description: 'Track pending document submissions, verified items, and overdue compliance records.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin'],
        allowedPositions: ['Registrar'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getAdminDocumentVerificationsOverview',
        examplePhrases: ['Show pending staff verifications', 'Pending document submissions']
    },
    {
        id: 'prepareBuildingStructure',
        name: 'Create Campus Building Structure',
        description: 'Prepare, validate, and construct a new campus building block and floor hierarchy.',
        category: 'Action Execution',
        type: 'MUTATION',
        allowedRoles: ['admin'],
        allowedPositions: ['Administrative Officer'],
        requiresConfirmation: true,
        implemented: true,
        handler: 'prepareBuildingStructure',
        executionHandler: 'executeBuildingStructure',
        examplePhrases: ['Create a building structure', 'Add a new academic block']
    },

    // ──────────────────────────────────────────────────────────────────────────
    // 6. UNIVERSAL SHARED CAPABILITIES
    // ──────────────────────────────────────────────────────────────────────────
    {
        id: 'getNavigationRoute',
        name: 'Campus Navigation & Routing',
        description: 'Turn-by-turn walking route between campus buildings, gates, and facilities.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin', 'faculty', 'staff', 'student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getNavigationRoute',
        examplePhrases: ['L to D route', 'Directions from Gate 1 to Library', 'Route between A Block and C Block']
    },
    {
        id: 'getCampusLocationInfo',
        name: 'Campus Building & Facility Information',
        description: 'Details of campus buildings, floors, rooms, operating hours, and area locations.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin', 'faculty', 'staff', 'student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getCampusLocationInfo',
        examplePhrases: ['Show facilities in A Block', 'How many floors does A Block have?']
    },
    {
        id: 'getAcademicCalendarEvents',
        name: 'Academic Calendar & Institutional Events',
        description: 'Upcoming university events, semester exams, holidays, and academic term milestones.',
        category: 'Information Retrieval',
        type: 'READ',
        allowedRoles: ['admin', 'faculty', 'staff', 'student'],
        requiresConfirmation: false,
        implemented: true,
        handler: 'getAcademicCalendarEvents',
        examplePhrases: ['Show academic calendar', 'Upcoming campus events', 'Exam dates']
    }
];

/**
 * Returns capabilities permitted for the given authenticated user context
 * @param {Object} userContext
 * @returns {Array<Object>} Filtered capabilities
 */
const getCapabilitiesForUser = (userContext) => {
    if (!userContext || !userContext.role) return [];
    const { role, facultyPosition, staffPosition, adminRole, isSuperAdmin } = userContext;

    return CAPABILITY_REGISTRY.filter(cap => {
        if (!cap.implemented) return false;

        // Universal tools
        if (cap.allowedRoles.includes('universal') || (cap.allowedRoles.includes('student') && cap.allowedRoles.includes('admin') && cap.allowedRoles.includes('faculty') && cap.allowedRoles.includes('staff'))) {
            return true;
        }

        // Role check
        if (!cap.allowedRoles.includes(role)) {
            // Check if position allows access even if role differs (e.g. Registrar staff)
            if (cap.allowedPositions && staffPosition && cap.allowedPositions.includes(staffPosition)) {
                return true;
            }
            if (isSuperAdmin && cap.allowedRoles.includes('admin')) {
                return true;
            }
            return false;
        }

        // Position check if specified
        if (cap.allowedPositions && cap.allowedPositions.length > 0) {
            const userPos = facultyPosition || staffPosition || adminRole;
            if (role === 'admin' && isSuperAdmin) return true;
            if (userPos && cap.allowedPositions.includes(userPos)) return true;
            return false;
        }

        return true;
    });
};

/**
 * Formats a clean, structured, categorized capability catalogue for the user
 * @param {Object} userContext
 * @returns {string} Markdown text
 */
const formatRoleAwareCapabilityList = (userContext) => {
    const caps = getCapabilitiesForUser(userContext);
    const role = userContext.role;
    const pos = userContext.facultyPosition || userContext.staffPosition || userContext.adminRole || '';
    const roleTitle = role === 'admin' ? (pos || 'Administrator') : role === 'faculty' ? (pos || 'Faculty Member') : role === 'staff' ? (pos || 'Staff Member') : 'Student';

    const reads = caps.filter(c => c.type === 'READ');
    const mutations = caps.filter(c => c.type === 'MUTATION');

    let md = `### 🧭 UniHub AI Capabilities — ${roleTitle} Scope\n\n`;
    md += `Hello **${userContext.name}**! Here are the operational capabilities available to your authenticated account:\n\n`;

    if (reads.length > 0) {
        md += `#### 🔍 Real-Time Information Retrieval\n`;
        reads.forEach(c => {
            const eg = c.examplePhrases && c.examplePhrases.length > 0 ? ` *(e.g., "${c.examplePhrases[0]}")*` : '';
            md += `- **${c.name}:** ${c.description}${eg}\n`;
        });
        md += `\n`;
    }

    if (mutations.length > 0) {
        md += `#### ⚡ Interactive Actions & Workflows\n`;
        mutations.forEach(c => {
            const eg = c.examplePhrases && c.examplePhrases.length > 0 ? ` *(e.g., "${c.examplePhrases[0]}")*` : '';
            md += `- **${c.name}:** ${c.description}${eg}\n`;
        });
        md += `\n`;
    }

    md += `> ℹ️ *Note: UniHub AI executes queries against live database records. To perform complex workflows not listed above, please navigate to the relevant web portal module.*`;

    return md;
};

/**
 * Generates a short, natural greeting compliant with Phase 4 A
 * @param {Object} userContext
 * @returns {string}
 */
const formatShortGreeting = (userContext) => {
    const role = userContext.role;
    const pos = userContext.facultyPosition || userContext.staffPosition || userContext.adminRole || '';
    const roleLabel = role === 'admin' ? 'Administrator' : role === 'faculty' ? (pos ? `${pos}` : 'Faculty') : role === 'staff' ? (pos ? `${pos}` : 'Staff') : 'Student';

    return `Hello **${userContext.name}**! I'm your UniHub AI assistant (${roleLabel} role).\n\nI can help you retrieve authorized university information and execute operations available to your account. What would you like to do?\n\n💡 *Tip: Ask for specific data (e.g. campus directions, timetables, notifications) or type **"What features can I use?"** to see your available capabilities.*`;
};

/**
 * Checks if a user message is asking for capabilities / features discovery
 * @param {string} message
 * @returns {boolean}
 */
const isCapabilityDiscoveryQuery = (message = '') => {
    const text = String(message).toLowerCase().trim().replace(/[?!.,]+$/g, '');
    if (!text) return false;

    return (
        /^(what\s+can\s+you\s+do|what\s+can\s+i\s+do|what\s+are\s+your\s+capabilities|what\s+are\s+my\s+capabilities|what\s+are\s+your\s+features|what\s+features\s+can\s+i\s+use|how\s+can\s+you\s+help\s+me|help\s+me|show\s+capabilities|list\s+capabilities|show\s+features|list\s+features|what\s+operations\s+can\s+you\s+do|what\s+do\s+you\s+do)$/i.test(text) ||
        /\b(what\s+(?:features|capabilities|functions)\b.*\b(?:available|can\s+i\s+use|do\s+you\s+have))\b/i.test(text) ||
        /\b(what\s+can\s+you\s+do\s+for\s+me)\b/i.test(text)
    );
};

module.exports = {
    CAPABILITY_REGISTRY,
    getCapabilitiesForUser,
    formatRoleAwareCapabilityList,
    formatShortGreeting,
    isCapabilityDiscoveryQuery
};
