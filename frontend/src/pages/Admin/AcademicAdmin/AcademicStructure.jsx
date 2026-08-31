import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaBookOpen, FaLayerGroup, FaUniversity, FaGraduationCap, FaCodeBranch,
    FaPlus, FaEdit, FaTrash, FaSave, FaSync, FaCheckCircle, FaTimes,
    FaSearch, FaCheck, FaExclamationTriangle, FaListUl, FaDatabase, FaShieldAlt
} from 'react-icons/fa';

const AcademicStructure = () => {
    const [activeTab, setActiveTab] = useState('curriculum'); // 'curriculum', 'programs', 'courses', 'departments', 'specializations', 'subjects'
    
    // Master data state
    const [programs, setPrograms] = useState([]);
    const [courses, setCourses] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [specializations, setSpecializations] = useState([]);
    const [subjectsList, setSubjectsList] = useState([]);
    const [loading, setLoading] = useState(false);

    // Curriculum Mapping cascading selector state
    const [selectedProgram, setSelectedProgram] = useState('');
    const [selectedCourse, setSelectedCourse] = useState('');
    const [selectedDepartment, setSelectedDepartment] = useState('');
    const [selectedSpecialization, setSelectedSpecialization] = useState('Core');
    const [selectedYear, setSelectedYear] = useState('1');
    const [selectedSemester, setSelectedSemester] = useState('1');
    const [mappedSubjects, setMappedSubjects] = useState([]);
    const [curriculumLoading, setCurriculumLoading] = useState(false);
    const [savingCurriculum, setSavingCurriculum] = useState(false);

    // Modals for CRUD operations
    const [modalType, setModalType] = useState(null); // 'program', 'course', 'dept', 'spec', 'subject'
    const [editingItem, setEditingItem] = useState(null);
    const [modalForm, setModalForm] = useState({});

    useEffect(() => {
        fetchAllMasterData();
    }, []);

    const fetchAllMasterData = async () => {
        setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const [pRes, cRes, dRes, sRes, subRes] = await Promise.all([
                axios.get('http://localhost:5001/api/academic-master/programs?all=true', { headers: { Authorization: `Bearer ${token}` } }),
                axios.get('http://localhost:5001/api/academic-master/courses?all=true', { headers: { Authorization: `Bearer ${token}` } }),
                axios.get('http://localhost:5001/api/academic-master/departments?all=true', { headers: { Authorization: `Bearer ${token}` } }),
                axios.get('http://localhost:5001/api/academic-master/specializations?all=true', { headers: { Authorization: `Bearer ${token}` } }),
                axios.get('http://localhost:5001/api/subjects', { headers: { Authorization: `Bearer ${token}` } })
            ]);
            setPrograms(pRes.data);
            setCourses(cRes.data);
            setDepartments(dRes.data);
            setSpecializations(sRes.data);
            setSubjectsList(subRes.data);

            // Default selections if available
            if (pRes.data.length > 0 && !selectedProgram) setSelectedProgram(pRes.data[0].name);
        } catch (error) {
            console.error('Error fetching academic master data:', error);
            toast.error('Failed to load academic master data');
        } finally {
            setLoading(false);
        }
    };

    // Auto-update courses when program changes
    useEffect(() => {
        if (selectedProgram) {
            const availCourses = courses.filter(c => c.program === selectedProgram);
            if (availCourses.length > 0) {
                if (!availCourses.some(c => c.name === selectedCourse)) {
                    setSelectedCourse(availCourses[0].name);
                }
            } else {
                setSelectedCourse('');
            }
        }
    }, [selectedProgram, courses]);

    // Auto-update departments when course changes
    useEffect(() => {
        if (selectedCourse) {
            const availDepts = departments.filter(d => !d.courses || d.courses.length === 0 || d.courses.includes(selectedCourse));
            const list = availDepts.length > 0 ? availDepts : departments;
            if (list.length > 0 && (!selectedDepartment || !list.some(d => d.name === selectedDepartment))) {
                setSelectedDepartment(list[0].name);
            }
        }
    }, [selectedCourse, departments]);

    // Auto-update specializations when department changes
    useEffect(() => {
        if (selectedDepartment) {
            const availSpecs = specializations.filter(s => s.department === selectedDepartment);
            if (!availSpecs.some(s => s.name === 'Core')) {
                availSpecs.unshift({ name: 'Core' });
            }
            if (!selectedSpecialization || !availSpecs.some(s => s.name === selectedSpecialization)) {
                setSelectedSpecialization('Core');
            }
        }
    }, [selectedDepartment, specializations]);

    // Fetch curriculum mapped subjects whenever cascading parameters change
    useEffect(() => {
        if (selectedProgram && selectedCourse && selectedDepartment && selectedSemester) {
            fetchCurriculumMapping();
        }
    }, [selectedProgram, selectedCourse, selectedDepartment, selectedSpecialization, selectedYear, selectedSemester]);

    const fetchCurriculumMapping = async () => {
        setCurriculumLoading(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.get('http://localhost:5001/api/academic-master/curriculum/subjects', {
                params: {
                    program: selectedProgram,
                    course: selectedCourse,
                    department: selectedDepartment,
                    specialization: selectedSpecialization || 'Core',
                    year: selectedYear,
                    semester: selectedSemester
                },
                headers: { Authorization: `Bearer ${token}` }
            });
            setMappedSubjects(res.data || []);
        } catch (error) {
            console.error('Error fetching curriculum subjects:', error);
            setMappedSubjects([]);
        } finally {
            setCurriculumLoading(false);
        }
    };

    const handleSaveCurriculum = async () => {
        if (mappedSubjects.length === 0) {
            toast.error('Curriculum must contain at least one subject');
            return;
        }

        setSavingCurriculum(true);
        try {
            const token = localStorage.getItem('token');
            await axios.post('http://localhost:5001/api/academic-master/curriculums', {
                program: selectedProgram,
                course: selectedCourse,
                department: selectedDepartment,
                specialization: selectedSpecialization || 'Core',
                year: Number(selectedYear),
                semester: Number(selectedSemester),
                subjects: mappedSubjects
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('Curriculum mapping saved to database successfully!');
            fetchAllMasterData();
        } catch (error) {
            console.error('Error saving curriculum:', error);
            toast.error(error.response?.data?.message || 'Failed to save curriculum');
        } finally {
            setSavingCurriculum(false);
        }
    };

    const handleAddSubjectToCurriculum = (subject) => {
        if (mappedSubjects.some(s => s.subjectCode === subject.subjectCode)) {
            toast.info(`Subject ${subject.subjectCode} is already in this curriculum`);
            return;
        }
        setMappedSubjects(prev => [...prev, {
            subjectCode: subject.subjectCode,
            subjectName: subject.subjectName,
            credits: subject.credits || 0,
            isTheory: subject.isTheory !== false,
            isPractical: !!subject.isPractical,
            isLab: !!subject.isLab,
            subjectType: subject.isLab ? 'Lab' : 'Core'
        }]);
    };

    const handleRemoveSubjectFromCurriculum = (subjectCode) => {
        setMappedSubjects(prev => prev.filter(s => s.subjectCode !== subjectCode));
    };

    // Generic Modal Handlers
    const handleOpenModal = (type, item = null) => {
        setModalType(type);
        setEditingItem(item);
        if (type === 'program') {
            setModalForm(item ? { name: item.name, code: item.code, description: item.description || '' } : { name: '', code: '', description: '' });
        } else if (type === 'course') {
            setModalForm(item ? { name: item.name, code: item.code, program: item.program, durationYears: item.durationYears, totalSemesters: item.totalSemesters } : { name: '', code: '', program: selectedProgram || 'UG', durationYears: 4, totalSemesters: 8 });
        } else if (type === 'dept') {
            setModalForm(item ? { name: item.name, code: item.code, shortForm: item.shortForm, courses: item.courses || [] } : { name: '', code: '', shortForm: '', courses: selectedCourse ? [selectedCourse] : [] });
        } else if (type === 'spec') {
            setModalForm(item ? { name: item.name, code: item.code, department: item.department } : { name: '', code: '', department: selectedDepartment || '' });
        } else if (type === 'subject') {
            setModalForm(item ? { ...item } : {
                subjectCode: '',
                subjectName: '',
                credits: 4,
                isTheory: true,
                isPractical: false,
                isLab: false,
                program: selectedProgram || 'UG',
                course: selectedCourse || 'B.Tech',
                department: selectedDepartment || '',
                specialization: selectedSpecialization || 'Core',
                year: Number(selectedYear) || 1,
                semester: Number(selectedSemester) || 1
            });
        }
    };

    const handleModalSubmit = async (e) => {
        e.preventDefault();
        try {
            const token = localStorage.getItem('token');
            const config = { headers: { Authorization: `Bearer ${token}` } };
            
            if (modalType === 'program') {
                if (editingItem) {
                    await axios.put(`http://localhost:5001/api/academic-master/programs/${editingItem._id}`, modalForm, config);
                    toast.success('Program updated');
                } else {
                    await axios.post('http://localhost:5001/api/academic-master/programs', modalForm, config);
                    toast.success('Program created');
                }
            } else if (modalType === 'course') {
                if (editingItem) {
                    await axios.put(`http://localhost:5001/api/academic-master/courses/${editingItem._id}`, modalForm, config);
                    toast.success('Course updated');
                } else {
                    await axios.post('http://localhost:5001/api/academic-master/courses', modalForm, config);
                    toast.success('Course created');
                }
            } else if (modalType === 'dept') {
                if (editingItem) {
                    await axios.put(`http://localhost:5001/api/academic-master/departments/${editingItem._id}`, modalForm, config);
                    toast.success('Department updated');
                } else {
                    await axios.post('http://localhost:5001/api/academic-master/departments', modalForm, config);
                    toast.success('Department created');
                }
            } else if (modalType === 'spec') {
                if (editingItem) {
                    await axios.put(`http://localhost:5001/api/academic-master/specializations/${editingItem._id}`, modalForm, config);
                    toast.success('Specialization updated');
                } else {
                    await axios.post('http://localhost:5001/api/academic-master/specializations', modalForm, config);
                    toast.success('Specialization created');
                }
            } else if (modalType === 'subject') {
                if (editingItem && editingItem._id) {
                    await axios.put(`http://localhost:5001/api/subjects/${editingItem._id}`, modalForm, config);
                    toast.success('Subject updated');
                } else {
                    await axios.post('http://localhost:5001/api/subjects', modalForm, config);
                    toast.success('Subject created');
                }
            }

            setModalType(null);
            fetchAllMasterData();
        } catch (error) {
            console.error('Error saving item:', error);
            toast.error(error.response?.data?.message || 'Failed to save entity');
        }
    };

    const handleDeleteEntity = async (type, id) => {
        if (!window.confirm('Are you sure you want to delete this record?')) return;
        try {
            const token = localStorage.getItem('token');
            const config = { headers: { Authorization: `Bearer ${token}` } };
            if (type === 'program') await axios.delete(`http://localhost:5001/api/academic-master/programs/${id}`, config);
            if (type === 'course') await axios.delete(`http://localhost:5001/api/academic-master/courses/${id}`, config);
            if (type === 'dept') await axios.delete(`http://localhost:5001/api/academic-master/departments/${id}`, config);
            if (type === 'spec') await axios.delete(`http://localhost:5001/api/academic-master/specializations/${id}`, config);
            if (type === 'subject') await axios.delete(`http://localhost:5001/api/subjects/${id}`, config);
            toast.success('Record deleted successfully');
            fetchAllMasterData();
        } catch (error) {
            console.error('Delete error:', error);
            toast.error('Failed to delete record');
        }
    };

    const handleTriggerLegacyImport = async () => {
        if (!window.confirm('Run database curriculum synchronization from legacy files?')) return;
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post('http://localhost:5001/api/academic-master/import-legacy', {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success(`Migration completed! Created ${res.data.totalCurriculumsCreated} curriculums.`);
            fetchAllMasterData();
        } catch (error) {
            console.error('Import error:', error);
            toast.error('Migration failed');
        }
    };

    return (
        <div className="p-6 space-y-6">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-purple-800 via-indigo-800 to-blue-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-2xl">
                                <FaBookOpen className="text-2xl text-purple-200" />
                            </div>
                            <span className="text-xs font-black uppercase tracking-widest text-purple-200">Academic Administration</span>
                        </div>
                        <h1 className="text-3xl font-black tracking-tight">Academic Structure & Curriculum Management</h1>
                        <p className="text-purple-100 text-sm mt-1">
                            Database-backed master hierarchy: Program → Course → Department → Specialization → Year → Semester → Subjects.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleTriggerLegacyImport}
                            className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-xs font-bold transition-all"
                            title="Synchronize database from curriculum repository"
                        >
                            <FaDatabase />
                            <span>Sync Database</span>
                        </button>
                        <button
                            onClick={fetchAllMasterData}
                            className="p-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm transition-all"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                        </button>
                    </div>
                </div>

                {/* Quick Navigation Tabs */}
                <div className="flex items-center gap-2 mt-6 pt-6 border-t border-white/10 overflow-x-auto">
                    {[
                        { id: 'curriculum', label: 'Curriculum Mapping', icon: <FaLayerGroup /> },
                        { id: 'programs', label: `Programs (${programs.length})`, icon: <FaGraduationCap /> },
                        { id: 'courses', label: `Courses (${courses.length})`, icon: <FaBookOpen /> },
                        { id: 'departments', label: `Departments (${departments.length})`, icon: <FaUniversity /> },
                        { id: 'specializations', label: `Specializations (${specializations.length})`, icon: <FaCodeBranch /> },
                        { id: 'subjects', label: `Subject Master (${subjectsList.length})`, icon: <FaListUl /> }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all whitespace-nowrap ${
                                activeTab === tab.id
                                    ? 'bg-white text-purple-900 shadow-md'
                                    : 'bg-white/10 hover:bg-white/20 text-purple-100'
                            }`}
                        >
                            {tab.icon}
                            <span>{tab.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* TAB 1: CURRICULUM MAPPING */}
            {activeTab === 'curriculum' && (
                <div className="space-y-6">
                    {/* Cascading Hierarchy Selector */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div>
                                <h2 className="text-base font-black text-gray-900">Academic Hierarchy Selection</h2>
                                <p className="text-xs text-gray-500 font-medium">Select academic combination to view and configure authoritative curriculum subjects in database.</p>
                            </div>
                            <button
                                onClick={handleSaveCurriculum}
                                disabled={savingCurriculum}
                                className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-500/20 disabled:opacity-50"
                            >
                                <FaSave />
                                <span>{savingCurriculum ? 'Saving...' : 'Save Curriculum Mapping'}</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">1. Program</label>
                                <select
                                    value={selectedProgram}
                                    onChange={(e) => setSelectedProgram(e.target.value)}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:border-purple-500"
                                >
                                    {programs.map(p => <option key={p._id || p.name} value={p.name}>{p.name}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">2. Course</label>
                                <select
                                    value={selectedCourse}
                                    onChange={(e) => setSelectedCourse(e.target.value)}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:border-purple-500"
                                >
                                    {courses.filter(c => !selectedProgram || c.program === selectedProgram).map(c => (
                                        <option key={c._id || c.name} value={c.name}>{c.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">3. Department</label>
                                <select
                                    value={selectedDepartment}
                                    onChange={(e) => setSelectedDepartment(e.target.value)}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:border-purple-500"
                                >
                                    {departments.map(d => (
                                        <option key={d._id || d.name} value={d.name}>{d.name} ({d.code})</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">4. Specialization</label>
                                <select
                                    value={selectedSpecialization}
                                    onChange={(e) => setSelectedSpecialization(e.target.value)}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-purple-800 focus:bg-white focus:border-purple-500"
                                >
                                    <option value="Core">Core</option>
                                    {specializations.filter(s => s.department === selectedDepartment && s.name !== 'Core').map(s => (
                                        <option key={s._id || s.name} value={s.name}>{s.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">5. Year of Study</label>
                                <select
                                    value={selectedYear}
                                    onChange={(e) => setSelectedYear(e.target.value)}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
                                >
                                    <option value="1">1st Year</option>
                                    <option value="2">2nd Year</option>
                                    <option value="3">3rd Year</option>
                                    <option value="4">4th Year</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">6. Semester</label>
                                <select
                                    value={selectedSemester}
                                    onChange={(e) => setSelectedSemester(e.target.value)}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
                                >
                                    {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
                                        <option key={s} value={s}>Semester {s}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Active Curriculum Subjects Table & Palette */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Left: Active Curriculum Subjects */}
                        <div className="lg:col-span-8 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <h3 className="text-base font-black text-gray-900">
                                        Mapped Subjects ({mappedSubjects.length})
                                    </h3>
                                    <p className="text-xs text-gray-500 font-medium">
                                        {selectedProgram} • {selectedCourse} • {selectedDepartment} • {selectedSpecialization} • Year {selectedYear} • Sem {selectedSemester}
                                    </p>
                                </div>
                                <button
                                    onClick={() => handleOpenModal('subject')}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-xl text-xs font-bold transition-all"
                                >
                                    <FaPlus size={10} />
                                    <span>Create New Subject</span>
                                </button>
                            </div>

                            {curriculumLoading ? (
                                <div className="p-12 text-center text-gray-400 text-xs font-bold">
                                    Loading mapped subjects from database...
                                </div>
                            ) : mappedSubjects.length === 0 ? (
                                <div className="p-12 text-center text-gray-400 text-xs font-bold">
                                    No subjects currently mapped to this academic combination. Select subjects from the catalog on the right to add.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs text-left border-collapse">
                                        <thead>
                                            <tr className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] border-b border-gray-100">
                                                <th className="py-3 px-4">Subject Code</th>
                                                <th className="py-3 px-4">Subject Name</th>
                                                <th className="py-3 px-4 text-center">Credits</th>
                                                <th className="py-3 px-4">Type</th>
                                                <th className="py-3 px-4 text-center">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                            {mappedSubjects.map((s) => (
                                                <tr key={s.subjectCode} className="hover:bg-gray-50/50">
                                                    <td className="py-3 px-4 font-mono font-bold text-purple-700">
                                                        {s.subjectCode}
                                                    </td>
                                                    <td className="py-3 px-4 font-bold text-gray-900">
                                                        {s.subjectName}
                                                    </td>
                                                    <td className="py-3 px-4 text-center">
                                                        <span className="px-2 py-0.5 bg-gray-100 rounded text-[11px] font-bold">
                                                            {s.credits || 0}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4">
                                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                            s.isLab ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                                                        }`}>
                                                            {s.isLab ? 'Lab' : 'Theory'}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 text-center">
                                                        <button
                                                            onClick={() => handleRemoveSubjectFromCurriculum(s.subjectCode)}
                                                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                                            title="Remove from Curriculum"
                                                        >
                                                            <FaTimes size={12} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Right: Subject Catalog Palette */}
                        <div className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
                            <div>
                                <h3 className="text-sm font-black text-gray-900">Subject Repository</h3>
                                <p className="text-xs text-gray-500 font-medium">Click to add subjects into active curriculum.</p>
                            </div>

                            <div className="max-h-[450px] overflow-y-auto divide-y divide-gray-100 border rounded-xl">
                                {subjectsList.slice(0, 50).map((sub) => {
                                    const isAdded = mappedSubjects.some(m => m.subjectCode === sub.subjectCode);
                                    return (
                                        <div key={sub._id} className="p-3 flex items-center justify-between hover:bg-gray-50 text-xs">
                                            <div>
                                                <p className="font-mono font-bold text-gray-900">{sub.subjectCode}</p>
                                                <p className="text-gray-600 truncate max-w-[180px]">{sub.subjectName}</p>
                                            </div>
                                            <button
                                                onClick={() => handleAddSubjectToCurriculum(sub)}
                                                disabled={isAdded}
                                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                                    isAdded 
                                                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                        : 'bg-purple-50 hover:bg-purple-600 hover:text-white text-purple-700'
                                                }`}
                                            >
                                                {isAdded ? 'Added' : '+ Add'}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: PROGRAMS */}
            {activeTab === 'programs' && (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                        <h3 className="text-base font-black text-gray-900">Registered Programs ({programs.length})</h3>
                        <button
                            onClick={() => handleOpenModal('program')}
                            className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-500/20"
                        >
                            <FaPlus />
                            <span>Add Program</span>
                        </button>
                    </div>

                    <div className="divide-y divide-gray-100">
                        {programs.map((p) => (
                            <div key={p._id} className="p-4 flex items-center justify-between hover:bg-gray-50">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="px-2 py-0.5 bg-purple-100 text-purple-800 font-mono font-bold text-xs rounded">
                                            {p.code || p.name}
                                        </span>
                                        <h4 className="font-black text-gray-900 text-sm">{p.name}</h4>
                                    </div>
                                    {p.description && <p className="text-xs text-gray-500 mt-0.5">{p.description}</p>}
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => handleOpenModal('program', p)}
                                        className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                    >
                                        <FaEdit size={14} />
                                    </button>
                                    <button
                                        onClick={() => handleDeleteEntity('program', p._id)}
                                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                    >
                                        <FaTrash size={14} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* TAB 3: COURSES */}
            {activeTab === 'courses' && (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                        <h3 className="text-base font-black text-gray-900">Academic Courses ({courses.length})</h3>
                        <button
                            onClick={() => handleOpenModal('course')}
                            className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-500/20"
                        >
                            <FaPlus />
                            <span>Add Course</span>
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] border-b border-gray-100">
                                    <th className="py-3.5 px-4">Course Name</th>
                                    <th className="py-3.5 px-4">Code</th>
                                    <th className="py-3.5 px-4">Program</th>
                                    <th className="py-3.5 px-4 text-center">Duration</th>
                                    <th className="py-3.5 px-4 text-center">Total Semesters</th>
                                    <th className="py-3.5 px-4 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium">
                                {courses.map((c) => (
                                    <tr key={c._id} className="hover:bg-gray-50/50">
                                        <td className="py-3.5 px-4 font-bold text-gray-900">{c.name}</td>
                                        <td className="py-3.5 px-4 font-mono text-purple-700 font-bold">{c.code || c.name}</td>
                                        <td className="py-3.5 px-4 font-semibold text-gray-700">{c.program}</td>
                                        <td className="py-3.5 px-4 text-center">{c.durationYears} Years</td>
                                        <td className="py-3.5 px-4 text-center">{c.totalSemesters} Semesters</td>
                                        <td className="py-3.5 px-4 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button onClick={() => handleOpenModal('course', c)} className="p-1.5 text-gray-400 hover:text-blue-600">
                                                    <FaEdit size={14} />
                                                </button>
                                                <button onClick={() => handleDeleteEntity('course', c._id)} className="p-1.5 text-gray-400 hover:text-red-600">
                                                    <FaTrash size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 4: DEPARTMENTS */}
            {activeTab === 'departments' && (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                        <div>
                            <h3 className="text-base font-black text-gray-900">Departments ({departments.length})</h3>
                            <p className="text-xs text-gray-500 font-medium">Unique department codes are used by student enrollment ID generation.</p>
                        </div>
                        <button
                            onClick={() => handleOpenModal('dept')}
                            className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-500/20"
                        >
                            <FaPlus />
                            <span>Add Department</span>
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] border-b border-gray-100">
                                    <th className="py-3.5 px-4">Dept Code</th>
                                    <th className="py-3.5 px-4">Short</th>
                                    <th className="py-3.5 px-4">Department Name</th>
                                    <th className="py-3.5 px-4">Linked Courses</th>
                                    <th className="py-3.5 px-4 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium">
                                {departments.map((d) => (
                                    <tr key={d._id} className="hover:bg-gray-50/50">
                                        <td className="py-3.5 px-4 font-mono font-bold text-purple-700">{d.code}</td>
                                        <td className="py-3.5 px-4 font-mono font-bold text-gray-600">{d.shortForm || '—'}</td>
                                        <td className="py-3.5 px-4 font-bold text-gray-900">{d.name}</td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex flex-wrap gap-1">
                                                {d.courses?.map(courseName => (
                                                    <span key={courseName} className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-[10px] font-semibold">
                                                        {courseName}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button onClick={() => handleOpenModal('dept', d)} className="p-1.5 text-gray-400 hover:text-blue-600">
                                                    <FaEdit size={14} />
                                                </button>
                                                <button onClick={() => handleDeleteEntity('dept', d._id)} className="p-1.5 text-gray-400 hover:text-red-600">
                                                    <FaTrash size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 5: SPECIALIZATIONS */}
            {activeTab === 'specializations' && (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                        <h3 className="text-base font-black text-gray-900">Department Specializations ({specializations.length})</h3>
                        <button
                            onClick={() => handleOpenModal('spec')}
                            className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-500/20"
                        >
                            <FaPlus />
                            <span>Add Specialization</span>
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] border-b border-gray-100">
                                    <th className="py-3.5 px-4">Specialization Name</th>
                                    <th className="py-3.5 px-4">Code</th>
                                    <th className="py-3.5 px-4">Department</th>
                                    <th className="py-3.5 px-4 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium">
                                {specializations.map((s) => (
                                    <tr key={s._id} className="hover:bg-gray-50/50">
                                        <td className="py-3.5 px-4 font-bold text-gray-900">{s.name}</td>
                                        <td className="py-3.5 px-4 font-mono font-bold text-purple-700">{s.code || '—'}</td>
                                        <td className="py-3.5 px-4 font-semibold text-gray-700">{s.department}</td>
                                        <td className="py-3.5 px-4 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button onClick={() => handleOpenModal('spec', s)} className="p-1.5 text-gray-400 hover:text-blue-600">
                                                    <FaEdit size={14} />
                                                </button>
                                                <button onClick={() => handleDeleteEntity('spec', s._id)} className="p-1.5 text-gray-400 hover:text-red-600">
                                                    <FaTrash size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 6: SUBJECT MASTER */}
            {activeTab === 'subjects' && (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                        <h3 className="text-base font-black text-gray-900">Database Subject Master ({subjectsList.length})</h3>
                        <button
                            onClick={() => handleOpenModal('subject')}
                            className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-500/20"
                        >
                            <FaPlus />
                            <span>Add Subject</span>
                        </button>
                    </div>

                    <div className="overflow-x-auto max-h-[600px]">
                        <table className="w-full text-xs text-left border-collapse">
                            <thead className="sticky top-0 bg-gray-50 text-gray-400 font-bold uppercase text-[10px] border-b border-gray-100">
                                <tr>
                                    <th className="py-3.5 px-4">Code</th>
                                    <th className="py-3.5 px-4">Subject Name</th>
                                    <th className="py-3.5 px-4">Department</th>
                                    <th className="py-3.5 px-4">Sem</th>
                                    <th className="py-3.5 px-4 text-center">Credits</th>
                                    <th className="py-3.5 px-4">Type</th>
                                    <th className="py-3.5 px-4 text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium">
                                {subjectsList.slice(0, 100).map((sub) => (
                                    <tr key={sub._id} className="hover:bg-gray-50/50">
                                        <td className="py-3.5 px-4 font-mono font-bold text-purple-700">{sub.subjectCode}</td>
                                        <td className="py-3.5 px-4 font-bold text-gray-900">{sub.subjectName}</td>
                                        <td className="py-3.5 px-4 text-gray-700">{sub.department}</td>
                                        <td className="py-3.5 px-4">Sem {sub.semester}</td>
                                        <td className="py-3.5 px-4 text-center font-bold">{sub.credits || 0}</td>
                                        <td className="py-3.5 px-4">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                sub.isLab ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                                            }`}>
                                                {sub.isLab ? 'Lab' : 'Theory'}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-center">
                                            <div className="flex items-center justify-center gap-2">
                                                <button onClick={() => handleOpenModal('subject', sub)} className="p-1.5 text-gray-400 hover:text-blue-600">
                                                    <FaEdit size={14} />
                                                </button>
                                                <button onClick={() => handleDeleteEntity('subject', sub._id)} className="p-1.5 text-gray-400 hover:text-red-600">
                                                    <FaTrash size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Entity CRUD Modal */}
            {modalType && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-150">
                        <div className="p-6 bg-gradient-to-r from-purple-700 to-indigo-800 text-white flex justify-between items-center">
                            <h3 className="text-lg font-black uppercase tracking-wider">
                                {editingItem ? 'Edit' : 'Add'} {modalType}
                            </h3>
                            <button onClick={() => setModalType(null)} className="p-2 text-white/80 hover:text-white rounded-xl">
                                <FaTimes size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleModalSubmit} className="p-6 space-y-4">
                            {modalType === 'program' && (
                                <>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Program Name *</label>
                                        <input
                                            type="text"
                                            required
                                            value={modalForm.name || ''}
                                            onChange={(e) => setModalForm({ ...modalForm, name: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            placeholder="e.g. UG, PG, Doctoral Programs, Diploma"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Code</label>
                                        <input
                                            type="text"
                                            value={modalForm.code || ''}
                                            onChange={(e) => setModalForm({ ...modalForm, code: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            placeholder="e.g. UG, PG, DOC"
                                        />
                                    </div>
                                </>
                            )}

                            {modalType === 'course' && (
                                <>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Course Name *</label>
                                        <input
                                            type="text"
                                            required
                                            value={modalForm.name || ''}
                                            onChange={(e) => setModalForm({ ...modalForm, name: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            placeholder="e.g. B.Tech, MCA, MBA"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Program *</label>
                                        <select
                                            required
                                            value={modalForm.program || ''}
                                            onChange={(e) => setModalForm({ ...modalForm, program: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold"
                                        >
                                            {programs.map(p => <option key={p._id || p.name} value={p.name}>{p.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Duration (Years)</label>
                                            <input
                                                type="number"
                                                value={modalForm.durationYears || 4}
                                                onChange={(e) => setModalForm({ ...modalForm, durationYears: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Total Semesters</label>
                                            <input
                                                type="number"
                                                value={modalForm.totalSemesters || 8}
                                                onChange={(e) => setModalForm({ ...modalForm, totalSemesters: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            {modalType === 'dept' && (
                                <>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Department Name *</label>
                                        <input
                                            type="text"
                                            required
                                            value={modalForm.name || ''}
                                            onChange={(e) => setModalForm({ ...modalForm, name: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            placeholder="e.g. Computer Science & Engineering"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Dept Code (Numeric) *</label>
                                            <input
                                                type="text"
                                                required
                                                value={modalForm.code || ''}
                                                onChange={(e) => setModalForm({ ...modalForm, code: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono font-bold"
                                                placeholder="e.g. 105"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Short Form</label>
                                            <input
                                                type="text"
                                                value={modalForm.shortForm || ''}
                                                onChange={(e) => setModalForm({ ...modalForm, shortForm: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono font-bold"
                                                placeholder="e.g. CSE"
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            {modalType === 'spec' && (
                                <>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Specialization Name *</label>
                                        <input
                                            type="text"
                                            required
                                            value={modalForm.name || ''}
                                            onChange={(e) => setModalForm({ ...modalForm, name: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            placeholder="e.g. Artificial Intelligence, Data Science, Core"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Associated Department *</label>
                                        <select
                                            required
                                            value={modalForm.department || ''}
                                            onChange={(e) => setModalForm({ ...modalForm, department: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold"
                                        >
                                            {departments.map(d => <option key={d._id || d.name} value={d.name}>{d.name}</option>)}
                                        </select>
                                    </div>
                                </>
                            )}

                            {modalType === 'subject' && (
                                <>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Subject Code *</label>
                                            <input
                                                type="text"
                                                required
                                                value={modalForm.subjectCode || ''}
                                                onChange={(e) => setModalForm({ ...modalForm, subjectCode: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono font-bold"
                                                placeholder="e.g. CS101"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Credits</label>
                                            <input
                                                type="number"
                                                value={modalForm.credits || 4}
                                                onChange={(e) => setModalForm({ ...modalForm, credits: e.target.value })}
                                                className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Subject Name *</label>
                                        <input
                                            type="text"
                                            required
                                            value={modalForm.subjectName || ''}
                                            onChange={(e) => setModalForm({ ...modalForm, subjectName: e.target.value })}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium"
                                            placeholder="e.g. Programming Fundamentals"
                                        />
                                    </div>
                                    <div className="flex items-center gap-4 pt-2">
                                        <label className="flex items-center gap-2 text-xs font-bold text-gray-700">
                                            <input
                                                type="checkbox"
                                                checked={modalForm.isTheory !== false}
                                                onChange={(e) => setModalForm({ ...modalForm, isTheory: e.target.checked })}
                                                className="rounded text-purple-600"
                                            />
                                            Theory
                                        </label>
                                        <label className="flex items-center gap-2 text-xs font-bold text-gray-700">
                                            <input
                                                type="checkbox"
                                                checked={!!modalForm.isLab}
                                                onChange={(e) => setModalForm({ ...modalForm, isLab: e.target.checked })}
                                                className="rounded text-purple-600"
                                            />
                                            Lab / Practical
                                        </label>
                                    </div>
                                </>
                            )}

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setModalType(null)}
                                    className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black shadow-md"
                                >
                                    Save
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AcademicStructure;
