import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaSync, FaDoorOpen, FaBed, FaUsers, FaExclamationTriangle, FaBuilding
} from 'react-icons/fa';

const API = 'http://localhost:5001';

const RoomAvailability = () => {
    const [data, setData] = useState({ floors: [], totalBeds: 0, occupied: 0, available: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [unauthorized, setUnauthorized] = useState(false);

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        setUnauthorized(false);
        try {
            const res = await axios.get(`${API}/api/hostel/availability`, config);
            setData(res.data);
        } catch (e) {
            if (e.response?.status === 403) { setUnauthorized(true); setError('Not authorized'); }
            else setError(e.response?.data?.message || 'Failed to load availability.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    const pct = data.totalBeds ? Math.round((data.occupied / data.totalBeds) * 100) : 0;

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-900 rounded-3xl p-8 text-white shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-xs font-black uppercase tracking-widest text-blue-200">Hostel Warden</span>
                        <h1 className="text-3xl font-black tracking-tight mt-1">Room Availability</h1>
                        <p className="text-blue-100 text-sm mt-1">Live bed occupancy in your assigned floors (read-only).</p>
                    </div>
                    <button onClick={fetchData} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/20 rounded-2xl text-sm font-bold transition-all">
                        <FaSync className={loading ? 'animate-spin' : ''} /> Refresh
                    </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/10">
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">Total Beds</p>
                        <p className="text-2xl font-black mt-1">{data.totalBeds}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-green-200 uppercase tracking-wider">Occupied</p>
                        <p className="text-2xl font-black mt-1">{data.occupied}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-amber-200 uppercase tracking-wider">Available</p>
                        <p className="text-2xl font-black mt-1">{data.available}</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4">
                        <p className="text-xs font-bold text-purple-200 uppercase tracking-wider">Occupancy</p>
                        <p className="text-2xl font-black mt-1">{pct}%</p>
                    </div>
                </div>
            </div>

            {unauthorized ? (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-12 text-center">
                    <FaExclamationTriangle className="mx-auto text-4xl text-red-400 mb-3" />
                    <h3 className="text-xl font-bold text-red-800">Access Forbidden</h3>
                </div>
            ) : error && loading === false ? (
                <div className="bg-white rounded-2xl p-12 text-center text-red-500 font-bold">{error}</div>
            ) : (
                <>
                    {/* Occupancy bar */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <div className="flex items-center justify-between mb-2">
                            <h2 className="text-base font-black text-gray-900">Assigned Floors Occupancy</h2>
                            <span className="text-sm font-black text-blue-700">{data.occupied} / {data.totalBeds}</span>
                        </div>
                        <div className="w-full h-4 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                    </div>

                    {safeFloorList(data.floors).map((floor) => (
                        <div key={floor._id || floor.floorNumber} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <h2 className="text-base font-black text-gray-900">Floor {floor.floorNumber} {floor.floorName ? `· ${floor.floorName}` : ''}</h2>
                                    <p className="text-xs text-gray-500 font-medium">{floor.occupied} / {floor.totalBeds} beds occupied · {floor.available} available</p>
                                </div>
                                <span className={`px-2 py-1 rounded-full text-[10px] font-black ${floor.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{floor.status}</span>
                            </div>
                            {safeRoomList(floor.rooms).length === 0 ? (
                                <div className="p-10 text-center text-gray-400">
                                    <FaBuilding className="mx-auto text-4xl mb-3 text-gray-300" />
                                    <p className="text-base font-bold text-gray-700">No rooms on this floor</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 p-5">
                                    {safeRoomList(floor.rooms).map((r) => (
                                        <div key={r._id || r.roomNumber} className="p-4 bg-gray-50 rounded-2xl border border-gray-100 hover:border-blue-300 transition-all">
                                            <div className="flex items-center justify-between">
                                                <span className="text-lg font-black text-gray-900 flex items-center gap-2"><FaDoorOpen className="text-blue-500" />{r.roomNumber}</span>
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.available > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                    {r.available}/{r.totalBeds} free
                                                </span>
                                            </div>
                                            {safeBedList(r.beds).length > 0 && (
                                                <div className="mt-3 flex flex-wrap gap-1">
                                                    {safeBedList(r.beds).map((b) => (
                                                        <span key={b._id || b.bedNumber} title={`Bed ${b.bedNumber}: ${b.status}`}
                                                            className={`px-1.5 py-0.5 rounded-lg text-[10px] font-bold ${b.status === 'Occupied' ? 'bg-blue-600 text-white' : b.status === 'Inactive' ? 'bg-gray-200 text-gray-400' : 'bg-green-100 text-green-700'}`}>
                                                            {b.bedNumber}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                    {!loading && safeFloorList(data.floors).length === 0 && (
                        <div className="bg-white rounded-2xl p-12 text-center text-gray-400">
                            <FaBed className="mx-auto text-4xl mb-3 text-gray-300" />
                            <p className="text-base font-bold text-gray-700">No availability data</p>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

const safeFloorList = (floors) => Array.isArray(floors) ? floors : [];
const safeRoomList = (rooms) => Array.isArray(rooms) ? rooms : [];
const safeBedList = (beds) => Array.isArray(beds) ? beds : [];

export default RoomAvailability;