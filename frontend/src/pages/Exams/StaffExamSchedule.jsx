import { useState, useEffect, useMemo, useRef } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCalendarAlt, FaClock, FaSearch, FaFilePdf, FaFileExcel,
    FaClipboardList, FaCheckCircle, FaTimes, FaEye,
    FaPlus, FaEdit, FaTrash, FaPaperPlane, FaArchive,
    FaCopy, FaUserGraduate, FaStar, FaExclamationTriangle, FaSpinner,
    FaUniversity, FaBook, FaUsers, FaFilter, FaHistory, FaRedo,
    FaEllipsisV, FaInbox, FaLayerGroup, FaMagic, FaCheck, FaArrowRight,
    FaArrowLeft, FaCalendarCheck, FaExclamationCircle, FaShieldAlt,
    FaSun, FaMoon, FaThLarge, FaCalendarDay, FaTable,
    FaFileAlt, FaChartBar, FaCheckDouble, FaChevronDown
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = `${API_BASE_URL}/api/exams`;
const CAL_API = `${API_BASE_URL}/api/calendar`;
const SUB_API = `${API_BASE_URL}/api/subjects`;

const typeColors = {
    'Mid Semester': 'bg-blue-50 text-blue-700 border-blue-200',
    'End Semester': 'bg-rose-50 text-rose-700 border-rose-200',
    'Practical': 'bg-purple-50 text-purple-700 border-purple-200',
    'Viva': 'bg-amber-50 text-amber-700 border-amber-200',
    'Backlog': 'bg-red-50 text-red-700 border-red-200',
    'Improvement': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Department Test': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Lab Examination': 'bg-pink-50 text-pink-700 border-pink-200',
    'Internal Viva': 'bg-cyan-50 text-cyan-700 border-cyan-200',
    'Department Assessment': 'bg-teal-50 text-teal-700 border-teal-200',
    'Remedial': 'bg-orange-50 text-orange-700 border-orange-200',
    'Supplementary': 'bg-yellow-50 text-yellow-800 border-yellow-200',
};

