// Audience matching rules shared by circular publish (notification targeting),
// the public circular feed (/api/circulars) and circular status handling.
// audienceScope enum: All | Students | Faculty | Staff | Administrative Staff | Teaching Staff
const ROLE_BY_SCOPE = {
    'Teaching Staff': 'faculty',
    Faculty: 'faculty',
    Students: 'student',
    'Administrative Staff': 'staff',
    Staff: 'staff'
};

const scopesMatchRole = (scope, role) => {
    if (role === 'admin') return true; // system admins may audit everything
    if (!scope || scope === 'All') return true;
    return ROLE_BY_SCOPE[scope] === role || ROLE_BY_SCOPE[scope] === 'all';
};

const circularAppliesToUser = (circular, user) => {
    const scope = circular.audienceScope || 'All';
    if (!scopesMatchRole(scope, user.role)) return false;

    if (circular.department) {
        const userDept = (user.staffDepartment || user.department || '').trim().toLowerCase();
        const targetDept = circular.department.trim().toLowerCase();
        if (!userDept || userDept !== targetDept) return false;
    }
    return true;
};

const isCircularLive = (circular, now = new Date()) => {
    if (circular.status === 'Archived') return false;
    if (circular.status === 'Expired') return false;
    if (circular.status === 'Published' && circular.expiryDate && new Date(circular.expiryDate) < now) return false;
    return true;
};

const scopeToRole = (scope) => ROLE_BY_SCOPE[scope] || (scope && scope !== 'All' ? null : 'all');

module.exports = { scopesMatchRole, circularAppliesToUser, isCircularLive, scopeToRole };