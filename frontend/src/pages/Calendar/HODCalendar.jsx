import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaBuilding, FaPlus, FaPaperPlane, FaEdit, FaTrash, FaChartBar,
    FaTimes, FaSave, FaSpinner, FaCalendarAlt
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
    const [data, setData] = useState({ myEvents: [], deptPublished: [] });
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(defaultForm);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/events/hod`);
            setData(res.data.data || {});
        } catch (err) {
            toast.error('Failed to load HOD calendar');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    const handleSave = async (submit = false) => {
        if (!form.title || !form.startDate) { toast.error('Title and start date required'); return; }
        setSaving(true);
        try {
            const payload = { ...form, department: user?.department, targetSemester: user?.assignedSemester };
            let saved;
            if (editingId) {
                const res = await axios.put(`${API}/events/${editingId}`, payload);
                saved = res.data.data;
                toast.success('Event updated');
            } else {
                const res = await axios.post(`${API}/events`, payload);
                saved = res.data.data;
                toast.success('Event created as draft');
            }
            if (submit) {
                await axios.post(`${API}/events/${saved._id}/submit`);
                toast.success('📋 Submitted for Dean approval');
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
        catch (err) { toast.error('Delete failed'); }
    };

    const handleSubmit = async (id) => {
        try { await axios.post(`${API}/events/${id}/submit`); toast.success('Submitted for Dean approval'); fetchData(); }
        catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    };

    const StatusBadge = ({ status }) => {
        const m = { Draft: ['#f3f4f6','#6b7280'], Pending: ['#fef3c7','#d97706'], Approved: ['#d1fae5','#059669'], Rejected: ['#fee2e2','#dc2626'] };
        const [bg, color] = m[status] || m.Draft;
        return <span style={{ background: bg, color, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>{status}</span>;
    };

    const allMyEvents = data.myEvents || [];
    const pending = allMyEvents.filter(e => e.approvalStatus === 'Pending');
    const published = (data.deptPublished || []);

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '50vh', flexDirection: 'column', gap: 16 }}>
            <FaSpinner style={{ fontSize: 32, color: '#1e3a8a', animation: 'spin 1s linear infinite' }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <span style={{ color: '#64748b', fontSize: 14 }}>Loading HOD Dashboard...</span>
        </div>
    );

    return (
        <div style={{ fontFamily: 'Inter, sans-serif', color: '#1e293b' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div>
                    <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <FaBuilding style={{ color: '#1e3a8a' }} /> Department Calendar
                    </h1>
                    <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: 14 }}>HOD Portal · {user?.department}</p>
                </div>
                <button onClick={() => { setShowForm(true); setEditingId(null); setForm(defaultForm); }}
                    style={{ background: '#1e3a8a', color: 'white', border: 'none', cursor: 'pointer', padding: '10px 18px', borderRadius: 10, fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
                    <FaPlus /> Create Dept Event
                </button>
            </div>

            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
                {[
                    { label: 'My Events', value: allMyEvents.length, color: '#1e3a8a', bg: '#dde4fb' },
                    { label: 'Pending', value: pending.length, color: '#d97706', bg: '#fef3c7' },
                    { label: 'Published', value: published.length, color: '#059669', bg: '#d1fae5' },
                    { label: 'Dept Total', value: published.length + allMyEvents.length, color: '#7c3aed', bg: '#ede9fe' },
                ].map(s => (
                    <div key={s.label} style={{ background: 'white', borderRadius: 14, padding: '16px', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', textAlign: 'center' }}>
                        <div style={{ fontSize: 28, fontWeight: 900, color: s.color }}>{s.value}</div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{s.label}</div>
                    </div>
                ))}
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 4, background: '#f1f5f9', borderRadius: 12, padding: 4, marginBottom: 20, width: 'fit-content' }}>
                {[['dept', 'Department Calendar'], ['my', 'My Events'], ['pending', 'Pending Approval']].map(([k, l]) => (
                    <button key={k} onClick={() => setTab(k)} style={{
                        background: tab === k ? 'white' : 'none', border: 'none', cursor: 'pointer',
                        padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600,
                        color: tab === k ? '#1e3a8a' : '#64748b',
                        boxShadow: tab === k ? '0 1px 4px rgba(0,0,0,0.1)' : 'none'
                    }}>{l}</button>
                ))}
            </div>

            {/* Content */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(tab === 'dept' ? published : tab === 'my' ? allMyEvents : pending).map(e => (
                    <div key={e._id} style={{ background: 'white', borderRadius: 12, padding: '14px 18px', border: '1px solid #f1f5f9', borderLeft: '4px solid #1e3a8a', boxShadow: '0 1px 4px rgba(0,0,0,0.05)', display: 'flex', gap: 14, alignItems: 'center' }}>
                        <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', gap: 8, marginBottom: 4, alignItems: 'center' }}>
                                <span style={{ fontWeight: 700, fontSize: 14, color: '#1e293b' }}>{e.title}</span>
                                <StatusBadge status={e.approvalStatus} />
                                {e.isPublished && <span style={{ background: '#d1fae5', color: '#059669', fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>Published</span>}
                            </div>
                            <div style={{ fontSize: 13, color: '#64748b' }}>
                                {e.eventType} · {new Date(e.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                {e.venue && ` · ${e.venue}`}
                            </div>
                        </div>
                        {tab !== 'dept' && (
                            <div style={{ display: 'flex', gap: 6 }}>
                                {['Draft', 'Rejected', 'Changes-Requested'].includes(e.approvalStatus) && (
                                    <>
                                        <button onClick={() => { setForm({ title: e.title, description: e.description||'', eventCategory: e.eventCategory, eventType: e.eventType||'', startDate: e.startDate?.split('T')[0]||'', endDate: e.endDate?.split('T')[0]||'', startTime: e.startTime||'', endTime: e.endTime||'', venue: e.venue||'', priority: e.priority||'Medium', visibilityScope: e.visibilityScope||'Department' }); setEditingId(e._id); setShowForm(true); }}
                                            style={{ background: '#dbeafe', color: '#2563eb', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaEdit /></button>
                                        <button onClick={() => handleSubmit(e._id)}
                                            style={{ background: '#d1fae5', color: '#059669', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Submit"><FaPaperPlane /></button>
                                    </>
                                )}
                                <button onClick={() => handleDelete(e._id)}
                                    style={{ background: '#fee2e2', color: '#dc2626', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTrash /></button>
                            </div>
                        )}
                    </div>
                ))}
                {(tab === 'dept' ? published : tab === 'my' ? allMyEvents : pending).length === 0 && (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#94a3b8', fontSize: 14 }}>No events here.</div>
                )}
            </div>

            {/* Form Modal */}
            {showForm && (
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: 20, width: '100%', maxWidth: 540, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
                        <div style={{ padding: '20px 24px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'white', borderRadius: '20px 20px 0 0' }}>
                            <div style={{ fontWeight: 800, fontSize: 18 }}>{editingId ? 'Edit Dept Event' : '📅 Create Department Event'}</div>
                            <button onClick={() => setShowForm(false)} style={{ background: '#f1f5f9', border: 'none', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><FaTimes /></button>
                        </div>
                        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div><label style={labelStyle}>Title *</label><input value={form.title} onChange={e => setForm(p=>({...p,title:e.target.value}))} placeholder="Event title" style={inputStyle}/></div>
                            <div><label style={labelStyle}>Description</label><textarea value={form.description} onChange={e => setForm(p=>({...p,description:e.target.value}))} placeholder="Details..." style={{...inputStyle, height:80, resize:'vertical'}}/></div>
                            <div>
                                <label style={labelStyle}>Event Type</label>
                                <select value={form.eventType} onChange={e => setForm(p=>({...p,eventType:e.target.value}))} style={inputStyle}>
                                    <option value="">Select...</option>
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
                            <div><label style={labelStyle}>Venue</label><input value={form.venue} onChange={e=>setForm(p=>({...p,venue:e.target.value}))} placeholder="Room/Hall" style={inputStyle}/></div>
                            <div style={{display:'flex',gap:10,paddingTop:8}}>
                                <button onClick={()=>handleSave(false)} disabled={saving} style={{flex:1,background:'#f1f5f9',color:'#475569',border:'none',cursor:'pointer',padding:12,borderRadius:10,fontWeight:600,fontSize:14,display:'flex',alignItems:'center',justifyContent:'center',gap:6}}><FaSave/> Save Draft</button>
                                <button onClick={()=>handleSave(true)} disabled={saving} style={{flex:1,background:'#1e3a8a',color:'white',border:'none',cursor:'pointer',padding:12,borderRadius:10,fontWeight:600,fontSize:14,display:'flex',alignItems:'center',justifyContent:'center',gap:6}}>{saving?<FaSpinner style={{animation:'spin 1s linear infinite'}}/>:<FaPaperPlane/>} Submit for Approval</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
