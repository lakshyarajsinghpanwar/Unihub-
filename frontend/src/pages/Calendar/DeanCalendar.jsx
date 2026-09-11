import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaGavel, FaCheck, FaTimes, FaEye, FaHistory,
    FaSpinner, FaCheckCircle, FaExclamationTriangle,
    FaArrowLeft, FaCalendarAlt, FaBuilding, FaUserTie,
    FaClock, FaRedo, FaUndo
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/calendar';

const CATEGORY_COLORS = {
    University: '#2563eb',
    Department: '#1e3a8a',
    Examination: '#dc2626',
    Faculty: '#10b981',
    Placement: '#f97316',
    Holiday: '#eab308',
    Hostel: '#ec4899',
    Transport: '#6366f1',
    Library: '#0891b2',
    Finance: '#0d9488',
    Other: '#6b7280'
};

export default function DeanCalendar() {
    const { user } = useAuth();

    // View state: 'list' or 'preview'
    const [viewMode, setViewMode] = useState('list');
    const [selectedPlan, setSelectedPlan] = useState(null);
    const [previewEvents, setPreviewEvents] = useState([]);

    // Data lists
    const [data, setData] = useState({ pending: [], published: [], rejected: [], total: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Modal state: { type: 'approve' | 'reject' | 'request', plan }
    const [actionModal, setActionModal] = useState(null);
    const [comment, setComment] = useState('');
    const [processing, setProcessing] = useState(false);

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const deanRes = await axios.get(`${API}/events/dean`);
            setData(deanRes.data.data || { pending: [], published: [], rejected: [], total: 0 });
        } catch (err) {
            console.error('Failed to load Dean calendar approvals:', err);
            setError(err.response?.data?.message || 'Unable to load academic calendar approvals.');
            toast.error('Failed to load academic calendar approvals');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Load preview events for a semester
    const loadPreviewEvents = async (plan) => {
        setLoading(true);
        try {
            const deptQuery = plan.department ? `&department=${encodeURIComponent(plan.department)}` : '';
            const res = await axios.get(`${API}/events/preview?academicYear=${plan.academicYearLabel}&semester=${plan.semesterName}${deptQuery}`);
            setPreviewEvents(res.data.data || []);
            setSelectedPlan(plan);
            setViewMode('preview');
        } catch (err) {
            toast.error('Failed to load calendar events preview');
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async () => {
        if (!actionModal) return;
        setProcessing(true);
        try {
            const { type, plan } = actionModal;
            const endpoints = {
                approve: 'approve',
                reject: 'reject',
                request: 'request-changes'
            };
            const payload = {
                academicYear: plan.academicYearLabel,
                semesterName: plan.semesterName,
                department: plan.department,
                reason: comment.trim(),
                comment: comment.trim()
            };

            await axios.post(`${API}/semesters/${endpoints[type]}`, payload);

            const successMsg = {
                approve: `Academic Calendar for ${plan.department || ''} ${plan.semesterName} approved and published!`,
                reject: `Academic Calendar for ${plan.semesterName} rejected`,
                request: `Revisions requested for ${plan.department || ''} ${plan.semesterName}`
            };

            toast.success(successMsg[type]);
            setActionModal(null);
            setComment('');
            setViewMode('list');
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Operation failed');
        } finally {
            setProcessing(false);
        }
    };

    const StatusBadge = ({ status }) => {
        const map = {
            Draft: { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1', label: 'Draft' },
            'Under Review': { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', label: 'Pending Dean Review' },
            Approved: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0', label: 'Approved' },
            Published: { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0', label: 'Published & Active' },
            Rejected: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', label: 'Rejected' },
            'Changes-Requested': { bg: '#fffbeb', color: '#b45309', border: '#fde68a', label: 'Needs Revision' }
        };
        const s = map[status] || map.Draft;
        return (
            <span style={{
                background: s.bg,
                color: s.color,
                border: `1px solid ${s.border}`,
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 20,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                whiteSpace: 'nowrap'
            }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.color }}></span>
                {s.label}
            </span>
        );
    };

    return (
        <div style={{ fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif', color: '#0f172a', maxWidth: 1400, margin: '0 auto', paddingBottom: 40 }}>
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                .adm-btn {
                    transition: all 0.15s ease;
                    border-radius: 8px;
                    cursor: pointer;
                    font-weight: 600;
                    font-size: 12.5px;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    border: none;
                    line-height: 1;
                }
                .adm-btn:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 2px 5px rgba(0,0,0,0.08);
                }
                .adm-btn:active {
                    transform: translateY(0);
                }
                .approval-row {
                    background: #ffffff;
                    border: 1px solid #e2e8f0;
                    border-radius: 14px;
                    padding: 16px 20px;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.03);
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 20px;
                    transition: border-color 0.2s, box-shadow 0.2s;
                }
                .approval-row:hover {
                    border-color: #cbd5e1;
                    box-shadow: 0 4px 12px rgba(0,0,0,0.04);
                }
                @media (max-width: 960px) {
                    .approval-row {
                        flex-direction: column;
                        align-items: flex-start;
                        gap: 16px;
                    }
                    .approval-right {
                        width: 100%;
                        justify-content: space-between;
                    }
                }
            `}</style>

            {/* ─── LIST VIEW ─── */}
            {viewMode === 'list' && (
                <>
                    {/* Header */}
                    <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                        <div>
                            <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 10, color: '#0f172a', letterSpacing: '-0.3px' }}>
                                <FaGavel style={{ color: '#2563eb' }} /> Academic Calendar Approvals
                            </h1>
                            <p style={{ margin: '3px 0 0', color: '#64748b', fontSize: 13, fontWeight: 500 }}>
                                Dean Office • {user?.name || 'Khushal Patil'} • {user?.department || 'Computer Science & Engineering'}
                            </p>
                        </div>
                        <button
                            onClick={fetchData}
                            className="adm-btn"
                            style={{ background: '#ffffff', color: '#475569', padding: '8px 14px', border: '1px solid #e2e8f0' }}
                            title="Refresh Data"
                        >
                            <FaRedo size={11} /> Refresh
                        </button>
                    </div>

                    {/* Error State */}
                    {error && (
                        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '14px 18px', marginBottom: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#991b1b', fontSize: 13, fontWeight: 600 }}>
                                <FaExclamationTriangle size={16} />
                                {error}
                            </div>
                            <button
                                onClick={fetchData}
                                className="adm-btn"
                                style={{ background: '#dc2626', color: '#ffffff', padding: '6px 12px', fontSize: 12 }}
                            >
                                Retry
                            </button>
                        </div>
                    )}

                    {/* Loading State */}
                    {loading ? (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '35vh', flexDirection: 'column', gap: 12 }}>
                            <FaSpinner style={{ fontSize: 28, color: '#2563eb', animation: 'spin 1s linear infinite' }} />
                            <span style={{ color: '#64748b', fontSize: 13, fontWeight: 500 }}>Loading Academic Calendar approvals...</span>
                        </div>
                    ) : (
                        <>
                            {/* PENDING APPROVALS SECTION */}
                            <div style={{ marginBottom: 28 }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: '#1e293b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                                            Pending Academic Calendars for Review
                                        </h2>
                                        <span style={{ background: '#dbeafe', color: '#1e40af', fontSize: 11, fontWeight: 700, padding: '1px 8px', borderRadius: 12 }}>
                                            {data.pending?.length || 0}
                                        </span>
                                    </div>
                                </div>

                                {data.pending?.length === 0 ? (
                                    <div style={{ textAlign: 'center', padding: '36px 20px', background: '#ffffff', borderRadius: 12, border: '1px dashed #cbd5e1', color: '#64748b' }}>
                                        <FaCheckCircle style={{ fontSize: 28, marginBottom: 8, color: '#059669' }} />
                                        <div style={{ fontSize: 14, fontWeight: 700, color: '#1e293b' }}>All caught up! No pending academic calendars.</div>
                                        <p style={{ margin: '3px 0 0', fontSize: 12, color: '#94a3b8' }}>
                                            Department calendars submitted by HODs will appear here for review and decision.
                                        </p>
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                        {data.pending.map((p, idx) => (
                                            <div key={idx} className="approval-row">
                                                {/* LEFT: Department & Academic Year • Semester */}
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 260 }}>
                                                    <div style={{
                                                        width: 42,
                                                        height: 42,
                                                        borderRadius: 10,
                                                        background: '#eff6ff',
                                                        border: '1px solid #bfdbfe',
                                                        color: '#1d4ed8',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontSize: 18,
                                                        flexShrink: 0
                                                    }}>
                                                        <FaBuilding />
                                                    </div>
                                                    <div>
                                                        <div style={{ fontWeight: 800, fontSize: 15, color: '#0f172a', letterSpacing: '-0.2px' }}>
                                                            {p.department || 'Department Calendar'}
                                                        </div>
                                                        <div style={{ fontSize: 12.5, fontWeight: 600, color: '#64748b', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                                                            <span>{p.academicYearLabel}</span>
                                                            <span style={{ color: '#cbd5e1' }}>•</span>
                                                            <span style={{ color: '#2563eb' }}>{p.semesterName}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* MIDDLE: 3 Data Columns (Submitted By, Submitted On, Events) */}
                                                <div style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 32,
                                                    flex: 1,
                                                    justifyContent: 'flex-start',
                                                    borderLeft: '1px solid #f1f5f9',
                                                    borderRight: '1px solid #f1f5f9',
                                                    padding: '0 24px',
                                                    flexWrap: 'wrap'
                                                }}>
                                                    <div>
                                                        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                                            Submitted By
                                                        </div>
                                                        <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                                                            <FaUserTie size={11} style={{ color: '#64748b' }} />
                                                            <span>{p.submittedByName || 'HOD'}</span>
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                                            Submitted On
                                                        </div>
                                                        <div style={{ fontSize: 13, fontWeight: 600, color: '#475569', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                                                            <FaClock size={11} style={{ color: '#94a3b8' }} />
                                                            <span>{p.submittedAt ? new Date(p.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}</span>
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                                            Events Scheduled
                                                        </div>
                                                        <div style={{ fontSize: 13, fontWeight: 700, color: '#0f172a', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                                                            <FaCalendarAlt size={11} style={{ color: '#2563eb' }} />
                                                            <span>{p.totalEvents} {p.totalEvents === 1 ? 'event' : 'events'}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* RIGHT: Status Badge & Actions */}
                                                <div className="approval-right" style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                                                    <StatusBadge status={p.status} />

                                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                        {/* Review: Icon ONLY */}
                                                        <button
                                                            onClick={() => loadPreviewEvents(p)}
                                                            className="adm-btn"
                                                            title="Review Calendar"
                                                            aria-label="Review Calendar"
                                                            style={{
                                                                background: '#f8fafc',
                                                                color: '#334155',
                                                                border: '1px solid #cbd5e1',
                                                                width: 34,
                                                                height: 34,
                                                                padding: 0
                                                            }}
                                                        >
                                                            <FaEye size={14} />
                                                        </button>

                                                        {/* Approve: Check icon + "Approve" */}
                                                        <button
                                                            onClick={() => setActionModal({ type: 'approve', plan: p })}
                                                            className="adm-btn"
                                                            title="Approve Calendar"
                                                            style={{
                                                                background: '#059669',
                                                                color: '#ffffff',
                                                                padding: '8px 14px',
                                                                height: 34
                                                            }}
                                                        >
                                                            <FaCheck size={11} /> Approve
                                                        </button>

                                                        {/* Send Back: Undo icon + "Send Back" */}
                                                        <button
                                                            onClick={() => setActionModal({ type: 'request', plan: p })}
                                                            className="adm-btn"
                                                            title="Send Back with Revision Notes"
                                                            style={{
                                                                background: '#fef3c7',
                                                                color: '#92400e',
                                                                border: '1px solid #fde68a',
                                                                padding: '8px 13px',
                                                                height: 34
                                                            }}
                                                        >
                                                            <FaUndo size={11} /> Send Back
                                                        </button>

                                                        {/* Reject: Icon ONLY */}
                                                        <button
                                                            onClick={() => setActionModal({ type: 'reject', plan: p })}
                                                            className="adm-btn"
                                                            title="Reject"
                                                            aria-label="Reject"
                                                            style={{
                                                                background: '#fee2e2',
                                                                color: '#dc2626',
                                                                border: '1px solid #fecaca',
                                                                width: 34,
                                                                height: 34,
                                                                padding: 0
                                                            }}
                                                        >
                                                            <FaTimes size={13} />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* PUBLISHED & COMPLETED WORKFLOW HISTORY */}
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: '#1e293b', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                                            Published & Completed Workflow History
                                        </h2>
                                        <span style={{ background: '#f1f5f9', color: '#475569', fontSize: 11, fontWeight: 700, padding: '1px 8px', borderRadius: 12 }}>
                                            {[...(data.published || []), ...(data.rejected || [])].length}
                                        </span>
                                    </div>
                                </div>

                                {[...(data.published || []), ...(data.rejected || [])].length === 0 ? (
                                    <div style={{ color: '#94a3b8', fontSize: 13, textAlign: 'center', padding: '24px 0', background: '#ffffff', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                                        No historical workflow records found.
                                    </div>
                                ) : (
                                    <div style={{
                                        background: '#ffffff',
                                        borderRadius: 12,
                                        border: '1px solid #e2e8f0',
                                        overflow: 'hidden',
                                        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                                    }}>
                                        {/* Table Header */}
                                        <div style={{
                                            display: 'grid',
                                            gridTemplateColumns: '1.6fr 1.3fr 1fr 1.3fr 1.1fr 70px',
                                            padding: '10px 18px',
                                            background: '#f8fafc',
                                            borderBottom: '1px solid #e2e8f0',
                                            fontSize: 11,
                                            fontWeight: 700,
                                            color: '#64748b',
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.5px'
                                        }}>
                                            <div>Department</div>
                                            <div>Academic Period</div>
                                            <div>Status</div>
                                            <div>Decision By</div>
                                            <div>Date</div>
                                            <div style={{ textAlign: 'right' }}>View</div>
                                        </div>

                                        {/* History Rows */}
                                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                                            {[...(data.published || []), ...(data.rejected || [])].map((p, idx) => (
                                                <div
                                                    key={idx}
                                                    style={{
                                                        display: 'grid',
                                                        gridTemplateColumns: '1.6fr 1.3fr 1fr 1.3fr 1.1fr 70px',
                                                        padding: '13px 18px',
                                                        alignItems: 'center',
                                                        borderBottom: idx === ([...(data.published || []), ...(data.rejected || [])].length - 1) ? 'none' : '1px solid #f1f5f9',
                                                        fontSize: 13,
                                                        background: idx % 2 === 0 ? '#ffffff' : '#fafafa'
                                                    }}
                                                >
                                                    {/* Department */}
                                                    <div style={{ fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                                                        <FaBuilding size={12} style={{ color: '#2563eb', flexShrink: 0 }} />
                                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                            {p.department || 'Department Calendar'}
                                                        </span>
                                                    </div>

                                                    {/* Academic Period */}
                                                    <div style={{ color: '#475569', fontWeight: 600 }}>
                                                        <span>{p.academicYearLabel}</span>
                                                        <span style={{ color: '#94a3b8', margin: '0 5px' }}>•</span>
                                                        <span style={{ color: '#0f172a' }}>{p.semesterName}</span>
                                                        <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 6 }}>({p.totalEvents})</span>
                                                    </div>

                                                    {/* Status */}
                                                    <div>
                                                        <StatusBadge status={p.status} />
                                                    </div>

                                                    {/* Decision By */}
                                                    <div style={{ color: '#334155', fontWeight: 500, fontSize: 12.5 }}>
                                                        {p.approvedByName ? `Khushal Patil (Dean)` : (p.status === 'Rejected' ? 'Dean Office' : '—')}
                                                        {p.rejectionReason && (
                                                            <div style={{ fontSize: 11, color: '#dc2626', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                Reason: {p.rejectionReason}
                                                            </div>
                                                        )}
                                                        {p.changesRequested && (
                                                            <div style={{ fontSize: 11, color: '#b45309', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                Notes: {p.changesRequested}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Date */}
                                                    <div style={{ color: '#64748b', fontSize: 12 }}>
                                                        {p.approvedAt ? new Date(p.approvedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) :
                                                         p.submittedAt ? new Date(p.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                                                    </div>

                                                    {/* View */}
                                                    <div style={{ textAlign: 'right' }}>
                                                        <button
                                                            onClick={() => loadPreviewEvents(p)}
                                                            className="adm-btn"
                                                            title="View Details"
                                                            aria-label="View Details"
                                                            style={{
                                                                background: '#ffffff',
                                                                color: '#475569',
                                                                border: '1px solid #cbd5e1',
                                                                width: 30,
                                                                height: 30,
                                                                padding: 0
                                                            }}
                                                        >
                                                            <FaEye size={12} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </>
            )}

            {/* ─── PREVIEW & REVIEW DECISION VIEW ─── */}
            {viewMode === 'preview' && selectedPlan && (
                <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <button
                                onClick={() => setViewMode('list')}
                                className="adm-btn"
                                style={{ background: '#ffffff', border: '1px solid #cbd5e1', color: '#475569', width: 36, height: 36, padding: 0 }}
                                title="Back to Approvals List"
                            >
                                <FaArrowLeft />
                            </button>
                            <div>
                                <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: '#0f172a' }}>
                                    Academic Calendar: {selectedPlan.department || 'Department'} • {selectedPlan.academicYearLabel} • {selectedPlan.semesterName}
                                </h2>
                                <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: 12.5 }}>
                                    Submitted by {selectedPlan.submittedByName || 'HOD'} • Status: <StatusBadge status={selectedPlan.status} />
                                </p>
                            </div>
                        </div>

                        {selectedPlan.status === 'Under Review' && (
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                    onClick={() => setActionModal({ type: 'approve', plan: selectedPlan })}
                                    className="adm-btn"
                                    style={{ background: '#059669', color: '#ffffff', padding: '9px 16px' }}
                                >
                                    <FaCheck /> Approve & Publish
                                </button>
                                <button
                                    onClick={() => setActionModal({ type: 'request', plan: selectedPlan })}
                                    className="adm-btn"
                                    style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '9px 15px' }}
                                >
                                    <FaUndo size={11} /> Send Back
                                </button>
                                <button
                                    onClick={() => setActionModal({ type: 'reject', plan: selectedPlan })}
                                    className="adm-btn"
                                    style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', padding: '9px 14px' }}
                                >
                                    <FaTimes /> Reject
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Preview Events details list */}
                    <div style={{ background: '#ffffff', borderRadius: 14, padding: 20, boxShadow: '0 1px 3px rgba(0,0,0,0.03)', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.4px', color: '#1e293b' }}>
                                Scheduled Events Timeline ({previewEvents.length} events)
                            </h3>
                        </div>

                        {previewEvents.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: 36, color: '#94a3b8', fontSize: 13 }}>
                                No events scheduled in this academic calendar.
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                {previewEvents.map((e) => {
                                    const cColor = CATEGORY_COLORS[e.eventCategory] || '#6b7280';
                                    return (
                                        <div
                                            key={e._id}
                                            style={{
                                                display: 'flex',
                                                padding: '11px 16px',
                                                background: '#f8fafc',
                                                borderLeft: `4px solid ${cColor}`,
                                                borderRadius: '0 8px 8px 0',
                                                alignItems: 'center',
                                                gap: 14
                                            }}
                                        >
                                            <div style={{ background: cColor + '18', color: cColor, fontWeight: 800, fontSize: 11.5, padding: '5px 10px', borderRadius: 6, minWidth: 76, textAlign: 'center' }}>
                                                {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a' }}>{e.title}</div>
                                                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                                                    <span style={{ fontWeight: 600, color: cColor }}>{e.eventCategory}</span>
                                                    {e.eventType && ` • ${e.eventType}`}
                                                    {e.venue && ` • 📍 ${e.venue}`}
                                                    {e.description && ` • ${e.description}`}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ─── ACTION CONFIRMATION / REASON MODAL ─── */}
            {actionModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(3px)' }}>
                    <div style={{ background: '#ffffff', borderRadius: 16, width: '100%', maxWidth: 460, padding: 24, boxShadow: '0 20px 40px rgba(0,0,0,0.2)', border: '1px solid #e2e8f0' }}>
                        <div style={{ marginBottom: 14 }}>
                            <h3 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 800, color: '#0f172a' }}>
                                {actionModal.type === 'approve' && '✅ Approve Academic Calendar'}
                                {actionModal.type === 'reject' && '❌ Reject Academic Calendar'}
                                {actionModal.type === 'request' && '🔄 Send Back for Revision'}
                            </h3>
                            <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
                                {actionModal.plan.department || 'Department'} • {actionModal.plan.academicYearLabel} • {actionModal.plan.semesterName}
                            </p>
                        </div>

                        {actionModal.type === 'approve' ? (
                            <div style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '11px 13px', borderRadius: 8, fontSize: 12.5, marginBottom: 14, lineHeight: 1.5 }}>
                                <strong>Publication Notice:</strong> Approving this calendar will make all scheduled events visible to faculty, students, and staff as the official calendar.
                            </div>
                        ) : (
                            <div style={{ background: '#fffbeb', color: '#92400e', border: '1px solid #fde68a', padding: '11px 13px', borderRadius: 8, fontSize: 12.5, marginBottom: 14, lineHeight: 1.5 }}>
                                {actionModal.type === 'request'
                                    ? 'Specify revision instructions for the HOD so they can update and resubmit the calendar.'
                                    : 'Please provide a clear justification for rejecting this academic calendar submission.'}
                            </div>
                        )}

                        <div style={{ marginBottom: 16 }}>
                            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>
                                {actionModal.type === 'approve' ? 'Comments (Optional)' : 'Instructions / Reason *'}
                            </label>
                            <textarea
                                value={comment}
                                onChange={e => setComment(e.target.value)}
                                placeholder={actionModal.type === 'approve' ? 'Optional remarks for HOD...' : 'Enter mandatory explanation...'}
                                style={{ width: '100%', padding: '9px 12px', border: '1.5px solid #cbd5e1', borderRadius: 8, fontSize: 13, outline: 'none', height: 85, resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' }}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: 10 }}>
                            <button
                                onClick={() => { setActionModal(null); setComment(''); }}
                                className="adm-btn"
                                style={{ flex: 1, background: '#f1f5f9', color: '#475569', padding: 10 }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAction}
                                disabled={processing || (actionModal.type !== 'approve' && !comment.trim())}
                                className="adm-btn"
                                style={{
                                    flex: 1, padding: 10, color: '#ffffff',
                                    background: actionModal.type === 'approve' ? '#059669' : actionModal.type === 'reject' ? '#dc2626' : '#d97706',
                                    opacity: (actionModal.type !== 'approve' && !comment.trim()) ? 0.6 : 1
                                }}
                            >
                                {processing ? <FaSpinner style={{ animation: 'spin 1s linear infinite' }} /> : null}
                                Confirm Action
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
