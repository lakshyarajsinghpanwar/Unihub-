import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBookOpen, FaPlus, FaEdit, FaTrash, FaTimes, FaSave, FaSpinner, FaCalendarAlt
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = 'http://localhost:5001/api/calendar';

const FACULTY_EVENT_TYPES = [
    'Assignment Deadline', 'Internal Test', 'Quiz', 'Practical Session', 'Viva Schedule',
    'Presentation Date', 'Lab Submission Deadline', 'Project Review', 'Manual Submission Deadline',
    'Consultation Hours', 'Classroom Activity', 'Extra Lecture', 'Other'
];

const inputStyle = {
    width: '100%', padding: '10px 12px', border: '1.5px solid #e2e8f0', borderRadius: 8,
    fontSize: 14, color: '#1e293b', outline: 'none', background: '#f8fafc',
    boxSizing: 'border-box', fontFamily: 'inherit'
};
const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.4px' };

const defaultForm = {
    title: '', description: '', eventCategory: 'Faculty', eventType: '',
    startDate: '', endDate: '', startTime: '', endTime: '', venue: '',
    priority: 'Medium', visibilityScope: 'Division',
    department: '', targetSemester: '', division: '', subjectName: ''
};

export default function FacultyCalendarPage() {
    const { user } = useAuth();
    const [events, setEvents] = useState({ myEvents: [], universityEvents: [], deptEvents: [], examEvents: [] });
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState('my');
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(defaultForm);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/faculty`);
            setEvents(res.data.data || {});
        } catch (err) {
            toast.error('Failed to load faculty calendar');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    const handleSave = async () => {
        if (!form.title || !form.startDate) { toast.error('Title and start date required'); return; }
        setSaving(true);
        try {
            const payload = {
                ...form,
                department: form.department || user?.department,
                targetSemester: form.targetSemester ? Number(form.targetSemester) : user?.assignedSemester,
                division: form.division || user?.divisions?.[0]
            };
            if (editingId) {
                await axios.put(`${API}/events/${editingId}`, payload);
                toast.success('Event updated! (auto-visible to your students)');
            } else {
                await axios.post(`${API}/events`, payload);
                toast.success('✅ Event created! Automatically visible to students.');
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
        if (!window.confirm('Remove this event from student calendars?')) return;
        try { await axios.delete(`${API}/events/${id}`); toast.success('Event removed'); fetchData(); }
        catch (err) { toast.error('Delete failed'); }
    };

    const openEdit = (e) => {
        setForm({
            title: e.title || '', description: e.description || '',
            eventCategory: 'Faculty', eventType: e.eventType || '',
            startDate: e.startDate?.split('T')[0] || '', endDate: e.endDate?.split('T')[0] || '',
            startTime: e.startTime || '', endTime: e.endTime || '', venue: e.venue || '',
            priority: e.priority || 'Medium', visibilityScope: e.visibilityScope || 'Division',
            department: e.department || '', targetSemester: e.targetSemester || '',
            division: e.division || '', subjectName: e.subjectName || ''
        });
        setEditingId(e._id);
        setShowForm(true);
    };

    const CATEGORY_COLORS = { University: '#2563eb', Department: '#1e3a8a', Examination: '#dc2626', Faculty: '#10b981', Other: '#6b7280' };

    const EventList = ({ items, showEdit = false }) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {items.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8', fontSize: 14 }}>No events.</div>
            ) : items.map(e => {
                const color = CATEGORY_COLORS[e.eventCategory] || '#6b7280';
                return (
                    <div key={e._id} style={{ background: 'white', borderRadius: 12, padding: '14px 16px', border: '1px solid #f1f5f9', borderLeft: `4px solid ${color}`, display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
                        <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>{e.title}</div>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                                {e.eventType} · {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                {e.startTime && ` · ${e.startTime}`}
                                {e.venue && ` · ${e.venue}`}
                            </div>
                            {e.subjectName && <div style={{ fontSize: 12, color: color, marginTop: 2, fontWeight: 600 }}>{e.subjectName}</div>}
                            {e.isPublished && <span style={{ fontSize: 11, background: '#d1fae5', color: '#059669', padding: '1px 7px', borderRadius: 20, fontWeight: 700 }}>✅ Visible to Students</span>}
                        </div>
                        {showEdit && e.creatorId === user?._id && (
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button onClick={() => openEdit(e)} style={{ background: '#dbeafe', color: '#2563eb', border: 'none', cursor: 'pointer', width: 30, height: 30, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaEdit /></button>
                                <button onClick={() => handleDelete(e._id)} style={{ background: '#fee2e2', color: '#dc2626', border: 'none', cursor: 'pointer', width: 30, height: 30, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTrash /></button>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', flexDirection: 'column', gap: 16 }}>
            <FaSpinner style={{ fontSize: 32, color: '#10b981', animation: 'spin 1s linear infinite' }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <span style={{ color: '#64748b' }}>Loading Faculty Calendar...</span>
        </div>
    );

    return (
        <div style={{ fontFamily: 'Inter, sans-serif', color: '#1e293b' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div>
                    <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <FaBookOpen style={{ color: '#10b981' }} /> Academic Calendar
                    </h1>
                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 14 }}>Faculty Portal · {user?.name} · {user?.facultyPosition}</p>
                    <p style={{ margin: '2px 0 0', color: '#94a3b8', fontSize: 12 }}>Your academic events are automatically visible to enrolled students — no approval needed.</p>
                </div>
                <button onClick={() => { setShowForm(true); setEditingId(null); setForm(defaultForm); }}
                    style={{ background: '#10b981', color: 'white', border: 'none', cursor: 'pointer', padding: '10px 18px', borderRadius: 10, fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
                    <FaPlus /> Create Academic Event
                </button>
            </div>

            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
                {[
                    { label: 'My Events', value: (events.myEvents||[]).length, color: '#10b981', bg: '#d1fae5' },
                    { label: 'University Events', value: (events.universityEvents||[]).length, color: '#2563eb', bg: '#dbeafe' },
                    { label: 'Dept Events', value: (events.deptEvents||[]).length, color: '#1e3a8a', bg: '#dde4fb' },
                    { label: 'Exam Events', value: (events.examEvents||[]).length, color: '#dc2626', bg: '#fee2e2' },
                ].map(s => (
                    <div key={s.label} style={{ background: 'white', borderRadius: 14, padding: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)', textAlign: 'center' }}>
                        <div style={{ fontSize: 26, fontWeight: 900, color: s.color }}>{s.value}</div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{s.label}</div>
                    </div>
                ))}
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 4, background: '#f1f5f9', borderRadius: 12, padding: 4, marginBottom: 20, width: 'fit-content' }}>
                {[['my', 'My Events'], ['university', 'University'], ['dept', 'Department'], ['exam', 'Examinations']].map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)} style={{ background: tab===k?'white':'none', border:'none', cursor:'pointer', padding:'8px 14px', borderRadius:8, fontSize:13, fontWeight:600, color:tab===k?'#10b981':'#64748b', boxShadow:tab===k?'0 1px 4px rgba(0,0,0,0.1)':'none' }}>{l}</button>
                ))}
            </div>

            <div>
                {tab === 'my' && <EventList items={events.myEvents || []} showEdit />}
                {tab === 'university' && <EventList items={events.universityEvents || []} />}
                {tab === 'dept' && <EventList items={events.deptEvents || []} />}
                {tab === 'exam' && <EventList items={events.examEvents || []} />}
            </div>

            {/* Form Modal */}
            {showForm && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 540, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ padding: '20px 24px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'white', borderRadius: '20px 20px 0 0' }}>
                            <div>
                                <div style={{ fontWeight: 800, fontSize: 18 }}>{editingId ? 'Edit Event' : '📚 Create Academic Event'}</div>
                                <div style={{ fontSize: 12, color: '#10b981', marginTop: 2 }}>Auto-published to your students — no approval needed</div>
                            </div>
                            <button onClick={() => setShowForm(false)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTimes /></button>
                        </div>
                        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div><label style={labelStyle}>Title *</label><input value={form.title} onChange={e=>setForm(p=>({...p,title:e.target.value}))} placeholder="e.g. Assignment Deadline: Unit 2" style={inputStyle}/></div>
                            <div><label style={labelStyle}>Description</label><textarea value={form.description} onChange={e=>setForm(p=>({...p,description:e.target.value}))} placeholder="Details..." style={{...inputStyle,height:72,resize:'vertical'}}/></div>
                            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                                <div>
                                    <label style={labelStyle}>Event Type</label>
                                    <select value={form.eventType} onChange={e=>setForm(p=>({...p,eventType:e.target.value}))} style={inputStyle}>
                                        <option value="">Select type...</option>
                                        {FACULTY_EVENT_TYPES.map(t=><option key={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div><label style={labelStyle}>Subject / Course</label><input value={form.subjectName} onChange={e=>setForm(p=>({...p,subjectName:e.target.value}))} placeholder="e.g. DBMS" style={inputStyle}/></div>
                            </div>
                            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                                <div><label style={labelStyle}>Start Date *</label><input type="date" value={form.startDate} onChange={e=>setForm(p=>({...p,startDate:e.target.value}))} style={inputStyle}/></div>
                                <div><label style={labelStyle}>End Date</label><input type="date" value={form.endDate} onChange={e=>setForm(p=>({...p,endDate:e.target.value}))} style={inputStyle}/></div>
                            </div>
                            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
                                <div><label style={labelStyle}>Start Time</label><input type="time" value={form.startTime} onChange={e=>setForm(p=>({...p,startTime:e.target.value}))} style={inputStyle}/></div>
                                <div><label style={labelStyle}>End Time</label><input type="time" value={form.endTime} onChange={e=>setForm(p=>({...p,endTime:e.target.value}))} style={inputStyle}/></div>
                            </div>
                            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:12}}>
                                <div><label style={labelStyle}>Semester</label><input type="number" value={form.targetSemester} onChange={e=>setForm(p=>({...p,targetSemester:e.target.value}))} placeholder="e.g. 3" style={inputStyle}/></div>
                                <div><label style={labelStyle}>Division</label><input value={form.division} onChange={e=>setForm(p=>({...p,division:e.target.value}))} placeholder="e.g. A" style={inputStyle}/></div>
                                <div><label style={labelStyle}>Priority</label><select value={form.priority} onChange={e=>setForm(p=>({...p,priority:e.target.value}))} style={inputStyle}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></div>
                            </div>
                            <div><label style={labelStyle}>Venue</label><input value={form.venue} onChange={e=>setForm(p=>({...p,venue:e.target.value}))} placeholder="Room/Lab" style={inputStyle}/></div>
                            <button onClick={handleSave} disabled={saving} style={{ background:'#10b981', color:'white', border:'none', cursor:'pointer', padding:13, borderRadius:10, fontWeight:700, fontSize:14, display:'flex', alignItems:'center', justifyContent:'center', gap:7 }}>
                                {saving ? <FaSpinner style={{ animation:'spin 1s linear infinite' }}/> : <FaSave/>} {editingId ? 'Update Event' : 'Create & Publish to Students'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
    );
}
