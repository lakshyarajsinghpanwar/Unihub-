import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaPlus, FaTimes, FaBullhorn, FaTrash, FaInfoCircle
} from 'react-icons/fa';
import {
    HOSTEL_API,
    HostelPageHeader,
    HostelEmptyState,
    HostelLoadingState,
    HostelErrorState,
    useAuthConfig,
    inputCls,
    labelCls,
    btnPrimary,
    btnSecondary,
    btnDanger,
    modalBackdrop,
    modalPanel
} from './HostelShared';

const HostelAnnouncements = () => {
    const [announcements, setAnnouncements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    // Modal state
    const [modalOpen, setModalOpen] = useState(false);
    const [title, setTitle] = useState('');
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const config = useAuthConfig();

    const fetchAnnouncements = useCallback(async (isManual = false) => {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const res = await axios.get(`${HOSTEL_API}/announcements`, config);
            setAnnouncements(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load announcements.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchAnnouncements();
    }, [fetchAnnouncements]);

    const handleCreateAnnouncement = async (e) => {
        e.preventDefault();
        const trimmedTitle = title.trim();
        const trimmedMessage = message.trim();

        if (!trimmedTitle || !trimmedMessage) {
            toast.error('Title and message cannot be empty');
            return;
        }

        setSubmitting(true);
        try {
            await axios.post(`${HOSTEL_API}/announcements`, {
                title: trimmedTitle,
                message: trimmedMessage
            }, config);

            toast.success('Announcement published to assigned floors');
            setModalOpen(false);
            setTitle('');
            setMessage('');
            fetchAnnouncements(false);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish announcement');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (announcementId) => {
        if (!window.confirm('Are you sure you want to delete this announcement?')) return;
        try {
            await axios.delete(`${HOSTEL_API}/announcements/${announcementId}`, config);
            toast.success('Announcement removed');
            fetchAnnouncements(false);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete announcement');
        }
    };

    return (
        <div className="space-y-4">
            {/* Compact Header with + New Announcement Button */}
            <HostelPageHeader
                title="Hostel Announcements"
                subtitle="Publish notices to residents within your authorized hostel/floor scope."
                section="Hostel Management"
                actions={
                    <button
                        onClick={() => setModalOpen(true)}
                        className={btnPrimary}
                    >
                        <FaPlus className="text-xs" />
                        <span>New Announcement</span>
                    </button>
                }
                onRefresh={() => fetchAnnouncements(true)}
                refreshing={refreshing}
            />

            {/* Scope Information Callout */}
            <div className="p-3 bg-blue-50/60 rounded-lg border border-blue-100 flex items-start gap-2.5 text-xs text-blue-900">
                <FaInfoCircle className="text-blue-600 mt-0.5 shrink-0" />
                <div>
                    <span className="font-semibold">Scoped Audience: </span>
                    Notices published here are strictly delivered to residents allocated to your assigned floors (Floor 5 &amp; Floor 6). They will appear on their student dashboard.
                </div>
            </div>

            {/* Announcements Table Panel */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                            Published Announcements ({announcements.length})
                        </h2>
                        <p className="text-[11px] text-gray-500">
                            Active circulars and floor-level notices
                        </p>
                    </div>
                </div>

                {loading ? (
                    <HostelLoadingState message="Loading hostel announcements..." />
                ) : error ? (
                    <HostelErrorState message={error} onRetry={() => fetchAnnouncements(true)} />
                ) : announcements.length === 0 ? (
                    <HostelEmptyState
                        icon={<FaBullhorn className="mx-auto text-3xl text-gray-300 mb-2" />}
                        title="No announcements published"
                        message="No notices have been published for your assigned residents. Click '+ New Announcement' to issue a notice."
                    />
                ) : (
                    <div className="divide-y divide-gray-100">
                        {announcements.map((a) => (
                            <div key={a._id} className="p-4 hover:bg-gray-50 transition-colors flex items-start justify-between gap-4">
                                <div className="space-y-1 min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-xs font-bold text-gray-900">{a.title}</h3>
                                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                            Floors {a.floorIds?.length ? a.floorIds.length : 'Assigned'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-600 leading-relaxed whitespace-pre-line">
                                        {a.message}
                                    </p>
                                    <div className="text-[10px] text-gray-400 flex items-center gap-2 pt-0.5">
                                        <span>Published by {a.createdBy?.name || 'Hostel Warden'}</span>
                                        <span>•</span>
                                        <span>{new Date(a.createdAt).toLocaleDateString()} at {new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleDelete(a._id)}
                                    className="text-gray-400 hover:text-rose-600 p-1.5 rounded-md hover:bg-rose-50 transition-colors shrink-0"
                                    title="Delete announcement"
                                    aria-label="Delete announcement"
                                >
                                    <FaTrash size={12} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* New Announcement Modal */}
            {modalOpen && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">
                                    Publish New Announcement
                                </h3>
                                <p className="text-xs text-gray-500">
                                    Deliver a notice to residents on your assigned floors
                                </p>
                            </div>
                            <button
                                onClick={() => setModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600 p-1 rounded-md"
                            >
                                <FaTimes />
                            </button>
                        </div>

                        <form onSubmit={handleCreateAnnouncement} className="p-5 space-y-4">
                            {/* Read-Only Scope Details */}
                            <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200 text-xs">
                                <span className="text-[10px] font-bold text-gray-400 uppercase block mb-1">
                                    Target Audience (Read-Only)
                                </span>
                                <span className="font-semibold text-gray-800">
                                    Assigned floors (Floor 5, Floor 6) and their residents only
                                </span>
                            </div>

                            <div>
                                <label className={labelCls}>Notice Title *</label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="e.g., Washroom Maintenance Schedule / Power Outage"
                                    className={inputCls}
                                    required
                                    maxLength={100}
                                />
                            </div>

                            <div>
                                <label className={labelCls}>Message Details *</label>
                                <textarea
                                    rows={4}
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    placeholder="Type complete notice instructions for resident students..."
                                    className={inputCls}
                                    required
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className={btnSecondary}
                                    disabled={submitting}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className={btnPrimary}
                                    disabled={submitting}
                                >
                                    {submitting ? 'Publishing Notice...' : 'Publish Announcement'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default HostelAnnouncements;
