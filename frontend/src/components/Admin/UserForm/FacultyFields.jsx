import React from 'react';
import { FaChalkboardTeacher, FaBriefcase } from 'react-icons/fa';

export const FACULTY_POSITIONS = [
    'Professor',
    'Associate Professor',
    'Assistant Professor',
    'Lecturer',
    'HOD',
    'Dean',
    'Teaching Assistant',
    'Lab Instructor'
];

export const EMPLOYMENT_TYPES = ['Full Time', 'Part Time', 'Contract'];
export const FACULTY_WORK_STATUSES = ['Active', 'On Leave', 'Retired'];
export const FACULTY_SHIFT_TIMINGS = [
    'Morning (7:30 AM – 2:30 PM)',
    'General (9:30 AM – 4:30 PM)',
    'Full Time'
];

const FacultyFields = ({
    formData,
    setFormData,
    mode = 'create',
    departments = []
}) => {
    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    return (
        <div className="space-y-6">
            {/* Academic & Professional Information */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                    <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                        <FaChalkboardTeacher size={14} />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-gray-900">Academic & Faculty Appointment</h3>
                        <p className="text-xs text-gray-500 font-medium">Department allocation, academic rank, qualifications, and research areas.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* Academic Department */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Academic Department <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.department || formData.staffDepartment || ''}
                            onChange={(e) => {
                                handleChange('department', e.target.value);
                                handleChange('staffDepartment', e.target.value);
                            }}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Department</option>
                            {departments.map(d => (
                                <option key={d._id || d.name} value={d.name}>{d.name} ({d.code || d.shortForm || ''})</option>
                            ))}
                        </select>
                    </div>

                    {/* Faculty Position / Rank */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Faculty Rank / Position <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.facultyPosition || ''}
                            onChange={(e) => handleChange('facultyPosition', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Position</option>
                            {FACULTY_POSITIONS.map(pos => <option key={pos} value={pos}>{pos}</option>)}
                        </select>
                    </div>

                    {/* Highest Qualification */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Highest Qualification <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.qualification || ''}
                            onChange={(e) => handleChange('qualification', e.target.value)}
                            placeholder="e.g. Ph.D. in Computer Science, M.Tech"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Years of Experience */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Experience (Years)
                        </label>
                        <input
                            type="number"
                            min="0"
                            max="60"
                            value={formData.experience || ''}
                            onChange={(e) => handleChange('experience', Number(e.target.value))}
                            placeholder="e.g. 8"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Specialization */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Academic Specialization
                        </label>
                        <input
                            type="text"
                            value={formData.specialization || ''}
                            onChange={(e) => handleChange('specialization', e.target.value)}
                            placeholder="e.g. Machine Learning, VLSI, Distributed Systems"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Area of Expertise */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Area of Expertise
                        </label>
                        <input
                            type="text"
                            value={formData.areaOfExpertise || ''}
                            onChange={(e) => handleChange('areaOfExpertise', e.target.value)}
                            placeholder="e.g. Deep Learning Architectures"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Research Area */}
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Research Interests / Area
                        </label>
                        <input
                            type="text"
                            value={formData.researchArea || ''}
                            onChange={(e) => handleChange('researchArea', e.target.value)}
                            placeholder="e.g. NLP, Computer Vision, Bio-informatics"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Publications */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Key Publications (Count or Summary)
                        </label>
                        <input
                            type="text"
                            value={formData.publications || ''}
                            onChange={(e) => handleChange('publications', e.target.value)}
                            placeholder="e.g. 14 IEEE / Scopus Papers"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>
                </div>
            </div>

            {/* Employment & Office Administration */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                    <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                        <FaBriefcase size={14} />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-gray-900">Employment Details & Work Status</h3>
                        <p className="text-xs text-gray-500 font-medium">Contractual terms, office room, shift timings, and joining date.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Employment Type */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Employment Type <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.employmentType || 'Full Time'}
                            onChange={(e) => handleChange('employmentType', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            {EMPLOYMENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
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
                            {FACULTY_WORK_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    {/* Office Room Number */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Office Room / Cabin
                        </label>
                        <input
                            type="text"
                            value={formData.officeRoomNumber || ''}
                            onChange={(e) => handleChange('officeRoomNumber', e.target.value)}
                            placeholder="e.g. C-302, Academic Block"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Shift Timing */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Shift Timing
                        </label>
                        <select
                            value={formData.shiftTiming || FACULTY_SHIFT_TIMINGS[1]}
                            onChange={(e) => handleChange('shiftTiming', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            {FACULTY_SHIFT_TIMINGS.map(st => <option key={st} value={st}>{st}</option>)}
                        </select>
                    </div>

                    {/* Joining Date */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Joining Date
                        </label>
                        <input
                            type="date"
                            value={formData.joiningDate ? new Date(formData.joiningDate).toISOString().split('T')[0] : ''}
                            onChange={(e) => handleChange('joiningDate', e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FacultyFields;
