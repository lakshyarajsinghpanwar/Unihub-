import { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import {
    FaUsers, FaSearch, FaFileCsv, FaEye, FaTimes,
    FaChevronDown, FaExclamationTriangle, FaRedo
} from 'react-icons/fa';
import { toast } from 'react-toastify';

/* ─── helpers ─────────────────────────────────────────────────────────────── */
const normalizeSubject = (subject) => (subject || '').replace(/\s*\(cont\.\)\s*$/i, '').trim();

const initials = (name = '') =>
    name.split(' ').map(n => n[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?';

const DetailRow = ({ label, value }) =>
    value ? (
        <div className="sl-detail-row">
            <span className="sl-detail-label">{label}</span>
            <span className="sl-detail-value">{value}</span>
        </div>
    ) : null;

/* ─── sub-components ──────────────────────────────────────────────────────── */

const StudentListHeader = ({ onExport, count, loading }) => (
    <div className="sl-page-header">
        <div className="sl-page-header-left">
            <div className="sl-page-icon" aria-hidden="true">
                <FaUsers size={16} />
            </div>
            <div>
                <h1 className="sl-page-title">Student List</h1>
                <p className="sl-page-subtitle">Students assigned to your authorized classes</p>
            </div>
        </div>
        <div className="sl-page-header-right">
            {!loading && count !== null && (
                <span className="sl-student-count">
                    {count} {count === 1 ? 'student' : 'students'}
                </span>
            )}
            <button
                id="sl-export-csv"
                className="sl-btn sl-btn-secondary"
                onClick={onExport}
                aria-label="Export student list to CSV"
            >
                <FaFileCsv size={13} />
                Export CSV
            </button>
        </div>
    </div>
);

const StudentToolbar = ({
    search, onSearch,
    division, onDivision, divisions,
    subject, onSubject, subjects,
    semester, onSemester, semesters,
    onClear, hasFilters
}) => (
    <div className="sl-toolbar" role="search" aria-label="Student filters">
        <div className="sl-search-wrap">
            <FaSearch className="sl-search-icon" aria-hidden="true" />
            <input
                id="sl-search"
                type="text"
                className="sl-input sl-search-input"
                placeholder="Search name, roll or enrollment…"
                value={search}
                onChange={e => onSearch(e.target.value)}
                aria-label="Search students"
            />
        </div>
        <div className="sl-select-wrap">
            <select
                id="sl-filter-division"
                className="sl-input sl-select"
                value={division}
                onChange={e => onDivision(e.target.value)}
                aria-label="Filter by division"
            >
                <option value="">All Divisions</option>
                {divisions.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
            <FaChevronDown className="sl-select-arrow" aria-hidden="true" />
        </div>
        <div className="sl-select-wrap">
            <select
                id="sl-filter-subject"
                className="sl-input sl-select"
                value={subject}
                onChange={e => onSubject(e.target.value)}
                aria-label="Filter by subject"
            >
                <option value="">All Subjects</option>
                {subjects.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <FaChevronDown className="sl-select-arrow" aria-hidden="true" />
        </div>
        <div className="sl-select-wrap">
            <select
                id="sl-filter-semester"
                className="sl-input sl-select"
                value={semester}
                onChange={e => onSemester(e.target.value)}
                aria-label="Filter by semester"
            >
                <option value="">All Semesters</option>
                {semesters.map(s => <option key={s} value={s}>Sem {s}</option>)}
            </select>
            <FaChevronDown className="sl-select-arrow" aria-hidden="true" />
        </div>
        {hasFilters && (
            <button
                id="sl-clear-filters"
                className="sl-btn sl-btn-ghost"
                onClick={onClear}
                aria-label="Clear all filters"
            >
                <FaTimes size={11} /> Clear
            </button>
        )}
    </div>
);

const SkeletonRows = () => (
    <>
        {[1, 2, 3, 4].map(i => (
            <tr key={i} className="sl-tr">
                <td className="sl-td"><div className="sl-skeleton sl-skeleton-sm" /></td>
                <td className="sl-td"><div className="sl-skeleton sl-skeleton-md" /></td>
                <td className="sl-td">
                    <div className="sl-skeleton sl-skeleton-lg" style={{ marginBottom: 4 }} />
                    <div className="sl-skeleton sl-skeleton-md" />
                </td>
                <td className="sl-td"><div className="sl-skeleton sl-skeleton-sm" /></td>
                <td className="sl-td"><div className="sl-skeleton sl-skeleton-icon" style={{ margin: '0 auto' }} /></td>
            </tr>
        ))}
    </>
);

const StudentTable = ({ students, loading, error, onRetry, onView, totalAssigned }) => {
    const isEmpty = !loading && !error && students.length === 0;
    const isZeroAssigned = isEmpty && totalAssigned === 0;

    return (
        <div className="sl-table-container">
            <div className="sl-table-wrap">
                <table className="sl-table" role="grid" aria-label="Student roster">
                    <thead>
                        <tr>
                            <th className="sl-th sl-th-num" scope="col">Roll</th>
                            <th className="sl-th" scope="col">Enrollment</th>
                            <th className="sl-th sl-th-student" scope="col">Student</th>
                            <th className="sl-th" scope="col">Division</th>
                            <th className="sl-th sl-th-action" scope="col">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <SkeletonRows />
                        ) : error ? (
                            <tr>
                                <td colSpan="5" className="sl-td sl-state-cell">
                                    <div className="sl-error-state">
                                        <FaExclamationTriangle className="sl-state-icon sl-state-icon-error" />
                                        <p className="sl-state-title">Unable to load students.</p>
                                        <button className="sl-btn sl-btn-secondary sl-btn-sm" onClick={onRetry}>
                                            <FaRedo size={11} /> Retry
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ) : isEmpty ? (
                            <tr>
                                <td colSpan="5" className="sl-td sl-state-cell">
                                    <div className="sl-empty-state">
                                        <FaUsers className="sl-state-icon" />
                                        <p className="sl-state-title">
                                            {isZeroAssigned
                                                ? 'No students are currently assigned to your authorized classes.'
                                                : 'No students found.'}
                                        </p>
                                        {!isZeroAssigned && (
                                            <p className="sl-state-sub">Try adjusting your search or filters.</p>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            students.map(s => (
                                <tr key={s._id} className="sl-tr">
                                    <td className="sl-td sl-td-num">{s.rollNumber ?? '—'}</td>
                                    <td className="sl-td sl-td-mono">{s.enrollmentNo ?? '—'}</td>
                                    <td className="sl-td">
                                        <span className="sl-student-name">{s.name}</span>
                                        {s.email && <span className="sl-student-email">{s.email}</span>}
                                    </td>
                                    <td className="sl-td">
                                        <span className="sl-division-badge">{s.division ?? '—'}</span>
                                    </td>
                                    <td className="sl-td sl-td-action">
                                        <button
                                            className="sl-icon-btn"
                                            onClick={() => onView(s)}
                                            title="View Student"
                                            aria-label={`View student ${s.name}`}
                                        >
                                            <FaEye size={15} />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const StudentDetailsModal = ({ student, onClose }) => {
    if (!student) return null;
    const abbr = initials(student.name);
    const programStr = [student.course, student.programs].filter(Boolean).join(' · ') || null;

    return (
        <div
            className="sl-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sl-modal-title"
            onClick={e => e.target === e.currentTarget && onClose()}
        >
            <div className="sl-modal">
                <div className="sl-modal-header">
                    <h2 id="sl-modal-title" className="sl-modal-title">Student Details</h2>
                    <button className="sl-modal-close" onClick={onClose} aria-label="Close student details">
                        <FaTimes size={14} />
                    </button>
                </div>

                <div className="sl-modal-identity">
                    <div className="sl-avatar" aria-hidden="true">{abbr}</div>
                    <div className="sl-identity-info">
                        <p className="sl-identity-name">{student.name}</p>
                        <p className="sl-identity-meta">
                            Enrollment: <strong>{student.enrollmentNo ?? '—'}</strong>
                        </p>
                        {student.division && (
                            <span className="sl-division-badge sl-division-badge-modal">
                                {student.division}
                            </span>
                        )}
                    </div>
                </div>

                <div className="sl-modal-body">
                    <div className="sl-modal-section">
                        <p className="sl-section-label">Academic</p>
                        <DetailRow label="Department" value={student.department} />
                        <DetailRow label="Program" value={programStr} />
                        <DetailRow label="Division" value={student.division} />
                        {student.semester != null && (
                            <DetailRow label="Semester" value={`Semester ${student.semester}`} />
                        )}
                        {student.rollNumber != null && (
                            <DetailRow label="Roll No" value={String(student.rollNumber)} />
                        )}
                    </div>

                    {(student.email || student.phoneNumber || student.currentAddress) && (
                        <div className="sl-modal-section">
                            <p className="sl-section-label">Contact</p>
                            <DetailRow label="University Email" value={student.email} />
                            <DetailRow label="Phone" value={student.phoneNumber || null} />
                            <DetailRow label="Address" value={student.currentAddress || null} />
                        </div>
                    )}
                </div>

                <div className="sl-modal-footer">
                    <button id="sl-modal-close-btn" className="sl-btn sl-btn-outline" onClick={onClose}>
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

/* ─── styles ──────────────────────────────────────────────────────────────── */
const SL_STYLES = `
.sl-page-header,.sl-toolbar,.sl-table-container,.sl-modal,.sl-overlay { box-sizing: border-box; font-family: inherit; }
.sl-page-header { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:14px; }
.sl-page-header-left { display:flex; align-items:center; gap:10px; }
.sl-page-icon { width:30px; height:30px; border-radius:7px; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.sl-page-title { font-size:1.05rem; font-weight:700; color:#111827; margin:0; line-height:1.25; }
.sl-page-subtitle { font-size:0.78rem; color:#6b7280; margin:0; }
.sl-page-header-right { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.sl-student-count { font-size:0.8rem; color:#6b7280; font-weight:500; }
.sl-btn { display:inline-flex; align-items:center; gap:5px; font-size:0.8rem; font-weight:500; border-radius:6px; padding:5px 12px; border:1px solid transparent; cursor:pointer; transition:background .15s,border-color .15s,color .15s; white-space:nowrap; line-height:1; height:30px; }
.sl-btn-secondary { background:#fff; color:#374151; border-color:#d1d5db; }
.sl-btn-secondary:hover { background:#f9fafb; }
.sl-btn-outline { background:#fff; color:#374151; border-color:#d1d5db; }
.sl-btn-outline:hover { background:#f9fafb; }
.sl-btn-ghost { background:transparent; color:#6b7280; border-color:transparent; padding:5px 8px; }
.sl-btn-ghost:hover { background:#f3f4f6; color:#374151; }
.sl-btn-sm { height:26px; font-size:0.75rem; }
.sl-toolbar { display:flex; align-items:center; gap:6px; flex-wrap:wrap; background:#fff; border:1px solid #e5e7eb; border-radius:8px; padding:7px 10px; margin-bottom:12px; }
.sl-input { font-family:inherit; font-size:0.8rem; color:#374151; border:none; outline:none; background:transparent; height:28px; padding:0 6px; }
.sl-input::placeholder { color:#9ca3af; }
.sl-search-wrap { display:flex; align-items:center; gap:6px; flex:1 1 160px; min-width:140px; border-right:1px solid #e5e7eb; padding-right:8px; }
.sl-search-icon { color:#9ca3af; flex-shrink:0; }
.sl-search-input { flex:1; min-width:0; }
.sl-select-wrap { display:flex; align-items:center; position:relative; }
.sl-select { appearance:none; -webkit-appearance:none; padding-right:22px !important; cursor:pointer; min-width:110px; white-space:nowrap; }
.sl-select-arrow { position:absolute; right:4px; pointer-events:none; color:#9ca3af; font-size:10px; }
.sl-table-container { background:#fff; border:1px solid #e5e7eb; border-radius:8px; overflow:hidden; }
.sl-table-wrap { overflow-x:auto; }
.sl-table { width:100%; border-collapse:collapse; font-size:0.82rem; }
.sl-th { padding:9px 14px; font-size:0.7rem; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; color:#6b7280; background:#f9fafb; border-bottom:1px solid #e5e7eb; white-space:nowrap; text-align:left; }
.sl-th-num { width:60px; }
.sl-th-student { min-width:180px; }
.sl-th-action { width:60px; text-align:center; }
.sl-tr { border-bottom:1px solid #f3f4f6; transition:background .1s; }
.sl-tr:last-child { border-bottom:none; }
.sl-tr:hover { background:#f8faff; }
.sl-td { padding:9px 14px; color:#374151; vertical-align:middle; }
.sl-td-num { font-weight:600; color:#111827; width:60px; }
.sl-td-mono { font-family:'Menlo','Consolas',monospace; font-size:0.78rem; color:#374151; }
.sl-td-action { text-align:center; width:60px; }
.sl-student-name { display:block; font-weight:600; color:#111827; line-height:1.3; }
.sl-student-email { display:block; font-size:0.73rem; color:#9ca3af; line-height:1.3; margin-top:1px; }
.sl-division-badge { display:inline-block; font-size:0.73rem; font-weight:600; color:#1d4ed8; background:#eff6ff; border:1px solid #bfdbfe; border-radius:4px; padding:1px 7px; white-space:nowrap; }
.sl-division-badge-modal { margin-top:6px; }
.sl-icon-btn { display:inline-flex; align-items:center; justify-content:center; width:30px; height:30px; border-radius:6px; border:none; background:transparent; color:#6b7280; cursor:pointer; transition:background .15s,color .15s; }
.sl-icon-btn:hover { background:#eff6ff; color:#2563eb; }
.sl-icon-btn:focus-visible { outline:2px solid #3b82f6; outline-offset:2px; }
.sl-state-cell { text-align:center; padding:28px 16px !important; }
.sl-error-state,.sl-empty-state { display:flex; flex-direction:column; align-items:center; gap:8px; }
.sl-state-icon { font-size:1.4rem; color:#d1d5db; }
.sl-state-icon-error { color:#f59e0b; }
.sl-state-title { font-size:0.83rem; color:#6b7280; font-weight:500; margin:0; max-width:360px; }
.sl-state-sub { font-size:0.76rem; color:#9ca3af; margin:0; }
.sl-skeleton { background:linear-gradient(90deg,#f3f4f6 25%,#e9eaf0 50%,#f3f4f6 75%); background-size:200% 100%; animation:slShimmer 1.4s infinite; border-radius:4px; height:12px; }
.sl-skeleton-sm { width:40px; }
.sl-skeleton-md { width:90px; }
.sl-skeleton-lg { width:130px; }
.sl-skeleton-icon { width:28px; height:28px; border-radius:6px; }
@keyframes slShimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
.sl-overlay { position:fixed; inset:0; z-index:50; background:rgba(0,0,0,0.45); display:flex; align-items:center; justify-content:center; padding:16px; }
.sl-modal { background:#fff; border-radius:10px; width:100%; max-width:560px; max-height:90vh; display:flex; flex-direction:column; box-shadow:0 20px 60px rgba(0,0,0,0.18); overflow:hidden; }
.sl-modal-header { display:flex; align-items:center; justify-content:space-between; padding:14px 18px; border-bottom:1px solid #e5e7eb; flex-shrink:0; }
.sl-modal-title { font-size:0.9rem; font-weight:700; color:#111827; margin:0; }
.sl-modal-close { display:flex; align-items:center; justify-content:center; width:26px; height:26px; border-radius:5px; border:none; background:transparent; color:#6b7280; cursor:pointer; transition:background .15s,color .15s; }
.sl-modal-close:hover { background:#f3f4f6; color:#111827; }
.sl-modal-close:focus-visible { outline:2px solid #3b82f6; outline-offset:2px; }
.sl-modal-identity { display:flex; align-items:flex-start; gap:14px; padding:16px 18px; border-bottom:1px solid #f3f4f6; flex-shrink:0; }
.sl-avatar { width:44px; height:44px; border-radius:8px; background:#eff6ff; color:#2563eb; font-size:0.9rem; font-weight:800; display:flex; align-items:center; justify-content:center; flex-shrink:0; border:1px solid #bfdbfe; }
.sl-identity-info { min-width:0; }
.sl-identity-name { font-size:0.95rem; font-weight:700; color:#111827; margin:0 0 3px 0; }
.sl-identity-meta { font-size:0.78rem; color:#6b7280; margin:0 0 4px 0; }
.sl-modal-body { overflow-y:auto; padding:0 18px; flex:1; }
.sl-modal-section { padding:14px 0; border-bottom:1px solid #f3f4f6; }
.sl-modal-section:last-child { border-bottom:none; }
.sl-section-label { font-size:0.68rem; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:#9ca3af; margin:0 0 10px 0; }
.sl-detail-row { display:flex; align-items:baseline; gap:12px; padding:4px 0; }
.sl-detail-label { font-size:0.78rem; color:#6b7280; min-width:120px; flex-shrink:0; }
.sl-detail-value { font-size:0.82rem; color:#111827; font-weight:500; word-break:break-word; }
.sl-modal-footer { padding:12px 18px; border-top:1px solid #e5e7eb; display:flex; justify-content:flex-end; flex-shrink:0; }
@media (max-width:640px) {
  .sl-toolbar { padding:7px 8px; }
  .sl-search-wrap { border-right:none; padding-right:0; flex:1 1 100%; }
  .sl-select { min-width:100px; }
  .sl-detail-label { min-width:90px; }
}
`;

/* ─── main component ──────────────────────────────────────────────────────── */
const StudentList = () => {
    const [students, setStudents]         = useState([]);
    const [assignments, setAssignments]   = useState([]);
    const [loading, setLoading]           = useState(true);
    const [error, setError]               = useState(false);
    const [searchTerm, setSearchTerm]           = useState('');
    const [selectedDivision, setSelectedDivision] = useState('');
    const [selectedSubject, setSelectedSubject]   = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [selectedStudent, setSelectedStudent]   = useState(null);
    const [showModal, setShowModal]       = useState(false);

    const fetchStudents = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            const res = await axios.get(`${API_BASE_URL}/api/academic/faculty/students`, {
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
            });
            setStudents(res.data.students || []);
            setAssignments(res.data.assignments || []);
        } catch (err) {
            console.error('Failed to fetch students', err);
            setError(true);
            toast.error('Failed to load student list');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchStudents(); }, [fetchStudents]);

    const divisions = [...new Set(assignments.map(a => a.division))].sort();
    const subjects  = [...new Set(assignments.map(a => normalizeSubject(a.subject)).filter(Boolean))].sort();
    const semesters = [...new Set(assignments.map(a => a.semester))].filter(Boolean).sort((a, b) => a - b);

    const filteredStudents = students.filter(s => {
        if (searchTerm) {
            const q = searchTerm.toLowerCase();
            if (
                !s.name?.toLowerCase().includes(q) &&
                !s.rollNumber?.toString().includes(q) &&
                !s.enrollmentNo?.toLowerCase().includes(q)
            ) return false;
        }
        if (selectedDivision && s.division !== selectedDivision) return false;
        if (selectedSemester && s.semester !== parseInt(selectedSemester)) return false;
        if (selectedSubject) {
            const inScope = assignments.some(a =>
                normalizeSubject(a.subject) === selectedSubject &&
                a.division === s.division &&
                a.semester === s.semester
            );
            if (!inScope) return false;
        }
        return true;
    });

    const hasFilters = !!(searchTerm || selectedDivision || selectedSubject || selectedSemester);

    const clearFilters = () => {
        setSearchTerm('');
        setSelectedDivision('');
        setSelectedSubject('');
        setSelectedSemester('');
    };

    const exportToCSV = () => {
        if (filteredStudents.length === 0) { toast.warning('No data to export'); return; }
        const headers = ['Roll Number','Enrollment Number','Name','Division','Department','Semester','Program','Course','Email','Phone'];
        const rows = filteredStudents.map(s => [
            s.rollNumber, s.enrollmentNo, s.name, s.division,
            s.department, s.semester, s.programs, s.course, s.email, s.phoneNumber
        ]);
        const csv = [headers, ...rows].map(r => r.map(c => `"${c ?? ''}"`).join(',')).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        a.download = `StudentList_${new Date().toLocaleDateString()}.csv`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    return (
        <>
            <style>{SL_STYLES}</style>
            <div style={{ padding: '20px 24px' }}>
                <StudentListHeader
                    onExport={exportToCSV}
                    count={loading ? null : filteredStudents.length}
                    loading={loading}
                />
                <StudentToolbar
                    search={searchTerm}         onSearch={setSearchTerm}
                    division={selectedDivision}  onDivision={setSelectedDivision}  divisions={divisions}
                    subject={selectedSubject}    onSubject={setSelectedSubject}    subjects={subjects}
                    semester={selectedSemester}  onSemester={setSelectedSemester}  semesters={semesters}
                    onClear={clearFilters}
                    hasFilters={hasFilters}
                />
                <StudentTable
                    students={filteredStudents}
                    loading={loading}
                    error={error}
                    onRetry={fetchStudents}
                    onView={s => { setSelectedStudent(s); setShowModal(true); }}
                    totalAssigned={students.length}
                />
            </div>

            {showModal && selectedStudent && (
                <StudentDetailsModal
                    student={selectedStudent}
                    onClose={() => setShowModal(false)}
                />
            )}
        </>
    );
};

export default StudentList;
