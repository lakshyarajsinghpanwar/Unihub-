import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
    FaUserCircle, FaShieldAlt, FaInfoCircle, FaExclamationTriangle, FaTimes, FaCheckCircle, 
    FaChevronRight, FaLock, FaSignOutAlt, FaEye, FaEyeSlash, FaCalendarAlt, FaIdCard, 
    FaUniversity, FaBook, FaGraduationCap, FaUsers, FaBookOpen, FaUserTie, FaHistory, 
    FaTools, FaSearch, FaClock, FaHome, FaBed, FaBuilding, FaDoorOpen 
} from 'react-icons/fa';
import useAuth from '../hooks/useAuth';
import axios from 'axios';
import { toast } from 'react-toastify';

const Navbar = () => {
    const { user, logout } = useAuth();
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [reporting, setReporting] = useState(false);
    const [reportMessage, setReportMessage] = useState('');
    const [isReportingMode, setIsReportingMode] = useState(false);
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    const [passwordData, setPasswordData] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
    const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);
    const [showPasswords, setShowPasswords] = useState({ old: false, new: false, confirm: false });

    const [profileRequests, setProfileRequests] = useState([]);

    useEffect(() => {
        if (showProfileModal && user && user.role !== 'admin') {
            fetchProfileRequests();
        }
    }, [showProfileModal, user]);

    const fetchProfileRequests = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/profile-requests/my');
            setProfileRequests(res.data);
        } catch (error) {
            console.error('Failed to fetch profile requests:', error);
        }
    };

    const togglePasswordVisibility = (field) => {
        setShowPasswords(prev => ({ ...prev, [field]: !prev[field] }));
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();

        if (passwordData.oldPassword === passwordData.newPassword) {
            toast.error('New password cannot be the same as the current password');
            return;
        }

        if (passwordData.newPassword !== passwordData.confirmPassword) {
            toast.error('New passwords do not match');
            return;
        }

        setIsSubmittingPassword(true);
        try {
            await axios.put('http://localhost:5001/api/users/change-password', {
                oldPassword: passwordData.oldPassword,
                newPassword: passwordData.newPassword
            });
            // Close modal and reset state
            setIsChangingPassword(false);
            setShowProfileModal(false);
            setPasswordData({ oldPassword: '', newPassword: '', confirmPassword: '' });
            toast.success('Password changed successfully!');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to change password', { toastId: `pwd-err-${Date.now()}` });
        } finally {
            setIsSubmittingPassword(false);
        }
    };

    const handleReport = async () => {
        if (!reportMessage.trim()) {
            toast.error('Please describe what details need to be changed');
            return;
        }

        setReporting(true);
        try {
            await axios.post('http://localhost:5001/api/profile-requests', {
                message: reportMessage
            });
            setIsReportingMode(false);
            setReportMessage('');
            toast.success('Request submitted successfully!');
            fetchProfileRequests();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to send report');
        } finally {
            setReporting(false);
        }
    };

    if (!user) return null;

    const ProfileItem = ({ label, value, icon }) => (
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100 group hover:border-blue-200 transition-all">
            <div className="flex items-center gap-4">
                <div className="p-3 bg-white rounded-xl shadow-sm group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                    {icon}
                </div>
                <div>
                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">{label}</p>
                    <p className="text-gray-800 font-bold leading-tight">{value || 'Not provided'}</p>
                </div>
            </div>
            <FaChevronRight className="text-gray-200 group-hover:text-blue-300 transition-colors" size={12} />
        </div>
    );

    return (
        <>

            <div className="h-20 bg-white/80 backdrop-blur-md border-b border-gray-100 flex items-center justify-between px-8 sticky top-0 z-40">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                        <FaShieldAlt size={20} />
                    </div>
                    <span className="text-sm font-black text-gray-400 uppercase tracking-widest">Portal Access / <span className="text-gray-900">{user.role === 'faculty' ? 'Teaching Staff' : user.role === 'staff' ? 'Non-Teaching Staff' : user.role}</span></span>
                </div>

                <div className="flex items-center gap-6">
                    <button
                        onClick={() => setShowProfileModal(true)}
                        className="flex items-center gap-3 pl-2 pr-5 py-2 bg-white border border-gray-200 rounded-2xl hover:border-blue-300 hover:shadow-lg hover:shadow-blue-500/5 transition-all group"
                    >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 p-[2px]">
                            <div className="w-full h-full bg-white rounded-[10px] flex items-center justify-center overflow-hidden">
                                {user.profilePicture ? (
                                    <img src={user.profilePicture} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <FaUserCircle className="text-blue-500 w-full h-full p-1" />
                                )}
                            </div>
                        </div>
                        <div className="text-left">
                            <p className="text-xs font-black text-gray-900 group-hover:text-blue-600 transition-colors">{user.name}</p>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{user.role}</p>
                        </div>
                    </button>
                </div>
            </div>

            {/* Profile Modal */}
            {showProfileModal && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 lg:p-10">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => {
                        setShowProfileModal(false);
                        setIsReportingMode(false);
                    }}></div>

                    <div className="relative z-10 bg-white w-full max-w-4xl max-h-full rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        {/* Modal Header */}
                        <div className="p-8 border-b border-gray-100 flex justify-between items-start bg-gradient-to-r from-gray-50 to-white">
                            <div className="flex gap-6 items-center">
                                <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-500 to-blue-700 p-1 shadow-xl shadow-blue-500/20">
                                    <div className="w-full h-full bg-white rounded-2xl flex items-center justify-center overflow-hidden">
                                        {user.profilePicture ? (
                                            <img src={user.profilePicture} alt="" className="w-full h-full object-cover" />
                                        ) : (
                                            <FaUserCircle className="text-blue-500 w-full h-full p-2" />
                                        )}
                                    </div>
                                </div>
                                <div>
                                    <h2 className="text-3xl font-black text-gray-900">{user.name}</h2>
                                    <div className="flex items-center gap-3 mt-2">
                                        <span className="px-3 py-1 bg-blue-100 text-blue-700 text-[10px] font-black uppercase tracking-widest rounded-full">{user.role}</span>
                                        <span className="text-gray-400 text-sm font-medium">{user.email}</span>
                                    </div>
                                </div>
                            </div>
                            <button onClick={() => {
                                setShowProfileModal(false);
                                setIsReportingMode(false);
                            }} className="p-2 hover:bg-white hover:shadow-md rounded-xl transition-all text-gray-400 hover:text-gray-900">
                                <FaTimes size={24} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto p-4 lg:p-8 space-y-8 bg-gray-50/50">
                            {(() => {
                                const EXCLUDE_FIELDS = [
                                    'password', '_id', '__v', 'token', 'profilePicture', 'updatedAt', 'createdAt', 
                                    'role', 'permissions', 'academicHistory', 'auditTrail', 'versionHistory', 'statusTransitions'
                                ];
                                
                                const FIELD_CONFIG = {
                                    // Basic
                                    name: { label: 'Full Name', section: 'Basic Information', icon: <FaUserCircle /> },
                                    email: { label: 'University Email', section: 'Basic Information', icon: <FaShieldAlt /> },
                                    personalEmail: { label: 'Personal Email', section: 'Basic Information', icon: <FaInfoCircle /> },
                                    phoneNumber: { label: 'Phone Number', section: 'Basic Information', icon: <FaUserCircle /> },
                                    dob: { label: 'Date of Birth', section: 'Basic Information', icon: <FaCalendarAlt />, type: 'date' },
                                    gender: { label: 'Gender', section: 'Basic Information', icon: <FaUserCircle /> },
                                    bloodGroup: { label: 'Blood Group', section: 'Basic Information', icon: <FaInfoCircle /> },
                                    idType: { label: 'ID Type', section: 'Basic Information', icon: <FaIdCard /> },
                                    idNumber: { label: 'ID Number', section: 'Basic Information', icon: <FaIdCard /> },
                                    nationalId: { label: 'Govt / National ID', section: 'Basic Information', icon: <FaIdCard /> },
                                    
                                    // Contact
                                    currentAddress: { label: 'Current Address', section: 'Contact Information', icon: <FaInfoCircle /> },
                                    permanentAddress: { label: 'Permanent Address', section: 'Contact Information', icon: <FaInfoCircle /> },
                                    city: { label: 'City', section: 'Contact Information', icon: <FaInfoCircle /> },
                                    state: { label: 'State', section: 'Contact Information', icon: <FaInfoCircle /> },
                                    pincode: { label: 'Pincode', section: 'Contact Information', icon: <FaInfoCircle /> },
                                    alternatePhone: { label: 'Alternate Phone', section: 'Contact Information', icon: <FaInfoCircle /> },
                                    emergencyContact: { label: 'Emergency Contact', section: 'Contact Information', icon: <FaExclamationTriangle /> },
                                    emergencyContactName: { label: 'Emergency Contact Name', section: 'Contact Information', icon: <FaUserCircle /> },

                                    // Academic / Professional (Student)
                                    enrollmentNo: { label: 'Enrollment No', section: 'Academic & Professional', icon: <FaIdCard /> },
                                    studentId: { label: 'Student ID', section: 'Academic & Professional', icon: <FaIdCard /> },
                                    department: { label: 'Department', section: 'Academic & Professional', icon: <FaUniversity /> },
                                    course: { label: 'Course', section: 'Academic & Professional', icon: <FaBook /> },
                                    programs: { label: 'Program', section: 'Academic & Professional', icon: <FaGraduationCap /> },
                                    semester: { label: 'Current Semester', section: 'Academic & Professional', icon: <FaCalendarAlt /> },
                                    year: { label: 'Academic Year', section: 'Academic & Professional', icon: <FaCalendarAlt /> },
                                    division: { label: 'Division', section: 'Academic & Professional', icon: <FaUsers /> },
                                    rollNumber: { label: 'Roll Number', section: 'Academic & Professional', icon: <FaIdCard /> },
                                    admissionYear: { label: 'Admission Date', section: 'Academic & Professional', icon: <FaCalendarAlt />, type: 'date' },
                                    admissionType: { label: 'Admission Type', section: 'Academic & Professional', icon: <FaGraduationCap /> },
                                    studentSpecialization: { label: 'Specialization', section: 'Academic & Professional', icon: <FaBookOpen /> },

                                    // Parent Information
                                    fatherName: { label: "Father's Name", section: 'Family Information', icon: <FaUserCircle /> },
                                    motherName: { label: "Mother's Name", section: 'Family Information', icon: <FaUserCircle /> },
                                    parentPhoneNumber: { label: "Parent Phone", section: 'Family Information', icon: <FaUserCircle /> },
                                    parentAlternatePhone: { label: "Parent Alternate Phone", section: 'Family Information', icon: <FaUserCircle /> },
                                    parentEmail: { label: "Parent Email", section: 'Family Information', icon: <FaInfoCircle /> },

                                    // Professional (Faculty/Staff)
                                    staffId: { label: 'Staff ID', section: 'Academic & Professional', icon: <FaIdCard /> },
                                    facultyPosition: { label: 'Position', section: 'Academic & Professional', icon: <FaUserTie /> },
                                    staffPosition: { label: 'Position', section: 'Academic & Professional', icon: <FaUserTie /> },
                                    staffDepartment: { label: 'Department', section: 'Academic & Professional', icon: <FaUniversity /> },
                                    qualification: { label: 'Qualification', section: 'Professional Details', icon: <FaBookOpen /> },
                                    experience: { label: 'Experience (Years)', section: 'Professional Details', icon: <FaHistory /> },
                                    specialization: { label: 'Specialization', section: 'Professional Details', icon: <FaBookOpen /> },
                                    areaOfExpertise: { label: 'Area of Expertise', section: 'Professional Details', icon: <FaTools /> },
                                    researchArea: { label: 'Research Area', section: 'Professional Details', icon: <FaSearch /> },
                                    joiningDate: { label: 'Joining Date', section: 'Professional Details', icon: <FaCalendarAlt />, type: 'date' },
                                    employmentType: { label: 'Employment Type', section: 'Professional Details', icon: <FaClock /> },
                                    workStatus: { label: 'Work Status', section: 'Professional Details', icon: <FaCheckCircle /> },
                                    officeRoomNumber: { label: 'Office Room', section: 'Professional Details', icon: <FaHome /> },
                                    shiftTiming: { label: 'Shift Timing', section: 'Professional Details', icon: <FaClock /> },

                                    // Hostel
                                    isHostelite: { label: 'Hostel Resident', section: 'Accommodation', icon: <FaBed /> },
                                    hostelName: { label: 'Hostel Name', section: 'Accommodation', icon: <FaBuilding /> },
                                    hostelBlock: { label: 'Block', section: 'Accommodation', icon: <FaBuilding /> },
                                    hostelFloor: { label: 'Floor', section: 'Accommodation', icon: <FaDoorOpen /> },
                                    roomNumber: { label: 'Room Number', section: 'Accommodation', icon: <FaDoorOpen /> },
                                    bedNumber: { label: 'Bed Number', section: 'Accommodation', icon: <FaBed /> },

                                    // Admin & Verification specific
                                    verificationStatus: { label: 'Verification Status', section: 'System Information', icon: <FaCheckCircle /> },
                                    adminId: { label: 'Admin ID', section: 'System Information', icon: <FaIdCard /> },
                                    adminRole: { label: 'Admin Role', section: 'System Information', icon: <FaShieldAlt /> },
                                    adminDepartment: { label: 'Admin Department', section: 'System Information', icon: <FaUniversity /> },
                                };

                                const camelToTitle = (str) => str.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());

                                // Group fields into sections
                                const sections = {};
                                Object.entries(user).forEach(([key, value]) => {
                                    if (EXCLUDE_FIELDS.includes(key) || value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) return;

                                    const config = FIELD_CONFIG[key];
                                    const sectionName = config?.section || 'System Information';
                                    const label = config?.label || camelToTitle(key);
                                    const icon = config?.icon || <FaInfoCircle />;
                                    
                                    let displayValue = '';
                                    if (config?.type === 'date' || (value instanceof Date) || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value))) {
                                        try {
                                            displayValue = new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
                                        } catch {
                                            displayValue = String(value);
                                        }
                                    } else if (typeof value === 'boolean') {
                                        displayValue = value ? 'Yes' : 'No';
                                    } else if (Array.isArray(value)) {
                                        displayValue = value.map(v => typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)).join(', ');
                                    } else if (typeof value === 'object' && value !== null) {
                                        displayValue = JSON.stringify(value);
                                    } else {
                                        displayValue = String(value);
                                    }

                                    if (!sections[sectionName]) sections[sectionName] = [];
                                    sections[sectionName].push({ label, value: displayValue, icon });
                                });

                                // Order sections
                                const order = ['Basic Information', 'Contact Information', 'Family Information', 'Academic & Professional', 'Professional Details', 'Accommodation', 'System Information'];
                                const sortedSectionNames = Object.keys(sections).sort((a, b) => {
                                    const ia = order.indexOf(a);
                                    const ib = order.indexOf(b);
                                    if (ia === -1 && ib === -1) return a.localeCompare(b);
                                    if (ia === -1) return 1;
                                    if (ib === -1) return -1;
                                    return ia - ib;
                                });

                                return (
                                    <>
                                        {sortedSectionNames.map(sectionName => (
                                            <div key={sectionName} className="space-y-4">
                                                <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 px-1">
                                                    <div className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                                                    {sectionName}
                                                </h3>
                                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                                    {sections[sectionName].map((field, idx) => (
                                                        <div key={idx} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm hover:border-blue-200 hover:shadow-md transition-all group">
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-10 h-10 flex items-center justify-center bg-gray-50 text-gray-400 rounded-xl group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                                                                    {field.icon}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1">{field.label}</p>
                                                                    <p className="text-gray-900 font-bold text-sm break-all" title={field.value}>{field.value}</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}

                                        {/* Academic History Dedicated Section (If Available) */}
                                        {user.academicHistory && typeof user.academicHistory === 'object' && Object.keys(user.academicHistory).length > 0 && (
                                            <div className="space-y-4">
                                                <h3 className="text-sm font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 px-1">
                                                    <div className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                                                    Academic History & Prior Qualifications
                                                </h3>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {user.academicHistory.tenth && user.academicHistory.tenth.schoolName && (
                                                        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-1">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-xs font-bold text-blue-900">📖 10th / Secondary</span>
                                                                <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-semibold">{user.academicHistory.tenth.passingYear || 'N/A'}</span>
                                                            </div>
                                                            <p className="text-sm font-bold text-gray-800">{user.academicHistory.tenth.schoolName}</p>
                                                            <p className="text-xs text-gray-500">Board: {user.academicHistory.tenth.board || 'CBSE'} · Score: {user.academicHistory.tenth.percentage || user.academicHistory.tenth.scoreValue}%</p>
                                                        </div>
                                                    )}
                                                    {user.academicHistory.twelfth && user.academicHistory.twelfth.schoolName && (
                                                        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-1">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-xs font-bold text-blue-900">🎓 12th / Higher Secondary</span>
                                                                <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-semibold">{user.academicHistory.twelfth.passingYear || 'N/A'}</span>
                                                            </div>
                                                            <p className="text-sm font-bold text-gray-800">{user.academicHistory.twelfth.schoolName}</p>
                                                            <p className="text-xs text-gray-500">Board: {user.academicHistory.twelfth.board || 'CBSE'} · Score: {user.academicHistory.twelfth.percentage || user.academicHistory.twelfth.scoreValue}%</p>
                                                        </div>
                                                    )}
                                                    {user.academicHistory.diploma && user.academicHistory.diploma.collegeName && (
                                                        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-1">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-xs font-bold text-amber-900">📜 Prior Diploma</span>
                                                                <span className="text-xs bg-amber-50 text-amber-700 px-2 py-0.5 rounded font-semibold">{user.academicHistory.diploma.passingYear || 'N/A'}</span>
                                                            </div>
                                                            <p className="text-sm font-bold text-gray-800">{user.academicHistory.diploma.collegeName}</p>
                                                            <p className="text-xs text-gray-500">Board: {user.academicHistory.diploma.university || 'SBTE'} · Branch: {user.academicHistory.diploma.branch || 'N/A'} · Score: {user.academicHistory.diploma.percentage}%</p>
                                                        </div>
                                                    )}
                                                    {user.academicHistory.undergraduate && user.academicHistory.undergraduate.collegeName && (
                                                        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-1">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-xs font-bold text-purple-900">🏛️ Prior Degree (UG)</span>
                                                                <span className="text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded font-semibold">{user.academicHistory.undergraduate.passingYear || 'N/A'}</span>
                                                            </div>
                                                            <p className="text-sm font-bold text-gray-800">{user.academicHistory.undergraduate.collegeName}</p>
                                                            <p className="text-xs text-gray-500">Degree: {user.academicHistory.undergraduate.degree || 'B.Tech'} · University: {user.academicHistory.undergraduate.university || 'N/A'} · Score: {user.academicHistory.undergraduate.percentage}%</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </>
                                );
                            })()}

                            {/* Password Change Section */}
                            <div className="p-8 bg-blue-50 rounded-3xl border border-blue-100 relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-8 text-blue-200/50 group-hover:scale-110 transition-transform duration-500">
                                    <FaLock size={80} />
                                </div>
                                <div className="relative z-10 flex flex-col gap-6">
                                    <div className="max-w-md">
                                        <h3 className="text-xl font-black text-blue-900 mb-2 flex items-center gap-2">
                                            <FaLock className="text-blue-500" />
                                            Security
                                        </h3>
                                        <p className="text-blue-800 font-medium text-sm leading-relaxed">
                                            Update your account password to ensure your profile is secure.
                                        </p>
                                    </div>

                                    {isChangingPassword ? (
                                        <form onSubmit={handlePasswordChange} className="space-y-4 animate-in slide-in-from-top-4 duration-300 relative z-20">
                                            <div className="relative">
                                                <input
                                                    type={showPasswords.old ? "text" : "password"}
                                                    required
                                                    className="w-full p-4 bg-white border border-blue-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none font-bold text-blue-900 pr-12"
                                                    placeholder="Current Password"
                                                    value={passwordData.oldPassword}
                                                    onChange={(e) => setPasswordData({ ...passwordData, oldPassword: e.target.value })}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => togglePasswordVisibility('old')}
                                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-400 hover:text-blue-600 focus:outline-none"
                                                >
                                                    {showPasswords.old ? <FaEyeSlash size={20} /> : <FaEye size={20} />}
                                                </button>
                                            </div>
                                            <div className="relative">
                                                <input
                                                    type={showPasswords.new ? "text" : "password"}
                                                    required
                                                    className="w-full p-4 bg-white border border-blue-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none font-bold text-blue-900 pr-12"
                                                    placeholder="New Password"
                                                    value={passwordData.newPassword}
                                                    onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => togglePasswordVisibility('new')}
                                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-400 hover:text-blue-600 focus:outline-none"
                                                >
                                                    {showPasswords.new ? <FaEyeSlash size={20} /> : <FaEye size={20} />}
                                                </button>
                                            </div>
                                            <div className="relative">
                                                <input
                                                    type={showPasswords.confirm ? "text" : "password"}
                                                    required
                                                    className="w-full p-4 bg-white border border-blue-200 rounded-2xl focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 outline-none font-bold text-blue-900 pr-12"
                                                    placeholder="Confirm New Password"
                                                    value={passwordData.confirmPassword}
                                                    onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => togglePasswordVisibility('confirm')}
                                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-400 hover:text-blue-600 focus:outline-none"
                                                >
                                                    {showPasswords.confirm ? <FaEyeSlash size={20} /> : <FaEye size={20} />}
                                                </button>
                                            </div>
                                            <div className="flex gap-3">
                                                <button
                                                    type="submit"
                                                    disabled={isSubmittingPassword}
                                                    className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 active:scale-95 disabled:opacity-50"
                                                >
                                                    {isSubmittingPassword ? 'Updating...' : 'Update Password'}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setIsChangingPassword(false)}
                                                    className="px-6 py-4 bg-white border border-blue-200 text-blue-900 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-blue-50 transition-all"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </form>
                                    ) : (
                                        <button
                                            onClick={() => setIsChangingPassword(true)}
                                            className="w-fit px-8 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 active:scale-95 flex items-center gap-3 relative z-20"
                                        >
                                            Change Password
                                            <FaChevronRight size={14} />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {user.role !== 'admin' && (
                                <div className="space-y-6">
                                    <div className="p-8 bg-amber-50 rounded-3xl border border-amber-100 relative overflow-hidden group">
                                        <div className="absolute top-0 right-0 p-8 text-amber-200/50 group-hover:scale-110 transition-transform duration-500">
                                            <FaExclamationTriangle size={80} />
                                        </div>
                                        <div className="relative z-10 flex flex-col gap-6">
                                            <div className="max-w-md">
                                                <h3 className="text-xl font-black text-amber-900 mb-2 flex items-center gap-2">
                                                    <FaExclamationTriangle className="text-amber-500" />
                                                    Update Profile Details
                                                </h3>
                                                <p className="text-amber-800 font-medium text-sm leading-relaxed">
                                                    If you find any discrepancies in your details, please describe what needs to be changed below. The administrator will review your request.
                                                </p>
                                            </div>

                                            {isReportingMode ? (
                                                <div className="space-y-4 animate-in slide-in-from-top-4 duration-300">
                                                    <textarea
                                                        className="w-full p-4 bg-white border border-amber-200 rounded-2xl focus:ring-4 focus:ring-amber-500/10 focus:border-amber-500 outline-none font-bold text-amber-900 min-h-[100px]"
                                                        placeholder="Describe the changes needed (e.g., 'Correct my phone number to 9876543210')"
                                                        value={reportMessage}
                                                        onChange={(e) => setReportMessage(e.target.value)}
                                                    />
                                                    <div className="flex gap-3">
                                                        <button
                                                            onClick={handleReport}
                                                            disabled={reporting}
                                                            className="flex-1 py-4 bg-amber-900 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-amber-950 transition-all shadow-lg shadow-amber-900/10 active:scale-95 disabled:opacity-50"
                                                        >
                                                            {reporting ? 'Sending...' : 'Submit Request'}
                                                        </button>
                                                        <button
                                                            onClick={() => setIsReportingMode(false)}
                                                            className="px-6 py-4 bg-white border border-amber-200 text-amber-900 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-amber-100 transition-all"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => setIsReportingMode(true)}
                                                    className="w-fit px-8 py-4 bg-amber-900 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-amber-950 transition-all shadow-lg shadow-amber-900/10 active:scale-95 flex items-center gap-3"
                                                >
                                                    Request Changes
                                                    <FaChevronRight size={14} />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Request History Section */}
                                    <div className="p-8 bg-white rounded-3xl border border-gray-100 shadow-sm space-y-6">
                                        <h3 className="text-xl font-black text-gray-900 flex items-center gap-2">
                                            <FaHistory className="text-blue-500" />
                                            Request History
                                        </h3>
                                        
                                        {profileRequests.length === 0 ? (
                                            <p className="text-sm text-gray-400 italic">No update requests submitted yet.</p>
                                        ) : (
                                            <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
                                                {profileRequests.map((req) => (
                                                    <div key={req._id} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 space-y-2">
                                                        <div className="flex justify-between items-start gap-4">
                                                            <p className="text-sm font-semibold text-gray-700 leading-relaxed break-words flex-1">
                                                                {req.message}
                                                            </p>
                                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 ${
                                                                req.status === 'Completed' ? 'bg-green-100 text-green-700' :
                                                                req.status === 'In Progress' ? 'bg-blue-100 text-blue-700' :
                                                                req.status === 'Rejected' ? 'bg-red-100 text-red-700' :
                                                                'bg-yellow-100 text-yellow-700'
                                                            }`}>
                                                                {req.status}
                                                            </span>
                                                        </div>
                                                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center text-[10px] text-gray-400 font-bold gap-1 pt-1 border-t border-gray-100/50">
                                                            <span>Submitted on {new Date(req.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                                            {req.adminComment && (
                                                                <span className="text-amber-800 font-semibold italic">
                                                                    Admin note: {req.adminComment}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-8 bg-gray-50 border-t border-gray-100 flex justify-between items-center">
                            <button
                                onClick={logout}
                                className="px-8 py-3 bg-red-50 text-red-600 border border-red-100 rounded-xl font-bold hover:bg-red-100 transition-all flex items-center gap-2"
                            >
                                <FaSignOutAlt />
                                Logout
                            </button>
                            <button onClick={() => {
                                setShowProfileModal(false);
                                setIsReportingMode(false);
                                setIsChangingPassword(false);
                            }} className="px-8 py-3 bg-white border border-gray-200 text-gray-900 rounded-xl font-bold hover:shadow-md transition-all">
                                Close Window
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
};

export default Navbar;
