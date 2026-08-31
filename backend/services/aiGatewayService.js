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
    const fresh = { userId: key, pendingAction: null, lastUpdated: Date.now() };
    activeUserSessions.set(key, fresh);
    return fresh;
};

const updateUserSession = (userId, pendingAction) => {
    if (!userId) return;
    activeUserSessions.set(userId.toString(), {
        userId: userId.toString(),
        pendingAction,
        lastUpdated: Date.now()
    });
};

const clearUserSession = (userId) => {
    if (!userId) return;
    activeUserSessions.delete(userId.toString());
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
        const extracted = extractHostelLeaveDetails(message);
        let mergedReason = extracted.reason;
        // If message is simple text without dates and reason was missing, treat full text as reason
        if (!mergedReason && !extracted.fromDate && !extracted.toDate && activePending.missingFields?.includes('reason for leave')) {
            mergedReason = message.trim().replace(/^reason(?:\s+is)?[:\s]+/i, '').trim();
        }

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
    if (/\b(get|go|walk|navigate|reach|travel|head|route|map)\b.*\b(from|to)\b/.test(text) ||
        text.includes('get to') || text.includes('navigate to') || text.includes('directions to') ||
        text.includes('get from') || text.includes('go from') || text.includes('from ') && text.includes(' to ')) {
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
            md += `- **Total Academic Fees:** ₹${data.totalFees.toLocaleString()}\n`;
            md += `- **Paid Amount:** ₹${data.paidAmount.toLocaleString()}\n`;
            md += `- **Outstanding Dues:** ₹${data.outstandingDues.toLocaleString()}\n`;
            md += `- **Status:** \`${data.paymentStatus}\`\n\n`;
            if (data.recentTransactions && data.recentTransactions.length > 0) {
                md += `#### Recent Transactions:\n`;
                data.recentTransactions.forEach(t => {
                    md += `- Receipt **${t.receiptNo}**: ₹${t.amount} (${t.status}) on ${t.date}\n`;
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
                    md += `- **Date & Time:** \`${e.date}\` at \`${e.startTime} - ${e.endTime}\`\n`;
                    md += `- **Hall / Room:** **${e.room || 'TBA'}** · **Seat:** \`${e.seatNumber || 'Assigned in Hall'}\`\n\n`;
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

        default:
            return JSON.stringify(data, null, 2);
    }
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
            message: '❌ **Hostel leave application cancelled.** How else can I help you today?',
            intent: 'action_cancellation',
            preparedAction: null,
            pendingAction: null,
            authorizationResult: 'ALLOWED',
            userRole: userContext.role,
            latencyMs: Date.now() - startTime
        };
    }

    const toolsRequested = toolCandidate ? [toolCandidate] : [];
    const toolsExecuted = [];
    let authorizationResult = 'NOT_APPLICABLE';
    let denialReason = null;
    let responseText = '';
    let preparedAction = null;
    let returnPendingAction = null;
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
                            // User provided invalid dates / end before start
                            responseText = `### 🏠 Hostel Leave Application\n\n⚠️ **${toolResult.error}**\n\nPlease provide your leave dates again (e.g. \`1/09/2026 to 7/09/2026\`).`;
                            returnPendingAction = {
                                tool: 'prepareHostelLeave',
                                params: { reason: params?.reason },
                                missingFields: ['start date (fromDate)', 'end date (toDate)']
                            };
                            updateUserSession(userContext.userId, returnPendingAction);
                        } else {
                            // Missing fields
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
                        responseText = `**Action Prepared:** ${toolResult.confirmationMessage}\n\nPlease review the details in the confirmation widget below and click **Confirm & Submit** to execute this request.`;
                    } else {
                        responseText = formatToolResponse(toolCandidate, toolResult, message);
                    }
                }

                sourcesUsed.push(toolCandidate);
            }
        } else {
            // General Conversational Response
            responseText = `Hello **${userContext.name}**! I am your **UniHub AI Assistant**.\n\nAs a **${userContext.facultyPosition || userContext.staffPosition || userContext.role.toUpperCase()}** in **${userContext.department || 'UniHub'}**, you can ask me about:\n- 📊 Your Attendance, Timetable, Exams & Fees\n- 📚 Library Catalog & Borrowing records\n- 📄 Study Materials, Notes & Syllabus\n- 📍 Campus Locations & Classroom Navigation\n- 🎓 Educational Concepts (DBMS, GATE, Career Roadmaps)\n- ✍️ Apply for Hostel Leave, Reserve Books & Lodge Complaints.`;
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

    if (!executionTool) {
        throw new Error(`Unrecognized action type: ${actionType}`);
    }

    const authCheck = authorizeTool(executionTool, params, userContext);
    if (!authCheck.allowed) {
        throw new Error(`Action unauthorized: ${authCheck.reason}`);
    }

    const result = await executeTool(executionTool, params, userContext);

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
    formatToolResponse
};
