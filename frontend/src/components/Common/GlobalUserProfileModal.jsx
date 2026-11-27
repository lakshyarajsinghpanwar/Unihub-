import React, { useState, useEffect, useRef } from 'react';
import API_BASE_URL from '../../config/api.js';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import useAuth from '../../hooks/useAuth';
import {
    FaUser, FaEnvelope, FaPhone, FaCalendarAlt, FaMapMarkerAlt,
    FaIdCard, FaGraduationCap, FaBookOpen, FaUserFriends, FaHotel,
    FaBriefcase, FaChalkboardTeacher, FaUserTie, FaUserShield,
    FaCheckCircle, FaClock, FaTimes, FaShieldAlt, FaMoneyBillWave,
    FaLock, FaEye, FaEyeSlash, FaBuilding, FaDoorOpen, FaBed,
    FaLayerGroup, FaFileAlt, FaExclamationTriangle, FaUniversity,
    FaSearch, FaTools, FaCheck, FaEdit, FaSignOutAlt
} from 'react-icons/fa';

const API = import.meta.env.VITE_API_URL || `${API_BASE_URL}/api`;

const ROLE_LABELS = {
    admin: 'Administrator',
    student: 'Student',
    faculty: 'Teaching Staff',
    staff: 'Non-Teaching Staff'
};

const formatValue = (val) => {
    if (val === undefined || val === null || val === '') {
        return <span className="text-gray-400 font-normal italic">Not provided</span>;
    }
    if (typeof val === 'boolean') {
        return val ? 'Yes' : 'No';
    }
    return String(val);
};

const formatDate = (val) => {
    if (!val) return <span className="text-gray-400 font-normal italic">Not provided</span>;
    try {
        const d = new Date(val);
        if (isNaN(d.getTime())) return String(val);
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
        return String(val);
    }
};

const InfoCard = ({ label, value, icon, fullWidth = false, highlight = false }) => (
    <div className={`p-3.5 rounded-xl border transition-all ${
        highlight 
            ? 'bg-blue-50/50 border-blue-200/80' 
            : 'bg-gray-50/70 border-gray-100 hover:border-gray-200'
    } ${fullWidth ? 'sm:col-span-2 lg:col-span-3' : ''}`}>
        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-gray-400 mb-1">
            {icon && <span className="text-gray-400 shrink-0">{icon}</span>}
            <span className="truncate">{label}</span>
        </div>
        <div className="text-xs font-bold text-gray-900 break-words leading-relaxed">
            {value}
        </div>
    </div>
);

const SectionContainer = ({ title, icon, colorClass = 'bg-blue-50 text-blue-600', children }) => (
    <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs space-y-3.5">
        <div className="flex items-center gap-2 pb-2.5 border-b border-gray-100">
            <div className={`p-2 rounded-xl shrink-0 ${colorClass}`}>
                {icon}
            </div>
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-900">
                {title}
            </h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {children}
        </div>
    </div>
);

