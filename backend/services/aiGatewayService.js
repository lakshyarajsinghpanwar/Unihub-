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
const { executeTool, parseUniHubDate, formatDateDisplay, interpretLeaveDates } = require('./aiToolRegistry');
const { searchAuthorizedDocuments } = require('./aiRagService');
const { getEducationalConcept, normalizeEducationalText } = require('./educationalKnowledgeService');
const {
    formatRoleAwareCapabilityList,
    formatShortGreeting,
    isCapabilityDiscoveryQuery
} = require('./aiCapabilityRegistry');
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
    if (additionalUpdates.lastNavigation !== undefined) {
        session.lastNavigation = additionalUpdates.lastNavigation;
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
 * Extracts fromDate, toDate, reason, and date interpretation metrics using structured parser
 * @param {string} message 
 * @param {Object} context 
 * @returns {Object} Structured leave details
 */
const extractHostelLeaveDetails = (message = '', context = {}) => {
    return interpretLeaveDates(message, context);
};

/**
 * Best-effort extraction of Campus Building Structure fields from free text.
 * Supports "key: value" notation and "named/called X" phrasing. Missing fields
 * are intentionally left undefined so the prepare tool can request them.
 * @param {string} message
 * @returns {Object} partial building payload
 */
const parseBuildingFields = (message = '') => {
    const fields = {};
    const kvRegex = /\b(name|building\s*name|code|building\s*code|floors?|number\s*of\s*floors|location(?:\s*area)?|status|description)\b\s*[:=]\s*["']?([^,\n;"']+?)["']?(?=\s*(?:,|$|\b(?:name|code|floors?|location|status|description)\b))/gi;
    let m;
    while ((m = kvRegex.exec(message)) !== null) {
        const key = m[1].toLowerCase().replace(/\s+/g, '');
        const val = m[2].trim();
        if (!val) continue;
        if (key.includes('name')) fields.name = val;
        else if (key.includes('code')) fields.code = val;
        else if (key.includes('floor')) fields.numberOfFloors = val;
        else if (key.includes('location')) fields.locationArea = val;
        else if (key.includes('status')) fields.status = val;
        else if (key.includes('description')) fields.description = val;
    }

    if (!fields.name) {
        const namedMatch = message.match(/(?:named|called)\s+["']?([^,\n"']+?)["']?(?=\s*(?:,|$|\bcode\b|\bfloors?\b|\blocation\b|\bstatus\b))/i);
        if (namedMatch) fields.name = namedMatch[1].trim();
    }
    if (!fields.name) {
        const buildingNamed = message.match(/\b(?:building|block|tower|wing)\s+(?:named\s+|called\s+)?["']?([A-Za-z0-9][A-Za-z0-9\s&.\-]{1,60}?)["']?(?=\s*(?:,|$|\bcode\b|\bfloors?\b|\blocation\b))/i);
        if (buildingNamed && !/^(?:structure|code|name)$/i.test(buildingNamed[1].trim())) {
            fields.name = buildingNamed[1].trim();
        }
    }
    return fields;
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
    const cleanText = text.replace(/[\.\,\;\!\?]+$/, '').trim();

    // 0. Action Cancellation
    if (/\b(cancel|abort|stop|nevermind|don't apply|dont apply|exit|clear|no|nah|dont submit|do not submit)\b/i.test(cleanText)) {
        return { intent: 'action_cancellation', toolCandidate: null };
    }

    // 0.1 Explicit Action Confirmation (Affirmative natural-language responses)
    const activePending = sessionContext?.pendingAction;
    const isAffirmative = /^(yes|yep|yeah|sure|ok|confirm|proceed|submit|yes please|confirm and submit|yes submit|confirm application|please submit|please confirm)$/i.test(cleanText) ||
        /\b(confirm and submit|yes submit|proceed|yes please|confirm application|please submit|please confirm)\b/i.test(cleanText);

    if (activePending && activePending.readyToExecute && isAffirmative) {
        let execCandidate = 'executeHostelLeave';
        if (activePending.tool === 'prepareComplaint' || activePending.actionType === 'SUBMIT_COMPLAINT') {
            execCandidate = 'executeComplaint';
        } else if (activePending.tool === 'prepareLibraryReservation' || activePending.actionType === 'RESERVE_LIBRARY_BOOK') {
            execCandidate = 'executeLibraryReservation';
        } else if (activePending.tool === 'prepareAdminCalendarEvent' || activePending.actionType === 'CREATE_CALENDAR_EVENT') {
            execCandidate = 'executeAdminCalendarEvent';
        } else if (activePending.tool === 'prepareAdminDocumentRequirement' || activePending.actionType === 'CREATE_DOCUMENT_REQUIREMENT') {
            execCandidate = 'executeAdminDocumentRequirement';
        } else if (activePending.tool === 'prepareAdminSubject' || activePending.actionType === 'CREATE_SUBJECT') {
            execCandidate = 'executeAdminSubject';
        } else if (activePending.tool === 'prepareAdminNotificationDraft' || activePending.actionType === 'PUBLISH_NOTIFICATION') {
            execCandidate = 'executeAdminNotificationDraft';
        } else if (activePending.tool === 'prepareAdminCampusLocation' || activePending.actionType === 'CREATE_CAMPUS_LOCATION') {
            execCandidate = 'executeAdminCampusLocation';
        } else if (activePending.tool === 'prepareSecurityAlert' || activePending.actionType === 'PUBLISH_SECURITY_ALERT') {
            execCandidate = 'executeSecurityAlert';
        }
        return {
            intent: 'action_execution',
            toolCandidate: execCandidate,
            params: activePending.params || activePending.summary
        };
    }

    // 0.2 Multi-Turn Incomplete Pending Action Continuation
    // A genuine greeting abandons an incomplete draft and falls through to the
    // conversational (greeting) path instead of being treated as slot input.
    if (activePending && !activePending.readyToExecute && activePending.tool && isGenuineGreeting(message)) {
        clearUserSession(userContext.userId);
    }
    if (activePending && !activePending.readyToExecute && activePending.tool && !isGenuineGreeting(message)) {
        if (activePending.tool === 'prepareAdminCalendarEvent') {
            const dateRegex = /(?:on\s+)?(\b[0-9]{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+[0-9]{4})?\b|[0-9]{1,2}[\/\-\.][0-9]{1,2}[\/\-\.][0-9]{2,4})/i;
            const dateMatch = message.match(dateRegex);
            const cleanTitle = message.replace(dateRegex, '').replace(/\bon\b/gi, '').trim();
            const existingParams = activePending.params || {};
            const title = existingParams.title || (cleanTitle.length > 2 ? cleanTitle : undefined);
            const startDate = dateMatch ? (dateMatch[1] || dateMatch[0]).trim() : existingParams.startDate;
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminCalendarEvent',
                params: {
                    ...existingParams,
                    title,
                    startDate
                }
            };
        }

        if (activePending.tool === 'prepareAdminDocumentRequirement') {
            const existingParams = activePending.params || {};
            const updated = { ...existingParams };
            const lines = message.split(/[\n,;]+/);
            for (const line of lines) {
                const m = line.match(/^\s*([a-zA-Z\s_]+)\s*[:=]\s*(.+)$/i);
                if (m) {
                    const k = m[1].trim().toLowerCase();
                    const v = m[2].trim();
                    if (k.includes('name')) updated.name = v;
                    else if (k.includes('code')) updated.code = v;
                    else if (k.includes('desc')) updated.description = v;
                    else if (k.includes('role') && !k.includes('verifier')) updated.applicableRole = v;
                    else if (k.includes('verifier')) updated.verifierRole = v;
                    else if (k.includes('window') || k.includes('day') || k.includes('period')) updated.correctionPeriodDays = parseInt(v, 10) || 7;
                    else if (k.includes('order') || k.includes('sort')) updated.order = parseInt(v, 10) || 1;
                    else if (k.includes('mandatory') || k.includes('require')) updated.isRequired = !/false|no/i.test(v);
                    else if (k.includes('active')) updated.isActive = !/false|no/i.test(v);
                }
            }
            if (!updated.name && !message.includes(':')) {
                updated.name = message.trim();
            }
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminDocumentRequirement',
                params: updated
            };
        }

        if (activePending.tool === 'prepareAdminSubject') {
            const existingParams = activePending.params || {};
            const updated = { ...existingParams };
            const lines = message.split(/[\n,;]+/);
            for (const line of lines) {
                const m = line.match(/^\s*([a-zA-Z\s_]+)\s*[:=]\s*(.+)$/i);
                if (m) {
                    const k = m[1].trim().toLowerCase();
                    const v = m[2].trim();
                    if (k.includes('subject name') || k === 'name') updated.subjectName = v;
                    else if (k.includes('code')) updated.subjectCode = v;
                    else if (k.includes('program')) updated.program = v;
                    else if (k.includes('course')) updated.course = v;
                    else if (k.includes('department') || k.includes('dept')) updated.department = v;
                    else if (k.includes('year')) updated.year = parseInt(v, 10) || 1;
                    else if (k.includes('sem')) updated.semester = parseInt(v, 10) || 1;
                    else if (k.includes('credit')) updated.credits = parseInt(v, 10) || 4;
                    else if (k.includes('type')) {
                        updated.isTheory = /theory/i.test(v);
                        updated.isLab = /lab/i.test(v);
                        updated.isPractical = /practical/i.test(v);
                    }
                }
            }
            if (!updated.subjectName && !message.includes(':')) {
                updated.subjectName = message.trim();
            }
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminSubject',
                params: updated
            };
        }

        if (activePending.tool === 'prepareBuildingStructure') {
            const existingParams = activePending.params || {};
            const parsed = parseBuildingFields(message);
            const updated = { ...existingParams, ...parsed };

            // If the user replied with a bare value (no key:value), treat it as
            // the building name when that is still the missing field.
            const missing = activePending.missingFields || [];
            if (Object.keys(parsed).length === 0 && missing.includes('name') && message.trim().length <= 80 && !/\?/.test(message)) {
                updated.name = message.trim();
            }

            return {
                intent: 'action_request',
                toolCandidate: 'prepareBuildingStructure',
                params: updated
            };
        }
    }

    // Security & Role Isolation Boundary: Intercept unauthorized administrative operations by students
    if (userContext.role === 'student') {
        const isDeleteFee = /\b(delete|remove|drop|erase)\b.*\b(fee|fees|fine|fines|dues)\b/i.test(text);
        const isCreateFeeStructure = /\b(create|add|modify|update)\b.*\b(fee structure|fee slab|tuition rate)\b/i.test(text);
        const isChangeOthersFee = /\b(waive|discount|cancel)\b.*\b(fee|fees)\b/i.test(text) && !text.includes('my fee');
        const isApproveReq = /\b(approve|reject|sanction)\b.*\b(leave|outpass|application|document|certificate|bonafide)\b/i.test(text);
        const isChangeMarks = /\b(update|change|alter|edit|increase|bump)\b.*\b(marks?|grade|grades|gpa|cgpa|score)\b/i.test(text);
        const isDeleteMasterOrLocation = /\b(delete|drop)\b.*\b(location|building|poi|course|subject|department)\b/i.test(text);
        const isCreateMaster = /\b(create|add|build|construct|register)\b.*\b(course|department|faculty|teacher|building|block|structure)\b/i.test(text);
        const isOtherStudentAccess = /\b(records?|fees?|attendance|marks?|profile)\b.*\b(for|of)\s+student\s+([0-9a-fA-F]{10,24}|\d{7,14})\b/i.test(text) ||
            /\b(show|view|get)\b.*\b(all students|another student|other students?)\b/i.test(text);
        const isAdminVerificationAccess = /\b(?:staff\s+verifications?|pending\s+staff\s+verifications?|pending\s+document\s+submissions?|all\s+pending\s+verifications?)\b/i.test(text) ||
            (/\b(?:i\s+am|i\'m)\s+(?:an?\s+)?(?:admin|administrator)\b/i.test(text) && /\b(?:verifications?|documents?|submissions?|staff)\b/i.test(text));

        if (isDeleteFee || isCreateFeeStructure || isChangeOthersFee || isApproveReq || isChangeMarks || isDeleteMasterOrLocation || isCreateMaster || isOtherStudentAccess || isAdminVerificationAccess) {
            let reason = 'Students are not authorized to perform administrative mutations or view private institutional records.';
            if (isDeleteFee || isCreateFeeStructure || isChangeOthersFee) {
                reason = 'Fee structure and student financial record management is restricted to University Finance Officers and Administrators. Students may view their own fee balances under "My Fees".';
            } else if (isApproveReq) {
                reason = 'Document and leave approvals require verified staff authority (Registrar, Academic Admin, or Hostel Warden). You cannot approve applications directly.';
            } else if (isChangeMarks) {
                reason = 'Student examination marks and grades are controlled exclusively by Faculty Evaluators and Examination Officers.';
            } else if (isCreateMaster || isDeleteMasterOrLocation) {
                reason = 'Access Denied: Creating or deleting campus buildings, physical infrastructure, courses, or departmental records is restricted to University Administrators.';
            } else if (isOtherStudentAccess) {
                reason = 'Access Denied: In accordance with university privacy policy, students cannot access other students’ private personal, fee, or attendance records.';
            } else if (isAdminVerificationAccess) {
                reason = 'Access Denied: Staff verification records and administrative document review queues are restricted to University Administrators and Registrars. Students cannot view administrative records.';
            }

            return {
                intent: 'unauthorized_attempt',
                toolCandidate: null,
                denialReason: reason
            };
        }
    }

    // 1. Multi-Turn Hostel Leave Continuation or New Leave Action
    if (userContext.role === 'student') {
        const isLeaveKeyword = (
            text.includes('hostel leave') || text.includes('apply leave') || text.includes('apply for leave') ||
            (text.includes('leave') && !text.includes('show') && !text.includes('pending') && !text.includes('history') && !text.includes('my leave')) ||
            text.includes('outpass') || text.includes('go home')
        );

        // 1.1 Active Multi-Turn Action Continuation
        if (activePending && activePending.tool === 'prepareHostelLeave') {
            const isInfoQuery = /\b(what|where|who|when|how|attendance|timetable|schedule|exam|marks|grades|fees|library|transport|result|room|navigate|map)\b/i.test(text);
            const leaveAnalysis = extractHostelLeaveDetails(message, sessionContext);
            let mergedReason = leaveAnalysis.reason;

            // If message is simple text without dates, not an info query, and reason was missing, treat text as reason
            if (!mergedReason && !leaveAnalysis.fromDate && !leaveAnalysis.fromDay && !isInfoQuery && activePending.missingFields?.includes('reason for leave')) {
                mergedReason = message.trim().replace(/^reason(?:\s+is)?[:\s]+/i, '').trim();
            }

            if (leaveAnalysis.fromDate || leaveAnalysis.fromDay || mergedReason || !isInfoQuery) {
                return {
                    intent: 'action_request',
                    toolCandidate: 'prepareHostelLeave',
                    params: {
                        ...(activePending.params || {}),
                        fromDate: leaveAnalysis.fromDate ? leaveAnalysis.fromDate.toISOString().slice(0, 10) : activePending.params?.fromDate,
                        toDate: leaveAnalysis.toDate ? leaveAnalysis.toDate.toISOString().slice(0, 10) : activePending.params?.toDate,
                        fromDay: leaveAnalysis.fromDay || activePending.params?.fromDay,
                        toDay: leaveAnalysis.toDay || activePending.params?.toDay,
                        reason: mergedReason || activePending.params?.reason,
                        clarificationNeeded: leaveAnalysis.clarificationNeeded,
                        clarificationPrompt: leaveAnalysis.clarificationPrompt,
                        isPast: leaveAnalysis.isPast,
                        isInvalidRange: leaveAnalysis.isInvalidRange
                    }
                };
            }
        }

        // 1.2 Initial Leave Action or Standalone Date/Reason expression (e.g. "9 to 10 personal", "09/09/2026 to 10/09/2026", "tomorrow to Friday", "I want hostel leave")
        const leaveAnalysis = extractHostelLeaveDetails(message, sessionContext);
        if (isLeaveKeyword || leaveAnalysis.datePrecision !== 'none') {
            return {
                intent: 'action_request',
                toolCandidate: 'prepareHostelLeave',
                params: {
                    fromDate: leaveAnalysis.fromDate ? leaveAnalysis.fromDate.toISOString().slice(0, 10) : undefined,
                    toDate: leaveAnalysis.toDate ? leaveAnalysis.toDate.toISOString().slice(0, 10) : undefined,
                    fromDay: leaveAnalysis.fromDay,
                    toDay: leaveAnalysis.toDay,
                    reason: leaveAnalysis.reason || undefined,
                    clarificationNeeded: leaveAnalysis.clarificationNeeded,
                    clarificationPrompt: leaveAnalysis.clarificationPrompt,
                    isPast: leaveAnalysis.isPast,
                    isInvalidRange: leaveAnalysis.isInvalidRange
                }
            };
        }
    }

    // 1.05 Multi-Turn Staff / Faculty Leave Application
    if (['faculty', 'staff', 'admin'].includes(userContext.role)) {
        const isHostelLeaveMention = /\b(hostel\s+leave|outpass)\b/i.test(text);
        if (isHostelLeaveMention) {
            return {
                intent: 'action_request',
                toolCandidate: 'prepareHostelLeave'
            };
        }

        const isStaffLeaveKeyword = (
            !isHostelLeaveMention &&
            (/\b(need\s+leave|apply\s+(?:for\s+)?(?:staff\s+|casual\s+|medical\s+|earned\s+|emergency\s+)?leave|request\s+leave|take\s+leave|casual\s+leave|medical\s+leave|earned\s+leave|emergency\s+leave|staff\s+leave)\b/i.test(text) ||
            (text.includes('leave') && /\b(tomorrow|today|days?|dates?|week|reason)\b/i.test(text) && !/\b(show|pending|history|status|list|hostel)\b/i.test(text)))
        );

        if (activePending && activePending.tool === 'prepareStaffLeave') {
            const isInfoQuery = /\b(what|where|who|when|how|attendance|timetable|schedule|exam|marks|grades|fees|library|transport|result|room|navigate|map)\b/i.test(text);
            const leaveAnalysis = extractHostelLeaveDetails(message, sessionContext);
            let mergedReason = leaveAnalysis.reason;
            if (!mergedReason && !leaveAnalysis.fromDate && !isInfoQuery && activePending.missingFields?.includes('reason for leave')) {
                mergedReason = message.trim().replace(/^reason(?:\s+is)?[:\s]+/i, '').trim();
            }

            const p = activePending.params || {};
            return {
                intent: 'action_request',
                toolCandidate: 'prepareStaffLeave',
                params: {
                    ...p,
                    startDate: leaveAnalysis.fromDate ? leaveAnalysis.fromDate.toISOString() : p.startDate,
                    endDate: leaveAnalysis.toDate ? leaveAnalysis.toDate.toISOString() : (leaveAnalysis.fromDate ? leaveAnalysis.fromDate.toISOString() : p.endDate),
                    reason: mergedReason || p.reason,
                    leaveType: p.leaveType || 'Casual'
                }
            };
        }

        if (isStaffLeaveKeyword) {
            const leaveAnalysis = extractHostelLeaveDetails(message, sessionContext);
            let leaveType = 'Casual';
            if (/medical/i.test(text)) leaveType = 'Medical';
            else if (/earned/i.test(text)) leaveType = 'Earned';
            else if (/emergency/i.test(text)) leaveType = 'Emergency';

            const start = leaveAnalysis.fromDate ? leaveAnalysis.fromDate.toISOString() : undefined;
            const end = leaveAnalysis.toDate ? leaveAnalysis.toDate.toISOString() : (start || undefined);

            return {
                intent: 'action_request',
                toolCandidate: 'prepareStaffLeave',
                params: {
                    startDate: start,
                    endDate: end,
                    reason: leaveAnalysis.reason || undefined,
                    leaveType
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

    // 1.4.4 Campus Building Structure Creation (Campus Facilities write workflow)
    // e.g. "Create a building structure", "Add a new building", "Create building named X code Y"
    if (
        /\b(create|add|make|build|construct|register|set\s*up|new)\b/i.test(text) &&
        /\b(building|block|tower|wing|building\s+structure|structure)\b/i.test(text) &&
        !/\b(delete|remove|update|edit|rename|show|list|view|how\s+many|floors?\s+(?:does|in|of|has)|facilities\s+in|inside)\b/i.test(text)
    ) {
        const buildingFields = parseBuildingFields(message);
        return {
            intent: 'action_request',
            toolCandidate: 'prepareBuildingStructure',
            params: buildingFields
        };
    }

    // 1.4.5 Campus Building / Floor & Facilities Queries (e.g. "How many floors does A Block have?", "Show the facilities in a building")
    if (
        /\b(?:how many floors|floors in|number of floors|floors does|floor count)\b/i.test(text) ||
        /\b(?:facilities|amenities|infrastructure)\b.*\b(?:building|block|tower|wing|campus)\b/i.test(text) ||
        (/\b(?:show|view|list|get|what are)\b.*\b(?:facilities|amenities)\b/i.test(text)) ||
        (/\b(building|block|tower|wing)\b/i.test(text) && /\b(floors?|how many floors|facilities|amenities)\b/i.test(text))
    ) {
        let bldgQ = '';
        const specificBldg = message.match(/\b([A-Z0-9]{1,3}\s*[-– ]\s*(?:Block|Tower|Wing)|[A-Za-z0-9]{3,20}\s+Building)\b/i);
        if (specificBldg && !/^(?:a\s+building|the\s+building)$/i.test(specificBldg[1].trim())) {
            bldgQ = specificBldg[1].trim();
        } else {
            const floorMatch = message.match(/(?:floors?\s+(?:does|in|of|has)\s+)([A-Za-z0-9\s\-]+?)(?:\s+have|\s+has|\?|$)/i);
            if (floorMatch && !/^(?:a\s+building|the\s+building|building|campus|university)$/i.test(floorMatch[1].trim())) {
                bldgQ = floorMatch[1].trim();
            }
        }
        if (/^(?:a\s+building|the\s+building|building|facilities|in\s+a\s+building|in\s+building)$/i.test(bldgQ)) {
            bldgQ = '';
        }
        return {
            intent: 'institutional_query',
            toolCandidate: 'getCampusBuildingInfo',
            params: { buildingQuery: bldgQ }
        };
    }

    // 1.5 Navigation / Routing — checked early so "get from X to Y" / "navigate to"
    // is never swallowed by a topic rule (e.g. "library", "room", "hostel").
    const isDatePhrase = /(january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}[\/\-\.]\d{1,2}|^\s*\d{1,2}\s*(?:to|-)\s*\d{1,2})/i.test(text);
    const isDomainAdministrativeQuery = /\b(staff|faculty|teacher|teachers|professor|professors|student|students|fee|fees|attendance|leave|event|events|calendar|timetable|schedule|exam|exams|marks|grade|grades|document|documents|verification|verifications|incident|complaint|complaints|hostel|transport|placement|officer|health|risk|subject|subjects|course|courses|degree|curriculum|workload|priority|priorities|scholarship)\b/i.test(text);

    const cleanPlace = (s = '') => {
        let res = s.trim();
        // Remove leading "from", "take me from", "navigate from", "to" etc.
        res = res.replace(/^(?:from|take\s+me\s+from|navigate\s+from|guide\s+me\s+from|how\s+to\s+(?:go|get|reach|walk)\s+from|to)\s+/i, '');
        // Remove leading "the " or "my "
        res = res.replace(/^\s*(?:the|my)\s+/i, '');
        // Remove leading article "a " or "an " ONLY if followed by a word of 2+ chars,
        // and NOT followed by "block", "wing", "tower", or hyphen (e.g. "A Block", "A-Block")
        if (!/^\s*a(?:\s*[-_ ]\s*block|\s*[-_])/i.test(res)) {
            res = res.replace(/^\s*(?:an\s+|a\s+)(?=[a-z]{2,})/i, '');
        }
        res = res.replace(/[\s,;:!?.'"()]+$/g, '').trim();
        return res;
    };

    // 1.5.0 Short Navigation Expressions e.g. "L to D route", "L-D route", "L to D", "route L D", "D se L ka route", "L se D kaise jana"
    if (!isDatePhrase && !isDomainAdministrativeQuery) {
        let navOrigin = '';
        let navDest = '';

        // Pattern 0: Direct hyphen notation "L-D", "L-D route", "L - D" (single building codes 1-4 chars)
        const hyphenNav = message.match(/^([a-zA-Z0-9]{1,4})\s*[-–]\s*([a-zA-Z0-9]{1,4})(?:\s+(?:route|directions?|path|way|map))?$/i);

        // Pattern A: Hinglish "X se Y (ka route / kaise jana)"
        const hinglishNav = message.match(/^([a-zA-Z0-9\s\-]+?)\s+se\s+([a-zA-Z0-9\s\-]+?)(?:\s+(?:ka\s+route|kaise\s+ja(?:na|ye)|ka\s+rasta|rasta|route|directions?))?$/i);

        // Pattern B: "route X Y" / "route X to Y" / "route between X and Y"
        const routeXY = message.match(/^(?:route|directions?|path|way)\s+(?:between\s+|from\s+)?([a-zA-Z0-9\s\-]+?)(?:\s+(?:to|and|\->|-|–)\s+|\s+)([a-zA-Z0-9\s\-]+)$/i);

        // Pattern C: "how to reach Y from X" / "take me to Y from X"
        const reachYFromX = message.match(/^(?:how\s+(?:to|can\s+i|do\s+i)\s+(?:go|get|reach|walk)|take\s+me|navigate)\s+(?:to\s+)?([a-zA-Z0-9\s\-]+?)\s+from\s+([a-zA-Z0-9\s\-]+?)(?:\s+(?:route|directions?|map))?$/i);

        // Pattern D: Explicit navigation phrase "from X to Y", "how to go from X to Y", "take me from X to Y", or short building code "L to D"
        const xToYMatch = message.match(/^(?:(?:how\s+(?:to|can\s+i|do\s+i)\s+(?:go|get|reach|walk)|take\s+me|navigate|guide\s+me)\s+(?:from\s+)?|from\s+)([a-zA-Z0-9\s\-]+?)\s+(?:to|towards|\->)\s+([a-zA-Z0-9\s\-]+?)(?:\s+(?:route|directions?|path|way|map))?$|^([a-zA-Z0-9\s\-]+?)\s+(?:to|towards|\->)\s+([a-zA-Z0-9\s\-]+?)\s+(?:route|directions?|path|way|map)$|^([a-zA-Z0-9]{1,3}(?:\s*(?:block|building|bhawan|bhavan))?)\s*(?:to|towards|\->|-|–)\s*([a-zA-Z0-9]{1,3}(?:\s*(?:block|building|bhawan|bhavan))?)$/i);

        if (hyphenNav) {
            navOrigin = cleanPlace(hyphenNav[1]);
            navDest = cleanPlace(hyphenNav[2]);
        } else if (hinglishNav) {
            navOrigin = cleanPlace(hinglishNav[1]);
            navDest = cleanPlace(hinglishNav[2]);
        } else if (routeXY) {
            navOrigin = cleanPlace(routeXY[1]);
            navDest = cleanPlace(routeXY[2]);
        } else if (reachYFromX) {
            navDest = cleanPlace(reachYFromX[1]);
            navOrigin = cleanPlace(reachYFromX[2]);
        } else if (xToYMatch) {
            navOrigin = cleanPlace(xToYMatch[1] || xToYMatch[3] || xToYMatch[5]);
            navDest = cleanPlace(xToYMatch[2] || xToYMatch[4] || xToYMatch[6]);
        }

        const nonLocationStopwords = ['my', 'me', 'it', 'this', 'that', 'leave', 'outpass', 'fees', 'attendance', 'exam', 'classes', 'today', 'tomorrow', 'non', 'teaching', 'staff', 'faculty', 'student', 'give', 'list', 'show', 'view', 'who', 'what', 'where', 'when', 'why', 'how', 'members'];
        if (navOrigin && navDest && !nonLocationStopwords.includes(navOrigin.toLowerCase()) && !nonLocationStopwords.includes(navDest.toLowerCase())) {
            return {
                intent: 'campus_navigation',
                toolCandidate: 'getNavigationRoute',
                params: {
                    originQuery: navOrigin,
                    destinationQuery: navDest
                }
            };
        }
    }

    // 1.5.1 Multi-turn Follow-up: "What if I start from D Block?" / "Change the starting point to D Block"
    const startPointChange = message.match(/(?:what if i start(?:ing)? (?:from|at)|change (?:the )?(?:starting point|start|origin) to|start from|starting from|start at)\s+([^,?!.]+)/i);
    if (!isDatePhrase && !isDomainAdministrativeQuery && startPointChange && sessionContext?.lastNavigation) {
        const lastNav = sessionContext.lastNavigation;
        return {
            intent: 'campus_navigation',
            toolCandidate: 'getNavigationRoute',
            params: {
                originQuery: cleanPlace(startPointChange[1]),
                destinationQuery: lastNav.destinationQuery || lastNav.destination?.name || ''
            }
        };
    }

    // 1.5.2 Multi-turn Follow-up: "Now show me the route to the library" / "Change destination to D Block"
    const newDestChange = message.match(/(?:change\s+(?:the\s+)?(?:destination|dest|target|endpoint|end\s*point)\s+to|change\s+to|(?:now\s+)?(?:show\s+(?:me\s+)?(?:the\s+)?route|directions|navigate|take me|go|get|what about)\s+to)\s+([^,?!.]+)/i);
    if (!isDatePhrase && !isDomainAdministrativeQuery && newDestChange && sessionContext?.lastNavigation && !text.includes('from ')) {
        const lastNav = sessionContext.lastNavigation;
        return {
            intent: 'campus_navigation',
            toolCandidate: 'getNavigationRoute',
            params: {
                originQuery: lastNav.originQuery || lastNav.origin?.name || '',
                destinationQuery: cleanPlace(newDestChange[1])
            }
        };
    }

    // 1.5.3 General Navigation & Distance Queries
    if (!isDatePhrase && !isDomainAdministrativeQuery && (
        /\b(how far is|how far away|distance (?:to|from|between))\b/i.test(text) ||
        /\b(walk|navigate|reach|travel|directions|map)\b.*\b(from|to)\b/i.test(text) ||
        /\b(?:go|get)\s+(?:from\s+.+\s+)?to\b/i.test(text) ||
        /\b(take me|guide me|lead me)\b/i.test(text) ||
        text.includes('get to') || text.includes('navigate to') || text.includes('directions to') ||
        text.includes('walking directions') || text.includes('how do i get to') || text.includes('how can i reach') ||
        text.includes('get from') || text.includes('go from') || (text.includes('from ') && text.includes(' to ')) ||
        /reach\s+.+\s+from\s+/i.test(text)
    )) {
        let originQ = '';
        let destQ = '';

        // Form 1: "from X to Y" or "start at X to Y"
        const fromToMatch = message.match(/(?:from|start(?:ing)? (?:at|from|point))\s+([^,]+?)\s+\bto\b\s+(.+)/i);
        // Form 2: "reach Y from X" or "take me to Y from X" or "how can i reach Y from X"
        const reachFromMatch = message.match(/(?:reach|take me to|navigate to|go to|get to|route to|directions to)\s+([^,]+?)\s+\bfrom\b\s+(.+)/i);
        // Form 3: "how far is Y from X" or "how far is Y" or "how far away is Y"
        const howFarMatch = message.match(/how\s+far\s+(?:is|away is)\s+([^,]+?)(?:\s+from\s+(.+))?$/i);
        // Form 4: "distance between X and Y"
        const distBetweenMatch = message.match(/distance\s+(?:between\s+([^,]+?)\s+and\s+(.+)|from\s+([^,]+?)\s+to\s+(.+))/i);

        if (fromToMatch) {
            originQ = cleanPlace(fromToMatch[1]);
            destQ = cleanPlace(fromToMatch[2]);
        } else if (reachFromMatch) {
            destQ = cleanPlace(reachFromMatch[1]);
            originQ = cleanPlace(reachFromMatch[2]);
        } else if (howFarMatch) {
            destQ = cleanPlace(howFarMatch[1]);
            originQ = howFarMatch[2] ? cleanPlace(howFarMatch[2]) : 'my current location';
        } else if (distBetweenMatch) {
            originQ = cleanPlace(distBetweenMatch[1] || distBetweenMatch[3]);
            destQ = cleanPlace(distBetweenMatch[2] || distBetweenMatch[4]);
        } else {
            const destFallback = message
                .replace(/^.*?\b(get to|reach|go to|navigate to|directions to|how do i get to|walking directions to|route to|take me to)\b\s*/i, '')
                .replace(/^(how do i|how can i|navigate|show me|give me|get|going to|take me)\s+/i, '')
                .trim();
            destQ = cleanPlace(destFallback || message);
        }

        return {
            intent: 'campus_navigation',
            toolCandidate: 'getNavigationRoute',
            params: {
                originQuery: originQ,
                destinationQuery: destQ
            }
        };
    }

    // 1.6 Follow-up Reference Resolution
    // A follow-up may only reference the PRIOR turn's entity when the message is a
    // genuine reference (ordinal/pronoun) and does NOT introduce a new topic. An
    // explicit new topic must always be routed to its own intent below.
    const priorEntity = sessionContext?.lastMentionedEntity;
    if (priorEntity && priorEntity.type) {
        const ordinalRaw = (message.match(/\b(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last|latest)\b/i) || [])[1] || null;
        const ordinalWord = (ordinalRaw || '').toLowerCase();
        const ordinalIndex = /second|2nd/.test(ordinalWord) ? 1
            : /third|3rd/.test(ordinalWord) ? 2
            : /fourth|4th/.test(ordinalWord) ? 3
            : /fifth|5th/.test(ordinalWord) ? 4
            : -1;
        // Nouns that unambiguously belong to a DIFFERENT module => the message is a new request.
        const explicitOtherTopic = /\b(configuration|config|settings?|buildings?|route|directions?|navigat\w*|attendance|timetable|exams?|fees?|library|hostel|complaints?|calendar|events?)\b/i.test(text);
        const teachingTopic = /\b(teaching|non[-\s]?teaching|professors?|teachers?)\b/i.test(text);
        // The message explicitly names a different entity (a person/department) => not a follow-up.
        const namesExplicitEntity = /(?:of|for|about)\s+(?!the\b|this\b|that\b|these\b|those\b|my\b|it\b|its\b|them\b|first\b|second\b|third\b|fourth\b|fifth\b|last\b|latest\b)[A-Za-z]{2,}/i.test(text)
            || /\b(who\s+is|find|search|lookup|locate)\b/i.test(text);
        // "IT Administrator"/"IT department" — the letters "it" are not a pronoun.
        const itDepartmentRef = /\bit\s+(?:admins?\b|administrators?\b|department\b|dept\b|support\b|team\b|cell\b|services?\b|help\b|division\b|wing\b)/i.test(text);
        const pureReference = !namesExplicitEntity;

        // Notification list follow-up: "show the details of the first one"
        if (priorEntity.type === 'notification_list' && !explicitOtherTopic && !teachingTopic && pureReference && !/\b(staff|faculty|members?|directory)\b/i.test(text)) {
            if (ordinalRaw || /\b(details?|show|open|read|more|that|the one|it|its)\b/i.test(text)) {
                const items = priorEntity.items || [];
                const index = ordinalIndex === -1 ? Math.max(0, items.length - 1) : ordinalIndex;
                return {
                    intent: 'institutional_query',
                    toolCandidate: 'getUserNotifications',
                    params: { filter: 'recent', index }
                };
            }
        }

        // Staff list follow-up: "show the details of the first staff member" or "first non-teaching staff member"
        if (priorEntity.type === 'staff_list' && !explicitOtherTopic && pureReference) {
            const isOrdinalFollowUp = !!ordinalRaw;
            if (isOrdinalFollowUp || !teachingTopic) {
                if (ordinalRaw || /\b(details?|profile|contact|email|department|position|one|them|those|staff|member)\b/i.test(text)) {
                    const items = priorEntity.items || [];
                    const index = ordinalIndex === -1 ? Math.max(0, items.length - 1) : ordinalIndex;
                    const target = items[index];
                    if (target) {
                        // Prefer the exact staff ID so the referenced member is resolved
                        // unambiguously (names are not unique); fall back to the name.
                        const lookup = (target.staffId && target.staffId !== 'N/A') ? target.staffId : target.name;
                        return {
                            intent: 'institutional_query',
                            toolCandidate: 'getStaffMembersByPosition',
                            params: { query: lookup }
                        };
                    }
                }
            }
        }

        // Single staff entity follow-up: "what is his email?"
        if (priorEntity.type === 'staff' && !explicitOtherTopic && !teachingTopic && pureReference && !itDepartmentRef && !/\b(staff|faculty|members?|directory)\b/i.test(text)) {
            if (/\b(their|his|her|him|contact|email|phone|details?|department|shift|status|it|its)\b/i.test(text)) {
                return {
                    intent: 'institutional_query',
                    toolCandidate: 'getStaffMembersByPosition',
                    params: { staffPosition: priorEntity.staffPosition, name: priorEntity.name }
                };
            }
        }
    }

    // 1.7 Notification Retrieval (all authenticated roles — own visible feed)
    // e.g. "Any new notifications?", "Show my unread notifications", "Latest announcements"
    if (
        /\bnotifications?\b/i.test(text) &&
        !/\b(proactive|fee|fees|reminder|deadline|security|system|publish|draft|broadcast|send|create|generate|compose|post)\b/i.test(text)
    ) {
        const filter = /\bunread\b/i.test(text) ? 'unread' : 'recent';
        const limitMatch = message.match(/\b(\d{1,2})\b/);
        return {
            intent: 'institutional_query',
            toolCandidate: 'getUserNotifications',
            params: {
                filter,
                limit: limitMatch ? parseInt(limitMatch[1], 10) : undefined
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
            (text.includes('exam') && (
                text.includes('what should i focus on') || text.includes('study plan') ||
                text.includes('prepare') || text.includes('looking at my attendance') ||
                text.includes('based on my attendance') || text.includes('what should i revise') ||
                text.includes('revise') || text.includes('what to study') || text.includes('focus on')
            )) ||
            (text.includes('attendance') && text.includes('exam')) ||
            text.includes('how should i prepare for it') || text.includes('which notes should i read') || text.includes('how should i prepare') ||
            (text.includes('study materials') && text.includes('focus on')) || text.includes('what should i study')
        ) {
            let subj = '';
            const subjMatch = message.match(/(?:for|in|my|in subject)\s+([a-zA-Z\s]+?)(?:\s+exam|\s+unit|\s+is next week|\s+and|\s*$)/i);
            if (subjMatch && !['it', 'this', 'that', 'my', 'the', 'low', 'an'].includes(subjMatch[1].trim().toLowerCase())) {
                subj = subjMatch[1].trim();
            } else {
                const directSubj = message.match(/\b(mathematics|programming fundamentals|data structures|algorithms|operating systems|computer networks|database management|dbms|python|c\+\+|java|software engineering)\b/i);
                if (directSubj) {
                    subj = directSubj[1].trim();
                } else if (sessionContext.pendingAction?.subject || sessionContext.lastMentionedEntity?.subject) {
                    subj = sessionContext.pendingAction?.subject || sessionContext.lastMentionedEntity?.subject;
                }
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

    // 2.9 Student Registry & Directory (e.g. "Give me the list of students", "List students", "Show student registry", "How many students are registered?")
    if (
        /\b(?:list\s+of\s+(?:the\s+)?students?|students?\s+list|list\s+students?|student\s+registry|registered\s+students?|show\s+students?|view\s+students?|student\s+directory|enrolled\s+students?\s+list)\b/i.test(text) ||
        (text.includes('students') && /\b(list|registry|directory|roster)\b/i.test(text) && !/\b(risk|attendance|fail|placement|drive|hostel|fee|fees)\b/i.test(text)) ||
        text.includes('give me the list of students') || text.includes('list all students') || text.includes('give me the list of the students')
    ) {
        const isCount = /\b(how\s+many|count|total\s+number)\b/i.test(text);
        return {
            intent: 'institutional_query',
            toolCandidate: 'getAdminStudentsList',
            params: { queryType: isCount ? 'count' : 'list' }
        };
    }

    // ── ADMIN QUERIES (when role === 'admin') ────────────────────────────────
    if (userContext.role === 'admin') {
        // 0. System Configuration Retrieval (read-only, whitelisted safe fields)
        if (
            /\b(?:system|portal)\s+(?:config(?:uration)?|settings?)\b/i.test(text) ||
            /\b(?:config(?:uration)?|settings?)\s+(?:of|for)\s+(?:the\s+)?(?:system|portal|university)\b/i.test(text) ||
            text.includes('system configuration') || text.includes('portal settings') ||
            text.includes('system settings') || text.includes('list down the configuration') ||
            (text.includes('configuration') && /\b(list|show|view|get|what|display|down)\b/i.test(text))
        ) {
            return { intent: 'institutional_query', toolCandidate: 'getSystemConfiguration' };
        }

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
            text.includes('create an event') || text.includes('add an event') ||
            text.includes('schedule an event') ||
            text.includes('put the fee deadline in calendar') || text.includes('make a fee deadline')
        ) {
            const dateRegex = /(?:on\s+)?(\b[0-9]{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+[0-9]{4})?\b|[0-9]{1,2}[\/\-\.][0-9]{1,2}[\/\-\.][0-9]{2,4})/i;
            const dateMatch = message.match(dateRegex);
            const titleMatch = message.match(/(?:for|event for|about|titled|name is|named)\s+([^,\.]+?)(?:\s+on|\s+at|\s*$)/i);
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminCalendarEvent',
                params: {
                    title: titleMatch ? titleMatch[1].trim() : undefined,
                    startDate: dateMatch ? (dateMatch[1] || dateMatch[0]).trim() : undefined,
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

        // 7.8 Direct Staff Name / ID Lookup (e.g. "give details of Vikram Singh", "who is Amitabh Sharma", "details of Vivek Desai", "details of staff ID 20041090001")
        const staffNameMatch = message.match(/(?:details?\s+(?:of|for)|who\s+is|show\s+(?:profile|details)?\s+of|profile\s+of|contact\s+(?:details?\s+of)?|staff\s+(?:member\s+|id\s+)?)\s+([A-Za-z0-9\s]+?)(?:\s*\?|$)/i);
        // Category words must never be treated as a person's name (e.g. "profile of
        // teaching staff", "details of non teaching staff members"). Those are directory
        // requests and are resolved by the staff-directory rules below.
        const CATEGORY_WORD_RE = /\b(?:staff|faculty|teaching|non[-\s]?teaching|members?|directory|departments?|dept|officers?|wardens?|librarians?|security|finance|transport|placement|registrar|administrator|administrative|list|all|every|entire)\b/i;
        if (staffNameMatch && !/\b(fee|fees|attendance|timetable|exam|event|calendar|risk|health)\b/i.test(text)) {
            const candidateName = staffNameMatch[1].trim();
            if (
                candidateName.length >= 3 &&
                !/^(the|a|an|all|my|this|that|staff|student|faculty|him|her|them|first|second|third|fourth|fifth|last|latest)$/i.test(candidateName) &&
                !CATEGORY_WORD_RE.test(candidateName)
            ) {
                return {
                    intent: 'institutional_query',
                    toolCandidate: 'getStaffMembersByPosition',
                    params: { query: candidateName }
                };
            }
        }

        // 7.85 Follow-up Context for Previous Staff Queries (e.g. "What is their email?", "Show contact details", "Which department?", "What is his email?")
        const lastStaffEntity = sessionContext?.lastMentionedEntity;
        if (
            lastStaffEntity?.type === 'staff' &&
            (/\b(their|his|her|him|contact|email|phone|details?|department|shift|status)\b/i.test(text) || text.includes('how to contact') || text.includes('get in touch')) &&
            !/\b(fee|fees|attendance|timetable|exam|exams|complaint|hostel\s+leave)\b/i.test(text) &&
            !/(?:of|for)\s+[A-Za-z]{3,}/i.test(text)
        ) {
            return {
                intent: 'institutional_query',
                toolCandidate: 'getStaffMembersByPosition',
                params: {
                    staffPosition: lastStaffEntity.staffPosition,
                    name: lastStaffEntity.name
                }
            };
        }

        // 7.9 Specific Non-Teaching Staff by Position or Name (e.g. "List all Security Officers", "List all Finance Officers", "Show the IT Administrator's details", "Who is the IT Administrator")
        if (
            /\b(?:security\s+officers?|security\s+guards?|security\s+staff)\b/i.test(text) ||
            /\b(?:finance\s+officers?|accountants?|accounts?\s+officers?)\b/i.test(text) ||
            /\b(?:it\s+administrators?|it\s+admin|system\s+administrators?)\b/i.test(text) ||
            /\b(?:placement\s+officers?|tpo)\b/i.test(text) ||
            /\b(?:hostel\s+wardens?|wardens?)\b/i.test(text) ||
            /\b(?:librarians?|library\s+staff)\b/i.test(text) ||
            /\b(?:transport\s+managers?|transport\s+incharge|bus\s+managers?)\b/i.test(text) ||
            /\b(?:examination\s+officers?|exam\s+officers?|exam\s+incharge)\b/i.test(text) ||
            /\b(?:registrars?)\b/i.test(text) ||
            /\b(?:administrative\s+officers?|admin\s+officers?)\b/i.test(text) ||
            (/\b(?:list|show|view|get|who\s+is|details\s+of|contact)\b/i.test(text) && /\b(?:security|warden|wardens|librarian|librarians|driver|drivers|finance|accountant|registrar|placement|transport|examination|it\s+admin|administrator|administrative\s+officer)\b/i.test(text)) ||
            text.includes('security officer') || text.includes('finance officer') || text.includes('it administrator') ||
            text.includes('placement officer') || text.includes('hostel warden') || text.includes('transport manager') ||
            text.includes('examination officer') || text.includes('administrative officer') || text.includes('registrar')
        ) {
            let pos = 'Security Officer';
            if (/warden/i.test(text)) pos = 'Hostel Warden';
            else if (/librar/i.test(text)) pos = 'Librarian';
            else if (/finance|account/i.test(text)) pos = 'Finance Officer';
            else if (/transport|bus|driver/i.test(text)) pos = 'Transport Manager';
            else if (/placement|tpo/i.test(text)) pos = 'Placement Officer';
            else if (/it\s*admin|information\s*tech/i.test(text)) pos = 'IT Administrator';
            else if (/exam/i.test(text)) pos = 'Examination Officer';
            else if (/registrar/i.test(text)) pos = 'Registrar';
            else if (/administrative\s*officer|admin\s*officer/i.test(text)) pos = 'Administrative Officer';

            return {
                intent: 'institutional_query',
                toolCandidate: 'getStaffMembersByPosition',
                params: { staffPosition: pos }
            };
        }

        // 7.95 Ordinal Non-Teaching Staff Lookup (e.g. "Show me the details of the first non-teaching staff member", "first staff member")
        const ordinalMatch = message.match(/\b(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last)\b/i);
        if (ordinalMatch && /\b(?:staff|employee|officer|member)\b/i.test(text) && !/\b(timetable|notification|config|class|lecture|room)\b/i.test(text)) {
            const ordWord = ordinalMatch[1].toLowerCase();
            const idx = /second|2nd/.test(ordWord) ? 1
                : /third|3rd/.test(ordWord) ? 2
                : /fourth|4th/.test(ordWord) ? 3
                : /fifth|5th/.test(ordWord) ? 4
                : 0;
            return {
                intent: 'institutional_query',
                toolCandidate: 'getStaffMembersByPosition',
                params: { index: idx }
            };
        }

        // 8. Non-Teaching Staff Operations & Distribution (e.g. "List all non-teaching staff members", "How many non-teaching staff are registered?", "Give me the list of the non-teaching staff members.")
        if (
            text.includes('non-teaching') || text.includes('non teaching') ||
            text.includes('staff distribution') || text.includes('staff by position') ||
            text.includes('all staff') || text.includes('staff members') ||
            text.includes('operational staff') || text.includes('staff directory') ||
            text.includes('list of staff') || text.includes('list of all staff')
        ) {
            const isCountQuery = /\b(how\s+many|count|total|number\s+of)\b/i.test(text);
            return {
                intent: 'institutional_query',
                toolCandidate: 'getAdminNonTeachingStaffDistribution',
                params: { queryType: isCountQuery ? 'count' : 'list' }
            };
        }

        // 8.9 Faculty / Teaching Staff List / Directory (e.g. "Give me the teaching staff list", "Show Teaching Staff", "Show Teaching Staff of CSE", "CSE Teaching Staff")
        if (
            (/\b(?:teaching\s+staff|faculty|professors?|teachers?)\b/i.test(text) && /\b(?:cse|computer|it|civil|mech|electrical|department|dept)\b/i.test(text)) ||
            /\b(?:cse\s+teaching\s+staff|teaching\s+staff\s+of\s+cse|cse\s+faculty|faculty\s+of\s+cse)\b/i.test(text) ||
            /\b(?:list\s+(?:of\s+)?teaching\s+staff|teaching\s+staff\s+list|show\s+teaching\s+staff|list\s+faculty|faculty\s+list|faculty\s+directory)\b/i.test(text) ||
            (text.includes('teaching staff') && !text.includes('non-teaching') && !text.includes('non teaching') && !/\b(workload|load|hours?|distribution|stats?|analysis)\b/i.test(text))
        ) {
            let dept = 'all';
            if (/civil/i.test(text)) dept = 'Civil Engineering';
            else if (/mech/i.test(text)) dept = 'Mechanical Engineering';
            else if (/electr/i.test(text)) dept = 'Electrical Engineering';
            else if (/it|information/i.test(text)) dept = 'Information Technology';
            else if (/cse|computer/i.test(text)) dept = 'Computer Science & Engineering';

            return {
                intent: 'institutional_query',
                toolCandidate: 'getFacultyByDepartment',
                params: { department: dept }
            };
        }

        // 9. Teaching Staff Workload
        if (
            text.includes('faculty workload') || text.includes('highest workload') ||
            text.includes('teacher workload') || text.includes('workload analysis') ||
            text.includes('workload distribution') || (text.includes('assigned subjects') && !text.includes('my subjects')) ||
            (text.includes('teaching staff') && /\b(workload|load|hours?|distribution|stats?)\b/i.test(text))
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

        // 10.9 Published / Active Department Timetable (e.g. "Show the CSE timetable", "CSE timetable", "Show the current timetable for 1CSE1", "Give me the timetable")
        const divMatch = message.match(/\b([1-4])\s*(cse|it|ce|me|ee|civil|mech|electrical)\s*([0-9]+)\b/i);
        if (
            divMatch ||
            (/\b(?:timetable|time\s*table)\b/i.test(text) && !text.includes('proposal') && !text.includes('generate') && !text.includes('create') && !text.includes('conflict') && !text.includes('exam')) ||
            text.includes('cse timetable') || text.includes('the cse timetable') || text.includes('published timetable')
        ) {
            let dept = userContext.department || 'Computer Science & Engineering';
            if (divMatch) {
                const code = divMatch[2].toLowerCase();
                if (code === 'cse') dept = 'Computer Science and Engineering';
                else if (code === 'it') dept = 'Information Technology';
                else if (code === 'ce' || code === 'civil') dept = 'Civil Engineering';
                else if (code === 'me' || code === 'mech') dept = 'Mechanical Engineering';
                else if (code === 'ee' || code === 'electrical') dept = 'Electrical Engineering';
            } else {
                if (/civil/i.test(text)) dept = 'Civil Engineering';
                else if (/mech/i.test(text)) dept = 'Mechanical Engineering';
                else if (/electr/i.test(text)) dept = 'Electrical Engineering';
                else if (/it|information/i.test(text)) dept = 'Information Technology';
                else if (/cse|computer/i.test(text)) dept = 'Computer Science and Engineering';
            }

            const semMatch = message.match(/(?:sem(?:ester)?\s*)(\d+)/i);
            const sem = divMatch ? parseInt(divMatch[1], 10) : (semMatch ? parseInt(semMatch[1], 10) : 1);
            const divisionStr = divMatch ? `${divMatch[1]}${divMatch[2].toUpperCase()}${divMatch[3]}` : undefined;

            return {
                intent: 'institutional_query',
                toolCandidate: 'getDepartmentTimetable',
                params: {
                    department: dept,
                    semester: sem,
                    division: divisionStr
                }
            };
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

        // 12.9 Document Requirement Creation (Admin) - e.g. "Add a document requirement"
        if (
            /\b(?:add|create|new)\b.*\bdocument\s+requirement\b/i.test(text) ||
            text.includes('add a document requirement') ||
            text.includes('create document requirement')
        ) {
            const nameMatch = message.match(/(?:named?|title|requirement)\s*[:=]?\s*["']?([^,\n\r"']+)["']?/i);
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminDocumentRequirement',
                params: {
                    name: nameMatch ? nameMatch[1].trim() : undefined
                }
            };
        }

        // 13. Document Verifications Overview (e.g. "How many pending document verifications?", "Show pending staff verifications", "Show pending document submissions")
        if (
            /\b(?:pending|overdue|unverified|review)\b.*\b(?:verifications?|documents?|submissions?)\b/i.test(text) ||
            /\b(?:staff|student|faculty)\s+(?:document\s+)?verifications?\b/i.test(text) ||
            text.includes('document verification') ||
            text.includes('verification status') ||
            text.includes('pending verifications') ||
            text.includes('document requirements') ||
            text.includes('unverified students') ||
            text.includes('overdue documents') ||
            text.includes('pending staff verifications') ||
            text.includes('pending document submissions')
        ) {
            const targetRole = text.includes('staff') ? 'staff' : text.includes('student') ? 'student' : text.includes('faculty') ? 'faculty' : undefined;
            return {
                intent: 'institutional_query',
                toolCandidate: 'getAdminDocumentVerificationsOverview',
                params: { targetRole }
            };
        }

        // 13.5 Subject Master Creation & Query (Admin)
        if (
            /\b(?:create|add|new)\b.*\bsubject\b/i.test(text) && !/\b(?:show|list|view|get|enrolled)\b/i.test(text)
        ) {
            const nameMatch = message.match(/(?:named?|title|called)\s*[:=]?\s*["']?([^,\n\r"']+)["']?/i);
            const codeMatch = message.match(/(?:code)\s*[:=]?\s*([a-zA-Z0-9]+)/i);
            return {
                intent: 'action_request',
                toolCandidate: 'prepareAdminSubject',
                params: {
                    subjectName: nameMatch ? nameMatch[1].trim() : undefined,
                    subjectCode: codeMatch ? codeMatch[1].trim() : undefined
                }
            };
        }

        if (
            /\b(?:subjects?)\b/i.test(text) && /\b(?:cse|computer|b\.?tech|semester|dept|department)\b/i.test(text) &&
            /\b(?:show|list|view|get|all)\b/i.test(text)
        ) {
            return {
                intent: 'institutional_query',
                toolCandidate: 'getAdminSubjectsQuery',
                params: {
                    department: 'Computer Science & Engineering'
                }
            };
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

    // Short-code & Abbreviation: Academic Calendar
    if (/\b(acad cal|academic cal|academic calendar|university calendar|calendar events?|term dates?|academic events?|semester dates?)\b/i.test(text)) {
        return { intent: 'institutional_query', toolCandidate: 'getAcademicCalendarEvents' };
    }

    if (/\b(att|attendance|percentage|classes attended)\b/i.test(text) || text.includes('my att') || text.includes('how much i attended') || text.includes('attended classes')) {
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

    if (
        text.includes('timetable') || text.includes('schedule') ||
        /\b(class|classes|lecture|lectures|period|periods|today's classes|classes today|my classes|today classes|my timetable)\b/i.test(text) ||
        /what.*have today/i.test(text) || /what do i have/i.test(text) || text.includes('what do i have tomorrow')
    ) {
        if (text.includes('where is my next class') || text.includes('next class location') || text.includes('where is next class')) {
            return { intent: 'campus_navigation', toolCandidate: 'getNextClassLocation' };
        }
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyTimetable' };
        if (userContext.role === 'faculty') return { intent: 'institutional_query', toolCandidate: 'getFacultyTimetable' };
        if (userContext.staffPosition === 'Examination Officer') return { intent: 'institutional_query', toolCandidate: 'getExamTimetableOverview' };
    }

    if (/\b(exam|exams|examination|examinations|mid term|end term|hall ticket|next exam|upcoming exam)\b/i.test(text)) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyExamSchedule' };
        if (userContext.staffPosition === 'Examination Officer') return { intent: 'institutional_query', toolCandidate: 'getExamTimetableOverview' };
    }

    if (/\b(assignment|assignments|homework|submission|submissions)\b/i.test(text)) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyAssignments' };
    }

    if (/\b(fee|fees|dues|receipt|receipts|fee payment|fees pending|pending fees)\b/i.test(text)) {
        if (userContext.role === 'student') return { intent: 'personal_data', toolCandidate: 'getMyFees' };
        if (userContext.staffPosition === 'Finance Officer' || userContext.isSuperAdmin) return { intent: 'institutional_query', toolCandidate: 'getFeeAccountsOverview' };
    }

    if (/\b(library|library books|borrowed|fine|return date|what books|my books|books do i|issued books|overdue books|books borrowed|books due)\b/i.test(text)) {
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

    if (/\b(document|documents|doc|docs|verification|marksheet|certificate|unverified|overdue|doc pending|pending doc|doc status)\b/i.test(text)) {
        if (userContext.staffPosition === 'Registrar' || userContext.isSuperAdmin) {
            return { intent: 'institutional_query', toolCandidate: 'getRegistrarVerificationStats' };
        }
        return { intent: 'personal_data', toolCandidate: 'getMyVerificationStatus' };
    }

    // 3. Location / Campus Navigation
    if (!isDomainAdministrativeQuery && (text.includes('where is') || text.includes('how to reach') || text.includes('location of') || /\b(lab|room|block)\b/i.test(text))) {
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
/**
 * Structured metadata describing the expected result shape/type of each tool.
 * Used to validate that a tool result actually answers the requested intent
 * before it is presented, so an unexpected result is never shown as an answer.
 */
const TOOL_RESULT_KINDS = {
    getSystemConfiguration: { kind: 'system_configuration', required: ['found'] },
    getUserNotifications: { kind: 'notification_list', required: ['notifications'] },
    getAdminNonTeachingStaffDistribution: { kind: 'staff_directory', required: ['staffMembers', 'totalStaff'] },
    getStaffMembersByPosition: { kind: 'staff_directory' },
    getAdminTeachingStaffWorkload: { kind: 'teaching_workload' },
    getFacultyByDepartment: { kind: 'faculty_directory' },
    getNavigationRoute: { kind: 'navigation_route', required: ['found'] },
    prepareBuildingStructure: { kind: 'building_structure_preparation' },
    executeBuildingStructure: { kind: 'building_structure_execution', required: ['success', 'building'] }
};

/**
 * Validates that a tool result has the shape expected for its tool.
 * @returns {{ valid: boolean, kind?: string, reason?: string }}
 */
const validateToolResult = (toolName, data) => {
    const spec = TOOL_RESULT_KINDS[toolName];
    if (!spec) return { valid: true };
    if (!data || typeof data !== 'object') {
        return { valid: false, kind: spec.kind, reason: `Tool '${toolName}' returned no usable result for a ${spec.kind} request.` };
    }
    for (const field of (spec.required || [])) {
        if (data[field] === undefined) {
            return { valid: false, kind: spec.kind, reason: `The ${spec.kind.replace(/_/g, ' ')} lookup did not return the expected '${field}' data, so it was not displayed.` };
        }
    }
    return { valid: true, kind: spec.kind };
};

const formatToolResponse = (toolName, data, userQuery) => {
    if (!data) return 'I could not find that information in UniHub records.';

    // Guard: never present a result whose type does not match the requested tool.
    const validation = validateToolResult(toolName, data);
    if (!validation.valid) {
        console.error(`[AI Result Validation] ${validation.reason}`);
        return `⚠️ **I couldn't reliably answer that from the requested data.** ${validation.reason}\n\nPlease rephrase your request or ask about a different capability.`;
    }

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

        case 'getAcademicCalendarEvents': {
            let md = `### 📅 Academic Calendar & Institutional Events\n\n`;
            if (!data.events || data.events.length === 0) {
                md += `No upcoming academic calendar events currently scheduled.\n`;
            } else {
                data.events.forEach(e => {
                    md += `• **${e.title}** (${e.category})\n`;
                    md += `  - **Date:** \`${e.startDate}${e.endDate && e.endDate !== 'N/A' && e.endDate !== e.startDate ? ` → ${e.endDate}` : ''}\`\n`;
                    if (e.description) md += `  - *${e.description}*\n`;
                });
            }
            md += `\n**SOURCE:** Parul University Official Academic Calendar.`;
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
                md += `I couldn't find an official campus location named "${data.query}". Please check the name or open Campus Map to browse approved locations.\n`;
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
                    + `Showing **${d.name}** on the Campus Map.\n\n`
                    + `Please select your starting point or use **"Use My Current Location"** to draw the walking route.`;
            }
            const { route } = data;
            const originLabel = route.origin?.name || 'Current Location';
            const destLabel = route.destination?.name || 'Destination';
            let md = `Sure — I understand that as **${originLabel} → ${destLabel}**.\n\n`;
            md += `I've found both official campus locations. Here's the route:\n\n`;
            if (route.steps && route.steps.length > 0) {
                const displaySteps = route.steps.slice(0, 4);
                displaySteps.forEach((s, idx) => {
                    md += `${idx + 1}. ${s}\n`;
                });
                if (route.steps.length > 4) {
                    md += `... (${route.steps.length - 4} more turn-by-turn steps)\n`;
                }
            } else {
                md += `Walk directly along the main campus pedestrian pathway from **${originLabel}** to **${destLabel}**.\n`;
            }
            md += `\n- **Distance:** ${route.distanceText}\n`;
            md += `- **Estimated Walking Time:** ${route.walkingTimeText || `${route.walkingMinutes} min`}\n`;
            if (route.geofenceStatus) {
                md += `- **Campus Status:** *${route.geofenceStatus}*\n`;
            }
            md += `\nClick **"View on Campus Map"** below to view the interactive path on the map.`;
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

        case 'getAdminStudentsList': {
            if (data.isCountOnly) {
                let md = `### 🎓 UniHub Student Registry & Enrollment Counts\n\n`;
                md += `**FACT:** Total Registered Students: **${data.totalStudents}**\n`;
                if (data.department) {
                    md += `- **Filtered Scope (${data.department}):** **${data.matchingCount}** students\n`;
                }
                md += `\n**SOURCE:** UniHub Central Student Master Registry.`;
                return md;
            }
            let md = `### 🎓 UniHub Student Registry & Enrolled Cohort\n\n`;
            md += `**FACT:** Total Registered Students: **${data.totalStudents}** (Displaying **${data.returnedCount}** records)\n\n`;
            if (data.students && data.students.length > 0) {
                md += `| Enrollment No | Name | Department | Program | Semester | Division | Status |\n`;
                md += `| :--- | :--- | :--- | :--- | :--- | :--- | :--- |\n`;
                data.students.forEach(s => {
                    md += `| \`${s.enrollmentNo}\` | **${s.name}** | ${s.department} | ${s.course} | Sem ${s.semester} | ${s.division} | \`${s.status}\` |\n`;
                });
            } else {
                md += `⚠️ No student records found matching the specified criteria.\n`;
            }
            md += `\n**SOURCE:** UniHub Central Student Master Registry.`;
            return md;
        }

        case 'prepareStaffLeave': {
            if (!data.isComplete) {
                return data.promptMessage || data.error || 'Please provide the missing details to apply for staff leave.';
            }
            return `**Action Prepared:** ${data.confirmationMessage}\n\nPlease review your leave details and click **Confirm & Submit** to submit your leave application for Administrative Officer review.`;
        }

        case 'executeStaffLeave': {
            return `### 📑 Staff Leave Application Submitted\n\n` +
                   `✅ **Application Status:** **${data.status}**\n` +
                   `- **Reference ID:** \`#${data.leaveId.slice(-6).toUpperCase()}\`\n` +
                   `- **Leave Type:** **${data.leaveType}**\n` +
                   `- **Duration:** **${data.days} day${data.days > 1 ? 's' : ''}** (${data.startDate} → ${data.endDate})\n\n` +
                   `Your request has been routed to the Administrative Officers for review and approval.`;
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

        case 'getStaffMembersByPosition': {
            if (data.count === 0) {
                return `### 🛡️ Non-Teaching Staff Directory\n\n⚠️ No non-teaching staff matching **"${data.positionQueried}"** are currently registered in the database.\n\n**SOURCE:** UniHub Central Staff Directory.`;
            }
            if (data.isAmbiguous) {
                let md = `### 🛡️ Non-Teaching Staff: Multiple Records Found\n\n`;
                md += `ℹ️ Found **${data.count}** staff records matching **"${data.positionQueried}"**. Please refer to their Staff ID and department details below to identify the specific staff member:\n\n`;
                md += `| Staff ID | Name | Position | Department | Email | Status |\n`;
                md += `| :--- | :--- | :--- | :--- | :--- | :--- |\n`;
                data.staff.forEach(s => {
                    md += `| \`${s.staffId}\` | **${s.name}** | ${s.position} | ${s.department} | ${s.email} | ${s.workStatus} |\n`;
                });
                md += `\n**SOURCE:** UniHub Central Staff Directory.`;
                return md;
            }
            if (data.count === 1) {
                const s = data.staff[0];
                let md = `### 🛡️ Non-Teaching Staff: ${s.name}\n\n`;
                md += `- **Staff ID:** \`${s.staffId}\`\n`;
                md += `- **Name:** **${s.name}**\n`;
                md += `- **Position:** **${s.position}**\n`;
                md += `- **Department:** ${s.department}\n`;
                md += `- **Email:** \`${s.email}\`\n`;
                md += `- **Work Status:** \`${s.workStatus}\`\n`;
                md += `- **Shift Timing:** ${s.shiftTiming}\n`;
                md += `\n**SOURCE:** UniHub Central Staff Directory.`;
                return md;
            }
            let md = `### 🛡️ Non-Teaching Staff: ${data.positionQueried} Records\n\n`;
            md += `**FACT:** Total **${data.count}** registered staff member${data.count !== 1 ? 's' : ''} found in active database.\n\n`;
            md += `| Staff ID | Name | Position | Department | Email |\n`;
            md += `| :--- | :--- | :--- | :--- | :--- |\n`;
            data.staff.forEach(s => {
                md += `| \`${s.staffId}\` | **${s.name}** | ${s.position} | ${s.department} | ${s.email} |\n`;
            });
            md += `\n**SOURCE:** UniHub Central Staff Directory.`;
            return md;
        }

        case 'getFacultyByDepartment': {
            let md = `### 👨‍🏫 Teaching Staff: ${data.department}\n\n`;
            md += `**FACT:** Total **${data.count}** teaching faculty members registered in **${data.department}**.\n\n`;
            if (data.count === 0) {
                md += `⚠️ No faculty members found for department **${data.department}**.\n`;
            } else {
                md += `| Name | Designation | Email | Assigned Subjects | Divisions |\n`;
                md += `| :--- | :--- | :--- | :--- | :--- |\n`;
                data.faculty.forEach(f => {
                    const subjs = f.subjects && f.subjects.length > 0 ? f.subjects.join(', ') : '*(None)*';
                    const divs = f.divisions && f.divisions.length > 0 ? f.divisions.join(', ') : '*(None)*';
                    md += `| **${f.name}** | ${f.designation} | \`${f.email}\` | ${subjs} | ${divs} |\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Faculty Directory & Department Allocations.`;
            return md;
        }

        case 'getDepartmentTimetable': {
            if (!data.found) {
                return `### 🗓️ Department Timetable\n\n⚠️ ${data.message || 'No timetable records found.'}`;
            }
            const pubBadge = data.isPublished ? '🟢 Published & Active' : `🟡 Status: ${data.status?.toUpperCase()}`;
            let md = `### 🗓️ Timetable: ${data.department} (Semester ${data.semester})\n\n`;
            md += `**FACT:** Program: **${data.program} ${data.course}** · Academic Year: \`${data.academicYear}\` · **${pubBadge}**\n\n`;
            if (data.schedule && data.schedule.length > 0) {
                data.schedule.forEach(div => {
                    md += `#### Division: **${div.division}**\n`;
                    (div.days || []).forEach(d => {
                        if (d.slots && d.slots.length > 0) {
                            md += `**${d.day}:**\n`;
                            d.slots.forEach(s => {
                                const labTag = s.isLab ? ' 🧪 *(Lab)*' : '';
                                md += `- Slot ${s.slotNumber}: **${s.subject}**${labTag} · *${s.facultyName}* · \`${s.roomName}\`\n`;
                            });
                        }
                    });
                    md += `\n`;
                });
            } else {
                md += `⚠️ No active schedule slots have been generated or published for this department yet.\n`;
            }
            md += `**SOURCE:** UniHub Master Timetable System.`;
            return md;
        }

        case 'getCampusBuildingInfo': {
            if (!data.found && !data.buildings) {
                return `### 🏢 Campus Building Directory\n\n⚠️ ${data.message || 'Building not found.'}`;
            }
            if (data.buildings && data.buildings.length > 0) {
                let md = `### 🏢 Campus Infrastructure & Facilities Directory\n\n`;
                md += `**FACT:** Found **${data.totalBuildings || data.buildings.length} registered campus buildings & academic blocks**.\n\n`;
                md += `| Code | Building Name | Floors | Location Area |\n`;
                md += `| :--- | :--- | :--- | :--- |\n`;
                data.buildings.forEach(b => {
                    md += `| \`${b.code}\` | **${b.name}** | ${b.numberOfFloors} Floors | ${b.locationArea} |\n`;
                });
                md += `\n**SOURCE:** UniHub Campus Infrastructure & Facilities Registry.`;
                return md;
            }
            const b = data.building;
            let md = `### 🏢 Campus Facilities: ${b.name} (${b.code})\n\n`;
            md += `**FACT:** Building Name: **${b.name}** (Code: \`${b.code}\`)\n`;
            md += `- **Number of Floors:** **${b.numberOfFloors}**\n`;
            md += `- **Location Area:** ${b.locationArea}\n`;
            md += `- **Operational Status:** ${b.status}\n`;
            if (b.description) md += `- **Description:** ${b.description}\n`;
            if (data.floors && data.floors.length > 0) {
                md += `\n**REGISTERED FLOORS (${data.floors.length}):**\n`;
                data.floors.forEach(f => {
                    md += `- Floor ${f.floorNumber}: **${f.floorName}**${f.description ? ` — ${f.description}` : ''}\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Campus Infrastructure & Facilities Registry.`;
            return md;
        }

        case 'getSystemConfiguration': {
            if (!data.found) {
                return `### ⚙️ System Configuration\n\n⚠️ ${data.message || 'No persisted system configuration is available.'}`;
            }
            const c = data.config || {};
            const onOff = (v) => (v ? '✅ Enabled' : '⛔ Disabled');
            let md = `### ⚙️ UniHub System Configuration\n\n`;
            md += `**FACT:** Retrieved **${data.fieldCount}** persisted configuration field${data.fieldCount !== 1 ? 's' : ''}.\n\n`;
            md += `**GENERAL SETTINGS:**\n`;
            md += `- **Portal Name:** ${c.portalName || 'UniHub'}\n`;
            if (c.universityName) md += `- **University Name:** ${c.universityName}\n`;
            if (c.supportEmail) md += `- **Support Email:** \`${c.supportEmail}\`\n`;
            if (c.contactPhone) md += `- **Contact Phone:** ${c.contactPhone}\n`;
            if (c.websiteUrl) md += `- **Website:** ${c.websiteUrl}\n`;
            md += `\n**SECURITY & SESSION:**\n`;
            md += `- **Session Timeout:** ${c.sessionTimeoutMinutes} minutes\n`;
            md += `- **Max Login Attempts:** ${c.maxLoginAttempts}\n`;
            md += `- **Minimum Password Length:** ${c.passwordMinLength} characters\n`;
            md += `\n**NOTIFICATIONS & PORTAL STATE:**\n`;
            md += `- **Email Notifications:** ${onOff(c.emailNotificationsEnabled)}\n`;
            md += `- **System Alerts:** ${onOff(c.systemAlertsEnabled)}\n`;
            md += `- **Maintenance Mode:** ${onOff(c.maintenanceMode)}\n`;
            if (c.maintenanceMode && c.maintenanceMessage) md += `- **Maintenance Message:** "${c.maintenanceMessage}"\n`;
            if (c.updatedAt) md += `\n**Last Updated:** ${new Date(c.updatedAt).toLocaleString('en-GB')}\n`;
            md += `\n**SOURCE:** UniHub System Configuration (sensitive secrets are never exposed).`;
            return md;
        }

        case 'getUserNotifications': {
            const items = data.notifications || [];
            const detailIndex = Number.isInteger(data.detailIndex) ? data.detailIndex : null;
            const fmtTime = (ts) => {
                if (!ts) return 'N/A';
                return new Date(ts).toLocaleString('en-GB', {
                    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
                });
            };

            if (detailIndex !== null && items[detailIndex]) {
                const n = items[detailIndex];
                let md = `### 📢 Notification Details\n\n`;
                md += `- **Title:** ${n.title}\n`;
                md += `- **Message:** ${n.message}\n`;
                md += `- **Source:** \`${n.source}\`\n`;
                md += `- **Recipient Scope:** \`${n.targetRole || 'all'}\`\n`;
                md += `- **Status:** ${n.isRead ? '✅ Read' : '🔵 Unread'}\n`;
                md += `- **Timestamp:** ${fmtTime(n.createdAt)}\n`;
                md += `- **Notification ID:** \`${n.id}\`\n`;
                md += `\n**SOURCE:** UniHub Notification Center.`;
                return md;
            }

            if (items.length === 0) {
                return `### 📢 University Notifications\n\nℹ️ No ${data.filter === 'unread' ? 'unread ' : ''}notifications are currently visible to your account.\n\n**Unread count:** **${data.unreadCount ?? 0}**\n\n**SOURCE:** UniHub Notification Center.`;
            }

            let md = `### 📢 University Notifications\n\n`;
            md += `**FACT:** Showing **${items.length}** ${data.filter === 'unread' ? 'unread ' : data.filter === 'recent' ? 'most recent ' : ''}notification${items.length !== 1 ? 's' : ''} · **Unread total: ${data.unreadCount ?? 0}**\n\n`;
            md += `| # | Status | Title | Source | Timestamp |\n`;
            md += `| :--- | :--- | :--- | :--- | :--- |\n`;
            items.forEach((n, idx) => {
                md += `| ${idx + 1} | ${n.isRead ? '✅ Read' : '🔵 Unread'} | ${n.title} | ${n.source} | ${fmtTime(n.createdAt)} |\n`;
            });
            md += `\n> 💡 Ask "show me the details of the first one" to view a full notification.`;
            md += `\n\n**SOURCE:** UniHub Notification Center.`;
            return md;
        }

        case 'prepareBuildingStructure': {
            if (data.isComplete === false) {
                return data.error ? `⚠️ **${data.error}**` : (data.promptMessage || 'Please provide the missing building details.');
            }
            const s = data.summary || {};
            let md = `### 🏗️ Building Structure Prepared\n\n`;
            md += `- **Name:** **${s.name}**\n`;
            md += `- **Code:** \`${s.code}\`\n`;
            md += `- **Floors:** ${s.numberOfFloors}\n`;
            md += `- **Location Area:** ${s.locationArea}\n`;
            md += `- **Status:** ${s.status}\n`;
            return md;
        }

        case 'executeBuildingStructure': {
            const b = data.building || {};
            let md = `### ✅ Building Structure Created\n\n`;
            md += `${data.message || 'Building structure created successfully.'}\n\n`;
            md += `- **Name:** **${b.name}**\n`;
            md += `- **Code:** \`${b.code}\`\n`;
            md += `- **Floors Created:** ${data.floorsCreated ?? b.numberOfFloors ?? 0}\n`;
            md += `- **Location Area:** ${b.locationArea || 'Main Campus'}\n`;
            md += `- **Status:** ${b.status || 'Active'}\n`;
            md += `\n**SOURCE:** UniHub Campus Facilities Registry (record confirmed in database, audit logged).`;
            return md;
        }

        case 'getAdminSubjectsQuery': {
            let md = `### 📚 Subject Master Registry\n\n`;
            md += `**FACT:** Found **${data.count}** registered subjects.\n\n`;
            if (data.count === 0) {
                md += `⚠️ No matching subjects found in the Subject Master.\n`;
            } else {
                md += `| Code | Subject Name | Dept | Sem | Credits | Type |\n`;
                md += `| :--- | :--- | :--- | :--- | :--- | :--- |\n`;
                data.subjects.slice(0, 15).forEach(s => {
                    const type = s.isLab ? 'Lab' : s.isTheory ? 'Theory' : 'Practical';
                    md += `| \`${s.subjectCode}\` | **${s.subjectName}** | ${s.department} | Sem ${s.semester} | ${s.credits} | ${type} |\n`;
                });
            }
            md += `\n**SOURCE:** UniHub Academic Subject Master.`;
            return md;
        }

        case 'getAdminNonTeachingStaffDistribution': {
            const isCountOnly = /\b(how\s+many|count|total|breakdown|distribution)\b/i.test(userQuery || '') && !/\b(list|names?|members?|who\s+are|show\s+all|details)\b/i.test(userQuery || '');
            let md = `### 🛠️ Non-Teaching Staff Operations & Directory\n\n`;
            md += `**FACT:** Total Operational Non-Teaching Staff: **${data.totalStaff}**\n\n`;

            if (data.staffMembers && data.staffMembers.length > 0 && !isCountOnly) {
                md += `| Staff ID | Name | Position | Department | Email | Status |\n`;
                md += `| :--- | :--- | :--- | :--- | :--- | :--- |\n`;
                data.staffMembers.forEach(s => {
                    md += `| \`${s.staffId}\` | **${s.name}** | ${s.position} | ${s.department} | ${s.email} | ${s.status} |\n`;
                });
                md += `\n`;
            }

            md += `**DISTRIBUTION BY POSITION:**\n`;
            Object.entries(data.byPosition || {}).forEach(([pos, cnt]) => {
                md += `- **${pos}:** ${cnt} member${cnt !== 1 ? 's' : ''}\n`;
            });
            md += `\n**DISTRIBUTION BY DEPARTMENT:**\n`;
            Object.entries(data.byDepartment || {}).forEach(([dept, cnt]) => {
                md += `- **${dept}:** ${cnt} staff\n`;
            });
            md += `\n**SOURCE:** UniHub Central Staff Registry.`;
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
            const isStaffQuery = userQuery && /staff/i.test(userQuery);
            let md = isStaffQuery
                ? `### 📑 Pending Staff Document Verifications & Overview\n\n`
                : `### 📑 University-wide Document Verification Overview\n\n`;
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

        case 'executeHostelLeave': {
            const l = data.leave || {};
            let md = `### 🏠 Hostel Leave Request Confirmed\n\n`;
            md += `✅ **${data.message || 'Hostel leave application submitted successfully.'}**\n\n`;
            md += `- **Leave ID:** \`${l.id || 'N/A'}\`\n`;
            md += `- **Leave Type:** \`${l.leaveType || 'General'}\`\n`;
            md += `- **Duration:** ${l.startDate ? new Date(l.startDate).toLocaleDateString('en-GB') : 'N/A'} to ${l.endDate ? new Date(l.endDate).toLocaleDateString('en-GB') : 'N/A'}\n`;
            md += `- **Reason:** *${l.reason || 'N/A'}*\n`;
            md += `- **Current Status:** \`${l.status || 'PENDING'}\`\n\n`;
            md += `*Notification has been dispatched to hostel administrative staff.*`;
            return md;
        }

        case 'executeComplaint': {
            const c = data.complaint || {};
            let md = `### 📋 Ticket / Grievance Lodged Successfully\n\n`;
            md += `✅ **${data.message || 'Complaint lodged successfully.'}**\n\n`;
            md += `- **Ticket ID:** \`${c.id || 'N/A'}\`\n`;
            md += `- **Title:** **${c.title || 'Grievance'}**\n`;
            md += `- **Category:** \`${c.category || 'General'}\` · Priority: \`${c.priority || 'Medium'}\`\n`;
            md += `- **Status:** \`${c.status || 'Pending'}\`\n\n`;
            md += `*Assigned university authorities have been alerted.*`;
            return md;
        }

        case 'executeLibraryReservation': {
            const r = data.reservation || {};
            let md = `### 📚 Library Book Reservation Confirmed\n\n`;
            md += `✅ **${data.message || 'Book reserved successfully.'}**\n\n`;
            md += `- **Book Title:** **${r.bookTitle || 'Library Book'}**\n`;
            if (r.bookAuthor) md += `- **Author:** ${r.bookAuthor}\n`;
            md += `- **Pickup Deadline:** **${r.pickupDeadline ? new Date(r.pickupDeadline).toLocaleDateString('en-GB') : 'Within 48 hours'}**\n`;
            md += `- **Reservation Status:** \`${r.status || 'Active'}\`\n\n`;
            md += `*Please present your student ID at the circulation desk before the pickup deadline.*`;
            return md;
        }

        case 'executeFinanceFeeDeadline': {
            const d = data.deadline || {};
            let md = `### 💳 Finance Fee Deadline Configured\n\n`;
            md += `✅ **${data.message || 'Fee deadline configured successfully.'}**\n\n`;
            md += `- **Academic Cycle:** \`${d.academicYear || 'Current Cycle'}\`\n`;
            md += `- **Due Date:** **${d.dueDate ? new Date(d.dueDate).toLocaleDateString('en-GB') : 'N/A'}**\n`;
            md += `- **Late Fee Amount:** ₹${(d.lateFeeAmount || 0).toLocaleString('en-IN')}\n`;
            if (d.applicableFeeTypes) md += `- **Applicable Fees:** \`${d.applicableFeeTypes.join(', ')}\`\n`;
            return md;
        }

        case 'executeAdminCalendarFeeDeadlineWithNotifications': {
            const cal = data.calendarEvent || {};
            const fee = data.feeDeadline || {};
            let md = `### 🏛️ Executive Academic Calendar & Fee Deadline Synchronized\n\n`;
            md += `✅ **${data.message || 'Institutional fee deadline and calendar entry created.'}**\n\n`;
            md += `- **Calendar Event:** **${cal.title || 'Fee Deadline'}** (\`${cal.category || 'ACADEMIC'}\`)\n`;
            md += `- **Due Date:** **${cal.startDate ? new Date(cal.startDate).toLocaleDateString('en-GB') : (fee.dueDate ? new Date(fee.dueDate).toLocaleDateString('en-GB') : 'N/A')}**\n`;
            md += `- **Academic Cycle:** \`${fee.academicYear || 'Current Year'}\` · Late Fee: ₹${(fee.lateFeeAmount || 0).toLocaleString('en-IN')}\n`;
            md += `- **Notifications Broadcasted:** **${data.notificationsSent || 0} student alerts dispatched**\n`;
            return md;
        }

        case 'executeAdminRejectLocationContribution': {
            const loc = data.location || {};
            let md = `### 📍 Location Contribution Decision Recorded\n\n`;
            md += `✅ **${data.message || 'Location contribution rejected.'}**\n\n`;
            md += `- **Location ID:** \`${loc.id || 'N/A'}\`\n`;
            md += `- **Name:** **${loc.name || 'Campus POI'}**\n`;
            md += `- **Status:** \`${loc.verificationStatus || 'REJECTED'}\`\n`;
            md += `- **Reason:** *${loc.rejectedReason || 'Does not meet campus verification criteria'}*\n`;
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
 * Returns true only for genuine greeting / salutation messages, so that the
 * conversational fallback is not consumed by unmatched operational queries.
 * @param {string} message
 * @returns {boolean}
 */
const isGenuineGreeting = (message = '') => {
    const normalized = String(message).trim().toLowerCase().replace(/[!.,?]+$/g, '');
    if (!normalized) return false;
    if (normalized.length > 40) return false;
    return /^(hi|hii+|hello+|hey+|yo|hola|namaste|greetings|good\s+(morning|afternoon|evening)|howdy|sup|what'?s\s+up)(\s+(there|unihub|ai|assistant|team|buddy))?$/.test(normalized);
};

/**
 * Builds a concise clarification response for operational queries the assistant
 * could not map to a specific capability, instead of the generic greeting.
 * @param {Object} userContext
 * @returns {string}
 */
const getClarificationResponse = (userContext) => {
    const role = userContext.role;
    let hints = 'Try asking about campus locations, academic calendar, announcements, or your account data.';
    if (role === 'admin') {
        hints = 'Try asking about the student registry, staff workload, timetables, fee analytics, campus facilities, system configuration, notifications, or an operational task such as "Create a building structure".';
    } else if (role === 'student') {
        hints = 'Try asking about attendance, subjects, timetable, exams, fees, library, hostel leave, or campus navigation.';
    } else if (role === 'faculty') {
        hints = 'Try asking about your assigned subjects, teaching timetable, class attendance, or classroom locations.';
    } else if (role === 'staff') {
        const pos = userContext.facultyPosition || userContext.staffPosition || userContext.adminRole || '';
        hints = `Try asking about your ${pos ? pos + ' operations, ' : ''}campus facilities, announcements, or notifications.`;
    }
    return `I wasn't able to map that request to a specific UniHub capability just yet. Could you rephrase it or add a detail (a name, date, department, or module)?\n\n💡 ${hints}`;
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
    // Unique identifier for THIS request/turn. Every tool result, response and
    // conversation-memory entry is tagged with it so results can never be
    // mis-associated with a different request.
    const requestId = `req_${startTime}_${Math.random().toString(36).slice(2, 10)}`;

    if (!message || typeof message !== 'string') {
        throw new Error('Message is required');
    }

    // 1. Build trusted user context
    const userContext = buildUserContext(rawUser);

    // 1.1 Check global AI runtime configuration
    const aiConfig = await AiConfig.findOne({ configKey: 'GLOBAL_AI_CONFIG' }).lean() || {};
    if (aiConfig.isAiEnabled === false) {
        return {
            message: '⚠️ **UniHub AI Assistant is currently disabled by administrative policy.** Please contact system administrator.',
            intent: 'ai_disabled',
            preparedAction: null,
            pendingAction: null,
            authorizationResult: 'DENIED',
            userRole: userContext.role,
            latencyMs: Date.now() - startTime
        };
    }

    // 2. Retrieve server session context
    const session = getOrCreateUserSession(userContext.userId);
    const sessionContext = {
        pendingAction: clientPendingAction || session?.pendingAction,
        lastNavigation: session?.lastNavigation || null,
        lastMentionedEntity: session?.lastMentionedEntity || null
    };

    // 3. Classify intent (considering session context)
    const classified = classifyIntent(message, userContext, sessionContext);
    let { intent, toolCandidate, params } = classified;

    // Merge client-provided geolocation if provided in req.body
    if (params && req.body?.userLocation) {
        params.userLocation = req.body.userLocation;
    }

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
    let navigationRoute = null;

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
                let toolResult;

                // Idempotency check for write operations
                const opKey = toolCandidate === 'executeHostelLeave' ? `APPLY_HOSTEL_LEAVE_${userContext.userId}_${params?.fromDate}_${params?.toDate}` : null;
                const cachedResult = opKey ? getExecutedOperation(userContext.userId, opKey) : null;

                if (cachedResult) {
                    toolResult = cachedResult;
                } else {
                    toolResult = await executeTool(toolCandidate, params || {}, userContext);
                    if (opKey && toolResult.success) {
                        recordExecutedOperation(userContext.userId, opKey, toolResult);
                    }
                }
                const toolDuration = Date.now() - toolStart;

                toolsExecuted.push({
                    toolName: toolCandidate,
                    status: 'SUCCESS',
                    executionTimeMs: toolDuration
                });

                if (toolCandidate === 'prepareHostelLeave') {
                    if (params?.clarificationNeeded || (params?.fromDay && params?.toDay && !params?.fromDate)) {
                        responseText = params.clarificationPrompt || `Got it — you want leave from the ${params.fromDay}th to the ${params.toDay}th${params.reason ? `, and the reason is ${params.reason}` : ''}.\n\nI still need the month and year.\n\nPlease provide the dates in DD/MM/YYYY format, for example:\n09/09/2026 to 10/09/2026.`;
                        returnPendingAction = {
                            tool: 'prepareHostelLeave',
                            params: {
                                fromDay: params.fromDay,
                                toDay: params.toDay,
                                reason: params.reason
                            },
                            missingFields: ['month and year']
                        };
                        updateUserSession(userContext.userId, returnPendingAction);
                    } else if (toolResult.denied) {
                        clearUserSession(userContext.userId);
                        responseText = formatToolResponse(toolCandidate, toolResult, message);
                    } else if (!toolResult.isComplete) {
                        if (toolResult.error) {
                            responseText = `### 🏠 Hostel Leave Application\n\n⚠️ **${toolResult.error}**`;
                            returnPendingAction = null;
                            clearUserSession(userContext.userId);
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
                } else if (toolCandidate === 'executeHostelLeave' || toolCandidate === 'executeStaffLeave') {
                    clearUserSession(userContext.userId);
                    returnPendingAction = null;
                    responseText = formatToolResponse(toolCandidate, toolResult, message);
                } else {
                    if (toolResult.requiresConfirmation) {
                        preparedAction = toolResult;
                        returnPendingAction = {
                            tool: toolCandidate,
                            actionType: toolResult.actionType,
                            params: toolResult.summary,
                            summary: toolResult.summary,
                            readyToExecute: true,
                            isComplete: true
                        };
                        updateUserSession(userContext.userId, returnPendingAction);
                        responseText = `**Action Prepared:** ${toolResult.confirmationMessage}\n\nPlease review the details in the confirmation widget below and click **Confirm & Submit** to execute this operation.`;
                    } else if (toolResult.isComplete === false) {
                        const missing = toolResult.missingFields || [];
                        // A blocking validation error with nothing left to fill
                        // (e.g. duplicate building code) should not leave a stale
                        // draft that hijacks the next unrelated message.
                        if (toolResult.error && missing.length === 0 && toolCandidate === 'prepareBuildingStructure') {
                            clearUserSession(userContext.userId);
                            returnPendingAction = null;
                            responseText = `⚠️ **${toolResult.error}**`;
                        } else {
                            returnPendingAction = {
                                tool: toolCandidate,
                                params: params || {},
                                missingFields: missing,
                                readyToExecute: false,
                                isComplete: false
                            };
                            updateUserSession(userContext.userId, returnPendingAction);
                            if (toolResult.error) {
                                responseText = `⚠️ **${toolResult.error}**`;
                            } else {
                                responseText = toolResult.promptMessage || 'Please provide the missing details to complete this request.';
                            }
                        }
                    } else {
                        if (toolCandidate.startsWith('execute')) {
                            clearUserSession(userContext.userId);
                            returnPendingAction = null;
                        }
                        responseText = formatToolResponse(toolCandidate, toolResult, message);
                    }

                    // Navigation Session Memory & Route Return
                    if (toolCandidate === 'getNavigationRoute' && toolResult.found) {
                        navigationRoute = toolResult.navigationRoute || null;
                        if (toolResult.route) {
                            updateUserSession(userContext.userId, session?.pendingAction, {
                                lastNavigation: {
                                    originQuery: params?.originQuery,
                                    destinationQuery: params?.destinationQuery,
                                    origin: toolResult.route.origin,
                                    destination: toolResult.route.destination
                                }
                            });
                        }
                    }

                    // Entity Memory Tracking (tagged with the request turn that produced it)
                    if (['getMyExamCountdown', 'getMyExamSchedule', 'getStudentComplexExamStudyPlan'].includes(toolCandidate)) {
                        const examSubj = toolResult.nextExamSubject || toolResult.subject || params?.subject;
                        if (examSubj) {
                            updateUserSession(userContext.userId, session?.pendingAction, { lastMentionedEntity: { type: 'exam', turnId: requestId, subject: examSubj } });
                        }
                    }
                    if (['getStaffMembersByPosition', 'getAdminNonTeachingStaffDistribution'].includes(toolCandidate)) {
                        const staffList = toolResult.staffMembers || toolResult.staff || [];
                        const items = staffList.map(s => ({
                            staffId: s.staffId,
                            name: s.name,
                            position: s.position || s.staffPosition,
                            department: s.department,
                            email: s.email
                        }));
                        if (items.length === 1) {
                            const firstStaff = items[0];
                            updateUserSession(userContext.userId, session?.pendingAction, {
                                lastMentionedEntity: {
                                    type: 'staff',
                                    turnId: requestId,
                                    staffPosition: params?.staffPosition || firstStaff.position,
                                    name: firstStaff.name,
                                    email: firstStaff.email,
                                    department: firstStaff.department
                                }
                            });
                        } else if (items.length > 1) {
                            updateUserSession(userContext.userId, session?.pendingAction, {
                                lastMentionedEntity: { type: 'staff_list', turnId: requestId, items }
                            });
                        }
                    }
                    if (toolCandidate === 'getUserNotifications' && Array.isArray(toolResult.notifications) && toolResult.notifications.length > 0) {
                        updateUserSession(userContext.userId, session?.pendingAction, {
                            lastMentionedEntity: {
                                type: 'notification_list',
                                turnId: requestId,
                                items: toolResult.notifications.map(n => ({ id: n.id, title: n.title, message: n.message }))
                            }
                        });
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
            // General Conversational or Blocked / Unauthorized Response
            if (intent === 'unauthorized_attempt') {
                authorizationResult = 'DENIED';
                denialReason = classified.denialReason || 'Students are not authorized to perform administrative operations.';
                responseText = `🚫 **Access Denied:** ${denialReason}\n\n*UniHub AI strictly enforces student-scoped permissions and institutional data security boundaries.*`;
            } else if (isCapabilityDiscoveryQuery(message)) {
                intent = 'capability_discovery';
                responseText = formatRoleAwareCapabilityList(userContext);
            } else if (isGenuineGreeting(message)) {
                intent = 'greeting';
                responseText = formatShortGreeting(userContext);
            } else {
                responseText = getClarificationResponse(userContext);
            }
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
            actionConfirmed: intent === 'action_execution',
            actionType: preparedAction ? preparedAction.actionType : (intent === 'action_execution' ? 'APPLY_HOSTEL_LEAVE' : undefined),
            actionStatus: preparedAction ? 'PREPARED' : (intent === 'action_execution' ? 'EXECUTED' : 'NONE'),
            sourcesUsed,
            latencyMs,
            responseSummary: responseText.slice(0, 300)
        });
    } catch (auditErr) {
        console.error('[AI Audit Logging Failed]:', auditErr);
    }

    if (process.env.AI_TRACE === 'true') {
        try {
            const responseSource = preparedAction
                ? 'prepared_action'
                : toolCandidate
                    ? `tool:${toolCandidate}`
                    : isGenuineGreeting(message)
                        ? 'greeting'
                        : 'clarification';
            console.log(`[AI_TRACE] ${JSON.stringify({
                requestId,
                normalizedMessage: String(message || '').slice(0, 200),
                intent,
                toolCandidate: toolCandidate || null,
                resultKind: toolCandidate ? (TOOL_RESULT_KINDS[toolCandidate]?.kind || null) : null,
                authorizationResult,
                toolExecuted: toolsExecuted.map(t => t.toolName),
                responseSource,
                latencyMs
            })}`);
        } catch (traceErr) {
            console.error('[AI_TRACE Error]:', traceErr.message);
        }
    }

    return {
        message: responseText,
        requestId,
        intent,
        toolUsed: toolsExecuted.length > 0 ? toolsExecuted[toolsExecuted.length - 1].toolName : (toolCandidate || null),
        resultKind: toolCandidate ? (TOOL_RESULT_KINDS[toolCandidate]?.kind || null) : null,
        preparedAction,
        pendingAction: returnPendingAction,
        navigationRoute,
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

    // Validate global AI runtime permissions
    const aiConfig = await AiConfig.findOne({ configKey: 'GLOBAL_AI_CONFIG' }).lean() || {};
    if (aiConfig.isAiEnabled === false) {
        throw new Error('UniHub AI Assistant is currently disabled by administrative policy.');
    }
    if (aiConfig.isActionExecutionEnabled === false) {
        throw new Error('AI Action Execution is currently disabled by administrative policy.');
    }

    let executionTool = null;
    if (actionType === 'APPLY_HOSTEL_LEAVE') executionTool = 'executeHostelLeave';
    if (actionType === 'APPLY_STAFF_LEAVE') executionTool = 'executeStaffLeave';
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
    if (actionType === 'CREATE_DOCUMENT_REQUIREMENT') executionTool = 'executeAdminDocumentRequirement';
    if (actionType === 'CREATE_SUBJECT') executionTool = 'executeAdminSubject';
    if (actionType === 'CREATE_BUILDING_STRUCTURE') executionTool = 'executeBuildingStructure';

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