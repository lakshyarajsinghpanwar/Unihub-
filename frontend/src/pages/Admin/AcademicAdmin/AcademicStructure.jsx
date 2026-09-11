import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaBookOpen, FaLayerGroup, FaUniversity, FaGraduationCap, FaCodeBranch,
    FaPlus, FaEdit, FaTrash, FaSave, FaSync, FaCheckCircle, FaTimes,
    FaSearch, FaCheck, FaExclamationTriangle, FaListUl, FaDatabase, FaShieldAlt,
    FaFlask
} from 'react-icons/fa';
import AdminPageHeader from '../../../components/Admin/AdminPageHeader';
import AdminModal from '../../../components/Admin/AdminModal';
import AdminMetricCard from '../../../components/Admin/AdminMetricCard';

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

    // Filter and pagination state for Tab 1 Palette
    const [paletteSearch, setPaletteSearch] = useState('');
    const [paletteDept, setPaletteDept] = useState('');
    const [paletteType, setPaletteType] = useState('all');
    const [palettePage, setPalettePage] = useState(1);
    const PALETTE_PAGE_SIZE = 12;

    // Filter and pagination state for Tab 6 Subject Master
    const [subjectMasterSearch, setSubjectMasterSearch] = useState('');
    const [subjectMasterDept, setSubjectMasterDept] = useState('all');
    const [subjectMasterType, setSubjectMasterType] = useState('all');
    const [subjectMasterPage, setSubjectMasterPage] = useState(1);
    const SUBJECT_PAGE_SIZE = 25;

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
            if (pRes.data.length > 0 && !selectedProgram) {
                setSelectedProgram(pRes.data[0].name);
                const matchingCourses = cRes.data.filter(c => c.program === pRes.data[0].name);
                if (matchingCourses.length > 0) {
                    setSelectedCourse(matchingCourses[0].name);
                    const matchingDepts = dRes.data.filter(d => !d.courses || d.courses.length === 0 || d.courses.includes(matchingCourses[0].name));
                    if (matchingDepts.length > 0) {
                        setSelectedDepartment(matchingDepts[0].name);
                    }
                }
            }
        } catch (error) {
            console.error('Error fetching academic master data:', error);
            toast.error('Failed to load academic master data');
        } finally {
            setLoading(false);
        }
    };

    // ── Strict Cascading Hierarchy Handlers ──────────────────────────────────
    // When parent changes, immediately clear all invalid child selections
    const handleProgramChange = (prog) => {
        setSelectedProgram(prog);
        setSelectedCourse('');
        setSelectedDepartment('');
        setSelectedSpecialization('Core');
        setSelectedYear('1');
        setSelectedSemester('1');
        setMappedSubjects([]);
    };

    const handleCourseChange = (crs) => {
        setSelectedCourse(crs);
        setSelectedDepartment('');
        setSelectedSpecialization('Core');
        setSelectedYear('1');
        setSelectedSemester('1');
        setMappedSubjects([]);
    };

    const handleDepartmentChange = (dept) => {
        setSelectedDepartment(dept);
        setSelectedSpecialization('Core');
        setMappedSubjects([]);
    };

    // Filtered options based on cascading parent selections
    const availableCourses = courses.filter(c => selectedProgram ? c.program === selectedProgram : true);
    const availableDepartments = departments.filter(d => {
        if (!selectedCourse) return false;
        return !d.courses || d.courses.length === 0 || d.courses.includes(selectedCourse);
    });
    const availableSpecializations = specializations.filter(s => s.department === selectedDepartment);

    const isHierarchyComplete = Boolean(selectedProgram && selectedCourse && selectedDepartment && selectedYear && selectedSemester);

    // Fetch curriculum mapped subjects only when all required hierarchy parameters are valid
    useEffect(() => {
        if (selectedProgram && selectedCourse && selectedDepartment && selectedSemester) {
            fetchCurriculumMapping();
        } else {
            setMappedSubjects([]);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedProgram, selectedCourse, selectedDepartment, selectedSpecialization, selectedYear, selectedSemester]);

    const fetchCurriculumMapping = async () => {
        if (!selectedProgram || !selectedCourse || !selectedDepartment || !selectedSemester) {
            setMappedSubjects([]);
            return;
        }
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
        if (!isHierarchyComplete) {
            toast.error('Cannot save: Academic hierarchy is incomplete. Please select valid Program, Course, Department, Year, and Semester.');
            return;
        }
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
        if (!isHierarchyComplete) {
            toast.error('Please select a complete academic hierarchy (Program, Course, Department, Semester) first');
            return;
        }
        if (mappedSubjects.some(s => s.subjectCode === subject.subjectCode)) {
            toast.info(`Subject ${subject.subjectCode} is already mapped in this curriculum`);
            return;
        }
        setMappedSubjects(prev => [...prev, {
            subjectCode: subject.subjectCode,
            subjectName: subject.subjectName,
            credits: subject.credits || 4,
            isTheory: subject.isTheory !== false,
            isPractical: !!subject.isPractical,
            isLab: !!subject.isLab,
            subjectType: subject.isLab ? 'Lab' : 'Core'
        }]);
        toast.success(`Added ${subject.subjectCode} to active curriculum`);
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

    // Filtered & paginated subjects for Tab 1 Palette
    const filteredPaletteSubjects = subjectsList.filter(s => {
        if (paletteSearch) {
            const q = paletteSearch.toLowerCase();
            const codeMatch = s.subjectCode?.toLowerCase().includes(q);
            const nameMatch = s.subjectName?.toLowerCase().includes(q);
            if (!codeMatch && !nameMatch) return false;
        }
        if (paletteDept && s.department !== paletteDept) return false;
        if (paletteType === 'lab' && !s.isLab) return false;
        if (paletteType === 'theory' && s.isLab) return false;
        return true;
    });
    const totalPalettePages = Math.ceil(filteredPaletteSubjects.length / PALETTE_PAGE_SIZE) || 1;
    const paginatedPaletteSubjects = filteredPaletteSubjects.slice((palettePage - 1) * PALETTE_PAGE_SIZE, palettePage * PALETTE_PAGE_SIZE);

    // Filtered & paginated subjects for Tab 6 Subject Master
    const filteredMasterSubjects = subjectsList.filter(s => {
        if (subjectMasterSearch) {
            const q = subjectMasterSearch.toLowerCase();
            const codeMatch = s.subjectCode?.toLowerCase().includes(q);
            const nameMatch = s.subjectName?.toLowerCase().includes(q);
            if (!codeMatch && !nameMatch) return false;
        }
        if (subjectMasterDept !== 'all' && s.department !== subjectMasterDept) return false;
        if (subjectMasterType === 'lab' && !s.isLab) return false;
        if (subjectMasterType === 'theory' && s.isLab) return false;
        return true;
    });
    const totalMasterPages = Math.ceil(filteredMasterSubjects.length / SUBJECT_PAGE_SIZE) || 1;
    const paginatedMasterSubjects = filteredMasterSubjects.slice((subjectMasterPage - 1) * SUBJECT_PAGE_SIZE, subjectMasterPage * SUBJECT_PAGE_SIZE);

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-12">
            {/* Header */}
            <AdminPageHeader
                title="Subject Master & Curriculum"
                subtitle="Authoritative academic hierarchy: Program → Course → Department → Specialization → Year → Semester → Subjects."
                category="Academic Administration"
                icon={<FaBookOpen />}
                actions={
                    <>
                        <button
                            onClick={handleTriggerLegacyImport}
                            className="flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-bold transition shadow-xs"
                            title="Synchronize database from curriculum repository"
                        >
                            <FaDatabase />
                            <span>Sync Database</span>
                        </button>
                        <button
                            onClick={fetchAllMasterData}
                            disabled={loading}
                            className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-xl text-xs font-bold transition shadow-xs"
                        >
                            <FaSync className={loading ? 'animate-spin' : ''} />
                            <span>Refresh</span>
                        </button>
                    </>
                }
            />

            {/* Quick Navigation Tabs */}
            <div className="bg-white rounded-2xl p-1.5 border border-gray-200/80 shadow-xs flex items-center gap-1.5 overflow-x-auto">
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
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                            activeTab === tab.id
                                ? 'bg-primary text-white shadow-xs'
                                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                        }`}
                    >
                        {tab.icon}
                        <span>{tab.label}</span>
                    </button>
                ))}
            </div>

            {/* TAB 1: CURRICULUM MAPPING */}
            {activeTab === 'curriculum' && (
                <div className="space-y-6">
                    {/* Cascading Hierarchy Selector */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                            <div>
                                <h2 className="text-base font-black text-gray-900">Academic Hierarchy Selection</h2>
                                <p className="text-xs text-gray-500 font-medium">Select academic combination to view and configure authoritative curriculum subjects in database.</p>
                            </div>
                            <button
                                onClick={handleSaveCurriculum}
                                disabled={savingCurriculum || !isHierarchyComplete || mappedSubjects.length === 0}
                                title={!isHierarchyComplete ? "Complete academic hierarchy selection first" : mappedSubjects.length === 0 ? "Add at least one subject to save" : "Save curriculum mapping"}
                                className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <FaSave />
                                <span>{savingCurriculum ? 'Saving...' : 'Save Curriculum Mapping'}</span>
                            </button>
                        </div>

                        {!isHierarchyComplete && (
                            <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-semibold">
                                <FaExclamationTriangle className="text-amber-500 shrink-0" />
                                <span>Please select Program, Course, Department, and Specialization to manage curriculum mapping. Incomplete combinations cannot be saved.</span>
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">1. Program</label>
                                <select
                                    value={selectedProgram}
                                    onChange={(e) => handleProgramChange(e.target.value)}
                                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800 focus:bg-white focus:border-purple-500"
                                >
                                    <option value="">-- Select Program --</option>
                                    {programs.map(p => <option key={p._id || p.name} value={p.name}>{p.name}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">2. Course</label>
                                <select
                                    value={selectedCourse}
                                    onChange={(e) => handleCourseChange(e.target.value)}
                                    disabled={!selectedProgram}
                                    className={`w-full px-3 py-2 border rounded-xl text-xs font-bold focus:bg-white focus:border-purple-500 ${
                                        !selectedProgram ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed' : 'bg-gray-50 text-gray-800 border-gray-200'
                                    }`}
                                >
                                    <option value="">{selectedProgram ? '-- Select Course --' : 'Select Program First'}</option>
                                    {availableCourses.map(c => (
                                        <option key={c._id || c.name} value={c.name}>{c.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">3. Department</label>
                                <select
                                    value={selectedDepartment}
                                    onChange={(e) => handleDepartmentChange(e.target.value)}
                                    disabled={!selectedCourse}
                                    className={`w-full px-3 py-2 border rounded-xl text-xs font-bold focus:bg-white focus:border-purple-500 ${
                                        !selectedCourse ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed' : 'bg-gray-50 text-gray-800 border-gray-200'
                                    }`}
                                >
                                    <option value="">{selectedCourse ? '-- Select Department --' : 'Select Course First'}</option>
                                    {availableDepartments.map(d => (
                                        <option key={d._id || d.name} value={d.name}>{d.name} ({d.code})</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">4. Specialization</label>
                                <select
                                    value={selectedSpecialization}
                                    onChange={(e) => setSelectedSpecialization(e.target.value)}
                                    disabled={!selectedDepartment}
                                    className={`w-full px-3 py-2 border rounded-xl text-xs font-bold focus:bg-white focus:border-purple-500 ${
                                        !selectedDepartment ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed' : 'bg-gray-50 text-purple-800 border-gray-200'
                                    }`}
                                >
                                    <option value="Core">Core</option>
                                    {availableSpecializations.filter(s => s.name !== 'Core').map(s => (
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
                        <div className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-3 flex flex-col">
                            <div>
                                <div className="flex items-center justify-between">
                                    <h3 className="text-sm font-black text-gray-900">Subject Repository</h3>
                                    <span className="text-[10px] font-bold px-2 py-0.5 bg-purple-50 text-purple-700 rounded-full">
                                        {filteredPaletteSubjects.length} found
                                    </span>
                                </div>
                                <p className="text-[11px] text-gray-500 font-medium mt-0.5">Filter and click to add into active curriculum.</p>
                            </div>

                            {/* Search & Filters */}
                            <div className="space-y-2">
                                <div className="relative">
                                    <FaSearch className="absolute left-3 top-2.5 text-gray-400 text-xs" />
                                    <input
                                        type="text"
                                        placeholder="Search by code or name..."
                                        value={paletteSearch}
                                        onChange={(e) => {
                                            setPaletteSearch(e.target.value);
                                            setPalettePage(1);
                                        }}
                                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-purple-500 font-medium"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <select
                                        value={paletteDept}
                                        onChange={(e) => {
                                            setPaletteDept(e.target.value);
                                            setPalettePage(1);
                                        }}
                                        className="px-2 py-1 text-[11px] bg-gray-50 border border-gray-200 rounded-lg text-gray-700 font-bold"
                                    >
                                        <option value="">All Depts</option>
                                        {departments.map(d => (
                                            <option key={d._id || d.name} value={d.name}>{d.code || d.name}</option>
                                        ))}
                                    </select>
                                    <select
                                        value={paletteType}
                                        onChange={(e) => {
                                            setPaletteType(e.target.value);
                                            setPalettePage(1);
                                        }}
                                        className="px-2 py-1 text-[11px] bg-gray-50 border border-gray-200 rounded-lg text-gray-700 font-bold"
                                    >
                                        <option value="all">All Types</option>
                                        <option value="theory">Theory</option>
                                        <option value="lab">Lab</option>
                                    </select>
                                </div>
                            </div>

                            {/* Subject items list */}
                            <div className="flex-1 min-h-[300px] max-h-[420px] overflow-y-auto divide-y divide-gray-100 border border-gray-100 rounded-xl">
                                {paginatedPaletteSubjects.length === 0 ? (
                                    <div className="p-8 text-center text-gray-400 text-xs font-semibold">
                                        No subjects match the search/filter criteria.
                                    </div>
                                ) : (
                                    paginatedPaletteSubjects.map((sub) => {
                                        const isAdded = mappedSubjects.some(m => m.subjectCode === sub.subjectCode);
                                        return (
                                            <div key={sub._id || sub.subjectCode} className="p-2.5 flex items-center justify-between hover:bg-gray-50 text-xs">
                                                <div className="min-w-0 pr-2">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-mono font-bold text-gray-900">{sub.subjectCode}</span>
                                                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                                                            sub.isLab ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                                                        }`}>
                                                            {sub.isLab ? 'Lab' : 'Th'}
                                                        </span>
                                                    </div>
                                                    <p className="text-gray-600 truncate text-[11px]" title={sub.subjectName}>{sub.subjectName}</p>
                                                </div>
                                                <button
                                                    onClick={() => handleAddSubjectToCurriculum(sub)}
                                                    disabled={isAdded || !isHierarchyComplete}
                                                    title={!isHierarchyComplete ? 'Select full academic hierarchy first' : isAdded ? 'Already added' : 'Add to curriculum'}
                                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 transition-all ${
                                                        isAdded 
                                                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                            : !isHierarchyComplete
                                                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                            : 'bg-purple-50 hover:bg-purple-600 hover:text-white text-purple-700'
                                                    }`}
                                                >
                                                    {isAdded ? 'Added' : '+ Add'}
                                                </button>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            {/* Pagination controls */}
                            {totalPalettePages > 1 && (
                                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-[11px]">
                                    <button
                                        onClick={() => setPalettePage(p => Math.max(1, p - 1))}
                                        disabled={palettePage <= 1}
                                        className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        Prev
                                    </button>
                                    <span className="font-bold text-gray-500">
                                        Page {palettePage} of {totalPalettePages}
                                    </span>
                                    <button
                                        onClick={() => setPalettePage(p => Math.min(totalPalettePages, p + 1))}
                                        disabled={palettePage >= totalPalettePages}
                                        className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        Next
                                    </button>
                                </div>
                            )}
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
                <div className="space-y-6">
                    {/* Subject Master Summary Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <AdminMetricCard
                            label="Total Subjects"
                            value={subjectsList.length}
                            icon={<FaBookOpen size={16} />}
                            iconColorClass="bg-blue-50 text-blue-600"
                            subtext="Authoritative academic catalog"
                        />
                        <AdminMetricCard
                            label="Theory Subjects"
                            value={subjectsList.filter(s => !s.isLab).length}
                            icon={<FaLayerGroup size={16} />}
                            iconColorClass="bg-indigo-50 text-indigo-600"
                            subtext="Classroom lecture courses"
                        />
                        <AdminMetricCard
                            label="Lab & Practical"
                            value={subjectsList.filter(s => s.isLab || s.isPractical).length}
                            icon={<FaFlask size={16} />}
                            iconColorClass="bg-purple-50 text-purple-600"
                            subtext="Hands-on laboratory modules"
                        />
                        <AdminMetricCard
                            label="Academic Departments"
                            value={departments.length}
                            icon={<FaUniversity size={16} />}
                            iconColorClass="bg-emerald-50 text-emerald-600"
                            subtext="Active teaching divisions"
                        />
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-base font-black text-gray-900">Database Subject Master</h3>
                                    <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 text-xs font-bold rounded-full border border-blue-100">
                                        {filteredMasterSubjects.length} of {subjectsList.length}
                                    </span>
                                </div>
                                <p className="text-xs text-gray-500 font-medium mt-0.5">Authoritative repository of all credit and non-credit subjects.</p>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => handleOpenModal('subject')}
                                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                                >
                                    <FaPlus size={11} />
                                    <span>Create New Subject</span>
                                </button>
                            </div>
                        </div>

                    {/* Filter & Search Bar */}
                    <div className="p-4 bg-gray-50/70 border-b border-gray-100 flex flex-col sm:flex-row gap-3">
                        <div className="relative flex-1">
                            <FaSearch className="absolute left-3.5 top-3 text-gray-400 text-xs" />
                            <input
                                type="text"
                                placeholder="Search by subject code or title..."
                                value={subjectMasterSearch}
                                onChange={(e) => {
                                    setSubjectMasterSearch(e.target.value);
                                    setSubjectMasterPage(1);
                                }}
                                className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-semibold focus:border-purple-500 focus:outline-none"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <select
                                value={subjectMasterDept}
                                onChange={(e) => {
                                    setSubjectMasterDept(e.target.value);
                                    setSubjectMasterPage(1);
                                }}
                                className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:border-purple-500"
                            >
                                <option value="all">All Departments</option>
                                {departments.map(d => (
                                    <option key={d._id || d.name} value={d.name}>{d.name} ({d.code})</option>
                                ))}
                            </select>
                            <select
                                value={subjectMasterType}
                                onChange={(e) => {
                                    setSubjectMasterType(e.target.value);
                                    setSubjectMasterPage(1);
                                }}
                                className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:border-purple-500"
                            >
                                <option value="all">All Types</option>
                                <option value="theory">Theory</option>
                                <option value="lab">Lab</option>
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                            <thead className="bg-gray-50 text-gray-400 font-bold uppercase text-[10px] border-b border-gray-100">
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
                                {paginatedMasterSubjects.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-gray-400 text-xs font-bold">
                                            No subjects found matching the filter criteria.
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedMasterSubjects.map((sub) => (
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
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Bar */}
                    {totalMasterPages > 1 && (
                        <div className="p-4 bg-gray-50 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                            <span className="text-gray-500 font-medium">
                                Showing {(subjectMasterPage - 1) * SUBJECT_PAGE_SIZE + 1} to {Math.min(subjectMasterPage * SUBJECT_PAGE_SIZE, filteredMasterSubjects.length)} of {filteredMasterSubjects.length} subjects
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => setSubjectMasterPage(p => Math.max(1, p - 1))}
                                    disabled={subjectMasterPage <= 1}
                                    className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    Previous
                                </button>
                                <span className="font-bold text-purple-900 px-2">
                                    Page {subjectMasterPage} of {totalMasterPages}
                                </span>
                                <button
                                    onClick={() => setSubjectMasterPage(p => Math.min(totalMasterPages, p + 1))}
                                    disabled={subjectMasterPage >= totalMasterPages}
                                    className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        )}

            {/* Entity CRUD Modal */}
            <AdminModal
                isOpen={!!modalType}
                onClose={() => setModalType(null)}
                title={`${editingItem ? 'Edit' : 'Create New'} ${
                    modalType === 'program' ? 'Program' :
                    modalType === 'course' ? 'Course' :
                    modalType === 'dept' ? 'Department' :
                    modalType === 'spec' ? 'Specialization' : 'Subject'
                }`}
                subtitle={`Academic Master Catalog • ${modalType?.toUpperCase()}`}
                category="Academic Management"
                icon={<FaBookOpen />}
                size="md"
            >
                <form onSubmit={handleModalSubmit} className="space-y-4">
                    {modalType === 'program' && (
                        <>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Program Name *</label>
                                <input
                                    type="text"
                                    required
                                    value={modalForm.name || ''}
                                    onChange={(e) => setModalForm({ ...modalForm, name: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    placeholder="e.g. UG, PG, Doctoral Programs, Diploma"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Code</label>
                                <input
                                    type="text"
                                    value={modalForm.code || ''}
                                    onChange={(e) => setModalForm({ ...modalForm, code: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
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
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    placeholder="e.g. B.Tech, M.Tech, BCA"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Parent Program *</label>
                                <select
                                    required
                                    value={modalForm.program || ''}
                                    onChange={(e) => setModalForm({ ...modalForm, program: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                >
                                    <option value="">Select Program</option>
                                    {programs.map(p => (
                                        <option key={p._id || p.name} value={p.name}>{p.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Duration (Years)</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="6"
                                        value={modalForm.durationYears || 4}
                                        onChange={(e) => setModalForm({ ...modalForm, durationYears: Number(e.target.value) })}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Total Semesters</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="12"
                                        value={modalForm.totalSemesters || 8}
                                        onChange={(e) => setModalForm({ ...modalForm, totalSemesters: Number(e.target.value) })}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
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
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    placeholder="e.g. Computer Science & Engineering"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Short Code *</label>
                                    <input
                                        type="text"
                                        required
                                        value={modalForm.code || ''}
                                        onChange={(e) => setModalForm({ ...modalForm, code: e.target.value.toUpperCase() })}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium uppercase focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                        placeholder="e.g. CSE"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Short Form</label>
                                    <input
                                        type="text"
                                        value={modalForm.shortForm || ''}
                                        onChange={(e) => setModalForm({ ...modalForm, shortForm: e.target.value })}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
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
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    placeholder="e.g. Artificial Intelligence, Cyber Security"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Parent Department *</label>
                                <select
                                    required
                                    value={modalForm.department || ''}
                                    onChange={(e) => setModalForm({ ...modalForm, department: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                >
                                    <option value="">Select Department</option>
                                    {departments.map(d => (
                                        <option key={d._id || d.name} value={d.name}>{d.name} ({d.code})</option>
                                    ))}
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
                                        onChange={(e) => setModalForm({ ...modalForm, subjectCode: e.target.value.toUpperCase() })}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                        placeholder="e.g. CS101, MA201"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Credits *</label>
                                    <input
                                        type="number"
                                        min="1"
                                        max="10"
                                        required
                                        value={modalForm.credits || 4}
                                        onChange={(e) => setModalForm({ ...modalForm, credits: Number(e.target.value) })}
                                        className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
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
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                    placeholder="e.g. Data Structures & Algorithms"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Department (Optional)</label>
                                <select
                                    value={modalForm.department || ''}
                                    onChange={(e) => setModalForm({ ...modalForm, department: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                >
                                    <option value="">Common / All Departments</option>
                                    {departments.map(d => (
                                        <option key={d._id || d.name} value={d.name}>{d.name} ({d.code})</option>
                                    ))}
                                </select>
                            </div>
                            <div className="pt-2 flex items-center gap-6">
                                <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={modalForm.isTheory !== false}
                                        onChange={(e) => setModalForm({ ...modalForm, isTheory: e.target.checked })}
                                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                                    />
                                    Theory Course
                                </label>
                                <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={!!modalForm.isLab}
                                        onChange={(e) => setModalForm({ ...modalForm, isLab: e.target.checked, isPractical: e.target.checked })}
                                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                                    />
                                    Lab / Practical Module
                                </label>
                            </div>
                        </>
                    )}

                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                        <button
                            type="button"
                            onClick={() => setModalType(null)}
                            className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black shadow-sm transition"
                        >
                            {editingItem ? 'Save Changes' : (modalType === 'subject' ? 'Create Subject' : 'Create Record')}
                        </button>
                    </div>
                </form>
            </AdminModal>
        </div>
    );
};

export default AcademicStructure;