const statusConfig = {
    'draft': { bg: 'bg-gray-100 text-gray-700 border-gray-200', label: 'Draft' },
    'pending_registrar': { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Pending Registrar' },
    'pending_approval': { bg: 'bg-yellow-50 text-yellow-800 border-yellow-200', label: 'Pending Approval' },
    'approved': { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Approved' },
    'rejected': { bg: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Rejected' },
    'published': { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Published' },
    'archived': { bg: 'bg-slate-800 text-slate-200 border-slate-700', label: 'Archived' },
};

const StatusPill = ({ status }) => {
    const c = statusConfig[status] || statusConfig.draft;
    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${c.bg}`}>
            {c.label}
        </span>
    );
};

const TypeBadge = ({ type }) => {
    const c = typeColors[type] || 'bg-gray-50 text-gray-700 border-gray-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${c}`}>
            {type}
        </span>
    );
};

const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
const formatDateInput = (d) => {
    if (!d) return '';
    return new Date(d).toISOString().split('T')[0];
};
const formatTime = (t) => {
    if (!t) return '—';
    const [h, m] = t.split(':');
    const hour = parseInt(h);
    return `${hour > 12 ? hour - 12 : hour || 12}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
};

const EXAM_TYPES = [
    'Mid Semester', 'End Semester', 'Practical', 'Viva', 'Backlog',
    'Improvement', 'Department Test', 'Lab Examination', 'Remedial', 'Supplementary'
];

const defaultForm = {
    academicYear: '', semester: '', department: '', division: '', subject: '',
    subjectCode: '', credits: '',
    examType: '', examDate: '', startTime: '', endTime: '', venue: '',
    duration: '', maxMarks: 100, passingMarks: 40, instructions: '', priority: 'Normal',
};

const StaffExamSchedule = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const isRegistrar = user?.staffPosition === 'Registrar';
    const isExamOfficer = user?.staffPosition === 'Examination Officer';

    const [exams, setExams] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);

    // Filters state
    const [searchTerm, setSearchTerm] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [filterSemester, setFilterSemester] = useState('');
    const [filterType, setFilterType] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterAcademicYear, setFilterAcademicYear] = useState('');
    const [filterDivision, setFilterDivision] = useState('');
    const [filterStartDate, setFilterStartDate] = useState('');
    const [filterEndDate, setFilterEndDate] = useState('');

    const [activeTab, setActiveTab] = useState('all');
    const [selectedExam, setSelectedExam] = useState(null);
    const [openActionMenuId, setOpenActionMenuId] = useState(null);
    const menuRef = useRef(null);

    // Dropdown options
    const [academicYears, setAcademicYears] = useState([]);
    const [departments, setDepartments] = useState([]);

    // ── EXAM SESSION WIZARD STATE ──
    const [showWizard, setShowWizard] = useState(false);
    const [wizardStep, setWizardStep] = useState(1);
    const [wizardSession, setWizardSession] = useState({
        academicYear: '',
        semester: '',
        department: '',
        examType: 'Mid Semester',
        sessionTitle: '',
        startDate: '',
        endDate: '',
        gapDays: 1,
        defaultStartTime: '10:00',
        defaultEndTime: '13:00',
        maxMarks: 100,
        passingMarks: 40,
        priority: 'Normal',
        sessionMode: 'fullday',
        instructions: '',
    });

    const [availableDivisions, setAvailableDivisions] = useState([]);
    const [selectedDivisions, setSelectedDivisions] = useState([]);
    const [loadedSubjects, setLoadedSubjects] = useState([]);
    const [timetableRows, setTimetableRows] = useState([]);
    const [selectedRowIds, setSelectedRowIds] = useState([]);
    const [academicEvents, setAcademicEvents] = useState([]);
    const [submittingWizard, setSubmittingWizard] = useState(false);

    // Single edit state
    const [showSingleForm, setShowSingleForm] = useState(false);
    const [singleForm, setSingleForm] = useState(defaultForm);
    const [editingId, setEditingId] = useState(null);
    const [submittingSingle, setSubmittingSingle] = useState(false);

    const tabs = isRegistrar
        ? ['all', 'draft', 'pending_registrar', 'pending_approval', 'approved', 'published', 'archived']
        : ['all', 'draft', 'pending_registrar', 'rejected', 'published', 'archived'];

    useEffect(() => {
        loadData();
        loadAcademicYears();
        loadDepartments();
        loadAcademicEvents();
    }, []);

    // Close action menu on click outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setOpenActionMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Close modals on Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (selectedExam) setSelectedExam(null);
                else if (showWizard) setShowWizard(false);
                else if (showSingleForm) setShowSingleForm(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedExam, showWizard, showSingleForm]);

    const loadAcademicYears = async () => {
        try {
            const res = await axios.get(`${CAL_API}/years`, config);
            const years = res.data?.data || res.data || [];
            setAcademicYears(years);
            if (years.length > 0 && !wizardSession.academicYear) {
                const active = years.find(y => y.isActive) || years[0];
                setWizardSession(prev => ({ ...prev, academicYear: active.label }));
            }
        } catch { }
    };

    const loadDepartments = async () => {
        try {
            const res = await axios.get(`${API}/dropdowns/departments`, config);
            setDepartments(res.data || []);
        } catch { }
    };

    const loadAcademicEvents = async () => {
        try {
            const res = await axios.get(`${CAL_API}/events/admin`, config);
            setAcademicEvents(res.data?.data || res.data || []);
        } catch { }
    };

    const loadData = async () => {
        setLoading(true);
        try {
            const [examsRes, statsRes] = await Promise.all([
                axios.get(API, config),
                isRegistrar
                    ? axios.get(`${API}/stats/registrar`, config)
                    : axios.get(`${API}/stats/officer`, config)
            ]);
            setExams(examsRes.data);
            setStats(statsRes.data);
        } catch (err) {
            toast.error('Failed to load exam data');
        } finally {
            setLoading(false);
        }
    };

    const resetFilters = () => {
        setSearchTerm('');
        setFilterDepartment('');
        setFilterSemester('');
        setFilterType('');
        setFilterStatus('');
        setFilterAcademicYear('');
        setFilterDivision('');
        setFilterStartDate('');
        setFilterEndDate('');
    };

    const filtered = useMemo(() => {
        return exams.filter(e => {
            const term = searchTerm.toLowerCase();
            const matchTab = activeTab === 'all' ||
                (activeTab === 'pending' ? e.status === 'pending_approval' : e.status === activeTab);

            const examDateObj = e.examDate ? new Date(e.examDate) : null;
            const matchStartDate = !filterStartDate || (examDateObj && examDateObj >= new Date(filterStartDate));
            const matchEndDate = !filterEndDate || (examDateObj && examDateObj <= new Date(filterEndDate + 'T23:59:59'));

            return matchTab &&
                (!searchTerm ||
                    e.subject?.toLowerCase().includes(term) ||
                    e.subjectCode?.toLowerCase().includes(term) ||
                    e.department?.toLowerCase().includes(term) ||
                    e.division?.toLowerCase().includes(term) ||
                    e.examType?.toLowerCase().includes(term)
                ) &&
                (!filterStatus || e.status === filterStatus) &&
                (!filterDepartment || e.department === filterDepartment) &&
                (!filterType || e.examType === filterType) &&
                (!filterSemester || e.semester === Number(filterSemester)) &&
                (!filterAcademicYear || e.academicYear === filterAcademicYear) &&
                (!filterDivision || e.division === filterDivision) &&
                matchStartDate && matchEndDate;
        });
    }, [exams, activeTab, searchTerm, filterStatus, filterDepartment, filterType, filterSemester, filterAcademicYear, filterDivision, filterStartDate, filterEndDate]);

    const tabCounts = useMemo(() => {
        const counts = { all: exams.length };
        ['draft', 'pending_registrar', 'pending_approval', 'approved', 'rejected', 'published', 'archived'].forEach(s => {
            counts[s] = exams.filter(e => e.status === s).length;
        });
        return counts;
    }, [exams]);

    const calcDuration = (start, end) => {
        if (!start || !end) return 180;
        const [sh, sm] = start.split(':').map(Number);
        const [eh, em] = end.split(':').map(Number);
        const diff = (eh * 60 + em) - (sh * 60 + sm);
        return diff > 0 ? diff : 0;
    };

    const [schedulingLog, setSchedulingLog] = useState([]);
    const [schedulingSummary, setSchedulingSummary] = useState(null);

    const [deduplicateSubjects, setDeduplicateSubjects] = useState(true);
    const [rawSubjectCount, setRawSubjectCount] = useState(0);
    const [validationErrors, setValidationErrors] = useState([]);
    const [showValidationModal, setShowValidationModal] = useState(false);
    const [previewMode, setPreviewMode] = useState('table');

    // ── WIZARD CONTROLS & LOGIC ──

    const openWizardModal = () => {
        setWizardStep(1);
        const defaultYear = academicYears.find(y => y.isActive)?.label || academicYears[0]?.label || '2026-2027';
        setWizardSession({
            academicYear: defaultYear,
            semester: '1',
            department: departments[0] || 'Computer Science & Engineering',
            examType: 'Mid Semester',
            sessionTitle: 'Mid Semester Examination - Semester 1',
            startDate: formatDateInput(new Date()),
            endDate: formatDateInput(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)),
            gapDays: 1,
            defaultStartTime: '10:00',
            defaultEndTime: '13:00',
            maxMarks: 100,
            passingMarks: 40,
            priority: 'Normal',
        sessionMode: 'fullday',
        instructions: '1. Bring your University ID Card.\n2. Mobile phones are strictly prohibited.',
    });
    setShowWizard(true);
    };

    const handleWizardSessionChange = (e) => {
        const { name, value } = e.target;
        setWizardSession(prev => {
            const next = { ...prev, [name]: value };
            if (name === 'semester' || name === 'department' || name === 'examType') {
                const semText = next.semester ? `Semester ${next.semester}` : '';
                next.sessionTitle = `${next.examType || 'Exam'} - ${next.department?.split(' ')[0] || ''} ${semText}`.trim();
            }
            return next;
        });
    };

    // Step 1 -> Step 2: Auto load subjects & divisions
    const proceedToStep2 = async () => {
        if (!wizardSession.department || !wizardSession.semester) {
            toast.error('Please select Department and Semester');
            return;
        }
        setWizardStep(2);
        try {
            const [subRes, divRes] = await Promise.all([
                axios.get(`${SUB_API}?department=${encodeURIComponent(wizardSession.department)}&semester=${wizardSession.semester}`, config),
                axios.get(`${API}/dropdowns/divisions?department=${encodeURIComponent(wizardSession.department)}&semester=${wizardSession.semester}`, config)
            ]);
            let subs = subRes.data || [];
            setRawSubjectCount(subs.length);
            if (deduplicateSubjects) {
                const seen = new Map();
                subs.forEach(s => {
                    const key = s.subjectCode || s.subjectName;
                    if (!seen.has(key)) seen.set(key, s);
                });
                subs = Array.from(seen.values());
            }
            const divs = divRes.data?.length > 0 ? divRes.data : ['1CSE1', '1CSE2'];
            setLoadedSubjects(subs);
            setAvailableDivisions(divs);
            setSelectedDivisions(divs);
        } catch {
            toast.error('Error loading subjects for department');
        }
    };

    // Step 2 -> Step 3: Build Timetable Rows
    const proceedToStep3 = () => {
        if (loadedSubjects.length === 0) {
            toast.error('No subjects found for this semester');
            return;
        }
        if (selectedDivisions.length === 0) {
            toast.error('Please select at least one division');
            return;
        }

        const mode = wizardSession.sessionMode || 'fullday';
        const morningStart = '10:00';
        const morningEnd = '13:00';
        const afternoonStart = '14:00';
        const afternoonEnd = '17:00';

        const rows = [];
        let idCounter = 1;
        let subjectIndex = 0;
        loadedSubjects.forEach(sub => {
            const slotType = mode === 'split' ? (subjectIndex % 2 === 0 ? 'morning' : 'afternoon') :
                mode === 'morning' ? 'morning' :
                mode === 'afternoon' ? 'afternoon' : null;
            const startT = slotType === 'afternoon' ? afternoonStart :
                slotType === 'morning' ? morningStart : wizardSession.defaultStartTime;
            const endT = slotType === 'afternoon' ? afternoonEnd :
                slotType === 'morning' ? morningEnd : wizardSession.defaultEndTime;
            selectedDivisions.forEach(div => {
                rows.push({
                    id: idCounter++,
                    subject: sub.subjectName,
                    subjectCode: sub.subjectCode || '',
                    credits: sub.isLab ? 2 : (sub.credits || 4),
                    division: div,
                    examDate: '',
                    slotType,
                    startTime: startT,
                    endTime: endT,
                    duration: calcDuration(startT, endT),
                    venue: '',
                });
            });
            subjectIndex++;
        });

        setTimetableRows(rows);
        setWizardStep(3);
    };

    // Smart Auto-Scheduler Algorithm
    const runAutoScheduler = () => {
        if (!wizardSession.startDate || !wizardSession.endDate) {
            toast.error('Please set valid session start and end dates in Step 1');
            return;
        }

        const start = new Date(wizardSession.startDate);
        const end = new Date(wizardSession.endDate);
        const gap = Number(wizardSession.gapDays) || 0;
        const dept = wizardSession.department;
        const sem = Number(wizardSession.semester);
        const defaultStart = wizardSession.defaultStartTime;
        const defaultEnd = wizardSession.defaultEndTime;
        const mode = wizardSession.sessionMode || 'fullday';
        const morningStart = '10:00';
        const morningEnd = '13:00';
        const afternoonStart = '14:00';
        const afternoonEnd = '17:00';

        // Build lookup sets for quick validation
        const occupiedDateMap = {};

        const indexExistingExam = (e) => {
            const key = formatDateInput(e.examDate);
            if (!occupiedDateMap[key]) occupiedDateMap[key] = [];
            occupiedDateMap[key].push({
                start: e.startTime,
                end: e.endTime,
                division: e.division,
                subject: e.subject,
            });
        };

        const existingExams = exams.filter(e =>
            e.isActive !== false &&
            ['published', 'approved'].includes(e.status) &&
            e.department === dept &&
            e.semester === sem
        );
        existingExams.forEach(indexExistingExam);

        const eventMap = {};
        academicEvents.forEach(ev => {
            const d = formatDateInput(ev.startDate);
            if (!eventMap[d]) eventMap[d] = [];
            eventMap[d].push(ev);
        });

        const isDateBlocked = (dateStr) => {
            const d = new Date(dateStr);
            if (d.getDay() === 0) return true;
            const events = eventMap[dateStr] || [];
            for (const ev of events) {
                if (ev.isPublished || ev.eventType === 'Holiday' ||
                    ev.eventCategory === 'Holiday' || ev.eventCategory === 'University' ||
                    ev.eventCategory === 'Examination') return true;
            }
            return false;
        };

        const hasTimeConflict = (dateStr, division, startTime, endTime) => {
            const slots = occupiedDateMap[dateStr] || [];
            for (const slot of slots) {
                if (slot.division !== division) continue;
                if (startTime < slot.end && endTime > slot.start) return true;
            }
            return false;
        };

        const findBlockedReason = (dateStr) => {
            const d = new Date(dateStr);
            if (d.getDay() === 0) return 'Sunday';
            const events = eventMap[dateStr] || [];
            for (const ev of events) {
                if (ev.isPublished || ev.eventType === 'Holiday' || ev.eventCategory === 'Holiday')
                    return ev.title || 'Holiday';
                if (ev.eventCategory === 'University') return ev.title || 'University Event';
                if (ev.eventCategory === 'Examination') return ev.title || 'Examination Event';
            }
            return null;
        };

        const findExistingConflict = (dateStr, division) => {
            const slots = occupiedDateMap[dateStr] || [];
            for (const slot of slots) {
                if (slot.division === division) return slot.subject;
            }
            return null;
        };

        const findNextAvailableDate = (fromDate, division, slotStart, slotEnd) => {
            let cursor = new Date(fromDate);
            let attempts = 0;
            while (cursor <= end && attempts < 365) {
                const dateStr = formatDateInput(cursor);
                if (!isDateBlocked(dateStr) && !hasTimeConflict(dateStr, division, slotStart, slotEnd)) {
                    return dateStr;
                }
                cursor.setDate(cursor.getDate() + 1);
                attempts++;
            }
            return null;
        };

        const updatedRows = [...timetableRows];
        const logEntries = [];

        const subjectGroups = {};
        updatedRows.forEach(r => {
            if (!subjectGroups[r.subject]) subjectGroups[r.subject] = [];
            subjectGroups[r.subject].push(r);
        });

        let subjectDateCursor = new Date(start);
        let lastSlotType = 'afternoon';
        let stats = {
            totalSubjects: Object.keys(subjectGroups).length,
            totalRows: updatedRows.length,
            sundaysSkipped: 0, eventsSkipped: 0,
            conflictsResolved: 0, unableToSchedule: 0
        };

        Object.keys(subjectGroups).forEach((subName) => {
            const group = subjectGroups[subName];
            const firstDivision = group[0].division;

            let assignedDateStr, slotStart, slotEnd;
            if (mode === 'split') {
                lastSlotType = lastSlotType === 'morning' ? 'afternoon' : 'morning';
                slotStart = lastSlotType === 'morning' ? morningStart :
                    (group[0].slotType === 'afternoon' ? afternoonStart : defaultStart);
                slotEnd = lastSlotType === 'morning' ? morningEnd :
                    (group[0].slotType === 'afternoon' ? afternoonEnd : defaultEnd);
            } else if (mode === 'morning') {
                slotStart = morningStart; slotEnd = morningEnd;
            } else if (mode === 'afternoon') {
                slotStart = afternoonStart; slotEnd = afternoonEnd;
            } else {
                slotStart = defaultStart; slotEnd = defaultEnd;
            }

            const searchFrom = new Date(subjectDateCursor);
            const requestedDateStr = formatDateInput(searchFrom);
            assignedDateStr = findNextAvailableDate(searchFrom, firstDivision, slotStart, slotEnd);

            let reason = '';
            if (!assignedDateStr) {
                const fallbackDate = findNextAvailableDate(new Date(start), firstDivision, slotStart, slotEnd);
                if (fallbackDate) {
                    reason = `No date near requested; assigned earliest (${fallbackDate})`;
                    group.forEach(row => {
                        row.examDate = fallbackDate; row.slotType = lastSlotType || null;
                        row.startTime = slotStart; row.endTime = slotEnd;
                        row.duration = calcDuration(slotStart, slotEnd);
                    });
                    subjectDateCursor = new Date(fallbackDate);
                    subjectDateCursor.setDate(subjectDateCursor.getDate() + 1 + gap);
                    let gc = new Date(subjectDateCursor), gca = 0;
                    while (gc <= end && gca < 30) {
                        if (!isDateBlocked(formatDateInput(gc))) {
                            subjectDateCursor = new Date(gc); subjectDateCursor.setDate(subjectDateCursor.getDate() + 1); break;
                        }
                        gc.setDate(gc.getDate() + 1); gca++;
                    }
                    logEntries.push({ subject: subName, requested: requestedDateStr, assigned: fallbackDate, reason: 'Fallback: ' + reason, slotType: lastSlotType || 'fullday' });
                    stats.conflictsResolved++;
                    return;
                }
                logEntries.push({ subject: subName, requested: requestedDateStr, assigned: '—', reason: 'No available working day in session range', slotType: lastSlotType || 'fullday' });
                stats.unableToSchedule++;
                return;
            }

            const blockedReason = findBlockedReason(requestedDateStr);
            const existingConflict = findExistingConflict(requestedDateStr, firstDivision);

            if (blockedReason === 'Sunday') { reason = `${requestedDateStr} is Sunday. Moved.`; stats.sundaysSkipped++; }
            else if (blockedReason) { reason = `${requestedDateStr} has "${blockedReason}". Moved.`; stats.eventsSkipped++; }
            else if (existingConflict) { reason = `${requestedDateStr} has "${existingConflict}" for this division. Moved.`; stats.conflictsResolved++; }
            else if (requestedDateStr !== assignedDateStr) { reason = `${requestedDateStr} unavailable. Assigned ${assignedDateStr}.`; stats.conflictsResolved++; }

            group.forEach(row => {
                row.examDate = assignedDateStr; row.slotType = lastSlotType || null;
                row.startTime = slotStart; row.endTime = slotEnd;
                row.duration = calcDuration(slotStart, slotEnd);
            });

            logEntries.push({ subject: subName, requested: requestedDateStr, assigned: assignedDateStr, reason: reason || `Scheduled on ${assignedDateStr}`, slotType: lastSlotType || 'fullday' });

            subjectDateCursor = new Date(assignedDateStr);
            subjectDateCursor.setDate(subjectDateCursor.getDate() + 1 + gap);
            let gc = new Date(subjectDateCursor), gci = 0;
            while (gc <= end && gci < 30) {
                if (!isDateBlocked(formatDateInput(gc))) {
                    subjectDateCursor = new Date(gc); subjectDateCursor.setDate(subjectDateCursor.getDate() + 1); break;
                }
                gc.setDate(gc.getDate() + 1); gci++;
            }
        });

        setTimetableRows(updatedRows);
        setSchedulingLog(logEntries);
        stats.autoAdjusted = logEntries.filter(e => e.reason && !e.reason.startsWith('Scheduled')).length;
        setSchedulingSummary(stats);
        toast.success(`Auto-scheduled ${stats.totalSubjects} subjects. ${stats.autoAdjusted} dates auto-adjusted.`);
    };

    // Bulk actions
    const handleSelectAllRows = (e) => {
        if (e.target.checked) {
            setSelectedRowIds(timetableRows.map(r => r.id));
        } else {
            setSelectedRowIds([]);
        }
    };

    const handleToggleRow = (id) => {
        setSelectedRowIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    };

    const applyBulkDate = (dateVal) => {
        if (!dateVal || selectedRowIds.length === 0) return;
        setTimetableRows(prev => prev.map(r => selectedRowIds.includes(r.id) ? { ...r, examDate: dateVal } : r));
        toast.info(`Updated date for ${selectedRowIds.length} rows`);
    };

    const applyBulkTime = (startTimeVal, endTimeVal) => {
        if (selectedRowIds.length === 0) return;
        const dur = calcDuration(startTimeVal, endTimeVal);
        setTimetableRows(prev => prev.map(r => selectedRowIds.includes(r.id) ? {
            ...r,
            startTime: startTimeVal,
            endTime: endTimeVal,
            duration: dur
        } : r));
        toast.info(`Updated timings for ${selectedRowIds.length} rows`);
    };

    const handleRowChange = (id, field, value) => {
        setTimetableRows(prev => prev.map(r => {
            if (r.id !== id) return r;
            const updated = { ...r, [field]: value };
            if (field === 'startTime' || field === 'endTime') {
                updated.duration = calcDuration(
                    field === 'startTime' ? value : r.startTime,
                    field === 'endTime' ? value : r.endTime
                );
            }
            return updated;
        }));
    };

    // Conflict Detector Engine
    const detectRowConflicts = (row) => {
        const issues = [];
        const autoResolved = [];
        if (!row.examDate) {
            issues.push('Date missing');
            return { hasConflict: true, issues, autoResolved, conflictType: 'manual' };
        }
        const d = new Date(row.examDate);
        if (d.getDay() === 0) {
            autoResolved.push('Sunday (auto-scheduler skips Sundays)');
        }
        if (row.startTime >= row.endTime) {
            issues.push('Invalid time range');
        }

        const rowSlotType = row.slotType || null;

        // Check overlap with other wizard rows in same division (respect slotType separation)
        const overlap = timetableRows.find(other =>
            other.id !== row.id &&
            other.division === row.division &&
            other.examDate === row.examDate &&
            other.startTime && other.endTime &&
            // Different slotTypes on same date do NOT conflict
            (other.slotType === rowSlotType || !other.slotType || !rowSlotType) &&
            ((other.startTime < row.endTime && other.startTime >= row.startTime) ||
                (other.endTime > row.startTime && other.endTime <= row.endTime))
        );
        if (overlap) {
            issues.push(`Time overlap with ${overlap.subject}`);
        }

        // Academic event conflict
        const evt = academicEvents.find(e =>
            formatDateInput(e.startDate) === row.examDate &&
            (e.isPublished || e.eventType === 'Holiday' || e.eventCategory === 'Holiday' || e.eventCategory === 'University' || e.eventCategory === 'Examination')
        );
        if (evt) {
            autoResolved.push(`Calendar: "${evt.title}" (auto-scheduler avoids this)`);
        }

        // Existing published/approved exam for same division
        const existingExam = exams.find(e =>
            e.isActive !== false &&
            ['published', 'approved'].includes(e.status) &&
            e.department === wizardSession.department &&
            e.semester === Number(wizardSession.semester) &&
            e.division === row.division &&
            formatDateInput(e.examDate) === row.examDate &&
            row.startTime && e.startTime && row.endTime && e.endTime &&
            (row.startTime < e.endTime && row.endTime > e.startTime)
        );
        if (existingExam) {
            autoResolved.push(`Existing "${existingExam.subject}" exam in this slot (auto-scheduler avoids this)`);
        }

        const conflictType = issues.length > 0 ? 'manual' : (autoResolved.length > 0 ? 'auto_resolved' : 'none');
        return { hasConflict: issues.length > 0 || autoResolved.length > 0, issues, autoResolved, conflictType };
    };

    const wizardConflictsCount = useMemo(() => {
        return timetableRows.reduce((acc, row) => {
            const c = detectRowConflicts(row);
            return acc + (c.conflictType === 'manual' ? 1 : 0);
        }, 0);
    }, [timetableRows, academicEvents, exams]);

    const wizardAutoResolvedCount = useMemo(() => {
        return timetableRows.reduce((acc, row) => {
            const c = detectRowConflicts(row);
            return acc + (c.conflictType === 'auto_resolved' ? 1 : 0);
        }, 0);
    }, [timetableRows, academicEvents, exams]);

    // Final Validation before Save
    const validateSession = () => {
        const errors = [];
        const warnings = [];

        timetableRows.forEach((row, i) => {
            if (!row.examDate) {
                errors.push({ row: i + 1, subject: row.subject, division: row.division, message: 'Missing exam date' });
            }
            if (row.startTime && row.endTime && row.startTime >= row.endTime) {
                errors.push({ row: i + 1, subject: row.subject, division: row.division, message: 'Invalid time range (start >= end)' });
            }
        });

        // Duplicate check within session
        const seen = new Set();
        timetableRows.forEach((row, i) => {
            if (!row.examDate) return;
            const key = `${row.division}|${row.examDate}|${row.startTime}|${row.endTime}|${row.subject}`;
            if (seen.has(key)) {
                errors.push({ row: i + 1, subject: row.subject, division: row.division, message: `Duplicate: "${row.subject}" already scheduled for ${row.division} on ${row.examDate} at ${row.startTime}` });
            }
            seen.add(key);
        });

        // Time overlap within same division on same date
        const byDivDate = {};
        timetableRows.forEach(row => {
            if (!row.examDate || !row.startTime || !row.endTime) return;
            const k = `${row.division}|${row.examDate}`;
            if (!byDivDate[k]) byDivDate[k] = [];
            byDivDate[k].push(row);
        });
        Object.values(byDivDate).forEach(rows => {
            for (let i = 0; i < rows.length; i++) {
                for (let j = i + 1; j < rows.length; j++) {
                    const a = rows[i], b = rows[j];
                    const sameSlot = (a.slotType === b.slotType || !a.slotType || !b.slotType);
                    if (sameSlot && a.startTime < b.endTime && a.endTime > b.startTime) {
                        errors.push({ row: -1, subject: `${a.subject} & ${b.subject}`, division: a.division, message: `Time overlap between "${a.subject}" and "${b.subject}" on ${a.examDate}` });
                    }
                }
            }
        });

        // Warnings for conflicts with existing exams
        timetableRows.forEach(row => {
            if (!row.examDate) return;
            const existing = exams.find(e =>
                e.isActive !== false && ['published', 'approved'].includes(e.status) &&
                e.department === wizardSession.department &&
                e.semester === Number(wizardSession.semester) &&
                e.division === row.division &&
                formatDateInput(e.examDate) === row.examDate &&
                row.startTime && e.startTime && row.endTime && e.endTime &&
                (row.startTime < e.endTime && row.endTime > e.startTime)
            );
            if (existing) {
                warnings.push({ subject: row.subject, division: row.division, message: `Conflicts with existing "${existing.subject}" exam on ${row.examDate}` });
            }
        });

        return { errors, warnings };
    };

    // Step 5: Save entire Session Batch
    const handleSaveSessionBatch = async () => {
        const { errors, warnings } = validateSession();

        if (errors.length > 0) {
            setValidationErrors(errors);
            setShowValidationModal(true);
            return;
        }

        if (warnings.length > 0 && !window.confirm(`${warnings.length} conflict warning(s) found. Continue saving?\n\n${warnings.slice(0, 5).map(w => `• ${w.subject} (${w.division}): ${w.message}`).join('\n')}${warnings.length > 5 ? `\n...and ${warnings.length - 5} more` : ''}`)) {
            return;
        }

        setSubmittingWizard(true);
        try {
            let successCount = 0;
            for (const row of timetableRows) {
                const payload = {
                    academicYear: wizardSession.academicYear,
                    semester: Number(wizardSession.semester),
                    department: wizardSession.department,
                    division: row.division,
                    subject: row.subject,
                    subjectCode: row.subjectCode,
                    credits: Number(row.credits) || 4,
                    examType: wizardSession.examType,
                    examDate: row.examDate,
                    startTime: row.startTime,
                    endTime: row.endTime,
                    duration: Number(row.duration) || 180,
                    venue: row.venue || '',
                    maxMarks: Number(wizardSession.maxMarks) || 100,
                    passingMarks: Number(wizardSession.passingMarks) || 40,
                    instructions: wizardSession.instructions,
                    priority: wizardSession.priority,
                };
                await axios.post(API, payload, config);
                successCount++;
            }
            toast.success(`Exam Session created! Successfully scheduled ${successCount} subject exams.`);
            setShowWizard(false);
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create complete exam session');
        } finally {
            setSubmittingWizard(false);
        }
    };

    // Single Edit / Single Submit handlers
    const handleDelete = async (id) => {
        setOpenActionMenuId(null);
        if (!window.confirm('Delete this exam? This action cannot be undone.')) return;
        try {
            await axios.delete(`${API}/${id}`, config);
            toast.success('Exam deleted');
            setSelectedExam(null);
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to delete');
        }
    };

    const handleSendToRegistrar = async (id) => {
        setOpenActionMenuId(null);
        try {
            await axios.put(`${API}/${id}/send-to-registrar`, {}, config);
            toast.success('Sent to Registrar for review');
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to send');
        }
    };

    const handleSendToDean = async (id) => {
        setOpenActionMenuId(null);
        try {
            await axios.put(`${API}/${id}/send-to-dean`, {}, config);
            toast.success('Sent to Dean for approval');
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to send');
        }
    };

    const handleSendForApproval = async (id) => {
        setOpenActionMenuId(null);
        try {
            await axios.put(`${API}/${id}/send-for-approval`, {}, config);
            toast.success('Sent for approval');
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to send for approval');
        }
    };

    const handlePublish = async (id) => {
        setOpenActionMenuId(null);
        try {
            await axios.put(`${API}/${id}/publish`, {}, config);
            toast.success('Exam published');
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish');
        }
    };

    const handleArchive = async (id) => {
        setOpenActionMenuId(null);
        try {
            await axios.put(`${API}/${id}/archive`, {}, config);
            toast.success('Exam archived');
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to archive');
        }
    };

    const handleDuplicate = async (id) => {
        setOpenActionMenuId(null);
        try {
            await axios.post(`${API}/${id}/duplicate`, {}, config);
            toast.success('Exam duplicated as draft');
            loadData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to duplicate');
        }
    };

    const handleExportCSV = () => {
        const headers = ['Subject', 'Subject Code', 'Department', 'Semester', 'Division', 'Exam Type', 'Date', 'Start Time', 'End Time', 'Duration', 'Status'];
        const rows = filtered.map(e => [
            e.subject, e.subjectCode || '', e.department, e.semester, e.division,
            e.examType, formatDate(e.examDate), e.startTime, e.endTime,
            e.duration || '', e.status
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `exam-schedule-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('CSV exported');
    };

    const hasActiveFilters = Boolean(
        searchTerm || filterDepartment || filterSemester || filterType || filterStatus || filterAcademicYear || filterDivision || filterStartDate || filterEndDate
    );

    if (loading) {
        return (
            <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 min-h-screen space-y-6">
                <div className="h-10 w-72 bg-gray-200 rounded-xl animate-pulse" />
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[...Array(6)].map((_, i) => (
                        <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
                    ))}
                </div>
                <div className="h-64 bg-gray-100 rounded-3xl animate-pulse" />
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 min-h-screen space-y-6 text-gray-800">
            {/* Header */}
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200">
                <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Examination Office</div>
                    <h1 className="text-xl font-bold text-gray-900 tracking-tight mt-0.5">
                        Exam Schedule Management
                    </h1>
                    <p className="text-xs text-gray-500 mt-0.5 font-medium">
                        {isExamOfficer
                            ? 'Create examination sessions, auto-schedule timetables, and submit for Registrar review.'
                            : isRegistrar
                                ? 'Review, approve, publish, and manage university examination sessions.'
                                : 'Manage university examination schedules.'}
                    </p>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                        onClick={handleExportCSV}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 text-gray-700 rounded-md text-xs font-semibold hover:bg-gray-50 transition-colors shadow-xs"
                    >
                        <FaFileExcel className="text-emerald-600" size={12} /> Export CSV
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 text-gray-700 rounded-md text-xs font-semibold hover:bg-gray-50 transition-colors shadow-xs"
                    >
                        <FaFilePdf className="text-rose-600" size={12} /> Print
                    </button>
                    <button
                        onClick={openWizardModal}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-blue-600 text-white rounded-md text-xs font-semibold hover:bg-blue-700 transition-colors shadow-xs"
                    >
                        <FaMagic size={12} /> + Create Exam Session
                    </button>
                </div>
            </div>

            {/* Statistics Metric Strip */}
            {stats && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Total</p>
                            <p className="text-lg font-bold text-gray-900 mt-0.5">{stats.total}</p>
                        </div>
                        <div className="p-1.5 bg-gray-100 text-gray-600 rounded"><FaLayerGroup size={12} /></div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Draft</p>
                            <p className="text-lg font-bold text-gray-700 mt-0.5">{stats.draft}</p>
                        </div>
                        <div className="p-1.5 bg-gray-100 text-gray-500 rounded"><FaEdit size={12} /></div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-amber-700 uppercase tracking-wider">Pending Reg.</p>
                            <p className="text-lg font-bold text-amber-800 mt-0.5">{stats.pendingRegistrar || 0}</p>
                        </div>
                        <div className="p-1.5 bg-amber-50 text-amber-700 rounded border border-amber-200"><FaPaperPlane size={12} /></div>
                    </div>
                    {isRegistrar && (
                        <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs flex items-center justify-between">
                            <div>
                                <p className="text-[10px] font-bold text-yellow-800 uppercase tracking-wider">Pending Appr.</p>
                                <p className="text-lg font-bold text-yellow-900 mt-0.5">{stats.pendingApproval || 0}</p>
                            </div>
                            <div className="p-1.5 bg-yellow-50 text-yellow-800 rounded border border-yellow-200"><FaRedo size={12} /></div>
                        </div>
                    )}
                    <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Published</p>
                            <p className="text-lg font-bold text-emerald-800 mt-0.5">{stats.published}</p>
                        </div>
                        <div className="p-1.5 bg-emerald-50 text-emerald-700 rounded border border-emerald-200"><FaCheckCircle size={12} /></div>
                    </div>
                    <div className="bg-white p-3 rounded-lg border border-gray-200 shadow-xs flex items-center justify-between">
                        <div>
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Archived</p>
                            <p className="text-lg font-bold text-slate-700 mt-0.5">{stats.archived}</p>
                        </div>
                        <div className="p-1.5 bg-slate-100 text-slate-600 rounded border border-slate-200"><FaArchive size={12} /></div>
                    </div>
                </div>
            )}

            {/* Filter Section (2 Rows) */}
            <div className="bg-white rounded-2xl p-4 border border-gray-200/70 shadow-sm space-y-3">
                {/* Filter Row 1 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    <div className="relative sm:col-span-2 lg:col-span-1">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            placeholder="Search subject, code, div…"
                            className="w-full pl-9 pr-3 py-2 bg-gray-50 rounded-xl text-xs font-semibold outline-none ring-1 ring-gray-200 focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                        />
                    </div>
                    <select
                        value={filterDepartment}
                        onChange={e => setFilterDepartment(e.target.value)}
                        className="px-3 py-2 bg-gray-50 rounded-xl text-xs font-semibold ring-1 ring-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                    >
                        <option value="">All Departments</option>
                        {[...new Set(exams.map(e => e.department))].filter(Boolean).sort().map(d => (
                            <option key={d} value={d}>{d}</option>
                        ))}
                    </select>
                    <select
                        value={filterSemester}
                        onChange={e => setFilterSemester(e.target.value)}
                        className="px-3 py-2 bg-gray-50 rounded-xl text-xs font-semibold ring-1 ring-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                    >
                        <option value="">All Semesters</option>
                        {[...new Set(exams.map(e => e.semester))].filter(Boolean).sort((a, b) => a - b).map(s => (
                            <option key={s} value={s}>Semester {s}</option>
                        ))}
                    </select>
                    <select
                        value={filterType}
                        onChange={e => setFilterType(e.target.value)}
                        className="px-3 py-2 bg-gray-50 rounded-xl text-xs font-semibold ring-1 ring-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                    >
                        <option value="">All Exam Types</option>
                        {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <select
                        value={filterStatus}
                        onChange={e => setFilterStatus(e.target.value)}
                        className="px-3 py-2 bg-gray-50 rounded-xl text-xs font-semibold ring-1 ring-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                    >
                        <option value="">All Statuses</option>
                        {Object.entries(statusConfig).map(([k, v]) => (
                            <option key={k} value={k}>{v.label}</option>
                        ))}
                    </select>
                </div>

                {/* Filter Row 2 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1 border-t border-gray-100">
                    <select
                        value={filterAcademicYear}
                        onChange={e => setFilterAcademicYear(e.target.value)}
                        className="px-3 py-2 bg-gray-50 rounded-xl text-xs font-semibold ring-1 ring-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                    >
                        <option value="">All Academic Years</option>
                        {[...new Set(exams.map(e => e.academicYear))].filter(Boolean).sort().map(y => (
                            <option key={y} value={y}>{y}</option>
                        ))}
                    </select>
                    <select
                        value={filterDivision}
                        onChange={e => setFilterDivision(e.target.value)}
                        className="px-3 py-2 bg-gray-50 rounded-xl text-xs font-semibold ring-1 ring-gray-200 outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                    >
                        <option value="">All Divisions</option>
                        {[...new Set(exams.map(e => e.division))].filter(Boolean).sort().map(d => (
                            <option key={d} value={d}>{d}</option>
                        ))}
                    </select>
                    <div className="flex items-center gap-1.5 bg-gray-50 px-2.5 py-1.5 rounded-xl ring-1 ring-gray-200">
                        <span className="text-[10px] font-bold text-gray-400 uppercase">From:</span>
                        <input
                            type="date"
                            value={filterStartDate}
                            onChange={e => setFilterStartDate(e.target.value)}
                            className="bg-transparent text-xs font-semibold outline-none w-full text-gray-700"
                        />
                    </div>
                    <div className="flex items-center gap-1.5 bg-gray-50 px-2.5 py-1.5 rounded-xl ring-1 ring-gray-200">
                        <span className="text-[10px] font-bold text-gray-400 uppercase">To:</span>
                        <input
                            type="date"
                            value={filterEndDate}
                            onChange={e => setFilterEndDate(e.target.value)}
                            className="bg-transparent text-xs font-semibold outline-none w-full text-gray-700"
                        />
                    </div>
                    <div className="flex items-center gap-2">
                        {hasActiveFilters && (
                            <button
                                onClick={resetFilters}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold hover:bg-rose-100 transition-all"
                            >
                                <FaTimes size={11} /> Reset Filters
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Segmented Status Tabs */}
            <div className="bg-gray-100/80 p-1.5 rounded-2xl flex flex-wrap gap-1 border border-gray-200/60">
                {tabs.map(tab => {
                    const isActive = activeTab === tab;
                    const label = tab === 'all'
                        ? 'All'
                        : tab === 'pending_registrar'
                            ? 'Pending Registrar'
                            : tab === 'pending_approval'
                                ? 'Pending Approval'
                                : tab.charAt(0).toUpperCase() + tab.slice(1);
                    return (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all inline-flex items-center gap-2 ${isActive
                                    ? 'bg-white text-emerald-800 shadow-sm font-bold ring-1 ring-black/5'
                                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/50'
                                }`}
                        >
                            {label}
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'
                                }`}>
                                {tabCounts[tab] || 0}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Main Table View */}
            <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-200/70">
                {filtered.length === 0 ? (
                    <div className="p-12 text-center flex flex-col items-center justify-center">
                        <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl mb-3">
                            <FaInbox size={32} />
                        </div>
                        <h3 className="text-base font-bold text-gray-900">No Exams Found</h3>
                        <p className="text-xs text-gray-500 mt-1 max-w-sm">
                            No examination schedule entries match your active filters or selected tab.
                        </p>
                        <div className="flex gap-2 mt-4">
                            {hasActiveFilters && (
                                <button
                                    onClick={resetFilters}
                                    className="px-3.5 py-2 bg-gray-100 text-gray-700 rounded-xl text-xs font-semibold hover:bg-gray-200 transition-all"
                                >
                                    Clear Filters
                                </button>
                            )}
                            <button
                                onClick={openWizardModal}
                                className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all shadow-sm"
                            >
                                + Create Exam Session
                            </button>
                        </div>
                    </div>
                ) : (
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/80 border-b border-gray-200/70 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                                <th className="py-3 px-4 rounded-tl-2xl">Subject</th>
                                <th className="py-3 px-4">Exam Type</th>
                                <th className="py-3 px-4">Department</th>
                                <th className="py-3 px-4 text-center">Division</th>
                                <th className="py-3 px-4">Date</th>
                                <th className="py-3 px-4">Time</th>
                                <th className="py-3 px-4">Status</th>
                                <th className="py-3 px-4 text-right rounded-tr-2xl">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs">
                            {filtered.map((exam, index) => (
                                <tr key={exam._id} className="hover:bg-gray-50/60 transition-colors">
                                    <td className="py-3.5 px-4">
                                        <div className="font-bold text-gray-900 text-sm leading-tight">{exam.subject}</div>
                                        <div className="text-[11px] text-gray-400 font-mono mt-0.5">
                                            {exam.subjectCode || '—'} · Sem {exam.semester}
                                        </div>
                                    </td>
                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                        <TypeBadge type={exam.examType} />
                                    </td>
                                    <td className="py-3.5 px-4 max-w-[150px] truncate text-gray-600 font-medium">
                                        {exam.department}
                                    </td>
                                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                        <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 text-xs font-bold border border-gray-200">
                                            {exam.division}
                                        </span>
                                    </td>
                                    <td className="py-3.5 px-4 whitespace-nowrap font-medium text-gray-700">
                                        {formatDate(exam.examDate)}
                                    </td>
                                    <td className="py-3.5 px-4 whitespace-nowrap text-gray-600">
                                        {formatTime(exam.startTime)} - {formatTime(exam.endTime)}
                                    </td>
                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                        <StatusPill status={exam.status} />
                                    </td>
                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                        <div className="inline-flex items-center gap-1.5 justify-end">
                                            {/* Inline Eye & Edit Buttons */}
                                            <button
                                                onClick={() => setSelectedExam(exam)}
                                                className="p-1.5 text-gray-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-all border border-gray-200 hover:border-emerald-200"
                                                title="View Details"
                                            >
                                                <FaEye size={13} />
                                            </button>

                                            {['draft', 'rejected'].includes(exam.status) && (
                                                <button
                                                    onClick={() => {
                                                        setSingleForm({
                                                            academicYear: exam.academicYear || '',
                                                            semester: exam.semester,
                                                            department: exam.department,
                                                            division: exam.division,
                                                            subject: exam.subject,
                                                            subjectCode: exam.subjectCode || '',
                                                            credits: exam.credits || '',
                                                            examType: exam.examType,
                                                            examDate: formatDateInput(exam.examDate),
                                                            startTime: exam.startTime,
                                                            endTime: exam.endTime,
                                                            venue: exam.venue,
                                                            duration: exam.duration || '',
                                                            maxMarks: exam.maxMarks || 100,
                                                            passingMarks: exam.passingMarks || 40,
                                                            instructions: exam.instructions || '',
                                                            priority: exam.priority || 'Normal',
                                                        });
                                                        setEditingId(exam._id);
                                                        setShowSingleForm(true);
                                                    }}
                                                    className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-all border border-gray-200 hover:border-blue-200"
                                                    title="Edit Exam"
                                                >
                                                    <FaEdit size={13} />
                                                </button>
                                            )}

                                            {/* Three dots dropdown menu */}
                                            <div className="relative inline-block text-left">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setOpenActionMenuId(openActionMenuId === exam._id ? null : exam._id);
                                                    }}
                                                    className={`p-1.5 rounded-lg transition-all border ${openActionMenuId === exam._id
                                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 border-gray-200'
                                                        }`}
                                                    title="More Actions"
                                                >
                                                    <FaEllipsisV size={13} />
                                                </button>

                                                {/* Dropdown Menu Popup */}
                                                {openActionMenuId === exam._id && (
                                                    <div
                                                        ref={menuRef}
                                                        className={`absolute right-0 z-50 w-48 bg-white rounded-2xl shadow-xl border border-gray-200 py-1.5 text-left text-xs ${index >= filtered.length - 2 && filtered.length > 2
                                                                ? 'bottom-full mb-2'
                                                                : 'top-full mt-2'
                                                            }`}
                                                    >
                                                        <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400 border-b border-gray-100">
                                                            Exam Actions
                                                        </div>

                                                        {isExamOfficer && ['draft', 'rejected'].includes(exam.status) && (
                                                            <button
                                                                onClick={() => handleSendToRegistrar(exam._id)}
                                                                className="w-full px-3 py-2 hover:bg-amber-50 flex items-center gap-2 text-amber-700 font-medium transition"
                                                            >
                                                                <FaPaperPlane size={12} /> Submit to Registrar
                                                            </button>
                                                        )}

                                                        {isRegistrar && ['draft', 'pending_registrar'].includes(exam.status) && (
                                                            <button
                                                                onClick={() => handleSendToDean(exam._id)}
                                                                className="w-full px-3 py-2 hover:bg-amber-50 flex items-center gap-2 text-amber-700 font-medium transition"
                                                            >
                                                                <FaPaperPlane size={12} /> Send to Dean
                                                            </button>
                                                        )}

                                                        {isRegistrar && ['draft', 'pending_registrar'].includes(exam.status) && (
                                                            <button
                                                                onClick={() => handleSendForApproval(exam._id)}
                                                                className="w-full px-3 py-2 hover:bg-indigo-50 flex items-center gap-2 text-indigo-700 font-medium transition"
                                                            >
                                                                <FaRedo size={12} /> Request Approval
                                                            </button>
                                                        )}

                                                        {isRegistrar && exam.status === 'approved' && (
                                                            <button
                                                                onClick={() => handlePublish(exam._id)}
                                                                className="w-full px-3 py-2 hover:bg-emerald-50 flex items-center gap-2 text-emerald-700 font-bold transition"
                                                            >
                                                                <FaCheckCircle size={12} /> Publish Exam
                                                            </button>
                                                        )}

                                                        {isRegistrar && exam.status === 'published' && (
                                                            <button
                                                                onClick={() => handleArchive(exam._id)}
                                                                className="w-full px-3 py-2 hover:bg-slate-100 flex items-center gap-2 text-slate-700 font-medium transition"
                                                            >
                                                                <FaArchive size={12} /> Archive Exam
                                                            </button>
                                                        )}

                                                        {['published', 'archived'].includes(exam.status) && (
                                                            <button
                                                                onClick={() => handleDuplicate(exam._id)}
                                                                className="w-full px-3 py-2 hover:bg-indigo-50 flex items-center gap-2 text-indigo-700 font-medium transition"
                                                            >
                                                                <FaCopy size={12} /> Duplicate Draft
                                                            </button>
                                                        )}

                                                        {['draft', 'rejected'].includes(exam.status) && (
                                                            <button
                                                                onClick={() => handleDelete(exam._id)}
                                                                className="w-full px-3 py-2 hover:bg-rose-50 flex items-center gap-2 text-rose-700 font-medium border-t border-gray-100 mt-1 transition"
                                                            >
                                                                <FaTrash size={12} /> Delete Exam
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* ========================================================================= */}
            {/* ── MULTI-STEP EXAM SESSION CREATION WIZARD MODAL ── */}
            {/* ========================================================================= */}
            {showWizard && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-gray-900/50 backdrop-blur-xs" onClick={() => setShowWizard(false)}>
                    <div className="bg-white rounded-xl w-full max-w-5xl shadow-xl overflow-hidden max-h-[88vh] flex flex-col border border-gray-200" onClick={e => e.stopPropagation()}>
                        
                        {/* Wizard Header */}
                        <div className="bg-white border-b border-gray-200 px-6 py-3.5 flex justify-between items-center">
                            <div className="flex items-center gap-2.5">
                                <div className="p-1.5 bg-blue-50 text-blue-600 rounded-md">
                                    <FaUniversity size={15} />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-gray-900">Create Examination Session</h2>
                                    <p className="text-[11px] text-gray-500">Step {wizardStep} of 5 · University ERP Session Builder</p>
                                </div>
                            </div>
                            <button onClick={() => setShowWizard(false)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition">
                                <FaTimes size={13} />
                            </button>
                        </div>

                        {/* Wizard Step Indicator Bar */}
                        <div className="bg-gray-50/80 border-b border-gray-200 px-6 py-2.5">
                            <div className="flex items-center justify-between max-w-3xl mx-auto">
                                {[
                                    { step: 1, label: '1. Setup' },
                                    { step: 2, label: '2. Subjects' },
                                    { step: 3, label: '3. Timetable' },
                                    { step: 4, label: '4. Conflicts' },
                                    { step: 5, label: '5. Preview & Save' },
                                ].map((item, idx) => (
                                    <div key={item.step} className="flex items-center">
                                        <div
                                            onClick={() => { if (item.step < wizardStep) setWizardStep(item.step); }}
                                            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                                                wizardStep === item.step
                                                    ? 'bg-blue-600 text-white shadow-xs'
                                                    : item.step < wizardStep
                                                        ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                                        : 'bg-gray-200 text-gray-500 cursor-not-allowed'
                                            }`}
                                        >
                                            <span>{item.label}</span>
                                        </div>
                                        {idx < 4 && <div className={`h-0.5 w-4 sm:w-8 mx-1 ${wizardStep > item.step ? 'bg-blue-500' : 'bg-gray-200'}`} />}
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Wizard Content Body */}
                        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
                            
                            {/* STEP 1: SESSION SETUP */}
                            {wizardStep === 1 && (
                                <div className="space-y-4 max-w-3xl mx-auto">
                                    <div className="bg-emerald-50/60 border border-emerald-100 p-4 rounded-2xl text-emerald-900">
                                        <h3 className="font-extrabold text-sm flex items-center gap-2">
                                            <FaUniversity /> Examination Session Configuration
                                        </h3>
                                        <p className="text-xs text-emerald-700 mt-1">
                                            Define the master session criteria for your department and semester. All subjects will be loaded automatically in the next step.
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Academic Year *</label>
                                            <select name="academicYear" value={wizardSession.academicYear} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500">
                                                {academicYears.map(y => <option key={y._id} value={y.label}>{y.label}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Department *</label>
                                            <select name="department" value={wizardSession.department} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500">
                                                {departments.map(d => <option key={d} value={d}>{d}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Semester *</label>
                                            <select name="semester" value={wizardSession.semester} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500">
                                                {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Exam Type *</label>
                                            <select name="examType" value={wizardSession.examType} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500">
                                                {EXAM_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Exam Session Title *</label>
                                            <input name="sessionTitle" value={wizardSession.sessionTitle} onChange={handleWizardSessionChange} placeholder="e.g. Mid Semester Examination - Sem 1" className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500" />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Session Start Date *</label>
                                            <input type="date" name="startDate" value={wizardSession.startDate} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500" />
                                        </div>
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Session End Date *</label>
                                            <input type="date" name="endDate" value={wizardSession.endDate} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500" />
                                        </div>
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Buffer Gap Days</label>
                                            <input type="number" name="gapDays" min={0} max={5} value={wizardSession.gapDays} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500" />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Session Mode *</label>
                                            <select name="sessionMode" value={wizardSession.sessionMode || 'fullday'} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500">
                                                <option value="fullday">Full Day</option>
                                                <option value="morning">Morning Only</option>
                                                <option value="afternoon">Afternoon Only</option>
                                                <option value="split">Split (AM/PM Alternating)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Default Exam Start Time</label>
                                            <input type="time" name="defaultStartTime" value={wizardSession.defaultStartTime} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500" />
                                        </div>
                                        <div>
                                            <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Default Exam End Time</label>
                                            <input type="time" name="defaultEndTime" value={wizardSession.defaultEndTime} onChange={handleWizardSessionChange} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-bold border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="font-bold text-gray-600 uppercase tracking-wider text-[10px]">Session Instructions</label>
                                        <textarea name="instructions" value={wizardSession.instructions} onChange={handleWizardSessionChange} rows={3} className="w-full mt-1.5 px-3.5 py-2.5 bg-gray-50 rounded-xl font-medium border border-gray-200 outline-none focus:ring-2 focus:ring-emerald-500" />
                                    </div>
                                </div>
                            )}

                            {/* STEP 2: AUTO LOAD SUBJECTS & DIVISIONS */}
                            {wizardStep === 2 && (
                                <div className="space-y-4 max-w-4xl mx-auto">
                                    <div className="flex justify-between items-center bg-gray-50 p-4 rounded-2xl border border-gray-200">
                                        <div>
                                            <h3 className="font-extrabold text-sm text-gray-900">{wizardSession.sessionTitle}</h3>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                Department: <strong className="text-gray-700">{wizardSession.department}</strong> · Semester: <strong className="text-gray-700">{wizardSession.semester}</strong>
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold">
                                                {loadedSubjects.length} Unique Subjects
                                                {rawSubjectCount > loadedSubjects.length && (
                                                    <span className="ml-1 text-emerald-500">(from {rawSubjectCount})</span>
                                                )}
                                            </span>
                                            {rawSubjectCount > loadedSubjects.length && (
                                                <label className="flex items-center gap-1.5 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={deduplicateSubjects}
                                                        onChange={async (e) => {
                                                            setDeduplicateSubjects(e.target.checked);
                                                            setWizardStep(1);
                                                            setTimeout(() => proceedToStep2(), 50);
                                                        }}
                                                        className="rounded text-emerald-600"
                                                    />
                                                    <span className="text-[10px] font-bold text-gray-500">Deduplicate</span>
                                                </label>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="font-bold text-gray-700 text-xs mb-2 block">
                                            Select Target Divisions for this Session:
                                        </label>
                                        <div className="flex flex-wrap gap-2">
                                            {availableDivisions.map(div => {
                                                const checked = selectedDivisions.includes(div);
                                                return (
                                                    <button
                                                        key={div}
                                                        type="button"
                                                        onClick={() => setSelectedDivisions(prev => checked ? prev.filter(d => d !== div) : [...prev, div])}
                                                        className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                                                            checked
                                                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                                                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
                                                        }`}
                                                    >
                                                        {div} {checked && '✓'}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="font-bold text-xs text-gray-700 mb-2">
                                            Auto-Loaded Subjects for Semester {wizardSession.semester}
                                            {wizardSession.sessionMode === 'split' && (
                                                <span className="ml-2 text-[10px] text-indigo-600">(Split AM/PM Mode — subjects alternate slots)</span>
                                            )}
                                        </h4>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                            {loadedSubjects.map((sub, idx) => {
                                                const slotLabel = wizardSession.sessionMode === 'split'
                                                    ? (idx % 2 === 0 ? '☀️ AM' : '🌙 PM')
                                                    : null;
                                                return (
                                                    <div key={idx} className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-sm space-y-1">
                                                        <div className="flex justify-between items-start">
                                                            <h5 className="font-bold text-gray-900 text-xs">{sub.subjectName}</h5>
                                                            <div className="flex items-center gap-1">
                                                                {slotLabel && <span className="text-[10px] font-bold text-indigo-600">{slotLabel}</span>}
                                                                <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600 font-mono text-[10px] font-bold">{sub.subjectCode || 'SUB'}</span>
                                                            </div>
                                                        </div>
                                                        <p className="text-[11px] text-gray-500">Credits: <span className="font-semibold text-gray-700">{sub.isLab ? 2 : (sub.credits || 4)}</span> {sub.isLab ? '(Lab Course)' : '(Theory)'}</p>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* STEP 3: TIMETABLE BUILDER */}
                            {wizardStep === 3 && (
                                <div className="space-y-4">
                                    {/* Action Bar */}
                                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-emerald-50/80 p-3.5 rounded-2xl border border-emerald-100">
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={runAutoScheduler}
                                                className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition shadow-sm flex items-center gap-1.5"
                                            >
                                                <FaMagic size={13} /> Auto-Generate Schedule
                                            </button>
                                            <span className="text-[11px] text-emerald-800 font-medium">
                                                Smart scheduler — avoids Sundays, holidays, university events, and existing exams. Auto-logs every adjustment.
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-2 text-xs">
                                            <span className="font-bold text-gray-600">{selectedRowIds.length} Selected</span>
                                            {selectedRowIds.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const d = prompt('Enter date (YYYY-MM-DD) for selected rows:');
                                                        if (d) applyBulkDate(d);
                                                    }}
                                                    className="px-3 py-1.5 bg-white border border-emerald-200 text-emerald-800 font-bold rounded-xl hover:bg-emerald-100"
                                                >
                                                    Bulk Date
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Collapsible Status Banner */}
                                    {schedulingSummary && (
                                        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                                            <details className="group">
                                                <summary className="flex items-center justify-between p-3.5 cursor-pointer hover:bg-gray-50 transition">
                                                    <div className="flex items-center gap-3">
                                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                                            schedulingSummary.unableToSchedule > 0 || wizardConflictsCount > 0
                                                                ? 'bg-rose-100 text-rose-800'
                                                                : schedulingSummary.autoAdjusted > 0
                                                                    ? 'bg-amber-100 text-amber-800'
                                                                    : 'bg-emerald-100 text-emerald-800'
                                                        }`}>
                                                            {schedulingSummary.unableToSchedule > 0 || wizardConflictsCount > 0
                                                                ? '⚠ Has Issues'
                                                                : schedulingSummary.autoAdjusted > 0
                                                                    ? '⚡ Auto-Adjusted'
                                                                    : '✓ All Clean'}
                                                        </span>
                                                        <span className="text-xs text-gray-500">
                                                            {schedulingSummary.totalSubjects} subjects · {schedulingSummary.totalRows} rows · {schedulingSummary.autoAdjusted} adjusted · {wizardConflictsCount} conflicts
                                                        </span>
                                                    </div>
                                                    <FaChevronDown className="text-gray-400 group-open:rotate-180 transition-transform" size={11} />
                                                </summary>
                                                <div className="px-3.5 pb-3 space-y-1 max-h-40 overflow-y-auto border-t border-gray-100 pt-2">
                                                    {schedulingLog.map((entry, i) => (
                                                        <div key={i} className="text-[11px] flex items-start gap-2">
                                                            <span className={`w-1.5 h-1.5 rounded-full mt-1 flex-shrink-0 ${
                                                                entry.assigned === '—' ? 'bg-rose-400' : 'bg-emerald-400'
                                                            }`} />
                                                            <div>
                                                                <span className="font-bold text-gray-800">{entry.subject}</span>
                                                                {entry.slotType && <span className="text-[10px] text-indigo-500 ml-1">({entry.slotType === 'morning' ? 'AM' : 'PM'})</span>}
                                                                <span className="text-gray-400 mx-1">→</span>
                                                                <span className="font-semibold text-emerald-700">{entry.assigned}</span>
                                                                <span className="text-gray-400 ml-1">({entry.reason})</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </details>
                                        </div>
                                    )}

                                    {/* Grouped Timetable Cards */}
                                    {timetableRows.length > 0 && (
                                        <div className="space-y-4">
                                            {[...new Set(timetableRows.map(r => r.division))].sort().map(div => {
                                                const divRows = timetableRows.filter(r => r.division === div);
                                                const scheduledCount = divRows.filter(r => r.examDate).length;
                                                const conflictCount = divRows.filter(r => detectRowConflicts(r).conflictType === 'manual').length;
                                                return (
                                                    <div key={div} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                                                        <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                                                            <div className="flex items-center gap-2">
                                                                <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-800 rounded-lg text-xs font-extrabold">{div}</span>
                                                                <span className="text-[11px] text-gray-500">{scheduledCount}/{divRows.length} scheduled</span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                {conflictCount > 0 && (
                                                                    <span className="text-[10px] text-rose-600 font-bold flex items-center gap-1">
                                                                        <FaExclamationTriangle size={9} /> {conflictCount} conflict{conflictCount > 1 ? 's' : ''}
                                                                    </span>
                                                                )}
                                                                <label className="flex items-center gap-1.5 cursor-pointer">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={divRows.every(r => selectedRowIds.includes(r.id))}
                                                                        onChange={() => {
                                                                            const allSelected = divRows.every(r => selectedRowIds.includes(r.id));
                                                                            if (allSelected) {
                                                                                setSelectedRowIds(prev => prev.filter(id => !divRows.some(r => r.id === id)));
                                                                            } else {
                                                                                setSelectedRowIds(prev => [...new Set([...prev, ...divRows.map(r => r.id)])]);
                                                                            }
                                                                        }}
                                                                        className="rounded text-emerald-600"
                                                                    />
                                                                    <span className="text-[10px] font-bold text-gray-500">Select All</span>
                                                                </label>
                                                            </div>
                                                        </div>
                                                        <div className="overflow-x-auto">
                                                            <table className="w-full text-left border-collapse text-xs">
                                                                <thead>
                                                                    <tr className="text-[10px] font-bold uppercase text-gray-400 border-b border-gray-100">
                                                                        <th className="p-2.5 w-8"></th>
                                                                        <th className="p-2.5">Subject</th>
                                                                        <th className="p-2.5">Date</th>
                                                                        <th className="p-2.5">Start</th>
                                                                        <th className="p-2.5">End</th>
                                                                        <th className="p-2.5">Dur</th>
                                                                        <th className="p-2.5">Slot</th>
                                                                        <th className="p-2.5 text-center">Status</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody className="divide-y divide-gray-50">
                                                                    {divRows.map(row => {
                                                                        const conf = detectRowConflicts(row);
                                                                        const isChecked = selectedRowIds.includes(row.id);
                                                                        return (
                                                                            <tr key={row.id} className={`hover:bg-gray-50/80 transition ${isChecked ? 'bg-emerald-50/30' : ''}`}>
                                                                                <td className="p-2.5 text-center">
                                                                                    <input type="checkbox" checked={isChecked} onChange={() => handleToggleRow(row.id)} className="rounded text-emerald-600" />
                                                                                </td>
                                                                                <td className="p-2.5">
                                                                                    <div className="font-bold text-gray-900">{row.subject}</div>
                                                                                    <div className="text-[9px] text-gray-400 font-mono">{row.subjectCode} · {row.credits}cr</div>
                                                                                </td>
                                                                                <td className="p-2.5">
                                                                                    <input type="date" value={row.examDate} onChange={e => handleRowChange(row.id, 'examDate', e.target.value)} className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold w-full" />
                                                                                </td>
                                                                                <td className="p-2.5">
                                                                                    <input type="time" value={row.startTime} onChange={e => handleRowChange(row.id, 'startTime', e.target.value)} className="px-1.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold w-full" />
                                                                                </td>
                                                                                <td className="p-2.5">
                                                                                    <input type="time" value={row.endTime} onChange={e => handleRowChange(row.id, 'endTime', e.target.value)} className="px-1.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold w-full" />
                                                                                </td>
                                                                                <td className="p-2.5 text-gray-600 font-semibold font-mono text-[11px]">
                                                                                    {row.duration ? `${row.duration}m` : '—'}
                                                                                </td>
                                                                                <td className="p-2.5">
                                                                                    <select
                                                                                        value={row.slotType || ''}
                                                                                        onChange={e => handleRowChange(row.id, 'slotType', e.target.value || null)}
                                                                                        className="text-[10px] px-1.5 py-1 bg-gray-50 border border-gray-200 rounded-lg font-semibold"
                                                                                    >
                                                                                        <option value="">Full Day</option>
                                                                                        <option value="morning">Morning</option>
                                                                                        <option value="afternoon">Afternoon</option>
                                                                                    </select>
                                                                                </td>
                                                                                <td className="p-2.5 text-center">
                                                                                    {conf.conflictType === 'manual' ? (
                                                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-100 text-rose-800 rounded-full text-[9px] font-bold" title={conf.issues.join(', ')}>
                                                                                            <FaExclamationTriangle size={8} /> {conf.issues[0].length > 18 ? conf.issues[0].slice(0, 18) + '…' : conf.issues[0]}
                                                                                        </span>
                                                                                    ) : conf.conflictType === 'auto_resolved' ? (
                                                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-[9px] font-bold" title={conf.autoResolved.join(', ')}>
                                                                                            <FaCheck size={8} /> Auto
                                                                                        </span>
                                                                                    ) : row.examDate ? (
                                                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[9px] font-bold">
                                                                                            <FaCheckCircle size={8} /> OK
                                                                                        </span>
                                                                                    ) : (
                                                                                        <span className="text-gray-300 text-[9px]">—</span>
                                                                                    )}
                                                                                </td>
                                                                            </tr>
                                                                        );
                                                                    })}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* STEP 4: CONFLICT MATRIX & SCHEDULING DASHBOARD */}
                            {wizardStep === 4 && (
                                <div className="space-y-5">
                                    {/* Dashboard Summary Cards */}
                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
                                        <div className="bg-white p-3 rounded-xl border border-gray-200 text-center">
                                            <p className="text-lg font-extrabold text-gray-900">{schedulingSummary?.totalSubjects || timetableRows.length}</p>
                                            <p className="text-[9px] font-bold text-gray-400 uppercase mt-0.5">Subjects</p>
                                        </div>
                                        <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-center">
                                            <p className="text-lg font-extrabold text-emerald-800">{schedulingSummary?.autoAdjusted || 0}</p>
                                            <p className="text-[9px] font-bold text-emerald-600 uppercase mt-0.5">Auto-Adjusted</p>
                                        </div>
                                        <div className="bg-indigo-50 p-3 rounded-xl border border-indigo-200 text-center">
                                            <p className="text-lg font-extrabold text-indigo-800">{schedulingSummary?.sundaysSkipped || 0}</p>
                                            <p className="text-[9px] font-bold text-indigo-600 uppercase mt-0.5">Sundays Skipped</p>
                                        </div>
                                        <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-center">
                                            <p className="text-lg font-extrabold text-amber-800">{schedulingSummary?.eventsSkipped || 0}</p>
                                            <p className="text-[9px] font-bold text-amber-600 uppercase mt-0.5">Events Avoided</p>
                                        </div>
                                        <div className="bg-blue-50 p-3 rounded-xl border border-blue-200 text-center">
                                            <p className="text-lg font-extrabold text-blue-800">{schedulingSummary?.conflictsResolved || 0}</p>
                                            <p className="text-[9px] font-bold text-blue-600 uppercase mt-0.5">Conflicts Fixed</p>
                                        </div>
                                        <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-center">
                                            <p className="text-lg font-extrabold text-emerald-800">{timetableRows.length - wizardConflictsCount - wizardAutoResolvedCount}</p>
                                            <p className="text-[9px] font-bold text-emerald-600 uppercase mt-0.5">Verified Clean</p>
                                        </div>
                                        <div className={`p-3 rounded-xl border text-center ${wizardConflictsCount > 0 ? 'bg-rose-50 border-rose-200' : 'bg-gray-50 border-gray-200'}`}>
                                            <p className={`text-lg font-extrabold ${wizardConflictsCount > 0 ? 'text-rose-800' : 'text-gray-400'}`}>{wizardConflictsCount}</p>
                                            <p className={`text-[9px] font-bold uppercase mt-0.5 ${wizardConflictsCount > 0 ? 'text-rose-600' : 'text-gray-400'}`}>Remaining</p>
                                        </div>
                                    </div>

                                    {/* Timeline Bar Visualization */}
                                    {schedulingLog.length > 0 && (
                                        <div className="bg-white p-4 rounded-2xl border border-gray-200 space-y-3">
                                            <h3 className="font-extrabold text-sm text-gray-900 flex items-center gap-2">
                                                <FaChartBar className="text-indigo-600" /> Scheduling Timeline
                                            </h3>
                                            <p className="text-xs text-gray-500">
                                                Visual timeline of scheduled subjects. Each block represents one subject across all divisions.
                                            </p>
                                            <div className="space-y-2 max-h-48 overflow-y-auto">
                                                {schedulingLog.map((entry, i) => {
                                                    const colors = ['bg-emerald-400', 'bg-blue-400', 'bg-violet-400', 'bg-amber-400', 'bg-rose-400', 'bg-cyan-400', 'bg-teal-400', 'bg-pink-400'];
                                                    const color = colors[i % colors.length];
                                                    const hasIssue = entry.assigned === '—';
                                                    return (
                                                        <div key={i} className="flex items-center gap-2.5">
                                                            <div className="w-24 flex-shrink-0 text-right">
                                                                <span className="text-[10px] font-bold text-gray-700">{entry.subject.slice(0, 12)}{entry.subject.length > 12 ? '…' : ''}</span>
                                                            </div>
                                                            <div className="flex-1 flex items-center gap-1">
                                                                {hasIssue ? (
                                                                    <span className="text-[10px] text-rose-600 font-semibold">Unable to schedule</span>
                                                                ) : (
                                                                    <>
                                                                        <div className={`h-5 ${color} rounded-lg opacity-80 flex items-center px-2 text-[9px] text-white font-bold`}>
                                                                            {entry.assigned}
                                                                        </div>
                                                                        {entry.slotType && (
                                                                            <span className="text-[9px] font-bold text-indigo-500">{entry.slotType === 'morning' ? 'AM' : 'PM'}</span>
                                                                        )}
                                                                        {entry.reason && !entry.reason.startsWith('Scheduled') && (
                                                                            <span className="text-[9px] text-amber-600 ml-1 truncate max-w-[120px]" title={entry.reason}>{entry.reason}</span>
                                                                        )}
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                        {/* Detailed Scheduling Log */}
                                        {schedulingLog.length > 0 && (
                                            <div className="bg-white p-4 rounded-2xl border border-gray-200 space-y-3">
                                                <h3 className="font-extrabold text-sm text-gray-900 flex items-center gap-2">
                                                    <FaHistory className="text-indigo-600" /> Full Scheduling Log
                                                </h3>
                                                <div className="divide-y divide-gray-100 max-h-60 overflow-y-auto">
                                                    {schedulingLog.map((entry, i) => (
                                                        <div key={i} className="py-2 text-xs">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="font-bold text-gray-900">{entry.subject}</span>
                                                                {entry.slotType && <span className="text-[10px] text-indigo-500">({entry.slotType === 'morning' ? 'AM' : 'PM'})</span>}
                                                            </div>
                                                            <span className="text-gray-400">Requested: </span><span className="font-semibold text-gray-600">{entry.requested}</span>
                                                            <span className="text-gray-300 mx-1">→</span>
                                                            <span className={`font-semibold ${entry.assigned === '—' ? 'text-rose-600' : 'text-emerald-700'}`}>{entry.assigned}</span>
                                                            <div className="text-[10px] text-gray-400 mt-0.5">{entry.reason}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Live Conflict Audit Matrix */}
                                        <div className="bg-white p-4 rounded-2xl border border-gray-200 space-y-3">
                                            <h3 className="font-extrabold text-sm text-gray-900 flex items-center gap-2">
                                                <FaShieldAlt className="text-emerald-600" /> Conflict Audit Matrix
                                            </h3>
                                            <div className="divide-y divide-gray-100 max-h-60 overflow-y-auto">
                                                {timetableRows.map(row => {
                                                    const conf = detectRowConflicts(row);
                                                    return (
                                                        <div key={row.id} className={`py-2 px-2 rounded-lg flex items-center justify-between ${conf.conflictType === 'manual' ? 'bg-rose-50/50' : conf.conflictType === 'auto_resolved' ? 'bg-amber-50/50' : ''}`}>
                                                            <div className="flex items-center gap-2">
                                                                <div>
                                                                    <span className="font-bold text-gray-900 text-xs">{row.subject}</span>
                                                                    <span className="ml-1 text-[10px] text-gray-500">({row.division})</span>
                                                                    {row.slotType && <span className="ml-1 text-[9px] text-indigo-500 font-bold">{row.slotType === 'morning' ? 'AM' : 'PM'}</span>}
                                                                    <div className="text-[10px] text-gray-400">
                                                                        {row.examDate ? `${formatDate(row.examDate)} · ${formatTime(row.startTime)}-${formatTime(row.endTime)}` : 'No date'}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            {conf.conflictType === 'manual' ? (
                                                                <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-bold rounded-lg text-[10px] flex items-center gap-1 flex-shrink-0">
                                                                    <FaExclamationCircle /> {conf.issues[0].length > 16 ? conf.issues[0].slice(0, 16) + '…' : conf.issues[0]}
                                                                </span>
                                                            ) : conf.conflictType === 'auto_resolved' ? (
                                                                <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold rounded-lg text-[10px] flex items-center gap-1 flex-shrink-0">
                                                                    <FaCheck /> Auto
                                                                </span>
                                                            ) : (
                                                                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded-lg text-[10px] flex items-center gap-1 flex-shrink-0">
                                                                    <FaCheck /> Clean
                                                                </span>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Download Report */}
                                    {schedulingLog.length > 0 && (
                                        <div className="flex justify-end">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const lines = ['Examination Session - Scheduling Report', `Title: ${wizardSession.sessionTitle}`, `Department: ${wizardSession.department} · Semester: ${wizardSession.semester}`, `Date Range: ${wizardSession.startDate} → ${wizardSession.endDate}`, '', '=== Summary ===', `Subjects: ${schedulingSummary?.totalSubjects || timetableRows.length}`, `Auto-Adjusted: ${schedulingSummary?.autoAdjusted || 0}`, `Sundays Skipped: ${schedulingSummary?.sundaysSkipped || 0}`, `Events Avoided: ${schedulingSummary?.eventsSkipped || 0}`, `Conflicts Resolved: ${schedulingSummary?.conflictsResolved || 0}`, `Remaining Conflicts: ${wizardConflictsCount}`, '', '=== Detailed Log ===', ...schedulingLog.map(e => `${e.subject} → ${e.assigned} (${e.reason})`), '', `Generated: ${new Date().toLocaleString()}`];
                                                    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
                                                    const url = URL.createObjectURL(blob);
                                                    const a = document.createElement('a'); a.href = url; a.download = `scheduling-report-${new Date().toISOString().split('T')[0]}.txt`; a.click();
                                                    URL.revokeObjectURL(url);
                                                    toast.success('Report downloaded');
                                                }}
                                                className="px-3.5 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold text-xs hover:bg-gray-50 transition"
                                            >
                                                <FaFileAlt className="inline mr-1" /> Download Report
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* STEP 5: PREVIEW & BATCH SAVE */}
                            {wizardStep === 5 && (
                                <div className="space-y-4">
                                    <div className="flex justify-between items-center bg-gray-50 p-4 rounded-2xl border border-gray-200">
                                        <div>
                                            <h3 className="font-extrabold text-sm text-gray-900">{wizardSession.sessionTitle}</h3>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                {wizardSession.department} · Semester {wizardSession.semester} · {wizardSession.academicYear} · {wizardSession.sessionMode || 'Full Day'} Mode
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="flex bg-gray-100 rounded-xl p-0.5">
                                                <button
                                                    onClick={() => setPreviewMode('table')}
                                                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${previewMode === 'table' ? 'bg-white text-emerald-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                                >
                                                    <FaTable className="inline mr-1" size={11} /> Table
                                                </button>
                                                <button
                                                    onClick={() => setPreviewMode('calendar')}
                                                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${previewMode === 'calendar' ? 'bg-white text-emerald-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                                >
                                                    <FaCalendarDay className="inline mr-1" size={11} /> Calendar
                                                </button>
                                            </div>
                                            <button type="button" onClick={() => window.print()} className="px-3.5 py-1.5 bg-white border border-gray-300 font-bold rounded-xl text-xs flex items-center gap-1.5">
                                                <FaFilePdf className="text-rose-600" /> Print
                                            </button>
                                        </div>
                                    </div>

                                    {previewMode === 'table' ? (
                                        /* Table Mode — Grouped by Date */
                                        <div className="space-y-3">
                                            {[...new Set(timetableRows.filter(r => r.examDate).map(r => r.examDate))].sort().map(dateStr => {
                                                const dateRows = timetableRows.filter(r => r.examDate === dateStr).sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
                                                const dayName = new Date(dateStr).toLocaleDateString('en-IN', { weekday: 'long' });
                                                return (
                                                    <div key={dateStr} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                                                        <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-gray-50 to-white border-b border-gray-100">
                                                            <div className="flex items-center gap-2.5">
                                                                <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-lg text-xs font-extrabold">{dayName}</span>
                                                                <span className="font-bold text-sm text-gray-900">{formatDate(dateStr)}</span>
                                                                <span className="text-xs text-gray-400">({dateRows.length} exams)</span>
                                                            </div>
                                                        </div>
                                                        <table className="w-full text-left border-collapse text-xs">
                                                            <thead>
                                                                <tr className="text-[10px] font-bold uppercase text-gray-400 border-b border-gray-100">
                                                                    <th className="p-2.5">Subject</th>
                                                                    <th className="p-2.5">Code</th>
                                                                    <th className="p-2.5">Division</th>
                                                                    <th className="p-2.5">Timing</th>
                                                                    <th className="p-2.5">Duration</th>
                                                                    <th className="p-2.5">Slot</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-gray-50">
                                                                {dateRows.map(row => (
                                                                    <tr key={row.id} className="hover:bg-gray-50/80">
                                                                        <td className="p-2.5 font-bold text-gray-900">{row.subject}</td>
                                                                        <td className="p-2.5 font-mono text-gray-500">{row.subjectCode}</td>
                                                                        <td className="p-2.5"><span className="px-2 py-0.5 bg-gray-100 rounded font-bold">{row.division}</span></td>
                                                                        <td className="p-2.5 text-gray-600">{formatTime(row.startTime)} - {formatTime(row.endTime)}</td>
                                                                        <td className="p-2.5 font-mono text-gray-500">{row.duration} min</td>
                                                                        <td className="p-2.5">
                                                                            {row.slotType ? (
                                                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${row.slotType === 'morning' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'}`}>
                                                                                    {row.slotType === 'morning' ? '☀️ AM' : '🌙 PM'}
                                                                                </span>
                                                                            ) : (
                                                                                <span className="text-gray-300">—</span>
                                                                            )}
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                );
                                            })}
                                            {timetableRows.filter(r => !r.examDate).length > 0 && (
                                                <div className="bg-rose-50 p-3 rounded-2xl border border-rose-200 text-rose-800 text-xs font-bold">
                                                    ⚠ {timetableRows.filter(r => !r.examDate).length} subject(s) have no date assigned
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        /* Calendar Mode — Month Grid */
                                        <div className="bg-white rounded-2xl border border-gray-200 p-4">
                                            {(() => {
                                                const dates = timetableRows.filter(r => r.examDate).map(r => r.examDate);
                                                if (dates.length === 0) return <p className="text-xs text-gray-400">No dates scheduled yet.</p>;
                                                const minDate = new Date(Math.min(...dates.map(d => new Date(d))));
                                                const maxDate = new Date(Math.max(...dates.map(d => new Date(d))));
                                                const monthStart = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
                                                const monthEnd = new Date(maxDate.getFullYear(), maxDate.getMonth() + 1, 0);
                                                const daysInMonth = monthEnd.getDate();
                                                const startDay = monthStart.getDay();
                                                const scheduledDates = new Set(dates);
                                                const today = new Date();

                                                return (
                                                    <div>
                                                        <h4 className="font-extrabold text-sm text-gray-900 mb-3">
                                                            {monthStart.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
                                                        </h4>
                                                        <div className="grid grid-cols-7 gap-1">
                                                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                                                                <div key={d} className="text-center text-[9px] font-bold text-gray-400 uppercase py-1">{d}</div>
                                                            ))}
                                                            {Array.from({ length: startDay }, (_, i) => (
                                                                <div key={`empty-${i}`} className="aspect-square" />
                                                            ))}
                                                            {Array.from({ length: daysInMonth }, (_, i) => {
                                                                const day = i + 1;
                                                                const dateObj = new Date(monthStart.getFullYear(), monthStart.getMonth(), day);
                                                                const dateStr = formatDateInput(dateObj);
                                                                const isSunday = dateObj.getDay() === 0;
                                                                const isScheduled = scheduledDates.has(dateStr);
                                                                const isToday = dateObj.toDateString() === today.toDateString();
                                                                const dayRows = timetableRows.filter(r => r.examDate === dateStr);
                                                                return (
                                                                    <div key={day} className={`aspect-square p-1 rounded-lg border text-[10px] ${isScheduled ? 'bg-emerald-50 border-emerald-200' : isSunday ? 'bg-red-50/40 border-red-100' : 'border-gray-100'} ${isToday ? 'ring-2 ring-emerald-400' : ''}`}>
                                                                        <span className={`font-bold ${isSunday ? 'text-red-400' : isScheduled ? 'text-emerald-800' : 'text-gray-500'}`}>{day}</span>
                                                                        {isScheduled && (
                                                                            <div className="mt-0.5 space-y-0.5">
                                                                                {dayRows.slice(0, 2).map(r => (
                                                                                    <div key={r.id} className="text-[7px] leading-tight truncate text-emerald-700 font-semibold">
                                                                                        {r.division}
                                                                                    </div>
                                                                                ))}
                                                                                {dayRows.length > 2 && <div className="text-[7px] text-emerald-500 font-bold">+{dayRows.length - 2}</div>}
                                                                            </div>
                                                                        )}
                                                                        {isSunday && !isScheduled && <div className="text-[7px] text-red-300 mt-1">Holiday</div>}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Wizard Footer Controls */}
                        <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 flex justify-between items-center">
                            <div>
                                {wizardStep > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => setWizardStep(prev => prev - 1)}
                                        className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-xl font-bold text-xs hover:bg-gray-100 transition flex items-center gap-1.5"
                                    >
                                        <FaArrowLeft size={11} /> Back
                                    </button>
                                )}
                            </div>

                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowWizard(false)}
                                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-xl font-semibold text-xs hover:bg-gray-300 transition"
                                >
                                    Cancel
                                </button>

                                {wizardStep === 1 && (
                                    <button
                                        type="button"
                                        onClick={proceedToStep2}
                                        className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition flex items-center gap-1.5"
                                    >
                                        Auto Load Subjects <FaArrowRight size={11} />
                                    </button>
                                )}

                                {wizardStep === 2 && (
                                    <button
                                        type="button"
                                        onClick={proceedToStep3}
                                        className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition flex items-center gap-1.5"
                                    >
                                        Build Timetable <FaArrowRight size={11} />
                                    </button>
                                )}

                                {wizardStep === 3 && (
                                    <button
                                        type="button"
                                        onClick={() => setWizardStep(4)}
                                        className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition flex items-center gap-1.5"
                                    >
                                        Check Conflicts <FaArrowRight size={11} />
                                    </button>
                                )}

                                {wizardStep === 4 && (
                                    <button
                                        type="button"
                                        onClick={() => setWizardStep(5)}
                                        className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition flex items-center gap-1.5"
                                    >
                                        Preview Timetable <FaArrowRight size={11} />
                                    </button>
                                )}

                                {wizardStep === 5 && (
                                    <button
                                        type="button"
                                        disabled={submittingWizard}
                                        onClick={handleSaveSessionBatch}
                                        className="px-6 py-2 bg-emerald-600 text-white rounded-xl font-extrabold text-xs hover:bg-emerald-700 transition flex items-center gap-2 shadow-md shadow-emerald-200 disabled:opacity-50"
                                    >
                                        {submittingWizard ? <><FaSpinner className="animate-spin" /> Saving Session…</> : 'Save Exam Session'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Single Edit Modal (for editing an existing exam entry) */}
            {showSingleForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowSingleForm(false)}>
                    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="bg-emerald-700 px-6 py-4 flex justify-between items-center text-white">
                            <h2 className="text-lg font-bold">Edit Exam Entry</h2>
                            <button onClick={() => setShowSingleForm(false)} className="p-1 hover:bg-white/10 rounded-lg transition"><FaTimes size={16} /></button>
                        </div>
                        <form onSubmit={async (e) => {
                            e.preventDefault();
                            setSubmittingSingle(true);
                            try {
                                await axios.put(`${API}/${editingId}`, singleForm, config);
                                toast.success('Exam updated');
                                setShowSingleForm(false);
                                loadData();
                            } catch (err) {
                                toast.error('Failed to update exam');
                            } finally {
                                setSubmittingSingle(false);
                            }
                        }} className="p-6 overflow-y-auto space-y-4 text-xs">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div>
                                    <label className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">Subject</label>
                                    <input value={singleForm.subject} readOnly className="w-full mt-1 px-3 py-2 bg-gray-100 rounded-xl font-bold border border-gray-200" />
                                </div>
                                <div>
                                    <label className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">Exam Date *</label>
                                    <input type="date" value={singleForm.examDate} onChange={e => setSingleForm(prev => ({ ...prev, examDate: e.target.value }))} className="w-full mt-1 px-3 py-2 bg-gray-50 rounded-xl font-bold border border-gray-200" />
                                </div>
                                <div>
                                    <label className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">Division</label>
                                    <input value={singleForm.division} readOnly className="w-full mt-1 px-3 py-2 bg-gray-100 rounded-xl font-bold border border-gray-200" />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">Start Time *</label>
                                    <input type="time" value={singleForm.startTime} onChange={e => setSingleForm(prev => ({ ...prev, startTime: e.target.value }))} className="w-full mt-1 px-3 py-2 bg-gray-50 rounded-xl font-bold border border-gray-200" />
                                </div>
                                <div>
                                    <label className="font-bold text-gray-500 uppercase tracking-wider text-[10px]">End Time *</label>
                                    <input type="time" value={singleForm.endTime} onChange={e => setSingleForm(prev => ({ ...prev, endTime: e.target.value }))} className="w-full mt-1 px-3 py-2 bg-gray-50 rounded-xl font-bold border border-gray-200" />
                                </div>
                            </div>
                            <div className="flex gap-3 pt-3">
                                <button type="button" onClick={() => setShowSingleForm(false)} className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-semibold">Cancel</button>
                                <button type="submit" disabled={submittingSingle} className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl font-bold">Save Changes</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Validation Errors Modal */}
            {showValidationModal && validationErrors.length > 0 && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowValidationModal(false)}>
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="bg-rose-600 px-6 py-4 text-white flex justify-between items-center">
                            <h2 className="text-base font-extrabold flex items-center gap-2">
                                <FaExclamationCircle /> Validation Errors ({validationErrors.length})
                            </h2>
                            <button onClick={() => setShowValidationModal(false)} className="p-1 hover:bg-white/10 rounded-lg transition"><FaTimes size={14} /></button>
                        </div>
                        <div className="p-5 overflow-y-auto max-h-80 space-y-2 text-xs">
                            {validationErrors.map((err, i) => (
                                <div key={i} className="flex items-start gap-2.5 p-2.5 bg-rose-50 rounded-xl border border-rose-100">
                                    <FaExclamationTriangle className="text-rose-500 mt-0.5 flex-shrink-0" size={12} />
                                    <div>
                                        <span className="font-bold text-gray-900">{err.subject}</span>
                                        <span className="text-gray-500 ml-1">({err.division})</span>
                                        <p className="text-gray-600 mt-0.5">{err.message}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="px-5 py-3 border-t border-gray-100 flex justify-end">
                            <button onClick={() => setShowValidationModal(false)} className="px-4 py-2 bg-rose-600 text-white rounded-xl font-bold text-xs hover:bg-rose-700 transition">
                                Fix Issues
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Detail View Modal */}
            {selectedExam && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-xs"
                    onClick={() => setSelectedExam(null)}
                >
                    <div
                        className="bg-white rounded-xl w-full max-w-2xl shadow-xl overflow-hidden max-h-[85vh] border border-gray-200 flex flex-col animate-in fade-in duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Clean White Institutional Header */}
                        <div className="p-4 bg-white border-b border-gray-200 flex justify-between items-start">
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Examination Details</div>
                                <h3 className="text-base font-bold text-gray-900 mt-0.5">{selectedExam.subject}</h3>
                                <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                                    <span className="font-mono font-semibold text-gray-700 bg-gray-100 px-1.5 py-0.5 rounded text-[11px]">
                                        {selectedExam.subjectCode || '—'}
                                    </span>
                                    <span className="text-gray-300">•</span>
                                    <TypeBadge type={selectedExam.examType} />
                                    <StatusPill status={selectedExam.status} />
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedExam(null)}
                                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md transition cursor-pointer"
                                title="Close"
                                aria-label="Close"
                            >
                                <FaTimes size={14} />
                            </button>
                        </div>

                        {/* Structured Sections Body */}
                        <div className="p-4 overflow-y-auto space-y-4 text-xs bg-gray-50/40">
                            {/* SECTION 1: EXAMINATION */}
                            <div className="bg-white p-3 rounded-lg border border-gray-200 space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 pb-1 border-b border-gray-100">
                                    Examination Information
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Subject</span>
                                        <div className="font-semibold text-gray-900 mt-0.5">{selectedExam.subject}</div>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Subject Code</span>
                                        <div className="font-mono font-bold text-blue-700 mt-0.5">{selectedExam.subjectCode || '—'}</div>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Exam Type</span>
                                        <div className="font-semibold text-gray-800 mt-0.5">{selectedExam.examType}</div>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Academic Year</span>
                                        <div className="font-semibold text-gray-800 mt-0.5">{selectedExam.academicYear || '—'}</div>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 2: SCHEDULE */}
                            <div className="bg-white p-3 rounded-lg border border-gray-200 space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 pb-1 border-b border-gray-100">
                                    Schedule & Timings
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Exam Date</span>
                                        <div className="font-semibold text-gray-900 mt-0.5">{formatDate(selectedExam.examDate)}</div>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Time Window</span>
                                        <div className="font-semibold text-gray-900 mt-0.5">
                                            {formatTime(selectedExam.startTime)} – {formatTime(selectedExam.endTime)}
                                        </div>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Duration</span>
                                        <div className="font-semibold text-gray-800 mt-0.5">{selectedExam.duration || '—'} minutes</div>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 3: ACADEMIC SCOPE */}
                            <div className="bg-white p-3 rounded-lg border border-gray-200 space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 pb-1 border-b border-gray-100">
                                    Academic Scope
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                    <div className="col-span-2 sm:col-span-1">
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Department</span>
                                        <div className="font-semibold text-gray-900 mt-0.5">{selectedExam.department || 'Not assigned'}</div>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Semester</span>
                                        <div className="font-semibold text-gray-800 mt-0.5">Semester {selectedExam.semester}</div>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Division</span>
                                        <div className="font-semibold text-gray-800 mt-0.5">{selectedExam.division || 'Not assigned'}</div>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 4: MARKING SCHEME */}
                            <div className="bg-white p-3 rounded-lg border border-gray-200 space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 pb-1 border-b border-gray-100">
                                    Marking Scheme
                                </div>
                                <div className="grid grid-cols-2 gap-2.5">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Maximum Marks</span>
                                        <div className="font-bold text-gray-900 mt-0.5">{selectedExam.maxMarks || 100}</div>
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-gray-400">Passing Marks</span>
                                        <div className="font-bold text-emerald-700 mt-0.5">{selectedExam.passingMarks || 40}</div>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 5: WORKFLOW & AUDIT */}
                            <div className="bg-white p-3 rounded-lg border border-gray-200 space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 pb-1 border-b border-gray-100">
                                    Workflow Details
                                </div>
                                <div className="grid grid-cols-2 gap-2 text-gray-700">
                                    <div>
                                        <span className="text-gray-400">Created By:</span>{' '}
                                        <strong className="text-gray-900 font-semibold">{selectedExam.createdBy?.name || '—'}</strong>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Approved By:</span>{' '}
                                        <strong className="text-gray-900 font-semibold">{selectedExam.approvedBy?.name || '—'}</strong>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Approved On:</span>{' '}
                                        <strong className="text-gray-900 font-semibold">
                                            {selectedExam.approvedAt ? formatDate(selectedExam.approvedAt) : '—'}
                                        </strong>
                                    </div>
                                    <div>
                                        <span className="text-gray-400">Published On:</span>{' '}
                                        <strong className="text-gray-900 font-semibold">
                                            {selectedExam.publishedAt ? formatDate(selectedExam.publishedAt) : '—'}
                                        </strong>
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 6: INSTRUCTIONS (IF ANY) */}
                            {selectedExam.instructions && (
                                <div className="bg-amber-50/70 p-3 rounded-lg border border-amber-200/80 text-amber-900 space-y-1">
                                    <div className="text-[10px] font-bold uppercase text-amber-700">Instructions</div>
                                    <p className="text-xs leading-relaxed text-amber-900">{selectedExam.instructions}</p>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-3 bg-white border-t border-gray-200 flex justify-between items-center">
                            <button
                                onClick={() => window.print()}
                                className="px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-md text-xs font-semibold transition shadow-xs cursor-pointer"
                            >
                                Print Entry
                            </button>
                            <button
                                onClick={() => setSelectedExam(null)}
                                className="px-4 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md text-xs font-semibold transition cursor-pointer"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StaffExamSchedule;
