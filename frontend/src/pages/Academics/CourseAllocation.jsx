import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaProjectDiagram, FaSearch, FaFilter, FaFileCsv, FaBookOpen,
    FaFlask, FaUserTie, FaDoorOpen, FaGraduationCap, FaSyncAlt,
    FaPlus, FaEdit, FaTrashAlt, FaCheckCircle, FaExclamationTriangle,
    FaTimes, FaLayerGroup, FaBuilding, FaUserPlus
} from 'react-icons/fa';

const API_BASE = 'http://localhost:5001/api/academic';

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

    // Toggle division selection
    const handleToggleDivision = (div) => {
        setForm(prev => {
            const exists = prev.divisions.includes(div);
            return {
                ...prev,
                divisions: exists ? prev.divisions.filter(d => d !== div) : [...prev.divisions, div]
            };
        });
    };

    // Add custom division from input
    const handleAddCustomDivision = () => {
        const trimmed = divisionInput.trim().toUpperCase();
        if (!trimmed) return;
        if (!form.divisions.includes(trimmed)) {
            setForm(prev => ({ ...prev, divisions: [...prev.divisions, trimmed] }));
        }
        setDivisionInput('');
    };

    // Handle form submit (Create or Update)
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

    // Unassign an allocation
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

    // Export CSV
    const handleExportCSV = () => {
        if (!filteredAllocations.length) {
            toast.info('No data to export');
            return;
        }

        const headers = ['Subject Code', 'Subject Name', 'Semester', 'Type', 'Credits', 'Faculty Name', 'Faculty Position', 'Divisions', 'Room Number', 'Building'];
        const csvRows = [
            headers.join(','),
            ...filteredAllocations.map(a => [
                `"${a.subjectCode || ''}"`,
                `"${a.subjectName || a.subject || ''}"`,
                a.semester || '',
                a.isLab || a.subjectType === 'Lab' ? 'Lab' : 'Theory',
                a.credits || '',
                `"${a.faculty?.name || 'Unassigned'}"`,
                `"${a.faculty?.position || ''}"`,
                `"${(a.divisions || []).join('; ')}"`,
                `"${a.room?.roomNumber || (a.roomNames || []).join('; ') || ''}"`,
                `"${a.room?.buildingName || ''}"`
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
        <div className="p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6 bg-gray-50/50">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 text-2xl shadow-sm">
                        <FaProjectDiagram />
                    </div>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-black text-gray-900">Course Allocation</h1>
                            {meta.department && (
                                <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                                    {meta.department}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-gray-500 font-medium mt-1">
                            Define teaching assignments, multiple division mappings, and classroom allocations
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={fetchAllocations}
                        className="p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 transition-colors shadow-sm"
                        title="Refresh Data"
                    >
                        <FaSyncAlt className={loading ? 'animate-spin' : ''} />
                    </button>
                    <button
                        onClick={handleExportCSV}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-bold shadow-sm transition-all text-xs"
                    >
                        <FaFileCsv className="text-sm text-emerald-600" />
                        Export CSV
                    </button>
                    <button
                        onClick={handleOpenCreateModal}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-sm shadow-indigo-200 transition-all text-xs"
                    >
                        <FaPlus className="text-xs" />
                        Create Allocation
                    </button>
                </div>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Total Courses</p>
                    <h3 className="text-xl font-black text-gray-900 mt-1">{metrics.total}</h3>
                </div>

                <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Assigned</p>
                    <h3 className="text-xl font-black text-emerald-600 mt-1">{metrics.assignedCount}</h3>
                </div>

                <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Unassigned</p>
                    <h3 className="text-xl font-black text-amber-600 mt-1">{metrics.unassignedCount}</h3>
                </div>

                <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Theory</p>
                    <h3 className="text-xl font-black text-blue-600 mt-1">{metrics.theoryCount}</h3>
                </div>

                <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-purple-600">Labs</p>
                    <h3 className="text-xl font-black text-purple-600 mt-1">{metrics.labCount}</h3>
                </div>

                <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Active Faculty</p>
                    <h3 className="text-xl font-black text-gray-900 mt-1">{metrics.uniqueFaculty}</h3>
                </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-100 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="relative w-full md:w-80">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                    <input
                        type="text"
                        placeholder="Search subject, code, faculty, division, room..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                    />
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    <div className="flex items-center gap-2">
                        <FaFilter className="text-gray-400 text-xs" />
                        <span className="text-xs font-bold text-gray-500">Semester:</span>
                        <select
                            value={selectedSemester}
                            onChange={(e) => setSelectedSemester(e.target.value)}
                            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="ALL">All Semesters</option>
                            {semesters.map(sem => (
                                <option key={sem} value={sem}>Semester {sem}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-500">Type:</span>
                        <select
                            value={selectedType}
                            onChange={(e) => setSelectedType(e.target.value)}
                            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="ALL">All Types</option>
                            <option value="Theory">Theory</option>
                            <option value="Lab">Lab</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-gray-500">Status:</span>
                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="ALL">All Status</option>
                            <option value="Assigned">Assigned</option>
                            <option value="Unassigned">Unassigned</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Content Table */}
            {loading ? (
                <div className="bg-white rounded-3xl p-16 text-center border border-gray-100 shadow-sm">
                    <div className="inline-block animate-spin text-3xl text-indigo-600 mb-3">
                        <FaSyncAlt />
                    </div>
                    <p className="text-gray-500 font-medium text-sm">Loading course allocation records...</p>
                </div>
            ) : filteredAllocations.length === 0 ? (
                <div className="bg-white rounded-3xl p-16 text-center border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-gray-50 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
                        <FaBookOpen />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-1">No Course Allocations Found</h3>
                    <p className="text-xs text-gray-500 max-w-md mx-auto mb-4">
                        No course allocations match your search criteria. Click &quot;Create Allocation&quot; to set up a new subject allocation.
                    </p>
                    <button
                        onClick={handleOpenCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm"
                    >
                        <FaPlus /> Create Allocation
                    </button>
                </div>
            ) : (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-gray-600">
                            <thead className="bg-gray-50/80 text-gray-400 uppercase text-[10px] font-bold tracking-wider border-b border-gray-100">
                                <tr>
                                    <th className="px-6 py-4">Subject</th>
                                    <th className="px-6 py-4">Semester</th>
                                    <th className="px-6 py-4">Type</th>
                                    <th className="px-6 py-4">Assigned Faculty</th>
                                    <th className="px-6 py-4">Divisions</th>
                                    <th className="px-6 py-4">Room</th>
                                    <th className="px-6 py-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium">
                                {filteredAllocations.map((item) => {
                                    const isAssigned = Boolean(item.faculty && item.faculty.name);
                                    return (
                                        <tr key={item._id} className="hover:bg-gray-50/60 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-gray-900">
                                                    {item.subjectName || item.subject}
                                                </div>
                                                {item.subjectCode && (
                                                    <div className="text-[11px] font-semibold text-gray-400">
                                                        {item.subjectCode} • {item.credits || 3} Credits
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-700">
                                                    Sem {item.semester}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                {item.isLab || item.subjectType === 'Lab' ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-100">
                                                        <FaFlask className="text-[10px]" /> Lab
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                                                        <FaBookOpen className="text-[10px]" /> Theory
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                {isAssigned ? (
                                                    <div>
                                                        <div className="font-bold text-gray-900 text-sm">{item.faculty.name}</div>
                                                        <div className="text-[11px] text-gray-400 font-medium">{item.faculty.position}</div>
                                                    </div>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-xs text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-100">
                                                        <FaExclamationTriangle className="text-[10px]" /> Unassigned
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-wrap gap-1">
                                                    {(item.divisions || []).map((div, i) => (
                                                        <span
                                                            key={i}
                                                            className="px-2 py-0.5 rounded text-xs font-bold bg-blue-50 text-blue-700 border border-blue-100"
                                                        >
                                                            {div}
                                                        </span>
                                                    ))}
                                                    {(!item.divisions || item.divisions.length === 0) && (
                                                        <span className="text-xs text-gray-400">—</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {item.room ? (
                                                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-100">
                                                        <FaDoorOpen className="text-amber-600 text-xs" />
                                                        <span>{item.room.roomNumber}</span>
                                                        {item.room.buildingName && (
                                                            <span className="text-[10px] text-amber-600">({item.room.buildingName})</span>
                                                        )}
                                                    </div>
                                                ) : (item.roomNames || []).length > 0 ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-100">
                                                        <FaDoorOpen className="text-[10px]" />
                                                        {item.roomNames.join(', ')}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-gray-400">—</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    {isAssigned ? (
                                                        <>
                                                            <button
                                                                onClick={() => handleOpenEditModal(item)}
                                                                className="p-2 rounded-xl text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                                                                title="Edit Allocation"
                                                            >
                                                                <FaEdit size={14} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleUnassign(item._id, item.subjectName || item.subject)}
                                                                className="p-2 rounded-xl text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                                                title="Unassign Faculty & Room"
                                                            >
                                                                <FaTrashAlt size={13} />
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <button
                                                            onClick={() => handleOpenEditModal(item)}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white font-bold text-xs transition-all shadow-sm"
                                                        >
                                                            <FaUserPlus size={11} />
                                                            Assign
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* CREATE / EDIT ALLOCATION MODAL */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between sticky top-0 bg-white z-10">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                                    <FaProjectDiagram size={18} />
                                </div>
                                <div>
                                    <h2 className="text-lg font-black text-gray-900">
                                        {editingAllocationId ? 'Edit Course Allocation' : 'Create Course Allocation'}
                                    </h2>
                                    <p className="text-xs text-gray-500 font-medium">
                                        Assign teaching staff, multi-division groups, and classroom facilities
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="p-2 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                            >
                                <FaTimes />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-5">
                            {/* Academic Hierarchy Selection */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Academic Year</label>
                                    <select
                                        value={form.academicYear}
                                        onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500"
                                    >
                                        {meta.academicYears?.map(y => (
                                            <option key={y} value={y}>{y}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Semester</label>
                                    <select
                                        value={form.semester}
                                        onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500"
                                    >
                                        {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                                            <option key={s} value={s}>Semester {s}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Type</label>
                                    <select
                                        value={form.subjectType}
                                        onChange={(e) => setForm({ ...form, subjectType: e.target.value })}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500"
                                    >
                                        <option value="Theory">Theory Course</option>
                                        <option value="Lab">Laboratory Session</option>
                                    </select>
                                </div>
                            </div>

                            {/* Subject Quick Selector from Curriculum */}
                            {availableCurriculumSubjects.length > 0 && !editingAllocationId && (
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                                        Select Subject from Curriculum (Semester {form.semester})
                                    </label>
                                    <select
                                        onChange={(e) => {
                                            const selectedSubj = availableCurriculumSubjects.find(s => s.subjectName === e.target.value);
                                            if (selectedSubj) {
                                                setForm(prev => ({
                                                    ...prev,
                                                    subjectName: selectedSubj.subjectName,
                                                    subjectCode: selectedSubj.subjectCode || '',
                                                    credits: selectedSubj.credits || (selectedSubj.isLab ? 2 : 3),
                                                    subjectType: selectedSubj.isLab ? 'Lab' : 'Theory'
                                                }));
                                            }
                                        }}
                                        className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500"
                                    >
                                        <option value="">-- Choose from Curriculum --</option>
                                        {availableCurriculumSubjects.map((s, i) => (
                                            <option key={i} value={s.subjectName}>
                                                {s.subjectCode ? `[${s.subjectCode}] ` : ''}{s.subjectName} ({s.isLab ? 'Lab' : 'Theory'})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            {/* Subject Name & Code */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div className="sm:col-span-2">
                                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Subject Name *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Data Structures & Algorithms"
                                        value={form.subjectName}
                                        onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1.5">Subject Code</label>
                                    <input
                                        type="text"
                                        placeholder="e.g. CS201"
                                        value={form.subjectCode}
                                        onChange={(e) => setForm({ ...form, subjectCode: e.target.value.toUpperCase() })}
                                        className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500 uppercase"
                                    />
                                </div>
                            </div>

                            {/* Faculty Assignment */}
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1.5 flex items-center justify-between">
                                    <span>Assigned Teaching Staff</span>
                                    <span className="text-[10px] text-gray-400 font-medium">Filtered by department</span>
                                </label>
                                <select
                                    value={form.facultyId}
                                    onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500"
                                >
                                    <option value="">-- Leave Unassigned --</option>
                                    {meta.faculty?.map(f => (
                                        <option key={f._id} value={f._id}>
                                            {f.name} ({f.facultyPosition || 'Faculty'}) {f.staffId ? `• ID: ${f.staffId}` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Multi-Division Selector */}
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                                    Target Divisions (Assign to multiple divisions)
                                </label>
                                <div className="flex flex-wrap gap-2 mb-2">
                                    {meta.divisions?.map(d => {
                                        const isSelected = form.divisions.includes(d);
                                        return (
                                            <button
                                                key={d}
                                                type="button"
                                                onClick={() => handleToggleDivision(d)}
                                                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                                                    isSelected
                                                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-200'
                                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                }`}
                                            >
                                                {d} {isSelected ? '✓' : '+'}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        placeholder="Add custom division (e.g. 1CSE1)..."
                                        value={divisionInput}
                                        onChange={(e) => setDivisionInput(e.target.value)}
                                        className="flex-1 px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-900 uppercase"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAddCustomDivision}
                                        className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 rounded-xl text-xs font-bold text-gray-700 transition-colors"
                                    >
                                        Add
                                    </button>
                                </div>
                            </div>

                            {/* Physical Room Allocation */}
                            <div>
                                <label className="block text-xs font-bold text-gray-700 mb-1.5 flex items-center justify-between">
                                    <span>Classroom / Lab Facility</span>
                                    <span className="text-[10px] text-gray-400 font-medium">From Campus Facilities Master</span>
                                </label>
                                <select
                                    value={form.roomId}
                                    onChange={(e) => setForm({ ...form, roomId: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500"
                                >
                                    <option value="">-- No Room Assigned --</option>
                                    {meta.rooms?.map(r => (
                                        <option key={r._id} value={r._id}>
                                            {r.roomNumber} ({r.buildingName}) • {r.roomType} • Capacity: {r.capacity} students
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Modal Footer */}
                            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold text-xs hover:bg-gray-50 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm shadow-indigo-200 transition-all"
                                >
                                    {submitting ? 'Saving...' : (editingAllocationId ? 'Update Allocation' : 'Create Allocation')}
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
