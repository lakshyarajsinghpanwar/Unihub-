import React from 'react';
import { FaUserTie, FaCog, FaShieldAlt } from 'react-icons/fa';

export const STAFF_POSITIONS = [
    'Registrar',
    'Administrative Officer',
    'Examination Officer',
    'Librarian',
    'IT Administrator',
    'Hostel Warden',
    'Finance Officer',
    'Placement Officer',
    'Transport Manager',
    'Security Officer'
];

export const STAFF_TYPES = [
    'Administrative',
    'Technical',
    'Support',
    'Maintenance',
    'Security',
    'Other'
];

export const STAFF_WORK_STATUSES = ['Active', 'On Leave', 'Suspended'];

export const STAFF_SHIFT_TIMINGS = [
    '7:30 AM – 2:30 PM',
    '9:30 AM – 4:30 PM',
    '1:00 PM – 8:00 PM',
    'Full Time / Rotating'
];

export const STAFF_DEPARTMENT_MAP = {
    'Registrar': ['Academic Administration', 'Admissions Office', 'University Records Office'],
    'Administrative Officer': ['Administrative Office', 'General Administration', 'University Operations'],
    'Examination Officer': ['Examination Cell', 'University Exam Department', 'Assessment & Evaluation Office'],
    'Librarian': ['Central Library', 'Digital Library', 'Research Library'],
    'IT Administrator': ['Information Technology Services', 'Network Operations Center', 'University Data Center'],
    'Hostel Warden': ['Hostel Administration', 'Boys Hostel Management', 'Girls Hostel Management'],
    'Finance Officer': ['Finance Department', 'Accounts Office', 'Fee Management Office'],
    'Placement Officer': ['Training & Placement Cell', 'Career Development Office', 'Industry Relations Office'],
    'Transport Manager': ['Transport Department', 'Fleet Management Office'],
    'Security Officer': ['Campus Security Department', 'Security Operations Center']
};

