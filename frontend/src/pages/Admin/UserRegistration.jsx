import { useState } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useNavigate } from 'react-router-dom';

const UserRegistration = () => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        // Basic Info
        name: '',
        email: '', // University email
        personalEmail: '',
        password: '',
        role: 'student',
        phoneNumber: '',
        dob: '',
        gender: '',
        bloodGroup: '',

        // Address
        currentAddress: '',
        permanentAddress: '',
        city: '',
        state: '',
        pincode: '',

        // Student fields
        enrollmentNo: '',
        department: '',
        course: '',
        semester: '',
        year: '',
        division: '',
        fatherName: '',
        motherName: '',
        parentPhoneNumber: '',
        emergencyContact: '',
        isHostelite: false,
        hostelBlock: '',
        roomNumber: '',

        // Faculty fields
        divisions: [],
        facultyPosition: '',
        subjects: [],
        qualification: '',
        experience: '',
        specialization: '',
        joiningDate: '',

        // Staff fields
        staffPosition: '',
        staffDepartment: '',
        staffType: ''
    });
    const [loading, setLoading] = useState(false);

    const departments = [
        { name: 'Computer Science Engineering', code: 'CSE' },
        { name: 'Artificial Intelligence', code: 'AI' },
        { name: 'Machine Learning', code: 'ML' },
        { name: 'Data Science', code: 'DS' },
        { name: 'Information Technology', code: 'IT' },
        { name: 'Electronics Engineering', code: 'ECE' },
        { name: 'Mechanical Engineering', code: 'ME' },
        { name: 'Civil Engineering', code: 'CE' }
    ];

    const facultyPositions = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'Visiting Faculty'];
    const courses = ['B.Tech', 'M.Tech', 'BCA', 'MCA', 'B.Sc', 'M.Sc', 'Diploma'];
    const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    const staffTypes = ['Administrative', 'Technical', 'Support', 'Maintenance', 'Security', 'Other'];

    const subjectsByDepartment = {
        'Computer Science Engineering': {
            1: ['Programming Fundamentals', 'Mathematics I', 'Physics', 'English Communication'],
            2: ['Data Structures', 'Mathematics II', 'Digital Electronics', 'Environmental Science'],
            3: ['Object Oriented Programming', 'Database Management Systems', 'Computer Organization', 'Discrete Mathematics'],
            4: ['Operating Systems', 'Computer Networks', 'Software Engineering', 'Theory of Computation'],
            5: ['Design and Analysis of Algorithms', 'Web Technologies', 'Compiler Design', 'Artificial Intelligence'],
            6: ['Machine Learning', 'Cloud Computing', 'Information Security', 'Mobile Application Development'],
            7: ['Big Data Analytics', 'Internet of Things', 'Blockchain Technology', 'Natural Language Processing'],
            8: ['Deep Learning', 'Distributed Systems', 'Cyber Security', 'Project Work']
        },
        'Artificial Intelligence': {
            1: ['Programming Fundamentals', 'Mathematics I', 'Physics', 'English Communication'],
            2: ['Data Structures', 'Mathematics II', 'Statistics', 'Linear Algebra'],
            3: ['Object Oriented Programming', 'Database Management Systems', 'Probability Theory', 'Discrete Mathematics'],
            4: ['Machine Learning Fundamentals', 'Computer Vision', 'Neural Networks', 'Data Mining'],
            5: ['Deep Learning', 'Natural Language Processing', 'Reinforcement Learning', 'AI Ethics'],
            6: ['Advanced Machine Learning', 'Computer Vision Applications', 'Speech Recognition', 'Expert Systems'],
            7: ['Generative AI', 'AI for Robotics', 'Cognitive Computing', 'AI Project I'],
            8: ['Advanced Deep Learning', 'AI Research Methods', 'Industry Applications', 'AI Project II']
        },
        'Machine Learning': {
            1: ['Programming Fundamentals', 'Mathematics I', 'Physics', 'English Communication'],
            2: ['Data Structures', 'Mathematics II', 'Statistics', 'Linear Algebra'],
            3: ['Python Programming', 'Database Management Systems', 'Probability Theory', 'Algorithms'],
            4: ['Machine Learning Basics', 'Data Preprocessing', 'Feature Engineering', 'Model Evaluation'],
            5: ['Supervised Learning', 'Unsupervised Learning', 'Deep Learning', 'Time Series Analysis'],
            6: ['Neural Networks', 'Computer Vision', 'Natural Language Processing', 'Reinforcement Learning'],
            7: ['Advanced ML Algorithms', 'MLOps', 'Model Deployment', 'ML Project I'],
            8: ['Ensemble Methods', 'AutoML', 'ML Research', 'ML Project II']
        },
        'Data Science': {
            1: ['Programming Fundamentals', 'Mathematics I', 'Physics', 'English Communication'],
            2: ['Data Structures', 'Mathematics II', 'Statistics', 'Business Analytics'],
            3: ['Python for Data Science', 'Database Management Systems', 'Data Visualization', 'Probability'],
            4: ['Statistical Analysis', 'Data Mining', 'Big Data Fundamentals', 'R Programming'],
            5: ['Machine Learning', 'Data Warehousing', 'Predictive Analytics', 'Text Analytics'],
            6: ['Deep Learning', 'Big Data Analytics', 'Cloud Computing', 'Business Intelligence'],
            7: ['Advanced Analytics', 'Data Engineering', 'Real-time Analytics', 'DS Project I'],
            8: ['AI for Data Science', 'Data Ethics', 'Industry Applications', 'DS Project II']
        },
        'Information Technology': {
            1: ['Programming Fundamentals', 'Mathematics I', 'Physics', 'English Communication'],
            2: ['Data Structures', 'Mathematics II', 'Digital Electronics', 'Environmental Science'],
            3: ['Object Oriented Programming', 'Database Management Systems', 'Computer Networks', 'Web Development'],
            4: ['Operating Systems', 'Software Engineering', 'System Administration', 'Network Security'],
            5: ['Cloud Computing', 'Mobile App Development', 'DevOps', 'IT Service Management'],
            6: ['Cybersecurity', 'Virtualization', 'Enterprise Architecture', 'IT Project Management'],
            7: ['Advanced Networking', 'IT Infrastructure', 'Emerging Technologies', 'IT Project I'],
            8: ['IT Governance', 'Business Continuity', 'IT Strategy', 'IT Project II']
        },
        'Electronics Engineering': {
            1: ['Engineering Mathematics I', 'Physics', 'Basic Electronics', 'Engineering Drawing'],
            2: ['Engineering Mathematics II', 'Circuit Theory', 'Electronic Devices', 'Signals and Systems'],
            3: ['Analog Electronics', 'Digital Electronics', 'Electromagnetic Theory', 'Network Analysis'],
            4: ['Microprocessors', 'Control Systems', 'Communication Systems', 'Power Electronics'],
            5: ['VLSI Design', 'Embedded Systems', 'Digital Signal Processing', 'Antenna Theory'],
            6: ['Wireless Communication', 'Optical Communication', 'Microwave Engineering', 'IoT Systems'],
            7: ['Advanced Communication', 'Robotics', 'Nanoelectronics', 'ECE Project I'],
            8: ['FPGA Design', 'Satellite Communication', 'Industry Applications', 'ECE Project II']
        },
        'Mechanical Engineering': {
            1: ['Engineering Mathematics I', 'Physics', 'Engineering Mechanics', 'Engineering Drawing'],
            2: ['Engineering Mathematics II', 'Thermodynamics', 'Material Science', 'Manufacturing Processes'],
            3: ['Strength of Materials', 'Fluid Mechanics', 'Machine Drawing', 'Kinematics of Machines'],
            4: ['Heat Transfer', 'Dynamics of Machines', 'Manufacturing Technology', 'Design of Machine Elements'],
            5: ['Automobile Engineering', 'Refrigeration and Air Conditioning', 'CAD/CAM', 'Industrial Engineering'],
            6: ['Finite Element Analysis', 'Robotics', 'Mechatronics', 'Power Plant Engineering'],
            7: ['Advanced Manufacturing', 'Renewable Energy', 'Computational Fluid Dynamics', 'ME Project I'],
            8: ['Product Design', 'Automation', 'Industry 4.0', 'ME Project II']
        },
        'Civil Engineering': {
            1: ['Engineering Mathematics I', 'Physics', 'Engineering Mechanics', 'Engineering Drawing'],
            2: ['Engineering Mathematics II', 'Building Materials', 'Surveying', 'Strength of Materials'],
            3: ['Structural Analysis', 'Fluid Mechanics', 'Geotechnical Engineering', 'Construction Technology'],
            4: ['Concrete Technology', 'Steel Structures', 'Water Resources Engineering', 'Transportation Engineering'],
            5: ['Design of Concrete Structures', 'Foundation Engineering', 'Environmental Engineering', 'Estimation and Costing'],
            6: ['Advanced Structural Design', 'Highway Engineering', 'Earthquake Engineering', 'Project Management'],
            7: ['Bridge Engineering', 'Urban Planning', 'Construction Equipment', 'CE Project I'],
            8: ['Sustainable Construction', 'Smart Cities', 'Advanced Geotechnics', 'CE Project II']
        }
    };

    const generateDivisions = () => {
        if (!formData.department) return [];
        const dept = departments.find(d => d.name === formData.department);
        if (!dept) return [];
        const divisions = [];
        for (let semester = 1; semester <= 8; semester++) {
            for (let division = 1; division <= 10; division++) {
                divisions.push(`${semester}${dept.code}${division}`);
            }
        }
        return divisions;
    };

    const toggleDivision = (division) => {
        setFormData(prev => ({
            ...prev,
            divisions: prev.divisions.includes(division)
                ? prev.divisions.filter(d => d !== division)
                : [...prev.divisions, division]
        }));
    };

    const toggleSubject = (subject) => {
        setFormData(prev => ({
            ...prev,
            subjects: prev.subjects.includes(subject)
                ? prev.subjects.filter(s => s !== subject)
                : [...prev.subjects, subject]
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            const token = localStorage.getItem('token');
            const dataToSend = { ...formData };

            // Clean up data based on role
            if (formData.role === 'student') {
                delete dataToSend.divisions;
                delete dataToSend.facultyPosition;
                delete dataToSend.subjects;
                delete dataToSend.qualification;
                delete dataToSend.experience;
                delete dataToSend.specialization;
                delete dataToSend.joiningDate;
                delete dataToSend.staffPosition;
                delete dataToSend.staffDepartment;
                delete dataToSend.staffType;
            } else if (formData.role === 'faculty') {
                delete dataToSend.enrollmentNo;
                delete dataToSend.semester;
                delete dataToSend.year;
                delete dataToSend.division;
                delete dataToSend.fatherName;
                delete dataToSend.motherName;
                delete dataToSend.parentPhoneNumber;
                delete dataToSend.isHostelite;
                delete dataToSend.hostelBlock;
                delete dataToSend.roomNumber;
                delete dataToSend.staffPosition;
                delete dataToSend.staffDepartment;
                delete dataToSend.staffType;
            } else if (formData.role === 'staff') {
                delete dataToSend.enrollmentNo;
                delete dataToSend.course;
                delete dataToSend.semester;
                delete dataToSend.year;
                delete dataToSend.division;
                delete dataToSend.fatherName;
                delete dataToSend.motherName;
                delete dataToSend.parentPhoneNumber;
                delete dataToSend.isHostelite;
                delete dataToSend.hostelBlock;
                delete dataToSend.roomNumber;
                delete dataToSend.divisions;
                delete dataToSend.facultyPosition;
                delete dataToSend.subjects;
                delete dataToSend.qualification;
                delete dataToSend.experience;
                delete dataToSend.specialization;
            }

            console.log('[Registration] Sending data to backend:', JSON.stringify(dataToSend, null, 2));

            await axios.post('http://localhost:5001/api/auth/register', dataToSend, {
                headers: { Authorization: `Bearer ${token}` }
            });

            toast.success('User registered successfully');
            // Reset form
            setFormData({
                name: '', email: '', personalEmail: '', password: '', role: 'student',
                phoneNumber: '', dob: '', gender: '', bloodGroup: '',
                currentAddress: '', permanentAddress: '', city: '', state: '', pincode: '',
                enrollmentNo: '', department: '', course: '', semester: '', year: '', division: '',
                fatherName: '', motherName: '', parentPhoneNumber: '', emergencyContact: '',
                isHostelite: false, hostelBlock: '', roomNumber: '',
                divisions: [], facultyPosition: '', subjects: [], qualification: '',
                experience: '', specialization: '', joiningDate: '',
                staffPosition: '', staffDepartment: '', staffType: ''
            });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Registration failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <ToastContainer />
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-bold">Register New User</h1>
                <button onClick={() => navigate('/admin/users')} className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300">
                    Back to Users
                </button>
            </div>

            <div className="max-w-6xl bg-white rounded-xl shadow-md p-8">
                <form onSubmit={handleSubmit} className="space-y-8">
                    {/* Role Selection */}
                    <div className="bg-blue-50 p-4 rounded-lg">
                        <label className="block text-sm font-medium text-gray-700 mb-2">User Role *</label>
                        <select required className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                            value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value, divisions: [], subjects: [] })}>
                            <option value="student">Student</option>
                            <option value="faculty">Faculty</option>
                            <option value="staff">Staff</option>
                            <option value="admin">Admin</option>
                        </select>
                    </div>

                    {/* Basic Information */}
                    <div>
                        <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">Basic Information</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Full Name *</label>
                                <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">
                                    {formData.role === 'student' ? 'University Email *' : 'Official Email *'}
                                </label>
                                <input type="email" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Personal Email</label>
                                <input type="email" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.personalEmail} onChange={(e) => setFormData({ ...formData, personalEmail: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Password *</label>
                                <input type="password" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Phone Number</label>
                                <input type="tel" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.phoneNumber} onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Date of Birth</label>
                                <input type="date" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.dob} onChange={(e) => setFormData({ ...formData, dob: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Gender</label>
                                <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                    value={formData.gender} onChange={(e) => setFormData({ ...formData, gender: e.target.value })}>
                                    <option value="">Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Blood Group</label>
                                <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                    value={formData.bloodGroup} onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}>
                                    <option value="">Select Blood Group</option>
                                    {bloodGroups.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Address Information */}
                    <div>
                        <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">Address Information</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700">Current Residential Address</label>
                                <textarea rows="2" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.currentAddress} onChange={(e) => setFormData({ ...formData, currentAddress: e.target.value })} />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700">Permanent Address</label>
                                <textarea rows="2" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.permanentAddress} onChange={(e) => setFormData({ ...formData, permanentAddress: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">City</label>
                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">State</label>
                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Pincode</label>
                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.pincode} onChange={(e) => setFormData({ ...formData, pincode: e.target.value })} />
                            </div>
                        </div>
                    </div>

                    {/* Student Specific Fields */}
                    {formData.role === 'student' && (
                        <>
                            <div>
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">Academic Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Enrollment Number</label>
                                        <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.enrollmentNo} onChange={(e) => setFormData({ ...formData, enrollmentNo: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Course</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.course} onChange={(e) => setFormData({ ...formData, course: e.target.value })}>
                                            <option value="">Select Course</option>
                                            {courses.map(c => <option key={c} value={c}>{c}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Department</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value })}>
                                            <option value="">Select Department</option>
                                            {departments.map(d => <option key={d.code} value={d.name}>{d.name}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Year</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.year} onChange={(e) => setFormData({ ...formData, year: e.target.value })}>
                                            <option value="">Select Year</option>
                                            <option value="1">First Year</option>
                                            <option value="2">Second Year</option>
                                            <option value="3">Third Year</option>
                                            <option value="4">Fourth Year</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Semester</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.semester} onChange={(e) => setFormData({ ...formData, semester: e.target.value })}>
                                            <option value="">Select Semester</option>
                                            {[1, 2, 3, 4, 5, 6, 7, 8].map(s => <option key={s} value={s}>Semester {s}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Division</label>
                                        <input type="text" placeholder="e.g., A, B, C" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.division} onChange={(e) => setFormData({ ...formData, division: e.target.value })} />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">Parent/Guardian Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Father's Name</label>
                                        <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.fatherName} onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Mother's Name</label>
                                        <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.motherName} onChange={(e) => setFormData({ ...formData, motherName: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Parent Phone Number</label>
                                        <input type="tel" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.parentPhoneNumber} onChange={(e) => setFormData({ ...formData, parentPhoneNumber: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Emergency Contact</label>
                                        <input type="tel" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.emergencyContact} onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })} />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">Hostel Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="flex items-center">
                                        <input type="checkbox" className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                                            checked={formData.isHostelite} onChange={(e) => setFormData({ ...formData, isHostelite: e.target.checked })} />
                                        <label className="ml-2 text-sm font-medium text-gray-700">Is Hostelite?</label>
                                    </div>
                                    {formData.isHostelite && (
                                        <>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Hostel Block</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.hostelBlock} onChange={(e) => setFormData({ ...formData, hostelBlock: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Room Number</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.roomNumber} onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })} />
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </>
                    )}

                    {/* Faculty Specific Fields */}
                    {formData.role === 'faculty' && (
                        <>
                            <div>
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">Faculty Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Department</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.department} onChange={(e) => setFormData({ ...formData, department: e.target.value, divisions: [], subjects: [] })}>
                                            <option value="">Select Department</option>
                                            {departments.map(d => <option key={d.code} value={d.name}>{d.name}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Faculty Position</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.facultyPosition} onChange={(e) => setFormData({ ...formData, facultyPosition: e.target.value })}>
                                            <option value="">Select Position</option>
                                            {facultyPositions.map(p => <option key={p} value={p}>{p}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Qualification</label>
                                        <input type="text" placeholder="e.g., Ph.D., M.Tech" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.qualification} onChange={(e) => setFormData({ ...formData, qualification: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Experience (Years)</label>
                                        <input type="number" min="0" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.experience} onChange={(e) => setFormData({ ...formData, experience: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Specialization</label>
                                        <input type="text" placeholder="e.g., Machine Learning, Data Structures" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.specialization} onChange={(e) => setFormData({ ...formData, specialization: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Course</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.course} onChange={(e) => setFormData({ ...formData, course: e.target.value })}>
                                            <option value="">Select Course</option>
                                            {courses.map(c => <option key={c} value={c}>{c}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Joining Date</label>
                                        <input type="date" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.joiningDate} onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })} />
                                    </div>
                                </div>
                            </div>

                            {formData.department && (
                                <>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-3">Assign Divisions (Select Multiple)</label>
                                        <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2 max-h-96 overflow-y-auto p-4 border border-gray-300 rounded-lg bg-gray-50">
                                            {generateDivisions().map(division => (
                                                <div key={division} onClick={() => toggleDivision(division)}
                                                    className={`cursor-pointer px-3 py-2 rounded-lg text-center text-sm font-medium transition-all ${formData.divisions.includes(division) ? 'bg-primary text-white ring-2 ring-blue-400' : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
                                                        }`}>
                                                    {division}
                                                </div>
                                            ))}
                                        </div>
                                        {formData.divisions.length > 0 && <p className="mt-2 text-sm text-gray-600">Selected: <span className="font-semibold">{formData.divisions.length}</span> divisions</p>}
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-3">Assign Subjects (Select Multiple)</label>
                                        <div className="max-h-96 overflow-y-auto p-4 border border-gray-300 rounded-lg bg-gray-50">
                                            {[1, 2, 3, 4, 5, 6, 7, 8].map(semester => (
                                                <div key={semester} className="mb-4">
                                                    <h4 className="font-semibold text-gray-700 mb-2">Semester {semester}</h4>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                        {subjectsByDepartment[formData.department]?.[semester]?.map(subject => (
                                                            <div key={subject} onClick={() => toggleSubject(subject)}
                                                                className={`cursor-pointer px-4 py-2 rounded-lg text-sm font-medium transition-all ${formData.subjects.includes(subject) ? 'bg-green-500 text-white ring-2 ring-green-400' : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'
                                                                    }`}>
                                                                {subject}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        {formData.subjects.length > 0 && <p className="mt-2 text-sm text-gray-600">Selected: <span className="font-semibold">{formData.subjects.length}</span> subjects</p>}
                                    </div>
                                </>
                            )}
                        </>
                    )}

                    {/* Staff Specific Fields */}
                    {formData.role === 'staff' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">Staff Information</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Staff Position</label>
                                    <input type="text" placeholder="e.g., Lab Assistant, Office Clerk" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                        value={formData.staffPosition} onChange={(e) => setFormData({ ...formData, staffPosition: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Staff Type</label>
                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                        value={formData.staffType} onChange={(e) => setFormData({ ...formData, staffType: e.target.value })}>
                                        <option value="">Select Type</option>
                                        {staffTypes.map(t => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Department/Section</label>
                                    <input type="text" placeholder="e.g., Administration, Library" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                        value={formData.staffDepartment} onChange={(e) => setFormData({ ...formData, staffDepartment: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Joining Date</label>
                                    <input type="date" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                        value={formData.joiningDate} onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })} />
                                </div>
                            </div>
                        </div>
                    )}

                    <button type="submit" disabled={loading}
                        className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-primary hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50">
                        {loading ? 'Registering...' : 'Register User'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default UserRegistration;
