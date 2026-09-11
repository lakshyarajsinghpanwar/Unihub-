import React from 'react';
import { FaUserShield, FaShieldAlt, FaCheckCircle } from 'react-icons/fa';
import { ALL_ADMIN_PERMISSIONS, ADMIN_ROLE_PERMISSIONS, getPermissionsForAdminRole } from '../../../constants/adminPermissions';

export const ADMIN_ROLES = ['Super Admin', 'System Admin', 'Academic Admin', 'Department Admin'];
export const ADMIN_EMPLOYMENT_LEVELS = ['Permanent', 'Temporary', 'Contract'];
export const ADMIN_WORK_STATUSES = ['Active', 'On Leave', 'Suspended'];
export const ADMIN_SHIFT_TIMINGS = ['7:30 AM – 2:30 PM', '9:30 AM – 4:20 PM', 'Full Time'];

const AdminFields = ({
    formData,
    setFormData,
    mode = 'create',
    departments = []
}) => {
    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleRoleChange = (role) => {
        const perms = getPermissionsForAdminRole(role);
        setFormData(prev => ({
            ...prev,
            adminRole: role,
            permissions: perms,
            adminDepartment: role === 'Department Admin' ? prev.adminDepartment : ''
        }));
    };

    const currentPermissions = formData.permissions?.length > 0
        ? formData.permissions
        : (formData.adminRole ? getPermissionsForAdminRole(formData.adminRole) : []);

    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                    <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
                        <FaUserShield size={14} />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-gray-900">Administrator Role & Scope</h3>
                        <p className="text-xs text-gray-500 font-medium">Administrative tier, department scope, and institutional authorizations.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Admin Role */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Administrative Role <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.adminRole || ''}
                            onChange={(e) => handleRoleChange(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Admin Role</option>
                            {ADMIN_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                    </div>

                    {/* Department (if Department Admin) */}
                    {formData.adminRole === 'Department Admin' && (
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                Managed Department <span className="text-red-500">*</span>
                            </label>
                            <select
                                required
                                value={formData.adminDepartment || ''}
                                onChange={(e) => handleChange('adminDepartment', e.target.value)}
                                className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                            >
                                <option value="">Select Department</option>
                                {departments.map(d => (
                                    <option key={d._id || d.name} value={d.name}>{d.name} ({d.code || d.shortForm || ''})</option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Employment Level */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Employment Level
                        </label>
                        <select
                            value={formData.adminEmploymentLevel || 'Permanent'}
                            onChange={(e) => handleChange('adminEmploymentLevel', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            {ADMIN_EMPLOYMENT_LEVELS.map(lvl => <option key={lvl} value={lvl}>{lvl}</option>)}
                        </select>
                    </div>

                    {/* Work Status */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Work Status <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.adminWorkStatus || 'Active'}
                            onChange={(e) => handleChange('adminWorkStatus', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            {ADMIN_WORK_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    {/* Shift Timing */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Shift Timing
                        </label>
                        <select
                            value={formData.adminShiftTiming || ADMIN_SHIFT_TIMINGS[2]}
                            onChange={(e) => handleChange('adminShiftTiming', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            {ADMIN_SHIFT_TIMINGS.map(st => <option key={st} value={st}>{st}</option>)}
                        </select>
                    </div>

                    {/* Office Location */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Administrative Office / Room
                        </label>
                        <input
                            type="text"
                            value={formData.officeLocation || ''}
                            onChange={(e) => handleChange('officeLocation', e.target.value)}
                            placeholder="e.g. Central Admin Wing, Room 201"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>
                </div>

                {/* Granted Permissions Preview */}
                <div className="pt-3 border-t border-gray-100">
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                        Assigned System Permissions ({currentPermissions.length})
                    </label>
                    <div className="flex flex-wrap gap-2">
                        {currentPermissions.length > 0 ? (
                            currentPermissions.map(perm => (
                                <span
                                    key={perm}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 text-purple-700 rounded-xl text-xs font-bold border border-purple-100"
                                >
                                    <FaCheckCircle size={10} />
                                    <span>{perm}</span>
                                </span>
                            ))
                        ) : (
                            <span className="text-xs text-gray-400 font-medium">Select an administrative role to view permissions.</span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminFields;
