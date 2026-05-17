import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaUsers, FaSearch, FaFilter, FaFileCsv, FaFileExcel, FaEye, FaTimes } from 'react-icons/fa';
import { toast } from 'react-toastify';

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
    const subjects = [...new Set(assignments.map(a => a.subject))].sort();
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
            a.subject === selectedSubject && 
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
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
                        <div className="bg-teal-600 px-6 py-4 flex items-center justify-between text-white">
                            <h2 className="text-xl font-bold">Student Profile</h2>
                            <button onClick={() => setShowModal(false)} className="hover:rotate-90 transition-transform duration-200">
                                <FaTimes size={24} />
                            </button>
                        </div>
                        <div className="p-8 max-h-[80vh] overflow-y-auto">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Full Name</label>
                                    <p className="text-lg font-bold text-gray-900 border-b border-gray-50 pb-2">{selectedStudent.name}</p>
                                </div>
                                <div>
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Enrollment Number</label>
                                    <p className="text-lg font-bold text-gray-900 border-b border-gray-50 pb-2">{selectedStudent.enrollmentNo}</p>
                                </div>
                                <div>
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Roll Number</label>
                                    <p className="text-lg font-bold text-gray-900 border-b border-gray-50 pb-2">{selectedStudent.rollNumber || 'N/A'}</p>
                                </div>
                                <div>
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Division & Semester</label>
                                    <p className="text-lg font-bold text-gray-900 border-b border-gray-50 pb-2">{selectedStudent.division} | Sem {selectedStudent.semester}</p>
                                </div>
                                <div>
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Department</label>
                                    <p className="text-lg font-bold text-gray-900 border-b border-gray-50 pb-2">{selectedStudent.department}</p>
                                </div>
                                <div>
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Course & Program</label>
                                    <p className="text-lg font-bold text-gray-900 border-b border-gray-50 pb-2">{selectedStudent.course} ({selectedStudent.programs})</p>
                                </div>
                                <div>
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">University Email</label>
                                    <p className="text-lg font-bold text-gray-900 border-b border-gray-50 pb-2">{selectedStudent.email}</p>
                                </div>
                                <div>
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Phone Number</label>
                                    <p className="text-lg font-bold text-gray-900 border-b border-gray-50 pb-2">{selectedStudent.phoneNumber || 'N/A'}</p>
                                </div>
                                <div className="md:col-span-2">
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Address</label>
                                    <p className="text-gray-700 mt-1 leading-relaxed">
                                        {selectedStudent.currentAddress || 'Address not listed'}
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div className="bg-gray-50 px-8 py-4 flex justify-end">
                            <button 
                                onClick={() => setShowModal(false)}
                                className="bg-gray-200 text-gray-700 px-6 py-2 rounded-xl font-bold hover:bg-gray-300 transition"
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
