const DocumentRequirement = require('../models/DocumentRequirement');

const DEFAULT_REQUIREMENTS = [
    // ── Student Requirements ──────────────────────────────────────────────────
    {
        name: '10th Marksheet',
        code: 'tenth_marksheet',
        description: 'Official 10th / Secondary School Board Marksheet or Passing Certificate.',
        applicableRole: 'student',
        applicablePrograms: ['UG', 'PG', 'Diploma', 'Doctoral Programs'],
        applicableAdmissionTypes: ['Regular', 'Lateral Entry', 'Diploma Entry', 'Transfer', 'International'],
        isRequired: true,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 1
    },
    {
        name: '12th Marksheet',
        code: 'twelfth_marksheet',
        description: 'Official 12th / Higher Secondary Board Marksheet or equivalent qualifying exam.',
        applicableRole: 'student',
        applicablePrograms: ['UG', 'PG', 'Doctoral Programs'],
        applicableAdmissionTypes: ['Regular', 'Transfer', 'International'],
        isRequired: true,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 2
    },
    {
        name: 'Government Identity Document',
        code: 'gov_id_proof',
        description: 'Clear copy of Aadhaar Card, Passport, Voter ID, or National ID.',
        applicableRole: 'student',
        applicablePrograms: ['UG', 'PG', 'Diploma', 'Doctoral Programs'],
        applicableAdmissionTypes: ['Regular', 'Lateral Entry', 'Diploma Entry', 'Transfer', 'International'],
        isRequired: true,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 3
    },
    {
        name: 'Transfer / Leaving Certificate',
        code: 'transfer_certificate',
        description: 'College/School Transfer Certificate or Leaving Certificate from previous institution.',
        applicableRole: 'student',
        applicablePrograms: ['UG', 'PG', 'Diploma', 'Doctoral Programs'],
        applicableAdmissionTypes: ['Regular', 'Lateral Entry', 'Diploma Entry', 'Transfer', 'International'],
        isRequired: true,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 4
    },
    {
        name: 'Passport-size Photograph',
        code: 'passport_photo',
        description: 'Recent colored passport photograph with white background.',
        applicableRole: 'student',
        applicablePrograms: ['UG', 'PG', 'Diploma', 'Doctoral Programs'],
        applicableAdmissionTypes: ['Regular', 'Lateral Entry', 'Diploma Entry', 'Transfer', 'International'],
        isRequired: true,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 5
    },
    {
        name: 'Character Certificate',
        code: 'character_certificate',
        description: 'Conduct and Character certificate issued by previous school/college head.',
        applicableRole: 'student',
        applicablePrograms: ['UG', 'PG', 'Diploma', 'Doctoral Programs'],
        applicableAdmissionTypes: ['Regular', 'Lateral Entry', 'Diploma Entry', 'Transfer', 'International'],
        isRequired: false,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 6
    },
    {
        name: 'Migration Certificate',
        code: 'migration_certificate',
        description: 'Official Board / University Migration Certificate (for students from other boards/states).',
        applicableRole: 'student',
        applicablePrograms: ['UG', 'PG', 'Doctoral Programs'],
        applicableAdmissionTypes: ['Regular', 'Transfer', 'International'],
        isRequired: false,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 7
    },
    {
        name: 'Undergraduate Degree Certificate',
        code: 'ug_degree_cert',
        description: 'Bachelor degree certificate and consolidated marksheets for PG/Doctoral admissions.',
        applicableRole: 'student',
        applicablePrograms: ['PG', 'Doctoral Programs'],
        applicableAdmissionTypes: ['Regular', 'Transfer', 'International'],
        isRequired: true,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 8
    },
    {
        name: 'Diploma Certificate / Marksheet',
        code: 'diploma_cert',
        description: 'Diploma passing certificate and semester marksheets for Lateral / Diploma entries.',
        applicableRole: 'student',
        applicablePrograms: ['UG', 'Diploma'],
        applicableAdmissionTypes: ['Lateral Entry', 'Diploma Entry'],
        isRequired: true,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 9
    },

    // ── Faculty / Teaching Staff Requirements ─────────────────────────────────
    {
        name: 'Government Identity Proof',
        code: 'faculty_gov_id',
        description: 'Aadhaar Card, PAN Card, or Passport copy for employee identification.',
        applicableRole: 'faculty',
        isRequired: true,
        verifierRole: 'Admin',
        correctionPeriodDays: 7,
        order: 10
    },
    {
        name: 'Highest Degree Certificate',
        code: 'faculty_degree_cert',
        description: 'Doctorate (Ph.D) or Master degree certificate & marksheets.',
        applicableRole: 'faculty',
        isRequired: true,
        verifierRole: 'Admin',
        correctionPeriodDays: 7,
        order: 11
    },
    {
        name: 'Appointment / Joining Letter',
        code: 'faculty_appointment_letter',
        description: 'Official university faculty appointment letter and signed joining report.',
        applicableRole: 'faculty',
        isRequired: true,
        verifierRole: 'Admin',
        correctionPeriodDays: 7,
        order: 12
    },
    {
        name: 'Experience / Relieving Certificate',
        code: 'faculty_exp_cert',
        description: 'Prior academic teaching or industrial experience & relieving certificates.',
        applicableRole: 'faculty',
        isRequired: false,
        verifierRole: 'Admin',
        correctionPeriodDays: 7,
        order: 13
    },

    // ── Non-Teaching Staff Requirements ───────────────────────────────────────
    {
        name: 'Government Identity Proof',
        code: 'staff_gov_id',
        description: 'Aadhaar Card, PAN Card, or Passport copy for employee records.',
        applicableRole: 'staff',
        isRequired: true,
        verifierRole: 'Admin',
        correctionPeriodDays: 7,
        order: 14
    },
    {
        name: 'Educational Qualification Certificate',
        code: 'staff_qualification_cert',
        description: 'Highest qualification certificate and marksheets matching assigned staff position.',
        applicableRole: 'staff',
        isRequired: true,
        verifierRole: 'Admin',
        correctionPeriodDays: 7,
        order: 15
    },
    {
        name: 'Appointment / Joining Letter',
        code: 'staff_appointment_letter',
        description: 'Official staff appointment letter and verified joining report.',
        applicableRole: 'staff',
        isRequired: true,
        verifierRole: 'Admin',
        correctionPeriodDays: 7,
        order: 16
    },
    {
        name: 'Professional / Experience Certificate',
        code: 'staff_exp_cert',
        description: 'Professional licenses, domain training, or prior employment experience proof.',
        applicableRole: 'staff',
        isRequired: false,
        verifierRole: 'Admin',
        correctionPeriodDays: 7,
        order: 17
    }
];

const ensureDefaultDocumentRequirements = async () => {
    try {
        const count = await DocumentRequirement.countDocuments();
        if (count === 0) {
            console.log('[DocumentRequirement] Seeding default document requirements...');
            await DocumentRequirement.insertMany(DEFAULT_REQUIREMENTS);
            console.log(`[DocumentRequirement] Successfully seeded ${DEFAULT_REQUIREMENTS.length} requirements.`);
        }
    } catch (err) {
        console.error('[DocumentRequirement] Error seeding default requirements:', err.message);
    }
};

module.exports = {
    DEFAULT_REQUIREMENTS,
    ensureDefaultDocumentRequirements
};
