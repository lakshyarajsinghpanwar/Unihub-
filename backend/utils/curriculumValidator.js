const VALID_PROGRAMS = ['UG', 'PG', 'Doctoral Programs', 'Diploma'];
const YEAR_RANGE = { min: 1, max: 4 };
const SEMESTER_RANGE = { min: 1, max: 8 };
const DEFAULT_SPECIALIZATION = 'Core';

// Semesters 1-2 map to Year 1, 3-4 to Year 2, 5-6 to Year 3, 7-8 to Year 4.
const expectedYear = (semester) => Math.ceil(semester / 2);

const isEmpty = (value) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

const toBool = (value) => value === true || value === 'true' || value === 1 || value === '1';

const hierarchyKey = (record) =>
    `${record.program}|${record.course}|${record.department}|${record.specialization}|${record.year}|${record.semester}`;

/**
 * Validates a single subject record and returns its normalized form.
 * @param {object} record
 * @param {number|null} index positional label for error messages
 * @returns {{ errors: string[], warnings: string[], normalized?: object }}
 */
const validateSubjectRecord = (record, index = null) => {
    const errors = [];
    const warnings = [];
    const label = index === null ? 'record' : `record[${index}]`;

    if (!record || typeof record !== 'object' || Array.isArray(record)) {
        return { errors: [`${label}: must be an object`], warnings: [] };
    }

    // Program
    if (isEmpty(record.program)) {
        errors.push(`${label}: 'program' is required`);
    } else if (!VALID_PROGRAMS.includes(record.program)) {
        errors.push(`${label}: 'program' must be one of [${VALID_PROGRAMS.join(', ')}] (got '${record.program}')`);
    }

    // Course / Department
    if (isEmpty(record.course)) errors.push(`${label}: 'course' is required`);
    if (isEmpty(record.department)) errors.push(`${label}: 'department' is required`);

    // Specialization (defaults to 'Core' when absent)
    let specialization = record.specialization;
    if (isEmpty(specialization)) {
        specialization = DEFAULT_SPECIALIZATION;
    } else {
        specialization = String(specialization).trim();
        if (specialization === '') specialization = DEFAULT_SPECIALIZATION;
    }

    // Year
    let year;
    if (isEmpty(record.year)) {
        errors.push(`${label}: 'year' is required`);
    } else {
        year = Number(record.year);
        if (!Number.isInteger(year)) {
            errors.push(`${label}: 'year' must be an integer (got '${record.year}')`);
        } else if (year < YEAR_RANGE.min || year > YEAR_RANGE.max) {
            errors.push(`${label}: 'year' must be between ${YEAR_RANGE.min} and ${YEAR_RANGE.max} (got ${year})`);
        }
    }

    // Semester
    let semester;
    if (isEmpty(record.semester)) {
        errors.push(`${label}: 'semester' is required`);
    } else {
        semester = Number(record.semester);
        if (!Number.isInteger(semester)) {
            errors.push(`${label}: 'semester' must be an integer (got '${record.semester}')`);
        } else if (semester < SEMESTER_RANGE.min || semester > SEMESTER_RANGE.max) {
            errors.push(`${label}: 'semester' must be between ${SEMESTER_RANGE.min} and ${SEMESTER_RANGE.max} (got ${semester})`);
        }
    }

    // Year / semester consistency
    if (Number.isInteger(year) && Number.isInteger(semester) && year >= YEAR_RANGE.min && year <= YEAR_RANGE.max && semester >= SEMESTER_RANGE.min && semester <= SEMESTER_RANGE.max) {
        if (expectedYear(semester) !== year) {
            errors.push(`${label}: 'year' (${year}) does not match 'semester' (${semester} belongs to year ${expectedYear(semester)})`);
        }
    }

    // Subject name / code
    if (isEmpty(record.subjectName)) errors.push(`${label}: 'subjectName' is required`);
    if (isEmpty(record.subjectCode)) errors.push(`${label}: 'subjectCode' is required`);

    // Credits
    let credits;
    if (!isEmpty(record.credits)) {
        credits = Number(record.credits);
        if (!Number.isFinite(credits) || credits < 0) {
            errors.push(`${label}: 'credits' must be a non-negative number (got '${record.credits}')`);
        }
    }

    // Type flags: at least one should be set
    const isTheory = toBool(record.isTheory);
    const isPractical = toBool(record.isPractical);
    const isLab = toBool(record.isLab);
    if (!isTheory && !isPractical && !isLab) {
        warnings.push(`${label}: no type flag set — mark at least one of isTheory/isPractical/isLab`);
    }

    const normalized = {
        program: record.program,
        course: isEmpty(record.course) ? '' : String(record.course).trim(),
        department: isEmpty(record.department) ? '' : String(record.department).trim(),
        specialization,
        year,
        semester,
        subjectName: isEmpty(record.subjectName) ? '' : String(record.subjectName).trim(),
        subjectCode: isEmpty(record.subjectCode) ? '' : String(record.subjectCode).trim(),
        credits,
        isTheory,
        isPractical,
        isLab
    };

    return { errors, warnings, normalized };
};

