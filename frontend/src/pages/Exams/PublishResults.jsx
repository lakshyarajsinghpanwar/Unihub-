import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaPaperPlane, FaBullhorn, FaUnlock, FaTimes, FaCheckCircle } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import { RESULTS_API, resultStatusConfig, StatusPill, formatDate } from './ExamShared';

const PublishResults = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const config = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);
    const [userName] = useState(user?.name || '');

    const [sheets, setSheets] = useState([]);
    const [byStatus, setByStatus] = useState({});
    const [loading, setLoading] = useState(true);
    const [publishing, setPublishing] = useState(false);
    const [publishFor, setPublishFor] = useState(null);
    const [note, setNote] = useState('');

    const load = async () => {
        setLoading(true);
        try {
            const res = await axios.get(RESULTS_API, config);
            setSheets(res.data.results);
            setByStatus(res.data.byStatus);
        } catch (err) {
            toast.error('Failed to load result sheets');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const published = sheets.filter(s => s.status === 'published');
    const ready = sheets.filter(s => s.status === 'finalized');
    const inProgress = sheets.filter(s => ['prepared', 'under_review'].includes(s.status));

    const confirmedPublish = async () => {
        setPublishing(true);
        try {
            const res = await axios.post(`${RESULTS_API}/${publishFor._id}/publish`, { note }, config);
            toast.success(`${res.data.subject} published to students`);
            setPublishFor(null);
            setNote('');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Publish failed');
        } finally {
            setPublishing(false);
        }
    };

    const reopen = async (id) => {
        try {
            await axios.post(`${RESULTS_API}/${id}/unfinalize`, {}, config);
            toast.success('Result sheet reopened for correction (students no longer see it)');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Reopen failed');
        }
    };

    const SheetCard = ({ s, role }) => (
        <div className="bg-white border rounded-xl p-4">
            <div className="flex items-center justify-between">
                <StatusPill status={s.status} map={resultStatusConfig} />
                <span className="text-[10px] text-gray-400">{formatDate(s.updatedAt || s.preparedAt)}</span>
            </div>
            <p className="mt-2 font-bold text-gray-800">{s.subject} <span className="text-xs text-gray-400">({s.subjectCode})</span></p>
            <p className="text-xs text-gray-500">{s.division} · Sem {s.semester} · {s.department} · {s.academicYear}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center border-t pt-2">
                <div><div className="text-base font-bold text-gray-800">{s.totalStudents}</div><div className="text-[10px] text-gray-500 uppercase">Students</div></div>
                <div><div className="text-base font-bold text-emerald-600">{s.pass}</div><div className="text-[10px] text-gray-500 uppercase">Pass</div></div>
                <div><div className="text-base font-bold text-red-600">{s.fail}</div><div className="text-[10px] text-gray-500 uppercase">Fail</div></div>
            </div>
            {role === 'ready' && (
                <button onClick={() => { setPublishFor(s); setNote(''); }} className="mt-3 w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg">
                    <FaPaperPlane /> Publish to Students
                </button>
            )}
            {role === 'published' && (
                <>
                    <p className="mt-3 text-[11px] text-gray-500">Published {formatDate(s.publishedAt)} · Pass rate {s.passRate}% · Avg {s.average}%</p>
                    {s.publicationNote && <p className="mt-2 text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-2 py-1.5"><FaBullhorn className="inline mr-1" />{s.publicationNote}</p>}
                    <button onClick={() => reopen(s._id)} className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">
                        <FaUnlock /> Reopen for Correction
                    </button>
                </>
            )}
        </div>
    );

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Publish Results</h1>
                <p className="text-sm text-gray-500">Publish finalized results to students and broadcast notifications · {userName}</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: 'Published Sheets', value: published.length, color: 'text-emerald-600' },
                    { label: 'Ready to Publish', value: ready.length, color: 'text-blue-600' },
                    { label: 'In Progress', value: inProgress.length, color: 'text-amber-600' },
                    { label: 'Total Result Sheets', value: sheets.length, color: 'text-gray-700' },
                ].map(card => (
                    <div key={card.label} className="bg-white border rounded-xl p-4">
                        <div className={`text-3xl font-bold ${card.color}`}>{card.value}</div>
                        <div className="text-xs uppercase tracking-wide text-gray-500 mt-1">{card.label}</div>
                    </div>
                ))}
            </div>

            {loading ? (
                <div className="flex justify-center py-16"><p className="text-sm text-gray-500">Loading…</p></div>
            ) : (
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
                    <section>
                        <h3 className="font-bold text-gray-800 text-sm mb-3"><FaPaperPlane className="inline text-blue-600 mr-1" /> Ready to Publish ({ready.length})</h3>
                        {ready.length === 0 ? <EmptyBox text="No finalized sheets awaiting publication." /> : <div className="space-y-3">{ready.map(s => <SheetCard key={s._id} s={s} role="ready" />)}</div>}
                    </section>
                    <section>
                        <h3 className="font-bold text-gray-800 text-sm mb-3"><FaBullhorn className="inline text-emerald-600 mr-1" /> Published & Visible to Students ({published.length})</h3>
                        {published.length === 0 ? <EmptyBox text="Nothing published yet. Students will see their results here once published." /> : <div className="space-y-3">{published.map(s => <SheetCard key={s._id} s={s} role="published" />)}</div>}
                    </section>
                    <section>
                        <h3 className="font-bold text-gray-800 text-sm mb-3"><FaCheckCircle className="inline text-amber-600 mr-1" /> In Progress ({inProgress.length})</h3>
                        {inProgress.length === 0 ? <EmptyBox text="No prepared / under-review sheets. Prepare sheets in Results Management." /> : <div className="space-y-3">{inProgress.map(s => <SheetCard key={s._id} s={s} />)}</div>}
                    </section>
                </div>
            )}

            {publishFor && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl shadow-2xl w-[460px] p-6">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="text-base font-bold text-gray-800"><FaBullhorn className="inline text-emerald-600 mr-1" /> Publish Result</h3>
                            <button onClick={() => setPublishFor(null)} className="text-gray-400 hover:text-gray-600"><FaTimes /></button>
                        </div>
                        <p className="text-sm text-gray-600 mb-1">Confirm publication of <b>{publishFor.subject}</b> ({publishFor.subjectCode}) for {publishFor.division} · Sem {publishFor.semester} · {publishFor.academicYear}.</p>
                        <p className="text-sm text-gray-600 mb-3">{publishFor.pass}/{publishFor.totalStudents} students pass for this sheet.</p>
                        <label className="text-xs font-semibold text-gray-600">Publication note (optional, shown to students)
                            <textarea value={note} onChange={e => setNote(e.target.value)} rows="2" placeholder="e.g. Revaluation opens 7 days from publication, contact Examination Office" className="mt-1 w-full border rounded-lg p-2 text-sm" />
                        </label>
                        <div className="flex justify-end gap-2 mt-4">
                            <button onClick={() => setPublishFor(null)} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg">Cancel</button>
                            <button onClick={confirmedPublish} disabled={publishing} className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg disabled:opacity-50">
                                {publishing ? 'Publishing…' : 'Publish Now'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const EmptyBox = ({ text }) => (
    <div className="bg-white border border-dashed rounded-xl p-6 text-center text-sm text-gray-500">{text}</div>
);

export default PublishResults;