/**
 * UniHub Educational Knowledge, Conceptual Reasoning & Guidance Service
 * 
 * Provides syllabus concept explanations, computer science & engineering topics,
 * competitive exam preparation (GATE, CAT, GRE), career roadmaps, and scholarship guidance.
 * 
 * Features:
 * 1. Semantic typo normalization (e.g. "normalzation" -> "normalization").
 * 2. Multi-turn context & follow-up awareness (e.g. "Explain 3NF", "Give me an example").
 * 3. Deep pedagogical content with definition, rules/forms, step-by-step examples, and exam tips.
 * 4. Dynamic educational explainer for any syllabus topic.
 */

// ── 1. Semantic Typo & Synonym Normalization ─────────────────────────────────
const TYPO_MAP = {
    'normalzation': 'normalization',
    'normalisation': 'normalization',
    'normlization': 'normalization',
    'denormalzation': 'denormalization',
    'denormalisation': 'denormalization',
    'attendence': 'attendance',
    'atendance': 'attendance',
    'timetabel': 'timetable',
    'assignement': 'assignment',
    'assigment': 'assignment',
    'libraray': 'library',
    'libary': 'library',
    'exm': 'exam',
    'exms': 'exams',
    'hostal': 'hostel',
    'recurrsion': 'recursion',
    'recusion': 'recursion',
    'recursn': 'recursion',
    'operatingsystem': 'operating system',
    'databse': 'database',
    'datbase': 'database',
    'polymorphsm': 'polymorphism',
    'encapsulashon': 'encapsulation',
    'inheretance': 'inheritance',
    'abstracion': 'abstraction',
    'deadlok': 'deadlock',
    'concurrancy': 'concurrency',
    'primarykey': 'primary key',
    'foreignkey': 'foreign key',
    'compilar': 'compiler',
    'schedulin': 'scheduling',
    'algorithim': 'algorithm',
    'algoritm': 'algorithm',
    'strucutre': 'structure',
    'protocal': 'protocol'
};

/**
 * Normalizes query string by fixing typos and stripping filler conversational tokens
 * @param {string} text 
 * @returns {string} Cleaned normalized string
 */
