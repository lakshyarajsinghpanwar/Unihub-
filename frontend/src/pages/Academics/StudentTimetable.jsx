import { useState, useEffect, useMemo, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import UniversalTimetable from '../../components/Timetable/UniversalTimetable';
import SessionInfoModal from '../../components/Timetable/SessionInfoModal';

const API = `${API_BASE_URL}/api/timetable`;

const SLOT_PATTERNS = {
    A: [
        { label: 'Period 1', time: '07:30–08:20' },
        { label: 'Period 2', time: '08:20–09:10' },
        { label: 'Period 3', time: '09:30–10:25' },
        { label: 'Period 4', time: '10:25–11:20' },
        { label: 'Period 5', time: '12:20–01:15' },
        { label: 'Period 6', time: '01:15–02:10' }
    ],
    B: [
        { label: 'Period 1', time: '09:30–10:25' },
        { label: 'Period 2', time: '10:25–11:20' },
        { label: 'Period 3', time: '12:20–01:15' },
        { label: 'Period 4', time: '01:15–02:10' },
        { label: 'Period 5', time: '02:30–03:25' },
        { label: 'Period 6', time: '03:25–04:20' }
    ]
};

const DEFAULT_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const StudentTimetable = () => {
    const { user } = useAuth();
    const token = localStorage.getItem('token');
    const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [timetable, setTimetable] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [selectedSlot, setSelectedSlot] = useState(null);

    const loadTimetable = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError('');

        try {
            const res = await axios.get(`${API}/student-view`, auth);
            setTimetable(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'No timetable available for your class yet.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [auth]);

    useEffect(() => {
        loadTimetable();
    }, [loadTimetable]);

    const slots = SLOT_PATTERNS[timetable?.slotPattern] || SLOT_PATTERNS.A;

    // Detect days from schedule (support Sunday if present)
    const scheduleDays = useMemo(() => {
        if (!timetable?.schedule || !Array.isArray(timetable.schedule) || timetable.schedule.length === 0) {
            return DEFAULT_DAYS;
        }
        const set = new Set();
        timetable.schedule.forEach(s => {
            if (s.day) set.add(s.day);
        });
        const order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        const list = order.filter(d => set.has(d));
        return list.length > 0 ? list : DEFAULT_DAYS;
    }, [timetable]);

    // Build lookup for fast cell resolution: [day][slotIndex]
    const cellMap = useMemo(() => {
        const map = {};
        if (!timetable?.schedule) return map;

        for (const dayObj of timetable.schedule) {
            map[dayObj.day] = {};
            if (Array.isArray(dayObj.slots)) {
                dayObj.slots.forEach((slot, si) => {
                    if (slot && !slot.isEmpty && slot.subject) {
                        const slotTime = slots[si]?.time || '';
                        const slotLabel = slots[si]?.label || `Period ${si + 1}`;
                        map[dayObj.day][si] = {
                            subject: slot.subject,
                            facultyName: slot.teachingStaffName || 'Assigned Faculty',
                            teachingStaffName: slot.teachingStaffName || 'Assigned Faculty',
                            roomName: slot.roomName,
                            buildingName: slot.buildingName,
                            division: timetable.division,
                            semester: timetable.semester,
                            isLab: slot.isLab,
                            isContinuation: slot.isContinuation || String(slot.subject || '').toLowerCase().includes('(cont'),
                            day: dayObj.day,
                            slotIndex: si,
                            slotLabel,
                            slotTime,
                            raw: {
                                ...slot,
                                division: timetable.division,
                                semester: timetable.semester,
                                day: dayObj.day,
                                slotIndex: si + 1,
                                slotTime,
                                slotLabel
                            }
                        };
                    }
                });
            }
        }
        return map;
    }, [timetable, slots]);

    // Badges
    const badges = useMemo(() => {
        if (!timetable) return [];
        const list = [];
        if (timetable.division) {
            list.push({ label: `Division: ${timetable.division}`, type: 'primary' });
        }
        if (timetable.semester) {
            list.push({ label: `Semester: ${timetable.semester}`, type: 'default' });
        }
        if (timetable.slotPattern) {
            list.push({ label: `Pattern ${timetable.slotPattern}`, type: 'default' });
        }
        return list;
    }, [timetable]);

    return (
        <div className="w-full">
            <UniversalTimetable
                title="My Academic Timetable"
                subtitle={
                    <span>
                        <span className="font-semibold text-slate-800">{user?.name || 'Student'}</span>
                        {user?.department ? ` · ${user.department}` : ''}
                        {user?.course ? ` · ${user.course}` : ''}
                    </span>
                }
                academicMeta={`${timetable?.academicYear ? `AY: ${timetable.academicYear} · ` : '2026–2027 · '}Semester ${timetable?.semester || 1}`}
                role="student"
                slotTimings={slots}
                days={scheduleDays}
                getCellData={(day, slotIdx) => cellMap[day]?.[slotIdx] || null}
                badges={badges}
                onSlotClick={(item) => setSelectedSlot(item)}
                onRefresh={() => loadTimetable(true)}
                refreshing={refreshing}
                loading={loading}
                error={error}
                emptyMessage="No published timetable found for your division."
                defaultViewMode="week"
                allowViewToggle={true}
            />

            {/* Clickable Session Information Modal */}
            {selectedSlot && (
                <SessionInfoModal
                    slot={selectedSlot}
                    onClose={() => setSelectedSlot(null)}
                />
            )}
        </div>
    );
};

export default StudentTimetable;
