import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaPlus, FaEdit, FaTrash, FaTimes, FaSave, FaSpinner
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/calendar';

const CATEGORY_COLORS = {
    University: '#2563eb', Department: '#1e3a8a', Examination: '#dc2626',
    Faculty: '#10b981', Placement: '#f97316', Holiday: '#eab308',
    Hostel: '#ec4899', Transport: '#6366f1', Library: '#0891b2', Finance: '#0d9488', Other: '#6b7280'
};

/* Event types per staff position */
const POSITION_CONFIG = {
    'Examination Officer': {
        color: '#dc2626', bg: '#fee2e2', category: 'Examination', label: 'Examination Officer',
        eventTypes: ['Mid Semester Exam', 'End Semester Exam', 'Practical Exam', 'Viva', 'Re-Examination', 'Supplementary Exam', 'Result Declaration', 'Revaluation Dates', 'Admit Card Distribution', 'Hall Ticket Release', 'Other Exam Activity'],
        autoPublish: false
    },
    'Placement Officer': {
        color: '#f97316', bg: '#ffedd5', category: 'Placement', label: 'Placement Officer',
        eventTypes: ['Placement Drive', 'Company Visit', 'Internship Program', 'Resume Workshop', 'Aptitude Test', 'Mock Interview', 'Career Guidance', 'Recruitment Event', 'Pre-Placement Talk', 'Other'],
        autoPublish: true
    },
    'Hostel Warden': {
        color: '#ec4899', bg: '#fce7f3', category: 'Hostel', label: 'Hostel Warden',
        eventTypes: ['Hostel Meeting', 'Hostel Maintenance', 'Hostel Leave Deadline', 'Mess Notice', 'Hostel Inspection', 'Hostel Activity', 'Curfew Notice', 'Other'],
        autoPublish: true
    },
    'Transport Manager': {
        color: '#6366f1', bg: '#ede9fe', category: 'Transport', label: 'Transport Manager',
        eventTypes: ['Bus Timing Change', 'Holiday Bus Schedule', 'Transport Notice', 'Emergency Transport Update', 'Route Change', 'New Route', 'Other'],
        autoPublish: true
    },
    'Librarian': {
        color: '#0891b2', bg: '#cffafe', category: 'Library', label: 'Librarian',
        eventTypes: ['Book Exhibition', 'Library Week', 'Reading Competition', 'New Book Release', 'Library Workshop', 'Digital Library Training', 'Library Notice', 'Other'],
        autoPublish: true
    },
    'Registrar': {
        color: '#2563eb', bg: '#dbeafe', category: 'University', label: 'Registrar',
        eventTypes: ['Semester Start', 'Semester End', 'Course Registration', 'Orientation', 'Academic Calendar Release', 'University Holiday', 'Convocation', 'Annual Day', 'Cultural Festival', 'Sports Week', 'Vacation', 'Graduation Ceremony', 'Other'],
        autoPublish: false
    },
    'Finance Officer': {
        color: '#0d9488', bg: '#ccfbf1', category: 'Finance', label: 'Finance Officer',
        eventTypes: ['Semester Fee Payment Deadline', 'Instalment Payment Deadline', 'Late Fee Starts', 'Fee Verification Mop-up', 'Scholarship Disbursement', 'Refund Portal Opens', 'Fee Waiver Application Window', 'Financial Aid Deadline', 'Bank Clearance Window', 'Other'],
        autoPublish: true
    }
};

const inputStyle = {
    width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8,
    fontSize: 14, color: '#1e293b', outline: 'none', background: '#f8fafc',
    boxSizing: 'border-box', fontFamily: 'inherit'
};
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.4px' };

const defaultForm = {
    title: '', description: '', eventType: '',
    startDate: '', endDate: '', startTime: '', endTime: '',
    venue: '', priority: 'High', visibilityScope: 'All'
};

