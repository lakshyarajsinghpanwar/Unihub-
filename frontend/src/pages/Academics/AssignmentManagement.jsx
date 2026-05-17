import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaTasks, FaPlus, FaUpload, FaClipboardList, FaChalkboardTeacher,
    FaFlask, FaTimes, FaSearch, FaSave, FaTrash, FaEye, FaDownload,
    FaCheckCircle, FaHourglassHalf, FaBookOpen
} from 'react-icons/fa';

const API = 'http://localhost:5001/api/assignments';

const AssignmentManagement = () => {
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const [activeTab, setActiveTab] = useState('upload');
    const [mySubjects, setMySubjects] = useState([]); 
    const [loadingSubjects, setLoadingSubjects] = useState(true);

    const [assignments, setAssignments] = useState([]);
    const [loadingAssignments, setLoadingAssignments] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [newAssignment, setNewAssignment] = useState({
        title: '', description: '', subject: '', division: '',
        semester: '', department: '', maxMarks: 10, deadline: ''
    });
    const [creating, setCreating] = useState(false);
    const [searchAssignment, setSearchAssignment] = useState('');

    const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
    const [submissionRoster, setSubmissionRoster] = useState([]);
    const [selectedAssignmentInfo, setSelectedAssignmentInfo] = useState(null);
    const [loadingRoster, setLoadingRoster] = useState(false);
    const [submissionSearch, setSubmissionSearch] = useState('');

    // Filter assignments for the dropdown
    const [trackingSubjectFilter, setTrackingSubjectFilter] = useState('');
    const [trackingDivisionFilter, setTrackingDivisionFilter] = useState('');

    // ── Tab 3: Mid-Sem ────────────────────────────────
    const [midSubject, setMidSubject] = useState('');
    const [midDivision, setMidDivision] = useState('');
    const [midRoster, setMidRoster] = useState([]);
    const [loadingMid, setLoadingMid] = useState(false);
    const [midSearch, setMidSearch] = useState('');
    const [savingMid, setSavingMid] = useState({});

    // ── Tab 4: Lab Manual ─────────────────────────────
    const [labSubject, setLabSubject] = useState('');
    const [labDivision, setLabDivision] = useState('');
    const [labRoster, setLabRoster] = useState([]);
    const [loadingLab, setLoadingLab] = useState(false);
    const [labSearch, setLabSearch] = useState('');
    const [savingLab, setSavingLab] = useState({});

    // ─────────────────────────────────────────────────
    // Fetch faculty's assigned subjects from timetable
    // ─────────────────────────────────────────────────
    useEffect(() => {
        const load = async () => {
            setLoadingSubjects(true);
            try {
                const res = await axios.get(`${API}/my-subjects`, config);
                setMySubjects(res.data || []);
            } catch {
                toast.error('Failed to load assigned subjects');
            } finally {
                setLoadingSubjects(false);
            }
        };
        load();
    }, []);

    // ─────────────────────────────────────────────────
    // Load assignments when tab 1 is active
    // ─────────────────────────────────────────────────
    const fetchAssignments = useCallback(async () => {
        setLoadingAssignments(true);
        try {
            const res = await axios.get(`${API}/faculty`, config);
            setAssignments(res.data || []);
        } catch {
            toast.error('Failed to load assignments');
        } finally {
            setLoadingAssignments(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'upload') fetchAssignments();
    }, [activeTab]);

    // ─────────────────────────────────────────────────
    // Derived helpers
    // ─────────────────────────────────────────────────
    const uniqueSubjects = [...new Set(mySubjects.map(c => c.subject))];
    const nonLabSubjects = mySubjects.filter(c => !c.isLab);
    const uniqueNonLabSubjects = [...new Set(nonLabSubjects.map(c => c.subject))];
    const labSubjects = mySubjects.filter(c => c.isLab);
    const uniqueLabSubjects = [...new Set(labSubjects.map(c => c.subject))];

    const divisionsForSubject = (subj) =>
        mySubjects.filter(c => c.subject === subj).map(c => c.division);

    const comboFor = (subj, div) =>
        mySubjects.find(c => c.subject === subj && c.division === div);

    // ─────────────────────────────────────────────────
    // TAB 1: Create Assignment
    // ─────────────────────────────────────────────────
    const handleSubjectChange = (subj) => {
        const combo = mySubjects.find(c => c.subject === subj);
        const div = combo ? combo.division : '';
        setNewAssignment(prev => ({
            ...prev,
            subject: subj,
            division: div,
            semester: combo ? String(combo.semester) : '',
            department: combo ? combo.department : ''
        }));
    };

    const handleDivisionChange = (div) => {
        const combo = comboFor(newAssignment.subject, div);
        setNewAssignment(prev => ({
            ...prev,
            division: div,
            semester: combo ? String(combo.semester) : prev.semester,
            department: combo ? combo.department : prev.department
        }));
    };

    const handleCreateAssignment = async (e) => {
        e.preventDefault();
        if (!newAssignment.title || !newAssignment.subject || !newAssignment.division || !newAssignment.deadline) {
            toast.error('Please fill all required fields');
            return;
        }
        setCreating(true);
        try {
            const formData = new FormData();
            Object.keys(newAssignment).forEach(k => formData.append(k, newAssignment[k]));
            if (selectedFile) formData.append('file', selectedFile);
            await axios.post(API, formData, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
            });
            toast.success('Assignment created successfully!');
            setShowCreateModal(false);
            setNewAssignment({ title: '', description: '', subject: '', division: '', semester: '', department: '', maxMarks: 10, deadline: '' });
            setSelectedFile(null);
            fetchAssignments();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create assignment');
        } finally {
            setCreating(false);
        }
    };

    const handleDeleteAssignment = async (id) => {
        if (!window.confirm('Delete this assignment and all its student submissions?')) return;
        try {
            await axios.delete(`${API}/${id}`, config);
            toast.success('Assignment deleted');
            fetchAssignments();
        } catch {
            toast.error('Failed to delete assignment');
        }
    };

    const filteredAssignments = assignments.filter(a =>
        a.title.toLowerCase().includes(searchAssignment.toLowerCase()) ||
        (a.subject || '').toLowerCase().includes(searchAssignment.toLowerCase())
    );

    // ─────────────────────────────────────────────────
    // TAB 2: Submission Tracking
    // ─────────────────────────────────────────────────
    const filteredAssignmentsForTracking = assignments.filter(a =>
        (!trackingSubjectFilter || a.subject === trackingSubjectFilter) &&
        (!trackingDivisionFilter || a.division === trackingDivisionFilter)
    );

    const fetchSubmissionRoster = async (assignmentId) => {
        if (!assignmentId) return;
        setLoadingRoster(true);
        try {
            const res = await axios.get(`${API}/${assignmentId}/submission-roster`, config);
            setSubmissionRoster(res.data.roster || []);
            setSelectedAssignmentInfo(res.data.assignment);
        } catch {
            toast.error('Failed to load student roster');
        } finally {
            setLoadingRoster(false);
        }
    };

    useEffect(() => {
        fetchSubmissionRoster(selectedAssignmentId);
    }, [selectedAssignmentId]);

    useEffect(() => {
        if (activeTab === 'tracking') fetchAssignments();
    }, [activeTab]);

    const handleSaveEvaluation = async (item) => {
        try {
            await axios.post(`${API}/${selectedAssignmentId}/evaluate`, {
                studentId: item.studentId,
                marks: item.marks,
                remarks: item.remarks,
                status: item.marks !== null && item.marks !== '' ? 'evaluated' : 'submitted'
            }, config);
            toast.success(`Saved for ${item.name}`);
            fetchSubmissionRoster(selectedAssignmentId);
        } catch {
            toast.error('Failed to save evaluation');
        }
    };

    const updateRosterItem = (idx, field, value) => {
        setSubmissionRoster(prev => {
            const next = [...prev];
            next[idx] = { ...next[idx], [field]: value };
            return next;
        });
    };

    const filteredRoster = submissionRoster.filter(s =>
        s.name?.toLowerCase().includes(submissionSearch.toLowerCase()) ||
        String(s.rollNumber || '').includes(submissionSearch) ||
        (s.enrollmentNo || '').toLowerCase().includes(submissionSearch.toLowerCase())
    );

    // ─────────────────────────────────────────────────
    // TAB 3: Mid-Semester Marks
    // ─────────────────────────────────────────────────
    const fetchMidRoster = async () => {
        if (!midSubject || !midDivision) return;
        setLoadingMid(true);
        try {
            const res = await axios.get(`${API}/mid-sem-roster?subject=${encodeURIComponent(midSubject)}&division=${encodeURIComponent(midDivision)}`, config);
            setMidRoster(res.data.roster || []);
        } catch {
            toast.error('Failed to load mid-sem roster');
        } finally {
            setLoadingMid(false);
        }
    };

    useEffect(() => { fetchMidRoster(); }, [midSubject, midDivision]);

    const handleSaveMidSem = async (item, idx) => {
        const combo = comboFor(midSubject, midDivision);
        setSavingMid(prev => ({ ...prev, [idx]: true }));
        try {
            await axios.post(`${API}/mid-sem`, {
                studentId: item.studentId,
                subject: midSubject,
                division: midDivision,
                semester: combo?.semester,
                department: combo?.department,
                marks: item.midSemMarks,
                maxMarks: item.midSemMaxMarks || 40
            }, config);
            toast.success(`Saved for ${item.name}`);
        } catch {
            toast.error('Failed to save mid-sem marks');
        } finally {
            setSavingMid(prev => ({ ...prev, [idx]: false }));
        }
    };

    const updateMidItem = (idx, field, value) => {
        setMidRoster(prev => {
            const next = [...prev];
            next[idx] = { ...next[idx], [field]: value };
            return next;
        });
    };

    const filteredMidRoster = midRoster.filter(s =>
        s.name?.toLowerCase().includes(midSearch.toLowerCase()) ||
        String(s.rollNumber || '').includes(midSearch)
    );

    // ─────────────────────────────────────────────────
    // TAB 4: Lab Manual
    // ─────────────────────────────────────────────────
    const fetchLabRoster = async () => {
        if (!labSubject || !labDivision) return;
        setLoadingLab(true);
        try {
            const res = await axios.get(`${API}/lab-manual-roster?subject=${encodeURIComponent(labSubject)}&division=${encodeURIComponent(labDivision)}`, config);
            setLabRoster(res.data.roster || []);
        } catch {
            toast.error('Failed to load lab roster');
        } finally {
            setLoadingLab(false);
        }
    };

    useEffect(() => { fetchLabRoster(); }, [labSubject, labDivision]);

    const handleToggleLabManual = async (item, idx) => {
        const nextStatus = item.labManualStatus === 'Checked' ? 'Unchecked' : 'Checked';
        const combo = comboFor(labSubject, labDivision);
        setSavingLab(prev => ({ ...prev, [idx]: true }));
        try {
            await axios.put(`${API}/lab-manual`, {
                studentId: item.studentId,
                subject: labSubject,
                division: labDivision,
                semester: combo?.semester,
                department: combo?.department,
                status: nextStatus
            }, config);
            setLabRoster(prev => {
                const next = [...prev];
                next[idx] = { ...next[idx], labManualStatus: nextStatus };
                return next;
            });
            toast.success(`Marked as ${nextStatus}`);
        } catch {
            toast.error('Failed to update lab manual status');
        } finally {
            setSavingLab(prev => ({ ...prev, [idx]: false }));
        }
    };

    const filteredLabRoster = labRoster.filter(s =>
        s.name?.toLowerCase().includes(labSearch.toLowerCase()) ||
        String(s.rollNumber || '').includes(labSearch)
    );

    // ─────────────────────────────────────────────────
    // TABS CONFIG
    // ─────────────────────────────────────────────────
    const tabs = [
        { id: 'upload', label: 'Upload Assignment', icon: FaUpload },
        { id: 'tracking', label: 'Submission Tracking', icon: FaClipboardList },
        { id: 'mid-sem', label: 'Mid-Semester Marks', icon: FaChalkboardTeacher },
        { id: 'lab-manual', label: 'Lab Manual', icon: FaFlask },
    ];

    // ─────────────────────────────────────────────────
    // RENDER HELPERS
    // ─────────────────────────────────────────────────
    const StatusBadge = ({ status }) => {
        const map = {
            Submitted: 'bg-blue-50 text-blue-600 border-blue-100',
            Evaluated: 'bg-emerald-50 text-emerald-600 border-emerald-100',
            Pending: 'bg-rose-50 text-rose-600 border-rose-100',
            Checked: 'bg-emerald-50 text-emerald-600 border-emerald-100',
            Unchecked: 'bg-amber-50 text-amber-600 border-amber-100',
        };
        return (
            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${map[status] || 'bg-gray-50 text-gray-400 border-gray-100'}`}>
                {status}
            </span>
        );
    };

    const EmptyState = ({ icon: Icon, title, subtitle }) => (
        <div className="flex flex-col items-center justify-center py-20 text-center">
            <Icon className="text-gray-200 mb-4" size={56} />
            <h3 className="text-xl font-black text-gray-400 mb-1">{title}</h3>
            <p className="text-sm text-gray-300">{subtitle}</p>
        </div>
    );

    const SearchBar = ({ value, onChange, placeholder }) => (
        <div className="relative">
            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" size={14} />
            <input
                type="text"
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
                className="w-full pl-10 pr-4 py-3 bg-gray-50 rounded-2xl text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500 ring-1 ring-gray-100 transition-all"
            />
        </div>
    );

    // ─────────────────────────────────────────────────
    // RENDER
    // ─────────────────────────────────────────────────
    if (loadingSubjects) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-14 h-14 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-400 font-bold animate-pulse text-sm uppercase tracking-wider">Loading assigned subjects...</p>
        </div>
    );

    return (
        <div className="p-6 md:p-8 max-w-7xl mx-auto min-h-screen">
            {/* ── PAGE HEADER ── */}
            <div className="mb-8">
                <h1 className="text-3xl font-black text-gray-900 flex items-center gap-3">
                    <span className="p-3 bg-emerald-600 rounded-2xl shadow-lg shadow-emerald-200">
                        <FaTasks className="text-white" size={22} />
                    </span>
                    Assignment Management
                </h1>
                <p className="text-gray-400 mt-2 ml-1 font-medium text-sm">
                    {mySubjects.length === 0
                        ? 'No subjects assigned via timetable yet.'
                        : `Managing ${uniqueSubjects.length} subject(s) across ${mySubjects.length} division(s)`}
                </p>
            </div>

            {/* ── TABS ── */}
            <div className="flex flex-wrap gap-2 mb-8 bg-gray-100/60 p-1.5 rounded-2xl w-fit">
                {tabs.map(tab => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wide transition-all ${
                                active
                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-200'
                                    : 'text-gray-500 hover:text-gray-700'
                            }`}
                        >
                            <Icon size={13} />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* ═══════════════════════════════════════════════
                TAB 1 — UPLOAD ASSIGNMENT
            ═══════════════════════════════════════════════ */}
            {activeTab === 'upload' && (
                <div className="space-y-6">
                    {/* Toolbar */}
                    <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                        <SearchBar value={searchAssignment} onChange={setSearchAssignment} placeholder="Search by title or subject..." />
                        <button
                            onClick={() => setShowCreateModal(true)}
                            disabled={mySubjects.length === 0}
                            className="shrink-0 flex items-center gap-2 bg-emerald-600 text-white px-5 py-3 rounded-2xl font-black text-sm hover:bg-emerald-700 transition-all shadow-md shadow-emerald-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <FaPlus /> Create Assignment
                        </button>
                    </div>

                    {mySubjects.length === 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-amber-700 text-sm font-medium">
                            ⚠️ No subjects found from published timetable. Ask your HOD to publish the timetable with your assignments first.
                        </div>
                    )}

                    {/* Assignment Cards */}
                    {loadingAssignments ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {[...Array(3)].map((_, i) => <div key={i} className="bg-gray-100 animate-pulse rounded-[32px] h-52" />)}
                        </div>
                    ) : filteredAssignments.length === 0 ? (
                        <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm">
                            <EmptyState icon={FaBookOpen} title="No assignments yet" subtitle="Click 'Create Assignment' to upload your first one." />
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredAssignments.map(a => (
                                <div key={a._id} className="bg-white rounded-[32px] p-6 shadow-sm border border-gray-100 hover:border-emerald-200 transition-all group flex flex-col gap-4">
                                    {/* Header */}
                                    <div className="flex justify-between items-start">
                                        <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-xl text-[10px] font-black uppercase tracking-wide border border-emerald-100">
                                            {a.subject}
                                        </span>
                                        <span className="text-[10px] font-black text-gray-400 uppercase">DIV: {a.division}</span>
                                    </div>
                                    {/* Title */}
                                    <div>
                                        <h3 className="font-black text-gray-900 text-lg leading-tight uppercase tracking-tight">{a.title}</h3>
                                        {a.description && <p className="text-gray-400 text-xs mt-1 line-clamp-2">{a.description}</p>}
                                    </div>
                                    {/* Meta */}
                                    <div className="flex justify-between text-xs text-gray-400 font-bold mt-auto">
                                        <span>Max: {a.maxMarks} marks</span>
                                        <span>Due: {a.deadline ? new Date(a.deadline).toLocaleDateString('en-IN') : '—'}</span>
                                    </div>
                                    {/* Actions */}
                                    <div className="flex gap-2 pt-2 border-t border-gray-50">
                                        {a.fileUrl && (
                                            <a
                                                href={`http://localhost:5001${a.fileUrl}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex-1 flex items-center justify-center gap-2 py-2 bg-blue-50 text-blue-600 rounded-xl text-xs font-black hover:bg-blue-100 transition-all"
                                            >
                                                <FaEye /> View File
                                            </a>
                                        )}
                                        <button
                                            onClick={() => handleDeleteAssignment(a._id)}
                                            className="p-2 bg-rose-50 text-rose-500 rounded-xl hover:bg-rose-600 hover:text-white transition-all"
                                            title="Delete"
                                        >
                                            <FaTrash size={13} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ═══════════════════════════════════════════════
                TAB 2 — SUBMISSION TRACKING
            ═══════════════════════════════════════════════ */}
            {activeTab === 'tracking' && (
                <div className="space-y-6">
                    {/* Selector row */}
                    <div className="bg-white rounded-[28px] p-6 shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-2">Filter by Subject</label>
                            <select
                                className="w-full p-3 bg-gray-50 rounded-2xl font-bold text-sm ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                                value={trackingSubjectFilter}
                                onChange={e => { setTrackingSubjectFilter(e.target.value); setTrackingDivisionFilter(''); setSelectedAssignmentId(''); }}
                            >
                                <option value="">All Subjects</option>
                                {uniqueNonLabSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-2">Filter by Division</label>
                            <select
                                className="w-full p-3 bg-gray-50 rounded-2xl font-bold text-sm ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                                value={trackingDivisionFilter}
                                onChange={e => { setTrackingDivisionFilter(e.target.value); setSelectedAssignmentId(''); }}
                            >
                                <option value="">All Divisions</option>
                                {(trackingSubjectFilter ? divisionsForSubject(trackingSubjectFilter) : [...new Set(mySubjects.map(c => c.division))]).map(d => (
                                    <option key={d} value={d}>{d}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-2">Select Assignment *</label>
                            <select
                                className="w-full p-3 bg-gray-50 rounded-2xl font-bold text-sm ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                                value={selectedAssignmentId}
                                onChange={e => setSelectedAssignmentId(e.target.value)}
                            >
                                <option value="">— Choose an assignment —</option>
                                {filteredAssignmentsForTracking.map(a => (
                                    <option key={a._id} value={a._id}>{a.title} ({a.subject} / {a.division})</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {!selectedAssignmentId ? (
                        <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm">
                            <EmptyState icon={FaClipboardList} title="Select an assignment" subtitle="Choose an assignment above to view and grade student submissions." />
                        </div>
                    ) : loadingRoster ? (
                        <div className="flex justify-center py-16"><div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
                    ) : (
                        <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden">
                            {/* Roster header */}
                            <div className="p-6 border-b border-gray-50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <div>
                                    <h3 className="font-black text-gray-900 text-lg uppercase tracking-tight">{selectedAssignmentInfo?.title}</h3>
                                    <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mt-0.5">
                                        {selectedAssignmentInfo?.subject} · {selectedAssignmentInfo?.division} · Max: {selectedAssignmentInfo?.maxMarks}
                                    </p>
                                </div>
                                <div className="w-full sm:w-64">
                                    <SearchBar value={submissionSearch} onChange={setSubmissionSearch} placeholder="Search student..." />
                                </div>
                            </div>
                            {/* Stats */}
                            <div className="grid grid-cols-3 border-b border-gray-50">
                                {[
                                    { label: 'Total', value: submissionRoster.length, color: 'text-gray-700' },
                                    { label: 'Submitted', value: submissionRoster.filter(s => s.status !== 'Pending').length, color: 'text-blue-600' },
                                    { label: 'Pending', value: submissionRoster.filter(s => s.status === 'Pending').length, color: 'text-rose-600' },
                                ].map(stat => (
                                    <div key={stat.label} className="p-4 text-center border-r border-gray-50 last:border-0">
                                        <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
                                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{stat.label}</p>
                                    </div>
                                ))}
                            </div>
                            {/* Table */}
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="bg-gray-50/50 border-b border-gray-100">
                                            {['Roll No', 'Student', 'Status', 'Marks', 'Remarks', 'Action'].map(h => (
                                                <th key={h} className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-wider text-left">{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {filteredRoster.map((item, idx) => {
                                            const realIdx = submissionRoster.findIndex(s => s.studentId === item.studentId);
                                            return (
                                                <tr key={item.studentId} className="hover:bg-gray-50/30 transition-colors">
                                                    <td className="px-6 py-4 font-bold text-gray-500 text-sm">{item.rollNumber || '—'}</td>
                                                    <td className="px-6 py-4">
                                                        <div className="font-black text-gray-900 text-sm">{item.name}</div>
                                                        <div className="text-[10px] text-gray-400 font-bold">{item.enrollmentNo}</div>
                                                    </td>
                                                    <td className="px-6 py-4"><StatusBadge status={item.status} /></td>

                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-1">
                                                            <input
                                                                type="number"
                                                                min={0}
                                                                max={selectedAssignmentInfo?.maxMarks}
                                                                placeholder="—"
                                                                value={item.marks ?? ''}
                                                                onChange={e => updateRosterItem(realIdx, 'marks', e.target.value === '' ? null : Number(e.target.value))}
                                                                className="w-16 p-2 bg-gray-50 ring-1 ring-gray-200 rounded-xl text-center font-black text-emerald-600 text-sm outline-none focus:ring-emerald-500"
                                                            />
                                                            <span className="text-[10px] text-gray-300">/{selectedAssignmentInfo?.maxMarks}</span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <input
                                                            type="text"
                                                            placeholder="Remarks..."
                                                            value={item.remarks || ''}
                                                            onChange={e => updateRosterItem(realIdx, 'remarks', e.target.value)}
                                                            className="w-36 p-2 bg-gray-50 ring-1 ring-gray-200 rounded-xl text-xs font-medium outline-none focus:ring-emerald-500"
                                                        />
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <button
                                                            onClick={() => handleSaveEvaluation(item)}
                                                            className="px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-all shadow-sm text-xs font-black uppercase tracking-wide"
                                                        >
                                                            Save
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                                {filteredRoster.length === 0 && (
                                    <EmptyState icon={FaClipboardList} title="No students found" subtitle="No students match your search." />
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ═══════════════════════════════════════════════
                TAB 3 — MID-SEMESTER MARKS
            ═══════════════════════════════════════════════ */}
            {activeTab === 'mid-sem' && (
                <div className="space-y-6">
                    {/* Selectors */}
                    <div className="bg-white rounded-[28px] p-6 shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-2">Subject *</label>
                            <select
                                className="w-full p-3 bg-gray-50 rounded-2xl font-bold text-sm ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                                value={midSubject}
                                onChange={e => { setMidSubject(e.target.value); setMidDivision(''); setMidRoster([]); }}
                            >
                                <option value="">Select Subject</option>
                                {uniqueNonLabSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-2">Division *</label>
                            <select
                                className="w-full p-3 bg-gray-50 rounded-2xl font-bold text-sm ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                                value={midDivision}
                                onChange={e => setMidDivision(e.target.value)}
                                disabled={!midSubject}
                            >
                                <option value="">Select Division</option>
                                {divisionsForSubject(midSubject).map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </div>
                        <div className="flex items-end">
                            <SearchBar value={midSearch} onChange={setMidSearch} placeholder="Search student..." />
                        </div>
                    </div>

                    {!midSubject || !midDivision ? (
                        <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm">
                            <EmptyState icon={FaChalkboardTeacher} title="Select subject & division" subtitle="Choose a subject and division to load the student roster." />
                        </div>
                    ) : loadingMid ? (
                        <div className="flex justify-center py-16"><div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
                    ) : (
                        <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden">
                            <div className="p-6 border-b border-gray-50 flex justify-between items-center">
                                <div>
                                    <h3 className="font-black text-gray-900 uppercase tracking-tight">Mid-Semester Marks</h3>
                                    <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mt-0.5">{midSubject} · {midDivision}</p>
                                </div>
                                <span className="bg-emerald-600 text-white px-4 py-1.5 rounded-xl text-xs font-black">{midRoster.length} Students</span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="bg-gray-50/50 border-b border-gray-100">
                                            {['Roll No', 'Student', 'Marks Obtained', 'Maximum Marks', 'Save'].map(h => (
                                                <th key={h} className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-wider text-left">{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {filteredMidRoster.map((item, idx) => {
                                            const realIdx = midRoster.findIndex(s => s.studentId === item.studentId);
                                            return (
                                                <tr key={item.studentId} className="hover:bg-gray-50/30 transition-colors">
                                                    <td className="px-6 py-4 font-bold text-gray-500 text-sm">{item.rollNumber || '—'}</td>
                                                    <td className="px-6 py-4">
                                                        <div className="font-black text-gray-900 text-sm">{item.name}</div>
                                                        <div className="text-[10px] text-gray-400">{item.enrollmentNo}</div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={item.midSemMaxMarks}
                                                            placeholder="—"
                                                            value={item.midSemMarks ?? ''}
                                                            onChange={e => updateMidItem(realIdx, 'midSemMarks', e.target.value === '' ? null : Number(e.target.value))}
                                                            className="w-20 p-2 bg-gray-50 ring-1 ring-gray-200 rounded-xl text-center font-black text-emerald-600 text-sm outline-none focus:ring-emerald-500"
                                                        />
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            value={item.midSemMaxMarks || 40}
                                                            onChange={e => updateMidItem(realIdx, 'midSemMaxMarks', Number(e.target.value))}
                                                            className="w-16 p-2 bg-gray-50 ring-1 ring-gray-200 rounded-xl text-center font-bold text-gray-600 text-sm outline-none focus:ring-emerald-500"
                                                        />
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <button
                                                            onClick={() => handleSaveMidSem(item, realIdx)}
                                                            disabled={!!savingMid[realIdx]}
                                                            className="px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-all shadow-sm text-xs font-black uppercase tracking-wide disabled:opacity-60 flex items-center gap-1.5"
                                                        >
                                                            {savingMid[realIdx] ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Save'}
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                                {filteredMidRoster.length === 0 && (
                                    <EmptyState icon={FaChalkboardTeacher} title="No students found" subtitle="No students match your search, or none are enrolled in this division." />
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ═══════════════════════════════════════════════
                TAB 4 — LAB MANUAL
            ═══════════════════════════════════════════════ */}
            {activeTab === 'lab-manual' && (
                <div className="space-y-6">
                    {uniqueLabSubjects.length === 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-amber-700 text-sm font-medium">
                            ⚠️ No lab subjects found in your timetable. Lab subjects are those marked as "Lab" in the published timetable.
                        </div>
                    )}
                    {/* Selectors */}
                    <div className="bg-white rounded-[28px] p-6 shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-2">Lab Subject *</label>
                            <select
                                className="w-full p-3 bg-gray-50 rounded-2xl font-bold text-sm ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                                value={labSubject}
                                onChange={e => { setLabSubject(e.target.value); setLabDivision(''); setLabRoster([]); }}
                            >
                                <option value="">Select Lab Subject</option>
                                {uniqueLabSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider block mb-2">Division *</label>
                            <select
                                className="w-full p-3 bg-gray-50 rounded-2xl font-bold text-sm ring-1 ring-gray-100 outline-none focus:ring-emerald-500"
                                value={labDivision}
                                onChange={e => setLabDivision(e.target.value)}
                                disabled={!labSubject}
                            >
                                <option value="">Select Division</option>
                                {labSubjects.filter(c => c.subject === labSubject).map(c => (
                                    <option key={c.division} value={c.division}>{c.division}</option>
                                ))}
                            </select>
                        </div>
                        <div className="flex items-end">
                            <SearchBar value={labSearch} onChange={setLabSearch} placeholder="Search student..." />
                        </div>
                    </div>

                    {!labSubject || !labDivision ? (
                        <div className="bg-white rounded-[32px] border border-gray-100 shadow-sm">
                            <EmptyState icon={FaFlask} title="Select lab subject & division" subtitle="Choose a lab subject and division to track manual submissions." />
                        </div>
                    ) : loadingLab ? (
                        <div className="flex justify-center py-16"><div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
                    ) : (
                        <div className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden">
                            <div className="p-6 border-b border-gray-50 flex justify-between items-center">
                                <div>
                                    <h3 className="font-black text-gray-900 uppercase tracking-tight">Lab Manual Tracking</h3>
                                    <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mt-0.5">{labSubject} · {labDivision}</p>
                                </div>
                                <div className="flex gap-3 text-xs font-black">
                                    <span className="px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
                                        ✓ {labRoster.filter(s => s.labManualStatus === 'Checked').length} Checked
                                    </span>
                                    <span className="px-3 py-1.5 bg-rose-50 text-rose-600 rounded-xl border border-rose-100">
                                        ✗ {labRoster.filter(s => s.labManualStatus !== 'Checked').length} Pending
                                    </span>
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="bg-gray-50/50 border-b border-gray-100">
                                            {['Roll No', 'Student', 'Manual Status', 'Toggle'].map(h => (
                                                <th key={h} className="px-6 py-4 text-[10px] font-black text-gray-400 uppercase tracking-wider text-left">{h}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {filteredLabRoster.map((item, idx) => {
                                            const realIdx = labRoster.findIndex(s => s.studentId === item.studentId);
                                            const isChecked = item.labManualStatus === 'Checked';
                                            return (
                                                <tr key={item.studentId} className="hover:bg-gray-50/30 transition-colors">
                                                    <td className="px-6 py-4 font-bold text-gray-500 text-sm">{item.rollNumber || '—'}</td>
                                                    <td className="px-6 py-4">
                                                        <div className="font-black text-gray-900 text-sm">{item.name}</div>
                                                        <div className="text-[10px] text-gray-400">{item.enrollmentNo}</div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <StatusBadge status={isChecked ? 'Checked' : 'Unchecked'} />
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <button
                                                            onClick={() => handleToggleLabManual(item, realIdx)}
                                                            disabled={!!savingLab[realIdx]}
                                                            className={`relative w-14 h-7 rounded-full transition-colors duration-200 ${isChecked ? 'bg-emerald-500' : 'bg-gray-300'} disabled:opacity-60`}
                                                        >
                                                            <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all duration-200 ${isChecked ? 'left-7' : 'left-0.5'}`} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                                {filteredLabRoster.length === 0 && (
                                    <EmptyState icon={FaFlask} title="No students found" subtitle="No students match your search." />
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ═══════════════════════════════════════════════
                CREATE ASSIGNMENT MODAL
            ═══════════════════════════════════════════════ */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-[32px] w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
                        <div className="bg-emerald-600 p-6 flex justify-between items-center text-white sticky top-0">
                            <div>
                                <h2 className="text-xl font-black">New Assignment</h2>
                                <p className="text-emerald-100 text-xs font-bold uppercase tracking-wider opacity-80">Fill details to publish</p>
                            </div>
                            <button onClick={() => setShowCreateModal(false)} className="p-2 bg-white/10 rounded-xl hover:bg-white/20 transition-all">
                                <FaTimes />
                            </button>
                        </div>
                        <form onSubmit={handleCreateAssignment} className="p-6 space-y-5">
                            {/* Title */}
                            <div>
                                <label className="text-[10px] font-black text-gray-400 uppercase mb-1.5 block">Assignment Title *</label>
                                <input
                                    required
                                    placeholder="e.g. Assignment 1 — Unit 3"
                                    value={newAssignment.title}
                                    onChange={e => setNewAssignment(p => ({ ...p, title: e.target.value }))}
                                    className="w-full p-3.5 bg-gray-50 rounded-2xl font-bold ring-1 ring-gray-100 focus:ring-emerald-500 outline-none text-sm"
                                />
                            </div>
                            {/* Subject + Division */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black text-gray-400 uppercase mb-1.5 block">Subject *</label>
                                    <select
                                        required
                                        value={newAssignment.subject}
                                        onChange={e => handleSubjectChange(e.target.value)}
                                        className="w-full p-3.5 bg-gray-50 rounded-2xl font-bold ring-1 ring-gray-100 focus:ring-emerald-500 outline-none text-sm"
                                    >
                                        <option value="">Select Subject</option>
                                        {uniqueNonLabSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-gray-400 uppercase mb-1.5 block">Division *</label>
                                    <select
                                        required
                                        value={newAssignment.division}
                                        onChange={e => handleDivisionChange(e.target.value)}
                                        disabled={!newAssignment.subject}
                                        className="w-full p-3.5 bg-gray-50 rounded-2xl font-bold ring-1 ring-gray-100 focus:ring-emerald-500 outline-none text-sm disabled:opacity-60"
                                    >
                                        <option value="">Select Division</option>
                                        {divisionsForSubject(newAssignment.subject).map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                            </div>
                            {/* Auto-filled info */}
                            {newAssignment.semester && (
                                <div className="flex gap-3">
                                    <div className="flex-1 p-3 bg-emerald-50 rounded-xl text-center">
                                        <p className="text-[10px] text-emerald-500 font-black uppercase">Semester</p>
                                        <p className="font-black text-emerald-700">{newAssignment.semester}</p>
                                    </div>
                                    <div className="flex-1 p-3 bg-emerald-50 rounded-xl text-center">
                                        <p className="text-[10px] text-emerald-500 font-black uppercase">Department</p>
                                        <p className="font-black text-emerald-700 text-xs">{newAssignment.department}</p>
                                    </div>
                                </div>
                            )}
                            {/* Description */}
                            <div>
                                <label className="text-[10px] font-black text-gray-400 uppercase mb-1.5 block">Description</label>
                                <textarea
                                    placeholder="Brief description of the assignment..."
                                    value={newAssignment.description}
                                    onChange={e => setNewAssignment(p => ({ ...p, description: e.target.value }))}
                                    rows={3}
                                    className="w-full p-3.5 bg-gray-50 rounded-2xl font-medium ring-1 ring-gray-100 focus:ring-emerald-500 outline-none text-sm resize-none"
                                />
                            </div>
                            {/* Marks + Deadline */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] font-black text-gray-400 uppercase mb-1.5 block">Max Marks *</label>
                                    <input
                                        required
                                        type="number"
                                        min={1}
                                        value={newAssignment.maxMarks}
                                        onChange={e => setNewAssignment(p => ({ ...p, maxMarks: e.target.value }))}
                                        className="w-full p-3.5 bg-gray-50 rounded-2xl font-bold ring-1 ring-gray-100 focus:ring-emerald-500 outline-none text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-gray-400 uppercase mb-1.5 block">Deadline *</label>
                                    <input
                                        required
                                        type="date"
                                        value={newAssignment.deadline}
                                        onChange={e => setNewAssignment(p => ({ ...p, deadline: e.target.value }))}
                                        className="w-full p-3.5 bg-gray-50 rounded-2xl font-bold ring-1 ring-gray-100 focus:ring-emerald-500 outline-none text-sm"
                                    />
                                </div>
                            </div>
                            {/* File upload */}
                            <div>
                                <label className="text-[10px] font-black text-gray-400 uppercase mb-1.5 block">Attachment (PDF / DOC)</label>
                                <label className="flex items-center justify-between p-3.5 bg-gray-50 rounded-2xl ring-1 ring-gray-100 cursor-pointer hover:bg-emerald-50 transition-colors">
                                    <span className="text-sm text-gray-400">{selectedFile ? selectedFile.name : 'Click to select file...'}</span>
                                    <FaUpload className="text-emerald-500" />
                                    <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={e => setSelectedFile(e.target.files[0])} />
                                </label>
                            </div>
                            {/* Buttons */}
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowCreateModal(false)}
                                    className="flex-1 py-3.5 text-gray-400 font-black text-sm hover:text-gray-600 uppercase tracking-wider">
                                    Cancel
                                </button>
                                <button type="submit" disabled={creating}
                                    className="flex-[2] py-3.5 bg-emerald-600 text-white rounded-2xl font-black text-sm hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 disabled:opacity-60 flex items-center justify-center gap-2">
                                    {creating ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Publishing...</> : <><FaUpload /> Publish Assignment</>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssignmentManagement;
