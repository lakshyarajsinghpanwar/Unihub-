import React, { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaEdit, FaSave } from 'react-icons/fa';
import AdminModal from './AdminModal';
import UserFormBasicDetails from './UserForm/UserFormBasicDetails';
import StudentAcademicSection from './UserForm/StudentAcademicSection';
import StudentEducationSection from './UserForm/StudentEducationSection';
import StudentParentAndHostelSection from './UserForm/StudentParentAndHostelSection';
import FacultyFields from './UserForm/FacultyFields';
import StaffFields from './UserForm/StaffFields';
import AdminFields from './UserForm/AdminFields';

const API = `${API_BASE_URL}/api`;

const UserEditModal = ({
    user,
    isOpen,
    onClose,
    onSuccess,
    departments = [],
    hostelTree = []
}) => {
    const [formData, setFormData] = useState({});
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (user) {
            setFormData({
                ...user,
                // Flatten 10th / 12th fields if nested
                tenthSchoolName: user.academicHistory?.tenth?.schoolName || user.tenthSchoolName || '',
                tenthBoard: user.academicHistory?.tenth?.board || user.tenthBoard || '',
                tenthPassingYear: user.academicHistory?.tenth?.passingYear || user.tenthPassingYear || '',
                tenthPercentage: user.academicHistory?.tenth?.percentage || user.tenthPercentage || '',
                tenthScoreType: user.academicHistory?.tenth?.scoreType || user.tenthScoreType || 'Percentage',
                twelfthSchoolName: user.academicHistory?.twelfth?.schoolName || user.twelfthSchoolName || '',
                twelfthBoard: user.academicHistory?.twelfth?.board || user.twelfthBoard || '',
                twelfthPassingYear: user.academicHistory?.twelfth?.passingYear || user.twelfthPassingYear || '',
                twelfthPercentage: user.academicHistory?.twelfth?.percentage || user.twelfthPercentage || '',
                twelfthScoreType: user.academicHistory?.twelfth?.scoreType || user.twelfthScoreType || 'Percentage'
            });
        }
    }, [user]);

    if (!user) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.put(`${API}/users/${user._id}`, formData, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('Member profile updated successfully');
            if (onSuccess) onSuccess(res.data);
            onClose();
        } catch (error) {
            console.error('Update error:', error);
            toast.error(error.response?.data?.message || 'Failed to update user profile');
        } finally {
            setSaving(false);
        }
    };

    const roleBadgeColor = {
        student: 'bg-blue-100 text-blue-800',
        faculty: 'bg-emerald-100 text-emerald-800',
        staff: 'bg-amber-100 text-amber-800',
        admin: 'bg-purple-100 text-purple-800'
    }[user.role] || 'bg-gray-100 text-gray-800';

    return (
        <AdminModal
            isOpen={isOpen}
            onClose={onClose}
            title={`Edit Profile: ${user.name}`}
            subtitle={`Account Identifier: ${user.enrollmentNo || user.staffId || user.adminId || user._id}`}
            category="Member Directory"
            icon={<FaEdit />}
            size="5xl"
            footer={
                <div className="flex items-center justify-between w-full">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        form="edit-member-form"
                        disabled={saving}
                        className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-sm transition disabled:opacity-50"
                    >
                        <FaSave size={12} />
                        <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
                    </button>
                </div>
            }
        >
            <form id="edit-member-form" onSubmit={handleSubmit} className="space-y-6">
                {/* Role & Protection Notice Banner */}
                <div className="bg-gray-50/80 rounded-2xl p-4 border border-gray-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <span className={`px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider ${roleBadgeColor}`}>
                            {user.role.toUpperCase()}
                        </span>
                        <div>
                            <p className="text-xs font-bold text-gray-900">Editing Authoritative Record</p>
                            <p className="text-[11px] text-gray-500 font-medium">
                                Modifications update the university directory and audit trail immediately.
                            </p>
                        </div>
                    </div>
                </div>

                {/* 1. Basic Information (Shared across all roles) */}
                <UserFormBasicDetails
                    formData={formData}
                    setFormData={setFormData}
                    mode="edit"
                />

                {/* 2. Role-Specific Sections */}
                {user.role === 'student' && (
                    <>
                        <StudentAcademicSection
                            formData={formData}
                            setFormData={setFormData}
                            mode="edit"
                            dbDepartments={departments}
                        />
                        <StudentEducationSection
                            formData={formData}
                            setFormData={setFormData}
                            mode="edit"
                        />
                        <StudentParentAndHostelSection
                            formData={formData}
                            setFormData={setFormData}
                            mode="edit"
                            hostelTree={hostelTree}
                        />
                    </>
                )}

                {user.role === 'faculty' && (
                    <FacultyFields
                        formData={formData}
                        setFormData={setFormData}
                        mode="edit"
                        departments={departments}
                    />
                )}

                {user.role === 'staff' && (
                    <StaffFields
                        formData={formData}
                        setFormData={setFormData}
                        mode="edit"
                    />
                )}

                {user.role === 'admin' && (
                    <AdminFields
                        formData={formData}
                        setFormData={setFormData}
                        mode="edit"
                        departments={departments}
                    />
                )}
            </form>
        </AdminModal>
    );
};

export default UserEditModal;
