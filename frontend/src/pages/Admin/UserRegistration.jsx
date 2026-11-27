import React, { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useNavigate } from 'react-router-dom';
import {
    FaGraduationCap,
    FaChalkboardTeacher,
    FaBriefcase,
    FaShieldAlt,
    FaArrowLeft,
    FaUserPlus,
    FaSpinner
} from 'react-icons/fa';

import AdminPageHeader from '../../components/Admin/AdminPageHeader';
import UserFormBasicDetails from '../../components/Admin/UserForm/UserFormBasicDetails';
import StudentAcademicSection from '../../components/Admin/UserForm/StudentAcademicSection';
import StudentEducationSection from '../../components/Admin/UserForm/StudentEducationSection';
import StudentParentAndHostelSection from '../../components/Admin/UserForm/StudentParentAndHostelSection';
import FacultyFields from '../../components/Admin/UserForm/FacultyFields';
import StaffFields from '../../components/Admin/UserForm/StaffFields';
import AdminFields from '../../components/Admin/UserForm/AdminFields';
import { getPermissionsForAdminRole } from '../../constants/adminPermissions';

const ROLES = [
    {
        id: 'student',
        label: 'Student',
        subtitle: 'Degree programs & hostel allotment',
        icon: FaGraduationCap,
        color: 'blue'
    },
    {
        id: 'faculty',
        label: 'Teaching Staff',
        subtitle: 'Professors, lecturers & academic appointments',
        icon: FaChalkboardTeacher,
        color: 'emerald'
    },
    {
        id: 'staff',
        label: 'Non-Teaching Staff',
        subtitle: 'Registrar, library, IT, warden & administration',
        icon: FaBriefcase,
        color: 'amber'
    },
    {
        id: 'admin',
        label: 'Administrator',
        subtitle: 'Super, system, academic & dept admins',
        icon: FaShieldAlt,
        color: 'purple'
    }
];

const INITIAL_FORM_DATA = {
    // Basic Information
    name: '',
    email: '',
    personalEmail: '',
    password: '',
    role: 'student',
    phoneNumber: '',
    alternatePhone: '',
    dob: '',
    gender: '',
    bloodGroup: '',
    maritalStatus: '',
    idType: 'Aadhaar Card',
    idNumber: '',
    nationalId: '',

    // Address Details
    currentAddress: '',
    permanentAddress: '',
    city: '',
    state: '',
    pincode: '',

    // Student Fields
    enrollmentNo: '',
    rollNumber: '',
    admissionYear: String(new Date().getFullYear()),
    admissionType: 'Regular',
    programs: 'UG',
    course: '',
    department: '',
    studentSpecialization: '',
    year: '1',
    semester: '1',
    division: '',
    studentShiftTiming: 'Morning (7:30 AM – 2:30 PM)',

    // Student Academic History (10th / 12th / Diploma / UG)
    tenthSchoolName: '',
    tenthBoard: '',
    tenthPassingYear: '',
    tenthPercentage: '',
    tenthScoreType: 'Percentage',
    twelfthSchoolName: '',
    twelfthBoard: '',
    twelfthPassingYear: '',
    twelfthPercentage: '',
    twelfthScoreType: 'Percentage',
    diplomaCollegeName: '',
    diplomaUniversity: '',
    diplomaPassingYear: '',
    diplomaPercentage: '',
    diplomaBranch: '',
    ugCollegeName: '',
    ugUniversity: '',
    ugPassingYear: '',
    ugPercentage: '',
    ugDegree: '',

    // Student Parents & Hostel
    fatherName: '',
    motherName: '',
    parentPhoneNumber: '',
    parentAlternatePhone: '',
    parentEmail: '',
    emergencyContactName: '',
    emergencyContact: '',
    isHostelite: false,
    hostelName: '',
    hostelBlock: '',
    hostelFloor: '',
    roomNumber: '',
    bedNumber: '',

    // Faculty Fields
    facultyPosition: 'Assistant Professor',
    qualification: '',
    experience: '',
    specialization: '',
    areaOfExpertise: '',
    researchArea: '',
    publications: '',
    employmentType: 'Full Time',
    workStatus: 'Active',
    officeRoomNumber: '',
    shiftTiming: 'Morning (7:30 AM – 2:30 PM)',
    joiningDate: '',
    divisions: [],
    subjects: [],

    // Non-Teaching Staff Fields
    staffPosition: 'Administrative Officer',
    staffDepartment: '',
    staffType: 'Administrative',
    staffId: '',
    officeLocation: '',

    // Admin Fields
    adminId: '',
    adminRole: 'Department Admin',
    adminDepartment: '',
    adminEmploymentLevel: 'Permanent',
    adminWorkStatus: 'Active',
    adminShiftTiming: '9:30 AM – 4:20 PM',
    permissions: getPermissionsForAdminRole('Department Admin')
};

