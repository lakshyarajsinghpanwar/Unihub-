import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaSearch, FaSpinner, FaFileAlt, FaDownload, FaUserGraduate, FaEye, FaEdit, FaTrash
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, StatusPill, formatDate, useAuthConfig,
    StatCard, inputCls, labelCls, btnPrimary, btnGhost, modalBackdrop, modalPanel, EmptyState
} from './PlacementShared';

const ResumeDatabase = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [resumes, setResumes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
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
        const t = setTimeout(() => load(), 300);
        return () => clearTimeout(t);
    }, [load, search]);

    const openEdit = (r) => {
        setEditForm({ headline: r.headline || '', skillsText: Array.isArray(r.skills) ? r.skills.join(', ') : '' });
        setEditModal(r);
    };

    const saveEdit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const skills = editForm.skillsText.split(',').map(s => s.trim()).filter(Boolean);
            const res = await axios.patch(`${PLACEMENT_API}/resumes/${editModal._id}`, { headline: editForm.headline, skills }, config);
            toast.success('Resume updated');
            setEditModal(null);
            setResumes(prev => prev.map(r => (r._id === res.data._id ? res.data : r)));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to update resume');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (r) => {
        if (!window.confirm(`Delete ${r.student?.name || ''}'s resume from the database?`)) return;
        try {
            await axios.delete(`${PLACEMENT_API}/resumes/${r._id}`, config);
            toast.success('Resume removed');
            setResumes(prev => prev.filter(x => x._id !== r._id));
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    const totalSize = resumes.reduce((sum, r) => sum + (r.fileSize || 0), 0);

    return (
        <div className="p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">Resume Database</h1>
                    <p className="text-sm text-gray-500">Reviewed resumes uploaded by students ({user?.name || ''})</p>
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Resumes" value={resumes.length} icon={<FaFileAlt />} />
                <StatCard label="Students With Resume" value={new Set(resumes.map(r => r.student?._id)).size} icon={<FaUserGraduate />} tone="bg-emerald-50 text-emerald-600" />
                <StatCard label="Total Size" value={`${(totalSize / 1024).toFixed(1)} KB`} icon={<FaDownload />} tone="bg-sky-50 text-sky-600" />
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between gap-3">
                    <div className="font-bold text-gray-800 text-sm">Uploaded Resumes</div>
                    <div className="relative">
                        <FaSearch className="absolute left-3 top-2.5 text-gray-400 text-xs" />
                        <input value={search} onChange={e => setSearch(e.target.value)}
                            placeholder="Search by name / enrollment no..." className={`${inputCls} !mt-0 pl-8 !w-64`} />
                    </div>
                </div>
                {loading ? (
                    <div className="px-4 py-10 text-center text-gray-400">Loading resumes…</div>
                ) : resumes.length === 0 ? (
                    <EmptyState icon={FaFileAlt} title="No resumes yet" sub="Students who upload a resume in their Placement portal appear here." />
                ) : (
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                <th className="px-4 py-3">Student</th>
                                <th className="px-4 py-3">Course</th>
                                <th className="px-4 py-3">Headline</th>
                                <th className="px-4 py-3">Skills</th>
                                <th className="px-4 py-3">File</th>
                                <th className="px-4 py-3">Uploaded</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {resumes.map(r => (
                                <tr key={r._id} className="border-b hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-gray-800">{r.student?.name || '—'}</div>
                                        <div className="text-xs text-gray-400">{r.student?.enrollmentNo || r.student?.rollNumber || ''}</div>
                                    </td>
                                    <td className="px-4 py-3 text-gray-600">{r.student?.course || r.student?.program || '—'}</td>
                                    <td className="px-4 py-3 max-w-xs">
                                        <div className="text-gray-700">{r.headline || '—'}</div>
                                    </td>
                                    <td className="px-4 py-3 max-w-xs">
                                        <div className="flex flex-wrap gap-1">
                                            {(r.skills || []).slice(0, 4).map((s, i) => (
                                                <span key={i} className="text-xs bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-full px-2 py-0.5">{s}</span>
                                            ))}
                                            {(r.skills || []).length > 4 && <span className="text-xs text-gray-400 self-center">+{(r.skills).length - 4}</span>}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <a href={`http://localhost:5001${r.fileUrl}`} target="_blank" rel="noreferrer"
                                            className="inline-flex items-center gap-1.5 text-indigo-600 hover:underline font-medium">
                                            <FaFileAlt /> {r.fileName || 'view'}
                                        </a>
                                        {r.fileSize > 0 && <div className="text-xs text-gray-400">{(r.fileSize / 1024).toFixed(1)} KB</div>}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="text-gray-600">{formatDate(r.createdAt)}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <a href={`http://localhost:5001${r.fileUrl}`} target="_blank" rel="noreferrer" title="Preview" className="p-2 text-sky-600 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md"><FaDownload /></a>
                                            <button title="Edit" onClick={() => openEdit(r)} className="p-2 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"><FaEdit /></button>
                                            <button title="Review" onClick={() => toast.info(`Review ${r.student?.name || ''}'s resume in the student portal`)} className="p-2 text-amber-600 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md"><FaEye /></button>
                                            <button title="Delete" onClick={() => handleDelete(r)} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaTrash /></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {editModal && (
                <div className={modalBackdrop}>
                    <div className={modalPanel}>
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-bold text-gray-800">Edit Resume Details</h2>
                            <button onClick={() => setEditModal(null)} className="text-gray-400 hover:text-gray-700 text-xl">×</button>
                        </div>
                        <div className="text-sm text-gray-500 mb-3">{editModal.student?.name} · {editModal.student?.enrollmentNo || ''}</div>
                        <form onSubmit={saveEdit} className="space-y-4">
                            <div>
                                <label className={labelCls}>Headline</label>
                                <input value={editForm.headline} onChange={e => setEditForm({ ...editForm, headline: e.target.value })} placeholder="e.g. CSE (semester 6) — Java, SQL" className={inputCls} />
                            </div>
                            <div>
                                <label className={labelCls}>Skills (comma separated)</label>
                                <input value={editForm.skillsText} onChange={e => setEditForm({ ...editForm, skillsText: e.target.value })} placeholder="e.g. Java, Python, SQL" className={inputCls} />
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setEditModal(null)} className={btnGhost}>Cancel</button>
                                <button type="submit" disabled={saving} className={btnPrimary}>
                                    {saving && <FaSpinner className="animate-spin" />} Save Changes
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