/**
 * UniHub Central Code Registry & Collision Validator
 *
 * This utility manages and validates code namespaces across all UniHub domains:
 * - STAFF_POSITION: Non-Teaching Staff positions (plain numeric: 101 .. 111)
 * - ADMIN_ROLE: Administrative roles (plain numeric: 121 .. 123)
 * - SPECIALIZATION: Department specializations (plain numeric: 151 .. 204)
 * - ACADEMIC_PROGRAMS / DEPARTMENTS:
 *     - BCA: 205
 *     - BBA: 305 .. 308
 *     - M.Tech: 405 .. 409
 *     - MBA: 505 .. 509
 *     - Diploma: 605 .. 611
 *     - B.Tech: 705 .. 711
 */

const DOMAIN_REGISTRY = {
    STAFF_POSITION: {
        domain: 'STAFF_POSITION',
        codes: {
            'Registrar': '101',
            'Administrative Officer': '102',
            'Examination Officer': '103',
            'Librarian': '104',
            'IT Administrator': '105',
            'Finance Officer': '106',
            'Placement Officer': '107',
            'Transport Manager': '108',
            'Security Officer': '109',
            'Hostel Warden': '111'
        }
    },
    ADMIN_ROLE: {
        domain: 'ADMIN_ROLE',
        codes: {
            'Super Admin': '121',
            'System Admin': '122',
            'Academic Admin': '123'
        }
    },
    SPECIALIZATION: {
        domain: 'SPECIALIZATION',
        codes: {
            'Artificial Intelligence': '151',
            'Data Science': '152',
            'Cyber Security': '153',
            'Cloud Computing': '154',
            'Machine Learning': '155',
            'Internet of Things': '156',
            'Data Analytics': '161',
            'Cloud Technology': '163',
            'Software Engineering': '164',
            'Deep Learning': '172',
            'Big Data Analytics': '173',
            'AI Systems': '174',
            'Thermal Engineering': '191',
            'Robotics': '192',
            'Manufacturing Engineering': '194',
            'Environmental Engineering': '202',
            'Transportation Engineering': '203',
            'Geotechnical Engineering': '204'
        }
    },
    ACADEMIC_DEPARTMENT: {
        domain: 'ACADEMIC_DEPARTMENT',
        codes: {
            // BCA (200s)
            'Computer Applications': '205',
            // BBA (300s)
            'Business Administration': '305',
            'Marketing': '306',
            'Finance': '307',
            'Human Resource Management': '308',
            // M.Tech (400s)
            'Computer Science & Engineering (PG)': '405',
            'Data Science': '406',
            'Artificial Intelligence': '407',
            'VLSI Design': '408',
            'Structural Engineering': '409',
            // MBA (500s)
            'Operations Management': '508',
            'Business Analytics': '509',
            // Diploma (600s)
            'Computer Engineering': '605',
            'Electronics Engineering': '610',
            'Automobile Engineering': '611',
            // B.Tech (700s — assigned to non-conflicting range)
            'Computer Science & Engineering': '705',
            'Information Technology': '706',
            'Artificial Intelligence & Data Science': '707',
            'Electronics & Communication Engineering': '708',
            'Mechanical Engineering': '709',
            'Civil Engineering': '710',
            'Electrical Engineering': '711'
        }
    }
};

/**
 * Resolves a non-teaching staff position code to its 3-digit numeric format (e.g. 'IT Administrator' -> '105', '105' -> '105')
 */
function resolveStaffPositionCode(positionOrCode) {
    if (!positionOrCode) return null;
    const clean = String(positionOrCode).trim();
    
    // Direct position name lookup
    if (DOMAIN_REGISTRY.STAFF_POSITION.codes[clean]) {
        return DOMAIN_REGISTRY.STAFF_POSITION.codes[clean];
    }
    
    // Extract numeric portion
    const num = clean.replace(/[^0-9]/g, '');
    if (Object.values(DOMAIN_REGISTRY.STAFF_POSITION.codes).includes(num)) {
        return num;
    }
    
    return null;
}

/**
 * Extracts the 3-digit numeric code
 */
function getStaffPositionNumeric(positionOrCode) {
    return resolveStaffPositionCode(positionOrCode);
}

/**
 * Validates a proposed code within a domain and checks for cross-domain collisions
 */
function validateCode(domain, proposedCode, entityName) {
    const results = {
        isValid: true,
        canonicalCode: proposedCode,
        crossDomainCollisions: [],
        warnings: []
    };

    const cleanCode = String(proposedCode).trim();
    const cleanNum = cleanCode.replace(/[^0-9]/g, '');

    // Check against other domains
    for (const [domKey, domVal] of Object.entries(DOMAIN_REGISTRY)) {
        if (domKey === domain) continue;
        for (const [name, code] of Object.entries(domVal.codes)) {
            if (code === cleanNum) {
                results.crossDomainCollisions.push({
                    domain: domKey,
                    entity: name,
                    code: code,
                    message: `Numeric code ${cleanNum} is used by ${domKey} entity '${name}'.`
                });
            }
        }
    }

    if (results.crossDomainCollisions.length > 0) {
        results.isValid = false;
    }

    return results;
}

module.exports = {
    DOMAIN_REGISTRY,
    resolveStaffPositionCode,
    getStaffPositionNumeric,
    validateCode
};
