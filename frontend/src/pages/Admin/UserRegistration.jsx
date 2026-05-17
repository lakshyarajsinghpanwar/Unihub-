import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useNavigate } from 'react-router-dom';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { STAFF_POSITION_CODES } from '../../constants/staffPositionCodes';

const STAFF_DEPARTMENT_MAP = {
    'Registrar': ['Academic Administration', 'Admissions Office', 'University Records Office'],
    'Administrative Officer': ['Administrative Office', 'General Administration', 'University Operations'],
    'Examination Officer': ['Examination Cell', 'University Exam Department', 'Assessment & Evaluation Office'],
    'Librarian': ['Central Library', 'Digital Library', 'Research Library'],
    'IT Administrator': ['Information Technology Services', 'Network Operations Center', 'University Data Center'],
    'Hostel Warden': ['Hostel Administration', 'Boys Hostel Management', 'Girls Hostel Management'],
    'Finance Officer': ['Finance Department', 'Accounts Office', 'Fee Management Office'],
    'Placement Officer': ['Training & Placement Cell', 'Career Development Office', 'Industry Relations Office'],
    'Transport Manager': ['Transport Department', 'Fleet Management Office'],
    'Security Officer': ['Campus Security Department', 'Security Operations Center']
};

const UserRegistration = () => {
    const navigate = useNavigate();
    const [availableSubjects, setAvailableSubjects] = useState([]);
    const [formData, setFormData] = useState({
        // Basic Info
        name: '',
        email: '', // University email
        personalEmail: '',
        password: '',
        role: 'student',
        phoneNumber: '',
        alternatePhone: '',
        dob: '',
        gender: '',
        bloodGroup: '',
        maritalStatus: '',
        nationalId: '',

        // Address
        currentAddress: '',
        permanentAddress: '',
        city: '',
        state: '',
        pincode: '',

        // Student fields
        enrollmentNo: '',
        rollNumber: '',
        admissionYear: '',
        department: '',
        course: '',
        semester: '',
        year: '',
        division: '',
        studentSpecialization: '',
        fatherName: '',
        motherName: '',
        parentPhoneNumber: '',
        parentAlternatePhone: '',
        parentEmail: '',
        emergencyContactName: '',
        emergencyContact: '',
        isHostelite: false,
        hostelName: '',
        hostelBlock: '',
        hostelFloor: '',
        roomNumber: '',
        bedNumber: '',
        programs: '',
        studentShiftTiming: '',

        // Shared Staff/Faculty fields
        staffId: '',
        employmentType: '',
        workStatus: '',
        officeRoomNumber: '',
        shiftTiming: '',

        // Faculty fields
        divisions: [],
        facultyPosition: '',
        subjects: [],
        qualification: '',
        experience: '',
        specialization: '',
        joiningDate: '',
        areaOfExpertise: '',
        researchArea: '',
        publications: '',
        assignedYear: '',
        assignedSemester: '',

        // Staff fields
        staffPosition: '',
        staffDepartment: '',
        staffType: '',

        // Admin fields
        adminId: '',
        adminRole: '',
        adminDepartment: '',
        adminEmploymentLevel: '',
        adminWorkStatus: '',
        adminShiftTiming: '',
        officeLocation: '',
        permissions: [],

        // Position Specific Dynamic Fields — Non-Teaching Staff
        // Registrar
        universitySectionAssigned: [],
        documentAuthorizationLevel: '',
        academicCalendarManagementAccess: '',
        studentRecordsManagementAccess: '',
        degreeCertificateIssuanceAuthority: '',
        // Examination Officer
        examSectionAssigned: [],
        resultManagementAccess: '',
        examScheduleManagementAccess: '',
        questionPaperUploadAuthority: '',
        examHallAllocationAuthority: '',
        resultPublicationAuthority: '',
        // Librarian
        librarySectionAssigned: [],
        bookInventoryAccess: '',
        bookIssueReturnManagementAccess: '',
        digitalLibraryManagementAccess: '',
        libraryMembershipManagement: '',
        // IT Administrator
        systemAccessLevel: '',
        serverManagementAccess: '',
        databaseManagementAccess: '',
        networkManagementAccess: '',
        systemMaintenanceAuthority: '',
        userAccountManagementAccess: '',
        // Hostel Warden
        hostelGender: '',
        hostelCapacity: '',
        roomResponsibilityRange: '',
        hostelDisciplineManagementAccess: '',
        // Finance Officer
        financialAuthorityLevel: '',
        budgetManagementAccess: '',
        feeCollectionManagement: '',
        scholarshipManagementAccess: '',
        financialReportAccess: '',
        // Placement Officer
        companyCoordinationAccess: '',
        placementDatabaseAccess: '',
        internshipManagementAccess: '',
        studentPlacementEligibilityManagement: '',
        companyVisitSchedulingAccess: '',
        // Transport Manager
        fleetManagementAccess: '',
        routeManagementAccess: '',
        vehicleAllocationManagement: '',
        driverAssignmentAccess: '',
        transportScheduleManagement: '',
        // Security Officer
        securityZone: '',
        surveillanceAccess: '',
        incidentReportingAccess: '',
        securityStaffManagementAccess: '',
        emergencyResponseAuthority: '',
    });
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const departments = [
        { name: 'Computer Science & Engineering', code: 'CSE' },
        { name: 'Artificial Intelligence & Data Science', code: 'AIDS' },
        { name: 'Machine Learning', code: 'ML' },
        { name: 'Data Science', code: 'DS' },
        { name: 'Information Technology', code: 'IT' },
        { name: 'Electronics & Communication Engineering', code: 'ECE' },
        { name: 'Mechanical Engineering', code: 'ME' },
        { name: 'Civil Engineering', code: 'CE' }
    ];

    const facultyPositions = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'HOD', 'Dean', 'Teaching Assistant', 'Lab Instructor'];
    const staffPositions = ['Registrar', 'Administrative Officer', 'Examination Officer', 'Librarian', 'IT Administrator', 'Hostel Warden', 'Finance Officer', 'Placement Officer', 'Transport Manager', 'Security Officer'];
    const courses = ['B.Tech', 'M.Tech', 'BCA', 'MCA', 'B.Sc', 'M.Sc', 'Diploma'];
    const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    const staffTypes = ['Administrative', 'Technical', 'Support', 'Maintenance', 'Security', 'Other'];
    const programsOptions = ['UG', 'PG', 'Doctoral Programs', 'Diploma'];

    const YEAR_SEMESTER_MAP = {
        '1': [1, 2],
        '2': [3, 4],
        '3': [5, 6],
        '4': [7, 8]
    };

    const DEPT_SHORT_FORM = {
        'Computer Science & Engineering': 'CSE',
        'Information Technology': 'IT',
        'Artificial Intelligence & Data Science': 'AIDS',
        'Electronics & Communication Engineering': 'ECE',
        'Mechanical Engineering': 'ME',
        'Civil Engineering': 'CE',
        'Electrical Engineering': 'EE',
        'Computer Applications': 'CA',
        'Software Development': 'SD',
        'Data Science': 'DS',
        'Business Administration': 'BA',
        'Marketing': 'MKT',
        'Finance': 'FIN',
        'Human Resource Management': 'HRM',
        'Software Engineering': 'SE',
        'Data Analytics': 'DA',
        'Human Resources': 'HR',
        'Operations Management': 'OM',
        'Business Analytics': 'BAN',
        'Computer Engineering': 'CEN',
        'Automobile Engineering': 'AE'
    };

    const DEPARTMENT_SPECIALIZATION_MAP = {
        'Computer Science & Engineering': [
            'Artificial Intelligence', 'Data Science', 'Cyber Security', 
            'Cloud Computing', 'Machine Learning', 'Internet of Things'
        ],
        'Information Technology': [
            'Data Analytics', 'Cyber Security', 'Cloud Technology', 'Software Engineering'
        ],
        'Artificial Intelligence & Data Science': [
            'Machine Learning', 'Deep Learning', 'Big Data Analytics', 'AI Systems'
        ],
        'Mechanical Engineering': [
            'Thermal Engineering', 'Robotics', 'Automobile Engineering', 'Manufacturing Engineering'
        ],
        'Civil Engineering': [
            'Structural Engineering', 'Environmental Engineering', 'Transportation Engineering', 'Geotechnical Engineering'
        ]
    };

    const PROGRAM_COURSE_MAP = {
        'UG': ['B.Tech', 'B.Sc', 'BCA', 'BBA', 'B.Com'],
        'PG': ['M.Tech', 'M.Sc', 'MCA', 'MBA'],
        'Doctoral Programs': ['PhD'],
        'Diploma': [
            'Diploma in Engineering',
            'Diploma in Computer Engineering',
            'Diploma in Information Technology',
            'Diploma in Mechanical Engineering',
            'Diploma in Civil Engineering',
            'Diploma in Electrical Engineering',
            'Diploma in Electronics Engineering'
        ]
    };

    const COURSE_DEPARTMENT_MAP = {
        'B.Tech': [
            'Computer Science & Engineering',
            'Information Technology',
            'Artificial Intelligence & Data Science',
            'Electronics & Communication Engineering',
            'Mechanical Engineering',
            'Civil Engineering',
            'Electrical Engineering'
        ],
        'B.Sc': ['Computer Science', 'Information Technology', 'Electronics', 'Mathematics', 'Physics'],
        'BCA': ['Computer Applications', 'Software Development', 'Data Science'],
        'BBA': ['Business Administration', 'Marketing', 'Finance', 'Human Resource Management'],
        'B.Com': ['Accountancy', 'Finance', 'Economics', 'Business Law'],
        'M.Tech': [
            'Computer Science',
            'Data Science',
            'Thermal Engineering',
            'Structural Engineering',
            'Embedded Systems'
        ],
        'M.Sc': ['Computer Science', 'Information Technology', 'Mathematics', 'Physics', 'Chemistry'],
        'MCA': ['Computer Applications', 'Software Engineering', 'Data Analytics'],
        'MBA': ['Marketing', 'Finance', 'Human Resources', 'Operations Management', 'Business Analytics'],
        'PhD': ['Engineering', 'Science', 'Management', 'Arts'],
        'Diploma in Engineering': [
            'Computer Engineering',
            'Information Technology',
            'Mechanical Engineering',
            'Civil Engineering',
            'Electrical Engineering',
            'Electronics Engineering',
            'Automobile Engineering'
        ]
    };

    // Add specific mappings for other Diploma courses if they map to specific departments
    [
        'Diploma in Computer Engineering',
        'Diploma in Information Technology',
        'Diploma in Mechanical Engineering',
        'Diploma in Civil Engineering',
        'Diploma in Electrical Engineering',
        'Diploma in Electronics Engineering'
    ].forEach(course => {
        const dept = course.replace('Diploma in ', '');
        if (!COURSE_DEPARTMENT_MAP[course]) {
            COURSE_DEPARTMENT_MAP[course] = [dept];
        }
    });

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

    // getDynamicallyMappedSubjects removed in favor of Subject Master API

    const generateDivisions = () => {
        if (!formData.department || !formData.assignedSemester) return [];
        const deptShort = DEPT_SHORT_FORM[formData.department] || formData.department.substring(0, 3).toUpperCase();
        
        const divisions = [];
        for (let division = 1; division <= 10; division++) {
            divisions.push(`${formData.assignedSemester}${deptShort}${division}`);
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

    // Automated Roll Number and Division Generation
    useEffect(() => {
        const fetchNextRollNumber = async () => {
            if (formData.role === 'student' && formData.department && formData.semester) {
                try {
                    const token = localStorage.getItem('token');
                    const { data } = await axios.get(`http://localhost:5001/api/users/next-roll-number`, {
                        params: {
                            department: formData.department,
                            semester: formData.semester
                        },
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    const deptShort = DEPT_SHORT_FORM[formData.department] || formData.department.substring(0, 3).toUpperCase();
                    const formattedDivision = `${formData.semester}${deptShort}${data.divisionNumber}`;
                    
                    setFormData(prev => ({ 
                        ...prev, 
                        division: formattedDivision,
                        rollNumber: data.rollNumber 
                    }));
                } catch (error) {
                    console.error('Error fetching roll number:', error);
                    toast.error(error.response?.data?.message || 'Error calculating division/roll number');
                }
            } else if (formData.role === 'student') {
                setFormData(prev => ({ ...prev, division: '', rollNumber: '' }));
            }
        };

        fetchNextRollNumber();
    }, [formData.role, formData.department, formData.semester]);

    // Automated Enrollment and University Email (for students)
    useEffect(() => {
        const fetchNextEnrollment = async () => {
            if (formData.role === 'student' && formData.department && formData.admissionYear) {
                try {
                    const token = localStorage.getItem('token');
                    const { data } = await axios.get(`http://localhost:5001/api/users/next-enrollment-number`, {
                        params: {
                            department: formData.department,
                            admissionYear: formData.admissionYear,
                            studentSpecialization: formData.studentSpecialization || 'Core'
                        },
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    setFormData(prev => ({ 
                        ...prev, 
                        enrollmentNo: data.enrollmentNo,
                        email: `${data.enrollmentNo}@university.edu`
                    }));
                } catch (error) {
                    console.error('Error fetching enrollment number:', error);
                    toast.error(error.response?.data?.message || 'Error calculating enrollment number');
                }
            }
        };

        fetchNextEnrollment();
    }, [formData.role, formData.department, formData.admissionYear, formData.studentSpecialization]);

    // Automated Staff ID and University Email (for faculty/teaching staff)
    useEffect(() => {
        const fetchNextStaffId = async () => {
            if (formData.role === 'faculty' && formData.department && formData.dob) {
                try {
                    const token = localStorage.getItem('token');
                    const { data } = await axios.get(`http://localhost:5001/api/users/next-staff-id`, {
                        params: {
                            department: formData.department,
                            dob: formData.dob
                        },
                        headers: { Authorization: `Bearer ${token}` }
                    });

                    setFormData(prev => ({ 
                        ...prev, 
                        staffId: data.staffId,
                        email: `${data.staffId}@university.edu`
                    }));
                } catch (error) {
                    console.error('Error fetching staff ID:', error);
                    toast.error(error.response?.data?.message || 'Error calculating staff ID');
                }
            }
        };

        fetchNextStaffId();
    }, [formData.role, formData.department, formData.dob]);

    // Automated Password Generation from DOB
    useEffect(() => {
        if (formData.dob) {
            const [year, month, day] = formData.dob.split('-');
            if (year && month && day) {
                const generatedPassword = `${day}${month}${year}`;
                setFormData(prev => ({ ...prev, password: generatedPassword }));
            }
        }
    }, [formData.dob]);

    // Reset Subjects when any parent field changes
    useEffect(() => {
        if (formData.role === 'faculty') {
            setFormData(prev => ({ ...prev, subjects: [] }));
            setAvailableSubjects([]); // Clear available subjects
        }
    }, [formData.programs, formData.course, formData.department, formData.specialization, formData.assignedYear, formData.assignedSemester]);

    // Fetch subjects from Subject Master when all academic fields are selected
    useEffect(() => {
        const fetchSubjects = async () => {
            const { role, programs, course, department, specialization, assignedYear, assignedSemester } = formData;
            if (role === 'faculty' && programs && course && department && specialization && assignedYear && assignedSemester) {
                try {
                    const token = localStorage.getItem('token');
                    const { data } = await axios.get(`http://localhost:5001/api/subjects`, {
                        params: {
                            program: programs,
                            course,
                            department,
                            specialization,
                            year: assignedYear,
                            semester: assignedSemester
                        },
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    setAvailableSubjects(data);
                } catch (error) {
                    console.error('Error fetching dynamic subjects:', error);
                    toast.error('Failed to load mapped subjects for selected profile');
                }
            }
        };

        fetchSubjects();
    }, [formData.programs, formData.course, formData.department, formData.specialization, formData.assignedYear, formData.assignedSemester]);

    // Reset Divisions when department or semester changes
    useEffect(() => {
        if (formData.role === 'faculty') {
            setFormData(prev => ({ ...prev, divisions: [] }));
        }
    }, [formData.department, formData.assignedSemester]);

    // Auto-generate Non-Teaching Staff ID and Email when DOB + Position are selected
    useEffect(() => {
        const fetchNonTeachingStaffId = async () => {
            if (formData.role === 'staff' && formData.dob && formData.staffPosition) {
                try {
                    const token = localStorage.getItem('token');
                    const { data } = await axios.get(`http://localhost:5001/api/users/next-non-teaching-staff-id`, {
                        params: { dob: formData.dob, staffPosition: formData.staffPosition },
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    const generatedEmail = `${data.staffId}@university.edu`;
                    setFormData(prev => ({ ...prev, staffId: data.staffId, email: generatedEmail }));
                } catch (error) {
                    console.error('Error fetching non-teaching staff ID:', error);
                    toast.error(error.response?.data?.message || 'Error generating Staff ID');
                }
            } else if (formData.role === 'staff') {
                setFormData(prev => ({ ...prev, staffId: '', email: '' }));
            }
        };
        fetchNonTeachingStaffId();
    }, [formData.role, formData.dob, formData.staffPosition]);

    // Auto-generate Admin ID and Email when DOB + Admin Role/Department are selected
    useEffect(() => {
        const fetchAdminId = async () => {
            if (formData.role === 'admin' && formData.dob && formData.adminRole) {
                // If Department Admin, department must also be selected
                if (formData.adminRole === 'Department Admin' && !formData.adminDepartment) {
                    setFormData(prev => ({ ...prev, adminId: '', email: '' }));
                    return;
                }
                
                try {
                    const token = localStorage.getItem('token');
                    const params = { dob: formData.dob, adminRole: formData.adminRole };
                    if (formData.adminRole === 'Department Admin') {
                        params.adminDepartment = formData.adminDepartment;
                    }
                    
                    const { data } = await axios.get(`http://localhost:5001/api/users/next-admin-id`, {
                        params,
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    const generatedEmail = `${data.adminId}@university.edu`;
                    setFormData(prev => ({ ...prev, adminId: data.adminId, email: generatedEmail }));
                } catch (error) {
                    console.error('Error fetching admin ID:', error);
                    toast.error(error.response?.data?.message || 'Error generating Admin ID');
                    setFormData(prev => ({ ...prev, adminId: '', email: '' }));
                }
            } else if (formData.role === 'admin') {
                setFormData(prev => ({ ...prev, adminId: '', email: '' }));
            }
        };
        fetchAdminId();
    }, [formData.role, formData.dob, formData.adminRole, formData.adminDepartment]);

    // Auto-assign permissions based on Admin Role
    useEffect(() => {
        if (formData.role === 'admin' && formData.adminRole) {
            let assignedPermissions = [];
            switch (formData.adminRole) {
                case 'Super Admin':
                    assignedPermissions = [
                        'User Management Access', 'Student Records Management', 
                        'Teaching Staff Management', 'Non-Teaching Staff Management', 
                        'Timetable Management', 'Academic Calendar Management', 
                        'Subject Master Management', 'System Configuration Access', 
                        'Database Management Access'
                    ];
                    break;
                case 'Academic Admin':
                    assignedPermissions = [
                        'Timetable Management', 'Academic Calendar Management', 
                        'Subject Master Management', 'Student Records Management'
                    ];
                    break;
                case 'System Admin':
                    assignedPermissions = [
                        'System Configuration Access', 'Database Management Access', 'User Management Access'
                    ];
                    break;
                case 'Department Admin':
                    assignedPermissions = [
                        'Teaching Staff Management', 'Non-Teaching Staff Management', 'Student Records Management'
                    ];
                    break;
                default:
                    assignedPermissions = [];
            }
            // Only update if it significantly changes to prevent infinite loops from manual tweaks, 
            // actually just directly set it when role changes
            setFormData(prev => ({ ...prev, permissions: assignedPermissions }));
        }
    }, [formData.adminRole, formData.role]);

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
                delete dataToSend.areaOfExpertise;
                delete dataToSend.researchArea;
                delete dataToSend.publications;
                delete dataToSend.assignedYear;
                delete dataToSend.assignedSemester;
                delete dataToSend.staffPosition;
                delete dataToSend.staffDepartment;
                delete dataToSend.staffType;
                delete dataToSend.staffId;
                delete dataToSend.employmentType;
                delete dataToSend.workStatus;
                delete dataToSend.officeRoomNumber;
                // Map studentShiftTiming → shiftTiming for the backend
                dataToSend.shiftTiming = formData.studentShiftTiming || '';
                delete dataToSend.studentShiftTiming;
                // Clear Admin specific fields
                delete dataToSend.adminId;
                delete dataToSend.adminRole;
                delete dataToSend.adminDepartment;
                delete dataToSend.adminEmploymentLevel;
                delete dataToSend.adminWorkStatus;
                delete dataToSend.adminShiftTiming;
                delete dataToSend.officeLocation;
                delete dataToSend.permissions;
            } else if (formData.role === 'faculty') {
                delete dataToSend.enrollmentNo;
                delete dataToSend.rollNumber;
                delete dataToSend.admissionYear;
                delete dataToSend.studentSpecialization;
                delete dataToSend.semester;
                delete dataToSend.year;
                delete dataToSend.division;
                delete dataToSend.fatherName;
                delete dataToSend.motherName;
                delete dataToSend.parentPhoneNumber;
                delete dataToSend.isHostelite;
                delete dataToSend.hostelBlock;
                delete dataToSend.roomNumber;
                delete dataToSend.bedNumber;
                delete dataToSend.hostelName;
                delete dataToSend.staffPosition;
                delete dataToSend.staffDepartment;
                delete dataToSend.staffType;
                delete dataToSend.adminRole;
                delete dataToSend.adminDepartment;
                delete dataToSend.officeLocation;
                delete dataToSend.adminLevel;
                delete dataToSend.permissions;
            } else if (formData.role === 'staff') {
                delete dataToSend.enrollmentNo;
                delete dataToSend.rollNumber;
                delete dataToSend.admissionYear;
                delete dataToSend.studentSpecialization;
                delete dataToSend.course;
                delete dataToSend.semester;
                delete dataToSend.year;
                delete dataToSend.division;
                delete dataToSend.fatherName;
                delete dataToSend.motherName;
                delete dataToSend.parentPhoneNumber;
                delete dataToSend.isHostelite;
                const isWarden = formData.staffPosition === 'Hostel Warden';
                if (!isWarden) {
                    delete dataToSend.hostelBlock;
                    delete dataToSend.roomNumber;
                    delete dataToSend.bedNumber;
                    delete dataToSend.hostelName;
                }

                delete dataToSend.divisions;
                delete dataToSend.facultyPosition;
                delete dataToSend.subjects;
                delete dataToSend.qualification;
                delete dataToSend.experience;
                delete dataToSend.specialization;
                delete dataToSend.areaOfExpertise;
                delete dataToSend.researchArea;
                delete dataToSend.publications;
                delete dataToSend.assignedYear;
                delete dataToSend.assignedSemester;
                delete dataToSend.adminRole;
                delete dataToSend.adminDepartment;
                delete dataToSend.officeLocation;
                delete dataToSend.adminLevel;
                delete dataToSend.permissions;

                // For staff, we only keep fields related to their position
                const positionFields = {
                    'Registrar': ['universitySectionAssigned', 'documentAuthorizationLevel', 'academicCalendarManagementAccess', 'studentRecordsManagementAccess', 'degreeCertificateIssuanceAuthority'],
                    'Examination Officer': ['examSectionAssigned', 'resultManagementAccess', 'examScheduleManagementAccess', 'questionPaperUploadAuthority', 'examHallAllocationAuthority', 'resultPublicationAuthority'],
                    'Librarian': ['librarySectionAssigned', 'bookInventoryAccess', 'bookIssueReturnManagementAccess', 'digitalLibraryManagementAccess', 'libraryMembershipManagement'],
                    'IT Administrator': ['systemAccessLevel', 'serverManagementAccess', 'databaseManagementAccess', 'networkManagementAccess', 'systemMaintenanceAuthority', 'userAccountManagementAccess'],
                    'Hostel Warden': ['hostelName', 'hostelBlock', 'hostelFloor', 'roomResponsibilityRange', 'hostelCapacity', 'hostelGender', 'hostelDisciplineManagementAccess'],
                    'Finance Officer': ['financialAuthorityLevel', 'budgetManagementAccess', 'feeCollectionManagement', 'scholarshipManagementAccess', 'financialReportAccess'],
                    'Placement Officer': ['companyCoordinationAccess', 'placementDatabaseAccess', 'internshipManagementAccess', 'studentPlacementEligibilityManagement', 'companyVisitSchedulingAccess'],
                    'Transport Manager': ['fleetManagementAccess', 'routeManagementAccess', 'vehicleAllocationManagement', 'driverAssignmentAccess', 'transportScheduleManagement'],
                    'Security Officer': ['securityZone', 'surveillanceAccess', 'incidentReportingAccess', 'securityStaffManagementAccess', 'emergencyResponseAuthority'],
                    'Administrative Officer': []
                };

                const allDynamicFields = Object.values(positionFields).flat();
                const allowedFieldsForCurrentPosition = positionFields[formData.staffPosition] || [];

                allDynamicFields.forEach(field => {
                    if (!allowedFieldsForCurrentPosition.includes(field)) {
                        delete dataToSend[field];
                    }
                });
            } else if (formData.role === 'admin') {
                delete dataToSend.enrollmentNo;
                delete dataToSend.rollNumber;
                delete dataToSend.admissionYear;
                delete dataToSend.studentSpecialization;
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
                delete dataToSend.bedNumber;
                delete dataToSend.hostelName;
                delete dataToSend.divisions;
                delete dataToSend.facultyPosition;
                delete dataToSend.subjects;
                delete dataToSend.qualification;
                delete dataToSend.experience;
                delete dataToSend.specialization;
                delete dataToSend.areaOfExpertise;
                delete dataToSend.researchArea;
                delete dataToSend.publications;
                delete dataToSend.assignedYear;
                delete dataToSend.assignedSemester;
                delete dataToSend.staffPosition;
                delete dataToSend.staffDepartment;
                delete dataToSend.staffType;
                delete dataToSend.staffId;
                delete dataToSend.employmentType;
                delete dataToSend.workStatus;
                delete dataToSend.officeRoomNumber;
                delete dataToSend.shiftTiming;
            }

            // Global cleanup: Strip empty strings to avoid enum validation issues for optional fields
            Object.keys(dataToSend).forEach(key => {
                if (dataToSend[key] === '') {
                    delete dataToSend[key];
                }
            });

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
                fatherName: '', motherName: '', parentPhoneNumber: '', parentAlternatePhone: '', parentEmail: '',
                emergencyContactName: '', emergencyContact: '',
                isHostelite: false, hostelName: '', hostelBlock: '', hostelFloor: '', roomNumber: '', bedNumber: '',
                programs: '',
                divisions: [], facultyPosition: '', subjects: [], qualification: '',
                experience: '', specialization: '', joiningDate: '',
                staffPosition: '', staffDepartment: '', staffType: '',
                hostelType: '', totalRoomsManaged: '',
                libraryName: '', librarySection: '', libraryWorkingShift: '',
                financeDepartmentOffice: '', accountSection: '', authorizationLevel: '',
                placementCellName: '', industryPartnerships: '', placementOfficeLocation: '',
                transportOffice: '', numberOfBusesManaged: '', driverManagementAccess: false,
                securityZone: '', securityShiftTiming: '', numberOfSecurityStaffManaged: '',
                itOfficeLocation: '', systemAccessLevel: '', serverAccessPermission: '',
                examCellOffice: '', examResponsibilityArea: '', examSystemAccess: '',
                officeSection: '', administrativeArea: '', reportingDepartment: '',
                registrarOfficeLocation: '', academicAuthorityLevel: '', administrativeAuthorityLevel: '',
                adminId: '', adminRole: '', adminDepartment: '', adminEmploymentLevel: '', 
                adminWorkStatus: '', adminShiftTiming: '', officeLocation: '', permissions: []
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
                            <option value="faculty">Teaching Staff</option>
                            <option value="staff">Non-Teaching Staff</option>
                            <option value="admin">Admin</option>
                        </select>
                    </div>

                    {/* SECTION 1 — Basic Information */}
                    <div>
                        <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 1 — Basic Information</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Full Name *</label>
                                <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                            </div>
                            {formData.role === 'student' && (
                                <>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Enrollment Number (Auto-generated)</label>
                                        <input type="text" readOnly className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-gray-50 cursor-not-allowed"
                                            value={formData.enrollmentNo} placeholder="Auto-generated" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Roll Number (Auto-generated)</label>
                                        <input type="text" readOnly className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-gray-50 cursor-not-allowed"
                                            value={formData.rollNumber} placeholder="Auto-generated" />
                                    </div>
                                </>
                            )}
                            {(formData.role === 'faculty' || formData.role === 'staff') && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Staff ID (Auto-generated)</label>
                                    <input type="text" readOnly className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-gray-50 cursor-not-allowed"
                                        value={formData.staffId} placeholder="Auto-generated" />
                                </div>
                            )}
                            {formData.role === 'admin' && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Admin ID (Auto-generated)</label>
                                    <input type="text" readOnly className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-gray-50 cursor-not-allowed"
                                        value={formData.adminId} placeholder="Auto-generated" />
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Date of Birth *</label>
                                <input type="date" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.dob} onChange={(e) => setFormData({ ...formData, dob: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Gender *</label>
                                <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                    value={formData.gender} onChange={(e) => setFormData({ ...formData, gender: e.target.value })}>
                                    <option value="">Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Blood Group (Optional)</label>
                                <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                    value={formData.bloodGroup} onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}>
                                    <option value="">Select Blood Group</option>
                                    {bloodGroups.map(bg => <option key={bg} value={bg}>{bg}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">National ID / Aadhaar / ABC ID *</label>
                                <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.nationalId} onChange={(e) => setFormData({ ...formData, nationalId: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Password (Auto-generated)</label>
                                <div className="relative mt-1">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        readOnly
                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary pr-10 bg-gray-50 cursor-not-allowed"
                                        value={formData.password}
                                        placeholder="Auto-generated from DOB"
                                    />
                                    <button
                                        type="button"
                                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 focus:outline-none"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? <FaEyeSlash /> : <FaEye />}
                                    </button>
                                </div>
                            </div>
                            {formData.role === 'faculty' && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Faculty Position *</label>
                                    <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                        value={formData.facultyPosition} onChange={(e) => {
                                            const newPosition = e.target.value;
                                            const isHODorDean = ['HOD', 'Dean'].includes(newPosition);
                                            setFormData({
                                                ...formData,
                                                facultyPosition: newPosition,
                                                divisions: isHODorDean ? [] : formData.divisions,
                                                subjects: isHODorDean ? [] : formData.subjects
                                            });
                                        }}>
                                        <option value="">Select Position</option>
                                        {facultyPositions.map(p => <option key={p} value={p}>{p}</option>)}
                                    </select>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* SECTION 2 — Contact Information */}
                    <div>
                        <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 2 — Contact Information</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Personal Email *</label>
                                <input type="email" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.personalEmail} onChange={(e) => setFormData({ ...formData, personalEmail: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">University Email (Auto-generated)</label>
                                <input 
                                    type="email" 
                                    readOnly
                                    className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-gray-50 cursor-not-allowed"
                                    value={formData.email} 
                                    placeholder="Auto-generated"
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })} 
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Phone Number *</label>
                                <input type="tel" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.phoneNumber} onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Alternate Phone Number (Optional)</label>
                                <input type="tel" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.alternatePhone} onChange={(e) => setFormData({ ...formData, alternatePhone: e.target.value })} />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700">Permanent Address *</label>
                                <textarea required rows="2" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.permanentAddress} onChange={(e) => setFormData({ ...formData, permanentAddress: e.target.value })} />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700">Current Residential Address *</label>
                                <textarea required rows="2" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.currentAddress} onChange={(e) => setFormData({ ...formData, currentAddress: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">City *</label>
                                <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">State *</label>
                                <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Pincode *</label>
                                <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.pincode} onChange={(e) => setFormData({ ...formData, pincode: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Emergency Contact Name *</label>
                                <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.emergencyContactName} onChange={(e) => setFormData({ ...formData, emergencyContactName: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Emergency Contact Number *</label>
                                <input type="tel" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.emergencyContact} onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })} />
                            </div>
                        </div>
                    </div>

                    {/* Student Specific Fields */}
                    {formData.role === 'student' && (
                        <>
                            <div>
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 3 — Academic Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Admission Date *</label>
                                        <input type="date" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.admissionYear} onChange={(e) => setFormData({ ...formData, admissionYear: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Program *</label>
                                        <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.programs} onChange={(e) => setFormData({ ...formData, programs: e.target.value, course: '', department: '', year: '', semester: '', division: '', rollNumber: '' })}>
                                            <option value="">Select Program</option>
                                            {programsOptions.map(p => <option key={p} value={p}>{p}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Course *</label>
                                        <select required
                                            className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.programs ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                            value={formData.course} 
                                            onChange={(e) => setFormData({ ...formData, course: e.target.value, department: '', year: '', semester: '', division: '', rollNumber: '' })}
                                            disabled={!formData.programs}
                                        >
                                            <option value="">Select Course</option>
                                            {formData.programs && (PROGRAM_COURSE_MAP[formData.programs] || []).map(c => (
                                                <option key={c} value={c}>{c}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Department *</label>
                                        <select required
                                            className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.course ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                            value={formData.department} 
                                            onChange={(e) => setFormData({ ...formData, department: e.target.value, studentSpecialization: 'Core', year: '', semester: '', division: '', rollNumber: '' })}
                                            disabled={!formData.course}
                                        >
                                            <option value="">Select Department</option>
                                            {formData.course && (COURSE_DEPARTMENT_MAP[formData.course] || []).map(d => (
                                                <option key={d} value={d}>{d}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Specialization *</label>
                                        <select required
                                            className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.department ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                            value={formData.studentSpecialization} 
                                            onChange={(e) => setFormData({ ...formData, studentSpecialization: e.target.value, year: '', semester: '', division: '', rollNumber: '' })}
                                            disabled={!formData.department}
                                        >
                                            <option value="Core">Core</option>
                                            {formData.department && (DEPARTMENT_SPECIALIZATION_MAP[formData.department] || []).map(spec => (
                                                <option key={spec} value={spec}>{spec}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Academic Year *</label>
                                        <select required
                                            className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.department ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                            value={formData.year} 
                                            onChange={(e) => setFormData({ ...formData, year: e.target.value, semester: '', division: '', rollNumber: '' })}
                                            disabled={!formData.department}
                                        >
                                            <option value="">Select Year</option>
                                            <option value="1">1</option>
                                            <option value="2">2</option>
                                            <option value="3">3</option>
                                            <option value="4">4</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Semester *</label>
                                        <select required
                                            className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.year ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                            value={formData.semester} 
                                            onChange={(e) => setFormData({ ...formData, semester: e.target.value, division: '', rollNumber: '' })}
                                            disabled={!formData.year}
                                        >
                                            <option value="">Select Semester</option>
                                            {formData.year && (YEAR_SEMESTER_MAP[formData.year] || []).map(s => (
                                                <option key={s} value={s}>{s}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Division (Auto-generated)</label>
                                        <input type="text" readOnly className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-gray-50 cursor-not-allowed"
                                            value={formData.division} placeholder="Auto-assigned" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Shift Timing *</label>
                                        <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.studentShiftTiming}
                                            onChange={(e) => setFormData({ ...formData, studentShiftTiming: e.target.value })}>
                                            <option value="">Select Shift Timing</option>
                                            <option value="7:30 AM – 2:30 PM">7:30 AM – 2:30 PM</option>
                                            <option value="9:30 AM – 4:20 PM">9:30 AM – 4:20 PM</option>
                                        </select>
                                    </div>
                                </div>
            </div>

                            <div>
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 4 — Parent / Guardian Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Father Name *</label>
                                        <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.fatherName} onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Mother Name *</label>
                                        <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.motherName} onChange={(e) => setFormData({ ...formData, motherName: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Parent Phone Number *</label>
                                        <input type="tel" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.parentPhoneNumber} onChange={(e) => setFormData({ ...formData, parentPhoneNumber: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Alternate Phone Number (Optional)</label>
                                        <input type="tel" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.parentAlternatePhone} onChange={(e) => setFormData({ ...formData, parentAlternatePhone: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Parent Email (Optional)</label>
                                        <input type="email" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.parentEmail} onChange={(e) => setFormData({ ...formData, parentEmail: e.target.value })} />
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 5 — Hostel Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="flex items-center">
                                        <input type="checkbox" className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                                            checked={formData.isHostelite} onChange={(e) => setFormData({ ...formData, isHostelite: e.target.checked })} id="isHostelite" />
                                        <label htmlFor="isHostelite" className="ml-2 text-sm font-medium text-gray-700 cursor-pointer">Is Hostelite?</label>
                                    </div>
                                    {formData.isHostelite && (
                                        <>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Hostel Name</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.hostelName} onChange={(e) => setFormData({ ...formData, hostelName: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Hostel Block</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.hostelBlock} onChange={(e) => setFormData({ ...formData, hostelBlock: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Floor Number</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.hostelFloor} onChange={(e) => setFormData({ ...formData, hostelFloor: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Room Number</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.roomNumber} onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Bed Number</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.bedNumber} onChange={(e) => setFormData({ ...formData, bedNumber: e.target.value })} />
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </>
                    )}

                    {/* Faculty Specific Fields (Teaching Staff) */}
                    {formData.role === 'faculty' && (
                        <>
                            {/* SECTION 3 — Academic & Professional Information */}
                            <div>
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 3 — Academic & Professional Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Joining Date *</label>
                                        <input type="date" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.joiningDate} onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Program *</label>
                                        <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.programs} onChange={(e) => setFormData({ ...formData, programs: e.target.value, course: '', department: '', specialization: '', assignedYear: '', assignedSemester: '', subjects: [] })}>
                                            <option value="">Select Program</option>
                                            {programsOptions.map(p => <option key={p} value={p}>{p}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Course *</label>
                                        <select required className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.programs ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                            value={formData.course} 
                                            onChange={(e) => setFormData({ ...formData, course: e.target.value, department: '', specialization: '', assignedYear: '', assignedSemester: '', subjects: [] })}
                                            disabled={!formData.programs}>
                                            <option value="">Select Course</option>
                                            {formData.programs && (PROGRAM_COURSE_MAP[formData.programs] || []).map(c => <option key={c} value={c}>{c}</option>)}
                                        </select>
                                    </div>
                                    {formData.facultyPosition !== 'Dean' && (
                                        <>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Department *</label>
                                                <select required={formData.facultyPosition !== 'Dean'} className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.course ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                                    value={formData.department} 
                                                    onChange={(e) => setFormData({ ...formData, department: e.target.value, specialization: 'Core', assignedYear: '', assignedSemester: '', subjects: [] })}
                                                    disabled={!formData.course}>
                                                    <option value="">Select Department</option>
                                                    {formData.course && (COURSE_DEPARTMENT_MAP[formData.course] || []).map(d => <option key={d} value={d}>{d}</option>)}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Specialization *</label>
                                                <select required={formData.facultyPosition !== 'Dean'} className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.department ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                                    value={formData.specialization} 
                                                    onChange={(e) => setFormData({ ...formData, specialization: e.target.value, assignedYear: '', assignedSemester: '', subjects: [] })}
                                                    disabled={!formData.department}>
                                                    <option value="Core">Core</option>
                                                    {formData.department && (DEPARTMENT_SPECIALIZATION_MAP[formData.department] || []).map(spec => <option key={spec} value={spec}>{spec}</option>)}
                                                </select>
                                            </div>
                                        </>
                                    )}
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Highest Qualification *</label>
                                        <input type="text" required placeholder="e.g., Ph.D., M.Tech" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.qualification} onChange={(e) => setFormData({ ...formData, qualification: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Area of Expertise *</label>
                                        <input type="text" required placeholder="e.g., Cybersecurity, NLP" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.areaOfExpertise} onChange={(e) => setFormData({ ...formData, areaOfExpertise: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Years of Experience *</label>
                                        <input type="number" min="0" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.experience} onChange={(e) => setFormData({ ...formData, experience: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Research Area (Optional)</label>
                                        <input type="text" placeholder="e.g., Neural Networks" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.researchArea} onChange={(e) => setFormData({ ...formData, researchArea: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Publications (Optional)</label>
                                        <input type="text" placeholder="Number or links separated by comma" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.publications} onChange={(e) => setFormData({ ...formData, publications: e.target.value })} />
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 4 — Teaching Assignment Information */}
                            {!['HOD', 'Dean'].includes(formData.facultyPosition) && (
                                <div className="mt-8">
                                    <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 4 — Teaching Assignment Information</h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700">Year Assigned *</label>
                                            <select required className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.specialization ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                                value={formData.assignedYear} 
                                                onChange={(e) => setFormData({ ...formData, assignedYear: e.target.value, assignedSemester: '', subjects: [] })}
                                                disabled={!formData.specialization}>
                                                <option value="">Select Year</option>
                                                <option value="1">1</option>
                                                <option value="2">2</option>
                                                <option value="3">3</option>
                                                <option value="4">4</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700">Semesters Assigned *</label>
                                            <select required className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.assignedYear ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                                value={formData.assignedSemester} 
                                                onChange={(e) => setFormData({ ...formData, assignedSemester: e.target.value, subjects: [] })}
                                                disabled={!formData.assignedYear}>
                                                <option value="">Select Semester</option>
                                                {formData.assignedYear && (YEAR_SEMESTER_MAP[formData.assignedYear] || []).map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                    
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-3">Divisions Assigned (Select Multiple)</label>
                                        {!formData.assignedSemester ? (
                                            <div className="p-6 border border-dashed border-gray-300 rounded-lg bg-gray-50 text-center text-gray-400 text-sm">
                                                ⬆️ Select Year and Semester above to view mapped divisions.
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2 max-h-48 overflow-y-auto p-4 border border-gray-300 rounded-lg bg-gray-50">
                                                {generateDivisions().map(division => (
                                                    <div key={division} onClick={() => toggleDivision(division)}
                                                        className={`cursor-pointer px-3 py-2 rounded-lg text-center text-sm font-medium transition-all ${formData.divisions.includes(division) ? 'bg-primary text-white ring-2 ring-blue-400' : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-300'}`}>
                                                        {division}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {formData.divisions?.length > 0 && <p className="mt-2 text-sm text-gray-600">Selected: <span className="font-semibold">{formData.divisions.length}</span> divisions</p>}
                                    </div>

                                    <div className="mt-4">
                                        <label className="block text-sm font-medium text-gray-700 mb-3">Subjects Assigned (Select Multiple)</label>
                                        {(!formData.programs || !formData.course || !formData.department || !formData.specialization || !formData.assignedYear || !formData.assignedSemester) ? (
                                            <div className="p-6 border border-dashed border-gray-300 rounded-lg bg-gray-50 text-center text-gray-400 text-sm">
                                                ⬆️ Select all academic fields (Program, Course, Department, Specialization, Year, Semester) to view mapped subjects.
                                            </div>
                                        ) : (
                                            <div className="max-h-96 overflow-y-auto p-4 border border-gray-300 rounded-lg bg-gray-50">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    {availableSubjects.map(subject => (
                                                        <div key={subject.subjectCode} onClick={() => toggleSubject(subject.subjectName + ' (' + subject.subjectCode + ')')}
                                                            className={`cursor-pointer px-4 py-3 rounded-lg text-sm font-medium transition-all ${formData.subjects.includes(subject.subjectName + ' (' + subject.subjectCode + ')') ? 'bg-green-500 text-white shadow-md ring-2 ring-green-300' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 shadow-sm'}`}>
                                                            <div className="flex justify-between items-center">
                                                                <span>{subject.subjectName}</span>
                                                                <span className={`text-xs px-2 py-1 rounded-full ${subject.isLab ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>{subject.subjectCode}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        {formData.subjects.length > 0 && <p className="mt-2 text-sm text-gray-600">Selected: <span className="font-semibold">{formData.subjects.length}</span> subjects</p>}
                                    </div>
                                </div>
                            )}

                            {/* SECTION 5 — Administrative Information */}
                            <div className="mt-8">
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 5 — Administrative Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Employment Type *</label>
                                        <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.employmentType} onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}>
                                            <option value="">Select Type</option>
                                            <option value="Full Time">Full Time</option>
                                            <option value="Part Time">Part Time</option>
                                            <option value="Contract">Contract</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Work Status *</label>
                                        <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.workStatus} onChange={(e) => setFormData({ ...formData, workStatus: e.target.value })}>
                                            <option value="">Select Status</option>
                                            <option value="Active">Active</option>
                                            <option value="On Leave">On Leave</option>
                                            <option value="Retired">Retired</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Shift Timing *</label>
                                        <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.shiftTiming} onChange={(e) => setFormData({ ...formData, shiftTiming: e.target.value })}>
                                            <option value="">Select Shift</option>
                                            <option value="7:30am to 2:30pm">7:30am to 2:30pm</option>
                                            <option value="9:30am to 4:20pm">9:30am to 4:20pm</option>
                                            <option value="Full Time">Full Time</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Office Room Number *</label>
                                        <input type="text" required placeholder="e.g., Room 402, Block B" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.officeRoomNumber} onChange={(e) => setFormData({ ...formData, officeRoomNumber: e.target.value })} />
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {/* Staff Specific Fields */}
                    {formData.role === 'staff' && (
                        <div className="space-y-8">

                            {/* SECTION 3 — Professional Information */}
                            <div>
                                <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 3 — Professional Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Joining Date</label>
                                        <input type="date" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.joiningDate} onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Position</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.staffPosition} onChange={(e) => setFormData({ ...formData, staffPosition: e.target.value, staffDepartment: '' })}>
                                            <option value="">Select Position</option>
                                            {Object.keys(STAFF_POSITION_CODES).map(p => <option key={p} value={p}>{p} (Code: {STAFF_POSITION_CODES[p]})</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Department</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.staffDepartment} onChange={(e) => setFormData({ ...formData, staffDepartment: e.target.value })}
                                            disabled={!formData.staffPosition || !STAFF_DEPARTMENT_MAP[formData.staffPosition]}>
                                            <option value="">{formData.staffPosition ? 'Select Department' : 'Select Position First'}</option>
                                            {formData.staffPosition && STAFF_DEPARTMENT_MAP[formData.staffPosition] && 
                                                STAFF_DEPARTMENT_MAP[formData.staffPosition].map(dept => (
                                                    <option key={dept} value={dept}>{dept}</option>
                                                ))
                                            }
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Employment Type</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.employmentType} onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}>
                                            <option value="">Select Type</option>
                                            <option value="Full Time">Full Time</option>
                                            <option value="Part Time">Part Time</option>
                                            <option value="Contract">Contract</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Work Status</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.workStatus} onChange={(e) => setFormData({ ...formData, workStatus: e.target.value })}>
                                            <option value="">Select Status</option>
                                            <option value="Active">Active</option>
                                            <option value="On Leave">On Leave</option>
                                            <option value="Retired">Retired</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Shift Timing</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.shiftTiming} onChange={(e) => setFormData({ ...formData, shiftTiming: e.target.value })}>
                                            <option value="">Select Shift</option>
                                            <option value="7:30 AM – 2:30 PM">7:30 AM – 2:30 PM</option>
                                            <option value="9:30 AM – 4:20 PM">9:30 AM – 4:20 PM</option>
                                            <option value="Full Time">Full Time</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Office Location</label>
                                        <input type="text" placeholder="e.g., Block A, Room 101" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                            value={formData.officeRoomNumber} onChange={(e) => setFormData({ ...formData, officeRoomNumber: e.target.value })} />
                                    </div>
                                </div>
                            </div>

                            {/* SECTION 4 — Role-Specific Information */}
                            {formData.staffPosition && (
                                <div>
                                    <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 4 — Role-Specific Information</h2>
                                    <p className="text-sm text-gray-500 mb-4">Fields below are specific to: <strong>{formData.staffPosition}</strong></p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                                        {/* Registrar */}
                                        {formData.staffPosition === 'Registrar' && (<>
                                            <div className="md:col-span-2">
                                                <label className="block text-sm font-medium text-gray-700 mb-3">University Section Assigned (Select Multiple)</label>
                                                <div className="p-4 border border-gray-300 rounded-lg bg-gray-50 max-h-60 overflow-y-auto">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                        {['Academic Affairs', 'Admissions', 'Records Management'].map(section => (
                                                            <div key={section} onClick={() => {
                                                                    const current = formData.universitySectionAssigned || [];
                                                                    const updated = current.includes(section) 
                                                                        ? current.filter(s => s !== section) 
                                                                        : [...current, section];
                                                                    setFormData({ ...formData, universitySectionAssigned: updated });
                                                                }}
                                                                className={`cursor-pointer px-4 py-3 rounded-lg text-sm font-medium transition-all ${formData.universitySectionAssigned?.includes(section) ? 'bg-green-500 text-white shadow-md ring-2 ring-green-300' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 shadow-sm'}`}>
                                                                <div className="flex justify-between items-center">
                                                                    <span>{section}</span>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                                {formData.universitySectionAssigned?.length > 0 && <p className="mt-2 text-sm text-gray-600">Selected: <span className="font-semibold">{formData.universitySectionAssigned.length}</span> sections</p>}
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Document Authorization Level</label>
                                                <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                    value={formData.documentAuthorizationLevel} onChange={(e) => setFormData({ ...formData, documentAuthorizationLevel: e.target.value })}>
                                                    <option value="">Select Level</option>
                                                    <option value="Level 1 – Verify">Level 1 – Verify</option>
                                                    <option value="Level 2 – Approve">Level 2 – Approve</option>
                                                    <option value="Level 3 – Final Authorization">Level 3 – Final Authorization</option>
                                                </select>
                                            </div>
                                            {[
                                                ['Academic Calendar Management Access', 'academicCalendarManagementAccess'],
                                                ['Student Records Management Access', 'studentRecordsManagementAccess'],
                                                ['Degree / Certificate Issuance Authority', 'degreeCertificateIssuanceAuthority'],
                                            ].map(([label, field]) => (
                                                <div key={field}>
                                                    <label className="block text-sm font-medium text-gray-700">{label}</label>
                                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                        value={formData[field]} onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}>
                                                        <option value="">Select</option>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                    </select>
                                                </div>
                                            ))}
                                        </>)}

                                        {/* Examination Officer */}
                                        {formData.staffPosition === 'Examination Officer' && (<>
                                            <div className="md:col-span-2">
                                                <label className="block text-sm font-medium text-gray-700 mb-3">Exam Section Assigned (Select Multiple)</label>
                                                <div className="p-4 border border-gray-300 rounded-lg bg-gray-50 max-h-60 overflow-y-auto">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                        {['UG Exams', 'PG Exams', 'Diploma Exams'].map(section => (
                                                            <div key={section} onClick={() => {
                                                                    const current = formData.examSectionAssigned || [];
                                                                    const updated = current.includes(section) 
                                                                        ? current.filter(s => s !== section) 
                                                                        : [...current, section];
                                                                    setFormData({ ...formData, examSectionAssigned: updated });
                                                                }}
                                                                className={`cursor-pointer px-4 py-3 rounded-lg text-sm font-medium transition-all ${formData.examSectionAssigned?.includes(section) ? 'bg-green-500 text-white shadow-md ring-2 ring-green-300' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 shadow-sm'}`}>
                                                                <div className="flex justify-between items-center">
                                                                    <span>{section}</span>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                                {formData.examSectionAssigned?.length > 0 && <p className="mt-2 text-sm text-gray-600">Selected: <span className="font-semibold">{formData.examSectionAssigned.length}</span> sections</p>}
                                            </div>
                                            {[
                                                ['Result Management Access', 'resultManagementAccess'],
                                                ['Exam Schedule Management Access', 'examScheduleManagementAccess'],
                                                ['Question Paper Upload Authority', 'questionPaperUploadAuthority'],
                                                ['Exam Hall Allocation Authority', 'examHallAllocationAuthority'],
                                                ['Result Publication Authority', 'resultPublicationAuthority'],
                                            ].map(([label, field]) => (
                                                <div key={field}>
                                                    <label className="block text-sm font-medium text-gray-700">{label}</label>
                                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                        value={formData[field]} onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}>
                                                        <option value="">Select</option>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                    </select>
                                                </div>
                                            ))}
                                        </>)}

                                        {/* Librarian */}
                                        {formData.staffPosition === 'Librarian' && (<>
                                            <div className="md:col-span-2">
                                                <label className="block text-sm font-medium text-gray-700 mb-3">Library Section Assigned (Select Multiple)</label>
                                                <div className="p-4 border border-gray-300 rounded-lg bg-gray-50 max-h-60 overflow-y-auto">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                        {['Books', 'Journals', 'Digital Library', 'Research Papers'].map(section => (
                                                            <div key={section} onClick={() => {
                                                                    const current = formData.librarySectionAssigned || [];
                                                                    const updated = current.includes(section) 
                                                                        ? current.filter(s => s !== section) 
                                                                        : [...current, section];
                                                                    setFormData({ ...formData, librarySectionAssigned: updated });
                                                                }}
                                                                className={`cursor-pointer px-4 py-3 rounded-lg text-sm font-medium transition-all ${formData.librarySectionAssigned?.includes(section) ? 'bg-green-500 text-white shadow-md ring-2 ring-green-300' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 shadow-sm'}`}>
                                                                <div className="flex justify-between items-center">
                                                                    <span>{section}</span>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                                {formData.librarySectionAssigned?.length > 0 && <p className="mt-2 text-sm text-gray-600">Selected: <span className="font-semibold">{formData.librarySectionAssigned.length}</span> sections</p>}
                                            </div>
                                            {[
                                                ['Book Inventory Access', 'bookInventoryAccess'],
                                                ['Book Issue / Return Management Access', 'bookIssueReturnManagementAccess'],
                                                ['Digital Library Management Access', 'digitalLibraryManagementAccess'],
                                                ['Library Membership Management', 'libraryMembershipManagement'],
                                            ].map(([label, field]) => (
                                                <div key={field}>
                                                    <label className="block text-sm font-medium text-gray-700">{label}</label>
                                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                        value={formData[field]} onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}>
                                                        <option value="">Select</option>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                    </select>
                                                </div>
                                            ))}
                                        </>)}

                                        {/* IT Administrator */}
                                        {formData.staffPosition === 'IT Administrator' && (<>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">System Access Level</label>
                                                <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                    value={formData.systemAccessLevel} onChange={(e) => setFormData({ ...formData, systemAccessLevel: e.target.value })}>
                                                    <option value="">Select Level</option>
                                                    <option value="Basic Admin">Basic Admin</option>
                                                    <option value="System Admin">System Admin</option>
                                                    <option value="Super Admin">Super Admin</option>
                                                </select>
                                            </div>
                                            {[
                                                ['Server Management Access', 'serverManagementAccess'],
                                                ['Database Management Access', 'databaseManagementAccess'],
                                                ['Network Management Access', 'networkManagementAccess'],
                                                ['System Maintenance Authority', 'systemMaintenanceAuthority'],
                                                ['User Account Management Access', 'userAccountManagementAccess'],
                                            ].map(([label, field]) => (
                                                <div key={field}>
                                                    <label className="block text-sm font-medium text-gray-700">{label}</label>
                                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                        value={formData[field]} onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}>
                                                        <option value="">Select</option>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                    </select>
                                                </div>
                                            ))}
                                        </>)}

                                        {/* Hostel Warden */}
                                        {formData.staffPosition === 'Hostel Warden' && (<>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Hostel Name</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.hostelName} onChange={(e) => setFormData({ ...formData, hostelName: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Hostel Block</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.hostelBlock} onChange={(e) => setFormData({ ...formData, hostelBlock: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Floor Number</label>
                                                <input type="text" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.hostelFloor} onChange={(e) => setFormData({ ...formData, hostelFloor: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Room Responsibility Range <span className="text-gray-400 text-xs">(e.g. 101-120)</span></label>
                                                <input type="text" placeholder="e.g. 101-120" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.roomResponsibilityRange} onChange={(e) => setFormData({ ...formData, roomResponsibilityRange: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Hostel Capacity</label>
                                                <input type="number" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                                    value={formData.hostelCapacity} onChange={(e) => setFormData({ ...formData, hostelCapacity: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Hostel Gender</label>
                                                <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                    value={formData.hostelGender} onChange={(e) => setFormData({ ...formData, hostelGender: e.target.value })}>
                                                    <option value="">Select</option>
                                                    <option value="Boys Hostel">Boys Hostel</option>
                                                    <option value="Girls Hostel">Girls Hostel</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Hostel Discipline Management Access</label>
                                                <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                    value={formData.hostelDisciplineManagementAccess} onChange={(e) => setFormData({ ...formData, hostelDisciplineManagementAccess: e.target.value })}>
                                                    <option value="">Select</option>
                                                    <option value="Yes">Yes</option>
                                                    <option value="No">No</option>
                                                </select>
                                            </div>
                                        </>)}

                                        {/* Finance Officer */}
                                        {formData.staffPosition === 'Finance Officer' && (<>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Financial Authority Level</label>
                                                <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                    value={formData.financialAuthorityLevel} onChange={(e) => setFormData({ ...formData, financialAuthorityLevel: e.target.value })}>
                                                    <option value="">Select Level</option>
                                                    <option value="Level 1 – Processing">Level 1 – Processing</option>
                                                    <option value="Level 2 – Approval">Level 2 – Approval</option>
                                                    <option value="Level 3 – Final Authorization">Level 3 – Final Authorization</option>
                                                </select>
                                            </div>
                                            {[
                                                ['Budget Management Access', 'budgetManagementAccess'],
                                                ['Fee Collection Management', 'feeCollectionManagement'],
                                                ['Scholarship Management Access', 'scholarshipManagementAccess'],
                                                ['Financial Report Access', 'financialReportAccess'],
                                            ].map(([label, field]) => (
                                                <div key={field}>
                                                    <label className="block text-sm font-medium text-gray-700">{label}</label>
                                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                        value={formData[field]} onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}>
                                                        <option value="">Select</option>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                    </select>
                                                </div>
                                            ))}
                                        </>)}

                                        {/* Placement Officer */}
                                        {formData.staffPosition === 'Placement Officer' && (<>
                                            {[
                                                ['Company Coordination Access', 'companyCoordinationAccess'],
                                                ['Placement Database Access', 'placementDatabaseAccess'],
                                                ['Internship Management Access', 'internshipManagementAccess'],
                                                ['Student Placement Eligibility Management', 'studentPlacementEligibilityManagement'],
                                                ['Company Visit Scheduling Access', 'companyVisitSchedulingAccess'],
                                            ].map(([label, field]) => (
                                                <div key={field}>
                                                    <label className="block text-sm font-medium text-gray-700">{label}</label>
                                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                        value={formData[field]} onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}>
                                                        <option value="">Select</option>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                    </select>
                                                </div>
                                            ))}
                                        </>)}

                                        {/* Transport Manager */}
                                        {formData.staffPosition === 'Transport Manager' && (<>
                                            {[
                                                ['Fleet Management Access', 'fleetManagementAccess'],
                                                ['Route Management Access', 'routeManagementAccess'],
                                                ['Vehicle Allocation Management', 'vehicleAllocationManagement'],
                                                ['Driver Assignment Access', 'driverAssignmentAccess'],
                                                ['Transport Schedule Management', 'transportScheduleManagement'],
                                            ].map(([label, field]) => (
                                                <div key={field}>
                                                    <label className="block text-sm font-medium text-gray-700">{label}</label>
                                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                        value={formData[field]} onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}>
                                                        <option value="">Select</option>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                    </select>
                                                </div>
                                            ))}
                                        </>)}

                                        {/* Security Officer */}
                                        {formData.staffPosition === 'Security Officer' && (<>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700">Security Zone</label>
                                                <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                    value={formData.securityZone} onChange={(e) => setFormData({ ...formData, securityZone: e.target.value })}>
                                                    <option value="">Select Zone</option>
                                                    <option value="Academic Block">Academic Block</option>
                                                    <option value="Hostel Area">Hostel Area</option>
                                                    <option value="Administrative Block">Administrative Block</option>
                                                    <option value="Entire Campus">Entire Campus</option>
                                                </select>
                                            </div>
                                            {[
                                                ['Surveillance Access', 'surveillanceAccess'],
                                                ['Incident Reporting Access', 'incidentReportingAccess'],
                                                ['Security Staff Management Access', 'securityStaffManagementAccess'],
                                                ['Emergency Response Authority', 'emergencyResponseAuthority'],
                                            ].map(([label, field]) => (
                                                <div key={field}>
                                                    <label className="block text-sm font-medium text-gray-700">{label}</label>
                                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                                        value={formData[field]} onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}>
                                                        <option value="">Select</option>
                                                        <option value="Yes">Yes</option>
                                                        <option value="No">No</option>
                                                    </select>
                                                </div>
                                            ))}
                                        </>)}

                                    </div>
                                </div>
                            )}
                        </div>
                    )}


                    {/* Admin Specific Fields */}
                    {formData.role === 'admin' && (
                        <div>
                            <h2 className="text-xl font-bold mb-4 text-primary border-b-2 border-primary pb-2">SECTION 3 — Administrative Information</h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Joining Date</label>
                                    <input type="date" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                        value={formData.joiningDate} onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Admin Role</label>
                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                        value={formData.adminRole} onChange={(e) => setFormData({ ...formData, adminRole: e.target.value })}>
                                        <option value="">Select Role</option>
                                        <option value="Super Admin">Super Admin</option>
                                        <option value="System Admin">System Admin</option>
                                        <option value="Academic Admin">Academic Admin</option>
                                        <option value="Department Admin">Department Admin</option>
                                    </select>
                                </div>
                                {(formData.adminRole === 'Department Admin' || formData.adminRole === 'Super Admin' || formData.adminDepartment) && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Department</label>
                                        <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.adminDepartment} onChange={(e) => setFormData({ ...formData, adminDepartment: e.target.value })}>
                                            <option value="">Select Department</option>
                                            {['CSE', 'IT', 'AI & DS', 'ECE', 'Mechanical', 'Civil', 'Electrical', 'Management', 'Law', 'Design'].map(dept => <option key={dept} value={dept}>{dept}</option>)}
                                        </select>
                                    </div>
                                )}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Employment Level</label>
                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                        value={formData.adminEmploymentLevel} onChange={(e) => setFormData({ ...formData, adminEmploymentLevel: e.target.value })}>
                                        <option value="">Select Level</option>
                                        <option value="Permanent">Permanent</option>
                                        <option value="Temporary">Temporary</option>
                                        <option value="Contract">Contract</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Work Status</label>
                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                        value={formData.adminWorkStatus} onChange={(e) => setFormData({ ...formData, adminWorkStatus: e.target.value })}>
                                        <option value="">Select Status</option>
                                        <option value="Active">Active</option>
                                        <option value="On Leave">On Leave</option>
                                        <option value="Suspended">Suspended</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Office Location</label>
                                    <input type="text" placeholder="e.g., Admin Block, Room 201" className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                        value={formData.officeLocation} onChange={(e) => setFormData({ ...formData, officeLocation: e.target.value })} />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700">Shift Timing</label>
                                    <select className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                        value={formData.adminShiftTiming} onChange={(e) => setFormData({ ...formData, adminShiftTiming: e.target.value })}>
                                        <option value="">Select Timing</option>
                                        <option value="7:30 AM – 2:30 PM">7:30 AM – 2:30 PM</option>
                                        <option value="9:30 AM – 4:20 PM">9:30 AM – 4:20 PM</option>
                                        <option value="Full Time">Full Time</option>
                                    </select>
                                </div>
                            </div>

                            <h2 className="text-xl font-bold mt-8 mb-4 text-primary border-b-2 border-primary pb-2">SECTION 4 — Admin Privileges / System Permissions</h2>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-3">Permissions (Select Multiple)</label>
                                <div className="p-4 border border-gray-300 rounded-lg bg-gray-50 max-h-60 overflow-y-auto">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {[
                                            'User Management Access',
                                            'Student Records Management',
                                            'Teaching Staff Management',
                                            'Non-Teaching Staff Management',
                                            'Timetable Management',
                                            'Academic Calendar Management',
                                            'Subject Master Management',
                                            'System Configuration Access',
                                            'Database Management Access'
                                        ].map(permission => (
                                            <div key={permission} onClick={() => {
                                                    const current = formData.permissions || [];
                                                    const updated = current.includes(permission) 
                                                        ? current.filter(p => p !== permission) 
                                                        : [...current, permission];
                                                    setFormData({ ...formData, permissions: updated });
                                                }}
                                                className={`cursor-pointer px-4 py-3 rounded-lg text-sm font-medium transition-all ${formData.permissions?.includes(permission) ? 'bg-green-500 text-white shadow-md ring-2 ring-green-300' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 shadow-sm'}`}>
                                                <div className="flex justify-between items-center">
                                                    <span>{permission}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                {formData.permissions?.length > 0 && <p className="mt-2 text-sm text-gray-600">Selected: <span className="font-semibold">{formData.permissions.length}</span> privileges</p>}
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
