import { useState } from 'react';
import { FaUserCircle, FaShieldAlt, FaInfoCircle, FaExclamationTriangle, FaTimes, FaCheckCircle, FaChevronRight, FaLock, FaSignOutAlt, FaEye, FaEyeSlash } from 'react-icons/fa';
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
    const [showPasswordSuccess, setShowPasswordSuccess] = useState(false);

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
            // Show custom success banner (bypasses react-toastify issues)
            setShowPasswordSuccess(true);
            setTimeout(() => setShowPasswordSuccess(false), 3000);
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
            await axios.post('http://localhost:5001/api/notifications', {
                title: 'User Profile Discrepancy Reported',
                message: `User ${user.name} (${user.email}) reported: ${reportMessage}`,
                targetRole: 'admin'
            });
            toast.success('Your report has been sent to the administrator');
            setIsReportingMode(false);
            setReportMessage('');
        } catch (error) {
            toast.error('Failed to send report');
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
            {/* Custom password success banner — always visible, no library dependency */}
            {showPasswordSuccess && (
                <div
                    style={{ zIndex: 99999 }}
                    className="fixed top-6 right-6 flex items-center gap-3 bg-green-500 text-white px-6 py-4 rounded-2xl shadow-2xl shadow-green-500/30 animate-bounce-in"
                >
                    <FaCheckCircle size={20} />
                    <span className="font-bold text-sm">Password changed successfully!</span>
                    <button onClick={() => setShowPasswordSuccess(false)} className="ml-2 opacity-70 hover:opacity-100">
                        <FaTimes size={14} />
                    </button>
                </div>
            )}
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
            {showProfileModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 lg:p-10">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => {
                        setShowProfileModal(false);
                        setIsReportingMode(false);
                    }}></div>

                    <div className="relative bg-white w-full max-w-4xl max-h-full rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200">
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
                        <div className="flex-1 overflow-y-auto p-8 space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* Common Fields */}
                                <ProfileItem label="Phone Number" value={user.phoneNumber} icon={<FaUserCircle />} />
                                <ProfileItem label="Personal Email" value={user.personalEmail} icon={<FaInfoCircle />} />
                                <ProfileItem label="Date of Birth" value={user.dob ? new Date(user.dob).toLocaleDateString() : null} icon={<FaUserCircle />} />
                                <ProfileItem label="Gender" value={user.gender} icon={<FaUserCircle />} />
                                <ProfileItem label="Blood Group" value={user.bloodGroup} icon={<FaInfoCircle />} />
                                <ProfileItem label="Current Address" value={`${user.currentAddress || ''}, ${user.city || ''}, ${user.state || ''} ${user.pincode || ''}`} icon={<FaInfoCircle />} />

                                {/* Student Fields */}
                                {user.role === 'student' && (
                                    <>
                                        <ProfileItem label="Enrollment No" value={user.enrollmentNo} icon={<FaInfoCircle />} />
                                        <ProfileItem label="Department" value={user.department} icon={<FaShieldAlt />} />
                                        <ProfileItem label="Course" value={user.course} icon={<FaInfoCircle />} />
                                        <ProfileItem label="Semester/Year" value={`${user.semester || ''} / ${user.year || ''}`} icon={<FaInfoCircle />} />
                                        <ProfileItem label="Father's Name" value={user.fatherName} icon={<FaUserCircle />} />
                                        <ProfileItem label="Mother's Name" value={user.motherName} icon={<FaUserCircle />} />
                                        <ProfileItem label="Emergency Contact" value={user.emergencyContact} icon={<FaInfoCircle />} />
                                        {user.isHostelite && <ProfileItem label="Hostel Details" value={`${user.hostelBlock || ''} - ${user.roomNumber || ''}`} icon={<FaInfoCircle />} />}
                                    </>
                                )}

                                {/* Faculty Fields */}
                                {user.role === 'faculty' && (
                                    <>
                                        <ProfileItem label="Department" value={user.department} icon={<FaShieldAlt />} />
                                        <ProfileItem label="Position" value={user.facultyPosition} icon={<FaShieldAlt />} />
                                        <ProfileItem label="Qualification" value={user.qualification} icon={<FaInfoCircle />} />
                                        <ProfileItem label="Specialization" value={user.specialization} icon={<FaInfoCircle />} />
                                        <ProfileItem label="Experience (Years)" value={user.experience} icon={<FaInfoCircle />} />
                                        <ProfileItem label="Joining Date" value={user.joiningDate ? new Date(user.joiningDate).toLocaleDateString() : null} icon={<FaInfoCircle />} />
                                    </>
                                )}

                                {/* Staff Fields */}
                                {user.role === 'staff' && (
                                    <>
                                        <ProfileItem label="Department" value={user.staffDepartment} icon={<FaShieldAlt />} />
                                        <ProfileItem label="Position" value={user.staffPosition} icon={<FaShieldAlt />} />
                                        <ProfileItem label="Staff Type" value={user.staffType} icon={<FaInfoCircle />} />
                                        <ProfileItem label="Joining Date" value={user.joiningDate ? new Date(user.joiningDate).toLocaleDateString() : null} icon={<FaInfoCircle />} />
                                    </>
                                )}
                            </div>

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
                </div>
            )}
        </>
    );
};

export default Navbar;
