import { useEffect, useState, useCallback, useMemo } from 'react';
import API_BASE_URL from '../../config/api.js';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaSearch, FaSpinner, FaFileAlt, FaDownload, FaUserGraduate, FaEye, FaEdit, FaTrash,
    FaRedo, FaTimes, FaExternalLinkAlt, FaTag
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, formatDate, useAuthConfig,
    StatCard, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel, EmptyState
} from './PlacementShared';

const ResumeDatabase = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [resumes, setResumes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [viewModal, setViewModal] = useState(null);
    const [editModal, setEditModal] = useState(null);
    const [editForm, setEditForm] = useState({ headline: '', skillsText: '' });
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${PLACEMENT_API}/resumes`, { ...config, params: { search } });
            setResumes(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load resumes');
        } finally {
            setLoading(false);
        }
    }, [config, search]);

    useEffect(() => {
        const t = setTimeout(() => load(), 250);
        return () => clearTimeout(t);
    }, [load, search]);

    const openEdit = (r) => {
        setEditForm({
            headline: r.headline || '',
            skillsText: Array.isArray(r.skills) ? r.skills.join(', ') : ''
        });
        setEditModal(r);
    };

    const saveEdit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const skills = editForm.skillsText.split(',').map(s => s.trim()).filter(Boolean);
            const res = await axios.patch(`${PLACEMENT_API}/resumes/${editModal._id}`, { headline: editForm.headline, skills }, config);
            toast.success('Resume updated successfully');
            setEditModal(null);
            setResumes(prev => prev.map(r => (r._id === res.data._id ? res.data : r)));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update resume');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (r) => {
        if (!window.confirm(`Are you sure you want to remove ${r.student?.name || ''}'s resume from the database?`)) return;
        try {
            await axios.delete(`${PLACEMENT_API}/resumes/${r._id}`, config);
            toast.success('Resume removed successfully');
            setResumes(prev => prev.filter(x => x._id !== r._id));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    const totalSize = useMemo(() => resumes.reduce((sum, r) => sum + (r.fileSize || 0), 0), [resumes]);
    const uniqueStudents = useMemo(() => new Set(resumes.map(r => r.student?._id).filter(Boolean)).size, [resumes]);

    return (
        <div className="p-6 space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Resume Database</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Reviewed resumes uploaded by students ({user?.name || 'Placement Officer'})</p>
                </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <StatCard label="Total Resumes" value={resumes.length} icon={<FaFileAlt />} />
                <StatCard label="Students With Resume" value={uniqueStudents} icon={<FaUserGraduate />} tone="bg-emerald-50 text-emerald-700 border-emerald-200" />
                <StatCard
                    label="Total Storage Size"
                    value={totalSize > 1024 * 1024 ? `${(totalSize / (1024 * 1024)).toFixed(1)} MB` : `${(totalSize / 1024).toFixed(1)} KB`}
                    icon={<FaDownload />}
                    tone="bg-sky-50 text-sky-700 border-sky-200"
                />
            </div>

            {/* Table Container with Filter Toolbar */}
            <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3">
                    <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                        Uploaded Student Resumes ({resumes.length})
                    </span>
                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <FaSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                            <input
                                type="text"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search by name, enrollment, skills..."
                                className="pl-8 pr-3 py-1 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 w-56 sm:w-64"
                            />
                        </div>
                        <button onClick={load} className={btnGhost} title="Refresh resumes">
                            <FaRedo className={`text-xs ${loading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="px-4 py-12 text-center text-slate-400 flex items-center justify-center gap-2">
                        <FaSpinner className="animate-spin text-sm" /> Loading resumes…
                    </div>
                ) : resumes.length === 0 ? (
                    <EmptyState
                        icon={FaFileAlt}
                        title="No student resumes available"
                        sub="When students submit their placement profiles and resumes, they will appear here."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                            <thead className="text-[11px] text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200 font-bold">
                                <tr>
                                    <th className="px-4 py-3">Student</th>
                                    <th className="px-4 py-3">Department / Course</th>
                                    <th className="px-4 py-3">Professional Headline</th>
                                    <th className="px-4 py-3">Key Skills</th>
                                    <th className="px-4 py-3">File Info</th>
                                    <th className="px-4 py-3">Uploaded Date</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {resumes.map(r => (
                                    <tr key={r._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-slate-800">{r.student?.name || '—'}</div>
                                            <div className="text-[11px] font-mono text-slate-500">{r.student?.enrollmentNo || r.student?.rollNumber || ''}</div>
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                            <div>{r.student?.department || '—'}</div>
                                            <div className="text-[11px] text-slate-400">{r.student?.course || ''}</div>
                                        </td>
                                        <td className="px-4 py-3 max-w-xs truncate text-slate-700 font-medium">
                                            {r.headline || '—'}
                                        </td>
                                        <td className="px-4 py-3 max-w-xs">
                                            <div className="flex flex-wrap gap-1">
                                                {(r.skills || []).slice(0, 3).map((s, i) => (
                                                    <span key={i} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                                                        {s}
                                                    </span>
                                                ))}
                                                {(r.skills || []).length > 3 && (
                                                    <span className="text-[10px] text-slate-400 font-semibold self-center">
                                                        +{(r.skills).length - 3}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-medium text-slate-700 truncate max-w-[140px]">{r.fileName || 'Document'}</div>
                                            <div className="text-[11px] text-slate-400">{(r.fileSize / 1024).toFixed(1)} KB</div>
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                            {formatDate(r.createdAt || r.updatedAt)}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    title="View resume details"
                                                    aria-label="View resume details"
                                                    onClick={() => setViewModal(r)}
                                                    className="p-1.5 text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors shadow-2xs"
                                                >
                                                    <FaEye className="text-xs" />
                                                </button>
                                                {r.fileUrl && (
                                                    <a
                                                        href={`${API_BASE_URL}${r.fileUrl}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        title="Download resume file"
                                                        aria-label="Download resume file"
                                                        className="p-1.5 text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors shadow-2xs inline-flex items-center"
                                                    >
                                                        <FaDownload className="text-xs" />
                                                    </a>
                                                )}
                                                <button
                                                    title="Edit headline & skills"
                                                    aria-label="Edit headline & skills"
                                                    onClick={() => openEdit(r)}
                                                    className="p-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors shadow-2xs"
                                                >
                                                    <FaEdit className="text-xs" />
                                                </button>
                                                <button
                                                    title="Delete resume"
                                                    aria-label="Delete resume"
                                                    onClick={() => handleDelete(r)}
                                                    className="p-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors shadow-2xs"
                                                >
                                                    <FaTrash className="text-xs" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Read-Only Resume Details Modal (FaEye only) */}
            {viewModal && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">{viewModal.student?.name || 'Student Resume'}</h2>
                                <p className="text-xs text-slate-500 mt-0.5">{viewModal.student?.enrollmentNo || ''} · {viewModal.student?.department || 'Department'}</p>
                            </div>
                            <button onClick={() => setViewModal(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <div className="p-5 space-y-4 overflow-y-auto text-xs text-slate-700">
                            <div>
                                <div className="text-[10px] font-bold uppercase text-slate-400">Headline</div>
                                <div className="font-semibold text-slate-800 text-sm mt-0.5">{viewModal.headline || 'No headline specified'}</div>
                            </div>

                            <div>
                                <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">Skills</div>
                                <div className="flex flex-wrap gap-1.5">
                                    {(viewModal.skills || []).map((s, i) => (
                                        <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                            <FaTag className="text-[9px]" /> {s}
                                        </span>
                                    ))}
                                    {(!viewModal.skills || viewModal.skills.length === 0) && (
                                        <span className="text-slate-400 italic">No skills tagged</span>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">File Name</div>
                                    <div className="font-semibold text-slate-800 mt-0.5 truncate">{viewModal.fileName || 'Resume Document'}</div>
                                    <div className="text-slate-500">{(viewModal.fileSize / 1024).toFixed(1)} KB</div>
                                </div>
                                <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-lg">
                                    <div className="text-[10px] font-bold uppercase text-slate-400">Uploaded On</div>
                                    <div className="font-semibold text-slate-800 mt-0.5">{formatDate(viewModal.createdAt || viewModal.updatedAt)}</div>
                                </div>
                            </div>

                            {viewModal.fileUrl && (
                                <div className="pt-2 flex justify-start">
                                    <a
                                        href={`${API_BASE_URL}${viewModal.fileUrl}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
                                    >
                                        <FaExternalLinkAlt className="text-2xs" /> Open &amp; Download Document
                                    </a>
                                </div>
                            )}
                        </div>
                        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
                            <button onClick={() => setViewModal(null)} className={btnGhost}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Resume Modal */}
            {editModal && (
                <div className={modalBackdrop}>
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h2 className="text-base font-bold text-slate-800">Edit Resume Metadata</h2>
                                <p className="text-xs text-slate-500 mt-0.5">{editModal.student?.name || ''}</p>
                            </div>
                            <button onClick={() => setEditModal(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                <FaTimes className="text-xs" />
                            </button>
                        </div>
                        <form onSubmit={saveEdit} className="p-5 space-y-4 overflow-y-auto text-xs">
                            <div>
                                <label className={labelCls}>Professional Headline</label>
                                <input
                                    type="text"
                                    value={editForm.headline}
                                    onChange={e => setEditForm({ ...editForm, headline: e.target.value })}
                                    placeholder="e.g. Full-Stack Developer | Python & React"
                                    className={inputCls}
                                />
                            </div>
                            <div>
                                <label className={labelCls}>Skills (comma separated)</label>
                                <textarea
                                    rows="3"
                                    value={editForm.skillsText}
                                    onChange={e => setEditForm({ ...editForm, skillsText: e.target.value })}
                                    placeholder="e.g. Python, SQL, React, Node.js, Git"
                                    className={inputCls}
                                />
                            </div>
                            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
                                <button type="button" onClick={() => setEditModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin text-xs" />} Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ResumeDatabase;