const CANONICAL_DEPARTMENT_MAP = {
    'computer science engineering': 'Computer Science & Engineering',
    'computer science & engineering': 'Computer Science & Engineering',
    'computer engineering': 'Computer Science & Engineering',
    'cse': 'Computer Science & Engineering',
    'cse department': 'Computer Science & Engineering',
    
    'electronics & communication engineering': 'Electronics & Communication Engineering',
    'electronics and communication engineering': 'Electronics & Communication Engineering',
    'electronics communication engineering': 'Electronics & Communication Engineering',
    'ece': 'Electronics & Communication Engineering',
    
    'mechanical engineering': 'Mechanical Engineering',
    'me': 'Mechanical Engineering',
    
    'civil engineering': 'Civil Engineering',
    'ce': 'Civil Engineering',
    
    'electrical engineering': 'Electrical Engineering',
    'electrical & electronics engineering': 'Electrical Engineering',
    'ee': 'Electrical Engineering',
    
    'information technology': 'Information Technology',
    'it': 'Information Technology',
    
    'artificial intelligence & data science': 'Artificial Intelligence & Data Science',
    'artificial intelligence and data science': 'Artificial Intelligence & Data Science',
    'aids': 'Artificial Intelligence & Data Science',
    'ai & ds': 'Artificial Intelligence & Data Science',
    
    'machine learning': 'Machine Learning',
    'data science': 'Data Science',
    'software engineering': 'Software Engineering',
    'automobile engineering': 'Automobile Engineering'
};

const MASTER_DEPARTMENTS = [
    'Computer Science & Engineering',
    'Electronics & Communication Engineering',
    'Mechanical Engineering',
    'Civil Engineering',
    'Electrical Engineering',
    'Information Technology',
    'Artificial Intelligence & Data Science',
    'Machine Learning',
    'Data Science',
    'Software Engineering',
    'Automobile Engineering'
];

/**
 * Normalizes any department string to its canonical official name
 * @param {string} name 
 * @returns {string} canonical department name
 */
const normalizeDepartmentName = (name) => {
    if (!name || typeof name !== 'string') return name;
    const clean = name.trim().toLowerCase().replace(/\s+/g, ' ');
    if (CANONICAL_DEPARTMENT_MAP[clean]) {
        return CANONICAL_DEPARTMENT_MAP[clean];
    }
    // Also check if replacing " and " with " & " matches
    const ampersandClean = clean.replace(/\band\b/g, '&').replace(/\s+/g, ' ');
    if (CANONICAL_DEPARTMENT_MAP[ampersandClean]) {
        return CANONICAL_DEPARTMENT_MAP[ampersandClean];
    }
    return name.trim();
};

module.exports = {
    normalizeDepartmentName,
    CANONICAL_DEPARTMENT_MAP,
    MASTER_DEPARTMENTS
};
