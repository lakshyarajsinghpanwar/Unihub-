import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaSync, FaSignInAlt, FaSignOutAlt, FaBed, FaSearch, FaExclamationTriangle, FaUsers
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const STATUS_COLORS = {
    CheckedIn: { text: 'Checked In', cls: 'bg-green-100 text-green-700' },
    Allocated: { text: 'Allocated', cls: 'bg-blue-100 text-blue-700' },
    Out: { text: 'Out', cls: 'bg-red-100 text-red-700' },
    '': { text: 'Not Set', cls: 'bg-gray-100 text-gray-600' },
};

const CheckInOut = () => {
    const [data, setData] = useState({ students: [], scope: null });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);
    const [search, setSearch] = useState('');

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchStudents = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const params = {};
            if (search.trim()) params.search = search.trim();
            const res = await axios.get(`${API}/api/hostel/students`, { ...config, params });
            setData(res.data);
        } catch (e) {
            if (e.response?.status === 403) { setUnauthorized(true); setError('Not authorized'); }
            else setError(e.response?.data?.message || 'Failed to load students.');
        } finally {
            setLoading(false);
        }
    }, [search]);

    useEffect(() => { fetchStudents(); }, [fetchStudents]);

    const toggle = async (s, action) => {
        try {
            const endpoint = action === 'in' ? 'checkin' : 'checkout';
            await axios.post(`${API}/api/hostel/${endpoint}`, { studentId: s._id }, config);
            toast.success(action === 'in' ? `Checked in ${s.name}` : `Checked out ${s.name}`);
            fetchStudents();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Operation failed');
        }
    };

    const badge = (st) => {
        const d = STATUS_COLORS[st] || STATUS_COLORS[''];
        return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${d.cls}`}>{d.text}</span>;
    };

    const summary = {
        present: data.students.filter(s => s.hostelStatus === 'CheckedIn').length,
        allocated: data.students.filter(s => s.hostelStatus === 'Allocated' || !s.hostelStatus).length,
        out: data.students.filter(s => s.hostelStatus === 'Out').length,
    };

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Hostel Warden</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Check-in / Check-out</h1>
                        <p className="text-blue-100 text-sm mt-1">Mark resident presence for your assigned floors — daily physical tracking.</p>
                    </div>
                    <button onClick={fetchStudents} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-green-200 uppercase tracking-wider flex items-center gap-1"><FaSignInAlt /> Present</p>
                        <p className="text-2xl font-black mt-1">{summary.present}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider flex items-center gap-1"><FaBed /> Allocated</p>
                        <p className="text-2xl font-black mt-1">{summary.allocated}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-red-200 uppercase tracking-wider flex items-center gap-1"><FaSignOutAlt /> Out</p>
                        <p className="text-2xl font-black mt-1">{summary.out}</p>
                    </div>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                </div>
            ) : (
                <>
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <form onSubmit={(e) => { e.preventDefault(); fetchStudents(); }} className="flex gap-3">
                            <div className="relative flex-1">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search resident by name, enrollment, or room..."
                                    className="w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all" />
                            </div>
                            <button type="submit" className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-blue-500/20">Search</button>
                        </form>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100">
                            <h2 className="text-base font-black text-gray-900">Residents ({data.students.length})</h2>
                        </div>
                        {loading ? (
                            <div className="p-16 text-center text-gray-400">
                                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                                <p className="text-sm font-bold">Loading...</p>
                            </div>
                        ) : error ? (
                            <div className="p-16 text-center text-red-500 font-bold">{error}</div>
                        ) : data.students.length === 0 ? (
                            <div className="p-16 text-center text-gray-400">
                                <FaUsers className="mx-auto text-4xl mb-3 text-gray-300" />
                                <p className="text-base font-bold text-gray-700">No Residents</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 text-gray-500 font-black uppercase tracking-wider text-[10px] border-b border-gray-100">
                                            <th className="py-3.5 px-4">Student</th>
                                            <th className="py-3.5 px-4">Room / Bed</th>
                                            <th className="py-3.5 px-4">Status</th>
                                            <th className="py-3.5 px-4 text-center">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                                        {data.students.map((s) => (
                                            <tr key={s._id} className="hover:bg-blue-50/50">
                                                <td className="py-3.5 px-4">
                                                    <div className="font-bold text-gray-900">{s.name}</div>
                                                    <div className="text-[10px] font-mono text-blue-600">{s.enrollmentNo}</div>
                                                </td>
                                                <td className="py-3.5 px-4"><FaBed className="inline text-blue-500 mr-1" />{s.roomNumber} · Bed {s.bedNumber}</td>
                                                <td className="py-3.5 px-4">{badge(s.hostelStatus)}</td>
                                                <td className="py-3.5 px-4 text-center">
                                                    {s.hostelStatus !== 'CheckedIn' ? (
                                                        <button onClick={() => toggle(s, 'in')} className="inline-flex items-center gap-1 px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded-lg text-[11px] font-bold transition-all">
                                                            <FaSignInAlt /> Check-in
                                                        </button>
                                                    ) : (
                                                        <button onClick={() => toggle(s, 'out')} className="inline-flex items-center gap-1 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-bold transition-all">
                                                            <FaSignOutAlt /> Check-out
                                                        </button>
                                                    )}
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

export default CheckInOut;
