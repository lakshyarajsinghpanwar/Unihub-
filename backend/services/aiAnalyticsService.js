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

    // 1. Safety & Critical keyword detection
    const highRiskKeywords = [
        'fire', 'smoke', 'electric wire', 'spark', 'short circuit', 'exposed wire',
        'gas leak', 'medical emergency', 'injury', 'assault', 'harassment', 'ragging',
        'water overflow', 'structural crack', 'ceiling fall', 'lock broken', 'theft',
        'flood', 'electrocution', 'unconscious', 'violence', 'dangerous'
    ];

    const mediumRiskKeywords = [
        'urgent', 'immediately', 'not working for days', 'broken for a week',
        'since last week', 'no water since', 'no electricity since', 'exam tomorrow',
        'deadline today', 'accident', 'injured', 'stuck'
    ];

    const isHighRisk = highRiskKeywords.some(kw => text.includes(kw));
    const isMediumRisk = !isHighRisk && mediumRiskKeywords.some(kw => text.includes(kw));

    // 2. Category & Recipient Routing — mapped to Complaint model enums
    let suggestedCategory;
    let suggestedRecipient; // Must be: 'Admin' | 'HOD' | 'Hostel Warden'
    let targetStaffRole = 'admin';
    let targetPosition = 'Administrative Officer';
    let categoryReason = '';

    if (/\b(hostel|mess|warden|dorm|dormitory|hot water)\b/i.test(text) ||
        (/\broom\b/i.test(text) && !/\b(class room|classroom|exam room)\b/i.test(text))) {
        suggestedCategory = 'Hostel Issues';
        suggestedRecipient = 'Hostel Warden';
        targetStaffRole = 'staff';
        targetPosition = 'Hostel Warden';
        categoryReason = 'Hostel/accommodation related issue';
    } else if (/\b(bus|buses|driver|transport|bus route|pickup stop|van)\b/i.test(text)) {
        suggestedCategory = 'Transport Issues';
        suggestedRecipient = 'Admin';
        categoryReason = 'University transport related issue';
    } else if (/\b(book|books|library|librarian|library fine|catalog|journal)\b/i.test(text)) {
        suggestedCategory = 'Library Issues';
        suggestedRecipient = 'Admin';
        categoryReason = 'Library services related issue';
    } else if (/\b(wifi|internet|server|portal|login|technical|software|network|hardware)\b/i.test(text) || /\bit\s+issues?\b/i.test(text)) {
        suggestedCategory = 'IT / Technical Issues';
        suggestedRecipient = 'Admin';
        categoryReason = 'IT or technical infrastructure issue';
    } else if (/\b(security|cctv|guard|intruder|theft|stolen|ragging|harassment|assault)\b/i.test(text)) {
        suggestedCategory = 'Security Issues';
        suggestedRecipient = 'Admin';
        categoryReason = 'Campus security or safety concern';
    } else if (/\b(canteen|food|hygiene|cleanliness|clean|garbage|waste|dirty|washroom|toilet)\b/i.test(text)) {
        suggestedCategory = 'Campus Cleanliness Issues';
        suggestedRecipient = 'Admin';
        categoryReason = 'Campus cleanliness or hygiene issue';
    } else if (/\b(faculty|professor|teacher|teaching|lecture|prof)\b/i.test(text)) {
        suggestedCategory = 'Faculty Teaching Issues';
        suggestedRecipient = 'HOD';
        targetStaffRole = 'faculty';
        targetPosition = 'HOD';
        categoryReason = 'Faculty/teaching quality issue — routed to HOD';
    } else if (/\b(mark|marks|grade|grades|internal|cie|assignment mark|eval)\b/i.test(text)) {
        suggestedCategory = 'Internal Marks Issues';
        suggestedRecipient = 'HOD';
        targetStaffRole = 'faculty';
        targetPosition = 'HOD';
        categoryReason = 'Internal marks or grading concern — routed to HOD';
    } else if (/\b(syllabus|course|curriculum|subject content|chapter)\b/i.test(text)) {
        suggestedCategory = 'Course Content Issues';
        suggestedRecipient = 'HOD';
        targetStaffRole = 'faculty';
        targetPosition = 'HOD';
        categoryReason = 'Course/syllabus content issue — routed to HOD';
    } else if (/\b(lab|equipment|instrument|projector|ac|fan|light|infrastructure|building|leak|leaking|leakage|broken|crack)\b/i.test(text)) {
        suggestedCategory = 'Infrastructure Issues';
        suggestedRecipient = 'Admin';
        categoryReason = 'Campus infrastructure or equipment issue';
    } else {
        suggestedCategory = category || 'Other';
        suggestedRecipient = 'Admin';
        categoryReason = 'General complaint routed to administration';
    }

    // 3. Priority Determination — mapped to Complaint model enum: Low | Medium | High
    let suggestedPriority;
    let urgencyNote;
    let confidence;

    if (isHighRisk) {
        suggestedPriority = 'High';
        urgencyNote = 'Potential safety hazard — requires immediate attention';
        confidence = 'high';
    } else if (isMediumRisk) {
        suggestedPriority = 'Medium';
        urgencyNote = 'Time-sensitive issue that needs prompt attention';
        confidence = 'high';
    } else if (text.includes('suggestion') || text.includes('feedback') || text.includes('request for info') || text.includes('information request')) {
        suggestedPriority = 'Low';
        urgencyNote = 'Non-urgent suggestion or information request';
        confidence = 'medium';
    } else {
        suggestedPriority = 'Medium';
        urgencyNote = 'Standard service request';
        confidence = 'medium';
    }

    // 4. Generate AI summary sentence
    const aiReason = `${categoryReason}. ${urgencyNote}.`;
    const aiSummary = `Classified as **${suggestedCategory}** (Priority: ${suggestedPriority}) — ${urgencyNote.toLowerCase()}.`;

    return {
        // Original fields (for internal use by aiToolRegistry)
        category: suggestedCategory,
        severity: isHighRisk ? 'High' : isMediumRisk ? 'Medium-High' : 'Medium',
        suggestedPriority,
        targetRole: targetStaffRole,
        targetPosition,
        isSafetyCritical: isHighRisk,
        recommendedAction: isHighRisk
            ? 'Safety-critical incident flagged for immediate emergency resolution.'
            : `Routed to ${targetPosition} for standard service handling.`,
        // Phase 1B fields (for classify-complaint API response)
        suggestedCategory,
        suggestedRecipient,
        aiSummary,
        aiReason,
        confidence
    };
};

module.exports = {
    calculateAttendanceMetrics,
    classifyComplaint
};
