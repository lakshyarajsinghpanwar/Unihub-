import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
    FaArrowLeft, FaUserGraduate, FaEnvelope, FaPhone, FaUserFriends,
    FaBed, FaDoorOpen, FaHistory, FaUserSecret, FaExclamationTriangle, FaSync, FaHome, FaCalendarAlt
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const ACTION_COLORS = {
    Allocate: 'bg-blue-100 text-blue-700',
    Reallocate: 'bg-purple-100 text-purple-700',
    Release: 'bg-red-100 text-red-700',
    CheckIn: 'bg-green-100 text-green-700',
    CheckOut: 'bg-amber-100 text-amber-700',
};
const STATUS_BADGE = {
    Allocated: 'bg-blue-100 text-blue-700',
    Active: 'bg-green-100 text-green-700',
    Released: 'bg-red-100 text-red-700',
};

const StudentDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchDetails = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await axios.get(`${API}/api/hostel/students/${id}`, config);
            setData(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load student details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchDetails(); }, [id]);

    const Info = ({ icon, label, value }) => (
        <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 flex items-center gap-1">{icon}{label}</p>
            <p className="text-sm font-bold text-gray-800 mt-1">{value || '—'}</p>
        </div>
    );

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button onClick={() => navigate('/staff/hostel-students')} className="p-2 bg-white/10 hover:bg-white/20 rounded-2xl transition-all"><FaArrowLeft /></button>
                        <div>
                            <span className="text-xs font-black uppercase tracking-widest text-blue-200">Hostel Warden</span>
                            <h1 className="text-3xl font-black tracking-tight mt-1">Student Details</h1>
                        </div>
                    </div>
                    <button onClick={fetchDetails} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="p-20 text-center text-gray-400">
                    <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-sm font-bold">Loading student details...</p>
                </div>
            ) : error ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Unable to load</h3>
                    <p className="text-sm text-red-600 mt-1">{error}</p>
                </div>
            ) : data ? (
                <>
                    {/* Profile header */}
                    <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex flex-col md:flex-row gap-6 items-start">
                        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center text-3xl font-black shrink-0">
                            {data.student.name.charAt(0)}
                        </div>
                        <div className="flex-1">
                            <h2 className="text-2xl font-black text-gray-900">{data.student.name}</h2>
                            <div className="flex flex-wrap gap-x-6 gap-y-1 mt-1 text-sm text-gray-500 font-medium">
                                <span className="flex items-center gap-1.5"><FaUserGraduate className="text-blue-500" /> {data.student.enrollmentNo}</span>
                                <span>{data.student.course} · Y{data.student.year} · Sem {data.student.semester}</span>
                                <span>{data.student.department}</span>
                                <span>Division {data.student.division}</span>
                            </div>
                        </div>
                        <div className="flex gap-2 items-center">
                            <span className="px-3 py-1.5 rounded-full text-[11px] font-black bg-blue-100 text-blue-700">{data.current.hostelStatus}</span>
                            <span className="px-3 py-1.5 rounded-full text-[11px] font-black bg-green-100 text-green-700">{data.student.studentStatus}</span>
                        </div>
                    </div>

                    {/* Contact + current allocation */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                            <div className="p-5 border-b border-gray-100">
                                <h3 className="text-sm font-black text-gray-900">Contact</h3>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-5">
                                <Info icon={<FaEnvelope className="text-blue-400" />} label="Email" value={data.student.email} />
                                <Info icon={<FaPhone className="text-blue-400" />} label="Phone" value={data.student.phoneNumber} />
                                <Info icon={<FaUserFriends className="text-blue-400" />} label="Parent Phone" value={data.student.parentPhoneNumber} />
                                <Info icon={<FaHome className="text-blue-400" />} label="Admission Batch" value={data.student.admissionBatch ? new Date(data.student.admissionBatch).getUTCFullYear() : ''} />
                            </div>
                        </div>
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
                            <div className="p-5 border-b border-gray-100">
                                <h3 className="text-sm font-black text-gray-900">Current Allocation</h3>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-5">
                                <Info icon={<FaHome className="text-blue-400" />} label="Hostel" value={data.current.hostelName} />
                                <Info icon={<FaDoorOpen className="text-blue-400" />} label="Block / Floor" value={data.current.blockName ? `${data.current.blockName} · Floor ${data.current.floorNumber}` : `Floor ${data.current.floorNumber}`} />
                                <Info icon={<FaBed className="text-blue-400" />} label="Room" value={data.current.roomNumber} />
                                <Info icon={<FaBed className="text-blue-400" />} label="Bed" value={data.current.bedNumber} />
                            </div>
                        </div>
                    </div>

                    {/* Activity history */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center gap-2">
                            <FaHistory className="text-blue-500" />
                            <h3 className="text-base font-black text-gray-900">Activity History ({data.history.length})</h3>
                        </div>
                        {data.history.length === 0 ? (
                            <div className="p-10 text-center text-gray-400 text-sm font-bold">No activity recorded</div>
                        ) : (
                            <div className="divide-y divide-gray-100">
                                {data.history.map((h) => (
                                    <div key={h._id} className="p-4 flex items-center justify-between gap-4 hover:bg-blue-50/40">
                                        <div className="flex items-center gap-3">
                                            <span className={`w-9 h-9 rounded-xl flex items-center justify-center text-[10px] font-black ${ACTION_COLORS[h.action] || 'bg-gray-100 text-gray-600'}`}>{h.action}</span>
                                            <div>
                                                <div className="text-sm font-bold text-gray-800">
                                                    {h.action} — Room {h.roomNumber} · Bed {h.bedNumber}
                                                    {h.previousRoom ? ` (from ${h.previousRoom})` : ''}
                                                </div>
                                                <div className="text-[11px] text-gray-500">By {h.performedBy?.name || '—'} · {h.note || 'no note'}</div>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE[h.status] || 'bg-gray-100 text-gray-600'}`}>{h.status}</span>
                                            <div className="text-[10px] text-gray-400 mt-1 flex items-center gap-1 justify-end"><FaCalendarAlt /> {new Date(h.createdAt).toLocaleString()}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Visitor history */}
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center gap-2">
                            <FaUserSecret className="text-blue-500" />
                            <h3 className="text-base font-black text-gray-900">Visitor History ({data.visitors.length})</h3>
                        </div>
                        {data.visitors.length === 0 ? (
                            <div className="p-10 text-center text-gray-400 text-sm font-bold">No visitor records</div>
                        ) : (
                            <div className="divide-y divide-gray-100">
                                {data.visitors.map((v) => (
                                    <div key={v._id} className="p-4 flex items-center justify-between gap-4 hover:bg-blue-50/40">
                                        <div>
                                            <div className="text-sm font-bold text-gray-800">{v.visitorName}</div>
                                            <div className="text-[11px] text-gray-500">Purpose: {v.purpose} · {v.relation || '—'}</div>
                                        </div>
                                        <div className="text-right text-[11px] text-gray-500">
                                            <div>In: {new Date(v.checkInTime).toLocaleString()}</div>
                                            {v.checkOutTime && <div>Out: {new Date(v.checkOutTime).toLocaleString()}</div>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </>
            ) : null}
        </div>
    );
};

export default StudentDetails;