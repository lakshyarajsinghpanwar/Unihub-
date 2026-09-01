import React from 'react';
import useAuth from '../../hooks/useAuth';
import RegistrarCalendar from './RegistrarCalendar';
import StaffPositionCalendar from './StaffPositionCalendar';
import StudentCalendar from './StudentCalendar';

export default function StaffCalendarRouter() {
    const { user } = useAuth();
    const position = user?.staffPosition;

    if (position === 'Registrar') {
        return <RegistrarCalendar />;
    }
    // Administrative Officer & Security Officer: read-only view of the official published Academic Calendar
    if (position === 'Administrative Officer' || position === 'Security Officer') {
        return <StudentCalendar />;
    }
    // Other positions: Examination Officer, Placement Officer, Hostel Warden, Transport Manager, Librarian
    return <StaffPositionCalendar />;
}
