import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaGavel, FaCheck, FaTimes, FaEye, FaChartBar, FaHistory,
    FaClipboardList, FaGlobe, FaSpinner, FaClock, FaCheckCircle,
    FaExclamationTriangle, FaTimesCircle, FaArrowLeft, FaCalendarAlt
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/calendar';

const CATEGORY_COLORS = {
    University: '#2563eb', Department: '#1e3a8a', Examination: '#dc2626',
    Faculty: '#10b981', Placement: '#f97316', Holiday: '#eab308',
    Hostel: '#ec4899', Transport: '#6366f1', Library: '#0891b2', Finance: '#0d9488', Other: '#6b7280'
};

export default function DeanCalendar() {
    const { user } = useAuth();
    
    // View state
    const [viewMode, setViewMode] = useState('list'); // list | preview
    const [selectedPlan, setSelectedPlan] = useState(null); // semester object
    const [previewEvents, setPreviewEvents] = useState([]);

    // Data lists
    const [data, setData] = useState({ pending: [], published: [], rejected: [], total: 0 });
    const [loading, setLoading] = useState(true);
    const [actionModal, setActionModal] = useState(null); // { type: 'approve'|'reject'|'request', plan }
    const [comment, setComment] = useState('');
    const [processing, setProcessing] = useState(false);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const deanRes = await axios.get(`${API}/events/dean`);
            setData(deanRes.data.data || { pending: [], published: [], rejected: [], total: 0 });
        } catch (err) {
            toast.error('Failed to load Dean dashboard data');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Load preview events
    const loadPreviewEvents = async (plan) => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/preview?academicYear=${plan.academicYearLabel}&semester=${plan.semesterName}`);
            setPreviewEvents(res.data.data || []);
            setSelectedPlan(plan);
            setViewMode('preview');
        } catch (err) {
            toast.error('Failed to load events preview');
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
                reason: comment,
                comment: comment
            };

            await axios.post(`${API}/semesters/${endpoints[type]}`, payload);

            const successMsg = {
                approve: `Semester ${plan.semesterName} approved and published!`,
                reject: `Semester ${plan.semesterName} rejected`,
                request: `Changes requested for ${plan.semesterName}`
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
            Draft: { bg: '#f3f4f6', color: '#6b7280' },
            'Under Review': { bg: '#fffbeb', color: '#d97706' },
            Published: { bg: '#d1fae5', color: '#065f46' },
            Rejected: { bg: '#fee2e2', color: '#dc2626' },
            'Changes-Requested': { bg: '#fff1f2', color: '#be123c' }
        };
        const s = map[status] || map.Draft;
        return <span style={{ background: s.bg, color: s.color, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>{status}</span>;
    };

    if (loading && viewMode === 'list') {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', flexDirection: 'column', gap: 16 }}>
                <FaSpinner style={{ fontSize: 32, color: '#7c3aed', animation: 'spin 1s linear infinite' }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                <span style={{ color: '#64748b', fontSize: 14 }}>Loading Dean approvals board...</span>
            </div>
        );
    }

    return (
        <div style={{ fontFamily: 'Inter, sans-serif', color: '#1e293b' }}>
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                .action-btn { transition: all 0.2s; border-radius: 8px; cursor: pointer; border: none; font-weight: 600; font-size: 13px; display: inline-flex; align-items: center; gap: 6px; }
                .action-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 6px rgba(0,0,0,0.08); }
            `}</style>

            {viewMode === 'list' && (
                <>
                    {/* Header */}
                    <div style={{ marginBottom: 24 }}>
                        <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
                            <FaGavel style={{ color: '#7c3aed' }} /> Semester Plan Approvals
                        </h1>
                        <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 14 }}>Dean Office · {user?.name}</p>
                    </div>

                    {/* Pending Approvals */}
                    <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, color: '#1e293b' }}>Pending Semesters for Review</h2>
                    
                    {data.pending?.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '60px 0', background: 'white', borderRadius: 16, border: '1.5px dashed #cbd5e1', color: '#64748b' }}>
                            <FaCheckCircle style={{ fontSize: 40, marginBottom: 12, color: '#059669' }} />
                            <div style={{ fontSize: 15, fontWeight: 600 }}>All caught up! No pending semester calendars.</div>
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                            {data.pending.map((p, idx) => (
                                <div key={idx} style={{ background: 'white', borderRadius: 16, border: '1px solid #f1f5f9', padding: 22, boxShadow: '0 4px 12px rgba(0,0,0,0.04)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                            <span style={{ fontWeight: 800, fontSize: 17, color: '#1e293b' }}>{p.academicYearLabel}</span>
                                            <StatusBadge status={p.status} />
                                        </div>
                                        <h3 style={{ margin: '0 0 14px', fontSize: 20, fontWeight: 800, color: '#7c3aed' }}>{p.semesterName}</h3>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, color: '#64748b' }}>
                                            <div>🗓️ <strong>Events Scheduled:</strong> {p.totalEvents} events</div>
                                            {p.submittedAt && (
                                                <div>📥 <strong>Submitted On:</strong> {new Date(p.submittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => loadPreviewEvents(p)}
                                        className="action-btn"
                                        style={{ background: '#7c3aed', color: 'white', padding: '10px 16px', marginTop: 20, justifyContent: 'center', boxShadow: '0 4px 12px rgba(124,58,237,0.2)' }}
                                    >
                                        <FaEye /> Preview & Review Semester
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Historical Status Section */}
                    <h2 style={{ fontSize: 18, fontWeight: 700, marginTop: 32, marginBottom: 16, color: '#1e293b' }}>Published & Rejected Semesters</h2>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {[...(data.published || []), ...(data.rejected || [])].map((p, idx) => (
                            <div key={idx} style={{ background: 'white', borderRadius: 12, padding: '16px 20px', border: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 1px 4px rgba(0,0,0,0.02)' }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <span style={{ fontWeight: 700, fontSize: 15, color: '#1e293b' }}>{p.academicYearLabel} · {p.semesterName}</span>
                                        <StatusBadge status={p.status} />
                                        <span style={{ fontSize: 12, color: '#94a3b8' }}>({p.totalEvents} events)</span>
                                    </div>
                                    {p.rejectionReason && (
                                        <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>Reason: {p.rejectionReason}</div>
                                    )}
                                    {p.changesRequested && (
                                        <div style={{ fontSize: 12, color: '#b45309', marginTop: 4 }}>Comment: {p.changesRequested}</div>
                                    )}
                                </div>
                                <button
                                    onClick={() => loadPreviewEvents(p)}
                                    className="action-btn"
                                    style={{ background: '#f1f5f9', color: '#475569', padding: '8px 14px' }}
                                >
                                    View Details
                                </button>
                            </div>
                        ))}
                        {[...(data.published || []), ...(data.rejected || [])].length === 0 && (
                            <div style={{ color: '#94a3b8', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>No history records.</div>
                        )}
                    </div>
                </>
            )}

            {/* ─── PREVIEW & REVIEW DECISION VIEW ─── */}
            {viewMode === 'preview' && selectedPlan && (
                <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <button onClick={() => setViewMode('list')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#475569' }}><FaArrowLeft /></button>
                            <div>
                                <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Reviewing Semester Calendar: {selectedPlan.academicYearLabel} · {selectedPlan.semesterName}</h2>
                                <p style={{ margin: '2px 0 0', color: '#64748b', fontSize: 13 }}>Please review all planned events below before making a decision.</p>
                            </div>
                        </div>
                        {selectedPlan.status === 'Under Review' && (
                            <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                    onClick={() => setActionModal({ type: 'approve', plan: selectedPlan })}
                                    className="action-btn"
                                    style={{ background: '#059669', color: 'white', padding: '9px 16px', boxShadow: '0 4px 12px rgba(5,150,105,0.2)' }}
                                >
                                    <FaCheck /> Approve & Publish Semester
                                </button>
                                <button
                                    onClick={() => setActionModal({ type: 'reject', plan: selectedPlan })}
                                    className="action-btn"
                                    style={{ background: '#dc2626', color: 'white', padding: '9px 16px', boxShadow: '0 4px 12px rgba(220,38,38,0.2)' }}
                                >
                                    <FaTimes /> Reject
                                </button>
                                <button
                                    onClick={() => setActionModal({ type: 'request', plan: selectedPlan })}
                                    className="action-btn"
                                    style={{ background: '#d97706', color: 'white', padding: '9px 16px', boxShadow: '0 4px 12px rgba(217,119,6,0.2)' }}
                                >
                                    Request Changes
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Preview Events details list */}
                    <div style={{ background: 'white', borderRadius: 16, padding: 24, boxShadow: '0 4px 12px rgba(0,0,0,0.03)', border: '1px solid #f1f5f9' }}>
                        <h3 style={{ margin: '0 0 16px', fontSize: 15, fontWeight: 700 }}>Semester Timeline ({previewEvents.length} events)</h3>
                        
                        {previewEvents.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>No events in this plan.</div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {previewEvents.map((e, idx) => {
                                    const cColor = CATEGORY_COLORS[e.eventCategory] || '#6b7280';
                                    return (
                                        <div key={e._id} style={{ display: 'flex', padding: '12px 14px', background: '#f8fafc', borderLeft: `4px solid ${cColor}`, borderRadius: '0 10px 10px 0', alignItems: 'center', gap: 14 }}>
                                            <div style={{ background: cColor + '20', color: cColor, fontWeight: 800, fontSize: 12, padding: '6px 12px', borderRadius: 8, minWidth: 70, textAlign: 'center' }}>
                                                {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>{e.title}</div>
                                                <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                                                    {e.eventType} {e.venue && `· 📍 ${e.venue}`}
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

            {/* ─── ACTION COMMENT MODAL ─── */}
            {actionModal && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 440, padding: 28, boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ marginBottom: 20 }}>
                            <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800 }}>
                                {actionModal.type === 'approve' && '✅ Approve & Publish Calendar'}
                                {actionModal.type === 'reject' && '❌ Reject Semester Calendar'}
                                {actionModal.type === 'request' && '🔄 Request Calendar Modifications'}
                            </h3>
                            <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>For {actionModal.plan.academicYearLabel} · {actionModal.plan.semesterName}</p>
                        </div>

                        {actionModal.type === 'approve' && (
                            <div style={{ background: '#ecfdf5', color: '#047857', padding: '12px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16, fontWeight: 500 }}>
                                Warning: Approving this semester plan will immediately publish the calendar, making all events visible to the entire university.
                            </div>
                        )}

                        <div style={{ marginBottom: 20 }}>
                            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
                                {actionModal.type === 'approve' ? 'Comments (Optional)' : 'Description / Reason *'}
                            </label>
                            <textarea
                                value={comment}
                                onChange={e => setComment(e.target.value)}
                                placeholder="Write your notes here..."
                                style={{ width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 13, outline: 'none', height: 90, resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' }}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: 10 }}>
                            <button onClick={() => { setActionModal(null); setComment(''); }} style={{ flex: 1, background: '#f1f5f9', color: '#475569', border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 600 }}>Cancel</button>
                            <button
                                onClick={handleAction}
                                disabled={processing || (actionModal.type !== 'approve' && !comment)}
                                style={{
                                    flex: 1, border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 700, color: 'white',
                                    background: actionModal.type === 'approve' ? '#059669' : actionModal.type === 'reject' ? '#dc2626' : '#d97706',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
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
