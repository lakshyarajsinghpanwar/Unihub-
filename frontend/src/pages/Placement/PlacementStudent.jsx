import { useEffect, useState, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import { toast } from 'react-toastify';
import axios from 'axios';
import {
    FaBriefcase, FaLaptopCode, FaFileUpload, FaFileAlt, FaTrash, FaCheckCircle, FaGraduationCap,
    FaSpinner, FaInfoCircle, FaBuilding, FaMapMarkerAlt, FaCalendarAlt, FaRupeeSign
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import {
    PLACEMENT_API, StatusPill, formatDate,
    useAuthConfig, StatCard, inputCls, labelCls, btnPrimary, btnGhost, EmptyState
} from './PlacementShared';

const TABS = [
    { key: 'opportunities', label: 'Opportunities', icon: FaBriefcase },
    { key: 'applications', label: 'My Applications', icon: FaFileAlt },
    { key: 'offers', label: 'My Offers', icon: FaCheckCircle },
    { key: 'resume', label: 'My Resume', icon: FaFileUpload }
];

const PlacementStudent = () => {
    const { user } = useAuth();
    const config = useAuthConfig();

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState('opportunities');
    const [applying, setApplying] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [skillsText, setSkillsText] = useState('');
    const [headline, setHeadline] = useState('');

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${PLACEMENT_API}/opportunities`, config);
            setData(res.data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to load placement portal');
        } finally {
            setLoading(false);
        }
    }, [config]);

    useEffect(() => { load(); }, [load]);

    const apply = async (postingType, postingId) => {
        setApplying(`${postingType}:${postingId}`);
        try {
            await axios.post(`${PLACEMENT_API}/apply`, { postingType, postingId }, config);
            toast.success('Application submitted');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Apply failed');
        } finally {
            setApplying(null);
        }
    };

    const uploadResume = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const fd = new FormData();
        fd.append('resume', file);
        fd.append('skills', skillsText);
        fd.append('headline', headline);
        setUploading(true);
        try {
            await axios.post(`${PLACEMENT_API}/my/resume`, fd, config);
            toast.success('Resume uploaded to the placement database');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Upload failed');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const deleteResume = async () => {
        if (!data?.myResume) return;
        if (!window.confirm('Remove your resume from the placement database?')) return;
        try {
            await axios.delete(`${PLACEMENT_API}/my/resume`, config);
            toast.success('Resume removed');
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Delete failed');
        }
    };

    if (loading) return <div className="p-6 text-center text-gray-400"><FaSpinner className="animate-spin mx-auto text-2xl" /></div>;
    if (!data) return null;

    const perf = data.performance || {};
    const offerCount = (data.myOffers || []).length;

    const OpportunityCard = ({ item, type }) => {
        const title = type === 'recruitment' ? item.roleTitle : item.internTitle;
        const companyName = item.company?.name || '—';
        return (
            <div className="bg-white border border-slate-200/80 hover:border-indigo-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-3 group">
                <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                                {type === 'recruitment' ? 'Full-Time Placement' : 'Internship'}
                            </span>
                            <h3 className="font-extrabold text-slate-900 text-base mt-1.5 group-hover:text-indigo-600 transition-colors">
                                {title}
                            </h3>
                            <p className="text-xs text-slate-500 font-medium flex items-center gap-1.5 mt-0.5">
                                <FaBuilding className="text-slate-400" size={11} />
                                <span className="font-semibold text-slate-700">{companyName}</span>
                                {item.company?.location && <span>· {item.company.location}</span>}
                            </p>
                        </div>
                        <StatusPill status={item.eligible ? 'Eligible' : 'Rejected'} />
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs text-slate-600 pt-1">
                        {type === 'recruitment' ? (
                            <>
                                {item.ctcLPA != null && item.ctcLPA > 0 && (
                                    <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 font-bold px-2.5 py-1 rounded-lg border border-emerald-100">
                                        <FaRupeeSign size={10} /> {item.ctcLPA} LPA
                                    </span>
                                )}
                                <span className="inline-flex items-center gap-1 bg-slate-50 font-medium px-2.5 py-1 rounded-lg border border-slate-200">
                                    <FaMapMarkerAlt size={10} className="text-slate-400" /> {item.jobLocation || 'Campus / Multiple'}
                                </span>
                            </>
                        ) : (
                            <>
                                {item.stipend != null && item.stipend > 0 && (
                                    <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 font-bold px-2.5 py-1 rounded-lg border border-emerald-100">
                                        Stipend ₹{item.stipend}/mo
                                    </span>
                                )}
                                {item.durationMonths && (
                                    <span className="inline-flex items-center gap-1 bg-slate-50 font-medium px-2.5 py-1 rounded-lg border border-slate-200">
                                        {item.durationMonths} Months Duration
                                    </span>
                                )}
                            </>
                        )}
                        {item.applicationDeadline && (
                            <span className="inline-flex items-center gap-1 bg-amber-50/70 text-amber-800 font-medium px-2.5 py-1 rounded-lg border border-amber-200">
                                <FaCalendarAlt size={10} /> Closes {formatDate(item.applicationDeadline)}
                            </span>
                        )}
                    </div>

                    {item.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed font-normal">
                            {item.description}
                        </p>
                    )}

                    {!item.eligible && (item.eligibilityReasons || []).length > 0 && (
                        <div className="text-xs text-rose-700 bg-rose-50 border border-rose-100 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5 font-medium">
                            <FaInfoCircle className="shrink-0 text-rose-500" size={11} />
                            <span>Not eligible: {item.eligibilityReasons[0]}</span>
                        </div>
                    )}
                </div>

                <div className="pt-2 border-t border-slate-100 mt-2">
                    {item.applied ? (
                        <span className="w-full text-center text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 inline-flex items-center justify-center gap-1.5">
                            <FaCheckCircle size={11} /> Application Submitted
                        </span>
                    ) : item.eligible ? (
                        <button
                            onClick={() => apply(type, item._id)}
                            disabled={applying === `${type}:${item._id}`}
                            className="w-full py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                            {applying === `${type}:${item._id}` ? <FaSpinner className="animate-spin" size={11} /> : <FaBriefcase size={11} />}
                            <span>Apply for Position</span>
                        </button>
                    ) : (
                        <div className="w-full text-center text-xs text-slate-400 font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                            Not eligible based on criteria
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="p-4 sm:p-6 md:p-8 max-w-[1400px] mx-auto min-h-screen space-y-6">
            <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 flex items-center gap-2.5">
                    <span className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-xl shadow-md shadow-indigo-100">
                        <FaBriefcase size={20} />
                    </span>
                    Campus Placement & Career Portal
                </h1>
                <p className="text-slate-500 mt-1 text-xs sm:text-sm font-medium">
                    Corporate drives, recruitment drives, internship offers, and placement credentials ({user?.name || 'Student'}).
                </p>
            </div>

            {/* Metrics Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">CGPA</div>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                        {perf.hasResults ? (perf.cgpa != null ? Number(perf.cgpa).toFixed(2) : '—') : '—'}
                    </div>
                </div>
                <div className={`rounded-2xl p-4 border shadow-xs ${perf.hasResults && perf.backlogs > 0 ? 'bg-rose-50/60 border-rose-200' : 'bg-white border-slate-200/80'}`}>
                    <div className={`text-[11px] font-bold uppercase tracking-wider ${perf.hasResults && perf.backlogs > 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                        Backlogs
                    </div>
                    <div className={`text-2xl sm:text-3xl font-black mt-1 ${perf.hasResults && perf.backlogs > 0 ? 'text-rose-950' : 'text-slate-900'}`}>
                        {perf.hasResults ? (perf.backlogs ?? 0) : '0'}
                    </div>
                </div>
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Applications</div>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{(data.myApplications || []).length}</div>
                </div>
                <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Offers</div>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{offerCount}</div>
                </div>
            </div>

            {/* Navigation Tabs Bar */}
            <div className="flex bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/80 overflow-x-auto scrollbar-none gap-1">
                {TABS.map(t => (
                    <button
                        key={t.key}
                        onClick={() => setTab(t.key)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${tab === t.key ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                        <t.icon size={13} />
                        <span>{t.label}</span>
                    </button>
                ))}
            </div>

            {tab === 'opportunities' && (
                <div className="space-y-6">
                    <div>
                        <div className="flex items-center justify-between mb-3.5">
                            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                                Full-Time Recruitment Drives
                                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold border border-indigo-100">
                                    {(data.recruitments || []).length} Open
                                </span>
                            </h3>
                        </div>
                        {(data.recruitments || []).length === 0 ? (
                            <EmptyState icon={FaBriefcase} title="No open campus recruitments" sub="Active company recruitment drives will appear here as corporate visits are finalized." />
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                {(data.recruitments || []).map(r => <OpportunityCard key={r._id} item={r} type="recruitment" />)}
                            </div>
                        )}
                    </div>
                    <div>
                        <div className="flex items-center justify-between mb-3.5">
                            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                                Student Internship Openings
                                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-100">
                                    {(data.internships || []).length} Open
                                </span>
                            </h3>
                        </div>
                        {(data.internships || []).length === 0 ? (
                            <EmptyState icon={FaLaptopCode} title="No open internships" sub="Corporate summer and semester internship drives will appear here." />
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                {(data.internships || []).map(i => <OpportunityCard key={i._id} item={i} type="internship" />)}
                            </div>
                        )}
                    </div>
                    {!perf.hasResults && (
                        <div className="text-xs text-amber-800 bg-amber-50/80 border border-amber-200 rounded-xl px-4 py-3 flex items-center gap-2 font-medium">
                            <FaInfoCircle className="text-amber-500 shrink-0" />
                            <span>No published academic evaluation results are recorded on your profile yet. Eligibility is computed automatically once semester results are published.</span>
                        </div>
                    )}
                </div>
            )}

            {tab === 'applications' && (
                <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm">
                    {(data.myApplications || []).length === 0 ? (
                        <EmptyState icon={FaFileAlt} title="No applications submitted yet" sub="Apply to an active campus recruitment or internship drive from the Opportunities tab." />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs sm:text-sm">
                                <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider font-bold text-slate-500 border-b border-slate-200">
                                    <tr>
                                        <th className="py-3 px-4">Position / Role</th>
                                        <th className="py-3 px-4">Organization</th>
                                        <th className="py-3 px-4">Type</th>
                                        <th className="py-3 px-4">Applied Date</th>
                                        <th className="py-3 px-4">Application Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {(data.myApplications || []).map(a => (
                                        <tr key={a._id} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="py-3 px-4 font-bold text-slate-900">{a.recruitment?.roleTitle || a.internship?.internTitle || '—'}</td>
                                            <td className="py-3 px-4 text-slate-700 font-semibold">{a.company?.name || '—'}</td>
                                            <td className="py-3 px-4 capitalize text-slate-500">{a.postingType}</td>
                                            <td className="py-3 px-4 text-slate-500">{formatDate(a.createdAt)}</td>
                                            <td className="py-3 px-4"><StatusPill status={a.status} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {tab === 'offers' && (
                <div className="bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-sm">
                    {(data.myOffers || []).length === 0 ? (
                        <EmptyState icon={FaCheckCircle} title="No placement offers released yet" sub="Official selection offers released by corporate recruitment drives will appear here." />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs sm:text-sm">
                                <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider font-bold text-slate-500 border-b border-slate-200">
                                    <tr>
                                        <th className="py-3 px-4">Role / Title</th>
                                        <th className="py-3 px-4">Company</th>
                                        <th className="py-3 px-4">Offered Package</th>
                                        <th className="py-3 px-4">Offer Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {(data.myOffers || []).map(o => (
                                        <tr key={o._id} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="py-3 px-4 font-bold text-slate-900">{o.role || (o.type || 'Placement')}</td>
                                            <td className="py-3 px-4 text-slate-700 font-semibold">{o.company?.name || '—'}</td>
                                            <td className="py-3 px-4 font-bold text-emerald-700">
                                                {o.packageLPA > 0 ? `${o.packageLPA} LPA` : o.stipend > 0 ? `₹${o.stipend}/mo` : '—'}
                                            </td>
                                            <td className="py-3 px-4"><StatusPill status={o.status} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {tab === 'resume' && (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-6 max-w-2xl shadow-sm space-y-4">
                    <div>
                        <h3 className="font-extrabold text-slate-900 text-base">Student Placement Resume</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Your active resume is accessed by visiting campus recruiters and the University Training & Placement Cell.
                        </p>
                    </div>

                    {data.myResume ? (
                        <div className="border border-slate-200/80 rounded-2xl p-4 bg-slate-50/70">
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3">
                                    <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 shadow-xs mt-0.5">
                                        <FaFileAlt size={18} />
                                    </div>
                                    <div className="space-y-1">
                                        <a
                                            href={`${API_BASE_URL}${data.myResume.fileUrl}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="font-bold text-slate-900 text-sm hover:text-indigo-600 transition-colors inline-flex items-center gap-1.5"
                                        >
                                            {data.myResume.fileName}
                                        </a>
                                        <p className="text-[11px] text-slate-400 font-medium">
                                            {data.myResume.fileSize > 0 ? `${(data.myResume.fileSize / 1024).toFixed(1)} KB · ` : ''}
                                            Uploaded on {formatDate(data.myResume.createdAt)}
                                        </p>
                                        {data.myResume.headline && (
                                            <p className="text-xs text-slate-700 font-semibold mt-1">
                                                {data.myResume.headline}
                                            </p>
                                        )}
                                        {(data.myResume.skills || []).length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mt-2">
                                                {data.myResume.skills.map((s, i) => (
                                                    <span key={i} className="text-[11px] font-semibold bg-white text-indigo-700 border border-indigo-200/80 rounded-lg px-2 py-0.5 shadow-2xs">
                                                        {s}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <button
                                    onClick={deleteResume}
                                    className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition"
                                    title="Delete Resume"
                                >
                                    <FaTrash size={12} />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <EmptyState icon={FaFileUpload} title="No resume uploaded" sub="Upload your PDF/Word resume so companies and recruiters can review your profile." />
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                Profile Headline
                            </label>
                            <input
                                value={headline}
                                onChange={e => setHeadline(e.target.value)}
                                placeholder="e.g. B.Tech CSE (Sem 6) · Full Stack, Cloud"
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                                Skills (Comma-separated)
                            </label>
                            <input
                                value={skillsText}
                                onChange={e => setSkillsText(e.target.value)}
                                placeholder="e.g. React, Node.js, Python, PostgreSQL"
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500 transition"
                            />
                        </div>
                    </div>

                    <div className="pt-2">
                        <label className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-indigo-100 transition flex items-center justify-center gap-2 cursor-pointer">
                            {uploading ? <FaSpinner className="animate-spin" /> : <FaFileUpload size={13} />}
                            <span>{data.myResume ? 'Upload Updated Version' : 'Upload New Resume (PDF/DOCX)'}</span>
                            <input type="file" accept=".pdf,.doc,.docx" onChange={uploadResume} className="hidden" />
                        </label>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PlacementStudent;