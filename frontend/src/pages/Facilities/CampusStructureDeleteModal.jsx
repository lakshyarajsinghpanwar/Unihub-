import { useState } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaExclamationTriangle, FaTrash, FaBuilding, FaLayerGroup,
    FaDoorOpen, FaShieldAlt
} from 'react-icons/fa';
import AdminModal from '../../components/Admin/AdminModal';

const API = import.meta.env.VITE_API_URL || `${API_BASE_URL}/api`;

const CampusStructureDeleteModal = ({ building, onClose, onSuccess }) => {
    const [confirmCode, setConfirmCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [conflicts, setConflicts] = useState(null);

    if (!building) return null;

    const handleDelete = async () => {
        if (confirmCode.trim().toUpperCase() !== building.code.toUpperCase()) {
            toast.error(`Please enter building code "${building.code}" to confirm deletion`);
            return;
        }

        setLoading(true);
        setConflicts(null);
        try {
            const res = await axios.delete(`${API}/facilities/buildings/${building._id}/structure`);
            toast.success(res.data.message || `Building "${building.name}" structure deleted successfully`);
            onSuccess();
            onClose();
        } catch (err) {
            const errData = err.response?.data;
            if (errData?.conflicts && errData.conflicts.length > 0) {
                setConflicts(errData.conflicts);
                toast.error(errData.message || 'Cannot delete structure due to active dependencies');
            } else {
                toast.error(errData?.message || 'Failed to delete building structure');
            }
        } finally {
            setLoading(false);
        }
    };

    const isConfirmed = confirmCode.trim().toUpperCase() === building.code.toUpperCase();

    return (
        <AdminModal
            isOpen={!!building}
            onClose={onClose}
            title="Remove Building Structure"
            subtitle="Destructive removal of facility hierarchy and room spaces"
            category="Campus Facilities"
            icon={<FaExclamationTriangle className="text-rose-600" />}
            size="lg"
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-xl text-xs font-bold transition"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleDelete}
                        disabled={!isConfirmed || loading}
                        className="flex items-center gap-1.5 px-5 py-2.5 bg-rose-600 text-white font-bold rounded-xl text-xs shadow-sm hover:bg-rose-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <FaTrash size={12} />
                        <span>{loading ? 'Removing Structure...' : 'Confirm Bulk Deletion'}</span>
                    </button>
                </>
            }
        >
            <div className="space-y-4">
                {/* Target Building Summary Card */}
                <div className="p-4 bg-gray-50/80 rounded-2xl border border-gray-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Target Building</p>
                            <h3 className="text-base font-black text-gray-900">{building.name}</h3>
                        </div>
                        <span className="px-2.5 py-1 bg-blue-50 text-blue-800 border border-blue-100 text-xs font-mono font-bold rounded-lg uppercase">
                            Code: {building.code}
                        </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-200/60 text-center">
                        <div className="p-2 bg-white rounded-xl border border-gray-100">
                            <div className="flex items-center justify-center gap-1 text-gray-500 text-[11px] font-bold mb-0.5">
                                <FaBuilding size={11} /> Building
                            </div>
                            <span className="text-sm font-black text-gray-900">1</span>
                        </div>
                        <div className="p-2 bg-white rounded-xl border border-gray-100">
                            <div className="flex items-center justify-center gap-1 text-gray-500 text-[11px] font-bold mb-0.5">
                                <FaLayerGroup size={11} /> Floors
                            </div>
                            <span className="text-sm font-black text-gray-900">{building.floorsCount || 0}</span>
                        </div>
                        <div className="p-2 bg-white rounded-xl border border-gray-100">
                            <div className="flex items-center justify-center gap-1 text-gray-500 text-[11px] font-bold mb-0.5">
                                <FaDoorOpen size={11} /> Rooms
                            </div>
                            <span className="text-sm font-black text-gray-900">{building.roomsCount || 0}</span>
                        </div>
                    </div>
                </div>

                {/* Conflict / Active Dependency Warning */}
                {conflicts && conflicts.length > 0 && (
                    <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl space-y-2 text-xs">
                        <div className="flex items-center gap-2 text-rose-800 font-black">
                            <FaShieldAlt /> Active Dependencies Prevent Deletion ({conflicts.length})
                        </div>
                        <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1 font-medium text-rose-700">
                            {conflicts.map((c, i) => (
                                <div key={i} className="p-2 bg-white rounded-lg border border-rose-100">
                                    <span className="font-bold uppercase mr-1">[{c.type}]</span>
                                    {c.detail}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Confirmation Input */}
                <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-gray-700">
                        Type building code <span className="font-mono text-rose-700 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">{building.code}</span> to confirm:
                    </label>
                    <input
                        type="text"
                        placeholder={`Type "${building.code}" here`}
                        value={confirmCode}
                        onChange={(e) => setConfirmCode(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-300 rounded-xl text-xs font-mono uppercase focus:bg-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition"
                    />
                </div>
            </div>
        </AdminModal>
    );
};

export default CampusStructureDeleteModal;
