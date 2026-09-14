import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
    FaUtensils, FaCheckCircle, FaClock
} from 'react-icons/fa';
import {
    HOSTEL_API,
    HostelPageHeader,
    HostelEmptyState,
    HostelLoadingState,
    HostelErrorState,
    useAuthConfig
} from './HostelShared';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

const MEAL_TIMINGS = {
    Breakfast: '07:30 AM – 09:30 AM',
    Lunch: '12:30 PM – 02:30 PM',
    Snacks: '05:00 PM – 06:00 PM',
    Dinner: '07:30 PM – 09:30 PM'
};

const MessMenu = () => {
    const [menu, setMenu] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    const config = useAuthConfig();

    const fetchMenu = useCallback(async (isManual = false) => {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const res = await axios.get(`${HOSTEL_API}/mess`, config);
            setMenu(res.data);
        } catch (e) {
            setError(e.response?.data?.message || 'Failed to load mess schedule.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchMenu();
    }, [fetchMenu]);

    const entryFor = (dayOfWeek, meal) =>
        menu.find(m => m.dayOfWeek === dayOfWeek && m.meal === meal);

    const hostels = [...new Set((menu || []).map(m => m.hostel?.name).filter(Boolean))];

    return (
        <div className="space-y-4">
            {/* Compact Header */}
            <HostelPageHeader
                title="Hostel Mess Menu"
                subtitle={hostels.length ? `Weekly dining schedule for ${hostels.join(', ')}.` : 'Weekly dining schedule for your assigned hostels.'}
                section="Hostel Management"
                actions={
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200 rounded-md">
                        <FaCheckCircle className="text-gray-500 text-[10px]" />
                        <span>Read-Only</span>
                    </span>
                }
                onRefresh={() => fetchMenu(true)}
                refreshing={refreshing}
            />

            {/* Read-Only Notice Bar */}
            <div className="px-4 py-2.5 bg-gray-50 rounded-lg border border-gray-200 text-xs flex items-center justify-between text-gray-600">
                <span>
                    Official mess dining schedule published by the <strong>Administrative Officer</strong>.
                </span>
                <span className="text-[11px] text-gray-400 font-medium hidden sm:inline">
                    7-Day Cycle · 4 Meals Daily
                </span>
            </div>

            {/* Weekly Schedule Table Panel */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-2xs">
                <div className="px-4 py-2.5 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                            Weekly Dining Matrix
                        </h2>
                        <p className="text-[11px] text-gray-500">
                            Daily meal menus and service hours
                        </p>
                    </div>
                </div>

                {loading ? (
                    <HostelLoadingState message="Loading weekly dining menu..." />
                ) : error ? (
                    <HostelErrorState message={error} onRetry={() => fetchMenu(true)} />
                ) : menu.length === 0 ? (
                    <HostelEmptyState
                        icon={<FaUtensils className="mx-auto text-3xl text-gray-300 mb-2" />}
                        title="No mess menu published"
                        message="The Administrative Officer has not published the weekly mess menu yet."
                    />
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse min-w-[760px]">
                            <thead>
                                <tr className="bg-gray-50/70 text-gray-600 font-semibold border-b border-gray-200">
                                    <th className="py-2.5 px-3 w-32">Meal &amp; Hours</th>
                                    {DAYS.map(d => (
                                        <th key={d} className="py-2.5 px-3 text-center">
                                            {d}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {MEALS.map(meal => (
                                    <tr key={meal} className="hover:bg-gray-50/50">
                                        <td className="py-3 px-3 bg-gray-50/50 border-r border-gray-200 align-top">
                                            <div className="font-bold text-gray-900 flex items-center gap-1.5">
                                                <FaUtensils className="text-blue-600 text-[10px]" />
                                                <span>{meal}</span>
                                            </div>
                                            <div className="text-[10px] text-gray-400 mt-1 flex items-center gap-1">
                                                <FaClock className="text-[9px]" />
                                                <span>{MEAL_TIMINGS[meal]}</span>
                                            </div>
                                        </td>
                                        {DAYS.map((day, di) => {
                                            const entry = entryFor(di, meal);
                                            const items = entry?.items || [];
                                            return (
                                                <td key={day} className="py-2.5 px-2.5 align-top border-r border-gray-100 last:border-r-0 text-center">
                                                    {items.length > 0 ? (
                                                        <div className="space-y-1">
                                                            <div className="font-semibold text-gray-800 text-[11px] leading-tight">
                                                                {items.join(', ')}
                                                            </div>
                                                            {entry.specialNote && (
                                                                <span className="inline-block text-[9px] font-bold text-amber-700 bg-amber-50 px-1 py-0.2 rounded border border-amber-200">
                                                                    {entry.specialNote}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-[11px] text-gray-300 font-normal">
                                                            Standard Menu
                                                        </span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MessMenu;