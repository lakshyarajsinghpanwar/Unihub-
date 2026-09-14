import React from 'react';
import {
    FaUniversity, FaBuilding, FaGraduationCap, FaBookOpen,
    FaCalendarAlt, FaBed, FaBus, FaTag, FaMoneyBillWave
} from 'react-icons/fa';

/**
 * Curated, low-saturation, professional university ERP color palette for Academic Calendar.
 * Uses light pastel backgrounds with dark readable text and subtle borders.
 */
export const CATEGORY_STYLES = {
    University: {
        label: 'University',
        bg: 'bg-blue-50/80',
        text: 'text-blue-900',
        border: 'border-blue-200',
        borderLeft: 'border-l-blue-600',
        dot: 'bg-blue-600',
        pill: 'bg-blue-50 text-blue-800 border-blue-200',
        hex: '#2563eb',
        lightHex: '#eff6ff',
        textHex: '#1e40af',
        icon: <FaUniversity />
    },
    Department: {
        label: 'Department',
        bg: 'bg-indigo-50/80',
        text: 'text-indigo-900',
        border: 'border-indigo-200',
        borderLeft: 'border-l-indigo-600',
        dot: 'bg-indigo-600',
        pill: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        hex: '#4f46e5',
        lightHex: '#eef2ff',
        textHex: '#3730a3',
        icon: <FaBuilding />
    },
    Examination: {
        label: 'Exam',
        bg: 'bg-rose-50/80',
        text: 'text-rose-900',
        border: 'border-rose-200',
        borderLeft: 'border-l-rose-600',
        dot: 'bg-rose-600',
        pill: 'bg-rose-50 text-rose-800 border-rose-200',
        hex: '#e11d48',
        lightHex: '#fff1f2',
        textHex: '#9f1239',
        icon: <FaGraduationCap />
    },
    Faculty: {
        label: 'Faculty',
        bg: 'bg-emerald-50/80',
        text: 'text-emerald-900',
        border: 'border-emerald-200',
        borderLeft: 'border-l-emerald-600',
        dot: 'bg-emerald-600',
        pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        hex: '#059669',
        lightHex: '#ecfdf5',
        textHex: '#065f46',
        icon: <FaBookOpen />
    },
    Assignment: {
        label: 'Assignment',
        bg: 'bg-purple-50/80',
        text: 'text-purple-900',
        border: 'border-purple-200',
        borderLeft: 'border-l-purple-600',
        dot: 'bg-purple-600',
        pill: 'bg-purple-50 text-purple-800 border-purple-200',
        hex: '#7c3aed',
        lightHex: '#f5f3ff',
        textHex: '#5b21b6',
        icon: <FaBookOpen />
    },
    Placement: {
        label: 'Placement',
        bg: 'bg-orange-50/80',
        text: 'text-orange-900',
        border: 'border-orange-200',
        borderLeft: 'border-l-orange-500',
        dot: 'bg-orange-500',
        pill: 'bg-orange-50 text-orange-800 border-orange-200',
        hex: '#ea580c',
        lightHex: '#fff7ed',
        textHex: '#9a3412',
        icon: <FaBuilding />
    },
    Holiday: {
        label: 'Holiday',
        bg: 'bg-amber-50/80',
        text: 'text-amber-900',
        border: 'border-amber-200',
        borderLeft: 'border-l-amber-500',
        dot: 'bg-amber-500',
        pill: 'bg-amber-50 text-amber-800 border-amber-200',
        hex: '#d97706',
        lightHex: '#fffbeb',
        textHex: '#92400e',
        icon: <FaCalendarAlt />
    },
    Hostel: {
        label: 'Hostel',
        bg: 'bg-pink-50/80',
        text: 'text-pink-900',
        border: 'border-pink-200',
        borderLeft: 'border-l-pink-500',
        dot: 'bg-pink-500',
        pill: 'bg-pink-50 text-pink-800 border-pink-200',
        hex: '#db2777',
        lightHex: '#fdf2f8',
        textHex: '#9d174d',
        icon: <FaBed />
    },
    Transport: {
        label: 'Transport',
        bg: 'bg-violet-50/80',
        text: 'text-violet-900',
        border: 'border-violet-200',
        borderLeft: 'border-l-violet-600',
        dot: 'bg-violet-600',
        pill: 'bg-violet-50 text-violet-800 border-violet-200',
        hex: '#7c3aed',
        lightHex: '#ede9fe',
        textHex: '#4338ca',
        icon: <FaBus />
    },
    Library: {
        label: 'Library',
        bg: 'bg-teal-50/80',
        text: 'text-teal-900',
        border: 'border-teal-200',
        borderLeft: 'border-l-teal-600',
        dot: 'bg-teal-600',
        pill: 'bg-teal-50 text-teal-800 border-teal-200',
        hex: '#0d9488',
        lightHex: '#f0fdfa',
        textHex: '#115e59',
        icon: <FaBookOpen />
    },
    Finance: {
        label: 'Finance',
        bg: 'bg-cyan-50/80',
        text: 'text-cyan-900',
        border: 'border-cyan-200',
        borderLeft: 'border-l-cyan-600',
        dot: 'bg-cyan-600',
        pill: 'bg-cyan-50 text-cyan-800 border-cyan-200',
        hex: '#0891b2',
        lightHex: '#ecfeff',
        textHex: '#155e75',
        icon: <FaMoneyBillWave />
    },
    Other: {
        label: 'Other',
        bg: 'bg-slate-100/80',
        text: 'text-slate-800',
        border: 'border-slate-200',
        borderLeft: 'border-l-slate-400',
        dot: 'bg-slate-500',
        pill: 'bg-slate-100 text-slate-700 border-slate-200',
        hex: '#64748b',
        lightHex: '#f8fafc',
        textHex: '#334155',
        icon: <FaTag />
    }
};

export function getCategoryStyle(category = '') {
    return CATEGORY_STYLES[category] || CATEGORY_STYLES.Other;
}

export const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function daysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

export function firstDayOf(year, month) {
    return new Date(year, month, 1).getDay();
}

export function sameDay(d1, d2) {
    if (!d1 || !d2) return false;
    const a = new Date(d1);
    const b = new Date(d2);
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

export function isToday(d) {
    return sameDay(d, new Date());
}

export function daysUntil(date) {
    if (!date) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(date);
    target.setHours(0, 0, 0, 0);
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}
