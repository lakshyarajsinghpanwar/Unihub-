import { useState, useEffect, useMemo, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import UniversalTimetable from '../../components/Timetable/UniversalTimetable';
import SessionInfoModal from '../../components/Timetable/SessionInfoModal';

const API = `${API_BASE_URL}/api/timetable`;

const SLOT_PATTERNS = {
    A: ['07:30–08:20', '08:20–09:10', '09:30–10:25', '10:25–11:20', '12:20–01:15', '01:15–02:10'],
    B: ['09:30–10:25', '10:25–11:20', '12:20–01:15', '01:15–02:10', '02:30–03:25', '03:25–04:20']
};

const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const FacultyTimetable = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [slots, setSlots] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [selectedSlot, setSelectedSlot] = useState(null);

    const loadTimetable = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError('');

        try {
            const res = await axios.get(`${API}/faculty-view`, auth);
            setSlots(Array.isArray(res.data) ? res.data : []);
        } catch (e) {
            setError(e.response?.data?.message || 'No published timetable found for your department.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [auth]);

    useEffect(() => {
        loadTimetable();
    }, [loadTimetable]);

    // Resolve active pattern & timings
    const pattern = slots[0]?.slotPattern || 'A';
    const timings = SLOT_PATTERNS[pattern] || SLOT_PATTERNS.A;
    const semester = slots[0]?.semester || 1;

    // Detect if any slot is scheduled on Sunday
    const days = useMemo(() => {
        const hasSunday = slots.some(s => String(s.day).toLowerCase() === 'sunday');
        return hasSunday ? [...DAY_ORDER, 'Sunday'] : DAY_ORDER;
    }, [slots]);

    // Build grid index: [day][slotIndex] -> array of slot objects
    const grid = useMemo(() => {
        const map = {};
        for (const day of days) {
            map[day] = {};
            for (let i = 0; i < timings.length; i++) {
                map[day][i] = [];
            }
        }
        for (const slot of slots) {
            if (!map[slot.day]) map[slot.day] = {};
            if (!map[slot.day][slot.slotIndex]) map[slot.day][slot.slotIndex] = [];
            map[slot.day][slot.slotIndex].push({
                subject: slot.subject,
                division: slot.division,
                roomName: slot.roomName,
                buildingName: slot.buildingName,
                isLab: slot.isLab,
                isContinuation: String(slot.subject || '').toLowerCase().includes('(cont'),
                facultyName: user?.name || 'Faculty Member',
                instructorName: user?.name || 'Faculty Member',
                semester: slot.semester || semester,
                day: slot.day,
                slotIndex: slot.slotIndex,
                slotLabel: `Period ${slot.slotIndex + 1}`,
                slotTime: timings[slot.slotIndex] || '',
                raw: slot
            });
        }
        return map;
    }, [slots, days, timings, user, semester]);

    // Summary counts
    const totalClasses = slots.length;
    const labCount = slots.filter(s => s.isLab).length;

    // Badges array for header
    const badges = useMemo(() => {
        const list = [
            { label: `Pattern ${pattern}`, type: 'default' },
            { label: `${totalClasses} Classes / Week`, type: 'primary' }
        ];
        if (labCount > 0) {
            list.push({ label: `${labCount} Lab${labCount > 1 ? 's' : ''}`, type: 'amber' });
        }
        return list;
    }, [pattern, totalClasses, labCount]);

    return (
        <div className="w-full">
            <UniversalTimetable
                title="My Timetable"
                subtitle={
                    <span>
                        <span className="font-semibold text-slate-800">{user?.name || 'Faculty Member'}</span>
                        {user?.department ? ` · ${user.department}` : ''}
                        {user?.facultyPosition ? ` · ${user.facultyPosition}` : ''}
                    </span>
                }
                academicMeta={`2026–2027 · Semester ${semester}`}
                role="faculty"
                slotTimings={timings}
                days={days}
                getCellData={(day, slotIdx) => grid[day]?.[slotIdx] || []}
                badges={badges}
                onSlotClick={(item) => setSelectedSlot(item)}
                onRefresh={() => loadTimetable(true)}
                refreshing={refreshing}
                loading={loading}
                error={error}
                emptyMessage="There are no published instructional sessions assigned to your profile for this semester."
                defaultViewMode="week"
                allowViewToggle={true}
            />

            {/* Session Information Modal */}
            {selectedSlot && (
                <SessionInfoModal
                    slot={selectedSlot}
                    onClose={() => setSelectedSlot(null)}
                />
            )}
        </div>
    );
};

export default FacultyTimetable;
