import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FaPlus, FaTrash, FaEdit, FaSlidersH, FaCheckCircle, FaTimesCircle } from 'react-icons/fa';

const DocumentRequirementsConfig = () => {
    const [requirements, setRequirements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingReq, setEditingReq] = useState(null);
    const [showModal, setShowModal] = useState(false);

    const [formState, setFormState] = useState({
        name: '',
        code: '',
        description: '',
        applicableRole: 'student',
        isRequired: true,
        verifierRole: 'Registrar',
        correctionPeriodDays: 7,
        order: 1,
        isActive: true
    });

    const token = localStorage.getItem('token');

    const fetchRequirements = async () => {
        try {
            setLoading(true);
            const res = await axios.get('http://localhost:5001/api/documents/admin/requirements', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setRequirements(res.data);
        } catch (err) {
            console.error('Failed to load document requirements', err);
            toast.error('Failed to load document requirements configuration');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRequirements();
    }, []);

    const handleOpenModal = (req = null) => {
        if (req) {
            setEditingReq(req);
            setFormState({
                name: req.name || '',
                code: req.code || '',
                description: req.description || '',
                applicableRole: req.applicableRole || 'student',
                isRequired: req.isRequired !== undefined ? req.isRequired : true,
                verifierRole: req.verifierRole || 'Registrar',
                correctionPeriodDays: req.correctionPeriodDays || 7,
                order: req.order || 1,
                isActive: req.isActive !== undefined ? req.isActive : true
            });
        } else {
            setEditingReq(null);
            setFormState({
                name: '',
                code: '',
                description: '',
                applicableRole: 'student',
                isRequired: true,
                verifierRole: 'Registrar',
                correctionPeriodDays: 7,
                order: requirements.length + 1,
                isActive: true
            });
        }
        setShowModal(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            if (editingReq) {
                await axios.put(`http://localhost:5001/api/documents/admin/requirements/${editingReq._id}`, formState, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                toast.success('Document requirement updated successfully.');
            } else {
                await axios.post('http://localhost:5001/api/documents/admin/requirements', formState, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                toast.success('New document requirement created.');
            }
            setShowModal(false);
            fetchRequirements();
        } catch (err) {
            console.error('Save failed', err);
            toast.error(err.response?.data?.message || 'Failed to save document requirement');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to remove this document requirement rule?')) return;
        try {
            await axios.delete(`http://localhost:5001/api/documents/admin/requirements/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('Requirement removed.');
            fetchRequirements();
        } catch (err) {
            console.error('Delete failed', err);
            toast.error('Failed to remove requirement');
        }
    };

    return (
        <div className="max-w-6xl mx-auto p-4 md:p-6">
            <ToastContainer />

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 flex items-center gap-3">
                        <span>⚙️</span> Institutional Document Requirements Configuration
                    </h1>
                    <p className="text-gray-500 text-sm mt-1">
                        Configure institutional document checklist templates, verifier role assignments, and correction window policies.
                    </p>
                </div>
                <button
                    onClick={() => handleOpenModal()}
                    className="px-4 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition"
                >
                    <FaPlus /> Add Document Requirement
                </button>
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-600">
                        <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-200">
                            <tr>
                                <th className="py-3.5 px-4">Order</th>
                                <th className="py-3.5 px-4">Document Name / Code</th>
                                <th className="py-3.5 px-4">Target Role</th>
                                <th className="py-3.5 px-4">Mandatory</th>
                                <th className="py-3.5 px-4">Verifier Role</th>
                                <th className="py-3.5 px-4">Correction Window</th>
                                <th className="py-3.5 px-4">Status</th>
                                <th className="py-3.5 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {requirements.length > 0 ? (
                                requirements.map((req) => (
                                    <tr key={req._id} className="hover:bg-gray-50 transition">
                                        <td className="py-3.5 px-4 font-bold text-gray-400">#{req.order}</td>
                                        <td className="py-3.5 px-4">
                                            <div className="font-bold text-gray-900">{req.name}</div>
                                            <div className="text-xs text-gray-400 font-mono">{req.code}</div>
                                        </td>
                                        <td className="py-3.5 px-4 uppercase text-xs font-bold text-primary">
                                            {req.applicableRole}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            {req.isRequired ? (
                                                <span className="px-2 py-0.5 bg-rose-100 text-rose-800 text-xs font-bold rounded">
                                                    Required
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                                                    Optional
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs font-semibold text-gray-700">
                                            {req.verifierRole}
                                        </td>
                                        <td className="py-3.5 px-4 text-xs font-bold text-amber-900">
                                            {req.correctionPeriodDays} Days
                                        </td>
                                        <td className="py-3.5 px-4">
                                            {req.isActive ? (
                                                <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-bold">
                                                    <FaCheckCircle /> Active
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-gray-400 text-xs">
                                                    <FaTimesCircle /> Inactive
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => handleOpenModal(req)}
                                                    className="p-2 text-primary hover:bg-blue-50 rounded-lg transition"
                                                >
                                                    <FaEdit />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(req._id)}
                                                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition"
                                                >
                                                    <FaTrash />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="8" className="text-center py-10 text-gray-400">
                                        No requirements configured.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Configuration Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl border border-gray-100">
                        <div className="flex justify-between items-center pb-3 border-b border-gray-100 mb-4">
                            <h3 className="text-lg font-bold text-gray-900">
                                {editingReq ? 'Edit Document Requirement' : 'Create Document Requirement'}
                            </h3>
                            <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 font-bold">
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSave} className="space-y-4 text-sm">
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">Requirement Name *</label>
                                <input
                                    type="text"
                                    required
                                    className="w-full px-3.5 py-2 border border-gray-200 rounded-xl"
                                    placeholder="e.g. 10th Marksheet"
                                    value={formState.name}
                                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">Code (Unique Identifier) *</label>
                                <input
                                    type="text"
                                    required
                                    disabled={!!editingReq}
                                    className="w-full px-3.5 py-2 border border-gray-200 rounded-xl disabled:bg-gray-100"
                                    placeholder="e.g. tenth_marksheet"
                                    value={formState.code}
                                    onChange={(e) => setFormState({ ...formState, code: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-700 mb-1">Description</label>
                                <textarea
                                    rows="2"
                                    className="w-full px-3.5 py-2 border border-gray-200 rounded-xl"
                                    placeholder="Guidelines on what document or certificate is expected."
                                    value={formState.description}
                                    onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-700 mb-1">Applicable Role</label>
                                    <select
                                        className="w-full px-3.5 py-2 border border-gray-200 rounded-xl bg-white"
                                        value={formState.applicableRole}
                                        onChange={(e) => setFormState({ ...formState, applicableRole: e.target.value })}
                                    >
                                        <option value="student">Student</option>
                                        <option value="faculty">Faculty (Teaching Staff)</option>
                                        <option value="staff">Non-Teaching Staff</option>
                                        <option value="all">All Roles</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-700 mb-1">Verifier Role</label>
                                    <select
                                        className="w-full px-3.5 py-2 border border-gray-200 rounded-xl bg-white"
                                        value={formState.verifierRole}
                                        onChange={(e) => setFormState({ ...formState, verifierRole: e.target.value })}
                                    >
                                        <option value="Registrar">Registrar</option>
                                        <option value="Admin">Super Admin / Admin</option>
                                        <option value="Administrative Officer">Administrative Officer</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-700 mb-1">Correction Window (Days)</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="30"
                                        className="w-full px-3.5 py-2 border border-gray-200 rounded-xl"
                                        value={formState.correctionPeriodDays}
                                        onChange={(e) => setFormState({ ...formState, correctionPeriodDays: Number(e.target.value) })}
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-700 mb-1">Sort Order</label>
                                    <input
                                        type="number"
                                        className="w-full px-3.5 py-2 border border-gray-200 rounded-xl"
                                        value={formState.order}
                                        onChange={(e) => setFormState({ ...formState, order: Number(e.target.value) })}
                                    />
                                </div>
                            </div>

                            <div className="flex gap-6 pt-2">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={formState.isRequired}
                                        onChange={(e) => setFormState({ ...formState, isRequired: e.target.checked })}
                                    />
                                    <span className="text-xs font-bold text-gray-800">Mandatory for Verification</span>
                                </label>

                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={formState.isActive}
                                        onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
                                    />
                                    <span className="text-xs font-bold text-gray-800">Active Rule</span>
                                </label>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-200"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-bold shadow-md"
                                >
                                    Save Rule
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DocumentRequirementsConfig;
