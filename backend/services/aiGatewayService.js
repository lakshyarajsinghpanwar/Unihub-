/**
 * UniHub AI Gateway & Orchestration Service
 * 
 * Central AI engine that:
 * 1. Derives trusted server-side user context.
 * 2. Classifies intent.
 * 3. Enforces authorization checks.
 * 4. Calls authorized backend database tools.
 * 5. Constructs structured, truthful responses.
 * 6. Logs comprehensive AI audit records.
 */

const { buildUserContext, authorizeTool } = require('./aiAuthCheck');
const { executeTool, parseUniHubDate, formatDateDisplay } = require('./aiToolRegistry');
const { searchAuthorizedDocuments } = require('./aiRagService');
const { getEducationalConcept, normalizeEducationalText } = require('./educationalKnowledgeService');
const AiAuditLog = require('../models/AiAuditLog');
const AiConfig = require('../models/AiConfig');

// ── In-Memory User Session & Multi-turn Action Store ────────────────────────
const activeUserSessions = new Map();
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes TTL

const getOrCreateUserSession = (userId) => {
    if (!userId) return null;
    const key = userId.toString();
    const existing = activeUserSessions.get(key);
    if (existing && Date.now() - existing.lastUpdated < SESSION_TTL_MS) {
        return existing;
    }
    const fresh = {
        userId: key,
        pendingAction: null,
        lastMentionedEntity: null,
        executedOperations: new Map(),
        lastUpdated: Date.now()
    };
    activeUserSessions.set(key, fresh);
    return fresh;
};

const updateUserSession = (userId, pendingAction, additionalUpdates = {}) => {
    if (!userId) return;
    const session = getOrCreateUserSession(userId);
    session.pendingAction = pendingAction;
    session.lastUpdated = Date.now();
    if (additionalUpdates.lastMentionedEntity !== undefined) {
        session.lastMentionedEntity = additionalUpdates.lastMentionedEntity;
    }
    activeUserSessions.set(userId.toString(), session);
};

const recordExecutedOperation = (userId, operationKey, result) => {
    if (!userId) return;
    const session = getOrCreateUserSession(userId);
    if (!session.executedOperations) session.executedOperations = new Map();
    session.executedOperations.set(operationKey, {
        result,
        timestamp: Date.now()
    });
};

const getExecutedOperation = (userId, operationKey) => {
    if (!userId) return null;
    const session = activeUserSessions.get(userId.toString());
    if (!session || !session.executedOperations) return null;
    return session.executedOperations.get(operationKey)?.result || null;
};

const clearUserSession = (userId) => {
    if (!userId) return;
    const session = activeUserSessions.get(userId.toString());
    if (session) {
        session.pendingAction = null;
        session.lastUpdated = Date.now();
    }
};

/**
 * Extracts fromDate, toDate, and reason from natural language or formatted text
 * @param {string} message 
 * @returns {{ fromDate: Date|null, toDate: Date|null, reason: string|null }}
 */
const extractHostelLeaveDetails = (message = '') => {
    if (!message || typeof message !== 'string') return { fromDate: null, toDate: null, reason: null };
    let fromDate = null;
    let toDate = null;
    let reason = null;

    // Reason extraction (e.g. "for family function", "due to medical checkup", "reason: going home")
    const reasonMatch = message.match(/(?:(?:for|reason(?:\s+is)?|because|due to)\s+(?:a\s+|an\s+)?)(?!(?:hostel\s+)?leave|outpass)(.+)/i);
    if (reasonMatch) {
        reason = reasonMatch[1].trim().replace(/[\.\,\;\!]+$/, '').trim();
    }

    // Isolate dates portion
    let datePortion = message;
    if (reasonMatch) {
        datePortion = message.slice(0, reasonMatch.index);
    }
    datePortion = datePortion
        .replace(/^(?:apply|apply for|request|i want to apply for|want to apply for)?\s*(?:hostel leave|leave|outpass)\s*(?:from)?/i, '')
        .trim();

    // Match two dates separated by to/till/until/-
    const parts = datePortion.split(/\s+(?:to|till|until|\-|–)\s+/i);
    if (parts.length >= 2) {
        fromDate = parseUniHubDate(parts[0]);
        toDate = parseUniHubDate(parts[1]);
    } else {
        const rangeMatch = datePortion.match(/(?:from\s+)?([\w\/\-\.]+)\s+(?:to|till|until|\-|–)\s+([\w\/\-\.]+)/i);
        if (rangeMatch) {
            fromDate = parseUniHubDate(rangeMatch[1]);
            toDate = parseUniHubDate(rangeMatch[2]);
        }
    }

    return { fromDate, toDate, reason };
};

/**
 * Classifies user intent from message text, role context, and active session context
 * @param {string} message 
 * @param {Object} userContext 
 * @param {Object} sessionContext 
 * @returns {{ intent: string, toolCandidate?: string, params?: Object }}
 */