/**
 * Validates a full curriculum (array of records).
 * Checks per-record rules plus cross-record uniqueness within each hierarchy:
 *   - no duplicate subject codes in the same hierarchy path
 *   - no duplicate subject names in the same hierarchy path
 *   - specialization consistency (same code must keep the same name across specializations)
 * @param {object[]} records
 * @returns {{ valid: boolean, errors: string[], warnings: string[], records: object[] }}
 */
const validateCurriculum = (records) => {
    const errors = [];
    const warnings = [];
    const validRecords = [];
    const codeSeen = new Set();
    const nameSeen = new Set();
    const specCodeNames = new Map();

    records.forEach((record, idx) => {
        const res = validateSubjectRecord(record, idx);
        res.errors.forEach((e) => errors.push(e));
        res.warnings.forEach((w) => warnings.push(w));
        if (res.errors.length > 0) return;

        const r = res.normalized;
        validRecords.push(r);

        // No duplicate subject codes in the same hierarchy
        const codeKey = `${hierarchyKey(r)}|${r.subjectCode}`;
        if (codeSeen.has(codeKey)) {
            errors.push(`record[${idx}]: duplicate subject code '${r.subjectCode}' in same hierarchy (${hierarchyKey(r)})`);
        } else {
            codeSeen.add(codeKey);
        }

        // No duplicate subject names in the same hierarchy
        const nameKey = `${hierarchyKey(r)}|${r.subjectName}`;
        if (nameSeen.has(nameKey)) {
            errors.push(`record[${idx}]: duplicate subject name '${r.subjectName}' in same hierarchy (${hierarchyKey(r)})`);
        } else {
            nameSeen.add(nameKey);
        }

        // Specialization consistency: the same code in the same dept must not map to a different name
        const specKey = `${r.program}|${r.course}|${r.department}|${r.year}|${r.semester}|${r.subjectCode}`;
        if (specCodeNames.has(specKey)) {
            const names = specCodeNames.get(specKey);
            if (!names.has(r.subjectName)) {
                warnings.push(`record[${idx}]: subject code '${r.subjectCode}' maps to a different name in another specialization of the same department (${JSON.stringify([...names])} vs '${r.subjectName}')`);
            }
            names.add(r.subjectName);
        } else {
            specCodeNames.set(specKey, new Set([r.subjectName]));
        }
    });

    return { valid: errors.length === 0, errors, warnings, records: validRecords };
};

module.exports = {
    VALID_PROGRAMS,
    YEAR_RANGE,
    SEMESTER_RANGE,
    DEFAULT_SPECIALIZATION,
    expectedYear,
    hierarchyKey,
    validateSubjectRecord,
    validateCurriculum
};
