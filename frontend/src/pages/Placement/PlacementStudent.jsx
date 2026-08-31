import { useEffect, useState, useCallback } from 'react';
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
            <div className="bg-white border rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <div className="font-bold text-gray-800">{title}</div>
                        <div className="text-sm text-gray-500 flex items-center gap-1"><FaBuilding className="text-xs" /> {companyName}{item.company?.location ? ' · ' + item.company.location : ''}</div>
                    </div>
                    <StatusPill status={item.eligible ? 'Eligible' : 'Rejected'} />
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-gray-500">
                    {type === 'recruitment' ? (
                        <>
                            {item.ctcLPA != null && item.ctcLPA > 0 && <span className="inline-flex items-center gap-1 border rounded-lg px-2 py-1"><FaRupeeSign /> {item.ctcLPA} LPA</span>}
                            <span className="inline-flex items-center gap-1 border rounded-lg px-2 py-1"><FaMapMarkerAlt /> {item.jobLocation || 'Anywhere'}</span>
                        </>
                    ) : (
                        <>
                            {item.stipend != null && item.stipend > 0 && <span className="inline-flex items-center gap-1 border rounded-lg px-2 py-1">Stipend ₹{item.stipend}/mo</span>}
                            {item.durationMonths && <span className="inline-flex items-center gap-1 border rounded-lg px-2 py-1">{item.durationMonths} months</span>}
                        </>
                    )}
                    {item.applicationDeadline && <span className="inline-flex items-center gap-1 border rounded-lg px-2 py-1"><FaCalendarAlt /> Closes {formatDate(item.applicationDeadline)}</span>}
                </div>
                {item.description && <p className="text-sm text-gray-600 line-clamp-2">{item.description}</p>}
                {!item.eligible && (item.eligibilityReasons || []).length > 0 && (
                    <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 flex items-start gap-2">
                        <FaInfoCircle className="mt-0.5 shrink-0" />
                        <span>{item.eligibilityReasons[0]}</span>
                    </div>
                )}
                <div className="mt-auto">
                    {item.applied ? (
                        <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 inline-flex">Applied ✓</span>
                    ) : item.eligible ? (
                        <button onClick={() => apply(type, item._id)} disabled={applying === `${type}:${item._id}`} className={btnPrimary}>
                            {applying === `${type}:${item._id}` && <FaSpinner className="animate-spin" />} Apply Now
                        </button>
                    ) : (
                        <span className="text-xs text-gray-400 border border-gray-200 rounded-lg px-3 py-2">Not eligible</span>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="p-6 space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-800">Placement Portal</h1>
                <p className="text-sm text-gray-500">{user?.name || ''} · {user?.enrollmentNo || user?.rollNumber || user?.email || ''}</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white border rounded-xl p-4 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="p-3 rounded-full bg-blue-50 text-primary"><FaGraduationCap /></div>
                        <div>
                            <div className="text-2xl font-black text-gray-900 leading-none">{perf.hasResults ? (perf.cgpa ?? '—') : '—'}</div>
                            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mt-1">CGPA</div>
                        </div>
                    </div>
                </div>
                <div className="bg-white border rounded-xl p-4 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="p-3 rounded-full bg-emerald-50 text-emerald-600"><FaCheckCircle /></div>
                        <div>
                            <div className="text-2xl font-black text-gray-900 leading-none">{perf.hasResults ? (perf.backlogs ?? 0) : '—'}</div>
                            <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mt-1">Backlogs</div>
                        </div>
                    </div>
                </div>
                <StatCard label="Applications" value={(data.myApplications || []).length} icon={<FaBriefcase />} tone="bg-indigo-50 text-indigo-600" />
                <StatCard label="Offers" value={offerCount} icon={<FaCheckCircle />} tone="bg-amber-50 text-amber-600" />
            </div>

            <div className="flex border-b gap-1 overflow-x-auto">
                {TABS.map(t => (
                    <button key={t.key} onClick={() => setTab(t.key)}
                        className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-2 ${tab === t.key ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                        <t.icon /> {t.label}
                    </button>
                ))}
            </div>

            {tab === 'opportunities' && (
                <div className="space-y-6">
                    <div>
                        <div className="font-bold text-gray-800 mb-3">Recruitments</div>
                        {(data.recruitments || []).length === 0 ? (
                            <EmptyState icon={FaBriefcase} title="No open recruitments" sub="Placement drives open here as companies visit the campus." />
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                {(data.recruitments || []).map(r => <OpportunityCard key={r._id} item={r} type="recruitment" />)}
                            </div>
                        )}
                    </div>
                    <div>
                        <div className="font-bold text-gray-800 mb-3">Internships</div>
                        {(data.internships || []).length === 0 ? (
                            <EmptyState icon={FaLaptopCode} title="No open internships" />
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                {(data.internships || []).map(i => <OpportunityCard key={i._id} item={i} type="internship" />)}
                            </div>
                        )}
                    </div>
                    {!perf.hasResults && (
                        <div className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                            No published results are available for your profile yet, so eligibility could not be computed for the criteria below.
                        </div>
                    )}
                </div>
            )}

            {tab === 'applications' && (
                <div className="bg-white border rounded-xl overflow-hidden">
                    {(data.myApplications || []).length === 0 ? (
                        <EmptyState icon={FaFileAlt} title="No applications yet" sub="Apply to an open recruitment or internship above." />
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3">Company</th>
                                    <th className="px-4 py-3">Type</th>
                                    <th className="px-4 py-3">Applied</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(data.myApplications || []).map(a => (
                                    <tr key={a._id} className="border-b hover:bg-gray-50">
                                        <td className="px-4 py-3 font-semibold text-gray-800">{a.recruitment?.roleTitle || a.internship?.internTitle || '—'}</td>
                                        <td className="px-4 py-3">{a.company?.name || '—'}</td>
                                        <td className="px-4 py-3 capitalize text-gray-600">{a.postingType}</td>
                                        <td className="px-4 py-3 text-gray-500">{formatDate(a.createdAt)}</td>
                                        <td className="px-4 py-3"><StatusPill status={a.status} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {tab === 'offers' && (
                <div className="bg-white border rounded-xl overflow-hidden">
                    {(data.myOffers || []).length === 0 ? (
                        <EmptyState icon={FaCheckCircle} title="No offers yet" sub="Offers released by the placement cell appear here." />
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-xs text-gray-500 uppercase border-b">
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3">Company</th>
                                    <th className="px-4 py-3">Package</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(data.myOffers || []).map(o => (
                                    <tr key={o._id} className="border-b hover:bg-gray-50">
                                        <td className="px-4 py-3 font-semibold text-gray-800">{o.role || (o.type || 'Placement')}</td>
                                        <td className="px-4 py-3">{o.company?.name || '—'}</td>
                                        <td className="px-4 py-3">{o.packageLPA > 0 ? `${o.packageLPA} LPA` : o.stipend > 0 ? `₹${o.stipend}/mo` : '—'}</td>
                                        <td className="px-4 py-3"><StatusPill status={o.status} /></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {tab === 'resume' && (
                <div className="bg-white border rounded-xl p-5 max-w-2xl">
                    <div className="font-bold text-gray-800 mb-1">Upload your resume</div>
                    <p className="text-sm text-gray-500 mb-4">Your current resume is shared with the Placement Officer for the recruitment database.</p>
                    {data.myResume ? (
                        <div className="border rounded-xl p-4 bg-gray-50">
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 rounded-full bg-indigo-50 text-primary"><FaFileAlt /></div>
                                    <div>
                                        <a href={`http://localhost:5001${data.myResume.fileUrl}`} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 hover:underline">{data.myResume.fileName}</a>
                                        <div className="text-xs text-gray-500">
                                            {data.myResume.fileSize > 0 ? `${(data.myResume.fileSize / 1024).toFixed(1)} KB · ` : ''}
                                            uploaded {formatDate(data.myResume.createdAt)}
                                        </div>
                                        {data.myResume.headline && <div className="text-xs text-gray-600 mt-1">{data.myResume.headline}</div>}
                                        {(data.myResume.skills || []).length > 0 && (
                                            <div className="flex flex-wrap gap-1 mt-2">
                                                {data.myResume.skills.map((s, i) => <span key={i} className="text-xs bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-full px-2 py-0.5">{s}</span>)}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <button onClick={deleteResume} className="p-2 text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"><FaTrash /></button>
                            </div>
                        </div>
                    ) : (
                        <EmptyState icon={FaFileUpload} title="No resume uploaded" sub="Uploading a resume lets you apply more easily and files it with the placement database." />
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                        <div>
                            <label className={labelCls}>Headline (optional)</label>
                            <input value={headline} onChange={e => setHeadline(e.target.value)} placeholder="e.g. CSE (semester 6) — Java, SQL" className={inputCls} />
                        </div>
                        <div>
                            <label className={labelCls}>Skills (comma separated)</label>
                            <input value={skillsText} onChange={e => setSkillsText(e.target.value)} placeholder="e.g. Java, Python, SQL" className={inputCls} />
                        </div>
                    </div>
                    <label className={`${btnPrimary} mt-4 cursor-pointer`}>
                        {uploading ? <FaSpinner className="animate-spin" /> : <FaFileUpload />} {data.myResume ? 'Replace Resume' : 'Upload Resume'}
                        <input type="file" accept=".pdf,.doc,.docx" onChange={uploadResume} className="hidden" />
                    </label>
                </div>
            )}
        </div>
    );
};

export default PlacementStudent;