const UserRegistration = () => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState(INITIAL_FORM_DATA);
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [departmentsList, setDepartmentsList] = useState([]);
    const [hostelTree, setHostelTree] = useState([]);

    // Fetch master data on mount
    useEffect(() => {
        const fetchAuxiliaryData = async () => {
            try {
                const token = localStorage.getItem('token');
                const [deptRes, hostelRes] = await Promise.allSettled([
                    axios.get(`${API_BASE_URL}/api/academic-master/departments?all=true`, {
                        headers: { Authorization: `Bearer ${token}` }
                    }),
                    axios.get(`${API_BASE_URL}/api/hostel-admin/availability`, {
                        headers: { Authorization: `Bearer ${token}` }
                    })
                ]);
                if (deptRes.status === 'fulfilled') setDepartmentsList(deptRes.value.data || []);
                if (hostelRes.status === 'fulfilled') setHostelTree(hostelRes.value.data || []);
            } catch (err) {
                console.warn('Auxiliary data fetch warning:', err);
            }
        };
        fetchAuxiliaryData();
    }, []);

    // Handle Role Switching
    const handleRoleChange = (newRole) => {
        if (newRole === formData.role) return;

        setFormData(prev => {
            const next = { ...prev, role: newRole };

            // Reset role-specific defaults when switching
            if (newRole === 'student') {
                next.admissionYear = next.admissionYear || String(new Date().getFullYear());
                next.programs = next.programs || 'UG';
                next.year = next.year || '1';
                next.semester = next.semester || '1';
                next.admissionType = next.admissionType || 'Regular';
            } else if (newRole === 'faculty') {
                next.facultyPosition = next.facultyPosition || 'Assistant Professor';
                next.employmentType = next.employmentType || 'Full Time';
                next.workStatus = next.workStatus || 'Active';
            } else if (newRole === 'staff') {
                next.staffPosition = next.staffPosition || 'Administrative Officer';
                next.staffType = next.staffType || 'Administrative';
                next.workStatus = next.workStatus || 'Active';
            } else if (newRole === 'admin') {
                next.adminRole = next.adminRole || 'Department Admin';
                next.permissions = getPermissionsForAdminRole(next.adminRole);
                next.adminEmploymentLevel = next.adminEmploymentLevel || 'Permanent';
                next.adminWorkStatus = next.adminWorkStatus || 'Active';
            }

            return next;
        });
    };

    // Clean up and assemble payload
    const assemblePayload = () => {
        const dataToSend = { ...formData };

        if (dataToSend.role === 'student') {
            const currentYr = new Date().getFullYear();
            if (dataToSend.tenthPassingYear && (Number(dataToSend.tenthPassingYear) > currentYr || Number(dataToSend.tenthPassingYear) < 1980)) {
                throw new Error(`10th Completion Year must be between 1980 and ${currentYr}`);
            }
            if (dataToSend.twelfthPassingYear && (Number(dataToSend.twelfthPassingYear) > currentYr || Number(dataToSend.twelfthPassingYear) < 1980)) {
                throw new Error(`12th Completion Year must be between 1980 and ${currentYr}`);
            }

            dataToSend.academicHistory = {
                tenth: {
                    schoolName: dataToSend.tenthSchoolName,
                    board: dataToSend.tenthBoard,
                    passingYear: dataToSend.tenthPassingYear ? Number(dataToSend.tenthPassingYear) : undefined,
                    percentage: dataToSend.tenthPercentage ? Number(dataToSend.tenthPercentage) : undefined,
                    scoreType: dataToSend.tenthScoreType || 'Percentage',
                    scoreValue: dataToSend.tenthPercentage ? Number(dataToSend.tenthPercentage) : undefined,
                    qualificationType: '10th / Secondary'
                },
                twelfth: {
                    schoolName: dataToSend.twelfthSchoolName,
                    board: dataToSend.twelfthBoard,
                    passingYear: dataToSend.twelfthPassingYear ? Number(dataToSend.twelfthPassingYear) : undefined,
                    percentage: dataToSend.twelfthPercentage ? Number(dataToSend.twelfthPercentage) : undefined,
                    scoreType: dataToSend.twelfthScoreType || 'Percentage',
                    scoreValue: dataToSend.twelfthPercentage ? Number(dataToSend.twelfthPercentage) : undefined,
                    qualificationType: '12th / Higher Secondary'
                },
                diploma: {
                    collegeName: dataToSend.diplomaCollegeName,
                    universityBoard: dataToSend.diplomaUniversity,
                    passingYear: dataToSend.diplomaPassingYear ? Number(dataToSend.diplomaPassingYear) : undefined,
                    percentage: dataToSend.diplomaPercentage ? Number(dataToSend.diplomaPercentage) : undefined,
                    branch: dataToSend.diplomaBranch
                },
                undergraduate: {
                    collegeName: dataToSend.ugCollegeName,
                    university: dataToSend.ugUniversity,
                    passingYear: dataToSend.ugPassingYear ? Number(dataToSend.ugPassingYear) : undefined,
                    percentage: dataToSend.ugPercentage ? Number(dataToSend.ugPercentage) : undefined,
                    degree: dataToSend.ugDegree
                }
            };

            // Map studentShiftTiming to shiftTiming
            dataToSend.shiftTiming = dataToSend.studentShiftTiming || '';

            // Delete temporary flat education fields
            [
                'tenthSchoolName', 'tenthBoard', 'tenthPassingYear', 'tenthPercentage', 'tenthScoreType',
                'twelfthSchoolName', 'twelfthBoard', 'twelfthPassingYear', 'twelfthPercentage', 'twelfthScoreType',
                'diplomaCollegeName', 'diplomaUniversity', 'diplomaPassingYear', 'diplomaPercentage', 'diplomaBranch',
                'ugCollegeName', 'ugUniversity', 'ugPassingYear', 'ugPercentage', 'ugDegree',
                'studentShiftTiming',
                // Non-student fields
                'facultyPosition', 'qualification', 'experience', 'specialization', 'areaOfExpertise',
                'researchArea', 'publications', 'officeRoomNumber', 'assignedYear', 'assignedSemester',
                'staffPosition', 'staffDepartment', 'staffType', 'staffId', 'officeLocation',
                'adminId', 'adminRole', 'adminDepartment', 'adminEmploymentLevel', 'adminWorkStatus',
                'adminShiftTiming', 'permissions'
            ].forEach(k => delete dataToSend[k]);

        } else if (dataToSend.role === 'faculty') {
            [
                'enrollmentNo', 'rollNumber', 'admissionYear', 'admissionType', 'programs', 'course',
                'semester', 'year', 'division', 'studentSpecialization',
                'fatherName', 'motherName', 'parentPhoneNumber', 'parentAlternatePhone', 'parentEmail',
                'emergencyContactName', 'emergencyContact', 'isHostelite', 'hostelName', 'hostelBlock',
                'hostelFloor', 'roomNumber', 'bedNumber',
                'tenthSchoolName', 'tenthBoard', 'tenthPassingYear', 'tenthPercentage', 'tenthScoreType',
                'twelfthSchoolName', 'twelfthBoard', 'twelfthPassingYear', 'twelfthPercentage', 'twelfthScoreType',
                'diplomaCollegeName', 'diplomaUniversity', 'diplomaPassingYear', 'diplomaPercentage', 'diplomaBranch',
                'ugCollegeName', 'ugUniversity', 'ugPassingYear', 'ugPercentage', 'ugDegree',
                'studentShiftTiming', 'staffPosition', 'staffDepartment', 'staffType', 'staffId',
                'officeLocation', 'adminId', 'adminRole', 'adminDepartment', 'adminEmploymentLevel',
                'adminWorkStatus', 'adminShiftTiming', 'permissions'
            ].forEach(k => delete dataToSend[k]);

        } else if (dataToSend.role === 'staff') {
            [
                'enrollmentNo', 'rollNumber', 'admissionYear', 'admissionType', 'programs', 'course',
                'semester', 'year', 'division', 'studentSpecialization',
                'fatherName', 'motherName', 'parentPhoneNumber', 'parentAlternatePhone', 'parentEmail',
                'emergencyContactName', 'emergencyContact', 'isHostelite',
                'tenthSchoolName', 'tenthBoard', 'tenthPassingYear', 'tenthPercentage', 'tenthScoreType',
                'twelfthSchoolName', 'twelfthBoard', 'twelfthPassingYear', 'twelfthPercentage', 'twelfthScoreType',
                'diplomaCollegeName', 'diplomaUniversity', 'diplomaPassingYear', 'diplomaPercentage', 'diplomaBranch',
                'ugCollegeName', 'ugUniversity', 'ugPassingYear', 'ugPercentage', 'ugDegree',
                'studentShiftTiming', 'facultyPosition', 'qualification', 'experience', 'specialization',
                'areaOfExpertise', 'researchArea', 'publications', 'officeRoomNumber', 'assignedYear', 'assignedSemester',
                'adminId', 'adminRole', 'adminDepartment', 'adminEmploymentLevel', 'adminWorkStatus',
                'adminShiftTiming', 'permissions'
            ].forEach(k => delete dataToSend[k]);

            // Keep hostel details only for Hostel Warden
            if (dataToSend.staffPosition !== 'Hostel Warden') {
                delete dataToSend.hostelName;
                delete dataToSend.hostelBlock;
                delete dataToSend.hostelFloor;
                delete dataToSend.roomNumber;
                delete dataToSend.bedNumber;
            }

        } else if (dataToSend.role === 'admin') {
            if (dataToSend.adminRole === 'Department Admin' && !dataToSend.adminDepartment) {
                throw new Error('Please select a department for the Department Admin role.');
            }

            [
                'enrollmentNo', 'rollNumber', 'admissionYear', 'admissionType', 'programs', 'course',
                'semester', 'year', 'division', 'studentSpecialization',
                'fatherName', 'motherName', 'parentPhoneNumber', 'parentAlternatePhone', 'parentEmail',
                'emergencyContactName', 'emergencyContact', 'isHostelite', 'hostelName', 'hostelBlock',
                'hostelFloor', 'roomNumber', 'bedNumber',
                'tenthSchoolName', 'tenthBoard', 'tenthPassingYear', 'tenthPercentage', 'tenthScoreType',
                'twelfthSchoolName', 'twelfthBoard', 'twelfthPassingYear', 'twelfthPercentage', 'twelfthScoreType',
                'diplomaCollegeName', 'diplomaUniversity', 'diplomaPassingYear', 'diplomaPercentage', 'diplomaBranch',
                'ugCollegeName', 'ugUniversity', 'ugPassingYear', 'ugPercentage', 'ugDegree',
                'studentShiftTiming', 'facultyPosition', 'qualification', 'experience', 'specialization',
                'areaOfExpertise', 'researchArea', 'publications', 'officeRoomNumber', 'assignedYear', 'assignedSemester',
                'staffPosition', 'staffDepartment', 'staffType', 'staffId', 'shiftTiming'
            ].forEach(k => delete dataToSend[k]);
        }

        // Global cleanup: Remove empty strings so mongoose enums / defaults don't fail
        Object.keys(dataToSend).forEach(key => {
            if (dataToSend[key] === '') {
                delete dataToSend[key];
            }
        });

        return dataToSend;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Basic validations
        if (!formData.name?.trim()) {
            toast.error('Full Name is required.');
            return;
        }
        if (!formData.email?.trim()) {
            toast.error('University Email is required.');
            return;
        }
        if (!formData.password?.trim()) {
            toast.error('Account Password is required for new registration.');
            return;
        }

        setLoading(true);

        try {
            const dataToSend = assemblePayload();
            const token = localStorage.getItem('token');

            await axios.post(`${API_BASE_URL}/api/auth/register`, dataToSend, {
                headers: { Authorization: `Bearer ${token}` }
            });

            toast.success(`New ${formData.role.toUpperCase()} registered successfully!`);

            // Navigate back to directory after brief delay
            setTimeout(() => {
                navigate('/admin/users');
            }, 1200);
        } catch (error) {
            console.error('Registration failed:', error);
            const msg = error.response?.data?.message || error.message || 'Registration failed';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto pb-16">
            <ToastContainer position="top-right" autoClose={3000} />

            {/* Page Header */}
            <AdminPageHeader
                category="USER ADMINISTRATION"
                title="Register New Member"
                subtitle="Create institutional records across all four university roles with automatic ID generation and role-specific allocations."
                actions={
                    <button
                        type="button"
                        onClick={() => navigate('/admin/users')}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-700 text-xs font-bold rounded-xl hover:bg-gray-50 transition shadow-xs"
                    >
                        <FaArrowLeft size={11} /> Back to Directory
                    </button>
                }
            />

            {/* Role Switcher Navigation Bar */}
            <div className="bg-white rounded-2xl p-2 sm:p-3 border border-gray-200/90 shadow-xs">
                <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-3 pt-1 pb-2">
                    Select Membership Category
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {ROLES.map((role) => {
                        const Icon = role.icon;
                        const isSelected = formData.role === role.id;
                        return (
                            <button
                                key={role.id}
                                type="button"
                                onClick={() => handleRoleChange(role.id)}
                                className={`flex items-start gap-3 p-3.5 rounded-xl text-left transition-all border ${
                                    isSelected
                                        ? 'bg-blue-50/70 border-primary shadow-xs'
                                        : 'bg-white border-transparent hover:bg-gray-50 hover:border-gray-200'
                                }`}
                            >
                                <div className={`p-2.5 rounded-xl shrink-0 ${
                                    isSelected ? 'bg-primary text-white shadow-xs' : 'bg-gray-100 text-gray-500'
                                }`}>
                                    <Icon size={16} />
                                </div>
                                <div className="min-w-0">
                                    <div className={`text-xs font-bold truncate ${
                                        isSelected ? 'text-primary' : 'text-gray-900'
                                    }`}>
                                        {role.label}
                                    </div>
                                    <div className="text-[10px] text-gray-400 truncate mt-0.5">
                                        {role.subtitle}
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Registration Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
                {/* 1. Common Identity, Contact, and Address Details */}
                <UserFormBasicDetails
                    formData={formData}
                    setFormData={setFormData}
                    mode="create"
                    showPassword={showPassword}
                    setShowPassword={setShowPassword}
                />

                {/* 2. Role-Specific Functional Modules */}
                {formData.role === 'student' && (
                    <>
                        <StudentAcademicSection
                            formData={formData}
                            setFormData={setFormData}
                            mode="create"
                            dbDepartments={departmentsList}
                        />
                        <StudentEducationSection
                            formData={formData}
                            setFormData={setFormData}
                            mode="create"
                        />
                        <StudentParentAndHostelSection
                            formData={formData}
                            setFormData={setFormData}
                            mode="create"
                            hostelTree={hostelTree}
                        />
                    </>
                )}

                {formData.role === 'faculty' && (
                    <FacultyFields
                        formData={formData}
                        setFormData={setFormData}
                        mode="create"
                        departments={departmentsList}
                    />
                )}

                {formData.role === 'staff' && (
                    <StaffFields
                        formData={formData}
                        setFormData={setFormData}
                        mode="create"
                    />
                )}

                {formData.role === 'admin' && (
                    <AdminFields
                        formData={formData}
                        setFormData={setFormData}
                        mode="create"
                        departments={departmentsList}
                    />
                )}

                {/* Form Action Controls */}
                <div className="bg-white rounded-2xl p-5 border border-gray-200/90 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="text-xs text-gray-500 font-medium">
                        Registering as <strong className="text-gray-900 font-bold uppercase">{formData.role}</strong>. Ensure all required institutional fields are verified.
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                        <button
                            type="button"
                            onClick={() => navigate('/admin/users')}
                            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-50 transition"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3 bg-primary hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md hover:shadow-lg transition active:scale-95 disabled:opacity-50"
                        >
                            {loading ? (
                                <>
                                    <FaSpinner className="animate-spin" size={13} />
                                    Creating Record...
                                </>
                            ) : (
                                <>
                                    <FaUserPlus size={13} />
                                    Create Member Profile
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default UserRegistration;