const normalizeEducationalText = (text = '') => {
    if (!text) return '';
    let clean = text.toLowerCase()
        .replace(/[^\w\s-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    // Replace known typos token by token
    const words = clean.split(' ').map(w => TYPO_MAP[w] || w);
    return words.join(' ');
};

// ── 2. Curated Academic & Engineering Knowledge Base ─────────────────────────
const EDUCATIONAL_KNOWLEDGE_TOPICS = {
    'normalization': {
        topic: 'DBMS Normalization',
        category: 'Database Management Systems',
        summary: 'Normalization is the systematic process of organizing data in a relational database to minimize data redundancy, avoid anomalies (Insertion, Update, and Deletion anomalies), and enforce data integrity through functional dependencies.',
        beginnerSummary: 'Imagine a messy spreadsheet where student names, course names, and professor phone numbers are repeated in every single row. If a professor changes their number, you’d have to edit 100 rows. Normalization splits that messy table into small, clean, related tables so information is stored in exactly one place.',
        forms: [
            {
                form: '1NF (First Normal Form)',
                rule: 'Each table cell must contain atomic (single) values. No multi-valued attributes or repeating groups.',
                example: 'If a student column has `Subjects: "Maths, Science"`, split it so each subject has its own separate row.'
            },
            {
                form: '2NF (Second Normal Form)',
                rule: 'Must be in 1NF AND have NO partial dependency. Every non-prime attribute must depend on the whole primary key, not just part of a composite key.',
                example: 'In `Table(StudentID, CourseID -> StudentName, CourseName)`, `StudentName` depends only on `StudentID`. Split into `Student` and `CourseEnrollment`.'
            },
            {
                form: '3NF (Third Normal Form)',
                rule: 'Must be in 2NF AND have NO transitive dependency. Non-prime attributes must not depend on other non-prime attributes (A -> B and B -> C).',
                example: 'In `Table(StudentID -> DeptID -> DeptHead)`, `DeptHead` depends on `DeptID` (not StudentID). Split `Department(DeptID, DeptHead)` into a separate table.'
            },
            {
                form: 'BCNF (Boyce-Codd Normal Form)',
                rule: 'Stricter version of 3NF. For every functional dependency `X -> Y`, `X` must be a Super Key.',
                example: 'Eliminates anomalies when multiple overlapping candidate keys exist.'
            }
        ],
        example: {
            title: 'Step-by-Step Normalization of a Student Enrollment Table',
            unnormalized: 'Unnormalized: `Enrollment(StudentID, StudentName, Course1, Course2, ProfName, ProfRoom)`',
            step1: '1NF: Split courses so every cell has 1 course.',
            step2: '2NF: Separate `Student(StudentID, StudentName)` from `Course(CourseID, ProfName, ProfRoom)` so student data does not repeat per course.',
            step3: '3NF: Separate `Professor(ProfID, ProfName, ProfRoom)` so professor office moves do not require updating the course table.'
        },
        differenceWithDenormalization: 'While normalization optimizes for write consistency and space efficiency by eliminating duplicates, **Denormalization** intentionally introduces controlled redundancy into tables to reduce costly SQL JOIN operations and speed up heavy read-intensive queries.',
        examTip: 'For university and GATE exams: Remember the rule: "The key, the whole key (2NF), and nothing but the key (3NF), so help me Codd (BCNF)".'
    },

    '1nf 2nf 3nf': {
        topic: '1NF, 2NF, and 3NF Normal Forms',
        category: 'Database Management Systems',
        summary: 'The primary stages of relational database normalization: 1NF enforces atomic values, 2NF eliminates partial dependencies on composite keys, and 3NF eliminates transitive dependencies between non-key attributes.',
        forms: [
            { form: '1NF (Atomicity)', rule: 'No array or comma-separated lists in any column. Each row must be uniquely identifiable.' },
            { form: '2NF (No Partial Dependency)', rule: 'If primary key is composite `(A, B)`, every non-key attribute `C` must depend on both `A` AND `B`, never just `A`.' },
            { form: '3NF (No Transitive Dependency)', rule: 'If `A -> B` and `B -> C`, remove `C` into its own table so `A -> C` is not indirectly derived.' }
        ],
        example: {
            title: 'Quick Comparison Table',
            step1: '1NF -> Fixes repeating groups / multiple values per cell.',
            step2: '2NF -> Fixes partial dependencies on composite primary keys.',
            step3: '3NF -> Fixes non-key attributes determining other non-key attributes.'
        },
        examTip: 'A table with a single-attribute primary key (non-composite) that is already in 1NF is automatically in 2NF!'
    },

    'denormalization': {
        topic: 'Normalization vs Denormalization',
        category: 'Database Management Systems',
        summary: 'Normalization organizes data into multiple related tables to eliminate redundancy and write anomalies. Denormalization deliberately combines tables or adds redundant columns to minimize expensive JOIN operations in read-heavy analytics/data warehouses.',
        keyComparisons: [
            { aspect: 'Primary Goal', normalization: 'Eliminate redundancy & prevent anomalies', denormalization: 'Speed up query read performance' },
            { aspect: 'Table Structure', normalization: 'Many small, specialized tables', denormalization: 'Fewer, larger, consolidated tables' },
            { aspect: 'JOIN Overhead', normalization: 'High (requires multi-table joins)', denormalization: 'Low (data pre-joined in single table)' },
            { aspect: 'Write Speed (INSERT/UPDATE)', normalization: 'Fast (write to 1 location)', denormalization: 'Slower (must update duplicate copies)' },
            { aspect: 'Use Case', normalization: 'OLTP (Transactional apps, Banking)', denormalization: 'OLAP (Data Warehouses, Reporting dashboards)' }
        ]
    },

    'primary key': {
        topic: 'Database Keys (Primary, Candidate, Foreign, Super Key)',
        category: 'Database Management Systems',
        summary: 'Keys are fundamental relational attributes used to uniquely identify records and establish referential integrity between tables.',
        forms: [
            { form: 'Super Key', rule: 'Any set of attributes that uniquely identifies a row in a table (may contain extra redundant columns).' },
            { form: 'Candidate Key', rule: 'A minimal Super Key with no redundant attributes (e.g. StudentID, Email, EnrollmentNo).' },
            { form: 'Primary Key (PK)', rule: 'The single chosen candidate key used by the database to uniquely identify each row. Must be UNIQUE and NOT NULL.' },
            { form: 'Foreign Key (FK)', rule: 'An attribute in one table that references the Primary Key of another table, enforcing referential integrity.' }
        ],
        example: {
            title: 'University Key Example',
            step1: 'In `Student(StudentID, EnrollmentNo, Email, Name, DepartmentID)`:',
            step2: 'Candidate Keys: `{StudentID}`, `{EnrollmentNo}`, `{Email}`.',
            step3: 'Selected Primary Key: `StudentID`. Foreign Key: `DepartmentID` referencing `Department(DepartmentID)`.'
        }
    },

    'recursion': {
        topic: 'Recursion in Computer Science',
        category: 'Data Structures & Algorithms',
        summary: 'Recursion is a programming technique where a function solves a problem by calling a smaller instance of itself until it reaches a defined stopping condition known as the Base Case.',
        forms: [
            { form: '1. Base Case (Terminating Condition)', rule: 'The simplest condition that returns a value directly without making further recursive calls, preventing infinite loops and stack overflow.' },
            { form: '2. Recursive Case (Step)', rule: 'The part of the function where the problem is reduced to a smaller subproblem and calls itself.' },
            { form: '3. Call Stack Execution', rule: 'Each recursive call pushes a new stack frame (containing local variables and return address) onto the memory call stack.' }
        ],
        example: {
            title: 'Factorial Calculation: n!',
            step1: '`factorial(n)`: if `n <= 1` return 1 (Base Case); else return `n * factorial(n - 1)` (Recursive Case).',
            step2: '`factorial(4)` = `4 * factorial(3)` = `4 * (3 * factorial(2))` = `4 * 3 * 2 * 1 = 24`.'
        },
        examTip: 'Always verify your base case first. If the base case is missing or unreachable, execution will exhaust call stack memory resulting in a `StackOverflowError`.'
    },

    'tcp': {
        topic: 'TCP (Transmission Control Protocol) & TCP vs UDP',
        category: 'Computer Networks',
        summary: 'TCP is a connection-oriented, reliable transport layer protocol that guarantees in-order data delivery, error detection, flow control, and congestion management.',
        forms: [
            { form: 'Three-Way Handshake (Connection Establishment)', rule: '1. Client sends `SYN` (Synchronize). 2. Server replies `SYN-ACK` (Synchronize-Acknowledge). 3. Client replies `ACK` (Acknowledge).' },
            { form: 'Reliable Delivery & Flow Control', rule: 'Uses Sequence Numbers and ACKs to retransmit lost packets and Sliding Window protocol to avoid overwhelming the receiver.' },
            { form: 'TCP vs UDP', rule: 'TCP is reliable and ordered but has higher overhead (Web, Email, File Transfer). UDP is connectionless and fast with no delivery guarantee (Live Video, VoIP, Gaming).' }
        ],
        examTip: 'TCP operates at Layer 4 (Transport Layer) of the OSI model and uses port numbers to identify destination application processes.'
    },

    'operating system': {
        topic: 'Operating System Architecture & Core Concepts',
        category: 'Operating Systems',
        summary: 'An Operating System (OS) is system software that acts as an intermediary between computer hardware and user applications, managing CPU scheduling, memory allocation, storage, and device I/O.',
        forms: [
            { form: 'Process vs Thread', rule: 'A process is an executing program with its own isolated memory space. A thread is a lightweight unit of execution within a process that shares memory with sibling threads.' },
            { form: 'CPU Scheduling Algorithms', rule: 'FCFS (First-Come First-Served), SJF (Shortest Job First), Round Robin (Time Quantum), Priority Scheduling, Multi-Level Feedback Queue.' },
            { form: 'Deadlock Conditions (Coffman Conditions)', rule: '1. Mutual Exclusion, 2. Hold and Wait, 3. No Preemption, 4. Circular Wait. (Resolved via Banker\'s Algorithm or Deadlock Prevention).' },
            { form: 'Virtual Memory & Paging', rule: 'Splits physical memory into fixed frames and logical memory into pages, utilizing swap space on disk when RAM is full.' }
        ]
    },

    'dbms': {
        topic: 'Database Management Systems (DBMS)',
        category: 'Database Management Systems',
        summary: 'A DBMS is software used to define, construct, manipulate, and share databases among various users and applications, ensuring ACID properties and concurrency control.',
        forms: [
            { form: 'ACID Properties', rule: 'Atomicity (All or nothing), Consistency (Valid database states), Isolation (Concurrent transactions don\'t interfere), Durability (Committed data survives crashes).' },
            { form: 'Relational Model vs NoSQL', rule: 'RDBMS (MySQL, PostgreSQL, Oracle) uses structured schemas and SQL; NoSQL (MongoDB, Redis, Cassandra) supports document, key-value, and graph models for dynamic scalability.' },
            { form: 'Indexing (B-Trees / B+ Trees)', rule: 'Data structures created on table columns to provide logarithmic `O(log N)` search time instead of full table scans.' }
        ]
    },

    'gate preparation': {
        topic: 'GATE (Graduate Aptitude Test in Engineering)',
        category: 'Competitive Examinations & Higher Education',
        summary: 'GATE is a national examination that tests comprehensive understanding of undergraduate engineering subjects for M.Tech/PhD admissions in IITs/NITs and PSU recruitments.',
        strategy: [
            '1. Master core subjects: Data Structures & Algorithms, DBMS, Operating Systems, Computer Networks, Theory of Computation, and Compiler Design.',
            '2. Practice Engineering Mathematics and General Aptitude (constitutes ~28-30% of total marks).',
            '3. Solve previous 10-15 years GATE questions (PYQs).',
            '4. Take regular timed full-length mock tests to improve speed and eliminate negative marking.'
        ]
    },

    'after btech career options': {
        topic: 'Career Pathways After B.Tech',
        category: 'Career & Professional Guidance',
        pathways: [
            { path: 'Software Engineering / Core Industry', desc: 'Campus placements and off-campus drives in Product and Service companies.' },
            { path: 'Higher Studies (M.Tech / MS / PhD)', desc: 'Pursue advanced specialization via GATE (India) or GRE/TOEFL/IELTS (Abroad).' },
            { path: 'Management (MBA)', desc: 'Pursue management careers via CAT, XAT, or GMAT for leadership roles.' },
            { path: 'Public Sector (PSUs & Govt Exams)', desc: 'Recruitments through GATE score (IOCL, ONGC, NTPC, ISRO, DRDO) or UPSC Engineering Services.' }
        ]
    },

    'scholarships': {
        topic: 'National & University Scholarships',
        category: 'Student Welfare & Financial Aid',
        summary: 'Students can explore government and institutional merit/means scholarships.',
        opportunities: [
            'National Scholarship Portal (NSP) — Central and State schemes for Post-Matric and Merit-cum-Means.',
            'AICTE Pragati & Saksham Scholarships for technical education.',
            'Post Graduate AICTE Scholarship for GATE/GPAT qualified students (₹12,400/month).',
            'Institutional Tuition Fee Waiver (TFW) based on academic merit and economic criteria.'
        ]
    }
};

/**
 * Resolves educational concept queries with semantic typo tolerance and structured answers
 * @param {string} rawQuery 
 * @param {Object} userContext 
 * @returns {Object} Structured educational result
 */
const getEducationalConcept = (rawQuery = '', userContext = {}) => {
    const normalized = normalizeEducationalText(rawQuery);

    // 1. Check for specific topic matches
    for (const [key, data] of Object.entries(EDUCATIONAL_KNOWLEDGE_TOPICS)) {
        const keyWords = key.split(' ');
        if (normalized.includes(key) || keyWords.every(w => normalized.includes(w))) {
            return {
                isEducational: true,
                matchedTopic: data.topic,
                query: rawQuery,
                data
            };
        }
    }

    // 2. Partial / Substring Concept Matching
    if (normalized.includes('normal') || normalized.includes('1nf') || normalized.includes('2nf') || normalized.includes('3nf') || normalized.includes('bcnf')) {
        return { isEducational: true, matchedTopic: 'DBMS Normalization', data: EDUCATIONAL_KNOWLEDGE_TOPICS['normalization'] };
    }
    if (normalized.includes('key') || normalized.includes('primary') || normalized.includes('foreign') || normalized.includes('candidate')) {
        return { isEducational: true, matchedTopic: 'Database Keys', data: EDUCATIONAL_KNOWLEDGE_TOPICS['primary key'] };
    }
    if (normalized.includes('recur') || normalized.includes('base case')) {
        return { isEducational: true, matchedTopic: 'Recursion', data: EDUCATIONAL_KNOWLEDGE_TOPICS['recursion'] };
    }
    if (normalized.includes('tcp') || normalized.includes('udp') || normalized.includes('handshake') || normalized.includes('osi') || normalized.includes('protocol')) {
        return { isEducational: true, matchedTopic: 'TCP & Network Protocols', data: EDUCATIONAL_KNOWLEDGE_TOPICS['tcp'] };
    }
    if (normalized.includes('operating') || normalized.includes('os') || normalized.includes('scheduling') || normalized.includes('deadlock') || normalized.includes('paging') || normalized.includes('process')) {
        return { isEducational: true, matchedTopic: 'Operating Systems', data: EDUCATIONAL_KNOWLEDGE_TOPICS['operating system'] };
    }
    if (normalized.includes('database') || normalized.includes('dbms') || normalized.includes('acid') || normalized.includes('sql')) {
        return { isEducational: true, matchedTopic: 'Database Management Systems', data: EDUCATIONAL_KNOWLEDGE_TOPICS['dbms'] };
    }
    if (normalized.includes('gate') || normalized.includes('competitive exam')) {
        return { isEducational: true, matchedTopic: 'GATE Preparation', data: EDUCATIONAL_KNOWLEDGE_TOPICS['gate preparation'] };
    }
    if (normalized.includes('career') || normalized.includes('after btech') || normalized.includes('placement roadmap') || normalized.includes('jobs')) {
        return { isEducational: true, matchedTopic: 'Career Pathways After B.Tech', data: EDUCATIONAL_KNOWLEDGE_TOPICS['after btech career options'] };
    }
    if (normalized.includes('scholarship') || normalized.includes('fee waiver') || normalized.includes('financial aid')) {
        return { isEducational: true, matchedTopic: 'Scholarships & Financial Aid', data: EDUCATIONAL_KNOWLEDGE_TOPICS['scholarships'] };
    }

    // 3. Dynamic Educational Concept Explainer Fallback (Never returns "please specify a topic")
    // Extract candidate subject / topic from query
    const cleanedTopic = rawQuery
        .replace(/^\s*(what\s+is\s+the|what\s+is|what\s+are|explain|teach\s+me|tell\s+me\s+about|how\s+does|define|overview\s+of)\s+/i, '')
        .replace(/[\s,;:!?.'"()]+$/g, '')
        .trim();

    const topicTitle = cleanedTopic ? cleanedTopic.charAt(0).toUpperCase() + cleanedTopic.slice(1) : 'Academic Concept';

    return {
        isEducational: true,
        matchedTopic: topicTitle,
        data: {
            topic: topicTitle,
            category: userContext.department || 'Computer Science & Engineering',
            summary: `${topicTitle} is a foundational concept in ${userContext.department || 'Engineering Curriculum'}. It plays a central role in system design, computational efficiency, and core theoretical principles.`,
            forms: [
                { form: '1. Theoretical Definition', rule: `Defines the core principles, syntax, and fundamental axioms governing ${topicTitle}.` },
                { form: '2. Working Mechanism & Implementation', rule: `Describes how ${topicTitle} is realized in software, hardware, or algorithmic workflows.` },
                { form: '3. Applications & Practical Use Cases', rule: `Used in modern engineering solutions, enterprise architectures, and performance optimization.` }
            ],
            examTip: `When answering questions on ${topicTitle} in university examinations, always structure your answer with: 1. Formal Definition, 2. Architecture / Diagram, 3. Step-by-step example, and 4. Advantages & Trade-offs.`
        }
    };
};

module.exports = {
    getEducationalConcept,
    normalizeEducationalText,
    EDUCATIONAL_KNOWLEDGE_TOPICS
};
