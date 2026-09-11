import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
    FaUser, FaEnvelope, FaPhone, FaCalendarAlt, FaMapMarkerAlt,
    FaIdCard, FaGraduationCap, FaBookOpen, FaUserFriends, FaHotel,
    FaBriefcase, FaChalkboardTeacher, FaUserTie, FaUserShield,
    FaCheckCircle, FaClock, FaTimes, FaShieldAlt,
    FaBuilding, FaDoorOpen, FaBed, FaLayerGroup, FaFileAlt,
    FaUniversity, FaSearch, FaTools, FaCheck, FaEdit
} from 'react-icons/fa';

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

/**
 * UserProfileModal - Dedicated Read-Only User Details Modal for Admin User Management.
 * Displays all registration and profile fields of the selected user without any
 * session, account security, or password-change controls.
 */
const UserProfileModal = ({
    user,
    isOpen,
    onClose,
    onOpenEdit = null
}) => {
    // Escape key listener & body scroll lock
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

    const academicHistory = user.academicHistory || {};
    const tenth = academicHistory.tenth || {};
    const twelfth = academicHistory.twelfth || {};
    const diploma = academicHistory.diploma || {};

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

            {/* Modal Dialog Card */}
            <div 
                className="relative z-10 bg-white w-full max-w-5xl max-h-[92vh] rounded-3xl shadow-2xl border border-gray-200/80 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                role="dialog"
                aria-modal="true"
                aria-labelledby="user-details-modal-title"
            >
                {/* Fixed Header */}
                <div className="px-6 py-5 sm:px-8 border-b border-gray-100 bg-gradient-to-r from-gray-50/80 via-white to-gray-50/50 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                        {/* Avatar / Initial */}
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-0.5 shadow-md shadow-blue-500/20 shrink-0">
                            <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center overflow-hidden">
                                {user.profilePicture ? (
                                    <img src={user.profilePicture} alt={user.name} className="w-full h-full object-cover" />
                                ) : (
                                    <span className="text-xl sm:text-2xl font-black text-blue-600">
                                        {user.name ? user.name.charAt(0).toUpperCase() : <FaUser />}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Title & Metadata */}
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 id="user-details-modal-title" className="text-lg sm:text-xl font-black text-gray-900 truncate">
                                    {user.name}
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
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close User Details"
                            className="p-2.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
                        >
                            <FaTimes size={18} />
                        </button>
                    </div>
                </div>

                {/* Scrollable Content Body */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 bg-gray-50/40">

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
                                    <InfoCard label="Fee Collection Authority" value={user.feeCollectionManagement ? 'Authorized' : 'None'} icon={<FaCheck />} />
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

                    {/* Bottom Spacing */}
                    <div className="h-2" />

                </div>

                {/* Fixed Footer: Clean Read-Only Actions (No Sign Out, No Change Password) */}
                <div className="px-6 py-4 sm:px-8 border-t border-gray-100 bg-gray-50/90 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                        <span className="font-bold text-gray-700">{primaryIdLabel}:</span>
                        <span className="font-mono text-gray-900 font-semibold">{formatValue(primaryIdValue)}</span>
                        <span className="text-gray-300">•</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            user.verificationStatus === 'VERIFIED' ? 'bg-emerald-100 text-emerald-700' :
                            user.verificationStatus === 'REJECTED' ? 'bg-red-100 text-red-700' :
                            'bg-amber-100 text-amber-800'
                        }`}>
                            {user.verificationStatus || 'VERIFIED'}
                        </span>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                        {onOpenEdit && (
                            <button
                                type="button"
                                onClick={() => onOpenEdit(user)}
                                className="w-full sm:w-auto px-5 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs rounded-xl transition shadow-xs cursor-pointer inline-flex items-center justify-center gap-1.5"
                            >
                                <FaEdit size={12} /> Edit Member
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="w-full sm:w-auto px-8 py-2.5 bg-white border border-gray-200 text-gray-800 font-bold text-xs rounded-xl hover:bg-gray-100 transition shadow-xs cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default UserProfileModal;