const GlobalUserProfileModal = ({
    user,
    isOpen,
    onClose,
    financeData = null,
    onOpenEdit = null,
    onLogout = null
}) => {
    const { logout } = useAuth();
    const [showChangePassword, setShowChangePassword] = useState(false);
    const [passwordData, setPasswordData] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
    const [showPasswords, setShowPasswords] = useState({ old: false, new: false, confirm: false });
    const [changingPassword, setChangingPassword] = useState(false);

    // Profile Correction Request State
    const [showCorrectionModal, setShowCorrectionModal] = useState(false);
    const [correctionData, setCorrectionData] = useState({
        correctionType: 'Personal Information',
        field: '',
        currentValue: '',
        requestedValue: '',
        reason: '',
        additionalMessage: ''
    });
    const [submittingCorrection, setSubmittingCorrection] = useState(false);

    const modalBodyRef = useRef(null);
    const passwordSectionRef = useRef(null);
    const currentPasswordRef = useRef(null);
    const isFirstMount = useRef(true);

    const handleSignOut = () => {
        onClose();
        if (onLogout) {
            onLogout();
        } else if (logout) {
            logout();
        }
    };

    const scrollToPasswordSection = () => {
        if (modalBodyRef.current && passwordSectionRef.current) {
            const bodyRect = modalBodyRef.current.getBoundingClientRect();
            const sectionRect = passwordSectionRef.current.getBoundingClientRect();
            const targetScrollTop = modalBodyRef.current.scrollTop + (sectionRect.top - bodyRect.top) - 16;
            modalBodyRef.current.scrollTo({
                top: Math.max(0, targetScrollTop),
                behavior: 'smooth'
            });
        } else if (passwordSectionRef.current) {
            passwordSectionRef.current.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    };

    const handleOpenPasswordForm = () => {
        if (!showChangePassword) {
            setShowChangePassword(true);
        } else {
            scrollToPasswordSection();
            currentPasswordRef.current?.focus();
        }
    };

    const handleClosePasswordForm = () => {
        setShowChangePassword(false);
        setPasswordData({ oldPassword: '', newPassword: '', confirmPassword: '' });
        setShowPasswords({ old: false, new: false, confirm: false });
    };

    // Scroll to password section and focus current password when opened
    useEffect(() => {
        if (isFirstMount.current) {
            isFirstMount.current = false;
            return;
        }
        if (showChangePassword && isOpen) {
            const timer = setTimeout(() => {
                scrollToPasswordSection();
                currentPasswordRef.current?.focus();
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [showChangePassword, isOpen]);

    // Reset when modal is closed
    useEffect(() => {
        if (!isOpen) {
            setShowChangePassword(false);
            setPasswordData({ oldPassword: '', newPassword: '', confirmPassword: '' });
            setShowPasswords({ old: false, new: false, confirm: false });
        }
    }, [isOpen]);

    // Escape key closes modal
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };
        if (isOpen) {
            window.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
        }
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'unset';
        };
    }, [isOpen, onClose]);

    if (!isOpen || !user) return null;

    const handlePasswordChangeSubmit = async (e) => {
        e.preventDefault();
        if (passwordData.oldPassword === passwordData.newPassword) {
            toast.error('New password cannot be the same as the current password');
            return;
        }
        if (passwordData.newPassword !== passwordData.confirmPassword) {
            toast.error('New passwords do not match');
            return;
        }
        if (passwordData.newPassword.length < 6) {
            toast.error('New password must be at least 6 characters long');
            return;
        }

        setChangingPassword(true);
        try {
            const token = localStorage.getItem('token');
            await axios.put(`${API}/users/change-password`, {
                oldPassword: passwordData.oldPassword,
                newPassword: passwordData.newPassword
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('Password updated successfully!');
            handleClosePasswordForm();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to change password');
        } finally {
            setChangingPassword(false);
        }
    };

    const handleCorrectionSubmit = async (e) => {
        e.preventDefault();
        if (!correctionData.field.trim()) {
            toast.error('Please specify the field to correct');
            return;
        }
        if (!correctionData.requestedValue.trim()) {
            toast.error('Please provide the requested correct value');
            return;
        }
        if (!correctionData.reason.trim()) {
            toast.error('Please provide a reason for the correction');
            return;
        }

        setSubmittingCorrection(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post(`${API}/profile-requests`, correctionData, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success(`Correction request ${res.data.requestId || ''} submitted to authorized authority!`);
            setShowCorrectionModal(false);
            setCorrectionData({
                correctionType: 'Personal Information',
                field: '',
                currentValue: '',
                requestedValue: '',
                reason: '',
                additionalMessage: ''
            });
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit profile correction request');
        } finally {
            setSubmittingCorrection(false);
        }
    };

    const academicHistory = user.academicHistory || {};
    const tenth = academicHistory.tenth || {};
    const twelfth = academicHistory.twelfth || {};
    const diploma = academicHistory.diploma || {};
    const ug = academicHistory.undergraduate || {};

    const rolePositionBadge = user.role === 'admin'
        ? (user.adminRole || 'Administrator')
        : user.role === 'faculty'
            ? (user.facultyPosition || 'Faculty Member')
            : user.role === 'staff'
                ? (user.staffPosition || 'Non-Teaching Staff')
                : (user.studentSpecialization ? `${user.course || 'Student'} • ${user.studentSpecialization}` : (user.course || 'Degree Student'));

    const departmentName = user.role === 'staff'
        ? (user.staffDepartment || user.department)
        : user.role === 'admin'
            ? (user.adminDepartment || 'Central Administration')
            : (user.department || 'Academic Division');

    const primaryIdLabel = user.role === 'student' ? 'Enrollment Number' : 'Staff ID';
    const primaryIdValue = user.role === 'student' ? (user.enrollmentNo || user.rollNumber) : (user.staffId || user.adminId);

    return createPortal(
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-6 lg:p-10">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-gray-900/60 backdrop-blur-xs transition-opacity" 
                onClick={onClose}
                aria-hidden="true"
            />

            {/* Modal Dialog Card - Compact Professional University Dossier */}
            <div 
                className="relative z-10 bg-white w-full max-w-4xl max-h-[86vh] rounded-3xl shadow-2xl border border-gray-200/80 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                role="dialog"
                aria-modal="true"
                aria-labelledby="global-profile-title"
            >
                {/* Fixed Header */}
                <div className="px-6 py-4 sm:px-7 border-b border-gray-100 bg-gradient-to-r from-gray-50/80 via-white to-gray-50/50 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                        {/* Avatar / Initial */}
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-0.5 shadow-md shadow-blue-500/20 shrink-0">
                            <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center overflow-hidden">
                                {user.profilePicture ? (
                                    <img src={user.profilePicture} alt={user.name} className="w-full h-full object-cover" />
                                ) : (
                                    <span className="text-lg sm:text-xl font-black text-blue-600">
                                        {user.name?.charAt(0)?.toUpperCase() || 'U'}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Name & Primary Badges */}
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 id="global-profile-title" className="text-base sm:text-lg font-black text-gray-900 tracking-tight truncate">
                                    {user.name || 'User Profile'}
                                </h3>
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                    user.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                                    user.role === 'faculty' ? 'bg-emerald-100 text-emerald-700' :
                                    user.role === 'staff' ? 'bg-amber-100 text-amber-800' :
                                    'bg-blue-100 text-blue-700'
                                }`}>
                                    {ROLE_LABELS[user.role] || user.role}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 sm:gap-3 text-xs text-gray-500 font-medium mt-1 truncate">
                                <span className="font-bold text-gray-800 truncate">{rolePositionBadge}</span>
                                {departmentName && (
                                    <>
                                        <span className="text-gray-300">•</span>
                                        <span className="truncate">{departmentName}</span>
                                    </>
                                )}
                                <span className="text-gray-300">•</span>
                                <span className="text-gray-400 font-mono text-[11px] truncate">{user.email}</span>
                            </div>
                        </div>
                    </div>

                    {/* Action Controls */}
                    <div className="flex items-center gap-2">
                        {onOpenEdit && (
                            <button
                                type="button"
                                onClick={() => onOpenEdit(user)}
                                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-xs font-bold transition border border-emerald-200"
                            >
                                <FaEdit size={11} /> Edit Profile
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close Profile"
                            className="p-2.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition"
                        >
                            <FaTimes size={18} />
                        </button>
                    </div>
                </div>

                {/* Scrollable Content Body */}
                <div ref={modalBodyRef} className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 bg-gray-50/40">

                    {/* SECTION 1: Basic Identity Information */}
                    <SectionContainer title="Basic Identification" icon={<FaIdCard />} colorClass="bg-blue-50 text-blue-600">
                        <InfoCard label="Full Name" value={formatValue(user.name)} icon={<FaUser />} />
                        <InfoCard label={primaryIdLabel} value={formatValue(primaryIdValue)} icon={<FaIdCard />} highlight={true} />
                        {user.role === 'student' && (
                            <InfoCard label="Roll Number" value={formatValue(user.rollNumber)} icon={<FaIdCard />} />
                        )}
                        <InfoCard label="Date of Birth" value={formatDate(user.dob)} icon={<FaCalendarAlt />} />
                        <InfoCard label="Gender" value={formatValue(user.gender)} icon={<FaUser />} />
                        <InfoCard label="Blood Group" value={formatValue(user.bloodGroup)} icon={<FaUser />} />
                        <InfoCard label="Identification Type" value={formatValue(user.idType || 'Aadhaar Card')} icon={<FaIdCard />} />
                        <InfoCard label="Identification Number" value={formatValue(user.idNumber || user.nationalId)} icon={<FaIdCard />} />
                        <InfoCard label="Marital Status" value={formatValue(user.maritalStatus)} icon={<FaUser />} />
                    </SectionContainer>

                    {/* SECTION 2: Contact & Address Information */}
                    <SectionContainer title="Contact & Residential Address" icon={<FaEnvelope />} colorClass="bg-indigo-50 text-indigo-600">
                        <InfoCard label="University Email" value={formatValue(user.email)} icon={<FaEnvelope />} highlight={true} />
                        <InfoCard label="Personal Email" value={formatValue(user.personalEmail)} icon={<FaEnvelope />} />
                        <InfoCard label="Phone Number" value={formatValue(user.phoneNumber)} icon={<FaPhone />} />
                        <InfoCard label="Alternate Phone" value={formatValue(user.alternatePhone)} icon={<FaPhone />} />
                        <InfoCard label="Current Residential Address" value={formatValue(user.currentAddress)} icon={<FaMapMarkerAlt />} fullWidth={true} />
                        <InfoCard label="Permanent Address" value={formatValue(user.permanentAddress)} icon={<FaMapMarkerAlt />} fullWidth={true} />
                        <InfoCard label="City" value={formatValue(user.city)} icon={<FaMapMarkerAlt />} />
                        <InfoCard label="State" value={formatValue(user.state)} icon={<FaMapMarkerAlt />} />
                        <InfoCard label="Pincode" value={formatValue(user.pincode)} icon={<FaMapMarkerAlt />} />
                        <InfoCard label="Emergency Contact Person" value={formatValue(user.emergencyContactName)} icon={<FaUser />} />
                        <InfoCard label="Emergency Phone Number" value={formatValue(user.emergencyContact)} icon={<FaPhone />} />
                    </SectionContainer>

                    {/* SECTION 3A: Student Academic Details */}
                    {user.role === 'student' && (
                        <>
                            <SectionContainer title="Academic & Program Details" icon={<FaGraduationCap />} colorClass="bg-emerald-50 text-emerald-600">
                                <InfoCard label="Program Level" value={formatValue(user.programs || 'UG')} icon={<FaGraduationCap />} />
                                <InfoCard label="Course" value={formatValue(user.course)} icon={<FaGraduationCap />} />
                                <InfoCard label="Department" value={formatValue(user.department)} icon={<FaUniversity />} highlight={true} />
                                <InfoCard label="Specialization" value={formatValue(user.studentSpecialization || 'Core')} icon={<FaBookOpen />} />
                                <InfoCard label="Academic Year" value={formatValue(user.year ? `Year ${user.year}` : '')} icon={<FaCalendarAlt />} />
                                <InfoCard label="Current Semester" value={formatValue(user.semester ? `Semester ${user.semester}` : '')} icon={<FaCalendarAlt />} />
                                <InfoCard label="Assigned Division" value={formatValue(user.division ? `Division ${user.division}` : '')} icon={<FaLayerGroup />} />
                                <InfoCard label="Admission Pathway" value={formatValue(user.admissionType || 'Regular')} icon={<FaGraduationCap />} />
                                <InfoCard label="Admission Year" value={formatValue(user.admissionYear)} icon={<FaCalendarAlt />} />
                                <InfoCard label="Shift Timing" value={formatValue(user.shiftTiming || user.studentShiftTiming)} icon={<FaClock />} />
                                <InfoCard label="Academic Status" value={formatValue(user.studentStatus || 'Active')} icon={<FaCheckCircle />} />
                            </SectionContainer>

                            {/* Secondary & Higher Secondary Education */}
                            <SectionContainer title="Previous Education & Qualifications" icon={<FaBookOpen />} colorClass="bg-amber-50 text-amber-700">
                                <InfoCard label="10th School / Institute" value={formatValue(tenth.schoolName || user.tenthSchoolName)} icon={<FaBookOpen />} />
                                <InfoCard label="10th Board" value={formatValue(tenth.board || user.tenthBoard)} icon={<FaBookOpen />} />
                                <InfoCard label="10th Completion Year" value={formatValue(tenth.passingYear || user.tenthPassingYear)} icon={<FaCalendarAlt />} />
                                <InfoCard label="10th Score Type" value={formatValue(tenth.scoreType || user.tenthScoreType || 'Percentage')} icon={<FaBookOpen />} />
                                <InfoCard label="10th Percentage / CGPA" value={formatValue(tenth.percentage || user.tenthPercentage ? `${tenth.percentage || user.tenthPercentage}%` : '')} icon={<FaGraduationCap />} />
                                <div className="sm:col-span-2 lg:col-span-3 border-t border-gray-100 my-1" />
                                <InfoCard label="12th School / Junior College" value={formatValue(twelfth.schoolName || user.twelfthSchoolName)} icon={<FaBookOpen />} />
                                <InfoCard label="12th Board" value={formatValue(twelfth.board || user.twelfthBoard)} icon={<FaBookOpen />} />
                                <InfoCard label="12th Completion Year" value={formatValue(twelfth.passingYear || user.twelfthPassingYear)} icon={<FaCalendarAlt />} />
                                <InfoCard label="12th Score Type" value={formatValue(twelfth.scoreType || user.twelfthScoreType || 'Percentage')} icon={<FaBookOpen />} />
                                <InfoCard label="12th Percentage / CGPA" value={formatValue(twelfth.percentage || user.twelfthPercentage ? `${twelfth.percentage || user.twelfthPercentage}%` : '')} icon={<FaGraduationCap />} />
                                {(diploma.collegeName || user.diplomaCollegeName) && (
                                    <>
                                        <div className="sm:col-span-2 lg:col-span-3 border-t border-gray-100 my-1" />
                                        <InfoCard label="Diploma Institute" value={formatValue(diploma.collegeName || user.diplomaCollegeName)} icon={<FaBookOpen />} />
                                        <InfoCard label="Diploma Branch" value={formatValue(diploma.branch || user.diplomaBranch)} icon={<FaBookOpen />} />
                                        <InfoCard label="Diploma Percentage" value={formatValue(diploma.percentage || user.diplomaPercentage)} icon={<FaGraduationCap />} />
                                    </>
                                )}
                            </SectionContainer>

                            {/* Parents & Guardians */}
                            <SectionContainer title="Parent & Guardian Information" icon={<FaUserFriends />} colorClass="bg-pink-50 text-pink-600">
                                <InfoCard label="Father's Full Name" value={formatValue(user.fatherName)} icon={<FaUser />} />
                                <InfoCard label="Mother's Full Name" value={formatValue(user.motherName)} icon={<FaUser />} />
                                <InfoCard label="Parent Primary Phone" value={formatValue(user.parentPhoneNumber)} icon={<FaPhone />} />
                                <InfoCard label="Parent Alternate Phone" value={formatValue(user.parentAlternatePhone)} icon={<FaPhone />} />
                                <InfoCard label="Parent Email Address" value={formatValue(user.parentEmail)} icon={<FaEnvelope />} />
                            </SectionContainer>

                            {/* Hostel Details */}
                            <SectionContainer title="Hostel Accommodation Details" icon={<FaHotel />} colorClass="bg-teal-50 text-teal-700">
                                <InfoCard label="Accommodation Status" value={user.isHostelite ? 'Hostel Resident' : 'Day Scholar'} icon={<FaHotel />} highlight={user.isHostelite} />
                                {user.isHostelite ? (
                                    <>
                                        <InfoCard label="Hostel Campus Name" value={formatValue(user.hostelName)} icon={<FaBuilding />} />
                                        <InfoCard label="Allocated Block" value={formatValue(user.hostelBlock)} icon={<FaBuilding />} />
                                        <InfoCard label="Floor Number" value={formatValue(user.hostelFloor)} icon={<FaLayerGroup />} />
                                        <InfoCard label="Room Number" value={formatValue(user.roomNumber)} icon={<FaDoorOpen />} />
                                        <InfoCard label="Bed Identification" value={formatValue(user.bedNumber)} icon={<FaBed />} />
                                    </>
                                ) : (
                                    <div className="sm:col-span-2 lg:col-span-2 text-xs text-gray-500 font-medium italic flex items-center p-3">
                                        Student resides off-campus as a Day Scholar. No hostel bed allocation assigned.
                                    </div>
                                )}
                            </SectionContainer>

                            {/* Student Finance Overview */}
                            <SectionContainer title="Student Fee Account Summary" icon={<FaMoneyBillWave />} colorClass="bg-emerald-50 text-emerald-700">
                                {financeData && financeData.length > 0 ? (
                                    <>
                                        <InfoCard label="Fee Account Status" value={formatValue(financeData[0].status?.replace('_', ' ').toUpperCase())} icon={<FaCheckCircle />} highlight={true} />
                                        <InfoCard label="Total Applicable Fee" value={`₹ ${(financeData[0].totalFees || 0).toLocaleString('en-IN')}`} icon={<FaMoneyBillWave />} />
                                        <InfoCard label="Amount Paid to Date" value={`₹ ${(financeData[0].paidAmount || 0).toLocaleString('en-IN')}`} icon={<FaCheckCircle />} />
                                        <InfoCard label="Current Outstanding Dues" value={`₹ ${(financeData[0].dueAmount || 0).toLocaleString('en-IN')}`} icon={<FaMoneyBillWave />} />
                                        <InfoCard label="Payment Due Date" value={formatDate(financeData[0].dueDate)} icon={<FaCalendarAlt />} />
                                        <InfoCard label="Billing Semester" value={`Semester ${financeData[0].semester || user.semester}`} icon={<FaCalendarAlt />} />
                                    </>
                                ) : (
                                    <div className="sm:col-span-3 text-xs text-gray-500 font-medium italic p-3 bg-gray-50 rounded-xl">
                                        No outstanding fee bills or active fee account ledger found for current session.
                                    </div>
                                )}
                            </SectionContainer>
                        </>
                    )}

                    {/* SECTION 3B: Teaching Staff Details */}
                    {user.role === 'faculty' && (
                        <SectionContainer title="Academic & Professional Appointments" icon={<FaChalkboardTeacher />} colorClass="bg-emerald-50 text-emerald-700">
                            <InfoCard label="Department" value={formatValue(user.department)} icon={<FaUniversity />} highlight={true} />
                            <InfoCard label="Academic Position" value={formatValue(user.facultyPosition)} icon={<FaUserTie />} highlight={true} />
                            <InfoCard label="Highest Qualification" value={formatValue(user.qualification)} icon={<FaBookOpen />} />
                            <InfoCard label="Teaching Experience" value={user.experience !== undefined && user.experience !== null && user.experience !== '' ? `${user.experience} Years` : 'Not provided'} icon={<FaClock />} />
                            <InfoCard label="Academic Specialization" value={formatValue(user.specialization)} icon={<FaBookOpen />} />
                            <InfoCard label="Area of Expertise" value={formatValue(user.areaOfExpertise)} icon={<FaTools />} />
                            <InfoCard label="Research Focus / Domain" value={formatValue(user.researchArea)} icon={<FaSearch />} />
                            <InfoCard label="Publications & Papers" value={formatValue(user.publications)} icon={<FaFileAlt />} />
                            <InfoCard label="Employment Type" value={formatValue(user.employmentType || 'Full Time')} icon={<FaBriefcase />} />
                            <InfoCard label="Work Status" value={formatValue(user.workStatus || 'Active')} icon={<FaCheckCircle />} />
                            <InfoCard label="Office Location / Room" value={formatValue(user.officeRoomNumber || user.officeLocation)} icon={<FaBuilding />} />
                            <InfoCard label="Official Shift Timing" value={formatValue(user.shiftTiming || 'Morning (7:30 AM – 2:30 PM)')} icon={<FaClock />} />
                            <InfoCard label="Institutional Joining Date" value={formatDate(user.joiningDate)} icon={<FaCalendarAlt />} />
                        </SectionContainer>
                    )}

                    {/* SECTION 3C: Non-Teaching Staff Details */}
                    {user.role === 'staff' && (
                        <SectionContainer title="Employment & Position Responsibilities" icon={<FaBriefcase />} colorClass="bg-amber-50 text-amber-800">
                            <InfoCard label="Designated Position" value={formatValue(user.staffPosition)} icon={<FaUserTie />} highlight={true} />
                            <InfoCard label="Assigned Department" value={formatValue(user.staffDepartment || user.department)} icon={<FaUniversity />} />
                            <InfoCard label="Staff Category" value={formatValue(user.staffType || 'Administrative')} icon={<FaBriefcase />} />
                            <InfoCard label="Employment Type" value={formatValue(user.employmentType || 'Full Time')} icon={<FaClock />} />
                            <InfoCard label="Work Status" value={formatValue(user.workStatus || 'Active')} icon={<FaCheckCircle />} />
                            <InfoCard label="Office Location / Desk" value={formatValue(user.officeLocation || user.officeRoomNumber)} icon={<FaBuilding />} />
                            <InfoCard label="Shift Timing" value={formatValue(user.shiftTiming || '9:30 AM – 4:30 PM')} icon={<FaClock />} />
                            <InfoCard label="Joining Date" value={formatDate(user.joiningDate)} icon={<FaCalendarAlt />} />

                            {/* Position-Specific Attributes */}
                            {user.staffPosition === 'Registrar' && (
                                <>
                                    <div className="sm:col-span-3 border-t border-gray-100 my-1" />
                                    <InfoCard label="Section Assigned" value={formatValue(user.universitySectionAssigned)} icon={<FaBuilding />} />
                                    <InfoCard label="Document Authorization Level" value={formatValue(user.documentAuthorizationLevel)} icon={<FaShieldAlt />} />
                                    <InfoCard label="Academic Calendar Authority" value={user.academicCalendarManagementAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                    <InfoCard label="Student Records Access" value={user.studentRecordsManagementAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                </>
                            )}
                            {user.staffPosition === 'Examination Officer' && (
                                <>
                                    <div className="sm:col-span-3 border-t border-gray-100 my-1" />
                                    <InfoCard label="Exam Section Assigned" value={formatValue(user.examSectionAssigned)} icon={<FaBuilding />} />
                                    <InfoCard label="Result Management Access" value={user.resultManagementAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                    <InfoCard label="Question Paper Upload Authority" value={user.questionPaperUploadAuthority ? 'Authorized' : 'None'} icon={<FaShieldAlt />} />
                                    <InfoCard label="Result Publication Authority" value={user.resultPublicationAuthority ? 'Authorized' : 'None'} icon={<FaShieldAlt />} />
                                </>
                            )}
                            {user.staffPosition === 'Librarian' && (
                                <>
                                    <div className="sm:col-span-3 border-t border-gray-100 my-1" />
                                    <InfoCard label="Library Section Assigned" value={formatValue(user.librarySectionAssigned)} icon={<FaBuilding />} />
                                    <InfoCard label="Book Inventory Access" value={user.bookInventoryAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                    <InfoCard label="Digital Library Management" value={user.digitalLibraryManagementAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                </>
                            )}
                            {user.staffPosition === 'IT Administrator' && (
                                <>
                                    <div className="sm:col-span-3 border-t border-gray-100 my-1" />
                                    <InfoCard label="System Access Level" value={formatValue(user.systemAccessLevel)} icon={<FaShieldAlt />} />
                                    <InfoCard label="Server Infrastructure Access" value={user.serverManagementAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                    <InfoCard label="Database Authority" value={user.databaseManagementAccess ? 'Authorized' : 'None'} icon={<FaShieldAlt />} />
                                </>
                            )}
                            {user.staffPosition === 'Hostel Warden' && (
                                <>
                                    <div className="sm:col-span-3 border-t border-gray-100 my-1" />
                                    <InfoCard label="Assigned Hostel" value={formatValue(user.hostelName)} icon={<FaBuilding />} />
                                    <InfoCard label="Block Responsibility" value={formatValue(user.hostelBlock)} icon={<FaBuilding />} />
                                    <InfoCard label="Room Range" value={formatValue(user.roomResponsibilityRange)} icon={<FaDoorOpen />} />
                                </>
                            )}
                            {user.staffPosition === 'Finance Officer' && (
                                <>
                                    <div className="sm:col-span-3 border-t border-gray-100 my-1" />
                                    <InfoCard label="Financial Authority Level" value={formatValue(user.financialAuthorityLevel)} icon={<FaShieldAlt />} />
                                    <InfoCard label="Budget Management Access" value={user.budgetManagementAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                    <InfoCard label="Fee Collection Authority" value={user.feeCollectionManagement ? 'Authorized' : 'None'} icon={<FaMoneyBillWave />} />
                                </>
                            )}
                            {user.staffPosition === 'Placement Officer' && (
                                <>
                                    <div className="sm:col-span-3 border-t border-gray-100 my-1" />
                                    <InfoCard label="Company Coordination Access" value={user.companyCoordinationAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                    <InfoCard label="Placement Database Access" value={user.placementDatabaseAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                </>
                            )}
                            {user.staffPosition === 'Transport Manager' && (
                                <>
                                    <div className="sm:col-span-3 border-t border-gray-100 my-1" />
                                    <InfoCard label="Fleet Management Access" value={user.fleetManagementAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                    <InfoCard label="Route Allocation Access" value={user.routeManagementAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                </>
                            )}
                            {user.staffPosition === 'Security Officer' && (
                                <>
                                    <div className="sm:col-span-3 border-t border-gray-100 my-1" />
                                    <InfoCard label="Security Zone" value={formatValue(user.securityZone)} icon={<FaShieldAlt />} />
                                    <InfoCard label="Surveillance System Access" value={user.surveillanceAccess ? 'Authorized' : 'None'} icon={<FaCheck />} />
                                </>
                            )}
                        </SectionContainer>
                    )}

                    {/* SECTION 3D: Administrator Details */}
                    {user.role === 'admin' && (
                        <SectionContainer title="Administrator Scope & Permissions" icon={<FaUserShield />} colorClass="bg-purple-50 text-purple-700">
                            <InfoCard label="Administrative Tier" value={formatValue(user.adminRole || 'Administrator')} icon={<FaUserShield />} highlight={true} />
                            <InfoCard label="Department Scope" value={formatValue(user.adminDepartment || (user.adminRole === 'Department Admin' ? user.department : 'Institutional Wide'))} icon={<FaUniversity />} />
                            <InfoCard label="Employment Level" value={formatValue(user.adminEmploymentLevel || 'Permanent')} icon={<FaBriefcase />} />
                            <InfoCard label="Operational Work Status" value={formatValue(user.adminWorkStatus || user.workStatus || 'Active')} icon={<FaCheckCircle />} />
                            <InfoCard label="Administrative Shift" value={formatValue(user.adminShiftTiming || user.shiftTiming || '9:30 AM – 4:20 PM')} icon={<FaClock />} />
                            <InfoCard label="Office Location / Headquarters" value={formatValue(user.officeLocation || 'Main Administrative Block')} icon={<FaBuilding />} />
                            <div className="sm:col-span-3 pt-2">
                                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-2">
                                    Granted Institutional Authorizations
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {Array.isArray(user.permissions) && user.permissions.length > 0 ? (
                                        user.permissions.map((p, i) => (
                                            <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-50 border border-purple-200/80 rounded-lg text-[11px] font-bold text-purple-800">
                                                <FaShieldAlt size={9} className="text-purple-600 shrink-0" />
                                                {p}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="text-xs text-gray-400 italic">Full System Governance</span>
                                    )}
                                </div>
                            </div>
                        </SectionContainer>
                    )}

                    {/* SECTION 4: Institutional Account Information */}
                    <SectionContainer title="Institutional Account Status" icon={<FaShieldAlt />} colorClass="bg-gray-100 text-gray-700">
                        <InfoCard label="System Role" value={formatValue(ROLE_LABELS[user.role] || user.role)} icon={<FaShieldAlt />} />
                        <InfoCard label="Verification Status" value={formatValue(user.verificationStatus || 'Verified')} icon={<FaCheckCircle />} highlight={true} />
                        <InfoCard label="Account Status" value={formatValue(user.studentStatus || user.workStatus || user.adminWorkStatus || 'Active')} icon={<FaCheckCircle />} />
                        <InfoCard label="Registration / Member Since" value={formatDate(user.createdAt)} icon={<FaCalendarAlt />} />
                        <InfoCard label="Record Last Updated" value={formatDate(user.updatedAt)} icon={<FaCalendarAlt />} />
                    </SectionContainer>

                    {/* SECTION 5: Account Security */}
                    <div
                        ref={passwordSectionRef}
                        id="profile-security-section"
                        style={{ scrollMarginTop: '24px' }}
                        className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4 scroll-mt-6 transition-all"
                    >
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 flex-wrap gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl shrink-0 bg-indigo-50 text-indigo-600">
                                    <FaLock size={15} />
                                </div>
                                <div>
                                    <h4 className="text-xs font-black uppercase tracking-wider text-gray-900">
                                        Account Security
                                    </h4>
                                    <p className="text-[11px] text-gray-500 font-medium">
                                        Update your account password to keep your account secure.
                                    </p>
                                </div>
                            </div>

                            {!showChangePassword ? (
                                <button
                                    type="button"
                                    onClick={handleOpenPasswordForm}
                                    aria-label="Change Password"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold transition border border-indigo-200/80 shadow-xs active:scale-95 cursor-pointer"
                                >
                                    <FaLock size={11} />
                                    <span>Change Password</span>
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={handleClosePasswordForm}
                                    aria-label="Hide Password Form"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl text-xs font-bold transition cursor-pointer"
                                >
                                    <FaTimes size={11} />
                                    <span>Hide Form</span>
                                </button>
                            )}
                        </div>

                        {showChangePassword ? (
                            <form onSubmit={handlePasswordChangeSubmit} className="space-y-4 pt-1">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div>
                                        <label htmlFor="modal-current-password" className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                            Current Password <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                id="modal-current-password"
                                                ref={currentPasswordRef}
                                                type={showPasswords.old ? 'text' : 'password'}
                                                value={passwordData.oldPassword}
                                                onChange={(e) => setPasswordData(p => ({ ...p, oldPassword: e.target.value }))}
                                                required
                                                autoComplete="current-password"
                                                className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl bg-gray-50/60 outline-none focus:ring-2 focus:ring-primary focus:bg-white focus:border-transparent transition pr-9 font-medium"
                                                placeholder="Enter current password"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPasswords(p => ({ ...p, old: !p.old }))}
                                                className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600 p-1"
                                                aria-label={showPasswords.old ? "Hide current password" : "Show current password"}
                                            >
                                                {showPasswords.old ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <label htmlFor="modal-new-password" className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                            New Password <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                id="modal-new-password"
                                                type={showPasswords.new ? 'text' : 'password'}
                                                value={passwordData.newPassword}
                                                onChange={(e) => setPasswordData(p => ({ ...p, newPassword: e.target.value }))}
                                                required
                                                autoComplete="new-password"
                                                className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl bg-gray-50/60 outline-none focus:ring-2 focus:ring-primary focus:bg-white focus:border-transparent transition pr-9 font-medium"
                                                placeholder="Min 6 characters"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPasswords(p => ({ ...p, new: !p.new }))}
                                                className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600 p-1"
                                                aria-label={showPasswords.new ? "Hide new password" : "Show new password"}
                                            >
                                                {showPasswords.new ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="modal-confirm-password" className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                        Confirm New Password <span className="text-red-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <input
                                            id="modal-confirm-password"
                                            type={showPasswords.confirm ? 'text' : 'password'}
                                            value={passwordData.confirmPassword}
                                            onChange={(e) => setPasswordData(p => ({ ...p, confirmPassword: e.target.value }))}
                                            required
                                            autoComplete="new-password"
                                            className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl bg-gray-50/60 outline-none focus:ring-2 focus:ring-primary focus:bg-white focus:border-transparent transition pr-9 font-medium"
                                            placeholder="Re-enter new password"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPasswords(p => ({ ...p, confirm: !p.confirm }))}
                                            className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600 p-1"
                                            aria-label={showPasswords.confirm ? "Hide confirm password" : "Show confirm password"}
                                        >
                                            {showPasswords.confirm ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-center justify-end gap-2.5 pt-2">
                                    <button
                                        type="button"
                                        onClick={handleClosePasswordForm}
                                        className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={changingPassword}
                                        className="px-6 py-2 bg-primary hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs disabled:opacity-50 active:scale-95 cursor-pointer"
                                    >
                                        {changingPassword ? 'Saving Password...' : 'Save New Password'}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="p-3.5 bg-gray-50/70 border border-gray-200/70 rounded-xl text-xs text-gray-500 font-medium">
                                Your password is protected and is never displayed here.
                            </div>
                        )}
                    </div>

                    {/* SECTION 6: Profile Information & Correction Request */}
                    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-3">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 flex-wrap gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl shrink-0 bg-blue-50 text-blue-600">
                                    <FaIdCard size={15} />
                                </div>
                                <div>
                                    <h4 className="text-xs font-black uppercase tracking-wider text-gray-900">
                                        Profile Information & Correction
                                    </h4>
                                    <p className="text-[11px] text-gray-500 font-medium">
                                        Is any of your institutional or personal information incorrect?
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowCorrectionModal(true)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-bold transition border border-blue-200/80 shadow-xs active:scale-95 cursor-pointer"
                            >
                                <FaEdit size={11} />
                                <span>Request Profile Correction</span>
                            </button>
                        </div>
                        <p className="text-xs text-gray-500 leading-relaxed">
                            Submit a correction request to the authorized university authority. Your authoritative account details cannot be altered directly from this interface to preserve institutional governance.
                        </p>
                    </div>

                    {/* Profile Correction Request Modal Dialog */}
                    {showCorrectionModal && (
                        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs animate-in fade-in duration-150">
                            <div className="bg-white rounded-3xl shadow-2xl border border-gray-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                                <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-blue-50/50 to-indigo-50/50 flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="p-2 rounded-xl bg-blue-600 text-white shadow-xs">
                                            <FaEdit size={13} />
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-black text-gray-900">Request Profile Correction</h3>
                                            <p className="text-[10px] text-gray-500 font-medium">Routes to authorized administrative authority</p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowCorrectionModal(false)}
                                        className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                                    >
                                        <FaTimes size={13} />
                                    </button>
                                </div>

                                <form onSubmit={handleCorrectionSubmit} className="p-6 space-y-4 overflow-y-auto">
                                    <div>
                                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                            Correction Category *
                                        </label>
                                        <select
                                            value={correctionData.correctionType}
                                            onChange={e => setCorrectionData(d => ({ ...d, correctionType: e.target.value }))}
                                            className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl bg-white font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                                        >
                                            <option value="Personal Information">Personal Information</option>
                                            <option value="Contact Information">Contact Information</option>
                                            <option value="Academic Information">Academic Information</option>
                                            <option value="Professional Information">Professional Information</option>
                                            <option value="Identification Information">Identification Information</option>
                                            <option value="Registration Information">Registration Information</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                            Field to Correct * (e.g., Full Name, Phone, Qualification)
                                        </label>
                                        <input
                                            type="text"
                                            value={correctionData.field}
                                            onChange={e => setCorrectionData(d => ({ ...d, field: e.target.value }))}
                                            required
                                            placeholder="e.g., Phone Number or Department"
                                            className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl bg-gray-50/50 font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition focus:bg-white"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                                Current Value
                                            </label>
                                            <input
                                                type="text"
                                                value={correctionData.currentValue}
                                                onChange={e => setCorrectionData(d => ({ ...d, currentValue: e.target.value }))}
                                                placeholder="Current displayed value"
                                                className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl bg-gray-50/50 font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition focus:bg-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                                Requested Correct Value *
                                            </label>
                                            <input
                                                type="text"
                                                value={correctionData.requestedValue}
                                                onChange={e => setCorrectionData(d => ({ ...d, requestedValue: e.target.value }))}
                                                required
                                                placeholder="Accurate new value"
                                                className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl bg-gray-50/50 font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition focus:bg-white"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                            Reason for Correction *
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={correctionData.reason}
                                            onChange={e => setCorrectionData(d => ({ ...d, reason: e.target.value }))}
                                            required
                                            placeholder="Explain why this information needs correction..."
                                            className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl bg-gray-50/50 font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition focus:bg-white"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">
                                            Additional Message (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={correctionData.additionalMessage}
                                            onChange={e => setCorrectionData(d => ({ ...d, additionalMessage: e.target.value }))}
                                            placeholder="Any reference number or extra context..."
                                            className="w-full px-3.5 py-2.5 text-xs border border-gray-200 rounded-xl bg-gray-50/50 font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition focus:bg-white"
                                        />
                                    </div>

                                    <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                                        <button
                                            type="button"
                                            onClick={() => setShowCorrectionModal(false)}
                                            className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={submittingCorrection}
                                            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs disabled:opacity-50 active:scale-95 cursor-pointer"
                                        >
                                            {submittingCorrection ? 'Submitting Request...' : 'Submit Correction Request'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}

                    {/* Bottom Spacing */}
                    <div className="h-2" />

                </div>

                {/* Fixed Footer */}
                <div className="px-6 py-4 sm:px-8 border-t border-gray-100 bg-gray-50/90 flex items-center justify-between gap-3 shrink-0">
                    <div>
                        <button
                            type="button"
                            onClick={handleSignOut}
                            aria-label="Sign Out"
                            className="inline-flex items-center gap-2 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/80 text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer active:scale-95"
                        >
                            <FaSignOutAlt size={12} />
                            <span>Sign Out</span>
                        </button>
                    </div>

                    <div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close Profile"
                            className="px-6 py-2 bg-white border border-gray-200 text-gray-800 font-bold text-xs rounded-xl hover:bg-gray-100 transition shadow-xs cursor-pointer active:scale-95"
                        >
                            Close Profile
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default GlobalUserProfileModal;
