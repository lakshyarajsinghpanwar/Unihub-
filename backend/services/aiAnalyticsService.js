/**
 * Deterministic AI Analytics Service for UniHub
 * 
 * Implements exact mathematical calculations for:
 * 1. Attendance percentage, deficit, and recovery trajectory.
 * 2. Academic performance summarization.
 * 3. Complaint severity classification & auto-routing with safety safeguards.
 */

/**
 * Deterministic Attendance Calculation and Prediction
 * @param {number} attended - Number of classes attended
 * @param {number} total - Total classes held
 * @param {number} targetPercentage - Configured threshold (default 75%)
 * @returns {Object} Deterministic metrics
 */
const calculateAttendanceMetrics = (attended, total, targetPercentage = 75) => {
    const A = Math.max(0, parseInt(attended, 10) || 0);
    const T = Math.max(0, parseInt(total, 10) || 0);
    const target = parseFloat(targetPercentage) || 75;
    const targetFraction = target / 100;

    if (T === 0) {
        return {
            classesHeld: 0,
            classesAttended: 0,
            currentPercentage: 100,
            targetPercentage: target,
            isAboveThreshold: true,
            status: 'NO_CLASSES_HELD',
            classesNeededForTarget: 0,
            bunkableClasses: 0,
            deficitPercentage: 0,
            summary: 'No classes have been recorded yet for this period.'
        };
    }

    const currentPercentage = parseFloat(((A / T) * 100).toFixed(2));
    const isAboveThreshold = currentPercentage >= target;
    const deficitPercentage = isAboveThreshold ? 0 : parseFloat((target - currentPercentage).toFixed(2));

    let classesNeededForTarget = 0;
    let bunkableClasses = 0;

    if (!isAboveThreshold) {
        // (A + x) / (T + x) >= targetFraction
        // A + x >= targetFraction * T + targetFraction * x
        // x * (1 - targetFraction) >= targetFraction * T - A
        // x >= (targetFraction * T - A) / (1 - targetFraction)
        if (targetFraction < 1) {
            const needed = (targetFraction * T - A) / (1 - targetFraction);
            classesNeededForTarget = Math.max(0, Math.ceil(needed));
        }
    } else {
        // (A) / (T + y) >= targetFraction
        // A >= targetFraction * T + targetFraction * y
        // targetFraction * y <= A - targetFraction * T
        // y <= (A - targetFraction * T) / targetFraction
        if (targetFraction > 0) {
            const canMiss = (A - targetFraction * T) / targetFraction;
            bunkableClasses = Math.max(0, Math.floor(canMiss));
        }
    }

    let status = 'GOOD';
    if (currentPercentage < 65) {
        status = 'CRITICAL';
    } else if (currentPercentage < target) {
        status = 'WARNING';
    } else if (currentPercentage >= 90) {
        status = 'EXCELLENT';
    }

    return {
        classesHeld: T,
        classesAttended: A,
        currentPercentage,
        targetPercentage: target,
        isAboveThreshold,
        status,
        deficitPercentage,
        classesNeededForTarget,
        bunkableClasses,
        summary: isAboveThreshold
            ? `Your attendance is ${currentPercentage}% (above the ${target}% threshold). You can miss up to ${bunkableClasses} upcoming class${bunkableClasses === 1 ? '' : 'es'} without dropping below ${target}%.`
            : `Your attendance is ${currentPercentage}% (${deficitPercentage}% below the ${target}% threshold). You must attend the next ${classesNeededForTarget} consecutive class${classesNeededForTarget === 1 ? '' : 'es'} to reach ${target}%.`
    };
};

/**
 * Classify complaints deterministically and assign routing targets.
 * Returns values aligned with the Complaint model's exact enum values.
 * @param {string} title 
 * @param {string} description 
 * @param {string} category 
 * @returns {Object} Classification metadata
 */
