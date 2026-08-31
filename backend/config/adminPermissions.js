/**
 * Authoritative Single Source of Truth for Admin Role Permissions in UniHub
 */
const ALL_ADMIN_PERMISSIONS = [
    'User Management Access',
    'Student Records Management',
    'Teaching Staff Management',
    'Non-Teaching Staff Management',
    'Timetable Management',
    'Academic Calendar Management',
    'Subject Master Management',
    'System Configuration Access',
    'Database Management Access'
];

const ADMIN_ROLE_PERMISSIONS = {
    'Super Admin': [
        'User Management Access',
        'Student Records Management',
        'Teaching Staff Management',
        'Non-Teaching Staff Management',
        'Timetable Management',
        'Academic Calendar Management',
        'Subject Master Management',
        'System Configuration Access',
        'Database Management Access'
    ],
    'System Admin': [
        'User Management Access',
        'System Configuration Access',
        'Database Management Access'
    ],
    'Academic Admin': [
        'Student Records Management',
        'Timetable Management',
        'Academic Calendar Management',
        'Subject Master Management'
    ],
    'Department Admin': [
        'Student Records Management',
        'Teaching Staff Management',
        'Non-Teaching Staff Management'
    ]
};

const getPermissionsForAdminRole = (adminRole) => {
    return ADMIN_ROLE_PERMISSIONS[adminRole] ? [...ADMIN_ROLE_PERMISSIONS[adminRole]] : [];
};

module.exports = {
    ALL_ADMIN_PERMISSIONS,
    ADMIN_ROLE_PERMISSIONS,
    getPermissionsForAdminRole
};
