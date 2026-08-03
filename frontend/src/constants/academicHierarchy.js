export const PROGRAM_OPTIONS = ['UG', 'PG', 'Doctoral Programs', 'Diploma'];

export const YEAR_SEMESTER_MAP = {
    '1': [1, 2],
    '2': [3, 4],
    '3': [5, 6],
    '4': [7, 8]
};

export const DEPT_SHORT_FORM = {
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
    'Machine Learning': 'ML',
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

export const DEPARTMENT_SPECIALIZATION_MAP = {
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

export const PROGRAM_COURSE_MAP = {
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

export const COURSE_DEPARTMENT_MAP = {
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
    ],
    'Diploma in Computer Engineering': ['Computer Engineering'],
    'Diploma in Information Technology': ['Information Technology'],
    'Diploma in Mechanical Engineering': ['Mechanical Engineering'],
    'Diploma in Civil Engineering': ['Civil Engineering'],
    'Diploma in Electrical Engineering': ['Electrical Engineering'],
    'Diploma in Electronics Engineering': ['Electronics Engineering']
};

export const getCoursesForProgram = (program) => PROGRAM_COURSE_MAP[program] || [];

export const getDepartmentsForCourse = (course) => COURSE_DEPARTMENT_MAP[course] || [];

export const getSpecializationsForDepartment = (department) => DEPARTMENT_SPECIALIZATION_MAP[department] || [];

export const generateDivisions = (department, assignedSemester) => {
    if (!department || !assignedSemester) return [];
    const deptShort = DEPT_SHORT_FORM[department] || department.substring(0, 3).toUpperCase();

    const divisions = [];
    for (let division = 1; division <= 10; division++) {
        divisions.push(`${assignedSemester}${deptShort}${division}`);
    }
    return divisions;
};
