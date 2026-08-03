import {
    FaChalkboardTeacher, FaUserCheck, FaBullhorn, FaCalendarAlt, FaChartLine,
    FaClipboardCheck, FaUsers, FaFileAlt, FaBook, FaTasks, FaUserGraduate,
    FaChartBar, FaUserEdit, FaFlask, FaLaptopCode, FaProjectDiagram, FaUserFriends,
    FaUniversity, FaCalendarCheck, FaGavel, FaUserTie, FaCommentDots, FaPoll
} from 'react-icons/fa';

export const FACULTY_MASTER_FEATURES = {
    "MyClasses": { name: 'Upload Materials', path: '/faculty/classes', icon: <FaChalkboardTeacher />, color: 'purple', description: 'Manage Syllabus & Notes' },
    "Attendance": { name: 'Attendance Management', path: '/faculty/attendance', icon: <FaUserCheck />, color: 'blue', description: 'Track Student Presence' },
    "Broadcast": { name: 'Broadcast Notifications', path: '/faculty/announcements', icon: <FaBullhorn />, color: 'yellow', description: 'Send Alerts to Students' },
    "StudentList": { name: 'Student List', path: '/faculty/students', icon: <FaUsers />, color: 'teal', description: 'View Class Students' },
    "Timetable": { name: 'My Timetable', path: '/faculty/my-timetable', icon: <FaCalendarAlt />, color: 'orange', description: 'Weekly Schedule' },
    "Assignments": { name: 'Assignment Management', path: '/faculty/assignments', icon: <FaFileAlt />, color: 'green', description: 'Assessments & Tasks' },
    "StudentProgress": { name: 'Student Progress', path: '/faculty/progress', icon: <FaChartLine />, color: 'emerald', description: 'Monitor Performance' },
    "Reports": { name: 'Academic Reports', path: '/faculty/reports', icon: <FaChartBar />, color: 'indigo', description: 'Class Level Reports' },
    "LabSchedule": { name: 'Lab Schedule', path: '/faculty/lab-schedule', icon: <FaCalendarAlt />, color: 'pink', description: 'Manage Lab Sessions' },
    "Research": { name: 'Research Mgmt', path: '/faculty/research', icon: <FaFlask />, color: 'cyan', description: 'Publication Tracking' },
    "Mentorship": { name: 'Student Mentorship', path: '/faculty/mentorship', icon: <FaUserFriends />, color: 'pink', description: 'Mentee List' },
    "FacultyList": { name: 'Faculty List', path: '/faculty/faculty-list', icon: <FaUserTie />, color: 'indigo', description: 'Dept Faculty' },
    "DeptTimetable": { name: 'Dept Timetable (Manual)', path: '/faculty/dept-timetable', icon: <FaCalendarAlt />, color: 'orange', description: 'Manual Schedule Entry' },
    "TimetableManagement": { name: 'Timetable Management', path: '/faculty/timetable-management', icon: <FaCalendarCheck />, color: 'indigo', description: 'Auto-Generate & Manage' },
    "DeanApprovals": { name: 'Timetable Approvals', path: '/faculty/dean-approvals', icon: <FaGavel />, color: 'purple', description: 'Review & Approve HOD Timetables' },
    "Workload": { name: 'Faculty Workload', path: '/faculty/workload', icon: <FaChartLine />, color: 'blue', description: 'Workload Overview' },
    "Allocation": { name: 'Course Allocation', path: '/faculty/allocation', icon: <FaProjectDiagram />, color: 'indigo', description: 'Course Setting' },
    "Calendar": { name: 'Academic Calendar', path: '/faculty/calendar', icon: <FaUniversity />, color: 'indigo', description: 'Uni Calendar Mgmt' },
    "DepartmentReports": { name: 'Dept Reports', path: '/faculty/dept-reports', icon: <FaChartBar />, color: 'emerald', description: 'All Dept Reports' },
    "UniversityReports": { name: 'Uni Performance', path: '/faculty/uni-stats', icon: <FaChartLine />, color: 'blue', description: 'University Analytics' },
    "FacultyPerformance": { name: 'Faculty Performance', path: '/faculty/faculty-performance', icon: <FaChartBar />, color: 'orange', description: 'Faculty Assessment' },
    "Approvals": { name: 'Curriculum Approval', path: '/faculty/approvals', icon: <FaGavel />, color: 'red', description: 'Program Management' },
    "FacultyFeedback": { name: 'Faculty Feedback', path: '/faculty/feedback', icon: <FaCommentDots />, color: 'blue', description: 'View student feedback' },
    "FeedbackAnalytics": { name: 'Feedback Analytics', path: '/faculty/feedback-analytics', icon: <FaPoll />, color: 'indigo', description: 'Full feedback reports' },
    "ExamSchedule": { name: 'Exam Schedule', path: '/faculty/exam-schedule', icon: <FaClipboardCheck />, color: 'emerald', description: 'View Exam Timetables' },
    "StudentComplaints": { name: 'Student Complaints', path: '/faculty/complaints', icon: <FaClipboardCheck />, color: 'red', description: 'Resolve Student Issues' }
};

export const FACULTY_POSITION_MAP = {
    "Teaching Assistant": ["MyClasses", "Attendance", "Assignments", "StudentList", "Timetable", "FacultyFeedback", "StudentProgress", "Calendar", "ExamSchedule"],
    "Lecturer": ["MyClasses", "Attendance", "Broadcast", "StudentList", "Timetable", "Assignments", "FacultyFeedback", "StudentProgress", "Calendar", "ExamSchedule"],
    "Assistant Professor": ["MyClasses", "Attendance", "Broadcast", "Assignments", "StudentProgress", "StudentList", "Timetable", "FacultyFeedback", "Calendar", "ExamSchedule"],
    "Associate Professor": ["MyClasses", "Attendance", "Broadcast", "Assignments", "StudentProgress", "Reports", "StudentList", "Timetable", "FacultyFeedback", "Calendar", "ExamSchedule"],
    "Professor": ["MyClasses", "Attendance", "Broadcast", "Assignments", "Reports", "Research", "Mentorship", "StudentList", "Timetable", "FacultyFeedback", "StudentProgress", "Calendar", "ExamSchedule"],
    "Lab Instructor": ["MyClasses", "Attendance", "Broadcast", "LabSchedule", "Assignments", "StudentList", "Timetable", "FacultyFeedback", "StudentProgress", "Calendar", "ExamSchedule"],
    "HOD": ["FacultyList", "TimetableManagement", "Reports", "Workload", "Allocation", "FacultyFeedback", "FeedbackAnalytics", "StudentComplaints", "Calendar", "ExamSchedule"],
    "Dean": ["DeanApprovals", "Calendar", "DepartmentReports", "UniversityReports", "FacultyPerformance", "Approvals", "FacultyFeedback", "FeedbackAnalytics", "ExamSchedule"]
};

export const getFacultyFeatures = (position) => {
    const featureKeys = FACULTY_POSITION_MAP[position] || [];
    return featureKeys.map(key => FACULTY_MASTER_FEATURES[key]).filter(Boolean);
};

// Also export for backward compatibility if needed elsewhere
export const FACULTY_FEATURES = FACULTY_POSITION_MAP;
