import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBuilding, FaPlus, FaPaperPlane, FaEdit, FaTrash,
    FaTimes, FaSave, FaSpinner, FaCalendarAlt, FaCheckCircle,
    FaExclamationTriangle, FaClock, FaCheck
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/calendar';

const DEPT_EVENT_TYPES = [
    'Workshop', 'Seminar', 'Industrial Visit', 'Guest Lecture', 'Coding Competition',
    'Hackathon', 'Project Review', 'Department Meeting', 'Faculty Meeting',
    'Department Notice', 'Cultural Event', 'Sports Event', 'Alumni Meet', 'Other'
];

const defaultForm = {
    title: '', description: '', eventCategory: 'Department', eventType: '',
    startDate: '', endDate: '', startTime: '', endTime: '', venue: '',
    priority: 'Medium', visibilityScope: 'Department'
};

const inputStyle = {
    width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8,
    fontSize: 14, color: '#1e293b', outline: 'none', background: '#f8fafc',
    boxSizing: 'border-box', fontFamily: 'inherit'
};
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.4px' };

export default function HODCalendar() {
    const { user } = useAuth();
    const [tab, setTab] = useState('dept');
    const [data, setData] = useState({ myEvents: [], deptPublished: [], semesterPlans: [], academicYears: [] });
    const [loading, setLoading] = useState(true);

    // Selected academic period
    const [selectedYear, setSelectedYear] = useState('2026-2027');
    const [selectedSem, setSelectedSem] = useState('Semester I');

    // Event creation modal state
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(defaultForm);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [submittingSem, setSubmittingSem] = useState(false);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/hod`);
            const d = res.data.data || {};
            setData(d);

            if (d.academicYears && d.academicYears.length > 0) {
                if (!selectedYear || !d.academicYears.some(y => y.label === selectedYear)) {
                    setSelectedYear(d.academicYears[0].label);
                    if (d.academicYears[0].semesters?.length) {
                        setSelectedSem(d.academicYears[0].semesters[0]);
                    }
                }
            }
        } catch (err) {
            toast.error('Failed to load HOD calendar');
        } finally {
            setLoading(false);
        }
    }, [selectedYear]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Current semester plan
    const currentPlan = data.semesterPlans?.find(
        p => p.academicYearLabel === selectedYear && p.semesterName === selectedSem
    ) || { status: 'Draft', academicYearLabel: selectedYear, semesterName: selectedSem };

    const handleSave = async (submitSingle = false) => {
        if (!form.title || !form.startDate) { toast.error('Title and start date required'); return; }
        setSaving(true);
        try {
            const payload = {
                ...form,
                department: user?.department,
                academicYear: selectedYear,
                semester: selectedSem,
                targetSemester: user?.assignedSemester
            };
            let saved;
            if (editingId) {
                const res = await axios.put(`${API}/events/${editingId}`, payload);
                saved = res.data.data;
                toast.success('Event updated');
            } else {
                const res = await axios.post(`${API}/events`, payload);
                saved = res.data.data;
                toast.success('Event added to calendar draft');
            }
            if (submitSingle && saved?._id) {
                await axios.post(`${API}/events/${saved._id}/submit`);
                toast.success('Event submitted for Dean approval');
            }
            setShowForm(false); setForm(defaultForm); setEditingId(null);
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Save failed');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this event?')) return;
        try {
            await axios.delete(`${API}/events/${id}`);
            toast.success('Event deleted');
            fetchData();
        } catch (err) {
            toast.error('Delete failed');
        }
    };

    const handleSubmitSingleEvent = async (id) => {
        try {
            await axios.post(`${API}/events/${id}/submit`);
            toast.success('Event submitted for Dean review');
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Submission failed');
        }
    };

    const handleSubmitCompleteCalendar = async () => {
        if (!window.confirm(`Submit the complete ${user?.department || 'Department'} Academic Calendar for ${selectedYear} • ${selectedSem} to the Dean for review?`)) {
            return;
        }
        setSubmittingSem(true);
        try {
            const res = await axios.post(`${API}/semesters/submit`, {
                academicYear: selectedYear,
                semesterName: selectedSem,
                department: user?.department
            });
            toast.success(res.data.message || 'Academic Calendar submitted for Dean approval!');
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit academic calendar');
        } finally {
            setSubmittingSem(false);
        }
    };

    const StatusBadge = ({ status }) => {
        const m = {
            Draft: ['#f3f4f6', '#6b7280', 'Draft'],
            Pending: ['#fef3c7', '#d97706', 'Pending Review'],
            'Under Review': ['#fef3c7', '#d97706', 'Pending Dean Approval'],
            Approved: ['#d1fae5', '#059669', 'Approved'],
            Published: ['#d1fae5', '#059669', 'Published'],
            Rejected: ['#fee2e2', '#dc2626', 'Rejected'],
            'Changes-Requested': ['#fff1f2', '#be123c', 'Needs Revision']
        };
        const [bg, color, label] = m[status] || m.Draft;
        return (
            <span style={{ background: bg, color, fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20 }}>
                {label}
            </span>
        );
    };

    const allMyEvents = data.myEvents || [];
    const pendingEvents = allMyEvents.filter(e => e.approvalStatus === 'Pending');
    const publishedEvents = (data.deptPublished || []);

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', flexDirection: 'column', gap: 16 }}>
            <FaSpinner style={{ fontSize: 32, color: '#1e3a8a', animation: 'spin 1s linear infinite' }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <span style={{ color: '#64748b', fontSize: 14 }}>Loading Department Calendar...</span>
        </div>
    );

    return (
        <div style={{ fontFamily: 'Inter, sans-serif', color: '#1e293b' }}>
            {/* Page Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <div>
                    <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <FaBuilding style={{ color: '#1e3a8a' }} /> Department Academic Calendar
                    </h1>
                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 13 }}>
                        HOD Portal • {user?.department || 'Computer Science & Engineering'} • Authorized Authority
                    </p>
                </div>
                <button
                    onClick={() => { setShowForm(true); setEditingId(null); setForm(defaultForm); }}
                    style={{
                        background: '#4f46e5', color: 'white', border: 'none', cursor: 'pointer',
                        padding: '10px 18px', borderRadius: 12, fontWeight: 700, fontSize: 13,
                        display: 'flex', alignItems: 'center', gap: 8,
                        boxShadow: '0 2px 8px rgba(79, 70, 229, 0.25)', transition: 'all 0.15s ease'
                    }}
                    className="hover:opacity-90 active:scale-95"
                >
                    <FaPlus size={12} /> Add Calendar Event
                </button>
            </div>

            {/* ─── ACADEMIC CALENDAR WORKFLOW & STATUS BANNER ─── */}
            <div style={{
                background: 'white',
                borderRadius: 16,
                padding: '20px 24px',
                border: '1px solid #e2e8f0',
                marginBottom: 24,
                boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
            }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: '#475569' }}>Academic Year:</span>
                            <select
                                value={selectedYear}
                                onChange={e => setSelectedYear(e.target.value)}
                                style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontWeight: 600, background: '#f8fafc', outline: 'none' }}
                            >
                                {data.academicYears?.length ? data.academicYears.map(y => <option key={y.label} value={y.label}>{y.label}</option>) : <option value="2026-2027">2026-2027</option>}
                            </select>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: '#475569' }}>Semester:</span>
                            <select
                                value={selectedSem}
                                onChange={e => setSelectedSem(e.target.value)}
                                style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, fontWeight: 600, background: '#f8fafc', outline: 'none' }}
                            >
                                <option value="Semester I">Semester I</option>
                                <option value="Semester II">Semester II</option>
                            </select>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 6 }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: '#475569' }}>Calendar Status:</span>
                            <StatusBadge status={currentPlan.status} />
                        </div>
                    </div>

                    {/* Workflow Submit Button */}
                    <div>
                        {['Draft', 'Changes-Requested', 'Rejected'].includes(currentPlan.status) && (
                            <button
                                onClick={handleSubmitCompleteCalendar}
                                disabled={submittingSem}
                                style={{
                                    background: '#1e3a8a',
                                    color: 'white',
                                    border: 'none',
                                    cursor: 'pointer',
                                    padding: '9px 18px',
                                    borderRadius: 10,
                                    fontWeight: 700,
                                    fontSize: 13,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    boxShadow: '0 2px 8px rgba(30, 58, 138, 0.25)'
                                }}
                            >
                                {submittingSem ? <FaSpinner style={{ animation: 'spin 1s linear infinite' }} /> : <FaPaperPlane size={12} />}
                                {currentPlan.status === 'Changes-Requested' ? 'Resubmit Calendar for Dean Approval' : 'Submit Academic Calendar for Dean Approval'}
                            </button>
                        )}
                        {currentPlan.status === 'Under Review' && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#d97706', fontSize: 13, fontWeight: 700, background: '#fef3c7', padding: '8px 14px', borderRadius: 10 }}>
                                <FaClock size={12} /> Under Review with Dean
                            </span>
                        )}
                        {['Approved', 'Published'].includes(currentPlan.status) && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#059669', fontSize: 13, fontWeight: 700, background: '#d1fae5', padding: '8px 14px', borderRadius: 10 }}>
                                <FaCheckCircle size={12} /> Approved Official Calendar
                            </span>
                        )}
                    </div>
                </div>

                {/* Revision Notes Alert from Dean */}
                {currentPlan.status === 'Changes-Requested' && currentPlan.changesRequested && (
                    <div style={{ marginTop: 14, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                        <FaExclamationTriangle style={{ color: '#d97706', marginTop: 2, flexShrink: 0 }} />
                        <div style={{ fontSize: 13, color: '#92400e' }}>
                            <strong>Revisions Requested by Dean:</strong> {currentPlan.changesRequested}
                            <div style={{ marginTop: 4, fontSize: 12, color: '#b45309' }}>
                                Please update the calendar events below and click "Resubmit Calendar for Dean Approval".
                            </div>
                        </div>
                    </div>
                )}

                {/* Rejection Alert from Dean */}
                {currentPlan.status === 'Rejected' && currentPlan.rejectionReason && (
                    <div style={{ marginTop: 14, background: '#fee2e2', border: '1px solid #fecaca', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                        <FaTimes style={{ color: '#dc2626', marginTop: 2, flexShrink: 0 }} />
                        <div style={{ fontSize: 13, color: '#991b1b' }}>
                            <strong>Calendar Submission Rejected:</strong> {currentPlan.rejectionReason}
                        </div>
                    </div>
                )}
            </div>

            {/* Stats Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
                {[
                    { label: 'My Created Events', value: allMyEvents.length, color: '#1e3a8a', bg: '#dde4fb' },
                    { label: 'Pending Dean Review', value: pendingEvents.length, color: '#d97706', bg: '#fef3c7' },
                    { label: 'Published Events', value: publishedEvents.length, color: '#059669', bg: '#d1fae5' },
                    { label: 'Department Total', value: publishedEvents.length + allMyEvents.length, color: '#7c3aed', bg: '#ede9fe' },
                ].map(s => (
                    <div key={s.label} style={{ background: 'white', borderRadius: 14, padding: '16px', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', textAlign: 'center' }}>
                        <div style={{ fontSize: 26, fontWeight: 900, color: s.color }}>{s.value}</div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{s.label}</div>
                    </div>
                ))}
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 4, background: '#f1f5f9', borderRadius: 12, padding: 4, marginBottom: 20, width: 'fit-content' }}>
                {[
                    ['dept', 'Official Department Calendar'],
                    ['my', 'My Draft / Created Events'],
                    ['pending', 'Pending Approval']
                ].map(([k, l]) => (
                    <button
                        key={k}
                        onClick={() => setTab(k)}
                        style={{
                            background: tab === k ? 'white' : 'none', border: 'none', cursor: 'pointer',
                            padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                            color: tab === k ? '#1e3a8a' : '#64748b',
                            boxShadow: tab === k ? '0 1px 4px rgba(0,0,0,0.1)' : 'none'
                        }}
                    >
                        {l}
                    </button>
                ))}
            </div>

            {/* Events List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(tab === 'dept' ? publishedEvents : tab === 'my' ? allMyEvents : pendingEvents).map(e => (
                    <div
                        key={e._id}
                        style={{
                            background: 'white',
                            borderRadius: 12,
                            padding: '14px 18px',
                            border: '1px solid #f1f5f9',
                            borderLeft: '4px solid #1e3a8a',
                            boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
                            display: 'flex',
                            gap: 14,
                            alignItems: 'center'
                        }}
                    >
                        <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', gap: 8, marginBottom: 4, alignItems: 'center' }}>
                                <span style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>{e.title}</span>
                                <StatusBadge status={e.approvalStatus} />
                                {e.isPublished && (
                                    <span style={{ background: '#d1fae5', color: '#059669', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>
                                        Published
                                    </span>
                                )}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                                <strong>{e.eventCategory}</strong> • {e.eventType || 'Event'} • {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                {e.venue && ` • 📍 ${e.venue}`}
                                {e.description && ` • ${e.description}`}
                            </div>
                        </div>

                        {tab !== 'dept' && (
                            <div style={{ display: 'flex', gap: 6 }}>
                                {['Draft', 'Rejected', 'Changes-Requested'].includes(e.approvalStatus) && (
                                    <>
                                        <button
                                            onClick={() => {
                                                setForm({
                                                    title: e.title,
                                                    description: e.description || '',
                                                    eventCategory: e.eventCategory,
                                                    eventType: e.eventType || '',
                                                    startDate: e.startDate?.split('T')[0] || '',
                                                    endDate: e.endDate?.split('T')[0] || '',
                                                    startTime: e.startTime || '',
                                                    endTime: e.endTime || '',
                                                    venue: e.venue || '',
                                                    priority: e.priority || 'Medium',
                                                    visibilityScope: e.visibilityScope || 'Department'
                                                });
                                                setEditingId(e._id);
                                                setShowForm(true);
                                            }}
                                            style={{ background: '#dbeafe', color: '#2563eb', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                            title="Edit Event"
                                        >
                                            <FaEdit size={12} />
                                        </button>
                                        <button
                                            onClick={() => handleSubmitSingleEvent(e._id)}
                                            style={{ background: '#d1fae5', color: '#059669', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                            title="Submit for Dean review"
                                        >
                                            <FaPaperPlane size={12} />
                                        </button>
                                    </>
                                )}
                                <button
                                    onClick={() => handleDelete(e._id)}
                                    style={{ background: '#fee2e2', color: '#dc2626', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                    title="Delete Event"
                                >
                                    <FaTrash size={12} />
                                </button>
                            </div>
                        )}
                    </div>
                ))}

                {(tab === 'dept' ? publishedEvents : tab === 'my' ? allMyEvents : pendingEvents).length === 0 && (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8', fontSize: 13, background: 'white', borderRadius: 12, border: '1px solid #f1f5f9' }}>
                        No events found in this category.
                    </div>
                )}
            </div>

            {/* ─── EVENT CREATE / EDIT MODAL ─── */}
            {showForm && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 540, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ padding: '20px 24px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'white', borderRadius: '20px 20px 0 0' }}>
                            <div style={{ fontWeight: 800, fontSize: 17 }}>
                                {editingId ? 'Edit Department Event' : '📅 Add Event to Academic Calendar'}
                            </div>
                            <button onClick={() => setShowForm(false)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTimes /></button>
                        </div>
                        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div>
                                <label style={labelStyle}>Title *</label>
                                <input value={form.title} onChange={e => setForm(p=>({...p,title:e.target.value}))} placeholder="e.g. Mid-Term Project Evaluation" style={inputStyle} />
                            </div>
                            <div>
                                <label style={labelStyle}>Description</label>
                                <textarea value={form.description} onChange={e => setForm(p=>({...p,description:e.target.value}))} placeholder="Event details and instructions..." style={{...inputStyle, height:75, resize:'vertical'}} />
                            </div>
                            <div>
                                <label style={labelStyle}>Event Type</label>
                                <select value={form.eventType} onChange={e => setForm(p=>({...p,eventType:e.target.value}))} style={inputStyle}>
                                    <option value="">Select event type...</option>
                                    {DEPT_EVENT_TYPES.map(t=><option key={t}>{t}</option>)}
                                </select>
                            </div>
                            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                                <div><label style={labelStyle}>Start Date *</label><input type="date" value={form.startDate} onChange={e=>setForm(p=>({...p,startDate:e.target.value}))} style={inputStyle}/></div>
                                <div><label style={labelStyle}>End Date</label><input type="date" value={form.endDate} onChange={e=>setForm(p=>({...p,endDate:e.target.value}))} style={inputStyle}/></div>
                            </div>
                            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                                <div><label style={labelStyle}>Start Time</label><input type="time" value={form.startTime} onChange={e=>setForm(p=>({...p,startTime:e.target.value}))} style={inputStyle}/></div>
                                <div><label style={labelStyle}>End Time</label><input type="time" value={form.endTime} onChange={e=>setForm(p=>({...p,endTime:e.target.value}))} style={inputStyle}/></div>
                            </div>
                            <div>
                                <label style={labelStyle}>Venue / Location</label>
                                <input value={form.venue} onChange={e=>setForm(p=>({...p,venue:e.target.value}))} placeholder="e.g. Lab 401, Auditorium" style={inputStyle}/>
                            </div>
                            <div style={{display:'flex',gap:10,paddingTop:8}}>
                                <button onClick={()=>handleSave(false)} disabled={saving} style={{flex:1,background:'#f1f5f9',color:'#475569',border:'none',cursor:'pointer',padding:12,borderRadius:10,fontWeight:600,fontSize:13,display:'flex',alignItems:'center',justifyContent:'center',gap:6}}><FaSave/> Save to Draft</button>
                                <button onClick={()=>handleSave(true)} disabled={saving} style={{flex:1,background:'#1e3a8a',color:'white',border:'none',cursor:'pointer',padding:12,borderRadius:10,fontWeight:600,fontSize:13,display:'flex',alignItems:'center',justifyContent:'center',gap:6}}>{saving?<FaSpinner style={{animation:'spin 1s linear infinite'}}/>:<FaPaperPlane/>} Save & Submit</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