const StaffFields = ({
    formData,
    setFormData,
    mode = 'create'
}) => {
    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handlePositionChange = (pos) => {
        const defaultDepts = STAFF_DEPARTMENT_MAP[pos] || [];
        setFormData(prev => ({
            ...prev,
            staffPosition: pos,
            staffDepartment: defaultDepts.length > 0 ? defaultDepts[0] : prev.staffDepartment
        }));
    };

    const departmentsForPos = STAFF_DEPARTMENT_MAP[formData.staffPosition] || [
        'Administrative Office',
        'Campus Operations',
        'Academic Administration'
    ];

    return (
        <div className="space-y-6">
            {/* Core Position & Department Information */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                    <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                        <FaUserTie size={14} />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-gray-900">Non-Teaching Staff Role & Office</h3>
                        <p className="text-xs text-gray-500 font-medium">Position assignment, operational branch, and employment conditions.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Staff Position */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Staff Position / Title <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.staffPosition || ''}
                            onChange={(e) => handlePositionChange(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Position</option>
                            {STAFF_POSITIONS.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                    </div>

                    {/* Assigned Department / Division */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Operational Department <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.staffDepartment || ''}
                            onChange={(e) => handleChange('staffDepartment', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Department</option>
                            {departmentsForPos.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>

                    {/* Staff Type */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Staff Category
                        </label>
                        <select
                            value={formData.staffType || 'Administrative'}
                            onChange={(e) => handleChange('staffType', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            {STAFF_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </div>

                    {/* Work Status */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Work Status <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.workStatus || 'Active'}
                            onChange={(e) => handleChange('workStatus', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            {STAFF_WORK_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    {/* Shift Timing */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Shift Timing
                        </label>
                        <select
                            value={formData.shiftTiming || STAFF_SHIFT_TIMINGS[1]}
                            onChange={(e) => handleChange('shiftTiming', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            {STAFF_SHIFT_TIMINGS.map(st => <option key={st} value={st}>{st}</option>)}
                        </select>
                    </div>

                    {/* Office Location */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Office Location / Desk
                        </label>
                        <input
                            type="text"
                            value={formData.officeLocation || ''}
                            onChange={(e) => handleChange('officeLocation', e.target.value)}
                            placeholder="e.g. Admin Block, Room 104"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>
                </div>
            </div>

            {/* Position-Specific Institutional Responsibilities */}
            {formData.staffPosition && (
                <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
                    <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                        <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
                            <FaCog size={14} />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-gray-900">
                                {formData.staffPosition} Functional Responsibilities
                            </h3>
                            <p className="text-xs text-gray-500 font-medium">Position-specific administrative privileges and domain settings.</p>
                        </div>
                    </div>

                    {/* 1. Registrar */}
                    {formData.staffPosition === 'Registrar' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Document Authorization Level</label>
                                <select
                                    value={formData.documentAuthorizationLevel || 'Full Authority'}
                                    onChange={(e) => handleChange('documentAuthorizationLevel', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Full Authority">Full Authority</option>
                                    <option value="Primary Verification">Primary Verification</option>
                                    <option value="Final Approval">Final Approval</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Degree Certificate Issuance</label>
                                <select
                                    value={formData.degreeCertificateIssuanceAuthority || 'Authorized'}
                                    onChange={(e) => handleChange('degreeCertificateIssuanceAuthority', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Authorized">Authorized</option>
                                    <option value="Restricted">Restricted</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Academic Calendar Management</label>
                                <select
                                    value={formData.academicCalendarManagementAccess || 'Read/Write'}
                                    onChange={(e) => handleChange('academicCalendarManagementAccess', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Read/Write">Read / Write Access</option>
                                    <option value="Read-Only">Read-Only Access</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {/* 2. Examination Officer */}
                    {formData.staffPosition === 'Examination Officer' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Result Management Access</label>
                                <select
                                    value={formData.resultManagementAccess || 'Full Access'}
                                    onChange={(e) => handleChange('resultManagementAccess', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Full Access">Full Access (Tabulation & Publishing)</option>
                                    <option value="Tabulation Only">Tabulation Only</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Exam Hall Allocation</label>
                                <select
                                    value={formData.examHallAllocationAuthority || 'Authorized'}
                                    onChange={(e) => handleChange('examHallAllocationAuthority', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Authorized">Authorized Seating Planner</option>
                                    <option value="Reviewer">Reviewer Only</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Result Publication Authority</label>
                                <select
                                    value={formData.resultPublicationAuthority || 'Yes'}
                                    onChange={(e) => handleChange('resultPublicationAuthority', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Yes">Yes (Can Publish Live Results)</option>
                                    <option value="No">No (Drafting Only)</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {/* 3. Librarian */}
                    {formData.staffPosition === 'Librarian' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Book Inventory Access</label>
                                <select
                                    value={formData.bookInventoryAccess || 'Full Control'}
                                    onChange={(e) => handleChange('bookInventoryAccess', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Full Control">Full Catalog Management</option>
                                    <option value="Issue/Return Only">Issue / Return Desk</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Digital Library Management</label>
                                <select
                                    value={formData.digitalLibraryManagementAccess || 'Authorized'}
                                    onChange={(e) => handleChange('digitalLibraryManagementAccess', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Authorized">Authorized (Repository Admin)</option>
                                    <option value="Standard">Standard User</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {/* 4. IT Administrator */}
                    {formData.staffPosition === 'IT Administrator' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">System Access Level</label>
                                <select
                                    value={formData.systemAccessLevel || 'Root/Infrastructure Admin'}
                                    onChange={(e) => handleChange('systemAccessLevel', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Root/Infrastructure Admin">Root / Infrastructure Admin</option>
                                    <option value="Network Engineer">Network Operations</option>
                                    <option value="Helpdesk Support">IT Helpdesk Support</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">User Account Management</label>
                                <select
                                    value={formData.userAccountManagementAccess || 'Full'}
                                    onChange={(e) => handleChange('userAccountManagementAccess', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Full">Full (Password Resets & Provisioning)</option>
                                    <option value="View Only">View Only</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {/* 5. Hostel Warden */}
                    {formData.staffPosition === 'Hostel Warden' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Assigned Hostel Facility</label>
                                <input
                                    type="text"
                                    value={formData.hostelName || ''}
                                    onChange={(e) => handleChange('hostelName', e.target.value)}
                                    placeholder="e.g. Boys Hostel A"
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Hostel Gender Designation</label>
                                <select
                                    value={formData.hostelGender || 'Boys'}
                                    onChange={(e) => handleChange('hostelGender', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Boys">Boys Hostel</option>
                                    <option value="Girls">Girls Hostel</option>
                                    <option value="Co-ed">Co-Ed / Staff Housing</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Discipline Management</label>
                                <select
                                    value={formData.hostelDisciplineManagementAccess || 'Full Authority'}
                                    onChange={(e) => handleChange('hostelDisciplineManagementAccess', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Full Authority">Full Authority (Leave & Passes)</option>
                                    <option value="Gate Verification Only">Gate Verification Only</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {/* 6. Finance Officer */}
                    {formData.staffPosition === 'Finance Officer' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Financial Authority Level</label>
                                <select
                                    value={formData.financialAuthorityLevel || 'Accounts Officer'}
                                    onChange={(e) => handleChange('financialAuthorityLevel', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Chief Finance Officer">Chief Finance Officer</option>
                                    <option value="Accounts Officer">Accounts Officer</option>
                                    <option value="Cashier / Fee Counter">Fee Counter Operator</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Fee Collection Management</label>
                                <select
                                    value={formData.feeCollectionManagement || 'Full'}
                                    onChange={(e) => handleChange('feeCollectionManagement', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Full">Full (Collect & Reconcile)</option>
                                    <option value="Collection Only">Collection Only</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {/* 7. Placement Officer */}
                    {formData.staffPosition === 'Placement Officer' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Company Coordination Access</label>
                                <select
                                    value={formData.companyCoordinationAccess || 'Full'}
                                    onChange={(e) => handleChange('companyCoordinationAccess', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Full">Full (Recruiter Liaison & Drives)</option>
                                    <option value="Resume Verification Only">Resume Verification Only</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {/* 8. Transport Manager */}
                    {formData.staffPosition === 'Transport Manager' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Fleet Management Access</label>
                                <select
                                    value={formData.fleetManagementAccess || 'Full Fleet Authority'}
                                    onChange={(e) => handleChange('fleetManagementAccess', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Full Fleet Authority">Full Fleet Authority</option>
                                    <option value="Route Coordinator">Route Coordinator</option>
                                </select>
                            </div>
                        </div>
                    )}

                    {/* 9. Security Officer */}
                    {formData.staffPosition === 'Security Officer' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Security Zone</label>
                                <input
                                    type="text"
                                    value={formData.securityZone || ''}
                                    onChange={(e) => handleChange('securityZone', e.target.value)}
                                    placeholder="e.g. Main Gate, Campus Perimeter"
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Emergency Response Authority</label>
                                <select
                                    value={formData.emergencyResponseAuthority || 'Primary Dispatcher'}
                                    onChange={(e) => handleChange('emergencyResponseAuthority', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white outline-none"
                                >
                                    <option value="Primary Dispatcher">Primary Emergency Dispatcher</option>
                                    <option value="First Responder">First Responder</option>
                                </select>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default StaffFields;