const classifyComplaint = (title = '', description = '', category = '') => {
    const text = `${title} ${description} ${category}`.toLowerCase();

    // 1. Grounded Safety & Severity Detection
    // Critical: physical safety threats, violence, harassment, medical emergencies, fire, theft, electrocution, structural hazard
    const criticalRiskKeywords = [
        'fire', 'smoke', 'electric wire', 'spark', 'short circuit', 'exposed wire', 'electrocution',
        'gas leak', 'medical emergency', 'injury', 'assault', 'harassment', 'ragging', 'abuse',
        'theft', 'stolen', 'robbery', 'break-in', 'burglary', 'laptop stolen', 'phone stolen',
        'violence', 'attack', 'attacked', 'threat', 'threat to life', 'dangerous', 'unconscious',
        'ceiling fall', 'structural crack', 'building collapse', 'flood'
    ];

    const highRiskKeywords = [
        'urgent', 'immediately', 'water supply cut', 'no water since', 'no electricity since',
        'power outage', 'blackout', 'exam tomorrow', 'deadline today', 'admit card missing',
        'unsafe', 'hazardous', 'accident', 'injured', 'stuck', 'lock broken', 'not working for days'
    ];

    const lowRiskKeywords = [
        'suggestion', 'feedback', 'request for info', 'information request', 'inquiry',
        'general query', 'proposal', 'idea', 'optional'
    ];

    const isCriticalRisk = criticalRiskKeywords.some(kw => text.includes(kw));
    const isHighRisk = !isCriticalRisk && highRiskKeywords.some(kw => text.includes(kw));
    const isLowRisk = !isCriticalRisk && !isHighRisk && lowRiskKeywords.some(kw => text.includes(kw));

    // 2. Category & Recipient Routing — mapped to Complaint model enums
    let suggestedCategory;
    let suggestedRecipient; // Must be: 'Admin' | 'HOD' | 'Hostel Warden'
    let recommendedRecipient = 'Administration';
    let targetStaffRole = 'admin';
    let targetPosition = 'Administrative Officer';
    let categoryReason = '';

    const isHostelRelated = /\b(hostel|mess|warden|dorm|dormitory|hot water|room)\b/i.test(text) && !/\b(class room|classroom|exam room|auditorium)\b/i.test(text);

    if (/\b(security|cctv|guard|intruder|theft|stolen|ragging|harassment|assault)\b/i.test(text)) {
        suggestedCategory = 'Security Issues';
        suggestedRecipient = isHostelRelated ? 'Hostel Warden' : 'Admin';
        recommendedRecipient = isHostelRelated ? 'Security Officer / Hostel Warden' : 'Campus Security Officer';
        targetStaffRole = isHostelRelated ? 'staff' : 'admin';
        targetPosition = isHostelRelated ? 'Hostel Warden' : 'Security Officer';
        categoryReason = 'Reported security incident or property theft requiring institutional attention';
    } else if (isHostelRelated) {
        suggestedCategory = 'Hostel Issues';
        suggestedRecipient = 'Hostel Warden';
        recommendedRecipient = 'Hostel Warden';
        targetStaffRole = 'staff';
        targetPosition = 'Hostel Warden';
        categoryReason = 'University student accommodation / hostel service issue';
    } else if (/\b(bus|buses|driver|transport|bus route|pickup stop|van)\b/i.test(text)) {
        suggestedCategory = 'Transport Issues';
        suggestedRecipient = 'Admin';
        recommendedRecipient = 'Transport Manager';
        categoryReason = 'University transport and bus route logistics concern';
    } else if (/\b(book|books|library|librarian|library fine|catalog|journal)\b/i.test(text)) {
        suggestedCategory = 'Library Issues';
        suggestedRecipient = 'Admin';
        recommendedRecipient = 'Chief Librarian / Library Staff';
        categoryReason = 'Library and resource access service inquiry';
    } else if (/\b(wifi|internet|server|portal|login|technical|software|network|hardware)\b/i.test(text) || /\bit\s+issues?\b/i.test(text)) {
        suggestedCategory = 'IT / Technical Issues';
        suggestedRecipient = 'Admin';
        recommendedRecipient = 'IT Support / Systems Administrator';
        categoryReason = 'Campus IT, network connectivity, or software platform issue';
    } else if (/\b(canteen|food|hygiene|cleanliness|clean|garbage|waste|dirty|washroom|toilet)\b/i.test(text)) {
        suggestedCategory = 'Campus Cleanliness Issues';
        suggestedRecipient = 'Admin';
        recommendedRecipient = 'Campus Facilities / Sanitation Supervisor';
        categoryReason = 'Sanitation, cleanliness, and public health issue';
    } else if (/\b(faculty|professor|teacher|teaching|lecture|prof)\b/i.test(text)) {
        suggestedCategory = 'Faculty Teaching Issues';
        suggestedRecipient = 'HOD';
        recommendedRecipient = 'Head of Department (HOD)';
        targetStaffRole = 'faculty';
        targetPosition = 'HOD';
        categoryReason = 'Instructional delivery or faculty concern';
    } else if (/\b(mark|marks|grade|grades|internal|cie|assignment mark|eval)\b/i.test(text)) {
        suggestedCategory = 'Internal Marks Issues';
        suggestedRecipient = 'HOD';
        recommendedRecipient = 'Head of Department (HOD)';
        targetStaffRole = 'faculty';
        targetPosition = 'HOD';
        categoryReason = 'Internal continuous evaluation or marks computation concern';
    } else if (/\b(syllabus|course|curriculum|subject content|chapter)\b/i.test(text)) {
        suggestedCategory = 'Course Content Issues';
        suggestedRecipient = 'HOD';
        recommendedRecipient = 'Head of Department (HOD)';
        targetStaffRole = 'faculty';
        targetPosition = 'HOD';
        categoryReason = 'Academic course coverage and syllabus progress inquiry';
    } else if (/\b(lab|equipment|instrument|projector|ac|fan|light|infrastructure|building|leak|leaking|leakage|broken|crack)\b/i.test(text)) {
        suggestedCategory = 'Infrastructure Issues';
        suggestedRecipient = 'Admin';
        recommendedRecipient = 'Campus Estate & Maintenance Team';
        categoryReason = 'Physical campus infrastructure, teaching equipment or facility defect';
    } else {
        suggestedCategory = category || 'Other';
        suggestedRecipient = 'Admin';
        recommendedRecipient = 'Administrative Officer';
        categoryReason = 'General institutional grievance routed to administration';
    }

    // 3. Grounded Priority Determination — Critical | High | Medium | Low
    let suggestedPriority;
    let urgency;
    let urgencyNote;
    let confidence;
    let confidenceScore;

    if (isCriticalRisk) {
        suggestedPriority = 'Critical';
        urgency = 'Immediate';
        urgencyNote = 'Severe hazard or security incident requiring immediate intervention';
        confidence = 'high';
        confidenceScore = 95;
    } else if (isHighRisk) {
        suggestedPriority = 'High';
        urgency = 'Urgent';
        urgencyNote = 'Time-sensitive issue requiring prompt operational resolution';
        confidence = 'high';
        confidenceScore = 88;
    } else if (isLowRisk) {
        suggestedPriority = 'Low';
        urgency = 'Low';
        urgencyNote = 'Routine non-urgent inquiry, suggestion or feedback';
        confidence = 'medium';
        confidenceScore = 78;
    } else {
        suggestedPriority = 'Medium';
        urgency = 'Normal';
        urgencyNote = 'Operational issue affecting student workflow but with no immediate physical danger';
        confidence = 'medium';
        confidenceScore = 85;
    }

    // 4. Generate AI summary & reasoning
    const aiReason = `${categoryReason}. ${urgencyNote}.`;
    const aiSummary = `Classified as **${suggestedCategory}** (Priority: ${suggestedPriority}, Urgency: ${urgency}) — recommended recipient: ${recommendedRecipient}.`;

    return {
        // Original fields (for internal use by aiToolRegistry)
        category: suggestedCategory,
        severity: suggestedPriority,
        suggestedPriority,
        targetRole: targetStaffRole,
        targetPosition,
        isSafetyCritical: isCriticalRisk || isHighRisk,
        recommendedAction: isCriticalRisk
            ? 'Safety-critical incident flagged for immediate emergency dispatch.'
            : `Routed to ${recommendedRecipient} for operational resolution.`,
        // Phase 1B & Admin fields
        suggestedCategory,
        suggestedRecipient,
        recommendedRecipient,
        urgency,
        aiSummary,
        aiReason,
        confidence,
        confidenceScore
    };
};

module.exports = {
    calculateAttendanceMetrics,
    classifyComplaint
};
