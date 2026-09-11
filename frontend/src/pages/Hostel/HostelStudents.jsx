import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    FaSync, FaUsers, FaSearch, FaEnvelope, FaUserGraduate, FaIdCard,
    FaBed, FaEye, FaExclamationTriangle
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const STATUS_COLORS = {
    CheckedIn: 'bg-green-100 text-green-700',
    Allocated: 'bg-blue-100 text-blue-700',
    Out: 'bg-red-100 text-red-700',
    '': 'bg-gray-100 text-gray-600',
};

const HostelStudents = () => {
    const [data, setData] = useState({ students: [], scope: null });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('All');

    const navigate = useNavigate();
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchStudents = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            if (status !== 'All') params.status = status;
            const res = await axios.get(`${API}/api/hostel/students`, { ...config, params });
            setData(res.data);
        } catch (e) {
            if (e.response?.status === 403) {
                setUnauthorized(true);
                setError('You are not authorized to view hostel students.');
            } else {
                setError(e.response?.data?.message || 'Failed to load hostel students.');
            }
        } finally {
            setLoading(false);
        }
    }, [search, status]);

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

    const statusBadge = (st) => (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_COLORS[st] || STATUS_COLORS['']}`}>
            {st || 'Not Set'}
        </span>
    );

    const scopeLabel = () => {
        const s = data.scope;
        if (!s || !s.hostels || s.hostels.length === 0) return 'Resident students of your assigned floors.';
        const names = s.hostels.map(h => h.name).join(', ');
        return `Assigned floors across ${names} (read-only).`;
    };

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Hostel Warden</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Hostel Students</h1>
                        <p className="text-blue-100 text-sm mt-1">{scopeLabel()}</p>
                    </div>
                    <button onClick={fetchStudents} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Residents</p>
                        <p className="text-2xl font-black mt-1">{data.total ?? 0}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Floors Assigned</p>
                        <p className="text-2xl font-black mt-1">{data.scope?.floorCount ?? '-'}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Hostels</p>
                        <p className="text-2xl font-black mt-1">{data.scope?.hostelCount ?? '-'}</p>
                    </div>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                    <p className="text-sm text-red-600 mt-1">You are not authorized to view hostel students (403).</p>
                </div>
            ) : (
                <>
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-4">
                        <form onSubmit={(e) => { e.preventDefault(); fetchStudents(); }} className="flex flex-col md:flex-row gap-3">
                            <div className="relative flex-1">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search by name, enrollment, room, or department..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all"
                                />
                            </div>
                            <div>
                                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full md:w-auto px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-700">
                                    <option value="All">All Statuses</option>
                                    <option value="CheckedIn">Checked In</option>
                                    <option value="Allocated">Allocated</option>
                                    <option value="Out">Out</option>
                                </select>
                            </div>
                            <button type="submit" className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-blue-500/20">
                                Search
                            </button>
                        </form>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h2 className="text-base font-black text-gray-900">Resident Students ({data.total ?? 0})</h2>
                                <p className="text-xs text-gray-500 font-medium">Students with an active allocation in your assigned floors.</p>
                            </div>
                        </div>

                        {loading ? (
                            <div className="p-16 flex flex-col items-center justify-center text-gray-400">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4" />
                                <p className="text-sm font-bold">Loading Hostel Students...</p>
                            </div>
                        ) : error ? (
                            <div className="p-16 text-center text-gray-400">
                                <FaExclamationTriangle className="mx-auto text-4xl mb-3 text-red-300" />
                                <p className="text-base font-bold text-red-600">{error}</p>
                            </div>
                        ) : data.students.length === 0 ? (
                            <div className="p-16 text-center text-gray-400">
                                <FaUsers className="mx-auto text-4xl mb-3 text-gray-300" />
                                <p className="text-base font-bold text-gray-700">No Hostel Students Found</p>
                                <p className="text-xs text-gray-400 mt-1">Allocated residents will appear here.</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100">
                                            <th className="py-3.5 px-4">Student</th>
                                            <th className="py-3.5 px-4">Enrollment</th>
                                            <th className="py-3.5 px-4">Course / Dept</th>
                                            <th className="py-3.5 px-4">Floor</th>
                                            <th className="py-3.5 px-4">Room / Bed</th>
                                            <th className="py-3.5 px-4">Status</th>
                                            <th className="py-3.5 px-4 text-center">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                        {data.students.map((s) => (
                                            <tr key={s._id} className="hover:bg-blue-50/50 transition-colors">
                                                <td className="py-3.5 px-4">
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-black">{s.name.charAt(0)}</span>
                                                        <div>
                                                            <div className="font-bold text-gray-900">{s.name}</div>
                                                            <div className="text-[10px] text-gray-400 flex items-center gap-1"><FaEnvelope /> {s.email}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 font-mono font-bold text-blue-600">{s.enrollmentNo}</td>
                                                <td className="py-3.5 px-4">
                                                    <div className="font-bold text-gray-800">{s.course} · Y{s.year}</div>
                                                    <div className="text-[10px] text-gray-400">{s.department}</div>
                                                </td>
                                                <td className="py-3.5 px-4 font-bold text-gray-700">{s.floorNumber}</td>
                                                <td className="py-3.5 px-4"><FaBed className="inline text-blue-500 mr-1" />{s.roomNumber} · Bed {s.bedNumber}</td>
                                                <td className="py-3.5 px-4">{statusBadge(s.hostelStatus)}</td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <button 
                                                        onClick={() => navigate(`/staff/hostel-students/${s._id}`)} 
                                                        className="p-2 bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white rounded-lg transition-all inline-flex items-center justify-center"
                                                        title="View student details"
                                                        aria-label="View student details"
                                                    >
                                                        <FaEye size={13} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
};

export default HostelStudents;
