import React, { useEffect } from 'react';
import { FaGraduationCap } from 'react-icons/fa';
import {
    PROGRAM_OPTIONS,
    PROGRAM_COURSE_MAP,
    COURSE_DEPARTMENT_MAP,
    DEPARTMENT_SPECIALIZATION_MAP,
    YEAR_SEMESTER_MAP,
    getDepartmentsForCourse,
    getSpecializationsForDepartment,
    generateDivisions
} from '../../../constants/academicHierarchy';

export const ADMISSION_TYPES = ['Regular', 'Lateral Entry', 'Diploma Entry', 'Transfer', 'International'];
export const SHIFT_TIMINGS = [
    'Morning (7:30 AM – 2:30 PM)',
    'General (9:30 AM – 4:30 PM)',
    'Evening (1:00 PM – 7:00 PM)'
];

const StudentAcademicSection = ({
    formData,
    setFormData,
    mode = 'create',
    dbDepartments = []
}) => {
    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    // Calculate available courses based on Program
    const availableCourses = formData.programs
        ? (PROGRAM_COURSE_MAP[formData.programs] || [])
        : [];

    // Calculate available departments based on Course
    const availableDepartments = formData.course
        ? getDepartmentsForCourse(formData.course)
        : (dbDepartments.map(d => d.name) || []);

    // Calculate available specializations based on Department
    const availableSpecializations = formData.department
        ? ['Core', ...(getSpecializationsForDepartment(formData.department) || [])]
        : ['Core'];

    // Calculate available semesters based on Year
    const availableSemesters = formData.year
        ? (YEAR_SEMESTER_MAP[formData.year] || [1, 2, 3, 4, 5, 6, 7, 8])
        : [1, 2, 3, 4, 5, 6, 7, 8];

    // Available divisions
    const availableDivisions = ['A', 'B', 'C', 'D'];

    // ── Cascading Handlers ───────────────────────────────────────────────────
    const handleProgramChange = (prog) => {
        setFormData(prev => ({
            ...prev,
            programs: prog,
            course: '',
            department: '',
            studentSpecialization: 'Core',
            semester: '',
            division: ''
        }));
    };

    const handleCourseChange = (crs) => {
        setFormData(prev => ({
            ...prev,
            course: crs,
            department: '',
            studentSpecialization: 'Core',
            semester: '',
            division: ''
        }));
    };

    const handleDepartmentChange = (dept) => {
        setFormData(prev => ({
            ...prev,
            department: dept,
            studentSpecialization: 'Core',
            division: ''
        }));
    };

    const handleYearChange = (yr) => {
        const validSems = YEAR_SEMESTER_MAP[yr] || [];
        setFormData(prev => ({
            ...prev,
            year: Number(yr),
            semester: validSems.length > 0 ? validSems[0] : prev.semester
        }));
    };

    return (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                    <FaGraduationCap size={14} />
                </div>
                <div>
                    <h3 className="text-sm font-black text-gray-900">Academic Hierarchy & Enrollment</h3>
                    <p className="text-xs text-gray-500 font-medium">Program, department, cohort assignment, and enrollment pathways.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* 1. Program */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Program <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        value={formData.programs || ''}
                        onChange={(e) => handleProgramChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                    >
                        <option value="">Select Program</option>
                        {PROGRAM_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                </div>

                {/* 2. Course */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Course <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        disabled={!formData.programs}
                        value={formData.course || ''}
                        onChange={(e) => handleCourseChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                        <option value="">{formData.programs ? 'Select Course' : 'Select Program first'}</option>
                        {availableCourses.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>

                {/* 3. Department */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Department <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        disabled={!formData.course}
                        value={formData.department || ''}
                        onChange={(e) => handleDepartmentChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                        <option value="">{formData.course ? 'Select Department' : 'Select Course first'}</option>
                        {availableDepartments.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                </div>

                {/* 4. Specialization */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Specialization
                    </label>
                    <select
                        disabled={!formData.department}
                        value={formData.studentSpecialization || 'Core'}
                        onChange={(e) => handleChange('studentSpecialization', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                        {availableSpecializations.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>

                {/* 5. Academic Year */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Academic Year <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        value={formData.year || ''}
                        onChange={(e) => handleYearChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                    >
                        <option value="">Select Year</option>
                        <option value="1">1st Year</option>
                        <option value="2">2nd Year</option>
                        <option value="3">3rd Year</option>
                        <option value="4">4th Year</option>
                    </select>
                </div>

                {/* 6. Semester */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Semester <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        value={formData.semester || ''}
                        onChange={(e) => handleChange('semester', Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                    >
                        <option value="">Select Semester</option>
                        {availableSemesters.map(s => (
                            <option key={s} value={s}>Semester {s}</option>
                        ))}
                    </select>
                </div>

                {/* 7. Division */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Division <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        value={formData.division || ''}
                        onChange={(e) => handleChange('division', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                    >
                        <option value="">Select Division</option>
                        {availableDivisions.map(div => <option key={div} value={div}>Division {div}</option>)}
                    </select>
                </div>

                {/* 8. Admission Pathway */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Admission Pathway <span className="text-red-500">*</span>
                    </label>
                    <select
                        required
                        value={formData.admissionType || 'Regular'}
                        onChange={(e) => handleChange('admissionType', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                    >
                        {ADMISSION_TYPES.map(adm => <option key={adm} value={adm}>{adm}</option>)}
                    </select>
                </div>

                {/* 9. Admission Year */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Admission Date / Year <span className="text-red-500">*</span>
                    </label>
                    <input
                        type="date"
                        required
                        value={formData.admissionYear ? new Date(formData.admissionYear).toISOString().split('T')[0] : ''}
                        onChange={(e) => handleChange('admissionYear', e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                    />
                </div>

                {/* 10. Student Shift Timing */}
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                        Shift Timing
                    </label>
                    <select
                        value={formData.studentShiftTiming || formData.shiftTiming || SHIFT_TIMINGS[1]}
                        onChange={(e) => {
                            handleChange('studentShiftTiming', e.target.value);
                            handleChange('shiftTiming', e.target.value);
                        }}
                        className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                    >
                        {SHIFT_TIMINGS.map(st => <option key={st} value={st}>{st}</option>)}
                    </select>
                </div>
            </div>
        </div>
    );
};

export default StudentAcademicSection;