const classifyIntent = (message = '', userContext = {}, sessionContext = {}) => {
    const text = message.toLowerCase().trim();

    // 0. Action Cancellation
    if (/\b(cancel|abort|stop|nevermind|don't apply|dont apply|exit|clear)\b/i.test(text)) {
        return { intent: 'action_cancellation', toolCandidate: null };
    }

    // 0.1 Explicit Action Confirmation
    const activePending = sessionContext?.pendingAction;
    if (activePending && activePending.readyToExecute && /\b(confirm|confirm and submit|yes submit|proceed|yes please|confirm application)\b/i.test(text)) {
        return {
            intent: 'action_execution',
            toolCandidate: 'executeHostelLeave',
            params: activePending.params || activePending.summary
        };
    }

    // 1. Explicit Initial Write / Action Requests (Starts or restarts an action request)
    if (
        (text.includes('apply') && (text.includes('hostel leave') || text.includes('outpass'))) ||
        text.includes('apply leave') || text.includes('apply for leave') ||
        (text.includes('hostel leave') && !text.includes('show') && !text.includes('pending') && !text.includes('history') && !text.includes('my leave'))
    ) {
        const extracted = extractHostelLeaveDetails(message);
        return {
            intent: 'action_request',
            toolCandidate: 'prepareHostelLeave',
            params: {
                fromDate: extracted.fromDate ? extracted.fromDate.toISOString().slice(0, 10) : undefined,
                toDate: extracted.toDate ? extracted.toDate.toISOString().slice(0, 10) : undefined,
                reason: extracted.reason || undefined
            }
        };
    }

    // 2. Active Multi-Turn Action Continuation (Follow-up message answering missing fields)
    if (activePending && activePending.tool === 'prepareHostelLeave') {
        const isInfoQuery = /\b(what|where|who|when|how|attendance|timetable|schedule|exam|marks|grades|fees|library|transport|result|room|navigate|map)\b/i.test(text);
        const extracted = extractHostelLeaveDetails(message);
        let mergedReason = extracted.reason;

        // If message is simple text without dates, not an info query, and reason was missing, treat text as reason
        if (!mergedReason && !extracted.fromDate && !extracted.toDate && !isInfoQuery && activePending.missingFields?.includes('reason for leave')) {
            mergedReason = message.trim().replace(/^reason(?:\s+is)?[:\s]+/i, '').trim();
        }

        if (extracted.fromDate || extracted.toDate || mergedReason || !isInfoQuery) {
            return {
                intent: 'action_request',
                toolCandidate: 'prepareHostelLeave',
                params: {
                    ...(activePending.params || {}),
                    fromDate: extracted.fromDate ? extracted.fromDate.toISOString().slice(0, 10) : activePending.params?.fromDate,
                    toDate: extracted.toDate ? extracted.toDate.toISOString().slice(0, 10) : activePending.params?.toDate,
                    reason: mergedReason || activePending.params?.reason
                }
            };
        }
    }

    // 2.5 Standalone Date Range continuation (e.g. "1/09/2026 to 7/09/2026" or "01/09/2026 - 07/09/2026")
    const dateRangeMatch = text.match(/^(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+[a-z]+|[a-z]+\s+\d{1,2})\s+(?:to|till|until|\-|–)\s+(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+[a-z]+|[a-z]+\s+\d{1,2})/i);
    if (dateRangeMatch && userContext.role === 'student') {
        const extracted = extractHostelLeaveDetails(message);
        if (extracted.fromDate && extracted.toDate) {
            return {
                intent: 'action_request',
                toolCandidate: 'prepareHostelLeave',
                params: {
                    fromDate: extracted.fromDate.toISOString().slice(0, 10),
                    toDate: extracted.toDate.toISOString().slice(0, 10),
                    reason: extracted.reason || undefined
                }
            };
        }
    }

    if (text.includes('lodge complaint') || text.includes('submit complaint') || text.includes('file complaint') || text.includes('broken') || text.includes('not working')) {
        return { intent: 'action_request', toolCandidate: 'prepareComplaint' };
    }
    if (text.includes('reserve book') || text.includes('book reservation')) {
        return { intent: 'action_request', toolCandidate: 'prepareLibraryReservation' };
    }

    // 1.5 Navigation / Routing — checked early so "get from X to Y" / "navigate to"
    // is never swallowed by a topic rule (e.g. "library", "room", "hostel").
    const isDatePhrase = /(january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}[\/\-\.]\d{1,2})/i.test(text);
    if (!isDatePhrase && (
        /\b(get|go|walk|navigate|reach|travel|head|route|map)\b.*\b(from|to)\b/.test(text) ||
        text.includes('get to') || text.includes('navigate to') || text.includes('directions to') ||
        text.includes('get from') || text.includes('go from') || (text.includes('from ') && text.includes(' to '))
    )) {
        const match = message.match(/(?:from|start(?:ing)? (?:at|from|point))\s+([^,]+?)\s+(?:to|toward|towards)\s+(.+)/i);
        const cleanPlace = (s = '') => s
            .replace(/^\s*(?:the|my|a|an)\s+/i, '')
            .replace(/[\s,;:!?.'"()]+$/g, '')
            .trim();
        const destFallback = message
            .replace(/^.*?\b(get to|reach|go to|navigate to|directions to|how do i get to)\b\s*/i, '')
            .replace(/^(how do i|how can i|navigate|show me|give me|get|going to)\s+/i, '')
            .trim();
        return {
            intent: 'campus_navigation',
            toolCandidate: 'getNavigationRoute',
            params: {
                originQuery: match ? cleanPlace(match[1]) : '',
                destinationQuery: match ? cleanPlace(match[2]) : cleanPlace(destFallback || message)
            }
        };
    }

    // 2. Personal Student Academic & Profile Queries
    if (userContext.role === 'student') {
        // 2.1 Academic Profile / Course / Degree / Program / Name / Department / Semester / Division / Enrollment
        if (
            text.includes('what course') || text.includes('my course') || text.includes('which course') ||
            text.includes('what program') || text.includes('my program') || text.includes('which program') ||
            text.includes('what degree') || text.includes('my degree') || text.includes('which degree') ||
            text.includes('enrolled in') || text.includes('what am i studying') || text.includes('what i am studying') ||
            text.includes('my enrollment') || text.includes('enrollment number') || text.includes('enrollment no') ||
            text.includes('my roll number') || text.includes('roll no') ||
            text.includes('what is my name') || text.includes('what is my full name') || text.includes('who am i') || text.includes('my name') ||
            text.includes('which department') || text.includes('what department') || text.includes('my department') ||
            text.includes('which semester') || text.includes('what semester') || text.includes('my semester') || text.includes('current sem') ||
            text.includes('which division') || text.includes('what division') || text.includes('my division') || text.includes('my section') ||
            text.includes('my profile') || text.includes('my details') || text.includes('student profile') || text.includes('academic profile')
        ) {
            return { intent: 'personal_data', toolCandidate: 'getMyAcademicProfile' };
        }

        // 2.2 Enrolled Subjects & Courses
        if (
            text.includes('what subjects') || text.includes('my subjects') || text.includes('which subjects') ||
            text.includes('enrolled subjects') || text.includes('subjects am i studying') || text.includes('subjects do i have') ||
            text.includes('list my subjects') || text.includes('my courses')
        ) {
            return { intent: 'personal_data', toolCandidate: 'getMyEnrolledSubjects' };
        }

        // 2.3 Faculty / Teachers / Professors
        if (
            text.includes('who are my teachers') || text.includes('who is my teacher') ||
            text.includes('my teachers') || text.includes('my professors') || text.includes('my faculty') ||
            text.includes('who teaches me') || text.includes('faculty members')
        ) {
            return { intent: 'personal_data', toolCandidate: 'getMyFacultyMembers' };
        }

        // 2.4 Results / Grades / CGPA / SGPA
        if (
            text.includes('my result') || text.includes('my results') || text.includes('my grades') ||
            text.includes('my cgpa') || text.includes('my sgpa') || text.includes('exam result') || text.includes('grade card')
        ) {
            return { intent: 'personal_data', toolCandidate: 'getMyResults' };
        }

        // 2.5 Exam Countdown & Reminders
        if (
            text.includes('exam countdown') || text.includes('when is my next exam') ||
            text.includes('how many days for my next exam') || text.includes('next exam date') ||
            text.includes('countdown to exam')
        ) {
            return { intent: 'personal_data', toolCandidate: 'getMyExamCountdown' };
        }

        // 2.6 Grounded Book Recommendations
        if (
            text.includes('recommend book') || text.includes('recommend books') ||
            text.includes('books for') || text.includes('books are available for') ||
            text.includes('which books can improve') || text.includes('what books should i read') ||
            text.includes('suggest books')
        ) {
            const topicMatch = message.match(/(?:for|about|in|learning|improve)\s+([a-zA-Z\s]+?)(?:\s+exam|\s+students|\s+syllabus|\s*$)/i);
            const cleanTopic = topicMatch ? topicMatch[1].trim() : '';
            return { intent: 'analytics', toolCandidate: 'getLibraryRecommendations', params: { query: cleanTopic } };
        }

        // 2.7 Complex Exam Study Acceleration & Multi-Resource Guidance
        if (
            (text.includes('exam') && (text.includes('what should i focus on') || text.includes('study plan') || text.includes('prepare') || text.includes('looking at my attendance') || text.includes('based on my attendance'))) ||
            text.includes('how should i prepare for it') || text.includes('which notes should i read') || text.includes('how should i prepare') ||
            (text.includes('study materials') && text.includes('focus on')) || text.includes('what should i study')
        ) {
            let subj = '';
            const subjMatch = message.match(/(?:for|in|my)\s+([a-zA-Z\s]+?)(?:\s+exam|\s+unit|\s+is next week|\s*$)/i);
            if (subjMatch && !['it', 'this', 'that', 'my', 'the'].includes(subjMatch[1].trim().toLowerCase())) {
                subj = subjMatch[1].trim();
            } else if (sessionContext.pendingAction?.subject || sessionContext.lastMentionedEntity?.subject) {
                subj = sessionContext.pendingAction?.subject || sessionContext.lastMentionedEntity?.subject;
            }
            return {
                intent: 'analytics',
                toolCandidate: 'getStudentComplexExamStudyPlan',
                params: { subject: subj }
            };
        }

        // 2.8 Attendance Recovery Advice & Threshold Calculations
        if (
            text.includes('how many classes can i miss') || text.includes('classes can i miss') ||
            text.includes('attendance threshold') || text.includes('which subject needs more attention') ||
            text.includes('attendance recovery') || text.includes('can i miss class') ||
            text.includes('how many classes to attend')
        ) {
            return { intent: 'analytics', toolCandidate: 'getMyAttendanceRecoveryAdvice' };
        }

        // 2.9 Holistic Cross-Module Academic Risk Assessment
        if (
            text.includes('academic risk') || text.includes('holistic performance') ||
            text.includes('my academic gaps') || text.includes('performance gaps') ||
            text.includes('overall academic status') || text.includes('holistic risk')
        ) {
            return { intent: 'analytics', toolCandidate: 'getStudentAcademicRiskAssessment' };
        }

        // 2.10 Proactive Event Alerts & Recommendations
        if (
            text.includes('proactive alerts') || text.includes('upcoming alerts') ||
            text.includes('important reminders') || text.includes('proactive notifications')
        ) {
            return { intent: 'analytics', toolCandidate: 'getStudentProactiveSignals' };
        }
    }

    // ── TEACHING STAFF (FACULTY) QUERIES (when role === 'faculty') ─────────────
    if (userContext.role === 'faculty') {
        const isLeadership = ['HOD', 'Dean'].includes(userContext.facultyPosition);

        // Timetable improvement suggestions for HOD/Dean
        if (isLeadership && (text.includes('timetable improvement') || /optimize.*(timetable|schedule)/i.test(text) || /improve.*(timetable|schedule)/i.test(text) || text.includes('timetable suggestions'))) {
            return { intent: 'institutional_query', toolCandidate: 'getTimetableImprovementSuggestions' };
        }

        // 1. Faculty Conducted Class Attendance & Absentee Queries
        if (
            text.includes('attendance') || text.includes('conducted class') || text.includes('classes conducted') ||
            (text.includes('my classes') && (text.includes('conducted') || text.includes('summary') || text.includes('present') || text.includes('absent'))) ||
            text.includes('who was absent') || text.includes('who were absent') ||
            text.includes('absent students') || text.includes('absentees') || text.includes('lowest attendance') ||
            text.includes('highest attendance') || text.includes('average attendance') || text.includes('overall attendance')
        ) {
            if (isLeadership && (text.includes('department attendance') || text.includes('dept attendance') || text.includes('all faculty'))) {
                return { intent: 'institutional_query', toolCandidate: 'getDepartmentAttendanceSummary' };
            }

            // Extract subject filter
            let subjFilter = null;
            if (text.includes('programming fundamentals') || text.includes('programming')) subjFilter = 'Programming Fundamentals';
            else if (text.includes('mathematics') || text.includes('maths') || text.includes('math')) subjFilter = 'Mathematics I';
            else if (text.includes('data structures')) subjFilter = 'Data Structures';
            else {
                const matched = (userContext.assignedSubjects || []).find(s => text.includes(s.toLowerCase()));
                if (matched) subjFilter = matched;
            }

            // Extract division filter
            let divFilter = null;
            const divMatch = message.match(/\b([1-8][A-Z]{2,4}\d?)\b/i);
            if (divMatch) {
                divFilter = divMatch[1].toUpperCase();
            }

            let queryType = 'summary';
            if (text.includes('who was absent') || text.includes('who were absent') || text.includes('absent in my last') || text.includes('absentees') || text.includes('absent students')) {
                queryType = 'absentees';
            } else if (text.includes('lowest attendance') || text.includes('worst attendance')) {
                queryType = 'lowest';
            } else if (text.includes('highest attendance') || text.includes('best attendance')) {
                queryType = 'highest';
            }

            return {
                intent: 'institutional_query',
                toolCandidate: 'getClassAttendance',
                params: {
                    subject: subjFilter,
                    division: divFilter,
                    queryType
                }
            };
        }

        // 2. Faculty Teaching Timetable & Schedule
        if (text.includes('timetable') || text.includes('schedule today') || text.includes('my lecture') || text.includes('my teaching schedule') || text.includes('when is my class') || text.includes('show my classes') || text.includes('classes today')) {
            return { intent: 'institutional_query', toolCandidate: 'getFacultyTimetable' };
        }

        // 3. Faculty Assigned Classes & Subjects
        if (text.includes('assigned subjects') || text.includes('my subjects') || text.includes('what do i teach') || text.includes('classes assigned')) {
            return { intent: 'institutional_query', toolCandidate: 'getAssignedClasses' };
        }

        // 4. Faculty Student Academic Intervention Triage
        if (
            text.includes('students need attention') || text.includes('who needs attention') ||
            text.includes('at-risk students') || text.includes('students at risk') ||
            text.includes('intervention triage') || text.includes('students requiring attention') ||
            text.includes('students need mentoring')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getFacultyStudentInterventionTriage' };
        }
    }

    // ── ADMIN QUERIES (when role === 'admin') ────────────────────────────────
    if (userContext.role === 'admin') {
        // 1. Multi-Tool: Academic Calendar Event + Targeted Fee Notifications
        if (
            (text.includes('fee deadline') || text.includes('fee payment deadline')) &&
            (text.includes('notify') || text.includes('students who still have') || text.includes('unpaid') || text.includes('outstanding fees') || text.includes('and notify'))
        ) {
            const dateMatch = message.match(/(?:on|for|from|deadline on|deadline for)\s+([0-9]{1,2}(?:st|nd|rd|th)?\s+[a-zA-Z]+(?:\s+[0-9]{4})?|[0-9]{1,2}[\/\-\.][0-9]{1,2}[\/\-\.][0-9]{2,4})/i);
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminCalendarFeeDeadlineWithNotifications',
                params: {
                    title: 'Semester Fee Payment Deadline',
                    startDate: dateMatch ? dateMatch[1].trim() : '15 September 2026'
                }
            };
        }

        // 1.1 Admin Today's Priorities Brief
        if (
            text.includes('needs my attention today') || text.includes('what needs my attention') ||
            text.includes('today\'s priorities') || text.includes('todays priorities') ||
            text.includes('what requires my attention') || text.includes('daily executive brief') ||
            text.includes('attention today')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminTodayPriorities' };
        }

        // 1.2 Academic Calendar Event Creation
        if (
            text.includes('academic calendar event') || text.includes('calendar event') ||
            text.includes('fee payment deadline') || text.includes('fee deadline') ||
            text.includes('add an event') || text.includes('create an event') ||
            text.includes('put the fee deadline in calendar') || text.includes('make a fee deadline')
        ) {
            const dateMatch = message.match(/(?:on|for|from|deadline on)\s+([0-9]{1,2}(?:st|nd|rd|th)?\s+[a-zA-Z]+(?:\s+[0-9]{4})?|[0-9]{1,2}[\/\-\.][0-9]{1,2}[\/\-\.][0-9]{2,4})/i);
            const titleMatch = message.match(/(?:for|event for|about|titled)\s+([^,\.]+?)(?:\s+on|\s+at|\s*$)/i);
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminCalendarEvent',
                params: {
                    title: titleMatch ? titleMatch[1].trim() : 'Semester Fee Payment Deadline',
                    startDate: dateMatch ? dateMatch[1].trim() : '15 September 2026',
                    eventCategory: 'University'
                }
            };
        }

        // 2. Campus Facility / Location Creation
        if (
            text.includes('create a new campus facility') || text.includes('create campus facility') ||
            text.includes('add a new campus facility') || text.includes('add campus facility') ||
            text.includes('add campus location') || text.includes('create facility') ||
            (text.includes('add') && text.includes('to the campus map')) ||
            (text.includes('add') && text.includes('hostel to the map')) ||
            (text.includes('create') && text.includes('shop')) ||
            (text.includes('create') && text.includes('stationery'))
        ) {
            const nameMatch = message.match(/(?:called|named|name is|for|add)\s+([^,\.]+?)(?:\s+hostel|\s+facility|\s+to the campus map|\s+to the map|\s*$)/i);
            const cat = text.includes('hostel') ? 'Hostel' : text.includes('shop') || text.includes('stationery') ? 'Stationery' : text.includes('food') || text.includes('canteen') ? 'Food/Canteen' : 'Academic Block';
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminCampusLocation',
                params: {
                    name: nameMatch ? nameMatch[1].trim() : 'Student Stationery Shop',
                    category: cat,
                    latitude: 22.2887,
                    longitude: 73.3634
                }
            };
        }

        // 3. Announcement / Notification Drafting
        if (
            text.includes('draft announcement') || text.includes('draft notification') ||
            text.includes('send notification') || text.includes('broadcast') ||
            text.includes('send announcement') || text.includes('publish announcement') ||
            text.includes('draft an announcement')
        ) {
            const titleMatch = message.match(/(?:about|titled|title|regarding)\s+(.+?)(?:\s+to|\s*$)/i);
            const title = titleMatch ? titleMatch[1].trim() : 'Official University Announcement';
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminNotificationDraft',
                params: {
                    title,
                    message: message,
                    targetRole: text.includes('student') ? 'student' : text.includes('faculty') ? 'faculty' : text.includes('staff') ? 'staff' : 'all'
                }
            };
        }

        // 4. Pending Location Contributions Review
        if (
            text.includes('pending location') || text.includes('location suggestions') ||
            text.includes('location contributions') || text.includes('review location') ||
            text.includes('user suggestions')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminPendingLocationContributions' };
        }

        // 5. AI Management Metrics
        if (
            text.includes('ai management') || text.includes('ai metrics') ||
            text.includes('ai statistics') || text.includes('model logs') ||
            text.includes('tool execution logs') || text.includes('feedback stats') ||
            text.includes('ai operations') || text.includes('system diagnostics')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAiManagementMetrics' };
        }

        // 6. University Overview / Enrolled Counts / Total Students
        if (
            text.includes('how many students') || text.includes('enrolled students') ||
            text.includes('university overview') || text.includes('total enrolled') ||
            text.includes('total students') || text.includes('student count') ||
            text.includes('student records') || text.includes('institutional overview') ||
            text.includes('overview of university') || text.includes('registered users') ||
            text.includes('how many user')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminUniversityOverview' };
        }

        // 7. Cross-Department Academic Performance & Risk Overview
        if (
            text.includes('highest academic risk') || text.includes('department risk') ||
            text.includes('departments have the highest academic risk') || text.includes('department performance overview') ||
            text.includes('unusually low performance') || text.includes('cross-department risk') ||
            text.includes('which departments have')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getDepartmentAcademicRiskOverview' };
        }

        // 7.1 Student Risk Analysis / Low Attendance (<75%) / Academic Risk
        if (
            text.includes('risk analysis') || text.includes('student risk') ||
            text.includes('below 75') || text.includes('lowest attendance') ||
            text.includes('attendance risk') || text.includes('at risk') ||
            text.includes('low attendance') || text.includes('attendance threshold') ||
            text.includes('failing students') || text.includes('poor attendance')
        ) {
            return { intent: 'analytics', toolCandidate: 'getAdminStudentRiskAnalysis' };
        }

        // 8. Non-Teaching Staff Operations & Distribution
        if (
            text.includes('non-teaching') || text.includes('non teaching') ||
            text.includes('staff distribution') || text.includes('staff by position') ||
            text.includes('all staff') || text.includes('staff members') ||
            text.includes('operational staff')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminNonTeachingStaffDistribution' };
        }

        // 9. Teaching Staff Workload
        if (
            (text.includes('teaching staff') && !text.includes('non-teaching') && !text.includes('non teaching')) ||
            text.includes('faculty workload') || text.includes('highest workload') ||
            text.includes('teacher workload') || text.includes('workload analysis') ||
            text.includes('workload distribution') || (text.includes('assigned subjects') && !text.includes('my subjects'))
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminTeachingStaffWorkload' };
        }

        // 10. Timetable Conflicts
        if (
            text.includes('timetable conflict') || text.includes('timetable conflicts') ||
            text.includes('schedule clash') || text.includes('slot conflict') ||
            text.includes('room clash') || text.includes('find conflicts') ||
            text.includes('clash') || text.includes('conflicts')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminTimetableConflicts' };
        }

        // 11. Timetable Proposal Generation
        if (
            text.includes('timetable proposal') || text.includes('generate timetable') ||
            text.includes('create timetable') || text.includes('schedule proposal') ||
            text.includes('generate schedule')
        ) {
            const deptMatch = message.match(/(?:for\s+)([a-zA-Z\s&]+?)(?:\s+sem|\s+semester|\s*$)/i);
            const semMatch = message.match(/(?:sem(?:ester)?\s*)(\d+)/i);
            return {
                intent: 'action_request',
                toolCandidate: 'getAdminTimetableProposal',
                params: {
                    department: deptMatch ? deptMatch[1].trim() : 'Computer Science and Engineering',
                    semester: semMatch ? parseInt(semMatch[1], 10) : 3
                }
            };
        }

        // 12. Complaints & Grievance Intelligence
        if (
            text.includes('complaint') || text.includes('complaints') ||
            text.includes('grievance') || text.includes('urgent complaints') ||
            text.includes('unresolved complaints') || text.includes('hostel complaints') ||
            text.includes('require immediate attention')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminComplaintsAnalysis' };
        }

        // 13. Document Verifications Overview
        if (
            text.includes('document verification') || text.includes('verification status') ||
            text.includes('pending verifications') || text.includes('document requirements') ||
            text.includes('unverified students') || text.includes('overdue documents')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminDocumentVerificationsOverview' };
        }

        // 14. Campus Locations Overview
        if (
            text.includes('campus locations') || text.includes('approved locations') ||
            text.includes('facility directory') || text.includes('campus facilities') ||
            text.includes('recently approved') || text.includes('facility management')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminCampusLocationsOverview' };
        }

        // 15. Financial & Fee Overview
        if (
            text.includes('fee') || text.includes('fees') ||
            text.includes('financial') || text.includes('fee statistics') ||
            text.includes('fee collection') || text.includes('revenue') ||
            text.includes('outstanding dues') || text.includes('total fee')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminFinancialOverview' };
        }

        // 16. System & Database Health
        if (
            text.includes('system health') || text.includes('database health') ||
            text.includes('database status') || text.includes('server health') ||
            text.includes('database healthy') || text.includes('database is healthy') ||
            text.includes('is the database healthy') || text.includes('system status') ||
            text.includes('server status') || text.includes('uptime')
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getAdminSystemHealth' };
        }
    }

    // ── ROLE/POSITION SPECIFIC OPERATIONS ─────────────────────────────────────
    
    // Finance Officer: Fee Reminders, Deadlines & Collection Forecasting
    if (userContext.staffPosition === 'Finance Officer' || userContext.role === 'admin') {
        if (
            (text.includes('overdue') || text.includes('pending fees') || text.includes('overdue semester fees')) &&
            (text.includes('by department') || text.includes('group them by department') || text.includes('grouped by department') || text.includes('group by department'))
        ) {
            return { intent: 'action_request', toolCandidate: 'prepareFinanceFeeRemindersByDepartment' };
        }

        if (text.includes('collection forecasting') || text.includes('collection forecast') || text.includes('collection velocity') || text.includes('fee collection forecast') || text.includes('forecasting')) {
            return { intent: 'institutional_query', toolCandidate: 'getFinanceCollectionForecasting' };
        }

        if (text.includes('create a fee payment deadline') || text.includes('fee payment deadline') || text.includes('fee deadline for semester') || text.includes('create fee deadline')) {
            const semMatch = message.match(/(?:semester|sem)\s*(\d+)/i);
            const dateMatch = message.match(/(?:on|by|deadline on|date)\s+([0-9]{1,2}(?:st|nd|rd|th)?\s+[a-zA-Z]+(?:\s+[0-9]{4})?|[0-9]{1,2}[\/\-\.][0-9]{1,2}[\/\-\.][0-9]{2,4})/i);
            return {
                intent: 'action_request',
                toolCandidate: 'prepareFinanceFeeDeadline',
                params: {
                    semester: semMatch ? semMatch[1] : '1',
                    date: dateMatch ? dateMatch[1] : '15 September 2026'
                }
            };
        }

        if (text.includes('fee reminder') || text.includes('remind students') || text.includes('send reminders') || text.includes('fees are overdue') || text.includes('overdue fees reminder')) {
            return { intent: 'action_request', toolCandidate: 'prepareFinanceFeeReminders' };
        }

        if (
            (text.includes('create') || text.includes('add') || text.includes('set')) &&
            (text.includes('fee structure') || text.includes('fee component') || text.includes('fee of') || text.includes('examination fee') || text.includes('tuition fee') || text.includes('library fee'))
        ) {
            const semMatch = message.match(/(?:semester|sem)\s*(\d+)/i);
            const amountMatch = message.match(/(?:of|amount|₹|rs\.?)\s*([0-9]+(?:,[0-9]+)*)/i) || message.match(/([0-9]{3,7})\s*(?:rupees|inr|₹)/i);
            const compMatch = message.match(/(examination fee|tuition fee|library fee|internet fee|hostel fee|laboratory fee|development fee|fee component)/i);
            const progMatch = message.match(/\b(UG|PG|Doctoral|Diploma)\b/i);
            const courseMatch = message.match(/\b(B\.?Tech|M\.?Tech|BCA|MCA|BBA|MBA|B\.?Sc|M\.?Sc|PhD)\b/i);
            const deptMatch = message.match(/\b(CSE|Computer Science|IT|Information Technology|ECE|ME|Mechanical|CE|Civil|Electrical)\b/i);
            const specMatch = message.match(/\b(Core|Artificial Intelligence|AI|Data Science|DS|Cyber Security|IoT|VLSI)\b/i);

            const deptMap = {
                'cse': 'Computer Science & Engineering',
                'computer science': 'Computer Science & Engineering',
                'it': 'Information Technology',
                'information technology': 'Information Technology',
                'ece': 'Electronics & Communication Engineering',
                'me': 'Mechanical Engineering',
                'mechanical': 'Mechanical Engineering',
                'ce': 'Civil Engineering',
                'civil': 'Civil Engineering',
                'electrical': 'Electrical Engineering'
            };

            return {
                intent: 'action_request',
                toolCandidate: 'prepareFinanceFeeStructure',
                params: {
                    program: progMatch ? progMatch[1].toUpperCase() : 'UG',
                    course: courseMatch ? (courseMatch[1].replace(/\./g, '') === 'BTech' ? 'B.Tech' : courseMatch[1]) : 'B.Tech',
                    department: deptMatch ? (deptMap[deptMatch[1].toLowerCase()] || 'Computer Science & Engineering') : 'Computer Science & Engineering',
                    specialization: specMatch ? specMatch[1] : 'Core',
                    semester: semMatch ? semMatch[1] : '1',
                    name: compMatch ? compMatch[1] : 'Tuition Fee',
                    amount: amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : 50000
                }
            };
        }

        if (
            text.includes('fee structure') || text.includes('fee for') || text.includes('how much is') ||
            text.includes('fees for') || text.includes('programs have active fee') || text.includes('active fee structure') ||
            (text.includes('fee') && (text.includes('b.tech') || text.includes('cse') || text.includes('core') || text.includes('semester')))
        ) {
            const semMatch = message.match(/(?:semester|sem)\s*(\d+)/i);
            const progMatch = message.match(/\b(UG|PG|Doctoral|Diploma)\b/i);
            const courseMatch = message.match(/\b(B\.?Tech|M\.?Tech|BCA|MCA|BBA|MBA|B\.?Sc|M\.?Sc|PhD)\b/i);
            const deptMatch = message.match(/\b(CSE|Computer Science|IT|Information Technology|ECE|ME|Mechanical|CE|Civil|Electrical)\b/i);
            const specMatch = message.match(/\b(Core|Artificial Intelligence|AI|Data Science|DS|Cyber Security|IoT|VLSI)\b/i);

            const deptMap = {
                'cse': 'Computer Science & Engineering',
                'computer science': 'Computer Science & Engineering',
                'it': 'Information Technology',
                'information technology': 'Information Technology',
                'ece': 'Electronics & Communication Engineering',
                'me': 'Mechanical Engineering',
                'mechanical': 'Mechanical Engineering',
                'ce': 'Civil Engineering',
                'civil': 'Civil Engineering',
                'electrical': 'Electrical Engineering'
            };

            return {
                intent: 'institutional_query',
                toolCandidate: 'getFinanceFeeStructures',
                params: {
                    program: progMatch ? progMatch[1].toUpperCase() : undefined,
                    course: courseMatch ? (courseMatch[1].replace(/\./g, '') === 'BTech' ? 'B.Tech' : courseMatch[1]) : undefined,
                    department: deptMatch ? (deptMap[deptMatch[1].toLowerCase()] || deptMatch[1]) : undefined,
                    specialization: specMatch ? specMatch[1] : undefined,
                    semester: semMatch ? semMatch[1] : undefined
                }
            };
        }

        if (text.includes('lookup fee') || text.includes('fee record for') || text.includes('show fees for') || text.includes('check fee for') || text.includes('fee details for')) {
            const enrollMatch = message.match(/\b(202[0-9]{8})\b/i);
            const nameMatch = message.match(/(?:for|student)\s+([a-zA-Z\s]+?)(?:\s+fees|\s+account|\s*$)/i);
            return {
                intent: 'institutional_query',
                toolCandidate: 'getStudentFeeAccountLookup',
                params: {
                    enrollmentNo: enrollMatch ? enrollMatch[1] : null,
                    studentName: (!enrollMatch && nameMatch) ? nameMatch[1].trim() : null
                }
            };
        }
    }

    // Librarian: Overdue Loans & Demand Forecasting
    if (userContext.staffPosition === 'Librarian' || userContext.role === 'admin') {
        if (text.includes('predict book demand') || text.includes('library demand') || text.includes('acquisition advice') || text.includes('forecast book demand') || text.includes('demand forecasting')) {
            return { intent: 'institutional_query', toolCandidate: 'getLibraryDemandIntelligence' };
        }
        if (text.includes('overdue by more than') || text.includes('overdue books') || text.includes('overdue loans') || text.includes('books overdue')) {
            return { intent: 'institutional_query', toolCandidate: 'getLibrarianOverdueLoans' };
        }
    }

    // Transport Manager: Pending Requests & Route Demand
    if (userContext.staffPosition === 'Transport Manager' || userContext.role === 'admin') {
        if (text.includes('demand prediction') || text.includes('transport demand') || text.includes('route utilization') || text.includes('route optimization') || text.includes('route recommendations')) {
            return { intent: 'institutional_query', toolCandidate: 'getTransportDemandIntelligence' };
        }
        if (text.includes('pending transport') || text.includes('transport requests') || text.includes('pending requests')) {
            return { intent: 'institutional_query', toolCandidate: 'getTransportPendingRequests' };
        }
    }

    // Security Officer: Security Alerts & Anomaly Intelligence
    if (userContext.staffPosition === 'Security Officer' || userContext.role === 'admin') {
        if (text.includes('anomaly intelligence') || text.includes('detect anomaly') || text.includes('security anomalies') || text.includes('incident trends') || text.includes('abnormal gate activity')) {
            return { intent: 'institutional_query', toolCandidate: 'getSecurityAnomalyIntelligence' };
        }
        if (text.includes('alert security') || text.includes('security alert') || text.includes('publish alert') || text.includes('broadcast alert')) {
            return {
                intent: 'action_request',
                toolCandidate: 'prepareSecurityAlert',
                params: {
                    title: 'Campus Security Alert',
                    message: message,
                    severity: 'High'
                }
            };
        }
    }

    // Examination Officer Queries
    if (userContext.staffPosition === 'Examination Officer' || userContext.role === 'admin') {
        if (text.includes('exam halls') || text.includes('halls allocated') || text.includes('seating capacity') || text.includes('hall allocation')) {
            return { intent: 'institutional_query', toolCandidate: 'getExamHallsOverview' };
        }
        if (text.includes('results status') || text.includes('published results') || text.includes('result publication') || text.includes('results publication') || text.includes('publication status') || text.includes('marks verification')) {
            return { intent: 'institutional_query', toolCandidate: 'getExamResultsPublicationStatus' };
        }
        if (text.includes('exam timetable') || text.includes('examination schedule') || text.includes('scheduled exams')) {
            return { intent: 'institutional_query', toolCandidate: 'getExamTimetableOverview' };
        }
    }

    // Placement Officer Queries
    if (userContext.staffPosition === 'Placement Officer' || userContext.role === 'admin') {
        if (text.includes('candidate matching') || text.includes('match candidates') || text.includes('match students') || text.includes('intelligent candidate matcher')) {
            const compMatch = message.match(/(?:for|company)\s+([a-zA-Z\s]+?)(?:\s+drive|\s+recruitment|\s*$)/i);
            return {
                intent: 'institutional_query',
                toolCandidate: 'getPlacementCandidateMatcher',
                params: { company: compMatch ? compMatch[1].trim() : '' }
            };
        }
        if (text.includes('placement statistics') || text.includes('placement overview') || text.includes('placement summary') || text.includes('recruitment stats')) {
            return { intent: 'institutional_query', toolCandidate: 'getPlacementStatisticsOverview' };
        }
        if (text.includes('eligible students') || text.includes('eligible candidates') || text.includes('matching students')) {
            const compMatch = message.match(/(?:for|company)\s+([a-zA-Z\s]+?)(?:\s+drive|\s+recruitment|\s*$)/i);
            return {
                intent: 'institutional_query',
                toolCandidate: 'getEligibleStudentsForDrive',
                params: { company: compMatch ? compMatch[1].trim() : '' }
            };
        }
        if (text.includes('placement drives') || text.includes('recruitment drives') || text.includes('upcoming drives')) {
            return { intent: 'institutional_query', toolCandidate: 'getPlacementDrivesList' };
        }
    }

    // Hostel Warden Queries
    if (['Hostel Warden', 'Administrative Officer'].includes(userContext.staffPosition) || userContext.role === 'admin') {
        if (text.includes('operational intelligence') || text.includes('hostel trends') || text.includes('maintenance priorities') || text.includes('operational risk') || text.includes('occupancy trends')) {
            return { intent: 'institutional_query', toolCandidate: 'getHostelOperationalIntelligence' };
        }
        if (text.includes('pending leaves') || text.includes('pending hostel leaves') || text.includes('leave requests awaiting approval')) {
            return { intent: 'institutional_query', toolCandidate: 'getPendingHostelLeaves' };
        }
        if (text.includes('room availability') || text.includes('hostel occupancy') || text.includes('vacant beds') || text.includes('bed occupancy')) {
            return { intent: 'institutional_query', toolCandidate: 'getHostelRoomAvailability' };
        }
        if (text.includes('hostel complaints') || text.includes('maintenance issues') || text.includes('mess complaints')) {
            return { intent: 'institutional_query', toolCandidate: 'getHostelComplaintsList' };
        }
        if (text.includes('residents summary') || text.includes('hostel overview') || text.includes('total residents')) {
            return { intent: 'institutional_query', toolCandidate: 'getHostelResidentsSummary' };
        }
    }

    // User Location Suggestions (Any Role: Student, Faculty, Staff)
    if (
        (text.includes('i am in') && text.includes('add this')) ||
        text.includes('suggest location') || text.includes('suggest campus location') ||
        text.includes('submit location') || text.includes('suggest a location') ||
        (text.includes('add this') && text.includes('to the map'))
    ) {
        const nameMatch = message.match(/(?:in|add)\s+([^,\.]+?)(?:\s+hostel|\s+to the map|\s+to map|\s*$)/i);
        return {
            intent: 'action_request',
            toolCandidate: 'prepareUserCampusLocationSuggestion',
            params: {
                name: nameMatch ? nameMatch[1].trim() : 'Sardar Bhawan A',
                category: text.includes('hostel') ? 'Hostel' : 'Other',
                latitude: 22.2887,
                longitude: 73.3634
            }
        };
    }

    // Structured AI Memory Preferences (Any Role)
    if (
        text.includes('always give me') || text.includes('my preference is') ||
        text.includes('remember that') || text.includes('prefer short') ||
        text.includes('save my preference')
    ) {
        return {
            intent: 'personal_data',
            toolCandidate: 'updateUserAiPreference',
            params: {
                key: 'interaction_style',
                value: message
            }
        };
    }
    if (text.includes('my ai preference') || text.includes('what have you remembered') || text.includes('show my preference')) {
        return { intent: 'personal_data', toolCandidate: 'getUserAiPreferences' };
    }

    // 2.5 Campus Navigation & Class Locator
    // "Where is the X" / "Where is my class" are always location queries, even when
    // X is library/hostel/room — they precede topic rules so "where is the library?"
    // resolves to campus navigation, not a book-loan query.
    if (/next class|next lecture|next lab|where(?:'s|\s+is)\s+my\s+class/.test(text)) {
        return { intent: 'campus_navigation', toolCandidate: 'getNextClassLocation', params: {} };
    }
    if (/\bwhere(?:'s|\s+is)\s+(the|my|a)?\s*\w+\b/.test(text) &&
        (/\bwhere\b/.test(text) || /\b(where is the|where's the)\b/i.test(text))) {
        const cleanLoc = message
            .replace(/^\s*(where'?s\s+the|where'?s\s+my|where\s+is\s+the|where\s+is\s+my|where\s+is|where\s+are)\s+/i, '')
            .replace(/[\s,;:!?.'"()]+$/g, '')
            .trim();
        return { intent: 'campus_navigation', toolCandidate: 'getCampusLocationInfo', params: { locationName: cleanLoc || message } };
    }

    if (text.includes('attendance') || text.includes('percentage') || text.includes('classes attended')) {
        if (userContext.role === 'student') {
            if (text.includes('reach') || text.includes('needed') || text.includes('predict') || text.includes('bunk') || text.includes('miss')) {
                return { intent: 'analytics', toolCandidate: 'getMyAttendancePrediction' };
            }
            return { intent: 'personal_data', toolCandidate: 'getMyAttendance' };
        } else if (userContext.role === 'faculty') {
            if (['HOD', 'Dean'].includes(userContext.facultyPosition)) {
                return { intent: 'institutional_query', toolCandidate: 'getDepartmentAttendanceSummary' };
            }
            return { intent: 'institutional_query', toolCandidate: 'getClassAttendance' };
        }
    }

    if (text.includes('timetable') || text.includes('schedule today') || text.includes('my class')) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyTimetable' };
        if (userContext.role === 'faculty') return { intent: 'institutional_query', toolCandidate: 'getFacultyTimetable' };
        if (userContext.staffPosition === 'Examination Officer') return { intent: 'institutional_query', toolCandidate: 'getExamTimetableOverview' };
    }

    if (/\b(exam|exams|examination|examinations|mid term|end term|hall ticket)\b/i.test(text)) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyExamSchedule' };
        if (userContext.staffPosition === 'Examination Officer') return { intent: 'institutional_query', toolCandidate: 'getExamTimetableOverview' };
    }

    if (/\b(assignment|assignments|homework|submission|submissions)\b/i.test(text)) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyAssignments' };
    }

    if (/\b(fee|fees|dues|receipt|receipts|fee payment)\b/i.test(text)) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyFees' };
        if (userContext.staffPosition === 'Finance Officer' || userContext.isSuperAdmin) return { intent: 'institutional_query', toolCandidate: 'getFeeAccountsOverview' };
    }

    if (text.includes('library') || text.includes('borrowed') || text.includes('fine') || text.includes('return date') || text.includes('what books') || text.includes('my books') || text.includes('books do i') || text.includes('issued books') || text.includes('overdue books')) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyLibraryLoans' };
        if (userContext.staffPosition === 'Librarian' || userContext.isSuperAdmin) return { intent: 'institutional_query', toolCandidate: 'getLibraryInventoryOverview' };
    }

    if (text.includes('search book') || text.includes('find book') || text.includes('author') || text.includes('isbn') || text.includes('recommend book') || text.includes('book recommendation')) {
        return { intent: 'institutional_query', toolCandidate: 'searchLibraryCatalog', params: { query: message } };
    }

    if (text.includes('hostel') || text.includes('room number') || text.includes('my room') || text.includes('bed') || text.includes('which hostel') || text.includes('hostel room')) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyHostelDetails' };
        if (['Hostel Warden', 'Administrative Officer'].includes(userContext.staffPosition) || userContext.isSuperAdmin) {
            return { intent: 'institutional_query', toolCandidate: 'getHostelResidentsSummary' };
        }
    }

    if (/\b(bus|buses|transport|route|driver)\b/i.test(text)) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyTransport' };
        if (userContext.staffPosition === 'Transport Manager' || userContext.isSuperAdmin) {
            return { intent: 'institutional_query', toolCandidate: 'getTransportRoutesOverview' };
        }
    }

    if (text.includes('placement') || text.includes('drive') || text.includes('company') || text.includes('package') || text.includes('ctc') || text.includes('internship')) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyPlacementData' };
        if (userContext.staffPosition === 'Placement Officer' || userContext.isSuperAdmin) {
            return { intent: 'institutional_query', toolCandidate: 'getPlacementDrivesList' };
        }
    }

    if (text.includes('incident') || text.includes('security') || text.includes('hazard') || text.includes('safety') || text.includes('gate') || text.includes('visitor') || text.includes('lost and found') || text.includes('lost & found') || text.includes('security alert')) {
        if (userContext.staffPosition === 'Security Officer' || userContext.isSuperAdmin) {
            if (text.includes('incident')) return { intent: 'institutional_query', toolCandidate: 'getSecurityIncidents' };
            if (text.includes('visitor')) return { intent: 'institutional_query', toolCandidate: 'getActiveVisitors' };
            if (text.includes('gate')) return { intent: 'institutional_query', toolCandidate: 'getGateActivitySummary' };
            if (text.includes('hazard') || text.includes('safety')) return { intent: 'institutional_query', toolCandidate: 'getSafetyReports' };
            if (text.includes('alert')) return { intent: 'institutional_query', toolCandidate: 'getSecurityAlerts' };
            return { intent: 'institutional_query', toolCandidate: 'getSecurityOverview' };
        }
    }

    if (text.includes('document') || text.includes('verification') || text.includes('marksheet') || text.includes('certificate') || text.includes('unverified') || text.includes('overdue')) {
        if (userContext.staffPosition === 'Registrar' || userContext.isSuperAdmin) {
            return { intent: 'institutional_query', toolCandidate: 'getRegistrarVerificationStats' };
        }
        return { intent: 'personal_data', toolCandidate: 'getMyVerificationStatus' };
    }

    // 3. Location / Campus Navigation
    if (text.includes('where is') || text.includes('how to reach') || text.includes('location of') || /\b(lab|room|block)\b/i.test(text)) {
        const cleanLoc = message
            .replace(/^\s*(where\s+is|where\s+are|how\s+do\s+i\s+reach|how\s+to\s+reach|location\s+of|navigate\s+to|find)\s+/i, '')
            .replace(/^the\s+/i, '')
            .replace(/[\s,;:!?.'"()]+$/g, '')
            .trim();
        return { intent: 'campus_navigation', toolCandidate: 'getCampusLocationInfo', params: { locationName: cleanLoc || message } };
    }

    // 4. University Documents / Study Material RAG
    if (text.includes('chapter') || text.includes('notes') || text.includes('study material') || text.includes('summarize') || text.includes('syllabus') || text.includes('circular')) {
        return { intent: 'document_rag', toolCandidate: 'queryStudyMaterialRAG', params: { query: message } };
    }

    // 5. Educational / General Concepts (Semantic & Typo-tolerant)
    const normText = normalizeEducationalText(text);
    if (
        normText.includes('explain') || normText.includes('teach me') || normText.includes('what is') || normText.includes('what are') ||
        normText.includes('how does') || normText.includes('difference between') || normText.includes('give me an example') ||
        normText.includes('normalization') || normText.includes('denormalization') || normText.includes('1nf') || normText.includes('2nf') || normText.includes('3nf') || normText.includes('bcnf') ||
        normText.includes('primary key') || normText.includes('foreign key') || normText.includes('candidate key') || normText.includes('super key') ||
        normText.includes('recursion') || normText.includes('tcp') || normText.includes('udp') || normText.includes('osi') ||
        normText.includes('operating system') || normText.includes('dbms') || normText.includes('sql') || normText.includes('nosql') || normText.includes('acid') ||
        normText.includes('gate') || normText.includes('career') || normText.includes('scholarship') || normText.includes('algorithm') || normText.includes('data structure') ||
        normText.includes('kya hai') || normText.includes('batao') || normText.includes('concept') || normText.includes('define') ||
        normText.includes('example of') || normText.includes('like a beginner') || normText.includes('simply')
    ) {
        return { intent: 'educational_qa', toolCandidate: 'explainEducationalConcept', params: { concept: message } };
    }

    // Default
    return { intent: 'general_help' };
};

/**
 * Formats tool results into clean, professional Markdown with structured FACT, ANALYSIS, and ACTION cards.
 * @param {string} toolName 
 * @param {Object} data 
 * @param {string} userQuery 
 * @returns {string} Structured response
 */
const formatToolResponse = (toolName, data, userQuery) => {
    if (!data) return 'I could not find that information in UniHub records.';

    switch (toolName) {
        case 'getMyAcademicProfile': {
            if (data.message) return data.message;
            let md = `### 🎓 Your Academic Profile & Enrollment Details\n\n`;
            md += `**FACT:**\n`;
            md += `- **Full Name:** **${data.name}**\n`;
            md += `- **Enrollment Number:** \`${data.enrollmentNumber}\`\n`;
            md += `- **Enrolled Course / Degree:** **${data.course}** (${data.program})\n`;
            md += `- **Department:** **${data.department}**\n`;
            md += `- **Current Semester:** **Semester ${data.semester}**\n`;
            md += `- **Division:** **Division ${data.division}** (Roll No: \`${data.rollNumber}\`)\n`;
            md += `- **Specialization:** ${data.specialization}\n`;
            md += `- **Campus Status:** ${data.isHostelite ? `Hostel Resident (${data.hostelDetails})` : 'Day Scholar'}\n\n`;
            md += `**SUMMARY:** You are actively enrolled in **${data.degree}**, currently in **Semester ${data.semester}**, assigned to **Division ${data.division}**.\n\n`;
            md += `**SOURCE:** UniHub Verified Academic Records & Student Registry.`;
            return md;
        }

        case 'getMyEnrolledSubjects': {
            if (data.message) return data.message;
            const subjects = data.subjects || [];
            const count = data.count || subjects.length;
            const courseLabel = (data.student && data.student.course) ? data.student.course : 'B.Tech';
            let md = `### 📚 Your Enrolled Subjects (Sem ${data.semester}, Div ${data.division})\n\n`;
            md += `**FACT:** You are currently enrolled in **${count} subject${count !== 1 ? 's' : ''}** `;
            md += `in **${data.department}** (${courseLabel}, Semester ${data.semester}, Division ${data.division}):\n\n`;
            if (subjects.length > 0) {
                subjects.forEach((s, idx) => {
                    const code = s.code ? ` (\`${s.code}\`)` : '';
                    const credits = s.credits != null ? ` — ${s.credits} Credits` : '';
                    const facultyText = s.faculty ? `*${s.faculty}*` : '*(Not yet assigned)*';
                    md += `**${idx + 1}. ${s.name}**${code}\n`;
                    md += `   - Type: ${s.type}${credits}\n`;
                    md += `   - Faculty: ${facultyText}\n`;
                });
            } else {
                md += `No active enrolled subjects were found for your current semester and division.\n`;
                md += `This may mean your course allocation has not been finalized yet. Please contact your department office.\n`;
            }
            md += `\n**SOURCE:** UniHub Course Allocation Registry — Semester ${data.semester}, Division ${data.division}.`;
            return md;
        }

        case 'getMyFacultyMembers': {
            if (data.message) return data.message;
            let md = `### 👨‍🏫 Your Department Faculty & Teachers\n\n`;
            md += `**FACT:** Department of **${data.department}**:\n\n`;
            if (data.facultyMembers && data.facultyMembers.length > 0) {
                data.facultyMembers.forEach(f => {
                    const subj = (f.subjects && f.subjects.length > 0) ? f.subjects.join(', ') : 'Department Faculty';
                    md += `- **${f.name}** (${f.position})\n`;
                    md += `  - Email: \`${f.email}\` · Teaching: *${subj}*\n`;
                });
            } else {
                md += `- No faculty members found for ${data.department}.\n`;
            }
            md += `\n**SOURCE:** UniHub Faculty Directory & Course Allocation.`;
            return md;
        }

        case 'getMyResults': {
            if (!data.hasResults) return data.message || 'No published semester results found.';
            let md = `### 🏆 Your Academic Results & CGPA\n\n`;
            data.results.forEach(r => {
                md += `#### Semester ${r.semester} Examination:\n`;
                md += `- **SGPA:** **${r.sgpa}** · **CGPA:** **${r.cgpa}** · Status: \`${r.status}\`\n`;
                if (r.subjects && r.subjects.length > 0) {
                    r.subjects.forEach(s => {
                        md += `  - ${s.subjectName || s.name}: Grade \`${s.grade || s.marks}\`\n`;
                    });
                }
                md += `\n`;
            });
            md += `**SOURCE:** UniHub Examination Office & Controller of Examinations.`;
            return md;
        }

        case 'getMyAttendance': {
            const { overall, bySubject } = data;
            let md = `### 📊 Your Attendance Summary\n\n`;
            md += `**FACT:** You have attended **${overall.classesAttended} out of ${overall.classesHeld} classes** (${overall.currentPercentage}% overall).\n\n`;
            md += `**ANALYSIS:** ${overall.summary}\n\n`;
            
            if (bySubject && bySubject.length > 0) {
                md += `#### Subject-wise Breakdown:\n`;
                bySubject.forEach(s => {
                    const icon = s.isAboveThreshold ? '🟢' : '🔴';
                    md += `- ${icon} **${s.subject}**: ${s.classesAttended}/${s.classesHeld} (${s.percentage}%)\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Academic Attendance Records.`;
            return md;
        }

        case 'getMyAttendancePrediction': {
            let md = `### 📈 Attendance Trajectory & Recovery Analysis\n\n`;
            md += `**FACT:** Current attendance is **${data.currentPercentage}%** (Target: ${data.targetPercentage}%).\n\n`;
            md += `**ANALYSIS:**\n`;
            if (data.isAboveThreshold) {
                md += `- You are currently **safe** above the ${data.targetPercentage}% threshold.\n`;
                md += `- You can miss up to **${data.bunkableClasses} upcoming classes** and still maintain the required attendance.\n`;
            } else {
                md += `- You are currently **${data.deficitPercentage}% below** the ${data.targetPercentage}% requirement.\n`;
                md += `- You must attend the next **${data.classesNeededForTarget} consecutive classes** without absence to reach ${data.targetPercentage}%.\n`;
            }
            md += `\n**ACTION:** Prioritize attending upcoming lectures to avoid exam registration flags.\n`;
            md += `**SOURCE:** Deterministic UniHub Attendance Engine.`;
            return md;
        }

        case 'getMyTimetable': {
            if (data.message) return data.message;
            let md = `### 🗓️ Your Timetable (Div ${data.division}, Sem ${data.semester})\n\n`;
            (data.schedule || []).forEach(day => {
                if (day.slots && day.slots.length > 0) {
                    md += `**${day.day}:**\n`;
                    day.slots.forEach(s => {
                        md += `- \`${s.time || 'Class'}\` — **${s.subject}** (${s.facultyName || 'Faculty'}) ${s.roomName ? `· Room: ${s.roomName}` : ''}\n`;
                    });
                    md += `\n`;
                }
            });
            md += `**SOURCE:** Published Department Timetable.`;
            return md;
        }

        case 'getMyFees': {
            let md = `### 💳 Student Fee Status\n\n`;
            md += `**FACT:**\n`;
            md += `- **Total Academic Fees:** ₹${Number(data.totalFees || 0).toLocaleString('en-IN')}\n`;
            md += `- **Paid Amount:** ₹${Number(data.paidAmount || 0).toLocaleString('en-IN')}\n`;
            md += `- **Outstanding Dues:** ₹${Number(data.outstandingDues || 0).toLocaleString('en-IN')}\n`;
            md += `- **Status:** \`${data.paymentStatus || 'No Dues Recorded'}\`\n\n`;
            if (data.recentTransactions && data.recentTransactions.length > 0) {
                md += `#### Recent Transactions:\n`;
                data.recentTransactions.forEach(t => {
                    md += `- Receipt **${t.receiptNo}**: ₹${Number(t.amount || 0).toLocaleString('en-IN')} (${t.status}) on ${t.date}\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Finance Accounting Ledger.`;
            return md;
        }

        case 'getMyLibraryLoans': {
            let md = `### 📚 Library Borrowing Record\n\n`;
            if (data.activeLoansCount === 0) {
                md += `You currently have **no active book loans** borrowed from the library.\n`;
            } else {
                md += `You have **${data.activeLoansCount} active book(s)**:\n`;
                data.activeLoans.forEach(b => {
                    const status = b.isOverdue ? '⚠️ Overdue' : 'Due: ' + b.dueDate;
                    md += `- **${b.bookTitle}** by ${b.author} (${status})\n`;
                });
            }
            md += `\n**SOURCE:** Central Library Management System.`;
            return md;
        }

        case 'searchLibraryCatalog': {
            let md = `### 🔍 Library Search Results (${data.resultsCount} found)\n\n`;
            if (data.resultsCount === 0) {
                md += `No titles matched your query in the library catalog.\n`;
            } else {
                data.books.forEach(b => {
                    md += `- 📖 **${b.title}** by *${b.author}*\n`;
                    md += `  - Copies Available: **${b.availableCopies} / ${b.totalCopies}** · Location: ${b.shelfLocation}\n`;
                });
            }
            md += `\n**SOURCE:** Central Library Catalog.`;
            return md;
        }

        case 'getCampusLocationInfo': {
            if (data.isExternalCampus) {
                return `📍 **Campus Limitation Notice:** ${data.message}`;
            }

            let md = `### 📍 Parul University Campus Navigation\n\n`;
            if (data.locations && data.locations.length > 0) {
                md += `**Found ${data.locations.length} verified location(s) for "${data.query}":**\n\n`;
                data.locations.forEach(loc => {
                    md += `#### 🏛️ ${loc.name} (${loc.category})\n`;
                    md += `- **Building / Block:** ${loc.buildingName || 'Main Campus Area'} · **Floor:** ${loc.floor}\n`;
                    if (loc.roomNumbers && loc.roomNumbers.length > 0) {
                        md += `- **Rooms / Facilities:** \`${loc.roomNumbers.join('`, `')}\`\n`;
                    }
                    if (loc.description) {
                        md += `- **Details:** ${loc.description}\n`;
                    }
                    md += `- **Coordinates:** \`${loc.coordinates.latitude}, ${loc.coordinates.longitude}\` (Verified Destination)\n\n`;
                });
            } else if (data.rooms && data.rooms.length > 0) {
                md += `#### Verified Classrooms:\n`;
                data.rooms.forEach(r => {
                    md += `- **${r.roomNumber}**: ${r.building} (${r.floor})\n`;
                });
            } else {
                md += `I couldn't find a verified location for **"${data.query}"** in the current Parul University — Vadodara Main Campus map.\n`;
            }
            md += `\n**SOURCE:** Parul University Verified Campus GIS Directory.`;
            return md;
        }

        case 'getNextClassLocation': {
            if (!data.hasClass) {
                return `### 📍 Next Class Location\n\n${data.message || 'No upcoming class is currently published in your timetable.'}\n\n**SOURCE:** Published Timetable.`;
            }
            let md = `### 📍 Next Class Location & Navigation\n\n`;
            md += `**FACT:**\n`;
            md += `- **Subject:** ${data.subject}\n`;
            md += `- **Time Slot:** ${data.time}\n`;
            md += `- **Assigned Room:** \`${data.roomNumber}\`\n\n`;

            if (data.isVerified && data.location) {
                md += `**VERIFIED CAMPUS LOCATION:**\n`;
                md += `- **Building:** ${data.location.buildingName || data.location.name}\n`;
                md += `- **Floor:** ${data.location.floor}\n`;
                md += `- **Category:** ${data.location.category}\n`;
                md += `- **Campus Coordinates:** \`${data.location.coordinates.latitude}, ${data.location.coordinates.longitude}\`\n\n`;
                md += `**ACTION:** Open the **Campus Map** tab to view the live walking route to **${data.location.name}**.\n`;
            } else {
                md += `⚠️ *The room "${data.roomNumber}" is listed in your timetable, but its precise GPS coordinate is currently pending map verification.*\n`;
            }
            md += `\n**SOURCE:** Published Timetable & Parul University Verified Map.`;
            return md;
        }

        case 'getNavigationRoute': {
            if (!data.found) {
                return data.message || 'Unable to establish a verified walking route.';
            }
            if (!data.hasOrigin && data.destination) {
                const d = data.destination;
                return `### 📍 Campus Navigation — ${d.name} (${d.category})\n\n`
                    + `**Verified Destination:** ${d.name} · **Building/Block:** ${d.buildingName || 'Main Campus Area'} · **Floor:** ${d.floor}\n\n`
                    + `To receive live walking directions to **${d.name}**, please choose your **starting point** on the Campus Map:\n`
                    + `- **Current Location** (your device's real GPS), **or**\n`
                    + `- a **verified campus location** from the drop-down list.\n\n`
                    + `Your GPS is always kept as your real device location and is never replaced with a campus coordinate.\n\n`
                    + `**SOURCE:** Parul University Verified Campus GIS Directory.`;
            }
            const { route } = data;
            const originLabel = route.origin?.name || 'Current Location';
            const destLabel = route.destination?.name || 'Destination';
            let md = `### 🚶 Campus Walking Directions\n\n`;
            md += `**ROUTE:** **${originLabel}** ➔ **${destLabel}**\n\n`;
            md += `**METRICS:** Distance: **${route.distanceText}** · Est. Walking Time: **~${route.walkingTimeText || route.walkingMinutes + ' min'}**\n\n`;
            if (route.geofenceStatus) {
                md += `**STATUS:** ${route.geofenceStatus}\n\n`;
            }
            md += `#### Step-by-Step Pathway Instructions:\n`;
            (route.steps || []).forEach((step, idx) => {
                md += `${idx + 1}. ${step}\n`;
            });
            if (route.indoorNote) {
                md += `\n> ℹ️ ${route.indoorNote}\n`;
            }
            md += `\n**SOURCE:** Parul University Vadodara Main Campus Topology.`;
            return md;
        }

        case 'queryStudyMaterialRAG': {
            if (data.matchedChunksCount === 0) {
                return `I searched your department study notes and circulars, but found no authorized materials matching "${data.query}".`;
            }
            let md = `### 📄 Authorized Study Material & Notes\n\n`;
            data.chunks.forEach((chunk, i) => {
                md += `#### Source ${i + 1}: ${chunk.title} (${chunk.subject || chunk.department})\n`;
                md += `> ${chunk.content}\n\n`;
            });
            md += `**SOURCE:** Faculty Courseware & Department Circulars Repository.`;
            return md;
        }

        case 'explainEducationalConcept': {
            if (data.data) {
                const d = data.data;
                const isBeginner = userQuery.toLowerCase().includes('beginner') || userQuery.toLowerCase().includes('simply') || userQuery.toLowerCase().includes('simple');
                let md = `### 🎓 Educational Concept: ${d.topic}\n\n`;
                if (d.category) {
                    md += `*Discipline / Area: ${d.category}*\n\n`;
                }

                if (isBeginner && d.beginnerSummary) {
                    md += `💡 **Simple Analogy (For Beginners):**\n${d.beginnerSummary}\n\n`;
                } else {
                    md += `**OVERVIEW:**\n${d.summary || ''}\n\n`;
                }

                if (d.forms && d.forms.length > 0) {
                    md += `#### Key Principles / Rules:\n`;
                    d.forms.forEach(f => {
                        md += `- **${f.form}**: ${f.rule}\n`;
                        if (f.example) {
                            md += `  - *Example:* ${f.example}\n`;
                        }
                    });
                    md += `\n`;
                }

                if (d.example) {
                    md += `#### 🔍 ${d.example.title || 'Practical Example'}:\n`;
                    if (d.example.unnormalized) md += `- ${d.example.unnormalized}\n`;
                    if (d.example.step1) md += `- ${d.example.step1}\n`;
                    if (d.example.step2) md += `- ${d.example.step2}\n`;
                    if (d.example.step3) md += `- ${d.example.step3}\n`;
                    md += `\n`;
                }

                if (d.keyComparisons && d.keyComparisons.length > 0) {
                    md += `#### ⚖️ Comparison Table:\n`;
                    md += `| Aspect | Normalization | Denormalization |\n`;
                    md += `| :--- | :--- | :--- |\n`;
                    d.keyComparisons.forEach(c => {
                        md += `| **${c.aspect}** | ${c.normalization} | ${c.denormalization} |\n`;
                    });
                    md += `\n`;
                }

                if (d.differenceWithDenormalization) {
                    md += `#### ⚖️ Normalization vs Denormalization:\n${d.differenceWithDenormalization}\n\n`;
                }

                if (d.strategy) {
                    md += `#### Preparation Strategy:\n`;
                    d.strategy.forEach(s => md += `- ${s}\n`);
                    md += `\n`;
                }

                if (d.pathways) {
                    md += `#### Career Pathways:\n`;
                    d.pathways.forEach(p => md += `- **${p.path}**: ${p.desc}\n`);
                    md += `\n`;
                }

                if (d.opportunities) {
                    md += `#### Available Schemes:\n`;
                    d.opportunities.forEach(o => md += `- ${o}\n`);
                    md += `\n`;
                }

                if (d.examTip) {
                    md += `> 💡 **Exam Tip:** ${d.examTip}\n\n`;
                }

                md += `**SOURCE:** UniHub Educational Knowledge Base & Academic Curriculum.`;
                return md;
            }
            return data.guidance || 'I am ready to explain any computer science, engineering, or syllabus concept. Ask me about DBMS Normalization, Operating Systems, TCP/IP, Data Structures, GATE Preparation, and more!';
        }

        case 'getMyExamSchedule': {
            if (data.message) return data.message;
            let md = `### 📝 Your Exam Schedule & Seating Allotment\n\n`;
            if (!data.exams || data.exams.length === 0) {
                md += `No upcoming exams scheduled for your semester at this moment.\n`;
            } else {
                md += `**FACT:** You have **${data.exams.length} scheduled exam(s)**:\n\n`;
                data.exams.forEach(e => {
                    md += `#### 📖 ${e.subject} (${e.examType || 'End Term'})\n`;
                    md += `- **Date & Time:** \`${e.date}\` at \`${e.timeSlot || '09:00 - 12:00'}\`\n`;
                    md += `- **Hall / Room:** **${e.hall || 'Assigned Examination Hall'}** · **Seat:** \`${e.seatNumber || 'Assigned in Hall'}\`\n\n`;
                });
            }
            md += `**SOURCE:** Controller of Examinations & Published Exam Timetable.`;
            return md;
        }

        case 'getMyAssignments': {
            if (data.message) return data.message;
            let md = `### 📋 Your Coursework & Assignments\n\n`;
            if (!data.assignments || data.assignments.length === 0) {
                md += `You have **no pending assignments** due at this moment.\n`;
            } else {
                data.assignments.forEach(a => {
                    const subStatus = a.isSubmitted ? '✅ Submitted' : '⏳ Pending';
                    md += `- **${a.title}** (${a.subject}) · ${subStatus}\n`;
                    md += `  - Due Date: \`${a.dueDate}\` · Max Marks: ${a.maxMarks}\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Academic Assignments & Submissions Registry.`;
            return md;
        }

        case 'getMyHostelDetails': {
            let md = `### 🏠 Hostel & Accommodation Details\n\n`;
            if (!data.isHostelite) {
                md += `**FACT:** You are currently registered as a **Day Scholar**.\n\n`;
                md += `If you wish to apply for hostel accommodation, please contact the Chief Warden's Office or submit a request under Hostel Services.\n`;
            } else {
                md += `**FACT:**\n`;
                md += `- **Hostel Block:** **${data.hostelName || 'Main Campus Hostel'}**\n`;
                md += `- **Room Number:** **Room ${data.roomNumber}**\n`;
                md += `- **Bed Number:** **Bed ${data.bedNumber || '1'}**\n\n`;
                if (data.recentLeaves && data.recentLeaves.length > 0) {
                    md += `#### Recent Leave Requests:\n`;
                    data.recentLeaves.forEach(l => {
                        md += `- ${l.startDate} to ${l.endDate}: \`${l.status}\` (${l.reason})\n`;
                    });
                    md += `\n`;
                }
            }
            md += `**SOURCE:** UniHub Central Hostel Management System.`;
            return md;
        }

        case 'getMyTransport': {
            let md = `### 🚌 University Transport Details\n\n`;
            if (!data.isRegistered) {
                md += `**FACT:** You are currently **not registered** for university bus transport services.\n`;
            } else {
                md += `**FACT:**\n`;
                md += `- **Route:** **${data.routeName}** (Bus No: \`${data.vehicleNumber}\`)\n`;
                md += `- **Pickup Stop:** **${data.pickupStop}** · Pickup Time: \`${data.pickupTime}\`\n`;
                md += `- **Driver Contact:** ${data.driverName} (\`${data.driverPhone}\`)\n\n`;
            }
            md += `**SOURCE:** UniHub Campus Transport & Fleet Management.`;
            return md;
        }

        case 'getMyPlacementData': {
            let md = `### 💼 Training & Placement Office Updates\n\n`;
            md += `**FACT:** Eligible Placement Drives (${data.eligibleDrivesCount || 0} active):\n\n`;
            if (data.drives && data.drives.length > 0) {
                data.drives.forEach(d => {
                    md += `- **${d.companyName}** — *${d.jobRole}*\n`;
                    md += `  - Package: **${d.ctc}** · Deadline: \`${d.deadline}\`\n`;
                });
            } else {
                md += `- No active drives currently matching your eligibility criteria.\n`;
            }
            md += `\n**SOURCE:** Corporate Relations & Placement Cell.`;
            return md;
        }

        case 'prepareHostelLeave': {
            // Denied (day scholar / no allocation)
            if (data.denied) {
                return `### 🏠 Hostel Leave Application\n\n🚫 **${data.message}**\n\n**SOURCE:** UniHub Hostel Management System.`;
            }
            // Missing fields — ask the student
            if (!data.isComplete) {
                if (data.error) return `### 🏠 Hostel Leave Application\n\n⚠️ **${data.error}**\n\nPlease provide valid dates (e.g. \`1/09/2026 to 7/09/2026\`).`;
                return `### 🏠 Hostel Leave Application\n\n${data.promptMessage || 'Please provide the required details to continue.'}`;
            }
            // Confirmation ready
            const s = data.summary;
            let md = `### 🏠 Hostel Leave — Please Confirm\n\n`;
            md += `**Your Application Details:**\n`;
            md += `- **Hostel:** ${s.hostelName} · Room **${s.roomNumber}** / Bed **${s.bedNumber}**\n`;
            md += `- **Type:** ${s.leaveType}\n`;
            md += `- **Period:** \`${s.fromDateFormatted || s.fromDate}\` → \`${s.toDateFormatted || s.toDate}\` (${s.nights} night${s.nights !== 1 ? 's' : ''})\n`;
            md += `- **Reason:** "${s.reason}"\n`;
            if (s.destination && s.destination !== 'Not specified') md += `- **Destination:** ${s.destination}\n`;
            md += `\n> ⚠️ Once confirmed, your Hostel Warden will be notified immediately.\n\n`;
            md += `**Click "Confirm & Submit" below to submit your application, or say "cancel" to abort.**`;
            return md;
        }

        case 'executeHostelLeave': {
            if (!data.success) {
                return `### 🏠 Hostel Leave — Submission Failed\n\n⚠️ **${data.error || 'An error occurred. Please try again or contact the Hostel Warden directly.'}**`;
            }
            let md = `### ✅ Hostel Leave Submitted Successfully\n\n`;
            md += `**FACT:**\n`;
            md += `- **Reference ID:** \`#${(data.leaveId || '').toString().slice(-6).toUpperCase() || 'N/A'}\`\n`;
            md += `- **Type:** ${data.leaveType}\n`;
            md += `- **Period:** ${data.fromDate} → ${data.toDate}\n`;
            md += `- **Hostel:** ${data.hostelName} · Room ${data.roomNumber}\n`;
            md += `- **Status:** \`${data.status}\` (pending warden review)\n\n`;
            md += `**ACTION:** Your Hostel Warden has been notified. Track the status under **Hostel → My Leaves**.\n\n`;
            md += `**SOURCE:** UniHub Hostel Management System.`;
            return md;
        }

        case 'getSecurityOverview': {
            const s = data.summary || {};
            let md = `### 🛡️ Campus Security & Operations Overview\n\n`;
            md += `**Operational Status:** \`${data.operationalStatus || 'NORMAL'}\`\n\n`;
            md += `**Live Campus Summary:**\n`;
            md += `- 🚨 **Open Incidents:** ${s.openIncidentsCount || 0} under investigation\n`;
            md += `- 👥 **Active Visitors:** ${s.activeVisitorsOnCampus || 0} checked in on campus\n`;
            md += `- 🚗 **Today's Gate Traffic:** ${s.todayGateMovements?.total || 0} movements (${s.todayGateMovements?.entries || 0} In / ${s.todayGateMovements?.exits || 0} Out)\n`;
            md += `- ⚠️ **Active Security Alerts:** ${s.activeAlertsCount || 0}\n`;
            md += `- 🦺 **Open Safety Hazards:** ${s.openSafetyHazardsCount || 0} pending remediation\n`;
            md += `- 📦 **Lost & Found Custody:** ${s.heldLostFoundItemsCount || 0} items held\n\n`;
            md += `**SOURCE:** UniHub Campus Security & Safety Operations.`;
            return md;
        }

        case 'getSecurityIncidents': {
            let md = `### 🚨 Security Incident Reports (${data.totalFound || 0} records)\n\n`;
            if (data.incidents && data.incidents.length > 0) {
                data.incidents.forEach(inc => {
                    md += `- **[${inc.incidentNumber}] ${inc.title}**\n`;
                    md += `  - Type: \`${inc.type}\` · Severity: \`${inc.severity}\` · Status: **${inc.status}**\n`;
                    md += `  - Location: ${inc.location} · Date: ${new Date(inc.date).toLocaleDateString()}\n`;
                });
            } else {
                md += `- No matching security incidents found.\n`;
            }
            md += `\n**SOURCE:** UniHub Security Desk.`;
            return md;
        }

        case 'getActiveVisitors': {
            let md = `### 👥 Active Campus Visitors (${data.activeCount || 0} currently checked-in)\n\n`;
            if (data.visitors && data.visitors.length > 0) {
                data.visitors.forEach(v => {
                    md += `- **[${v.passNumber}] ${v.name}** (${v.phone})\n`;
                    md += `  - Host: **${v.personToVisit}** · Purpose: *${v.purpose}*\n`;
                    md += `  - Gate: ${v.gate} · In: ${new Date(v.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}\n`;
                });
            } else {
                md += `- There are currently no visitors checked in on campus.\n`;
            }
            md += `\n**SOURCE:** UniHub Visitor Management System.`;
            return md;
        }

        case 'getGateActivitySummary': {
            let md = `### 🚗 Gate Checkpoint Summary (${data.date})\n\n`;
            md += `- **Total Movements:** ${data.totalTraffic || 0} (${data.entries || 0} Entries, ${data.exits || 0} Exits)\n\n`;
            if (data.recentLogs && data.recentLogs.length > 0) {
                md += `**Recent Movements:**\n`;
                data.recentLogs.forEach(l => {
                    md += `- \`${new Date(l.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}\` **${l.entryType}** at ${l.gate}: ${l.personName} (${l.category}) · Vehicle: \`${l.vehicleNumber}\`\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Gate Log Checkpoint.`;
            return md;
        }

        case 'getSafetyReports': {
            let md = `### 🦺 Campus Safety & Hazard Reports (${data.totalFound || 0} records)\n\n`;
            if (data.reports && data.reports.length > 0) {
                data.reports.forEach(r => {
                    md += `- **[${r.reportNumber}] ${r.title}**\n`;
                    md += `  - Hazard: \`${r.hazardType}\` · Severity: \`${r.severity}\` · Status: **${r.status}**\n`;
                    md += `  - Location: ${r.location}\n`;
                    if (r.recommendedAction) md += `  - Recommended Action: *${r.recommendedAction}*\n`;
                });
            } else {
                md += `- No open safety hazards reported.\n`;
            }
            md += `\n**SOURCE:** UniHub Safety & Environmental Inspection.`;
            return md;
        }

        case 'getSecurityAlerts': {
            let md = `### ⚠️ Active Security Alerts (${data.activeCount || 0} active)\n\n`;
            if (data.alerts && data.alerts.length > 0) {
                data.alerts.forEach(a => {
                    md += `- **[${a.alertCode}] ${a.title}** (${a.severity.toUpperCase()})\n`;
                    md += `  - Location: ${a.affectedLocation} · Audience: ${a.targetAudience}\n`;
                    md += `  - Details: ${a.message}\n`;
                });
            } else {
                md += `- No active security alerts or weather emergencies at this time.\n`;
            }
            md += `\n**SOURCE:** UniHub Security Alert System.`;
            return md;
        }

        case 'getMyVerificationStatus': {
            const s = data.summary || {};
            let md = `### 📑 Document Verification Status for **${data.userName}**\n\n`;
            const badge = data.overallStatus === 'VERIFIED' ? '🟢 VERIFIED'
                : data.overallStatus === 'RESTRICTED' ? '🔴 RESTRICTED (Action Overdue)'
                : data.overallStatus === 'REJECTED' ? '🟠 CORRECTION REQUIRED'
                : data.overallStatus === 'UNDER_REVIEW' ? '⏳ UNDER REVIEW'
                : '⚪ UNVERIFIED';

            md += `**Overall Verification Status:** **${badge}**\n\n`;
            md += `**Summary:** Total: **${s.total || 0}** | Approved: **${s.approved || 0}** | Pending: **${s.pending || 0}** | Rejected: **${s.rejected || 0}** | Overdue: **${s.overdue || 0}**\n\n`;

            if (data.documents && data.documents.length > 0) {
                md += `**Document Details:**\n`;
                data.documents.forEach(d => {
                    const icon = ['APPROVED', 'Verified'].includes(d.status) ? '✅'
                        : ['REJECTED', 'Correction Required'].includes(d.status) ? '❌'
                        : d.status === 'OVERDUE' ? '⚠️'
                        : ['UPLOADED', 'UNDER_REVIEW', 'RESUBMITTED'].includes(d.status) ? '⏳'
                        : '📄';
                    md += `- ${icon} **${d.type}**: \`${d.status}\`\n`;
                    if (d.rejectionReason) {
                        md += `  - *Reason:* "${d.rejectionReason}"\n`;
                    }
                    if (d.deadline) {
                        md += `  - *Resubmission Deadline:* \`${new Date(d.deadline).toLocaleDateString()}\`\n`;
                    }
                });
            }

            md += `\n**SOURCE:** UniHub Document Verification System.`;
            return md;
        }

        case 'getClassAttendance': {
            if (data.totalSessionsConducted === 0) {
                let md = `### 📊 Your Attendance Summary\n\n`;
                md += `**FACT:** No attendance records are available for your conducted classes.\n\n`;
                if (data.filterSubject || data.filterDivision) {
                    md += `*No sessions found matching ${[data.filterSubject, data.filterDivision].filter(Boolean).join(' / ')}.*\n\n`;
                }
                md += `**SOURCE:** UniHub Faculty Attendance Records.`;
                return md;
            }

            // 1. Absentee Report for Latest Session
            if (data.queryType === 'absentees') {
                const target = data.latestSession;
                if (!target) {
                    return `### 👥 Absentee Report\n\nNo conducted sessions found.\n\n**SOURCE:** UniHub Faculty Attendance Records.`;
                }

                let md = `### 👥 Absentee Report for Your Latest Session\n\n`;
                md += `**FACT:** In your conducted **${target.subject}** session for **Division ${target.division}** on **${target.date}** (Slot ${target.slot}):\n`;
                md += `- **Attendance:** **${target.presentCount} of ${target.totalStudents}** students present (**${target.percentage}%**)\n`;
                md += `- **Total Absent:** **${target.absentCount}** student${target.absentCount !== 1 ? 's' : ''}\n\n`;

                if (target.absentStudents && target.absentStudents.length > 0) {
                    md += `**ABSENT STUDENTS:**\n`;
                    target.absentStudents.forEach(a => {
                        md += `- **${a.name}** (Roll #${a.rollNumber}, Enrollment: \`${a.enrollmentNo}\`)\n`;
                    });
                } else {
                    md += `✅ **100% attendance!** No students were marked absent in this session.\n`;
                }

                if (data.insight) {
                    md += `\n**💡 AI INSIGHT & RECOMMENDATION:**\n${data.insight}\n`;
                }
                md += `\n**SOURCE:** UniHub Faculty Attendance Records.`;
                return md;
            }

            // 2. Lowest Attendance Session Report
            if (data.queryType === 'lowest') {
                const low = data.lowestSession;
                if (!low) {
                    return `### 📊 Lowest Attendance Session\n\nNo recorded sessions found with enrolled students.\n\n**SOURCE:** UniHub Faculty Attendance Records.`;
                }
                let md = `### ⚠️ Lowest Attendance Session Report\n\n`;
                md += `**FACT:** Your session with the lowest attendance was conducted on **${low.date}** for **${low.subject}** (Division ${low.division}):\n`;
                md += `- **Present:** ${low.presentCount} of ${low.totalStudents} students (**${low.percentage}%**)\n`;
                md += `- **Absent:** ${low.absentCount} student${low.absentCount !== 1 ? 's' : ''}\n\n`;
                if (low.absentStudents && low.absentStudents.length > 0) {
                    md += `**ABSENT STUDENTS:**\n`;
                    low.absentStudents.forEach(a => {
                        md += `- **${a.name}** (Roll #${a.rollNumber}, Enrollment: \`${a.enrollmentNo}\`)\n`;
                    });
                }
                md += `\n**💡 AI RECOMMENDATION:**\nConsider reviewing these students' overall attendance history across prior sessions to determine if remediation or notification is needed.\n`;
                md += `\n**SOURCE:** UniHub Faculty Attendance Records.`;
                return md;
            }

            // 3. General & Comprehensive Attendance Summary
            let md = `### 📊 Your Attendance Summary\n\n`;
            md += `Here is your attendance summary for the classes you conducted:\n\n`;
            md += `**OVERALL METRICS:**\n`;
            md += `- **Sessions Conducted:** **${data.totalSessionsConducted}** sessions\n`;
            md += `- **Student Attendance Opportunities:** ${data.totalOpportunities}\n`;
            md += `- **Present Marks:** ${data.totalPresent}\n`;
            md += `- **Absent Marks:** ${data.totalAbsent}\n`;
            md += `- **Overall Attendance Rate:** **${data.overallPercentage}%**\n\n`;

            if (data.subjectSummary && data.subjectSummary.length > 0) {
                md += `**SUBJECT-WISE BREAKDOWN:**\n`;
                data.subjectSummary.forEach(s => {
                    md += `- **${s.subject}:** **${s.percentage}%** (${s.present} of ${s.total} present across ${s.sessionsCount} session${s.sessionsCount !== 1 ? 's' : ''})\n`;
                });
                md += `\n`;
            }

            if (data.divisionSummary && data.divisionSummary.length > 1) {
                md += `**DIVISION-WISE BREAKDOWN:**\n`;
                data.divisionSummary.forEach(d => {
                    md += `- **Division ${d.division}:** **${d.percentage}%** (${d.present} of ${d.total} present)\n`;
                });
                md += `\n`;
            }

            if (data.recentSessions && data.recentSessions.length > 0) {
                md += `**RECENT SESSIONS:**\n\n`;
                md += `| Date | Subject | Division | Slot | Present | Total | Attendance |\n`;
                md += `| :--- | :--- | :--- | :--- | :--- | :--- | :--- |\n`;
                data.recentSessions.slice(0, 8).forEach(s => {
                    md += `| ${s.date} | ${s.subject} | ${s.division} | Slot ${s.slot} | ${s.presentCount} | ${s.totalStudents} | **${s.percentage}%** |\n`;
                });
                md += `\n`;
            }

            if (data.insight) {
                md += `**💡 AI INSIGHT:**\n${data.insight}\n\n`;
            }

            md += `**SOURCE:** UniHub Faculty Attendance Records.`;
            return md;
        }

        case 'getAssignedClasses': {
            let md = `### 📚 Your Assigned Classes & Teaching Allocation\n\n`;
            if (data.classes && data.classes.length > 0) {
                md += `**FACT:** You are assigned to teach **${data.classes.length} class allocations**:\n\n`;
                data.classes.forEach((c, idx) => {
                    md += `**${idx + 1}. ${c.subject}** (Semester ${c.semester}, ${c.type})\n`;
                    md += `   - Divisions: \`${(c.divisions || []).join(', ')}\`\n`;
                });
            } else {
                md += `No course allocations currently assigned to your profile in the academic registry.\n`;
            }
            md += `\n**SOURCE:** UniHub Academic Allocation Registry.`;
            return md;
        }

        case 'getFacultyTimetable': {
            let md = `### 🗓️ Your Weekly Teaching Timetable\n\n`;
            if (data.slots && data.slots.length > 0) {
                md += `**FACT:** You have **${data.totalWeeklyClasses} weekly lecture/lab slots** scheduled in ${data.department}:\n\n`;
                data.slots.forEach(s => {
                    md += `- **${s.day} (Slot ${s.slotIndex}, ${s.time}):** **${s.subject}** · Division **${s.division}** (Room: \`${s.roomName || 'Classroom'}\`)\n`;
                });
            } else {
                md += `No active timetable slots currently published for your faculty profile.\n`;
            }
            md += `\n**SOURCE:** UniHub Timetable Registry.`;
            return md;
        }

        case 'getLibraryRecommendations': {
            let md = `### 📚 Recommended Books for You\n\n`;
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**FACT:** Found **${data.totalRecommended} recommended book(s)** matching *${data.topicQuery}*:\n\n`;
                md += `| Title | Author | Subject | Available Copies | Location |\n`;
                md += `| :--- | :--- | :--- | :--- | :--- |\n`;
                data.recommendations.forEach(b => {
                    md += `| **${b.title}** | ${b.author} | ${b.subject} | **${b.availableCopies} / ${b.totalCopies}** | \`${b.shelfLocation}\` |\n`;
                });
                md += `\n**💡 RECOMMENDATION REASON:**\n`;
                data.recommendations.slice(0, 3).forEach(b => {
                    md += `- **${b.title}**: *${b.recommendationReason}*\n`;
                });
            } else {
                md += `No available textbooks currently match *${data.topicQuery}* in the active library stock.\n`;
            }
            md += `\n**SOURCE:** Central Library Catalog & Real-Time Stock Registry.`;
            return md;
        }

        case 'getMyExamCountdown': {
            if (!data.hasUpcomingExam) {
                return `### ⏳ Exam Countdown\n\n${data.message || 'No scheduled examinations published for your semester.'}\n\n**SOURCE:** Controller of Examinations.`;
            }
            let md = `### ⏳ Exam Countdown & Next Scheduled Exam\n\n`;
            md += `**FACT:** Your next upcoming examination is **${data.subject}** (\`${data.subjectCode}\`):\n`;
            md += `- **Exam Type:** ${data.examType}\n`;
            md += `- **Date & Time:** \`${data.date}\` at \`${data.timeSlot}\`\n`;
            md += `- **Hall & Seating:** **${data.hall}** · Seat: \`${data.seatNumber || 'Assigned in Hall'}\`\n`;
            md += `- **Countdown:** ⏱️ **${data.daysRemaining} day(s) remaining**\n\n`;
            md += `**SOURCE:** Controller of Examinations & Published Seating Timetable.`;
            return md;
        }

        case 'getStudentFeeAccountLookup': {
            if (!data.found) {
                return `### 💳 Student Fee Account Lookup\n\n⚠️ ${data.message}\n\n**SOURCE:** UniHub Finance Accounting Ledger.`;
            }
            let md = `### 💳 Student Fee Account Details\n\n`;
            md += `**FACT:** Record for **${data.studentName}** (\`${data.enrollmentNo}\`), ${data.department} (Sem ${data.semester}, Div ${data.division}):\n`;
            md += `- **Total Academic Fees:** ₹${Number(data.totalFees || 0).toLocaleString('en-IN')}\n`;
            md += `- **Paid Amount:** ₹${Number(data.paidAmount || 0).toLocaleString('en-IN')}\n`;
            md += `- **Outstanding Balance:** ₹${Number(data.outstandingDues || 0).toLocaleString('en-IN')}\n`;
            md += `- **Payment Status:** \`${data.paymentStatus}\`\n\n`;
            if (data.recentTransactions && data.recentTransactions.length > 0) {
                md += `**Recent Transactions:**\n`;
                data.recentTransactions.forEach(t => {
                    md += `- Receipt **${t.receiptNo}**: ₹${Number(t.amount || 0).toLocaleString('en-IN')} on ${t.date}\n`;
                });
                md += `\n`;
            }
            md += `**SOURCE:** UniHub Finance Accounting Ledger.`;
            return md;
        }

        case 'getFinanceFeeStructures': {
            let md = `### 🏛️ UniHub Fee Structures Master Library\n\n`;
            if (data.groupedScopes && data.groupedScopes.length > 0) {
                md += `**FACT:** Found **${data.count} active fee component(s)** across **${data.groupedScopes.length} academic scope(s)**:\n\n`;
                data.groupedScopes.forEach(g => {
                    md += `#### 🎓 ${g.program} · ${g.course} · ${g.department} (${g.specialization}) — Semester ${g.semester} (${g.academicYear})\n`;
                    md += `| Component | Amount |\n| :--- | :--- |\n`;
                    g.components.forEach(c => {
                        md += `| ${c.name} | ₹${c.amount.toLocaleString('en-IN')} |\n`;
                    });
                    md += `| **Total Scope Fee** | **₹${g.totalAmount.toLocaleString('en-IN')}** |\n\n`;
                });
            } else {
                md += `**FACT:** No active fee structures found matching your query parameters.\n\n`;
            }
            if (data.activePrograms && data.activePrograms.length > 0) {
                md += `**Active Programs:** \`${data.activePrograms.join(', ')}\`\n\n`;
            }
            md += `**SOURCE:** UniHub Academic Fee Structure Master.\n`;
            return md;
        }

        case 'prepareFinanceFeeStructure': {
            let md = `### 💳 Fee Structure Configuration — Confirmation Required\n\n`;
            md += `**FACT:** Proposed fee structure component configuration:\n`;
            md += `- **Academic Scope:** **${data.data?.program} · ${data.data?.course} · ${data.data?.department} (${data.data?.specialization})**\n`;
            md += `- **Session & Semester:** **Semester ${data.data?.semester} (${data.data?.academicYear})**\n`;
            md += `- **Component Name:** **${data.data?.name}**\n`;
            md += `- **Component Amount:** **₹${Number(data.data?.amount || 0).toLocaleString('en-IN')}**\n`;
            md += `- **Projected Scope Total:** **₹${Number(data.data?.newTotalFee || 0).toLocaleString('en-IN')}**\n\n`;
            md += `> ⚠️ Once confirmed, this component will be permanently scoped to this academic class in the fee structure ledger.\n\n`;
            md += `**Click "Confirm Action" below to apply this fee structure, or say "cancel" to abort.**`;
            return md;
        }

        case 'executeFinanceFeeStructure': {
            let md = `### ✅ Fee Structure Configured Successfully\n\n`;
            md += `**FACT:**\n`;
            md += `- **Message:** ${data.message}\n`;
            md += `- **Component:** **${data.structure?.name}** (₹${Number(data.structure?.amount || 0).toLocaleString('en-IN')})\n`;
            md += `- **Scope:** \`${data.structure?.program} · ${data.structure?.course} · ${data.structure?.department} (${data.structure?.specialization}) · Sem ${data.structure?.semester}\`\n`;
            md += `- **Academic Year:** \`${data.structure?.academicYear}\`\n\n`;
            md += `**SOURCE:** UniHub Academic Fee Master & Audit Log Engine.`;
            return md;
        }

        case 'prepareFinanceFeeDeadline': {
            let md = `### 💳 Fee Payment Deadline — Confirmation Required\n\n`;
            md += `**FACT:** Prepared official fee payment deadline for **Semester ${data.data?.semester || 1}**:\n`;
            md += `- **Event Title:** **${data.data?.title}**\n`;
            md += `- **Deadline Date:** \`${data.data?.deadlineDateFormatted}\`\n`;
            md += `- **Target Audience:** All enrolled Semester ${data.data?.semester || 1} students with pending dues\n\n`;
            md += `> ⚠️ Once confirmed, this event will be published to the Academic Calendar and targeted notifications will be dispatched to students with pending fees.\n\n`;
            md += `**Click "Confirm Action" below to publish, or say "cancel" to abort.**`;
            return md;
        }

        case 'executeFinanceFeeDeadline': {
            let md = `### ✅ Fee Payment Deadline Published Successfully\n\n`;
            md += `**FACT:**\n`;
            md += `- **Title:** **${data.title}**\n`;
            md += `- **Deadline Date:** \`${data.deadlineDate}\`\n`;
            md += `- **Notified Students:** **${data.notifiedStudentsCount} students** with pending balances\n`;
            md += `- **Event ID:** \`#${(data.eventId || '').slice(-6).toUpperCase()}\`\n\n`;
            md += `**SOURCE:** UniHub Academic Calendar & Finance Notification Engine.`;
            return md;
        }

        case 'getMyExamStudyPlan': {
            let md = `### 📖 Exam Study Plan & Preparation Guide (${data.subject || 'Core Subjects'})\n\n`;
            if (data.studyModules && data.studyModules.length > 0) {
                md += `**FACT:** Identified **${data.totalModules} reference study unit(s)** for your curriculum:\n\n`;
                data.studyModules.forEach(m => {
                    md += `- **Unit ${m.moduleNumber}: ${m.title}** (${m.subject})\n`;
                    md += `  *Topics:* \`${m.keyTopics.join(', ')}\`\n`;
                });
                md += `\n`;
            }
            if (data.recommendedStrategy && data.recommendedStrategy.length > 0) {
                md += `**💡 RECOMMENDED STRATEGY:**\n`;
                data.recommendedStrategy.forEach(s => {
                    md += `${s}\n`;
                });
                md += `\n`;
            }
            md += `**SOURCE:** UniHub Academic Courseware & Department Note Repository.`;
            return md;
        }

        case 'getMyAttendanceRecoveryAdvice': {
            let md = `### 📊 Attendance Threshold & Recovery Analysis\n\n`;
            md += `**FACT:** Overall Attendance: **${data.currentPercentage}%** (Target Threshold: **${data.targetThreshold}%**):\n`;
            md += `- **Status:** \`${data.status}\`\n`;
            if (data.classesCanMiss > 0) {
                md += `- **Buffer:** You can miss up to **${data.classesCanMiss} upcoming classes** safely.\n`;
            }
            if (data.classesToAttend > 0) {
                md += `- **Recovery Required:** Must attend next **${data.classesToAttend} consecutive classes**.\n`;
            }
            md += `\n**SUMMARY:**\n${data.summary}\n\n`;
            if (data.subjectBreakdowns && data.subjectBreakdowns.length > 0) {
                md += `**SUBJECT ATTENDANCE BREAKDOWN:**\n\n`;
                md += `| Subject | Attended / Total | Percentage | At Risk? |\n`;
                md += `| :--- | :--- | :--- | :--- |\n`;
                data.subjectBreakdowns.forEach(s => {
                    md += `| **${s.subject}** | ${s.presentSessions} / ${s.totalSessions} | **${s.percentage}%** | ${s.isAtRisk ? '⚠️ **Yes**' : '✅ No'} |\n`;
                });
                md += `\n`;
            }
            md += `**SOURCE:** UniHub Academic Attendance System.`;
            return md;
        }

        case 'getExamHallsOverview': {
            let md = `### 🏛️ Examination Halls Allocation Overview\n\n`;
            md += `**FACT:** Total allocated examination halls: **${data.totalHallsAllocated}**\n\n`;
            if (data.halls && data.halls.length > 0) {
                md += `| Hall Number | Scheduled Sessions | Capacity |\n`;
                md += `| :--- | :--- | :--- |\n`;
                data.halls.forEach(h => {
                    md += `| **${h.hallNumber}** | ${h.scheduledSessionsCount} session(s) | ${h.capacity} seats |\n`;
                });
                md += `\n`;
            }
            md += `**SOURCE:** Office of the Controller of Examinations.`;
            return md;
        }

        case 'getExamResultsPublicationStatus': {
            let md = `### 📑 Examination Results Publication Status\n\n`;
            md += `**FACT:** Results Processing Status:\n`;
            md += `- **Total Result Batches:** **${data.totalResultSets}**\n`;
            md += `- **✅ Published & Released:** **${data.publishedCount}**\n`;
            md += `- **⏳ Pending Verification/Release:** **${data.pendingPublicationCount}**\n`;
            md += `- **Latest Cycle:** \`${data.latestSemesterProcessed}\`\n\n`;
            md += `**SOURCE:** Examination Cell & Academic Verification Registry.`;
            return md;
        }

        case 'getPlacementStatisticsOverview': {
            let md = `### 💼 University Placement & Recruitment Statistics\n\n`;
            md += `**FACT:** Current Placement Drive Statistics:\n`;
            md += `- **Total Recruitment Drives:** **${data.totalDrives}** (Active: **${data.activeDrives}**)\n`;
            md += `- **Student Applications:** **${data.totalApplications}**\n`;
            md += `- **Selected Candidates:** **${data.selectedStudentsCount}**\n`;
            md += `- **Average CTC Package:** **${data.averageCTC}** · Highest: **${data.highestCTC}**\n\n`;
            md += `**SOURCE:** Training & Placement Cell (T&P).`;
            return md;
        }

        case 'getEligibleStudentsForDrive': {
            let md = `### 👥 Eligible Students for ${data.companyName}\n\n`;
            md += `**FACT:** Found **${data.eligibleStudentsCount} eligible students** for role **${data.jobRole}**:\n`;
            md += `- **Eligibility Criteria:** \`${data.criteria}\`\n\n`;
            if (data.sampleEligibleStudents && data.sampleEligibleStudents.length > 0) {
                md += `**Eligible Candidates Sample:**\n`;
                data.sampleEligibleStudents.forEach(s => {
                    md += `- **${s.name}** (\`${s.enrollmentNo}\`, ${s.department})\n`;
                });
                md += `\n`;
            }
            md += `**SOURCE:** Placement & Corporate Relations Division.`;
            return md;
        }

        case 'getTransportRoutesOverview': {
            let md = `### 🚌 University Transport Routes & Fleet Overview\n\n`;
            md += `**FACT:** Operational Summary:\n`;
            md += `- **Active Routes:** **${data.totalRoutes || 0}**\n`;
            md += `- **Fleet Vehicles:** **${data.totalVehicles || 0}** buses\n\n`;
            if (data.routes && data.routes.length > 0) {
                md += `| Route Name | Bus Number | Assigned Driver | Stops |\n`;
                md += `| :--- | :--- | :--- | :--- |\n`;
                data.routes.forEach(r => {
                    md += `| **${r.routeName}** | \`${r.busNumber}\` | ${r.driverName} | ${r.stops} stops |\n`;
                });
                md += `\n`;
            }
            md += `**SOURCE:** UniHub Transport & Fleet Operations.`;
            return md;
        }

        case 'getPendingHostelLeaves': {
            let md = `### 🏠 Pending Hostel Leave Requests (${data.totalPending} pending)\n\n`;
            if (data.leaves && data.leaves.length > 0) {
                data.leaves.forEach((l, idx) => {
                    md += `**${idx + 1}. ${l.studentName}** (\`${l.enrollmentNo}\`, ${l.department})\n`;
                    md += `   - Duration: \`${l.fromDate}\` to \`${l.toDate}\`\n`;
                    md += `   - Reason: *"${l.reason}"*\n`;
                });
                md += `\n`;
            } else {
                md += `✅ No hostel leave applications are currently pending review.\n\n`;
            }
            md += `**SOURCE:** Hostel Administration & Warden Desk (${data.hostelBlock}).`;
            return md;
        }

        case 'getHostelRoomAvailability': {
            let md = `### 🏢 Hostel Room & Bed Availability (${data.hostelBlock})\n\n`;
            md += `**FACT:** Capacity & Occupancy Overview:\n`;
            md += `- **Total Beds:** **${data.totalBeds}**\n`;
            md += `- **Occupied Beds:** **${data.occupiedBeds}**\n`;
            md += `- **Available Beds:** **${data.availableBeds}**\n`;
            md += `- **Occupancy Rate:** **${data.occupancyRate}%**\n\n`;
            md += `**SOURCE:** Hostel Housing & Allocation Subsystem.`;
            return md;
        }

        case 'getHostelComplaintsList': {
            let md = `### 🛠️ Active Hostel & Mess Maintenance Issues (${data.totalActiveComplaints} active)\n\n`;
            if (data.complaints && data.complaints.length > 0) {
                data.complaints.forEach((c, idx) => {
                    md += `**${idx + 1}. [${c.priority.toUpperCase()}] ${c.title}** (\`${c.category}\`)\n`;
                    md += `   - Reported by: **${c.studentName}** on ${c.date} · Status: \`${c.status}\`\n`;
                });
                md += `\n`;
            } else {
                md += `✅ No active maintenance or hostel complaints are pending resolution.\n\n`;
            }
            md += `**SOURCE:** Facilities Maintenance & Hostel Warden Desk.`;
            return md;
        }

        case 'getTimetableImprovementSuggestions': {
            let md = `### 🗓️ Department Timetable Optimization & Workload Analysis (${data.department})\n\n`;
            md += `**FACT:** Analyzed **${data.totalWeeklySlots} weekly schedule slots** (Utilization: **${data.utilizationRate}%**):\n\n`;
            if (data.suggestions && data.suggestions.length > 0) {
                data.suggestions.forEach(s => {
                    md += `#### 💡 ${s.category}\n`;
                    md += `- **Observation:** ${s.observation}\n`;
                    md += `- **Recommendation:** *${s.recommendation}*\n\n`;
                });
            }
            md += `**SOURCE:** UniHub Master Scheduling Engine.`;
            return md;
        }

        case 'getRegistrarVerificationStats': {
            const s = data.studentVerificationOverview || {};
            const q = data.queueStatus || {};
            let md = `### 📋 Registrar Document Verification Overview\n\n`;
            md += `**Student Verification Statistics:**\n`;
            md += `- Total Enrolled Students: **${s.totalEnrolledStudents || 0}**\n`;
            md += `- ✅ Verified Students: **${s.verifiedCount || 0}**\n`;
            md += `- ⏳ Pending Verification: **${s.pendingVerificationCount || 0}**\n`;
            md += `- 🔴 Restricted Accounts: **${s.restrictedAccountCount || 0}**\n\n`;
            md += `**Registrar Action Queue:**\n`;
            md += `- 📥 Documents Awaiting Review: **${q.documentsAwaitingReview || 0}**\n`;
            md += `- ⚠️ Overdue Submissions: **${q.overdueDocumentsCount || 0}**\n\n`;
            md += `**SOURCE:** UniHub Office of the Registrar.`;
            return md;
        }

        // ── ADMIN TOOL FORMATTERS ──────────────────────────────────────────
        case 'getAdminUniversityOverview': {
            let md = `### 🏛️ UniHub Institutional & University Overview\n\n`;
            md += `**FACT:** Live University Census & Registry Data:\n`;
            md += `- **Total Enrolled Students:** **${data.totalEnrolledStudents || 0}**\n`;
            md += `- **Teaching Staff (Faculty):** **${data.totalTeachingStaff || 0}**\n`;
            md += `- **Non-Teaching Staff:** **${data.totalNonTeachingStaff || 0}**\n`;
            md += `- **System Administrators:** **${data.totalAdministrators || 0}**\n`;
            md += `- **Academic Departments:** **${data.activeDepartments || 0}**\n`;
            md += `- **Active Degree Programs:** **${data.activeCourses || 0}**\n`;
            md += `- **Subject Master Catalog:** **${data.registeredSubjects || 0}** subjects\n\n`;
            md += `**OPERATIONAL QUEUES:**\n`;
            md += `- 📑 Pending Document Verifications: **${data.pendingDocumentReviews || 0}**\n`;
            md += `- 🚨 Unresolved Grievances/Complaints: **${data.unresolvedComplaints || 0}**\n\n`;
            md += `**SOURCE:** UniHub Central Student Registry & Academic Master.`;
            return md;
        }

        case 'getAdminStudentRiskAnalysis': {
            let md = `### ⚠️ Student Academic & Attendance Risk Analysis (<${data.threshold}%)\n\n`;
            md += `**SUMMARY:** Identified **${data.totalStudentsAtRisk} student${data.totalStudentsAtRisk !== 1 ? 's' : ''}** falling below mandatory ${data.threshold}% attendance.\n\n`;
            if (data.riskList && data.riskList.length > 0) {
                md += `**HIGH-RISK STUDENTS:**\n`;
                data.riskList.forEach((s, idx) => {
                    const badge = s.riskTier === 'CRITICAL_RISK' ? '🔴 CRITICAL' : '🟠 MODERATE';
                    md += `**${idx + 1}. ${s.name}** (\`${s.enrollmentNo}\`) — **${s.percentage}%** ${badge}\n`;
                    md += `   - Department: ${s.department} · Semester ${s.semester} (${s.division})\n`;
                    md += `   - Attended: **${s.attendedClasses}/${s.totalClasses}** classes\n`;
                });
            } else {
                md += `✅ **Excellent:** No students are currently below the ${data.threshold}% attendance threshold.\n`;
            }
            md += `\n**RECOMMENDED ACTION:** Issue automated attendance warnings via UniHub Notification Center.\n`;
            md += `**SOURCE:** UniHub Central Attendance Aggregator.`;
            return md;
        }

        case 'getAdminTeachingStaffWorkload': {
            let md = `### 👨‍🏫 Teaching Staff Workload & Subject Distribution\n\n`;
            md += `**OVERVIEW:** Total Teaching Faculty: **${data.totalFaculty}**\n\n`;
            if (data.workload && data.workload.length > 0) {
                md += `**FACULTY ALLOCATIONS:**\n`;
                data.workload.forEach((f, idx) => {
                    const badge = f.workloadRating === 'High' ? '🔴 High Load' : f.workloadRating === 'Optimal' ? '🟢 Optimal' : '⚪ Light';
                    const subjs = f.subjects.length > 0 ? f.subjects.join(', ') : '*(No subjects assigned)*';
                    md += `**${idx + 1}. ${f.name}** (${f.position}, ${f.department}) — ${badge}\n`;
                    md += `   - Assigned Subjects (${f.assignedSubjectsCount}): *${subjs}*\n`;
                    md += `   - Assigned Divisions (${f.assignedDivisionsCount}): \`${f.divisions.join(', ') || 'N/A'}\`\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Faculty Directory & Course Allocation Master.`;
            return md;
        }

        case 'getAdminNonTeachingStaffDistribution': {
            let md = `### 🛠️ Non-Teaching Staff Operations & Position Distribution\n\n`;
            md += `**FACT:** Total Operational Staff: **${data.totalStaff}**\n\n`;
            md += `**DISTRIBUTION BY POSITION:**\n`;
            Object.entries(data.byPosition || {}).forEach(([pos, cnt]) => {
                md += `- **${pos}:** ${cnt} member${cnt !== 1 ? 's' : ''}\n`;
            });
            md += `\n**DISTRIBUTION BY DEPARTMENT:**\n`;
            Object.entries(data.byDepartment || {}).forEach(([dept, cnt]) => {
                md += `- **${dept}:** ${cnt} staff\n`;
            });
            md += `\n**SOURCE:** UniHub Staff Registry.`;
            return md;
        }

        case 'getAdminTimetableConflicts': {
            let md = `### 🗓️ University Timetable Conflict & Clash Analysis\n\n`;
            md += `**FACT:** Analyzed **${data.totalSchedulesChecked}** schedule slots across all departments.\n\n`;
            if (data.totalConflictsDetected > 0) {
                md += `⚠️ **CONFLICTS DETECTED (${data.totalConflictsDetected}):**\n`;
                data.conflicts.forEach((c, idx) => {
                    if (c.type === 'ROOM_CLASH') {
                        md += `- **[Room Clash #${idx + 1}]** ${c.day} at \`${c.time}\` in **${c.room}**\n`;
                        md += `  - Clashing Subjects: *${c.subject1}* ⚡ *${c.subject2}*\n`;
                    } else {
                        md += `- **[Faculty Overlap #${idx + 1}]** ${c.day} at \`${c.time}\` for **${c.faculty}**\n`;
                        md += `  - Simultaneous Classes: *${c.subject1}* ⚡ *${c.subject2}*\n`;
                    }
                });
            } else {
                md += `✅ **No schedule clashes found.** All room allocations and faculty teaching slots are clash-free.\n`;
            }
            md += `\n**SOURCE:** UniHub Master Timetable Engine.`;
            return md;
        }

        case 'getAdminTimetableProposal': {
            let md = `### 🗓️ Timetable Proposal for ${data.department} (Semester ${data.semester})\n\n`;
            md += `**FACT:** Generated **${data.totalProposedSlots} optimized time slots** across 5 weekdays without room or faculty conflicts.\n\n`;
            md += `**SAMPLE PROPOSED SLOTS:**\n`;
            data.scheduleSummary.forEach(s => {
                md += `- **${s.day}** (\`${s.slot}\`): **${s.subjectName}** (\`${s.subjectCode}\`) · *${s.facultyName}* · \`${s.room}\`\n`;
            });
            md += `\n💡 *To review full proposal and publish to students, visit the Timetable Management module.*`;
            md += `\n**SOURCE:** UniHub Automated Scheduling Generator.`;
            return md;
        }

        case 'getAdminComplaintsAnalysis': {
            let md = `### 🚨 Institutional Grievance & Complaint Analysis\n\n`;
            md += `**OVERVIEW:** Total Registered Complaints: **${data.totalComplaints}**\n\n`;
            md += `**STATUS BREAKDOWN:**\n`;
            Object.entries(data.statusDistribution || {}).forEach(([st, cnt]) => {
                md += `- **${st}:** ${cnt}\n`;
            });
            md += `\n**CATEGORY BREAKDOWN:**\n`;
            Object.entries(data.categoryDistribution || {}).forEach(([cat, cnt]) => {
                md += `- **${cat}:** ${cnt}\n`;
            });
            if (data.urgentComplaints && data.urgentComplaints.length > 0) {
                md += `\n⚠️ **URGENT / HIGH SEVERITY GRIEVANCES (${data.urgentComplaintsCount}):**\n`;
                data.urgentComplaints.forEach(u => {
                    md += `- **[#${u.id}] ${u.title}** (\`${u.category}\`, Severity: **${u.severity}**) · Status: *${u.status}*\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Grievance Management System.`;
            return md;
        }

        case 'getAdminDocumentVerificationsOverview': {
            let md = `### 📑 University-wide Document Verification Overview\n\n`;
            md += `**FACT:** Total Documents Managed: **${data.totalDocumentsInSystem}**\n`;
            md += `- ✅ **Approved & Verified:** **${data.approvedCount}**\n`;
            md += `- ⏳ **Awaiting Review:** **${data.awaitingReviewCount}**\n`;
            md += `- ❌ **Correction Required (Rejected):** **${data.rejectedCorrectionCount}**\n`;
            md += `- 🔴 **Overdue Deadlines:** **${data.overdueCount}**\n\n`;
            if (data.roleBreakdown && data.roleBreakdown.length > 0) {
                md += `**ROLE BREAKDOWN:**\n`;
                data.roleBreakdown.forEach(r => {
                    md += `- **${r.role.toUpperCase()}:** ${r.totalDocuments} documents (${r.pendingReview} pending review)\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Document Verification Registry.`;
            return md;
        }

        case 'getAdminCampusLocationsOverview': {
            let md = `### 🏢 Campus Locations & Facility Registry Overview\n\n`;
            md += `**FACT:** Total Facilities: **${data.totalLocations}**\n`;
            md += `- ✅ Approved Locations: **${data.approvedLocationsCount}**\n`;
            md += `- ⏳ Pending Submissions: **${data.pendingApprovalCount}**\n`;
            md += `- Categories: **${data.categoriesCount}** active categories\n\n`;
            if (data.sampleLocations && data.sampleLocations.length > 0) {
                md += `**APPROVED LOCATIONS DIRECTORY:**\n`;
                data.sampleLocations.forEach(l => {
                    md += `- **${l.name}** (\`${l.category}\`) · Building: ${l.building} (${l.floor})\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Campus Facilities Directory.`;
            return md;
        }

        case 'getAdminSystemHealth': {
            let md = `### ⚡ UniHub System Health & Database Diagnostics\n\n`;
            md += `**DATABASE STATUS:** **${data.databaseStatus}**\n`;
            md += `- **Server Uptime:** ${Math.floor(data.uptimeSeconds / 60)} minutes (${data.uptimeSeconds}s)\n`;
            md += `- **Server Memory (RSS):** ${data.memoryUsageMB} MB\n`;
            md += `- **Active User Accounts:** ${data.activeEntities.totalRegisteredUsers}\n`;
            md += `- **Gate Log Movements:** ${data.activeEntities.totalGateLogsRecorded}\n`;
            md += `- **System Notifications:** ${data.activeEntities.totalSystemNotifications}\n`;
            md += `- **Timestamp:** \`${data.serverTime}\`\n\n`;
            md += `**SOURCE:** UniHub Core Diagnostic Subsystem.`;
            return md;
        }

        case 'getAdminFinancialOverview': {
            let md = `### 💳 Institutional Financial & Fee Overview\n\n`;
            md += `**FACT:** Real Student Fee Aggregation:\n`;
            md += `- **Total Fee Demand:** ₹${Number(data.totalFeeDemand || 0).toLocaleString('en-IN')}\n`;
            md += `- **Total Fee Collected:** ₹${Number(data.totalCollectedAmount || 0).toLocaleString('en-IN')}\n`;
            md += `- **Outstanding Dues:** ₹${Number(data.totalOutstandingDues || 0).toLocaleString('en-IN')}\n`;
            md += `- **Collection Rate:** **${data.collectionRatePercentage}%**\n`;
            md += `- **Student Accounts:** ${data.studentFeeAccountsCount} records\n\n`;
            md += `**SOURCE:** UniHub Finance & Fee Registry.`;
            return md;
        }

        case 'executeAdminNotificationDraft': {
            return `### 📢 Announcement Published\n\n${data.message}\n\n*Reference ID:* \`${data.notificationId}\``;
        }

        case 'executeAdminCampusLocation': {
            return `### 🏢 Official Campus Facility Created\n\n${data.message}\n\n- **Name:** **${data.name}**\n- **Category:** \`${data.category}\`\n- **Status:** **Published on Parul University Campus Map**`;
        }

        case 'executeAdminCalendarEvent': {
            return `### 📅 Academic Calendar Event Published\n\n${data.message}\n\n- **Event Title:** **${data.title}**\n- **Date:** \`${data.startDate}\`\n- **Status:** **Live in Academic Calendar**`;
        }

        case 'getAdminPendingLocationContributions': {
            let md = `### 📍 Pending Campus Location Contributions (${data.totalPending} pending review)\n\n`;
            if (data.contributions && data.contributions.length > 0) {
                data.contributions.forEach((c, idx) => {
                    md += `**${idx + 1}. ${c.name}** (\`${c.category}\`)\n`;
                    md += `   - Contributed by: **${c.contributor}** (${c.contributorRole.toUpperCase()})\n`;
                    md += `   - Coordinates: \`${c.coordinates}\` · Building: ${c.building || 'Campus Central'} (${c.floor})\n`;
                    md += `   - Reference ID: \`${c.id}\`\n`;
                });
                md += `\n💡 *To approve, click Approve in Campus Locations Management or instruct UniHub AI.*`;
            } else {
                md += `✅ No user-contributed campus locations are awaiting verification.\n`;
            }
            md += `\n**SOURCE:** UniHub Crowdsourced Location Subsystem.`;
            return md;
        }

        case 'executeAdminApproveLocationContribution': {
            return `### ✅ Location Contribution Approved\n\n${data.message}\n\n- **Location:** **${data.name}**\n- **Status:** **Live on Official Campus Map**`;
        }

        case 'executeUserCampusLocationSuggestion': {
            return `### 📍 Location Suggestion Submitted\n\n${data.message}`;
        }

        case 'executeFinanceFeeReminders': {
            return `### 💳 Automated Fee Reminders Dispatched\n\n${data.message}\n\n- **Recipients:** **${data.remindersSentCount} students** with pending dues\n- **Channel:** UniHub Notification Center (Category: Finance)`;
        }

        case 'getLibrarianOverdueLoans': {
            let md = `### 📚 Overdue Library Book Loans (${data.totalOverdue} overdue)\n\n`;
            if (data.loans && data.loans.length > 0) {
                data.loans.forEach((l, idx) => {
                    md += `**${idx + 1}. "${l.bookTitle}"**\n`;
                    md += `   - Borrower: **${l.borrowerName}** (\`${l.borrowerEmail}\`, ${l.borrowerRole.toUpperCase()})\n`;
                    md += `   - Due Date: \`${new Date(l.dueDate).toLocaleDateString()}\` (**${l.daysOverdue} days overdue**)\n`;
                });
            } else {
                md += `✅ All borrowed library books are within their active loan periods.\n`;
            }
            md += `\n**SOURCE:** Central Library Circulation Subsystem.`;
            return md;
        }

        case 'getTransportPendingRequests': {
            let md = `### 🚌 Pending Transport Pass Requests (${data.pendingCount} pending)\n\n`;
            if (data.requests && data.requests.length > 0) {
                data.requests.forEach((r, idx) => {
                    md += `**${idx + 1}. ${r.studentName}** (\`${r.enrollmentNo}\`, ${r.department})\n`;
                    md += `   - Requested Route: **${r.route}** · Stop: \`${r.pickupStop}\`\n`;
                });
            } else {
                md += `✅ No student transport pass requests are currently pending approval.\n`;
            }
            md += `\n**SOURCE:** UniHub Transport & Fleet Operations.`;
            return md;
        }

        case 'executeSecurityAlert': {
            return `### ⚠️ Security Alert Broadcasted\n\n${data.message}\n\n- **Alert Code:** \`${data.alertCode}\`\n- **Title:** **${data.title}**`;
        }

        case 'updateUserAiPreference': {
            return `### 🧠 AI Preference Saved\n\n${data.message}\n\n- **Preference Key:** \`${data.key}\``;
        }

        case 'getUserAiPreferences': {
            let md = `### 🧠 Your Saved UniHub AI Preferences\n\n`;
            if (data.preferences && data.preferences.length > 0) {
                data.preferences.forEach(p => {
                    md += `- **${p.key}**: "${p.value}" (\`${p.category}\`)\n`;
                });
            } else {
                md += `You have no custom preferences saved in AI memory yet. You can tell me preferences like *"Always give me short explanations"* or *"Remember my preferred notification template"* anytime.\n`;
            }
            return md;
        }

        case 'getAiManagementMetrics': {
            const m = data.metrics || {};
            const r = data.reinforcementSignals || {};
            let md = `### 🤖 UniHub AI Operations & Diagnostic Metrics\n\n`;
            md += `**INVOCATION METRICS:**\n`;
            md += `- Total AI Invocations: **${m.totalInvocations || 0}**\n`;
            md += `- ✅ Allowed & Processed: **${m.allowedCount || 0}**\n`;
            md += `- 🛡️ Security Denials Enforced: **${m.deniedSecurityEnforcements || 0}**\n`;
            md += `- ⚡ Confirmed Actions Executed: **${m.confirmedActionsExecuted || 0}**\n`;
            md += `- 🧠 Active User Memory Contexts: **${m.activeMemoryContexts || 0}**\n\n`;
            md += `**REINFORCEMENT & FEEDBACK SIGNALS:**\n`;
            md += `- Total Signals Recorded: **${r.totalSignals || 0}**\n`;
            md += `- Accepted Suggestions: **${r.acceptedCount || 0}**\n`;
            md += `- Overridden Decisions: **${r.overriddenCount || 0}**\n`;
            md += `- AI Alignment Accuracy: **${r.accuracyRate || 100}%**\n\n`;
            md += `**SOURCE:** UniHub AI Governance & Audit Engine.`;
            return md;
        }

        case 'getStudentAcademicRiskAssessment': {
            let md = `### 📊 Holistic Academic Risk & Performance Assessment\n\n`;
            const badge = data.riskLevel === 'CRITICAL' ? '🚨 **AI Risk Indicator: CRITICAL ATTENTION**' : data.riskLevel === 'MODERATE' ? '⚠️ **AI Risk Indicator: MODERATE ATTENTION**' : '✅ **AI Status: OPTIMAL & ON TRACK**';
            md += `${badge}\n\n`;
            md += `**STUDENT PROFILE:**\n`;
            md += `- **Student:** **${data.studentName}** (\`${data.enrollmentNo}\`)\n`;
            md += `- **Department & Division:** \`${data.department}\` · Division **${data.division || 'A'}** (Semester ${data.semester || '1'})\n`;
            md += `- **Confidence Rating:** \`${data.confidence || 'HIGH'} CONFIDENCE\`\n\n`;
            md += `**PERFORMANCE METRICS:**\n`;
            md += `- **Overall Attendance:** **${data.overallAttendance}%** (${data.classesAttended}/${data.classesHeld} classes attended)\n`;
            md += `- **Academic Performance:** **${data.avgScorePct || 'Active Course Cycle'}**\n`;
            md += `- **Pending Assignments:** **${data.pendingAssignmentsCount}** pending submission\n`;
            md += `- **Scheduled Exams:** **${data.upcomingExamsCount}** upcoming exams\n\n`;
            if (data.riskFactors && data.riskFactors.length > 0) {
                md += `**KEY RISK FACTORS:**\n`;
                data.riskFactors.forEach(f => { md += `- ⚠️ ${f}\n`; });
                md += `\n`;
            }
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**AI RECOMMENDATIONS & ACTION PLAN:**\n`;
                data.recommendations.forEach(r => { md += `- 💡 ${r}\n`; });
                md += `\n`;
            }
            md += `**EVIDENCE & REASONING:**\n${data.evidence}\n\n`;
            md += `**SOURCE:** UniHub Multi-Collection Academic Aggregator.`;
            return md;
        }

        case 'getStudentProactiveSignals': {
            let md = `### ⚡ Proactive Event Intelligence & Alerts\n\n`;
            if (data.proactiveAlerts && data.proactiveAlerts.length > 0) {
                data.proactiveAlerts.forEach((a, idx) => {
                    const icon = a.recommendedTiming === 'IMMEDIATE' ? '🚨' : '⏰';
                    md += `**${idx + 1}. ${icon} ${a.title}** (\`${a.recommendedTiming}\`)\n`;
                    md += `   - ${a.message}\n`;
                    md += `   - *Category:* \`${a.source.toUpperCase()}\` · *Target:* \`${a.targetRole.toUpperCase()}\`\n\n`;
                });
            } else {
                md += `✅ No urgent proactive alerts or deadlines detected for your student account.\n\n`;
            }
            md += `**SOURCE:** UniHub AI Proactive Intelligence Engine.`;
            return md;
        }

        case 'getDepartmentAcademicRiskOverview': {
            let md = `### 🏛️ Institutional Department Academic Performance & Risk Overview\n\n`;
            const badge = data.riskStatus === 'CRITICAL_INTERVENTION' ? '🚨 **AI Risk Indicator: CRITICAL INTERVENTION REQUIRED**' : data.riskStatus === 'MODERATE_ATTENTION' ? '⚠️ **AI Risk Indicator: MODERATE ATTENTION**' : '✅ **AI Status: HEALTHY ACADEMIC PACE**';
            md += `${badge}\n\n`;
            md += `**DEPARTMENT METRICS:**\n`;
            md += `- **Department:** **${data.department}**\n`;
            md += `- **Student Census:** **${data.totalStudents} enrolled students**\n`;
            md += `- **Faculty Count:** **${data.facultyCount} active faculty**\n`;
            md += `- **Average Attendance:** **${data.avgAttendance}%** across all conducted batches\n`;
            md += `- **Open Student Complaints:** **${data.unresolvedComplaints} pending/in-progress tickets**\n`;
            md += `- **Scheduled Exams:** **${data.scheduledExamsCount} active exams**\n\n`;
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**AI RECOMMENDATIONS:**\n`;
                data.recommendations.forEach(r => { md += `- 💡 ${r}\n`; });
                md += `\n`;
            }
            md += `**EVIDENCE & REASONING:**\n${data.evidence}\n\n`;
            md += `**SOURCE:** UniHub Institutional Governance Aggregator.`;
            return md;
        }

        case 'getFacultyStudentInterventionTriage': {
            let md = `### 👨‍🏫 Student Academic Intervention & Attention Triage\n\n`;
            md += `**FACULTY CONTEXT:**\n`;
            md += `- **Faculty Member:** **${data.facultyName}**\n`;
            md += `- **Assigned Subjects:** \`${(data.assignedSubjects || []).join(', ') || 'Department Curriculum'}\`\n`;
            md += `- **Conducted Sessions:** **${data.totalSessionsConducted} sessions logged**\n\n`;
            if (data.studentInterventionList && data.studentInterventionList.length > 0) {
                md += `**AT-RISK STUDENTS REQUIRING MENTORING (${data.studentsRequiringAttentionCount} students below 75%):**\n\n`;
                md += `| Student Name | Enrollment No | Division | Attendance % | Deficit Classes |\n`;
                md += `| :--- | :--- | :---: | :---: | :---: |\n`;
                data.studentInterventionList.forEach(s => {
                    md += `| **${s.name}** | \`${s.enrollmentNo}\` | ${s.division || 'A'} | **${s.attendancePct}%** | +${s.deficitClasses} classes |\n`;
                });
                md += `\n`;
            } else {
                md += `✅ All enrolled students in your conducted batches are currently above the 75% attendance threshold.\n\n`;
            }
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**AI RECOMMENDATIONS:**\n`;
                data.recommendations.forEach(r => { md += `- 💡 ${r}\n`; });
                md += `\n`;
            }
            md += `**EVIDENCE:** ${data.evidence}\n\n`;
            md += `**SOURCE:** UniHub Faculty Academic Management Subsystem.`;
            return md;
        }

        case 'getPlacementCandidateMatcher': {
            let md = `### 💼 Intelligent Placement Candidate Matcher\n\n`;
            md += `**RECRUITMENT DRIVE:**\n`;
            md += `- **Company:** **${data.companyName}**\n`;
            md += `- **Role & Package:** **${data.jobRole || 'Graduate Trainee'}** · \`${data.ctcPackage || 'Competitive'}\`\n`;
            md += `- **Eligibility Criteria:** \`${data.eligibilityCriteria}\`\n`;
            md += `- **Matched Candidates:** **${data.matchedCandidatesCount} students eligible**\n\n`;
            if (data.eligibleCandidates && data.eligibleCandidates.length > 0) {
                md += `**TOP MATCHED CANDIDATES:**\n`;
                data.eligibleCandidates.slice(0, 8).forEach((c, idx) => {
                    md += `${idx + 1}. **${c.name}** (\`${c.enrollmentNo}\`, ${c.department})\n`;
                });
                md += `\n`;
            }
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**AI RECOMMENDATIONS:**\n`;
                data.recommendations.forEach(r => { md += `- 💡 ${r}\n`; });
                md += `\n`;
            }
            md += `**EVIDENCE:** ${data.evidence}\n\n`;
            md += `**SOURCE:** Training & Placement Candidate Matching Subsystem.`;
            return md;
        }

        case 'getTransportDemandIntelligence': {
            let md = `### 🚌 Transport Demand & Route Optimization Intelligence\n\n`;
            md += `**FLEET OVERVIEW:**\n`;
            md += `- **Total Routes:** **${data.totalRoutes} active routes**\n`;
            md += `- **Fleet Vehicles:** **${data.totalFleetVehicles} buses** (Total Capacity: **${data.totalSeatingCapacity} seats**)\n\n`;
            if (data.routeAnalytics && data.routeAnalytics.length > 0) {
                md += `**ROUTE UTILIZATION BREAKDOWN:**\n\n`;
                md += `| Route Name | Number | Stops | Est. Passengers | Status |\n`;
                md += `| :--- | :---: | :---: | :---: | :---: |\n`;
                data.routeAnalytics.forEach(r => {
                    md += `| **${r.routeName}** | \`${r.routeNumber}\` | ${r.stopsCount} | ${r.estimatedDemand} | \`${r.utilizationStatus}\` |\n`;
                });
                md += `\n`;
            }
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**AI RECOMMENDATIONS:**\n`;
                data.recommendations.forEach(r => { md += `- 💡 ${r}\n`; });
                md += `\n`;
            }
            md += `**EVIDENCE:** ${data.evidence}\n\n`;
            md += `**SOURCE:** UniHub Transport & Transit Subsystem.`;
            return md;
        }

        case 'getLibraryDemandIntelligence': {
            let md = `### 📚 Library Demand Forecasting & Acquisition Advice\n\n`;
            md += `**INVENTORY & CIRCULATION:**\n`;
            md += `- **Catalog Titles:** **${data.totalCatalogTitles} unique titles**\n`;
            md += `- **Physical Inventory:** **${data.totalPhysicalCopies} copies**\n`;
            md += `- **Active Borrowers:** **${data.activeCirculationCount} currently issued**\n`;
            md += `- **Overdue Loans:** **${data.overdueCount} overdue**\n\n`;
            if (data.highDemandTitles && data.highDemandTitles.length > 0) {
                md += `**PEAK DEMAND TEXTBOOKS:**\n`;
                data.highDemandTitles.forEach((b, idx) => {
                    md += `${idx + 1}. **"${b.title}"** — ${b.activeBorrows} active loans (\`${b.demandLevel}\`)\n`;
                });
                md += `\n`;
            }
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**AI RECOMMENDATIONS:**\n`;
                data.recommendations.forEach(r => { md += `- 💡 ${r}\n`; });
                md += `\n`;
            }
            md += `**EVIDENCE:** ${data.evidence}\n\n`;
            md += `**SOURCE:** Central Library Circulation & Inventory Subsystem.`;
            return md;
        }

        case 'getHostelOperationalIntelligence': {
            let md = `### 🏠 Hostel Operational Intelligence & Maintenance Priorities\n\n`;
            const badge = data.operationalStatus === 'ATTENTION_REQUIRED' ? '⚠️ **AI Status: MAINTENANCE ATTENTION REQUIRED**' : '✅ **AI Status: OPTIMAL HOSTEL OPERATIONS**';
            md += `${badge}\n\n`;
            md += `**OPERATIONAL SNAPSHOT:**\n`;
            md += `- **Resident Occupancy:** **${data.activeResidentOccupancy} allocated residents**\n`;
            md += `- **Pending Leave Requests:** **${data.pendingLeavesCount} awaiting approval**\n`;
            md += `- **Open Maintenance Tickets:** **${data.openMaintenanceComplaintsCount} tickets** (${data.criticalIssuesCount} high/critical priority)\n\n`;
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**AI RECOMMENDATIONS:**\n`;
                data.recommendations.forEach(r => { md += `- 💡 ${r}\n`; });
                md += `\n`;
            }
            md += `**EVIDENCE:** ${data.evidence}\n\n`;
            md += `**SOURCE:** Hostel Administration & Maintenance Subsystem.`;
            return md;
        }

        case 'getSecurityAnomalyIntelligence': {
            let md = `### 🛡️ Campus Security Anomaly & Risk Intelligence\n\n`;
            const badge = data.anomalyStatus === 'AI_ANOMALY_DETECTED' ? '🚨 **AI Risk Indicator: SECURITY ANOMALY DETECTED**' : '✅ **AI Status: NORMAL CAMPUS SECURITY PATROL**';
            md += `${badge}\n\n`;
            md += `**SECURITY SNAPSHOT:**\n`;
            md += `- **Active Visitors on Campus:** **${data.activeVisitorsOnCampus} checked-in visitors**\n`;
            md += `- **Recent Incident Log:** **${data.recentIncidentsCount} recorded incidents**\n`;
            md += `- **Open Safety Hazards:** **${data.openSafetyHazardsCount} reported safety hazards**\n\n`;
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**AI RECOMMENDATIONS:**\n`;
                data.recommendations.forEach(r => { md += `- 💡 ${r}\n`; });
                md += `\n`;
            }
            md += `**EVIDENCE:** ${data.evidence}\n\n`;
            md += `**SOURCE:** Campus Security & Surveillance Subsystem.`;
            return md;
        }

        case 'getFinanceCollectionForecasting': {
            let md = `### 💳 Fee Collection Forecasting & Aging Intelligence\n\n`;
            md += `**FINANCIAL FORECAST METRICS:**\n`;
            md += `- **Total Semester Fee Demand:** **₹${(data.totalReceivable || 0).toLocaleString('en-IN')}**\n`;
            md += `- **Collected Revenue:** **₹${(data.totalCollected || 0).toLocaleString('en-IN')}** (**${data.collectionPercentage}% collected**)\n`;
            md += `- **Outstanding Dues:** **₹${(data.totalOutstandingDues || 0).toLocaleString('en-IN')}** across ${data.overdueAccountsCount} student accounts\n`;
            md += `- **Recent Collection Velocity:** **₹${(data.recentCollectionVelocity || 0).toLocaleString('en-IN')}**\n\n`;
            if (data.recommendations && data.recommendations.length > 0) {
                md += `**AI RECOMMENDATIONS:**\n`;
                data.recommendations.forEach(r => { md += `- 💡 ${r}\n`; });
                md += `\n`;
            }
            md += `**EVIDENCE:** ${data.evidence}\n\n`;
            md += `**SOURCE:** Finance & Accounts Ledger Subsystem.`;
            return md;
        }

        case 'getAdminTodayPriorities': {
            let md = `### 🏛️ Today's UniHub Executive Priorities (${data.date})\n\n`;
            md += `**1. 🚨 CRITICAL ATTENTION:**\n`;
            if (data.priorities.critical.length > 0) {
                data.priorities.critical.forEach((c, idx) => {
                    md += `- **${c.title}** (\`${c.category}\` · Ref: #${c.id})\n`;
                });
            } else {
                md += `- *No urgent system or facility emergencies reported.*\n`;
            }
            md += `\n**2. ⚠️ HIGH PRIORITY:**\n`;
            if (data.priorities.high.length > 0) {
                data.priorities.high.forEach((h, idx) => {
                    md += `- **${h.title}** (\`${h.category}\`${h.id ? ` · Ref: #${h.id}` : ''})\n`;
                });
            } else {
                md += `- *All high-priority operational workflows are on track.*\n`;
            }
            md += `\n**3. 📋 MEDIUM / OPERATIONAL PACE:**\n`;
            data.priorities.medium.forEach(m => {
                md += `- ${m.title} (\`${m.category}\`)\n`;
            });
            md += `\n**4. ℹ️ INFORMATIONAL & MILESTONES:**\n`;
            data.priorities.informational.forEach(info => {
                md += `- ${info.title} (\`${info.category}\`)\n`;
            });
            md += `\n**EVIDENCE & DATA SUMMARY:** ${data.summary}\n\n`;
            md += `**SOURCE:** UniHub University Management & Operations Hub.`;
            return md;
        }

        case 'getStudentComplexExamStudyPlan': {
            let md = `### 📚 Personalized Exam Preparation & Acceleration Plan\n\n`;
            md += `**EXAM TARGET:**\n`;
            md += `- **Subject:** **${data.subject}**\n`;
            md += `- **Scheduled Date:** **${data.examDate}** (**${data.daysRemaining} days remaining**)\n`;
            md += `- **Current Subject Attendance:** **${data.subjectAttendance}** (\`${data.attendanceStatus}\`)\n\n`;
            if (data.recommendedNotes && data.recommendedNotes.length > 0) {
                md += `**RECOMMENDED STUDY MATERIALS & NOTES:**\n`;
                data.recommendedNotes.forEach((n, idx) => {
                    md += `${idx + 1}. **"${n.title}"** (\`${n.subject}\`)\n`;
                });
                md += `\n`;
            }
            if (data.suggestedTimeline && data.suggestedTimeline.length > 0) {
                md += `**SUGGESTED REVISION TIMELINE:**\n\n`;
                data.suggestedTimeline.forEach(t => {
                    md += `- **${t.day}:** ${t.focus}\n`;
                });
                md += `\n`;
            }
            md += `**EVIDENCE & REASONING:** ${data.evidence}\n\n`;
            md += `**SOURCE:** UniHub Academic Resources & Syllabus Subsystem.`;
            return md;
        }

        default:
            return JSON.stringify(data, null, 2);
    }
};

/**
 * Returns dynamic, strictly role-aware greeting text for initial or general conversational queries
 * @param {Object} userContext 
 * @returns {string} Markdown greeting
 */
const getRoleAwareGreeting = (userContext) => {
    const role = userContext.role;
    const pos = userContext.facultyPosition || userContext.staffPosition || userContext.adminRole || '';

    if (role === 'admin') {
        return `### 🛡️ UniHub AI Administrator Assistant\n\nHello **${userContext.name}**! I am your **Administrator Operations & Intelligence Assistant**.\n\n**Authorized Institutional Oversight Capabilities:**\n- 🏛️ **University Overview & Student Registry:** Enrolled student counts, academic hierarchy, cohort breakdown\n- ⚠️ **Student Risk & Attendance Analytics:** Students below 75% attendance threshold, performance risk tracking\n- 👨‍🏫 **Teaching Staff Workload:** Assigned subjects, division distributions, faculty teaching load\n- 🛠️ **Non-Teaching Staff Operations:** Staff distribution across university operational positions\n- 🗓️ **Timetables & Conflict Detection:** Schedule clashes, unassigned slots, automated proposal generation\n- 📅 **Academic Calendar & Events:** Institutional milestones, term dates, fee deadline creation\n- 🚨 **Complaints & Grievance Intelligence:** Campus, hostel, and academic complaint triage\n- 📑 **Document Verification Status:** Student/staff verification queues, overdue submissions\n- 💳 **Institutional Fee Analytics:** University-wide fee demand, collection ratios, pending dues\n- 🏢 **Campus Locations & Facilities:** Create approved facilities, verify user map contributions\n- ⚡ **System & Database Health:** Database state, active logs, server metrics\n- 📢 **Broadcast Announcements:** Prepare official announcements for student/faculty/staff distribution\n- 🤖 **AI Operations Governance:** View model usage, feedback statistics, and tool execution logs.`;
    }

    if (role === 'student') {
        return `### 🎓 UniHub AI Student Assistant\n\nHello **${userContext.name}**! I am your **Personal Academic & Campus Assistant**.\n\n**Your Student Capabilities:**\n- 📊 **My Attendance & Prediction:** Real-time attendance percentage and attendance planning\n- 📚 **My Enrolled Subjects & Teachers:** Current semester subjects, syllabus notes, faculty contacts\n- 🗓️ **My Timetable & Next Class:** Daily schedule, class venues, next lecture navigation\n- 📝 **My Exams & Results:** Mid-term/End-term dates, CGPA/SGPA, academic records\n- 💳 **My Fee Dues & Receipts:** Pending semester fees, transaction receipts\n- 📖 **My Library Loans & Catalog:** Borrowed books, due dates, catalog search & reservations\n- 🏠 **My Hostel Room & Leave Requests:** Assigned room, leave application with warden triage\n- 📍 **Campus Navigation & Location Suggestions:** Directions, classroom locator, suggest map locations\n- 💡 **Educational Concepts:** Study assistance, topic explanations, exam revision\n- 🚨 **Submit Grievance / Complaint:** Lodge campus, hostel, or academic complaints.`;
    }

    if (role === 'faculty') {
        if (['HOD', 'Dean'].includes(pos)) {
            return `### 👨‍🏫 UniHub AI Academic Leadership Assistant\n\nHello **${userContext.name}** (${pos})! I am your **Department Operations Assistant**.\n\n**Department Leadership Capabilities:**\n- 📊 **Department Attendance Overview:** Aggregate attendance across department courses\n- 👨‍🏫 **Faculty Workload Analysis:** Teaching hour distribution, assigned subjects\n- 🗓️ **Department Timetables & Schedules:** Teaching slots, classroom assignments\n- 📚 **Course & Subject Allocations:** Curriculum coverage, department syllabus\n- 🚨 **Department Complaints & Feedback:** Student grievances within department scope\n- 📍 **Campus Facilities & Navigation:** Classrooms, lecture halls, laboratory locations.`;
        }
        return `### 👨‍🏫 UniHub AI Faculty Assistant\n\nHello **${userContext.name}**! I am your **Teaching & Classroom Assistant**.\n\n**Faculty Capabilities:**\n- 📚 **My Assigned Subjects & Divisions:** Enrolled student rosters, subject codes\n- 🗓️ **My Teaching Timetable:** Weekly lecture and laboratory schedule\n- 📊 **Class Attendance & Student Metrics:** Conducted class logs, low-attendance alerts\n- 📝 **Assignments & Submissions:** Course assignments, evaluation overview\n- 📍 **Classroom & Lab Locator:** Navigation to assigned lecture halls and labs\n- 📄 **Academic Resources & Notes:** Study materials, syllabus notes.`;
    }

    if (role === 'staff') {
        if (pos === 'Finance Officer') {
            return `### 💳 UniHub AI Finance Assistant\n\nHello **${userContext.name}**! I am your **Fee & Accounts Intelligence Assistant**.\n\n**Finance Capabilities:**\n- 💳 **Fee Collection Reports:** Total fee demand, collected revenue, collection percentages\n- 📊 **Outstanding Dues Analysis:** Pending student balances by program and semester\n- 🚨 **Fee Reminders Dispatch:** Prepare and send automated fee reminders to students with overdue balances\n- 📍 **Campus Facilities & Directory:** Location finder and navigation.`;
        }
        if (pos === 'Librarian') {
            return `### 📚 UniHub AI Library Assistant\n\nHello **${userContext.name}**! I am your **Library & Circulation Assistant**.\n\n**Library Capabilities:**\n- 📖 **Catalog & Inventory:** Total book counts, available copies, category distribution\n- ⏳ **Active Loans & Overdue Tracking:** Currently issued books, return deadlines, overdue fines\n- 🔍 **Book Search & Reservations:** Title, author, ISBN lookups, member reservation queues\n- 📍 **Campus Locations:** Library rooms and study hall locator.`;
        }
        if (pos === 'Hostel Warden') {
            return `### 🏠 UniHub AI Hostel Assistant\n\nHello **${userContext.name}**! I am your **Hostel Administration Assistant**.\n\n**Hostel Capabilities:**\n- 🏠 **Hostel Occupancy & Capacity:** Resident counts, room occupancy, block allocations\n- 📝 **Leave & Outpass Review:** Pending student leave applications, approval tracking\n- 🚨 **Hostel Grievances & Incidents:** Resident complaints, discipline reports\n- 👥 **Visitor Logs:** Hostel visitor logs and check-ins.`;
        }
        if (pos === 'Security Officer') {
            return `### 🛡️ UniHub AI Security Assistant\n\nHello **${userContext.name}**! I am your **Campus Security & Safety Assistant**.\n\n**Security Capabilities:**\n- 🚨 **Incident Reports & Investigations:** Open security incidents, status tracking\n- 👥 **Active Campus Visitors:** Real-time visitor log, pass issuance, check-outs\n- 🚗 **Gate Traffic & Logs:** Vehicle and pedestrian checkpoint entries/exits\n- 🦺 **Safety & Hazard Reports:** Campus safety inspections, remediation actions\n- ⚠️ **Security Alerts:** Broadcast active campus security and weather notifications\n- 📦 **Lost & Found Custody:** Custody items, return handovers.`;
        }
        if (pos === 'Examination Officer') {
            return `### 📝 UniHub AI Examination Assistant\n\nHello **${userContext.name}**! I am your **Examination Cell Assistant**.\n\n**Examination Capabilities:**\n- 🗓️ **Exam Timetables & Schedules:** Upcoming mid-term and end-term schedules\n- 🏛️ **Exam Halls & Seating:** Hall capacity and seating arrangements\n- 📊 **Result Publication & Internal Marks:** Grade submissions, publication status.`;
        }
        if (pos === 'Transport Manager') {
            return `### 🚌 UniHub AI Transport Assistant\n\nHello **${userContext.name}**! I am your **Transport & Fleet Assistant**.\n\n**Transport Capabilities:**\n- 🚌 **Bus Routes & Stops:** Active routes, route schedules, driver assignments\n- 🚐 **Vehicle Fleet Status:** Fleet availability, capacity, maintenance records\n- 🎫 **Student Registrations:** Active transport pass holders and pending requests.`;
        }
        if (pos === 'Placement Officer') {
            return `### 💼 UniHub AI Placement Assistant\n\nHello **${userContext.name}**! I am your **Training & Placement Assistant**.\n\n**Placement Capabilities:**\n- 💼 **Placement Drives & Company Visits:** Upcoming recruiting schedules, eligibility rules\n- 📊 **Placement Statistics:** Placed student counts, package ranges\n- 👥 **Candidate Eligibility:** Candidate filtering by CGPA and branch.`;
        }
        if (pos === 'Registrar') {
            return `### 📋 UniHub AI Registrar Assistant\n\nHello **${userContext.name}**! I am your **University Records & Registry Assistant**.\n\n**Registrar Capabilities:**\n- 👥 **Student Enrollment Statistics:** Total student counts, department distribution\n- 📑 **Document Verification Overview:** Verification queues, review progress, overdue actions\n- 🏛️ **Academic Departments & Programs:** Degree programs and department registry.`;
        }
        return `### 🛠️ UniHub AI Staff Assistant\n\nHello **${userContext.name}**! I am your **Campus Operations Assistant**.\n\n**Capabilities:**\n- 🏢 **Campus Locations & Facilities:** Classroom, lab, and office finder\n- 📅 **Academic Calendar:** Term dates, holidays, and institutional events\n- 🚨 **Campus Grievances & Notifications:** Announcements and department support.`;
    }

    return `Hello **${userContext.name}**! I am **UniHub AI**, your role-aware campus intelligence assistant.`;
};

/**
 * Main AI Request Handler
 * @param {Object} req - Express request
 * @returns {Promise<Object>} Processed AI response
 */
const processAiMessage = async (req) => {
    const startTime = Date.now();
    const { message, pendingAction: clientPendingAction, conversationHistory } = req.body;
    const rawUser = req.user;

    if (!message || typeof message !== 'string') {
        throw new Error('Message is required');
    }

    // 1. Build trusted user context
    const userContext = buildUserContext(rawUser);

    // 2. Retrieve server session context
    const session = getOrCreateUserSession(userContext.userId);
    const sessionContext = {
        pendingAction: clientPendingAction || session?.pendingAction
    };

    // 3. Classify intent (considering session context)
    const { intent, toolCandidate, params } = classifyIntent(message, userContext, sessionContext);

    // 3.1 Handle Action Cancellation
    if (intent === 'action_cancellation') {
        clearUserSession(userContext.userId);
        return {
            message: '❌ **Operation cancelled.** How else can I assist you with your campus tasks?',
            intent: 'action_cancellation',
            preparedAction: null,
            pendingAction: null,
            authorizationResult: 'ALLOWED',
            userRole: userContext.role,
            latencyMs: Date.now() - startTime
        };
    }

    let responseText = '';
    let preparedAction = null;
    let returnPendingAction = null;

    // 3.2 Handle Action Resumption Query
    if (session?.pendingAction && (message.toLowerCase().includes('what were my leave dates') || message.toLowerCase().includes('what were the leave dates') || message.toLowerCase().includes('continue my leave') || message.toLowerCase().includes('my leave dates') || message.toLowerCase().includes('show my leave dates'))) {
        const p = session.pendingAction.params || {};
        const fromFmt = p.fromDate ? formatDateDisplay(parseUniHubDate(p.fromDate) || p.fromDate) : 'Pending';
        const toFmt = p.toDate ? formatDateDisplay(parseUniHubDate(p.toDate) || p.toDate) : 'Pending';
        responseText = `### 🏠 Hostel Leave Application (In Progress)\n\nHere are your currently drafted leave details:\n- **Hostel:** **${p.hostelName || 'Your Assigned Hostel'}**\n- **Period:** \`${fromFmt}\` → \`${toFmt}\` (${p.nights ? `${p.nights} nights` : 'dates selected'})\n- **Reason:** "${p.reason || 'Pending'}"\n\n${session.pendingAction.readyToExecute ? 'Click **Confirm & Submit** below to submit your application, or provide new details.' : 'Please provide the missing reason to complete your leave application.'}`;
        returnPendingAction = session.pendingAction;
        updateUserSession(userContext.userId, returnPendingAction);
        if (session.pendingAction.readyToExecute) {
            preparedAction = {
                isComplete: true,
                requiresConfirmation: true,
                actionType: 'APPLY_HOSTEL_LEAVE',
                summary: p,
                confirmationMessage: 'Please confirm your leave application.'
            };
        }
        return {
            message: responseText,
            intent: 'action_request',
            preparedAction,
            pendingAction: returnPendingAction,
            authorizationResult: 'ALLOWED',
            userRole: userContext.role,
            latencyMs: Date.now() - startTime
        };
    }

    const toolsRequested = toolCandidate ? [toolCandidate] : [];
    const toolsExecuted = [];
    let authorizationResult = 'NOT_APPLICABLE';
    let denialReason = null;
    let sourcesUsed = [];

    try {
        // 4. If a tool is candidate, check authorization
        if (toolCandidate) {
            const authCheck = authorizeTool(toolCandidate, params, userContext);
            if (!authCheck.allowed) {
                authorizationResult = 'DENIED';
                denialReason = authCheck.reason;
                responseText = `🚫 **Access Denied:** ${authCheck.reason}\n\n*UniHub AI strictly enforces role and department data security boundaries.*`;
                clearUserSession(userContext.userId);
            } else {
                authorizationResult = 'ALLOWED';
                const toolStart = Date.now();
                const toolResult = await executeTool(toolCandidate, params || {}, userContext);
                const toolDuration = Date.now() - toolStart;

                toolsExecuted.push({
                    toolName: toolCandidate,
                    status: 'SUCCESS',
                    executionTimeMs: toolDuration
                });

                if (toolCandidate === 'prepareHostelLeave') {
                    if (toolResult.denied) {
                        clearUserSession(userContext.userId);
                        responseText = formatToolResponse(toolCandidate, toolResult, message);
                    } else if (!toolResult.isComplete) {
                        if (toolResult.error) {
                            responseText = `### 🏠 Hostel Leave Application\n\n⚠️ **${toolResult.error}**\n\nPlease provide your leave dates again (e.g. \`1/09/2026 to 7/09/2026\`).`;
                            returnPendingAction = {
                                tool: 'prepareHostelLeave',
                                params: { reason: params?.reason },
                                missingFields: ['start date (fromDate)', 'end date (toDate)']
                            };
                            updateUserSession(userContext.userId, returnPendingAction);
                        } else {
                            const hasDates = params?.fromDate && params?.toDate;
                            const parsedFrom = hasDates ? parseUniHubDate(params.fromDate) : null;
                            const parsedTo = hasDates ? parseUniHubDate(params.toDate) : null;
                            if (parsedFrom && parsedTo && !isNaN(parsedFrom.getTime()) && !isNaN(parsedTo.getTime())) {
                                const nights = Math.max(1, Math.ceil((parsedTo.getTime() - parsedFrom.getTime()) / (1000 * 60 * 60 * 24)));
                                const fromFmt = formatDateDisplay(parsedFrom);
                                const toFmt = formatDateDisplay(parsedTo);
                                responseText = `Got it. Leave dates are **${fromFmt}** to **${toFmt}** (${nights} night${nights !== 1 ? 's' : ''}).\n\nPlease provide the **reason** for your hostel leave (e.g. *Family function, Going home, Medical emergency*).`;
                                returnPendingAction = {
                                    tool: 'prepareHostelLeave',
                                    params: { fromDate: params.fromDate, toDate: params.toDate },
                                    missingFields: ['reason for leave']
                                };
                                updateUserSession(userContext.userId, returnPendingAction);
                            } else {
                                responseText = `To apply for hostel leave, I need:\n• From date\n• To date\n• Reason for leave\n\nPlease provide your leave dates (e.g. \`1/09/2026 to 7/09/2026\`).`;
                                returnPendingAction = {
                                    tool: 'prepareHostelLeave',
                                    params: {},
                                    missingFields: ['start date (fromDate)', 'end date (toDate)', 'reason for leave']
                                };
                                updateUserSession(userContext.userId, returnPendingAction);
                            }
                        }
                    } else if (toolResult.isComplete && toolResult.requiresConfirmation) {
                        preparedAction = toolResult;
                        returnPendingAction = {
                            tool: 'prepareHostelLeave',
                            params: toolResult.summary,
                            summary: toolResult.summary,
                            readyToExecute: true,
                            isComplete: true
                        };
                        updateUserSession(userContext.userId, returnPendingAction);
                        responseText = formatToolResponse(toolCandidate, toolResult, message);
                    }
                } else if (toolCandidate === 'executeHostelLeave') {
                    clearUserSession(userContext.userId);
                    responseText = formatToolResponse(toolCandidate, toolResult, message);
                } else {
                    if (toolResult.requiresConfirmation) {
                        preparedAction = toolResult;
                        responseText = `**Action Prepared:** ${toolResult.confirmationMessage}\n\nPlease review the details in the confirmation widget below and click **Confirm & Submit** to execute this operation.`;
                    } else {
                        responseText = formatToolResponse(toolCandidate, toolResult, message);
                    }

                    // Entity Memory Tracking
                    if (['getMyExamCountdown', 'getMyExamSchedule', 'getStudentComplexExamStudyPlan'].includes(toolCandidate)) {
                        const examSubj = toolResult.nextExamSubject || toolResult.subject || params?.subject;
                        if (examSubj) {
                            updateUserSession(userContext.userId, session?.pendingAction, { lastMentionedEntity: { type: 'exam', subject: examSubj } });
                        }
                    }

                    // Interruption Handling: Preserve pendingAction if user asked an informational query
                    const priorPending = clientPendingAction || session?.pendingAction || sessionContext?.pendingAction;
                    if (priorPending && !toolCandidate.startsWith('prepare') && !toolCandidate.startsWith('execute')) {
                        returnPendingAction = priorPending;
                        updateUserSession(userContext.userId, returnPendingAction);
                        responseText += `\n\n> 💡 *Note: Your pending hostel leave application is saved. You can say "continue my leave" or provide leave dates anytime.*`;
                    }
                }

                sourcesUsed.push(toolCandidate);
            }
        } else {
            // General Conversational Response (Role-Aware)
            responseText = getRoleAwareGreeting(userContext);
        }
    } catch (err) {
        console.error('[AI Gateway Processing Error]:', err);
        responseText = `⚠️ **UniHub AI encountered a temporary issue while processing your request.** Please try again.`;
    }

    const latencyMs = Date.now() - startTime;

    // 5. Record Audit Log
    try {
        await AiAuditLog.create({
            userId: userContext.userId,
            userName: userContext.name,
            role: userContext.role,
            position: userContext.facultyPosition || userContext.staffPosition || userContext.adminRole || userContext.role,
            department: userContext.department,
            query: message,
            intent,
            toolsRequested,
            authorizationResult,
            denialReason,
            toolsExecuted,
            actionConfirmed: false,
            actionType: preparedAction ? preparedAction.actionType : undefined,
            actionStatus: preparedAction ? 'PREPARED' : 'NONE',
            sourcesUsed,
            latencyMs,
            responseSummary: responseText.slice(0, 300)
        });
    } catch (auditErr) {
        console.error('[AI Audit Logging Failed]:', auditErr);
    }

    return {
        message: responseText,
        intent,
        preparedAction,
        pendingAction: returnPendingAction,
        authorizationResult,
        userRole: userContext.role,
        latencyMs
    };
};

/**
 * Handles explicit confirmation and execution of prepared write actions
 * @param {Object} req 
 * @returns {Promise<Object>} Execution result
 */
const executeConfirmedAction = async (req) => {
    const { actionType, params } = req.body;
    const userContext = buildUserContext(req.user);

    let executionTool = null;
    if (actionType === 'APPLY_HOSTEL_LEAVE') executionTool = 'executeHostelLeave';
    if (actionType === 'SUBMIT_COMPLAINT') executionTool = 'executeComplaint';
    if (actionType === 'RESERVE_LIBRARY_BOOK') executionTool = 'executeLibraryReservation';
    if (actionType === 'PUBLISH_NOTIFICATION') executionTool = 'executeAdminNotificationDraft';
    if (actionType === 'CREATE_CAMPUS_LOCATION') executionTool = 'executeAdminCampusLocation';
    if (actionType === 'CREATE_FEE_DEADLINE_WITH_NOTIFICATIONS') executionTool = 'executeAdminCalendarFeeDeadlineWithNotifications';
    if (actionType === 'CREATE_CALENDAR_EVENT') {
        executionTool = (params?.tool === 'executeFinanceFeeDeadline' || userContext.staffPosition === 'Finance Officer')
            ? 'executeFinanceFeeDeadline'
            : 'executeAdminCalendarEvent';
    }
    if (actionType === 'SUGGEST_CAMPUS_LOCATION') executionTool = 'executeUserCampusLocationSuggestion';
    if (actionType === 'APPROVE_LOCATION_CONTRIBUTION') executionTool = 'executeAdminApproveLocationContribution';
    if (actionType === 'REJECT_LOCATION_CONTRIBUTION') executionTool = 'executeAdminRejectLocationContribution';
    if (actionType === 'SEND_FEE_REMINDERS') executionTool = 'executeFinanceFeeReminders';
    if (actionType === 'PUBLISH_SECURITY_ALERT') executionTool = 'executeSecurityAlert';

    if (!executionTool) {
        throw new Error(`Unrecognized action type: ${actionType}`);
    }

    // Idempotency: Check if this operation was already executed
    const opKey = `${actionType}_${JSON.stringify(params || {})}`;
    const cachedResult = getExecutedOperation(userContext.userId, opKey);
    if (cachedResult) {
        return cachedResult;
    }

    const authCheck = authorizeTool(executionTool, params, userContext);
    if (!authCheck.allowed) {
        throw new Error(`Action unauthorized: ${authCheck.reason}`);
    }

    const result = await executeTool(executionTool, params, userContext);
    clearUserSession(userContext.userId);
    recordExecutedOperation(userContext.userId, opKey, result);

    // Audit Log for confirmed execution
    await AiAuditLog.create({
        userId: userContext.userId,
        userName: userContext.name,
        role: userContext.role,
        position: userContext.facultyPosition || userContext.staffPosition || userContext.adminRole,
        department: userContext.department,
        query: `[Confirmed Action Execution] ${actionType}`,
        intent: 'action_execution',
        toolsRequested: [executionTool],
        authorizationResult: 'ALLOWED',
        toolsExecuted: [{ toolName: executionTool, status: 'SUCCESS' }],
        actionConfirmed: true,
        actionType,
        actionStatus: 'EXECUTED',
        responseSummary: result.message
    });

    return result;
};

module.exports = {
    processAiMessage,
    executeConfirmedAction,
    classifyIntent,
    formatToolResponse,
    getRoleAwareGreeting
};