export default function StaffPositionCalendar() {
    const { user } = useAuth();
    const position = user?.staffPosition;
    const config = POSITION_CONFIG[position];

    const [events, setEvents] = useState([]);
    const [allEvents, setAllEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(defaultForm);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [tab, setTab] = useState('uni');

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const [mineRes, allRes] = await Promise.all([
                axios.get(`${API}/events/mine`),
                axios.get(`${API}/events/admin?archived=false`)
            ]);
            setEvents(mineRes.data.data || []);
            setAllEvents(allRes.data.data || []);
        } catch (err) {
            toast.error('Failed to load calendar');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    if (!config) return (
        <div style={{ textAlign: 'center', padding: 60, color: '#94a3b8', fontFamily: 'Inter, sans-serif' }}>
            <FaCalendarAlt style={{ fontSize: 48, marginBottom: 16 }} />
            <div style={{ fontSize: 16 }}>Calendar management not configured for your position.</div>
        </div>
    );

    const handleSave = async (submitAfter = false) => {
        if (!form.title || !form.startDate) { toast.error('Title and start date required'); return; }
        setSaving(true);
        try {
            const payload = {
                ...form,
                eventCategory: config.category,
                visibilityScope: config.category === 'Hostel' ? 'Hostel' : config.category === 'Transport' ? 'Transport' : config.category === 'Placement' ? 'Placement-Eligible' : 'All'
            };
            let saved;
            if (editingId) {
                const res = await axios.put(`${API}/events/${editingId}`, payload);
                saved = res.data.data;
                toast.success('Event updated');
            } else {
                const res = await axios.post(`${API}/events`, payload);
                saved = res.data.data;
                toast.success(config.autoPublish ? 'Event published automatically!' : 'Saved as draft');
            }
            if (!config.autoPublish && submitAfter) {
                await axios.post(`${API}/events/${saved._id}/submit`);
                toast.success('Submitted for Dean approval');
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
        try { await axios.delete(`${API}/events/${id}`); toast.success('Deleted'); fetchData(); }
        catch (err) { toast.error('Failed'); }
    };

    const handleSubmit = async (id) => {
        try { await axios.post(`${API}/events/${id}/submit`); toast.success('Submitted for Dean approval'); fetchData(); }
        catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    };

    const StatusBadge = ({ e }) => {
        if (e.isPublished) return <span style={{ background: '#d1fae5', color: '#059669', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>✅ Published</span>;
        const m = { Draft: ['#f3f4f6','#6b7280'], Pending: ['#fef3c7','#d97706'], Approved: ['#d1fae5','#059669'], Rejected: ['#fee2e2','#dc2626'] };
        const [bg, color] = m[e.approvalStatus] || m.Draft;
        return <span style={{ background: bg, color, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>{e.approvalStatus}</span>;
    };

    const myDrafts = events.filter(e => ['Draft', 'Rejected', 'Changes-Requested'].includes(e.approvalStatus));
    const myPending = events.filter(e => e.approvalStatus === 'Pending');
    const myPublished = events.filter(e => e.isPublished);

    return (
        <div style={{ fontFamily: 'Inter, sans-serif', color: '#1e293b' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div>
                    <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: config.color }}>
                        📅 {config.label} Calendar
                    </h1>
                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 14 }}>{user?.name}</p>
                    {config.autoPublish ? (
                        <p style={{ margin: '2px 0 0', color: '#10b981', fontSize: 12 }}>Your events are auto-published — no approval needed.</p>
                    ) : (
                        <p style={{ margin: '2px 0 0', color: '#d97706', fontSize: 12 }}>Events require Dean approval before publishing.</p>
                    )}
                </div>
                <button onClick={() => { setShowForm(true); setEditingId(null); setForm(defaultForm); }}
                    style={{ background: config.color, color: 'white', border: 'none', cursor: 'pointer', padding: '10px 18px', borderRadius: 10, fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
                    <FaPlus /> Create Event
                </button>
            </div>

            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
                {[
                    { label: 'Published Calendar', value: allEvents.filter(e => e.isPublished).length, color: '#2563eb', bg: '#eff6ff' },
                    { label: 'My Drafts', value: myDrafts.length, color: '#6b7280', bg: '#f3f4f6' },
                    { label: 'My Pending', value: myPending.length, color: '#d97706', bg: '#fef3c7' },
                    { label: 'My Published', value: myPublished.length, color: '#059669', bg: '#d1fae5' },
                ].map(s => (
                    <div key={s.label} style={{ background: 'white', borderRadius: 14, padding: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)', textAlign: 'center' }}>
                        <div style={{ fontSize: 28, fontWeight: 900, color: s.color }}>{s.value}</div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{s.label}</div>
                    </div>
                ))}
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 4, background: '#f1f5f9', borderRadius: 12, padding: 4, marginBottom: 20, width: 'fit-content' }}>
                {[['uni', 'Published Calendar'], ['my', 'My Events'], ['drafts', 'Drafts'], ['pending', 'Pending'], ['published', 'Published']].map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)} style={{ background: tab===k?'white':'none', border:'none', cursor:'pointer', padding:'8px 14px', borderRadius:8, fontSize:13, fontWeight:600, color:tab===k?config.color:'#64748b', boxShadow:tab===k?'0 1px 4px rgba(0,0,0,0.1)':'none' }}>{l}</button>
                ))}
            </div>

            {loading ? (
                <div style={{ textAlign: 'center', padding: 40 }}>
                    <FaSpinner style={{ fontSize: 28, color: config.color, animation: 'spin 1s linear infinite' }} />
                    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {tab === 'uni' ? (
                        allEvents.filter(e => e.isPublished).map(e => {
                            const catColor = CATEGORY_COLORS[e.eventCategory] || '#6b7280';
                            return (
                                <div key={e._id} style={{ background: 'white', borderRadius: 12, padding: '14px 18px', border: '1px solid #f1f5f9', borderLeft: `4px solid ${catColor}`, display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                                            {e.title}
                                            <span style={{ fontSize: 10, background: catColor + '15', color: catColor, padding: '2px 8px', borderRadius: 20, fontWeight: 700 }}>
                                                {e.eventCategory}
                                            </span>
                                        </div>
                                        <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                                            {e.eventType} · {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                            {e.startTime && ` · ${e.startTime}`}
                                            {e.venue && ` · ${e.venue}`}
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    ) : (
                        (tab === 'my' ? events : tab === 'drafts' ? myDrafts : tab === 'pending' ? myPending : myPublished).map(e => (
                            <div key={e._id} style={{ background: 'white', borderRadius: 12, padding: '14px 18px', border: '1px solid #f1f5f9', borderLeft: `4px solid ${config.color}`, display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
                                <div style={{ flex: 1 }}>
                                    <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>
                                        {e.title} <StatusBadge e={e} />
                                    </div>
                                    <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
                                        {e.eventType} · {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                        {e.startTime && ` · ${e.startTime}`}
                                        {e.venue && ` · ${e.venue}`}
                                    </div>
                                    {e.rejectionReason && <div style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>❌ {e.rejectionReason}</div>}
                                </div>
                                <div style={{ display: 'flex', gap: 6 }}>
                                    {['Draft', 'Rejected', 'Changes-Requested'].includes(e.approvalStatus) && (
                                        <>
                                            <button onClick={() => { setForm({ title:e.title||'', description:e.description||'', eventType:e.eventType||'', startDate:e.startDate?.split('T')[0]||'', endDate:e.endDate?.split('T')[0]||'', startTime:e.startTime||'', endTime:e.endTime||'', venue:e.venue||'', priority:e.priority||'High', visibilityScope:e.visibilityScope||'All' }); setEditingId(e._id); setShowForm(true); }}
                                                style={{ background:'#dbeafe', color:'#2563eb', border:'none', cursor:'pointer', width:30, height:30, borderRadius:7, display:'flex', alignItems:'center', justifyContent:'center' }}><FaEdit /></button>
                                            {!config.autoPublish && (
                                                <button onClick={() => handleSubmit(e._id)}
                                                    style={{ background:'#d1fae5', color:'#059669', border:'none', cursor:'pointer', padding:'0 10px', height:30, borderRadius:7, fontSize:11, fontWeight:600 }}>Submit</button>
                                            )}
                                        </>
                                    )}
                                    <button onClick={() => handleDelete(e._id)}
                                        style={{ background:'#fee2e2', color:'#dc2626', border:'none', cursor:'pointer', width:30, height:30, borderRadius:7, display:'flex', alignItems:'center', justifyContent:'center' }}><FaTrash /></button>
                                </div>
                            </div>
                        ))
                    )}
                    {tab === 'uni' && allEvents.filter(e => e.isPublished).length === 0 && (
                        <div style={{ textAlign:'center', padding:40, color:'#94a3b8', fontSize:14 }}>No published events in the academic calendar yet.</div>
                    )}
                    {tab !== 'uni' && (tab === 'my' ? events : tab === 'drafts' ? myDrafts : tab === 'pending' ? myPending : myPublished).length === 0 && (
                        <div style={{ textAlign:'center', padding:40, color:'#94a3b8', fontSize:14 }}>No events here.</div>
                    )}
                </div>
            )}

            {/* Form Modal */}
            {showForm && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 520, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ padding: '20px 24px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'white', borderRadius: '20px 20px 0 0' }}>
                            <div>
                                <div style={{ fontWeight: 800, fontSize: 18 }}>{editingId ? 'Edit Event' : `Create ${config.label} Event`}</div>
                                <div style={{ fontSize: 12, color: config.color, marginTop: 2 }}>{config.autoPublish ? '✅ Auto-published' : '⏳ Requires Dean approval'}</div>
                            </div>
                            <button onClick={() => setShowForm(false)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTimes /></button>
                        </div>
                        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div><label style={labelStyle}>Title *</label><input value={form.title} onChange={e=>setForm(p=>({...p,title:e.target.value}))} placeholder="Event title" style={inputStyle}/></div>
                            <div><label style={labelStyle}>Description</label><textarea value={form.description} onChange={e=>setForm(p=>({...p,description:e.target.value}))} placeholder="Details..." style={{...inputStyle,height:72,resize:'vertical'}}/></div>
                            <div>
                                <label style={labelStyle}>Event Type</label>
                                <select value={form.eventType} onChange={e=>setForm(p=>({...p,eventType:e.target.value}))} style={inputStyle}>
                                    <option value="">Select type...</option>
                                    {config.eventTypes.map(t=><option key={t}>{t}</option>)}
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
                            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                                <div><label style={labelStyle}>Venue</label><input value={form.venue} onChange={e=>setForm(p=>({...p,venue:e.target.value}))} placeholder="Location" style={inputStyle}/></div>
                                <div>
                                    <label style={labelStyle}>Priority</label>
                                    <select value={form.priority} onChange={e=>setForm(p=>({...p,priority:e.target.value}))} style={inputStyle}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 10, paddingTop: 8 }}>
                                {config.autoPublish ? (
                                    <button onClick={() => handleSave(false)} disabled={saving} style={{ flex: 1, background: config.color, color: 'white', border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                                        {saving ? <FaSpinner style={{animation:'spin 1s linear infinite'}}/> : <FaSave/>} Save & Auto-Publish
                                    </button>
                                ) : (
                                    <>
                                        <button onClick={() => handleSave(false)} disabled={saving} style={{ flex: 1, background: '#f1f5f9', color: '#475569', border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 600, fontSize: 14 }}>Save Draft</button>
                                        <button onClick={() => handleSave(true)} disabled={saving} style={{ flex: 1, background: config.color, color: 'white', border: 'none', cursor: 'pointer', padding: 12, borderRadius: 10, fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                                            {saving ? <FaSpinner style={{animation:'spin 1s linear infinite'}}/> : null} Save & Submit
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
    );
}
