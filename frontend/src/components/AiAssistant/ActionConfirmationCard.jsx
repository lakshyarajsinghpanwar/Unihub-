import { useState } from 'react';
import API_BASE_URL from '../../config/api.js';
import { FaCheckCircle, FaTimesCircle, FaSpinner, FaShieldAlt } from 'react-icons/fa';
import axios from 'axios';
import { toast } from 'react-toastify';

const ActionConfirmationCard = ({ action, onExecuted, onCancelled }) => {
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState('PENDING'); // 'PENDING' | 'SUCCESS' | 'CANCELLED' | 'ERROR'
    const [resultMessage, setResultMessage] = useState('');

    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };

    const handleConfirm = async () => {
        setLoading(true);
        try {
            const res = await axios.post(`${API_BASE_URL}/api/ai/execute-action`, {
                actionType: action.actionType,
                params: action.summary
            }, authConfig);

            setStatus('SUCCESS');
            setResultMessage(res.data.message || 'Action executed successfully!');
            toast.success(res.data.message || 'Action executed!');
            // Pass full API response so drawer can render a follow-up message bubble
            if (onExecuted) onExecuted(res.data);
        } catch (error) {
            console.error('Action execution failed:', error);
            setStatus('ERROR');
            const errMsg = error.response?.data?.message || 'Action execution failed';
            setResultMessage(errMsg);
            toast.error(errMsg);
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = () => {
        setStatus('CANCELLED');
        toast.info('Action cancelled.');
        // Notify parent so it can clear pendingAction from chat state
        if (onCancelled) onCancelled();
    };

    if (status === 'SUCCESS') {
        return (
            <div className="mt-3 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                    <FaCheckCircle className="text-emerald-600" />
                    <span>Action Completed</span>
                </div>
                <p className="text-xs text-emerald-700 mt-1 font-medium">{resultMessage}</p>
            </div>
        );
    }

    if (status === 'CANCELLED') {
        return (
            <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-500 font-medium">
                Action request was cancelled.
            </div>
        );
    }

    if (status === 'ERROR') {
        return (
            <div className="mt-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
                <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
                    <FaTimesCircle className="text-red-600" />
                    <span>Execution Failed</span>
                </div>
                <p className="text-xs text-red-700 mt-1">{resultMessage}</p>
            </div>
        );
    }

    const { summary } = action;

    return (
        <div className="mt-3 p-4 bg-blue-50/60 border border-blue-200 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between border-b border-blue-100 pb-2 mb-3">
                <div className="flex items-center gap-2 text-blue-900 font-black text-xs uppercase tracking-wider">
                    <FaShieldAlt className="text-blue-600" />
                    <span>Action Confirmation Required</span>
                </div>
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full text-[10px] font-bold">
                    {action.actionType}
                </span>
            </div>

            <div className="space-y-1.5 text-xs text-gray-700 mb-4 bg-white/80 p-3 rounded-xl border border-blue-50">
                {Object.entries(summary || {}).map(([key, val]) => (
                    <div key={key} className="flex justify-between gap-2">
                        <span className="font-semibold text-gray-500 capitalize">{key.replace(/([A-Z])/g, ' $1')}:</span>
                        <span className="font-bold text-gray-800 text-right">{String(val)}</span>
                    </div>
                ))}
            </div>

            <div className="flex items-center gap-2">
                <button
                    onClick={handleConfirm}
                    disabled={loading}
                    className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm shadow-blue-500/20 disabled:opacity-50"
                >
                    {loading ? <FaSpinner className="animate-spin" /> : <FaCheckCircle />}
                    <span>Confirm & Submit</span>
                </button>
                <button
                    onClick={handleCancel}
                    disabled={loading}
                    className="py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition"
                >
                    Cancel
                </button>
            </div>
        </div>
    );
};

export default ActionConfirmationCard;
