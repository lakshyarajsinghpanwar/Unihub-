import React from 'react';
import useAuth from '../../hooks/useAuth';
import FacultyCalendarPage from './FacultyCalendarPage';
import HODCalendar from './HODCalendar';
import DeanCalendar from './DeanCalendar';

export default function FacultyCalendarRouter() {
    const { user } = useAuth();
    const position = user?.facultyPosition;

    if (position === 'Dean') {
        return <DeanCalendar />;
    }
    if (position === 'HOD') {
        return <HODCalendar />;
    }
    // All other teaching positions (Professor, Associate Professor, Assistant Professor, Lecturer, Lab Instructor, Teaching Assistant)
    return <FacultyCalendarPage />;
}
