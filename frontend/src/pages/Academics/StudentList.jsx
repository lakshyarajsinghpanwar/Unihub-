import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaUsers, FaSearch, FaFilter, FaFileCsv, FaEye, FaTimes, FaEnvelope, FaPhone, FaMapMarkerAlt, FaGraduationCap, FaIdCard, FaUniversity } from 'react-icons/fa';
import { toast } from 'react-toastify';

const normalizeSubject = (subject) => (subject || '').replace(/\s*\(cont\.\)\s*$/i, '').trim();

const StudentList = () => {
    const [students, setStudents] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDivision, setSelectedDivision] = useState('');
    const [selectedSubject, setSelectedSubject] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [showModal, setShowModal] = useState(false);

    useEffect(() => {
        const fetchStudents = async () => {
            try {
                const res = await axios.get('http://localhost:5001/api/academic/faculty/students', {
                    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
                });
                setStudents(res.data.students);
                setAssignments(res.data.assignments);
                setLoading(false);
            } catch (error) {
                console.error('Failed to fetch students', error);
                toast.error('Failed to load student list');
                setLoading(false);
            }
        };

        fetchStudents();
    }, []);

    // Extract unique filter options from assignments
    const divisions = [...new Set(assignments.map(a => a.division))].sort();
    const subjects = [...new Set(assignments.map(a => normalizeSubject(a.subject)).filter(Boolean))].sort();
    const semesters = [...new Set(assignments.map(a => a.semester))].sort((a, b) => a - b);

    // Filter logic
    const filteredStudents = students.filter(student => {
        const matchesSearch = 
            student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            student.rollNumber?.toString().includes(searchTerm) ||
            student.enrollmentNo?.toLowerCase().includes(searchTerm.toLowerCase());
        
        const matchesDivision = !selectedDivision || student.division === selectedDivision;
        const matchesSemester = !selectedSemester || student.semester === parseInt(selectedSemester);
        
        // Subject filter: find if the student is in a division that the faculty teaches for that subject
        const matchesSubject = !selectedSubject || assignments.some(a => 
            normalizeSubject(a.subject) === selectedSubject && 
            a.division === student.division && 
            a.semester === student.semester
        );

        return matchesSearch && matchesDivision && matchesSemester && matchesSubject;
    });

    const exportToCSV = () => {
        if (filteredStudents.length === 0) {
            toast.warning('No data to export');
            return;
        }

        const headers = ['Roll Number', 'Enrollment Number', 'Name', 'Division', 'Department', 'Semester', 'Program', 'Course', 'Email', 'Phone'];
        const rows = filteredStudents.map(s => [
            s.rollNumber,
            s.enrollmentNo,
            s.name,
            s.division,
            s.department,
            s.semester,
            s.programs,
            s.course,
            s.email,
            s.phoneNumber
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(cell => `"${cell || ''}"`).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `StudentList_${new Date().toLocaleDateString()}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleViewProfile = (student) => {
        setSelectedStudent(student);
        setShowModal(true);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-500"></div>
            </div>
        );
    }

    return (
        <div className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
                        <FaUsers className="text-teal-600" />
                        Student List
                    </h1>
                    <p className="text-gray-500 mt-1">View and manage students assigned to your classes</p>
                </div>
                <div className="flex gap-2">
                    <button 
                        onClick={exportToCSV}
                        className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition shadow-md"
                    >
                        <FaFileCsv /> Export CSV
                    </button>
                    {/* Excel export would require xlsx library, so we stick to CSV/Excel compatible format */}
                </div>
            </div>

            {/* Filters & Search */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-8">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="relative">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input 
                            type="text" 
                            placeholder="Search name, roll or enrollment..." 
                            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none transition"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    
                    <div className="relative">
                        <FaFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <select 
                            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none appearance-none bg-white transition"
                            value={selectedDivision}
                            onChange={(e) => setSelectedDivision(e.target.value)}
                        >
                            <option value="">All Divisions</option>
                            {divisions.map(div => <option key={div} value={div}>{div}</option>)}
                        </select>
                    </div>

                    <div className="relative">
                        <FaFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <select 
                            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none appearance-none bg-white transition"
                            value={selectedSubject}
                            onChange={(e) => setSelectedSubject(e.target.value)}
                        >
                            <option value="">All Subjects</option>
                            {subjects.map(sub => <option key={sub} value={sub}>{sub}</option>)}
                        </select>
                    </div>

                    <div className="relative">
                        <FaFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <select 
                            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-teal-500 outline-none appearance-none bg-white transition"
                            value={selectedSemester}
                            onChange={(e) => setSelectedSemester(e.target.value)}
                        >
                            <option value="">All Semesters</option>
                            {semesters.map(sem => <option key={sem} value={sem}>Sem {sem}</option>)}
                        </select>
                    </div>
                </div>
            </div>

            {/* Student Table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 border-b border-gray-100">
                            <tr>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Roll No</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Enrollment No</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Name</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Division</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest">Semester</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-widest text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {filteredStudents.length > 0 ? (
                                filteredStudents.map((student) => (
                                    <tr key={student._id} className="hover:bg-teal-50/30 transition-colors">
                                        <td className="px-6 py-4 font-semibold text-gray-700">{student.rollNumber || 'N/A'}</td>
                                        <td className="px-6 py-4 text-gray-600">{student.enrollmentNo || 'N/A'}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col">
                                                <span className="font-bold text-gray-900">{student.name}</span>
                                                <span className="text-xs text-gray-400">{student.email}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="px-2 py-1 bg-teal-100 text-teal-700 rounded-md text-xs font-bold">
                                                {student.division}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600">Sem {student.semester}</td>
                                        <td className="px-6 py-4 text-center">
                                            <button 
                                                onClick={() => handleViewProfile(student)}
                                                className="p-2 text-teal-600 hover:bg-teal-100 rounded-full transition"
                                                title="View Profile"
                                            >
                                                <FaEye size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="6" className="px-6 py-12 text-center text-gray-400 italic">
                                        No students found matching the criteria.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Profile Modal */}
            {showModal && selectedStudent && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl">
                        {/* Header */}
                        <div className="relative bg-gradient-to-br from-teal-600 via-teal-500 to-emerald-500 px-8 pt-8 pb-10">
                            <button
                                onClick={() => setShowModal(false)}
                                className="absolute top-5 right-5 w-9 h-9 flex items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition"
                            >
                                <FaTimes size={16} />
                            </button>
                            <div className="flex items-center gap-5">
                                <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-white text-2xl font-black shadow-lg border border-white/30">
                                    {selectedStudent.name?.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()}
                                </div>
                                <div>
                                    <h2 className="text-2xl font-black text-white">{selectedStudent.name}</h2>
                                    <p className="text-teal-100 text-sm font-semibold mt-1">{selectedStudent.enrollmentNo}</p>
                                    <div className="flex flex-wrap gap-2 mt-3">
                                        <span className="px-3 py-1 bg-white/20 text-white rounded-full text-xs font-bold backdrop-blur">
                                            {selectedStudent.division}
                                        </span>
                                        <span className="px-3 py-1 bg-white/20 text-white rounded-full text-xs font-bold backdrop-blur">
                                            Semester {selectedStudent.semester}
                                        </span>
                                        <span className="px-3 py-1 bg-white/20 text-white rounded-full text-xs font-bold backdrop-blur">
                                            Roll {selectedStudent.rollNumber || 'N/A'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="px-8 pt-6 pb-8 max-h-[70vh] overflow-y-auto space-y-5">
                            {/* Academic Info Card */}
                            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
                                <div className="flex items-center gap-2 mb-5">
                                    <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center">
                                        <FaGraduationCap className="text-teal-600" size={14} />
                                    </div>
                                    <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest">Academic Details</h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl">
                                        <FaUniversity className="text-teal-500 mt-0.5 flex-shrink-0" />
                                        <div>
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Department</p>
                                            <p className="text-sm font-bold text-gray-900 mt-1">{selectedStudent.department}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl">
                                        <FaIdCard className="text-teal-500 mt-0.5 flex-shrink-0" />
                                        <div>
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Course & Program</p>
                                            <p className="text-sm font-bold text-gray-900 mt-1">{selectedStudent.course} · {selectedStudent.programs}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Contact Info Card */}
                            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
                                <div className="flex items-center gap-2 mb-5">
                                    <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center">
                                        <FaEnvelope className="text-teal-600" size={14} />
                                    </div>
                                    <h3 className="text-sm font-black text-gray-800 uppercase tracking-widest">Contact Information</h3>
                                </div>
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                                        <FaEnvelope className="text-teal-500 flex-shrink-0" />
                                        <div>
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">University Email</p>
                                            <p className="text-sm font-bold text-gray-900 mt-1">{selectedStudent.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                                        <FaPhone className="text-teal-500 flex-shrink-0" />
                                        <div>
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Phone Number</p>
                                            <p className="text-sm font-bold text-gray-900 mt-1">{selectedStudent.phoneNumber || 'Not provided'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3 p-4 bg-gray-50 rounded-xl">
                                        <FaMapMarkerAlt className="text-teal-500 mt-0.5 flex-shrink-0" />
                                        <div>
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Address</p>
                                            <p className="text-sm font-medium text-gray-700 mt-1 leading-relaxed">
                                                {selectedStudent.currentAddress || 'Address not listed'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="px-8 py-5 border-t border-gray-100 flex justify-end bg-gray-50/50">
                            <button
                                onClick={() => setShowModal(false)}
                                className="px-8 py-2.5 bg-teal-600 text-white rounded-xl font-bold hover:bg-teal-700 transition shadow-md shadow-teal-500/20"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudentList;
