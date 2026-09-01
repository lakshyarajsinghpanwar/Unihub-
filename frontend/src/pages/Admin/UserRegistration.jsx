import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useNavigate } from 'react-router-dom';
import { FaEye, FaEyeSlash, FaShieldAlt, FaCheck, FaLock } from 'react-icons/fa';
import { STAFF_POSITION_CODES } from '../../constants/staffPositionCodes';
import { ALL_ADMIN_PERMISSIONS, ADMIN_ROLE_PERMISSIONS, getPermissionsForAdminRole } from '../../constants/adminPermissions';
import {
    PROGRAM_OPTIONS,
    YEAR_SEMESTER_MAP,
    DEPT_SHORT_FORM,
    DEPARTMENT_SPECIALIZATION_MAP,
    PROGRAM_COURSE_MAP,
    COURSE_DEPARTMENT_MAP,
    getDepartmentsForCourse,
    getSpecializationsForDepartment,
    generateDivisions
} from '../../constants/academicHierarchy';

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
    const [dbHierarchy, setDbHierarchy] = useState([]);
    const [dbDepartments, setDbDepartments] = useState([]);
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
        idType: 'Aadhaar Card',
        idNumber: '',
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
        admissionType: 'Regular',
        department: '',
        course: '',
        semester: '',
        year: '',
        division: '',
        studentSpecialization: '',

        // Student Academic History (10th / 12th / Diploma / UG)
        tenthSchoolName: '',
        tenthBoard: '',
        tenthPassingYear: '',
        tenthPercentage: '',
        tenthScoreType: 'Percentage',
        twelfthSchoolName: '',
        twelfthBoard: '',
        twelfthPassingYear: '',
        twelfthPercentage: '',
        twelfthScoreType: 'Percentage',
        diplomaCollegeName: '',
        diplomaUniversity: '',
        diplomaPassingYear: '',
        diplomaPercentage: '',
        diplomaBranch: '',
        ugCollegeName: '',
        ugUniversity: '',
        ugPassingYear: '',
        ugPercentage: '',
        ugDegree: '',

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
    const [hostelTree, setHostelTree] = useState([]);

    const currentYear = new Date().getFullYear();
    const YEAR_OPTIONS = Array.from({ length: 45 }, (_, i) => currentYear - i);

    const facultyPositions = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer', 'HOD', 'Dean', 'Teaching Assistant', 'Lab Instructor'];
    const staffPositions = ['Registrar', 'Administrative Officer', 'Examination Officer', 'Librarian', 'IT Administrator', 'Hostel Warden', 'Finance Officer', 'Placement Officer', 'Transport Manager', 'Security Officer'];
    const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    const staffTypes = ['Administrative', 'Technical', 'Support', 'Maintenance', 'Security', 'Other'];

    // Auto-derive staff department from position mapping
    useEffect(() => {
        if (formData.role === 'staff' && formData.staffPosition) {
            const mapped = STAFF_DEPARTMENT_MAP[formData.staffPosition] || [];
            if (mapped.length > 0 && (!formData.staffDepartment || !mapped.includes(formData.staffDepartment))) {
                setFormData(prev => ({ ...prev, staffDepartment: mapped[0] }));
            }
        }
    }, [formData.staffPosition, formData.role]);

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

    // Fetch Dynamic Academic Master Hierarchy, Departments, and Hostel Tree from Database on mount
    useEffect(() => {
        const fetchMasterData = async () => {
            try {
                const token = localStorage.getItem('token');
                const [hierRes, deptRes, hostelRes] = await Promise.allSettled([
                    axios.get('http://localhost:5001/api/academic-master/hierarchy', {
                        headers: { Authorization: `Bearer ${token}` }
                    }),
                    axios.get('http://localhost:5001/api/academic-master/departments', {
                        headers: { Authorization: `Bearer ${token}` }
                    }),
                    axios.get('http://localhost:5001/api/hostel-admin/availability', {
                        headers: { Authorization: `Bearer ${token}` }
                    })
                ]);
                if (hierRes.status === 'fulfilled' && Array.isArray(hierRes.value?.data)) {
                    setDbHierarchy(hierRes.value.data);
                }
                if (deptRes.status === 'fulfilled' && Array.isArray(deptRes.value?.data)) {
                    setDbDepartments(deptRes.value.data);
                }
                if (hostelRes.status === 'fulfilled' && Array.isArray(hostelRes.value?.data)) {
                    setHostelTree(hostelRes.value.data);
                }
            } catch (err) {
                console.warn('Using fallback master data constants:', err.message);
            }
        };
        fetchMasterData();
    }, []);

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

    // Fetch subjects from DB Curriculum / Subject Master when all academic fields are selected
    useEffect(() => {
        const fetchSubjects = async () => {
            const { role, programs, course, department, specialization, assignedYear, assignedSemester } = formData;
            if (role === 'faculty' && programs && course && department && specialization && assignedYear && assignedSemester) {
                try {
                    const token = localStorage.getItem('token');
                    const { data } = await axios.get(`http://localhost:5001/api/academic-master/curriculum/subjects`, {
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
                    const generatedEmail = data.email || `${data.staffId.toLowerCase()}@university.edu`;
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

    // Auto-assign permissions strictly based on Admin Role
    useEffect(() => {
        if (formData.role === 'admin') {
            const assignedPermissions = getPermissionsForAdminRole(formData.adminRole);
            setFormData(prev => ({ ...prev, permissions: assignedPermissions }));
        }
    }, [formData.adminRole, formData.role]);

    // Clear adminDepartment when switching away from Department Admin
    useEffect(() => {
        if (formData.adminRole !== 'Department Admin') {
            setFormData(prev => ({ ...prev, adminDepartment: '' }));
        }
    }, [formData.adminRole]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Front-end validation: Department is required for Department Admin
        if (formData.role === 'admin' && formData.adminRole === 'Department Admin' && !formData.adminDepartment) {
            toast.error('Please select a department for Department Admin role.');
            return;
        }

        setLoading(true);

        try {
            const token = localStorage.getItem('token');
            const dataToSend = { ...formData };

            // Clean up data based on role
            if (formData.role === 'student') {
                const currentYr = new Date().getFullYear();
                // Validate 10th
                if (formData.tenthPassingYear && (Number(formData.tenthPassingYear) > currentYr || Number(formData.tenthPassingYear) < 1980)) {
                    toast.error(`10th Completion Year must be a valid year up to ${currentYr}`);
                    setLoading(false);
                    return;
                }
                if (formData.tenthPercentage && (Number(formData.tenthPercentage) < 0 || Number(formData.tenthPercentage) > 100)) {
                    toast.error('10th Percentage / CGPA must be between 0 and 100');
                    setLoading(false);
                    return;
                }
                // Validate 12th if regular UG
                if (formData.admissionType === 'Regular' && formData.programs === 'UG') {
                    if (formData.twelfthPassingYear && formData.tenthPassingYear && Number(formData.twelfthPassingYear) < Number(formData.tenthPassingYear) + 2) {
                        toast.error('12th Completion Year must be at least 2 years after 10th Completion Year');
                        setLoading(false);
                        return;
                    }
                    if (formData.twelfthPercentage && (Number(formData.twelfthPercentage) < 0 || Number(formData.twelfthPercentage) > 100)) {
                        toast.error('12th Percentage / CGPA must be between 0 and 100');
                        setLoading(false);
                        return;
                    }
                }

                dataToSend.academicHistory = {
                    tenth: {
                        schoolName: formData.tenthSchoolName,
                        board: formData.tenthBoard,
                        passingYear: formData.tenthPassingYear ? Number(formData.tenthPassingYear) : undefined,
                        percentage: formData.tenthPercentage ? Number(formData.tenthPercentage) : undefined,
                        scoreType: formData.tenthScoreType || 'Percentage',
                        scoreValue: formData.tenthPercentage ? Number(formData.tenthPercentage) : undefined,
                        qualificationType: '10th / Secondary'
                    },
                    twelfth: {
                        schoolName: formData.twelfthSchoolName,
                        board: formData.twelfthBoard,
                        passingYear: formData.twelfthPassingYear ? Number(formData.twelfthPassingYear) : undefined,
                        percentage: formData.twelfthPercentage ? Number(formData.twelfthPercentage) : undefined,
                        scoreType: formData.twelfthScoreType || 'Percentage',
                        scoreValue: formData.twelfthPercentage ? Number(formData.twelfthPercentage) : undefined,
                        qualificationType: '12th / Higher Secondary'
                    },
                    diploma: {
                        collegeName: formData.diplomaCollegeName,
                        universityBoard: formData.diplomaUniversity,
                        passingYear: formData.diplomaPassingYear ? Number(formData.diplomaPassingYear) : undefined,
                        percentage: formData.diplomaPercentage ? Number(formData.diplomaPercentage) : undefined,
                        branch: formData.diplomaBranch
                    },
                    undergraduate: {
                        collegeName: formData.ugCollegeName,
                        university: formData.ugUniversity,
                        passingYear: formData.ugPassingYear ? Number(formData.ugPassingYear) : undefined,
                        percentage: formData.ugPercentage ? Number(formData.ugPercentage) : undefined,
                        degree: formData.ugDegree
                    }
                };

                // Delete temporary flat form fields
                delete dataToSend.tenthSchoolName;
                delete dataToSend.tenthBoard;
                delete dataToSend.tenthPassingYear;
                delete dataToSend.tenthPercentage;
                delete dataToSend.tenthScoreType;
                delete dataToSend.twelfthSchoolName;
                delete dataToSend.twelfthBoard;
                delete dataToSend.twelfthPassingYear;
                delete dataToSend.twelfthPercentage;
                delete dataToSend.twelfthScoreType;
                delete dataToSend.diplomaCollegeName;
                delete dataToSend.diplomaUniversity;
                delete dataToSend.diplomaPassingYear;
                delete dataToSend.diplomaPercentage;
                delete dataToSend.diplomaBranch;
                delete dataToSend.ugCollegeName;
                delete dataToSend.ugUniversity;
                delete dataToSend.ugPassingYear;
                delete dataToSend.ugPercentage;
                delete dataToSend.ugDegree;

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
                delete dataToSend.admissionType;
                delete dataToSend.studentSpecialization;
                delete dataToSend.semester;
                delete dataToSend.year;
                delete dataToSend.division;
                delete dataToSend.fatherName;
                delete dataToSend.motherName;
                delete dataToSend.parentPhoneNumber;
                delete dataToSend.parentAlternatePhone;
                delete dataToSend.parentEmail;
                delete dataToSend.isHostelite;
                delete dataToSend.hostelBlock;
                delete dataToSend.hostelFloor;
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
                delete dataToSend.academicHistory;
                [
                    'tenthSchoolName', 'tenthBoard', 'tenthPassingYear', 'tenthPercentage', 'tenthScoreType',
                    'twelfthSchoolName', 'twelfthBoard', 'twelfthPassingYear', 'twelfthPercentage', 'twelfthScoreType',
                    'diplomaCollegeName', 'diplomaUniversity', 'diplomaPassingYear', 'diplomaPercentage', 'diplomaBranch',
                    'ugCollegeName', 'ugUniversity', 'ugPassingYear', 'ugPercentage', 'ugDegree'
                ].forEach(k => delete dataToSend[k]);
            } else if (formData.role === 'staff') {
                delete dataToSend.enrollmentNo;
                delete dataToSend.rollNumber;
                delete dataToSend.admissionYear;
                delete dataToSend.admissionType;
                delete dataToSend.studentSpecialization;
                delete dataToSend.course;
                delete dataToSend.programs;
                delete dataToSend.semester;
                delete dataToSend.year;
                delete dataToSend.division;
                delete dataToSend.fatherName;
                delete dataToSend.motherName;
                delete dataToSend.parentPhoneNumber;
                delete dataToSend.parentAlternatePhone;
                delete dataToSend.parentEmail;
                delete dataToSend.isHostelite;
                delete dataToSend.academicHistory;
                [
                    'tenthSchoolName', 'tenthBoard', 'tenthPassingYear', 'tenthPercentage', 'tenthScoreType',
                    'twelfthSchoolName', 'twelfthBoard', 'twelfthPassingYear', 'twelfthPercentage', 'twelfthScoreType',
                    'diplomaCollegeName', 'diplomaUniversity', 'diplomaPassingYear', 'diplomaPercentage', 'diplomaBranch',
                    'ugCollegeName', 'ugUniversity', 'ugPassingYear', 'ugPercentage', 'ugDegree'
                ].forEach(k => delete dataToSend[k]);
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
                                <label className="block text-sm font-medium text-gray-700">Identification Type *</label>
                                <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                    value={formData.idType} onChange={(e) => setFormData({ ...formData, idType: e.target.value })}>
                                    <option value="Aadhaar Card">Aadhaar Card</option>
                                    <option value="PAN Card">PAN Card</option>
                                    <option value="Passport">Passport</option>
                                    <option value="Voter ID">Voter ID</option>
                                    <option value="Driving License">Driving License</option>
                                    <option value="ABC ID">ABC ID (Academic Bank of Credits)</option>
                                    <option value="National ID">National ID</option>
                                    <option value="Other">Other Official ID</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">{formData.idType || 'Identification'} Number *</label>
                                <input type="text" required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    value={formData.idNumber || formData.nationalId} 
                                    placeholder={formData.idType === 'Aadhaar Card' ? 'e.g. 1234-5678-9012' : formData.idType === 'PAN Card' ? 'e.g. ABCDE1234F' : 'Enter ID number'}
                                    onChange={(e) => setFormData({ ...formData, idNumber: e.target.value, nationalId: e.target.value })} />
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
                                            value={formData.programs} onChange={(e) => setFormData({ ...formData, programs: e.target.value, course: '', department: '', studentSpecialization: '', year: '', semester: '', division: '', rollNumber: '' })}>
                                            <option value="">Select Program</option>
                                            {(dbHierarchy.length > 0 ? dbHierarchy.map(p => p.name) : PROGRAM_OPTIONS).map(p => <option key={p} value={p}>{p}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Course *</label>
                                        <select required
                                            className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.programs ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                            value={formData.course} 
                                            onChange={(e) => {
                                                const selectedCourse = e.target.value;
                                                let courseDepartments = [];
                                                if (dbHierarchy.length > 0) {
                                                    const progObj = dbHierarchy.find(p => p.name === formData.programs);
                                                    const courseObj = progObj?.courses.find(c => c.name === selectedCourse);
                                                    courseDepartments = courseObj?.departments.map(d => d.name) || [];
                                                }
                                                if (courseDepartments.length === 0) {
                                                    courseDepartments = getDepartmentsForCourse(selectedCourse);
                                                }
                                                const autoDepartment = courseDepartments.length === 1 ? courseDepartments[0] : '';
                                                setFormData({ ...formData, course: selectedCourse, department: autoDepartment, studentSpecialization: autoDepartment ? 'Core' : '', year: '', semester: '', division: '', rollNumber: '' });
                                            }}
                                            disabled={!formData.programs}
                                        >
                                            <option value="">Select Course</option>
                                            {(() => {
                                                if (!formData.programs) return null;
                                                const progObj = dbHierarchy.find(p => p.name === formData.programs);
                                                const courseList = progObj ? progObj.courses.map(c => c.name) : (PROGRAM_COURSE_MAP[formData.programs] || []);
                                                return courseList.map(c => <option key={c} value={c}>{c}</option>);
                                            })()}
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
                                            {(() => {
                                                if (!formData.course) return null;
                                                let deptList = [];
                                                const progObj = dbHierarchy.find(p => p.name === formData.programs);
                                                const courseObj = progObj?.courses.find(c => c.name === formData.course);
                                                if (courseObj && courseObj.departments?.length > 0) {
                                                    deptList = courseObj.departments.map(d => d.name);
                                                } else {
                                                    deptList = COURSE_DEPARTMENT_MAP[formData.course] || [];
                                                }
                                                return deptList.map(d => <option key={d} value={d}>{d}</option>);
                                            })()}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Specialization *</label>
                                        <select required
                                            className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.department ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                            value={formData.studentSpecialization || 'Core'} 
                                            onChange={(e) => setFormData({ ...formData, studentSpecialization: e.target.value, year: '', semester: '', division: '', rollNumber: '' })}
                                            disabled={!formData.department}
                                        >
                                            <option value="Core">Core</option>
                                            {(() => {
                                                if (!formData.department) return null;
                                                let specList = [];
                                                const progObj = dbHierarchy.find(p => p.name === formData.programs);
                                                const courseObj = progObj?.courses.find(c => c.name === formData.course);
                                                const deptObj = courseObj?.departments.find(d => d.name === formData.department);
                                                if (deptObj && deptObj.specializations?.length > 0) {
                                                    specList = deptObj.specializations.filter(s => s !== 'Core');
                                                } else {
                                                    specList = getSpecializationsForDepartment(formData.department);
                                                }
                                                return specList.map(spec => (
                                                    <option key={spec} value={spec}>{spec}</option>
                                                ));
                                            })()}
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
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Admission Pathway / Entry Type *</label>
                                        <select required className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.admissionType}
                                            onChange={(e) => setFormData({ ...formData, admissionType: e.target.value })}>
                                            <option value="Regular">Regular Admission (10th + 12th)</option>
                                            <option value="Lateral Entry">Lateral Entry (Direct 2nd Year via Diploma)</option>
                                            <option value="Diploma Entry">Diploma Entry (Post 10th)</option>
                                            <option value="Transfer">Transfer Student</option>
                                            <option value="International">International Student</option>
                                        </select>
                                    </div>
                                </div>

                                {/* ── Academic History Sub-Cards ────────────────────────── */}
                                <div className="mt-6 space-y-6">
                                    {/* 10th / Secondary Education Card */}
                                    <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-5 space-y-4">
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-bold text-emerald-900 text-base flex items-center gap-2">
                                                <span>🏫</span> 10th / Secondary Education Details <span className="text-rose-500 text-xs">* Required</span>
                                            </h3>
                                            <span className="text-xs font-semibold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">Mandatory</span>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                            <div className="lg:col-span-2">
                                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">10th School / Institute Name *</label>
                                                <input type="text" required={formData.role === 'student'} className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                    placeholder="e.g. St. Xavier High School"
                                                    value={formData.tenthSchoolName} onChange={(e) => setFormData({ ...formData, tenthSchoolName: e.target.value })} />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">10th Board *</label>
                                                <select required={formData.role === 'student'} className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                    value={formData.tenthBoard} onChange={(e) => setFormData({ ...formData, tenthBoard: e.target.value })}>
                                                    <option value="">Select Board</option>
                                                    <option value="CBSE">CBSE (Central Board)</option>
                                                    <option value="ICSE">ICSE / CISCE</option>
                                                    <option value="State Board">State Board</option>
                                                    <option value="IB">International Baccalaureate (IB)</option>
                                                    <option value="Cambridge">Cambridge / IGCSE</option>
                                                    <option value="NIOS">National Open School (NIOS)</option>
                                                    <option value="Other">Other Recognized Board</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Completion Year *</label>
                                                <select required={formData.role === 'student'}
                                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-primary focus:border-primary"
                                                    value={formData.tenthPassingYear} onChange={(e) => setFormData({ ...formData, tenthPassingYear: e.target.value })}>
                                                    <option value="">Select Year</option>
                                                    {YEAR_OPTIONS.map(yr => (
                                                        <option key={yr} value={yr}>{yr}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Score Type</label>
                                                <select className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                    value={formData.tenthScoreType} onChange={(e) => setFormData({ ...formData, tenthScoreType: e.target.value })}>
                                                    <option value="Percentage">Percentage (%)</option>
                                                    <option value="CGPA">CGPA (out of 10)</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold uppercase text-gray-600 mb-1">
                                                    10th {formData.tenthScoreType === 'CGPA' ? 'CGPA' : 'Percentage (%)'} *
                                                </label>
                                                <input type="number" step="0.01" min="0" max={formData.tenthScoreType === 'CGPA' ? 10 : 100}
                                                    required={formData.role === 'student'}
                                                    className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                    placeholder={formData.tenthScoreType === 'CGPA' ? 'e.g. 9.4' : 'e.g. 88.5'}
                                                    value={formData.tenthPercentage} onChange={(e) => setFormData({ ...formData, tenthPercentage: e.target.value })} />
                                            </div>
                                        </div>
                                    </div>

                                    {/* 12th / Higher Secondary Education Card (Conditional) */}
                                    {formData.admissionType !== 'Diploma Entry' && (
                                        <div className="bg-blue-50/60 border border-blue-200 rounded-2xl p-5 space-y-4">
                                            <div className="flex items-center justify-between">
                                                <h3 className="font-bold text-blue-900 text-base flex items-center gap-2">
                                                    <span>🎓</span> 12th / Higher Secondary (10+2) Details {formData.admissionType === 'Regular' && <span className="text-rose-500 text-xs">* Required</span>}
                                                </h3>
                                                <span className="text-xs font-semibold bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full">
                                                    {formData.admissionType === 'Regular' ? 'Mandatory for Regular UG' : 'Optional / Lateral'}
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                                <div className="lg:col-span-2">
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">12th School / Junior College Name {formData.admissionType === 'Regular' && '*'}</label>
                                                    <input type="text" required={formData.role === 'student' && formData.admissionType === 'Regular' && formData.programs === 'UG'}
                                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder="e.g. Delhi Public School"
                                                        value={formData.twelfthSchoolName} onChange={(e) => setFormData({ ...formData, twelfthSchoolName: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">12th Board {formData.admissionType === 'Regular' && '*'}</label>
                                                    <select required={formData.role === 'student' && formData.admissionType === 'Regular' && formData.programs === 'UG'}
                                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        value={formData.twelfthBoard} onChange={(e) => setFormData({ ...formData, twelfthBoard: e.target.value })}>
                                                        <option value="">Select Board</option>
                                                        <option value="CBSE">CBSE (Central Board)</option>
                                                        <option value="ICSE">ISC / CISCE</option>
                                                        <option value="State Board">State Board</option>
                                                        <option value="IB">International Baccalaureate (IB)</option>
                                                        <option value="Cambridge">Cambridge A-Levels</option>
                                                        <option value="NIOS">National Open School (NIOS)</option>
                                                        <option value="Other">Other Recognized Board</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Completion Year {formData.admissionType === 'Regular' && '*'}</label>
                                                    <select required={formData.role === 'student' && formData.admissionType === 'Regular' && formData.programs === 'UG'}
                                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-primary focus:border-primary"
                                                        value={formData.twelfthPassingYear} onChange={(e) => setFormData({ ...formData, twelfthPassingYear: e.target.value })}>
                                                        <option value="">Select Year</option>
                                                        {YEAR_OPTIONS.map(yr => (
                                                            <option key={yr} value={yr}>{yr}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Score Type</label>
                                                    <select className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        value={formData.twelfthScoreType} onChange={(e) => setFormData({ ...formData, twelfthScoreType: e.target.value })}>
                                                        <option value="Percentage">Percentage (%)</option>
                                                        <option value="CGPA">CGPA (out of 10)</option>
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">
                                                        12th {formData.twelfthScoreType === 'CGPA' ? 'CGPA' : 'Percentage (%)'} {formData.admissionType === 'Regular' && '*'}
                                                    </label>
                                                    <input type="number" step="0.01" min="0" max={formData.twelfthScoreType === 'CGPA' ? 10 : 100}
                                                        required={formData.role === 'student' && formData.admissionType === 'Regular' && formData.programs === 'UG'}
                                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder={formData.twelfthScoreType === 'CGPA' ? 'e.g. 8.8' : 'e.g. 84.0'}
                                                        value={formData.twelfthPercentage} onChange={(e) => setFormData({ ...formData, twelfthPercentage: e.target.value })} />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Diploma / Technical Education Card (For Lateral / Diploma Entries) */}
                                    {(formData.admissionType === 'Lateral Entry' || formData.admissionType === 'Diploma Entry' || formData.programs === 'Diploma') && (
                                        <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-5 space-y-4">
                                            <div className="flex items-center justify-between">
                                                <h3 className="font-bold text-amber-900 text-base flex items-center gap-2">
                                                    <span>📜</span> Prior Diploma / Polytechnic Details <span className="text-rose-500 text-xs">* Required for Lateral Entry</span>
                                                </h3>
                                                <span className="text-xs font-semibold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full">Lateral / Diploma</span>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                                <div className="lg:col-span-2">
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Polytechnic / College Name *</label>
                                                    <input type="text" className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder="e.g. Government Polytechnic"
                                                        value={formData.diplomaCollegeName} onChange={(e) => setFormData({ ...formData, diplomaCollegeName: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">University / Board *</label>
                                                    <input type="text" className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder="e.g. State Board of Technical Education"
                                                        value={formData.diplomaUniversity} onChange={(e) => setFormData({ ...formData, diplomaUniversity: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Completion Year *</label>
                                                    <select className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-primary focus:border-primary"
                                                        value={formData.diplomaPassingYear} onChange={(e) => setFormData({ ...formData, diplomaPassingYear: e.target.value })}>
                                                        <option value="">Select Year</option>
                                                        {YEAR_OPTIONS.map(yr => (
                                                            <option key={yr} value={yr}>{yr}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Branch / Stream *</label>
                                                    <input type="text" className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder="e.g. Computer Engineering"
                                                        value={formData.diplomaBranch} onChange={(e) => setFormData({ ...formData, diplomaBranch: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Diploma Percentage (%) *</label>
                                                    <input type="number" step="0.01" min="0" max="100" className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder="e.g. 82.5"
                                                        value={formData.diplomaPercentage} onChange={(e) => setFormData({ ...formData, diplomaPercentage: e.target.value })} />
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Postgraduate / Prior Degree Card (For PG / Doctoral Programs) */}
                                    {(formData.programs === 'PG' || formData.programs === 'Doctoral Programs') && (
                                        <div className="bg-purple-50/60 border border-purple-200 rounded-2xl p-5 space-y-4">
                                            <div className="flex items-center justify-between">
                                                <h3 className="font-bold text-purple-900 text-base flex items-center gap-2">
                                                    <span>🏛️</span> Prior Bachelor Degree Details <span className="text-rose-500 text-xs">* Required for PG</span>
                                                </h3>
                                                <span className="text-xs font-semibold bg-purple-100 text-purple-800 px-2.5 py-0.5 rounded-full">PG / Ph.D</span>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                                <div className="lg:col-span-2">
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Undergraduate College Name *</label>
                                                    <input type="text" className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder="e.g. National Institute of Technology"
                                                        value={formData.ugCollegeName} onChange={(e) => setFormData({ ...formData, ugCollegeName: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Degree Conferred *</label>
                                                    <input type="text" className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder="e.g. B.Tech / B.Sc / BCA"
                                                        value={formData.ugDegree} onChange={(e) => setFormData({ ...formData, ugDegree: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">University Name *</label>
                                                    <input type="text" className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder="e.g. Mumbai University"
                                                        value={formData.ugUniversity} onChange={(e) => setFormData({ ...formData, ugUniversity: e.target.value })} />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Graduation Year *</label>
                                                    <select className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-primary focus:border-primary"
                                                        value={formData.ugPassingYear} onChange={(e) => setFormData({ ...formData, ugPassingYear: e.target.value })}>
                                                        <option value="">Select Year</option>
                                                        {YEAR_OPTIONS.map(yr => (
                                                            <option key={yr} value={yr}>{yr}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Degree Percentage / CGPA *</label>
                                                    <input type="number" step="0.01" min="0" max="100" className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                                                        placeholder="e.g. 78.5"
                                                        value={formData.ugPercentage} onChange={(e) => setFormData({ ...formData, ugPercentage: e.target.value })} />
                                                </div>
                                            </div>
                                        </div>
                                    )}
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
                                <div className="flex items-center justify-between border-b-2 border-primary pb-2 mb-4">
                                    <h2 className="text-xl font-bold text-primary">SECTION 5 — Hostel Information</h2>
                                    <span className="text-xs font-semibold bg-blue-100 text-blue-800 px-3 py-1 rounded-full">
                                        {formData.isHostelite ? '🏠 Resident Student' : '🚶 Day Scholar'}
                                    </span>
                                </div>

                                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-5">
                                    <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                        <div>
                                            <label htmlFor="isHostelite" className="font-bold text-gray-800 text-sm cursor-pointer">
                                                Hostel Accommodation Needed?
                                            </label>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                Toggle to assign official campus hostel, block, room, and bed allocation.
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <input type="checkbox"
                                                id="isHostelite"
                                                className="w-5 h-5 text-primary border-gray-300 rounded focus:ring-primary cursor-pointer"
                                                checked={formData.isHostelite}
                                                onChange={(e) => {
                                                    const checked = e.target.checked;
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        isHostelite: checked,
                                                        hostelName: checked ? prev.hostelName : '',
                                                        hostelBlock: checked ? prev.hostelBlock : '',
                                                        hostelFloor: checked ? prev.hostelFloor : '',
                                                        roomNumber: checked ? prev.roomNumber : '',
                                                        bedNumber: checked ? prev.bedNumber : ''
                                                    }));
                                                }}
                                            />
                                            <span className="text-sm font-semibold text-gray-700">{formData.isHostelite ? 'Yes' : 'No'}</span>
                                        </div>
                                    </div>

                                    {!formData.isHostelite ? (
                                        <div className="p-4 bg-gray-100 border border-dashed border-gray-300 rounded-xl text-center text-sm text-gray-500">
                                            🚶 Student is designated as <strong>Day Scholar</strong>. Hostel room allocation and residential services are disabled.
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                                                {/* Hostel Name */}
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Hostel Name *</label>
                                                    <select required={formData.isHostelite}
                                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-primary focus:border-primary"
                                                        value={formData.hostelName}
                                                        onChange={(e) => setFormData(prev => ({
                                                            ...prev,
                                                            hostelName: e.target.value,
                                                            hostelBlock: '',
                                                            hostelFloor: '',
                                                            roomNumber: '',
                                                            bedNumber: ''
                                                        }))}>
                                                        <option value="">Select Hostel</option>
                                                        {hostelTree.map(h => (
                                                            <option key={h._id} value={h.name}>{h.name} ({h.gender})</option>
                                                        ))}
                                                        {hostelTree.length === 0 && [
                                                            'Sardar Bhawan', 'Tagore Bhawan', 'Kalam Bhawan', 'Gargi Bhawan', 'Sarojini Bhawan'
                                                        ].map(h => <option key={h} value={h}>{h}</option>)}
                                                    </select>
                                                </div>

                                                {/* Hostel Block */}
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Hostel Block *</label>
                                                    <select required={formData.isHostelite}
                                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-primary focus:border-primary"
                                                        value={formData.hostelBlock}
                                                        disabled={!formData.hostelName}
                                                        onChange={(e) => setFormData(prev => ({
                                                            ...prev,
                                                            hostelBlock: e.target.value,
                                                            hostelFloor: '',
                                                            roomNumber: '',
                                                            bedNumber: ''
                                                        }))}>
                                                        <option value="">Select Block</option>
                                                        {(() => {
                                                            const selectedHostel = hostelTree.find(h => h.name === formData.hostelName);
                                                            if (selectedHostel?.blocks?.length > 0) {
                                                                return selectedHostel.blocks.map(b => (
                                                                    <option key={b._id} value={b.name}>{b.name}</option>
                                                                ));
                                                            }
                                                            return ['Block A', 'Block B', 'Block C'].map(b => <option key={b} value={b}>{b}</option>);
                                                        })()}
                                                    </select>
                                                </div>

                                                {/* Floor Number */}
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Floor *</label>
                                                    <select required={formData.isHostelite}
                                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-primary focus:border-primary"
                                                        value={formData.hostelFloor}
                                                        disabled={!formData.hostelBlock}
                                                        onChange={(e) => setFormData(prev => ({
                                                            ...prev,
                                                            hostelFloor: e.target.value,
                                                            roomNumber: '',
                                                            bedNumber: ''
                                                        }))}>
                                                        <option value="">Select Floor</option>
                                                        {(() => {
                                                            const selectedHostel = hostelTree.find(h => h.name === formData.hostelName);
                                                            const selectedBlock = selectedHostel?.blocks?.find(b => b.name === formData.hostelBlock);
                                                            if (selectedBlock?.floors?.length > 0) {
                                                                return selectedBlock.floors.map(f => (
                                                                    <option key={f._id} value={f.floorNumber}>{f.floorName || `Floor ${f.floorNumber}`}</option>
                                                                ));
                                                            }
                                                            return [1, 2, 3, 4, 5, 6].map(fl => <option key={fl} value={fl}>Floor {fl}</option>);
                                                        })()}
                                                    </select>
                                                </div>

                                                {/* Room Number */}
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Room Number *</label>
                                                    <select required={formData.isHostelite}
                                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-primary focus:border-primary"
                                                        value={formData.roomNumber}
                                                        disabled={!formData.hostelFloor}
                                                        onChange={(e) => setFormData(prev => ({
                                                            ...prev,
                                                            roomNumber: e.target.value,
                                                            bedNumber: ''
                                                        }))}>
                                                        <option value="">Select Room</option>
                                                        {(() => {
                                                            const selectedHostel = hostelTree.find(h => h.name === formData.hostelName);
                                                            const selectedBlock = selectedHostel?.blocks?.find(b => b.name === formData.hostelBlock);
                                                            const selectedFloor = selectedBlock?.floors?.find(f => String(f.floorNumber) === String(formData.hostelFloor));
                                                            if (selectedFloor?.rooms?.length > 0) {
                                                                return selectedFloor.rooms.map(r => (
                                                                    <option key={r._id} value={r.roomNumber}>
                                                                        Room {r.roomNumber} ({r.available > 0 ? `${r.available} bed avail` : 'Full'})
                                                                    </option>
                                                                ));
                                                            }
                                                            return ['101', '102', '201', '202', '301', '302', '616'].map(rm => <option key={rm} value={rm}>Room {rm}</option>);
                                                        })()}
                                                    </select>
                                                </div>

                                                {/* Bed Number */}
                                                <div>
                                                    <label className="block text-xs font-bold uppercase text-gray-600 mb-1">Bed Number *</label>
                                                    <select required={formData.isHostelite}
                                                        className="w-full px-3.5 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:ring-primary focus:border-primary"
                                                        value={formData.bedNumber}
                                                        disabled={!formData.roomNumber}
                                                        onChange={(e) => setFormData(prev => ({ ...prev, bedNumber: e.target.value }))}>
                                                        <option value="">Select Bed</option>
                                                        {(() => {
                                                            const selectedHostel = hostelTree.find(h => h.name === formData.hostelName);
                                                            const selectedBlock = selectedHostel?.blocks?.find(b => b.name === formData.hostelBlock);
                                                            const selectedFloor = selectedBlock?.floors?.find(f => String(f.floorNumber) === String(formData.hostelFloor));
                                                            const selectedRoom = selectedFloor?.rooms?.find(r => String(r.roomNumber) === String(formData.roomNumber));
                                                            if (selectedRoom?.beds?.length > 0) {
                                                                return selectedRoom.beds.map(bd => (
                                                                    <option key={bd._id} value={bd.bedNumber} disabled={bd.status === 'Occupied'}>
                                                                        Bed {bd.bedNumber} {bd.status === 'Occupied' ? '(Occupied)' : '(Available)'}
                                                                    </option>
                                                                ));
                                                            }
                                                            return ['Bed 1', 'Bed 2', 'Bed 3', 'Bed 4'].map(b => <option key={b} value={b}>{b}</option>);
                                                        })()}
                                                    </select>
                                                </div>
                                            </div>

                                            {/* Real-time Hostel Fee & Billing Status Card (Read-only from Finance) */}
                                            <div className="mt-4 p-4 rounded-xl border border-blue-200 bg-white/80 flex items-start gap-3 shadow-xs">
                                                <span className="text-2xl mt-0.5">💳</span>
                                                <div className="flex-1">
                                                    <div className="flex items-center justify-between">
                                                        <h4 className="text-sm font-bold text-gray-800">Hostel Fee & Payment Status</h4>
                                                        <span className="text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full">
                                                            Hostel fee account not generated
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-gray-500 mt-1">
                                                        Official institutional billing and hostel fee receipts are managed through the <strong>Finance Department</strong>. An authoritative fee account will be provisioned automatically once candidate admission and warden room allocation are finalized.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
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
                                            {PROGRAM_OPTIONS.map(p => <option key={p} value={p}>{p}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">Course *</label>
                                        <select required className={`mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white ${!formData.programs ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                                            value={formData.course} 
                                            onChange={(e) => {
                                                const selectedCourse = e.target.value;
                                                const courseDepartments = getDepartmentsForCourse(selectedCourse);
                                                const autoDepartment = courseDepartments.length === 1 ? courseDepartments[0] : '';
                                                setFormData({ ...formData, course: selectedCourse, department: autoDepartment, specialization: autoDepartment ? 'Core' : '', assignedYear: '', assignedSemester: '', subjects: [] });
                                            }}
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
                                            {getSpecializationsForDepartment(formData.department).length > 0 && (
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
                                            )}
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
                                                {generateDivisions(formData.department, formData.assignedSemester).map(division => (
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
                                {formData.adminRole === 'Department Admin' && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700">
                                            Department <span className="text-red-500">*</span>
                                        </label>
                                        <select
                                            required
                                            className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                            value={formData.adminDepartment}
                                            onChange={(e) => setFormData({ ...formData, adminDepartment: e.target.value })}
                                        >
                                            <option value="">Select Department</option>
                                            {dbDepartments.length > 0
                                                ? dbDepartments
                                                    .filter((d, idx, arr) => arr.findIndex(x => x.name === d.name) === idx)
                                                    .sort((a, b) => a.name.localeCompare(b.name))
                                                    .map(dept => (
                                                        <option key={dept._id || dept.name} value={dept.name}>
                                                            {dept.name}{dept.shortForm && dept.shortForm !== dept.name ? ` (${dept.shortForm})` : ''}
                                                        </option>
                                                    ))
                                                : [
                                                    'Computer Science & Engineering',
                                                    'Information Technology',
                                                    'Artificial Intelligence & Data Science',
                                                    'Electronics & Communication Engineering',
                                                    'Mechanical Engineering',
                                                    'Civil Engineering',
                                                    'Electrical Engineering',
                                                    'Business Administration',
                                                    'Computer Applications'
                                                ].map(dept => (
                                                    <option key={dept} value={dept}>{dept}</option>
                                                ))
                                            }
                                        </select>
                                        {!formData.adminDepartment && (
                                            <p className="mt-1 text-xs text-red-500">Department is required for Department Admin</p>
                                        )}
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
                                <label className="block text-sm font-medium text-gray-700 mb-3">Permissions</label>
                                {formData.adminRole === 'Academic Admin' ? (
                                    <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs font-semibold text-blue-900 flex items-center gap-2">
                                        <FaShieldAlt className="text-blue-600 flex-shrink-0" />
                                        <span>Academic Admin permissions are strictly restricted to the 4 authorized academic modules.</span>
                                    </div>
                                ) : formData.adminRole ? (
                                    <div className="mb-3 p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-xs font-semibold text-indigo-900 flex items-center gap-2">
                                        <FaLock className="text-indigo-600 flex-shrink-0" />
                                        <span>Permissions are automatically assigned based on the selected Admin Role.</span>
                                    </div>
                                ) : (
                                    <div className="mb-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs font-semibold text-amber-900 flex items-center gap-2">
                                        <FaLock className="text-amber-600 flex-shrink-0" />
                                        <span>Please select an Admin Role in Section 3 to view assigned permissions.</span>
                                    </div>
                                )}
                                <div className="p-4 border border-gray-300 rounded-lg bg-gray-50 max-h-60 overflow-y-auto">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {ALL_ADMIN_PERMISSIONS.map(permission => {
                                            const isSelected = formData.permissions?.includes(permission);

                                            return (
                                                <div key={permission}
                                                    onClick={() => {
                                                        toast.info(`Permissions are automatically assigned based on the selected Admin Role (${formData.adminRole || 'None'})`);
                                                    }}
                                                    className={`px-4 py-3 rounded-lg text-sm font-medium transition-all flex justify-between items-center ${
                                                        isSelected 
                                                            ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-300 cursor-default opacity-95' 
                                                            : 'bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed opacity-50'
                                                    }`}>
                                                    <span className="truncate">{permission}</span>
                                                    {isSelected ? (
                                                        <FaCheck className="text-white text-xs ml-2 flex-shrink-0" />
                                                    ) : (
                                                        <FaLock className="text-gray-400 text-xs ml-2 flex-shrink-0" />
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                                {formData.permissions?.length > 0 && (
                                    <p className="mt-2 text-sm text-gray-600">
                                        Assigned Privileges: <span className="font-semibold text-emerald-700">{formData.permissions.length} of {ALL_ADMIN_PERMISSIONS.length}</span>
                                    </p>
                                )}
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
