export const DEPT_SHORT_FORM = {
    'Computer Science & Engineering': 'CSE',
    'Artificial Intelligence & Data Science': 'AIDS',
    'Machine Learning': 'ML',
    'Data Science': 'DS',
    'Information Technology': 'IT',
    'Electronics & Communication Engineering': 'ECE',
    'Mechanical Engineering': 'ME',
    'Civil Engineering': 'CE'
};

export const subjectsByDepartment = {
    'Computer Science & Engineering': {
        1: ['Programming Fundamentals', 'Mathematics I', 'Physics', 'English Communication'],
        2: ['Data Structures', 'Mathematics II', 'Digital Electronics', 'Environmental Science'],
        3: ['Object Oriented Programming', 'Database Management Systems', 'Computer Organization', 'Discrete Mathematics'],
        4: ['Operating Systems', 'Computer Networks', 'Software Engineering', 'Theory of Computation'],
        5: ['Design and Analysis of Algorithms', 'Web Technologies', 'Compiler Design', 'Artificial Intelligence'],
        6: ['Machine Learning', 'Cloud Computing', 'Information Security', 'Mobile Application Development'],
        7: ['Big Data Analytics', 'Internet of Things', 'Blockchain Technology', 'Natural Language Processing'],
        8: ['Deep Learning', 'Distributed Systems', 'Cyber Security', 'Project Work']
    },
    'Artificial Intelligence & Data Science': {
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
    'Electronics & Communication Engineering': {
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

export const generateDivisions = (department, assignedSemester) => {
    if (!department || !assignedSemester) return [];
    const deptShort = DEPT_SHORT_FORM[department] || department.substring(0, 3).toUpperCase();

    const divisions = [];
    for (let division = 1; division <= 10; division++) {
        divisions.push(`${assignedSemester}${deptShort}${division}`);
    }
    return divisions;
};
