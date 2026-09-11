import React from 'react';
import { FaEye, FaEyeSlash, FaIdCard, FaLock, FaEnvelope, FaPhone, FaMapMarkerAlt, FaUser } from 'react-icons/fa';

export const ID_TYPES = [
    'Aadhaar Card',
    'PAN Card',
    'Passport',
    'Voter ID',
    'Driving License',
    'ABC ID',
    'National ID',
    'Other'
];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const MARITAL_STATUSES = ['Single', 'Married', 'Divorced', 'Widowed'];

/**
 * Common Basic, Contact, and Address form fields shared across all user roles.
 */
const UserFormBasicDetails = ({
    formData,
    setFormData,
    mode = 'create', // 'create' | 'edit'
    showPassword,
    setShowPassword,
    errors = {}
}) => {
    const isEdit = mode === 'edit';

    const handleChange = (field, value) => {
        setFormData(prev => {
            const updated = { ...prev, [field]: value };
            if (field === 'dob' && value && !isEdit) {
                // Auto-generate default password from DOB in DDMMYYYY format
                // e.g. "2005-04-04" -> "04042005"
                const parts = String(value).split('T')[0].split('-');
                if (parts.length === 3) {
                    const [year, month, day] = parts;
                    updated.password = `${day}${month}${year}`;
                }
            }
            return updated;
        });
    };

    return (
        <div className="space-y-6">
            {/* SECTION 1: Basic Identity Information */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                    <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                        <FaUser size={14} />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-gray-900">Basic Personal Information</h3>
                        <p className="text-xs text-gray-500 font-medium">Core identification and personal demographics.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Full Name */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Full Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.name || ''}
                            onChange={(e) => handleChange('name', e.target.value)}
                            placeholder="e.g. John Doe"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                        {errors.name && <p className="text-[11px] text-red-500 font-medium mt-1">{errors.name}</p>}
                    </div>

                    {/* Auto-generated ID Banner in Create Mode / Read-only in Edit */}
                    {formData.role === 'student' && (
                        <>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                    Enrollment Number
                                </label>
                                <input
                                    type="text"
                                    readOnly={!isEdit}
                                    value={formData.enrollmentNo || ''}
                                    onChange={(e) => isEdit && handleChange('enrollmentNo', e.target.value)}
                                    placeholder="Auto-generated upon registration"
                                    className="w-full px-3.5 py-2.5 bg-gray-100 border border-gray-200 rounded-xl text-xs font-mono font-bold text-gray-700 outline-none cursor-default"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                    Roll Number
                                </label>
                                <input
                                    type="number"
                                    value={formData.rollNumber || ''}
                                    onChange={(e) => handleChange('rollNumber', e.target.value)}
                                    placeholder="Auto-generated or assigned"
                                    className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-mono font-bold text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                                />
                            </div>
                        </>
                    )}

                    {(formData.role === 'faculty' || formData.role === 'staff') && (
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                Staff ID
                            </label>
                            <input
                                type="text"
                                readOnly={!isEdit}
                                value={formData.staffId || ''}
                                onChange={(e) => isEdit && handleChange('staffId', e.target.value)}
                                placeholder="Auto-generated staff identifier"
                                className="w-full px-3.5 py-2.5 bg-gray-100 border border-gray-200 rounded-xl text-xs font-mono font-bold text-gray-700 outline-none cursor-default"
                            />
                        </div>
                    )}

                    {formData.role === 'admin' && (
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                Admin ID
                            </label>
                            <input
                                type="text"
                                readOnly={!isEdit}
                                value={formData.adminId || ''}
                                onChange={(e) => isEdit && handleChange('adminId', e.target.value)}
                                placeholder="Auto-generated admin identifier"
                                className="w-full px-3.5 py-2.5 bg-gray-100 border border-gray-200 rounded-xl text-xs font-mono font-bold text-gray-700 outline-none cursor-default"
                            />
                        </div>
                    )}

                    {/* Date of Birth */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Date of Birth <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="date"
                            required
                            value={formData.dob ? new Date(formData.dob).toISOString().split('T')[0] : ''}
                            onChange={(e) => handleChange('dob', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Gender */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Gender <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.gender || ''}
                            onChange={(e) => handleChange('gender', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Gender</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>

                    {/* Blood Group */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Blood Group
                        </label>
                        <select
                            value={formData.bloodGroup || ''}
                            onChange={(e) => handleChange('bloodGroup', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Blood Group</option>
                            {BLOOD_GROUPS.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                        </select>
                    </div>

                    {/* Identification Type */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Identification Type <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.idType || 'Aadhaar Card'}
                            onChange={(e) => handleChange('idType', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            {ID_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                    </div>

                    {/* Identification Number */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            {formData.idType || 'Identification'} Number <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.idNumber || formData.nationalId || ''}
                            onChange={(e) => {
                                handleChange('idNumber', e.target.value);
                                handleChange('nationalId', e.target.value);
                            }}
                            placeholder="Enter official document number"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-mono font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Marital Status */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Marital Status
                        </label>
                        <select
                            value={formData.maritalStatus || ''}
                            onChange={(e) => handleChange('maritalStatus', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Status</option>
                            {MARITAL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    {/* Password - ONLY in Create Mode */}
                    {!isEdit && (
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                Initial Password (Auto-generated)
                            </label>
                            <div className="relative">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    readOnly
                                    value={formData.password || ''}
                                    placeholder="Derived from DOB or system policy"
                                    className="w-full px-3.5 py-2.5 bg-gray-100 border border-gray-200 rounded-xl text-xs font-mono font-medium text-gray-700 outline-none pr-10 cursor-default"
                                />
                                {setShowPassword && (
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(prev => !prev)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                                    >
                                        {showPassword ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* SECTION 2: Contact & Address Information */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                    <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                        <FaEnvelope size={14} />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-gray-900">Contact & Address Details</h3>
                        <p className="text-xs text-gray-500 font-medium">Communication channels, physical residence, and emergency phone.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* University Email */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            University Email <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="email"
                            required
                            readOnly={isEdit}
                            value={formData.email || ''}
                            onChange={(e) => !isEdit && handleChange('email', e.target.value)}
                            placeholder="e.g. username@university.edu"
                            className={`w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs font-medium text-gray-900 outline-none ${
                                isEdit ? 'bg-gray-100 cursor-not-allowed' : 'bg-gray-50/50 hover:bg-white focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500'
                            }`}
                        />
                    </div>

                    {/* Personal Email */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Personal Email (Optional)
                        </label>
                        <input
                            type="email"
                            value={formData.personalEmail || ''}
                            onChange={(e) => handleChange('personalEmail', e.target.value)}
                            placeholder="e.g. personal@gmail.com"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Primary Phone */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Primary Phone Number <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="tel"
                            required
                            value={formData.phoneNumber || ''}
                            onChange={(e) => handleChange('phoneNumber', e.target.value)}
                            placeholder="e.g. +91 9876543210"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Alternate Phone */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Alternate Phone Number
                        </label>
                        <input
                            type="tel"
                            value={formData.alternatePhone || ''}
                            onChange={(e) => handleChange('alternatePhone', e.target.value)}
                            placeholder="e.g. +91 9123456780"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Current Address */}
                    <div className="sm:col-span-2 lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Current Address <span className="text-red-500">*</span>
                        </label>
                        <textarea
                            rows={2}
                            required
                            value={formData.currentAddress || ''}
                            onChange={(e) => handleChange('currentAddress', e.target.value)}
                            placeholder="Flat/House No., Street, Landmark"
                            className="w-full px-3.5 py-2 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none resize-none"
                        />
                    </div>

                    {/* Permanent Address */}
                    <div className="sm:col-span-2 lg:col-span-2">
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-600">
                                Permanent Address <span className="text-red-500">*</span>
                            </label>
                            <button
                                type="button"
                                onClick={() => handleChange('permanentAddress', formData.currentAddress || '')}
                                className="text-[10px] text-blue-600 hover:text-blue-800 font-bold"
                            >
                                Same as Current
                            </button>
                        </div>
                        <textarea
                            rows={2}
                            required
                            value={formData.permanentAddress || ''}
                            onChange={(e) => handleChange('permanentAddress', e.target.value)}
                            placeholder="Permanent residential address"
                            className="w-full px-3.5 py-2 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none resize-none"
                        />
                    </div>

                    {/* City */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            City <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.city || ''}
                            onChange={(e) => handleChange('city', e.target.value)}
                            placeholder="e.g. Mumbai"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* State */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            State <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.state || ''}
                            onChange={(e) => handleChange('state', e.target.value)}
                            placeholder="e.g. Maharashtra"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Pincode */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Pincode <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.pincode || ''}
                            onChange={(e) => handleChange('pincode', e.target.value)}
                            placeholder="e.g. 400001"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UserFormBasicDetails;
