import React from 'react';
import useAuth from '../../hooks/useAuth';
import RegistrarCalendar from './RegistrarCalendar';
import StaffPositionCalendar from './StaffPositionCalendar';

export default function StaffCalendarRouter() {
    const { user } = useAuth();
    const position = user?.staffPosition;

    if (position === 'Registrar') {
        return <RegistrarCalendar />;
    }
    // Other positions: Examination Officer, Placement Officer, Hostel Warden, Transport Manager, Librarian
    return <StaffPositionCalendar />;
}
