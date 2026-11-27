import { useState, useEffect, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaProjectDiagram, FaSearch, FaFilter, FaFileCsv, FaBookOpen,
    FaFlask, FaUserTie, FaDoorOpen, FaSyncAlt,
    FaPlus, FaEdit, FaTrashAlt, FaCheckCircle, FaExclamationTriangle,
    FaTimes, FaLayerGroup, FaBuilding, FaUserPlus
} from 'react-icons/fa';

const API_BASE = `${API_BASE_URL}/api/academic`;

const initialFormState = {
    academicYear: '2026-2027',
    program: 'UG',
    course: 'B.Tech',
    department: '',
    specialization: 'Core',
    year: 1,
    semester: 1,
    subjectCode: '',
    subjectName: '',
    subjectType: 'Theory',
    credits: 3,
    facultyId: '',
    divisions: [],
    roomId: ''
};

const CourseAllocation = () => {
    const [allocations, setAllocations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [meta, setMeta] = useState({
        academicYears: ['2026-2027', '2025-2026'],
        curriculums: [],
        faculty: [],
        rooms: [],
        divisions: []
    });

    // Search and Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('ALL');
    const [selectedType, setSelectedType] = useState('ALL');
    const [selectedStatus, setSelectedStatus] = useState('ALL');

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingAllocationId, setEditingAllocationId] = useState(null);
    const [form, setForm] = useState(initialFormState);
    const [submitting, setSubmitting] = useState(false);
    const [divisionInput, setDivisionInput] = useState('');

    const token = localStorage.getItem('token');
    const authHeaders = useMemo(() => ({
        headers: { Authorization: `Bearer ${token}` }
    }), [token]);

    const fetchAllocations = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_BASE}/faculty/course-allocation`, authHeaders);
            setAllocations(res.data || []);
        } catch (error) {
            console.error('Error fetching course allocations:', error);
            toast.error(error.response?.data?.message || 'Failed to load course allocations');
        } finally {
            setLoading(false);
        }
    };

    const fetchMeta = async () => {
        try {
            const res = await axios.get(`${API_BASE}/faculty/course-allocation/meta`, authHeaders);
            if (res.data) {
                setMeta(res.data);
            }
        } catch (error) {
            console.error('Error fetching allocation metadata:', error);
        }
    };

    useEffect(() => {
        fetchAllocations();
        fetchMeta();
    }, []);

    // Available subjects for selected semester & program in the modal
    const availableCurriculumSubjects = useMemo(() => {
        if (!meta.curriculums) return [];
        const matched = meta.curriculums.filter(c =>
            Number(c.semester) === Number(form.semester) &&
            (!form.course || c.course === form.course)
        );
        const subjectsMap = new Map();
        matched.forEach(c => {
            (c.subjects || []).forEach(s => {
                const key = `${s.subjectCode || ''}|${s.subjectName}`;
                if (!subjectsMap.has(key)) {
                    subjectsMap.set(key, s);
                }
            });
        });
        return Array.from(subjectsMap.values());
    }, [meta.curriculums, form.semester, form.course]);

    // Unique semesters for table filter
    const semesters = useMemo(() => {
        const set = new Set();
        allocations.forEach(a => {
            if (a.semester) set.add(a.semester);
        });
        return Array.from(set).sort((a, b) => a - b);
    }, [allocations]);

    // Filtered Allocations for table view
    const filteredAllocations = useMemo(() => {
        return allocations.filter(item => {
            const searchLower = searchQuery.toLowerCase();
            const matchesSearch =
                !searchQuery ||
                (item.subjectName || item.subject || '').toLowerCase().includes(searchLower) ||
                (item.subjectCode || '').toLowerCase().includes(searchLower) ||
                (item.faculty?.name || '').toLowerCase().includes(searchLower) ||
                (item.divisions || []).some(d => d.toLowerCase().includes(searchLower)) ||
                (item.roomNames || []).some(r => r.toLowerCase().includes(searchLower));

            const matchesSemester = selectedSemester === 'ALL' || String(item.semester) === String(selectedSemester);
            const matchesType =
                selectedType === 'ALL' ||
                (selectedType === 'Lab' && (item.isLab || item.subjectType === 'Lab')) ||
                (selectedType === 'Theory' && (!item.isLab && item.subjectType !== 'Lab'));

            const isAssigned = Boolean(item.faculty && item.faculty.name);
            const matchesStatus =
                selectedStatus === 'ALL' ||
                (selectedStatus === 'Assigned' && isAssigned) ||
                (selectedStatus === 'Unassigned' && !isAssigned);

            return matchesSearch && matchesSemester && matchesType && matchesStatus;
        });
    }, [allocations, searchQuery, selectedSemester, selectedType, selectedStatus]);

    // Summary Metrics
    const metrics = useMemo(() => {
        const total = allocations.length;
        const assignedCount = allocations.filter(a => Boolean(a.faculty && a.faculty.name)).length;
        const unassignedCount = total - assignedCount;
        const theoryCount = allocations.filter(a => !a.isLab && a.subjectType !== 'Lab').length;
        const labCount = allocations.filter(a => a.isLab || a.subjectType === 'Lab').length;
        const uniqueFaculty = new Set(
            allocations.map(a => a.faculty?.name).filter(Boolean)
        ).size;

        return { total, assignedCount, unassignedCount, theoryCount, labCount, uniqueFaculty };
    }, [allocations]);

    // Open modal to Create new allocation
    const handleOpenCreateModal = () => {
        setEditingAllocationId(null);
        setForm({
            ...initialFormState,
            academicYear: meta.academicYears?.[0] || '2026-2027',
            department: allocations[0]?.department || ''
        });
        setDivisionInput('');
        setIsModalOpen(true);
    };

    // Open modal to Edit existing allocation / Assign Faculty
    const handleOpenEditModal = (item) => {
        setEditingAllocationId(item._id);
        setForm({
            academicYear: item.academicYear || '2026-2027',
            program: item.program || 'UG',
            course: item.course || 'B.Tech',
            department: item.department || '',
            specialization: item.specialization || 'Core',
            year: item.year || Math.ceil((item.semester || 1) / 2),
            semester: item.semester || 1,
            subjectCode: item.subjectCode || '',
            subjectName: item.subjectName || item.subject || '',
            subjectType: item.isLab || item.subjectType === 'Lab' ? 'Lab' : 'Theory',
            credits: item.credits || (item.isLab ? 2 : 3),
            facultyId: item.faculty?._id || '',
            divisions: item.divisions ? [...item.divisions] : [],
            roomId: item.room?._id || ''
        });
        setDivisionInput('');
        setIsModalOpen(true);
    };

    const handleToggleDivision = (div) => {
        setForm(prev => {
            const exists = prev.divisions.includes(div);
            return {
                ...prev,
                divisions: exists ? prev.divisions.filter(d => d !== div) : [...prev.divisions, div]
            };
        });
    };

    const handleAddCustomDivision = () => {
        const trimmed = divisionInput.trim().toUpperCase();
        if (!trimmed) return;
        if (!form.divisions.includes(trimmed)) {
            setForm(prev => ({ ...prev, divisions: [...prev.divisions, trimmed] }));
        }
        setDivisionInput('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.subjectName.trim()) {
            toast.error('Please specify a subject name');
            return;
        }

        setSubmitting(true);
        try {
            if (editingAllocationId) {
                await axios.put(`${API_BASE}/faculty/course-allocation/${editingAllocationId}`, form, authHeaders);
                toast.success('Course allocation updated successfully');
            } else {
                await axios.post(`${API_BASE}/faculty/course-allocation`, form, authHeaders);
                toast.success('Course allocation created successfully');
            }
            setIsModalOpen(false);
            fetchAllocations();
        } catch (error) {
            console.error('Save error:', error);
            toast.error(error.response?.data?.message || 'Failed to save course allocation');
        } finally {
            setSubmitting(false);
        }
    };

    const handleUnassign = async (id, subjectName) => {
        if (!window.confirm(`Are you sure you want to unassign faculty and room for "${subjectName}"?`)) {
            return;
        }
        try {
            await axios.delete(`${API_BASE}/faculty/course-allocation/${id}`, authHeaders);
            toast.success(`Unassigned "${subjectName}" successfully`);
            fetchAllocations();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to unassign allocation');
        }
    };

    const handleExportCSV = () => {
        if (!filteredAllocations.length) {
            toast.info('No data to export');
            return;
        }

        const headers = ['Subject Name', 'Subject Code', 'Semester', 'Type', 'Credits', 'Assigned Faculty', 'Divisions', 'Room'];
        const csvRows = [
            headers.join(','),
            ...filteredAllocations.map(a => [
                `"${a.subjectName || a.subject}"`,
                a.subjectCode || '',
                a.semester,
                a.isLab || a.subjectType === 'Lab' ? 'Lab' : 'Theory',
                a.credits || '',
                `"${a.faculty?.name || 'Unassigned'}"`,
                `"${(a.divisions || []).join('; ')}"`,
                `"${a.room?.roomNumber || (a.roomNames || []).join('; ') || ''}"`
            ].join(','))
        ];

        const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `Course_Allocations_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success('Course allocations exported successfully');
    };

    return (
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-xs">
                        <FaProjectDiagram />
                    </div>
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-2xl font-black text-gray-900">Course Allocation</h1>
                            {meta.department && (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                                    {meta.department}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                            Map curriculum subjects, instructor assignments, division cohorts, and lecture rooms
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-auto">
                    <button
                        onClick={fetchAllocations}
                        className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 transition-colors shadow-xs"
                        title="Refresh Allocations"
                    >
                        <FaSyncAlt className={loading ? 'animate-spin' : ''} size={12} />
                    </button>
                    <button
                        onClick={handleExportCSV}
                        className="inline-flex items-center gap-2 px-3.5 py-2 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 rounded-xl font-bold text-xs transition-colors shadow-xs"
                    >
                        <FaFileCsv className="text-emerald-600" size={13} /> Export CSV
                    </button>
                    <button
                        onClick={handleOpenCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs transition-colors shadow-xs shadow-indigo-200"
                    >
                        <FaPlus size={11} /> Create Allocation
                    </button>
                </div>
            </div>

            {/* Metrics KPI Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">Total Courses</span>
                    <span className="text-xl font-black text-gray-900 mt-1 block">{metrics.total}</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 block">Assigned</span>
                    <span className="text-xl font-black text-emerald-600 mt-1 block">{metrics.assignedCount}</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">Unassigned</span>
                    <span className="text-xl font-black text-amber-600 mt-1 block">{metrics.unassignedCount}</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 block">Theory</span>
                    <span className="text-xl font-black text-blue-600 mt-1 block">{metrics.theoryCount}</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 block">Lab Sessions</span>
                    <span className="text-xl font-black text-purple-600 mt-1 block">{metrics.labCount}</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">Assigned Faculty</span>
                    <span className="text-xl font-black text-gray-900 mt-1 block">{metrics.uniqueFaculty}</span>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Search by subject, code, instructor, division, or room..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 placeholder:text-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    {searchQuery && (
                        <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            <FaTimes size={12} />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <select
                        value={selectedSemester}
                        onChange={(e) => setSelectedSemester(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="ALL">All Semesters</option>
                        {semesters.map(sem => (
                            <option key={sem} value={sem}>Semester {sem}</option>
                        ))}
                    </select>

                    <select
                        value={selectedType}
                        onChange={(e) => setSelectedType(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="ALL">All Types</option>
                        <option value="Theory">Theory</option>
                        <option value="Lab">Lab</option>
                    </select>

                    <select
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className="bg-gray-50 border border-gray-200 text-gray-700 text-xs font-bold rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                    >
                        <option value="ALL">All Status</option>
                        <option value="Assigned">Assigned</option>
                        <option value="Unassigned">Unassigned</option>
                    </select>
                </div>
            </div>

            {/* Allocation Table */}
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="w-full overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="bg-gray-50/80 border-b border-gray-100 text-gray-400 uppercase text-[10px] font-bold tracking-wider">
                                <th className="px-5 py-3.5 min-w-[220px]">Course Subject</th>
                                <th className="px-5 py-3.5 w-24">Sem</th>
                                <th className="px-5 py-3.5 w-28">Type</th>
                                <th className="px-5 py-3.5 min-w-[200px]">Assigned Faculty</th>
                                <th className="px-5 py-3.5 min-w-[180px]">Divisions</th>
                                <th className="px-5 py-3.5 w-36">Room</th>
                                <th className="px-5 py-3.5 w-28 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 font-medium">
                            {filteredAllocations.length > 0 ? filteredAllocations.map((item) => {
                                const isAssigned = Boolean(item.faculty && item.faculty.name);
                                return (
                                    <tr key={item._id} className="hover:bg-indigo-50/20 transition-colors">
                                        <td className="px-5 py-3.5">
                                            <div className="font-bold text-gray-900 text-xs">
                                                {item.subjectName || item.subject}
                                            </div>
                                            {item.subjectCode && (
                                                <div className="text-[11px] text-gray-400 font-mono mt-0.5">
                                                    {item.subjectCode} • {item.credits || 3} Credits
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-gray-100 text-gray-700">
                                                Sem {item.semester}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            {item.isLab || item.subjectType === 'Lab' ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                                    <FaFlask size={9} /> Lab
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                                    <FaBookOpen size={9} /> Theory
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            {isAssigned ? (
                                                <div>
                                                    <div className="font-bold text-gray-900 text-xs">{item.faculty.name}</div>
                                                    <div className="text-[10px] text-gray-400 font-semibold">{item.faculty.position || 'Faculty'}</div>
                                                </div>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                                    <FaExclamationTriangle size={10} /> Unassigned
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="flex flex-wrap gap-1">
                                                {(item.divisions || []).map((div, i) => (
                                                    <span key={i} className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-700">
                                                        {div}
                                                    </span>
                                                ))}
                                                {(!item.divisions || item.divisions.length === 0) && (
                                                    <span className="text-gray-400 text-xs">—</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            {item.room ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-gray-50 text-gray-700 border border-gray-200">
                                                    <FaDoorOpen className="text-gray-400 text-[10px]" />
                                                    {item.room.roomNumber}
                                                </span>
                                            ) : (item.roomNames || []).length > 0 ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-gray-50 text-gray-700 border border-gray-200">
                                                    <FaDoorOpen className="text-gray-400 text-[10px]" />
                                                    {item.roomNames.join(', ')}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400 text-xs">—</span>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                {isAssigned ? (
                                                    <>
                                                        <button
                                                            onClick={() => handleOpenEditModal(item)}
                                                            className="p-1.5 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                                                            title="Edit Allocation"
                                                        >
                                                            <FaEdit size={13} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleUnassign(item._id, item.subjectName || item.subject)}
                                                            className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                                            title="Unassign Faculty & Room"
                                                        >
                                                            <FaTrashAlt size={12} />
                                                        </button>
                                                    </>
                                                ) : (
                                                    <button
                                                        onClick={() => handleOpenEditModal(item)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-700 font-bold text-[11px] transition-colors border border-indigo-200 cursor-pointer"
                                                    >
                                                        <FaUserPlus size={10} /> Assign
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan="7" className="px-6 py-16 text-center text-gray-400">
                                        <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-2 text-gray-300">
                                            <FaBookOpen size={20} />
                                        </div>
                                        <p className="font-bold text-gray-500 text-xs">No course allocations match your search criteria</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create / Edit Allocation Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-xs">
                    <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        {/* Header */}
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-lg">
                                    <FaProjectDiagram />
                                </div>
                                <div>
                                    <h2 className="text-lg font-black text-gray-900">
                                        {editingAllocationId ? 'Edit Course Allocation' : 'Create Course Allocation'}
                                    </h2>
                                    <p className="text-xs text-gray-400 font-medium">
                                        Assign teaching staff, multi-division groups, and classroom facilities
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                            >
                                <FaTimes size={16} />
                            </button>
                        </div>

                        {/* Scrollable Form Body */}
                        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 flex-1">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Academic Year</label>
                                    <input
                                        type="text"
                                        value={form.academicYear}
                                        onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Semester</label>
                                    <select
                                        value={form.semester}
                                        onChange={(e) => setForm({ ...form, semester: Number(e.target.value), year: Math.ceil(Number(e.target.value) / 2) })}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 cursor-pointer"
                                    >
                                        {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                                            <option key={s} value={s}>Semester {s}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Subject Quick Selector from Curriculum */}
                            {availableCurriculumSubjects.length > 0 && !editingAllocationId && (
                                <div className="bg-indigo-50/60 p-3 rounded-xl border border-indigo-100">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 block mb-1.5">
                                        Select from Semester {form.semester} Curriculum
                                    </span>
                                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                                        {availableCurriculumSubjects.map((s, idx) => (
                                            <button
                                                type="button"
                                                key={idx}
                                                onClick={() => setForm({
                                                    ...form,
                                                    subjectName: s.subjectName,
                                                    subjectCode: s.subjectCode || '',
                                                    subjectType: s.type || (s.isLab ? 'Lab' : 'Theory'),
                                                    credits: s.credits || (s.isLab ? 2 : 3)
                                                })}
                                                className={`text-[11px] font-bold px-2 py-1 rounded-lg border transition-all ${
                                                    form.subjectName === s.subjectName
                                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                                        : 'bg-white text-gray-700 border-gray-200 hover:border-indigo-300'
                                                }`}
                                            >
                                                {s.subjectName}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Subject Name *</label>
                                    <input
                                        type="text"
                                        value={form.subjectName}
                                        onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                                        placeholder="e.g. Advanced Data Structures"
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Subject Code</label>
                                    <input
                                        type="text"
                                        value={form.subjectCode}
                                        onChange={(e) => setForm({ ...form, subjectCode: e.target.value })}
                                        placeholder="e.g. CS501"
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 font-mono"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Subject Type</label>
                                    <select
                                        value={form.subjectType}
                                        onChange={(e) => setForm({ ...form, subjectType: e.target.value })}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 cursor-pointer"
                                    >
                                        <option value="Theory">Theory</option>
                                        <option value="Lab">Lab</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[11px] font-bold text-gray-500 block mb-1">Credits</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="6"
                                        value={form.credits}
                                        onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800"
                                    />
                                </div>
                            </div>

                            {/* Faculty Assignment */}
                            <div>
                                <label className="text-[11px] font-bold text-gray-500 block mb-1">Assign Faculty Member</label>
                                <select
                                    value={form.facultyId}
                                    onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 cursor-pointer"
                                >
                                    <option value="">-- Select Department Faculty --</option>
                                    {(meta.faculty || []).map(f => (
                                        <option key={f._id} value={f._id}>
                                            {f.name} ({f.position || f.facultyPosition || 'Faculty'})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Divisions Selection */}
                            <div>
                                <label className="text-[11px] font-bold text-gray-500 block mb-1">Cohort Divisions</label>
                                <div className="flex flex-wrap gap-1.5 mb-2">
                                    {(meta.divisions || []).map(div => {
                                        const isSelected = form.divisions.includes(div);
                                        return (
                                            <button
                                                type="button"
                                                key={div}
                                                onClick={() => handleToggleDivision(div)}
                                                className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-300'
                                                }`}
                                            >
                                                {div}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        placeholder="Add other division (e.g. 1CSE3)"
                                        value={divisionInput}
                                        onChange={(e) => setDivisionInput(e.target.value)}
                                        className="flex-1 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddCustomDivision}
                                        className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                                    >
                                        Add
                                    </button>
                                </div>
                            </div>

                            {/* Room Selection */}
                            <div>
                                <label className="text-[11px] font-bold text-gray-500 block mb-1">Lecture Room / Lab Hall</label>
                                <select
                                    value={form.roomId}
                                    onChange={(e) => setForm({ ...form, roomId: e.target.value })}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 cursor-pointer"
                                >
                                    <option value="">-- Unassigned (Schedule Later) --</option>
                                    {(meta.rooms || []).map(r => (
                                        <option key={r._id} value={r._id}>
                                            {r.roomNumber} ({r.buildingName || 'Campus'} - Capacity {r.capacity || 'N/A'})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Footer Buttons */}
                            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 border border-gray-200 text-gray-700 rounded-xl text-xs font-bold hover:bg-gray-50 transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer"
                                >
                                    {submitting ? 'Saving...' : editingAllocationId ? 'Save Changes' : 'Create Allocation'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CourseAllocation;
