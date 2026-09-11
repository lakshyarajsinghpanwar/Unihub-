import React from 'react';
import { FaBookOpen } from 'react-icons/fa';

export const BOARDS_LIST = [
    'CBSE (Central Board of Secondary Education)',
    'ICSE / ISC (Council for the Indian School Certificate Examinations)',
    'State Board (Maharashtra State Board)',
    'State Board (Gujarat Secondary and Higher Secondary Education Board)',
    'State Board (Karnataka Secondary Education Examination Board)',
    'State Board (Tamil Nadu State Board)',
    'State Board (Uttar Pradesh Madhyamik Shiksha Parishad)',
    'State Board (Other State Board)',
    'IB (International Baccalaureate)',
    'Cambridge (IGCSE / A Levels)',
    'Other Recognized Board'
];

export const SCORE_TYPES = ['Percentage', 'CGPA'];

const currentYear = new Date().getFullYear();
export const PASSING_YEAR_OPTIONS = Array.from({ length: 30 }, (_, i) => String(currentYear - i));

const StudentEducationSection = ({
    formData,
    setFormData,
    mode = 'create'
}) => {
    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    return (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
                    <FaBookOpen size={14} />
                </div>
                <div>
                    <h3 className="text-sm font-black text-gray-900">Prior Educational Qualifications</h3>
                    <p className="text-xs text-gray-500 font-medium">Secondary (10th) and Higher Secondary (12th / 10+2) board credentials.</p>
                </div>
            </div>

            {/* 10th / Secondary Section */}
            <div className="p-4 bg-gray-50/70 rounded-xl border border-gray-100 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-gray-200/60">
                    <span className="text-xs font-black text-gray-800 uppercase tracking-wider">
                        10th / Secondary Education Details
                    </span>
                    <span className="text-[10px] font-bold text-gray-500 bg-white px-2 py-0.5 rounded-md border border-gray-200">
                        Class X
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                    {/* School Name */}
                    <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                            School / Institute Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required={formData.role === 'student'}
                            value={formData.tenthSchoolName || formData.academicHistory?.tenth?.schoolName || ''}
                            onChange={(e) => {
                                handleChange('tenthSchoolName', e.target.value);
                                setFormData(prev => ({
                                    ...prev,
                                    academicHistory: {
                                        ...prev.academicHistory,
                                        tenth: { ...(prev.academicHistory?.tenth || {}), schoolName: e.target.value }
                                    }
                                }));
                            }}
                            placeholder="e.g. St. Xavier's High School"
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Board */}
                    <div className="sm:col-span-2 lg:col-span-1">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                            Board <span className="text-red-500">*</span>
                        </label>
                        <select
                            required={formData.role === 'student'}
                            value={formData.tenthBoard || formData.academicHistory?.tenth?.board || ''}
                            onChange={(e) => {
                                handleChange('tenthBoard', e.target.value);
                                setFormData(prev => ({
                                    ...prev,
                                    academicHistory: {
                                        ...prev.academicHistory,
                                        tenth: { ...(prev.academicHistory?.tenth || {}), board: e.target.value }
                                    }
                                }));
                            }}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Board</option>
                            {BOARDS_LIST.map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                    </div>

                    {/* Completion Year (Dropdown!) */}
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                            Completion Year <span className="text-red-500">*</span>
                        </label>
                        <select
                            required={formData.role === 'student'}
                            value={formData.tenthPassingYear || formData.academicHistory?.tenth?.passingYear || ''}
                            onChange={(e) => {
                                handleChange('tenthPassingYear', e.target.value);
                                setFormData(prev => ({
                                    ...prev,
                                    academicHistory: {
                                        ...prev.academicHistory,
                                        tenth: { ...(prev.academicHistory?.tenth || {}), passingYear: Number(e.target.value) }
                                    }
                                }));
                            }}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Year</option>
                            {PASSING_YEAR_OPTIONS.map(yr => <option key={yr} value={yr}>{yr}</option>)}
                        </select>
                    </div>

                    {/* Score (Percentage / CGPA) */}
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                                {formData.tenthScoreType || 'Percentage'} <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={formData.tenthScoreType || 'Percentage'}
                                onChange={(e) => handleChange('tenthScoreType', e.target.value)}
                                className="text-[10px] font-bold text-blue-600 bg-transparent outline-none"
                            >
                                <option value="Percentage">%</option>
                                <option value="CGPA">CGPA</option>
                            </select>
                        </div>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={formData.tenthScoreType === 'CGPA' ? '10' : '100'}
                            required={formData.role === 'student'}
                            value={formData.tenthPercentage || formData.academicHistory?.tenth?.percentage || ''}
                            onChange={(e) => {
                                handleChange('tenthPercentage', e.target.value);
                                setFormData(prev => ({
                                    ...prev,
                                    academicHistory: {
                                        ...prev.academicHistory,
                                        tenth: {
                                            ...(prev.academicHistory?.tenth || {}),
                                            percentage: Number(e.target.value),
                                            scoreValue: Number(e.target.value),
                                            scoreType: formData.tenthScoreType || 'Percentage'
                                        }
                                    }
                                }));
                            }}
                            placeholder={formData.tenthScoreType === 'CGPA' ? 'e.g. 9.4' : 'e.g. 88.5'}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>
                </div>
            </div>

            {/* 12th / Higher Secondary Section */}
            <div className="p-4 bg-gray-50/70 rounded-xl border border-gray-100 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-gray-200/60">
                    <span className="text-xs font-black text-gray-800 uppercase tracking-wider">
                        12th / Higher Secondary (10+2) Details
                    </span>
                    <span className="text-[10px] font-bold text-gray-500 bg-white px-2 py-0.5 rounded-md border border-gray-200">
                        Class XII / Junior College
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                    {/* School / College Name */}
                    <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                            School / Junior College Name
                        </label>
                        <input
                            type="text"
                            value={formData.twelfthSchoolName || formData.academicHistory?.twelfth?.schoolName || ''}
                            onChange={(e) => {
                                handleChange('twelfthSchoolName', e.target.value);
                                setFormData(prev => ({
                                    ...prev,
                                    academicHistory: {
                                        ...prev.academicHistory,
                                        twelfth: { ...(prev.academicHistory?.twelfth || {}), schoolName: e.target.value }
                                    }
                                }));
                            }}
                            placeholder="e.g. National Junior College of Science"
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Board */}
                    <div className="sm:col-span-2 lg:col-span-1">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                            Board
                        </label>
                        <select
                            value={formData.twelfthBoard || formData.academicHistory?.twelfth?.board || ''}
                            onChange={(e) => {
                                handleChange('twelfthBoard', e.target.value);
                                setFormData(prev => ({
                                    ...prev,
                                    academicHistory: {
                                        ...prev.academicHistory,
                                        twelfth: { ...(prev.academicHistory?.twelfth || {}), board: e.target.value }
                                    }
                                }));
                            }}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Select Board</option>
                            {BOARDS_LIST.map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                    </div>

                    {/* Completion Year (Dropdown!) */}
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                            Completion Year
                        </label>
                        <select
                            value={formData.twelfthPassingYear || formData.academicHistory?.twelfth?.passingYear || ''}
                            onChange={(e) => {
                                handleChange('twelfthPassingYear', e.target.value);
                                setFormData(prev => ({
                                    ...prev,
                                    academicHistory: {
                                        ...prev.academicHistory,
                                        twelfth: { ...(prev.academicHistory?.twelfth || {}), passingYear: Number(e.target.value) }
                                    }
                                }));
                            }}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        >
                            <option value="">Year</option>
                            {PASSING_YEAR_OPTIONS.map(yr => <option key={yr} value={yr}>{yr}</option>)}
                        </select>
                    </div>

                    {/* Score (Percentage / CGPA) */}
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                                {formData.twelfthScoreType || 'Percentage'}
                            </label>
                            <select
                                value={formData.twelfthScoreType || 'Percentage'}
                                onChange={(e) => handleChange('twelfthScoreType', e.target.value)}
                                className="text-[10px] font-bold text-blue-600 bg-transparent outline-none"
                            >
                                <option value="Percentage">%</option>
                                <option value="CGPA">CGPA</option>
                            </select>
                        </div>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={formData.twelfthScoreType === 'CGPA' ? '10' : '100'}
                            value={formData.twelfthPercentage || formData.academicHistory?.twelfth?.percentage || ''}
                            onChange={(e) => {
                                handleChange('twelfthPercentage', e.target.value);
                                setFormData(prev => ({
                                    ...prev,
                                    academicHistory: {
                                        ...prev.academicHistory,
                                        twelfth: {
                                            ...(prev.academicHistory?.twelfth || {}),
                                            percentage: Number(e.target.value),
                                            scoreValue: Number(e.target.value),
                                            scoreType: formData.twelfthScoreType || 'Percentage'
                                        }
                                    }
                                }));
                            }}
                            placeholder={formData.twelfthScoreType === 'CGPA' ? 'e.g. 9.2' : 'e.g. 85.0'}
                            className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudentEducationSection;
