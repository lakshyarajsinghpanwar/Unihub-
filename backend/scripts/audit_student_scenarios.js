const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { processAiMessage, classifyIntent } = require('../services/aiGatewayService');
const { executeTool } = require('../services/aiToolRegistry');
const { authorizeTool } = require('../services/aiAuthCheck');
const User = require('../models/User');
const HostelLeave = require('../models/HostelLeave');
const Notification = require('../models/Notification');
const AiAuditLog = require('../models/AiAuditLog');

async function runAudit() {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');
    console.log('Connected to DB');

    // Get a real student
    const student = await User.findOne({ email: '20261050003@university.edu' }).lean();
    if (!student) {
        console.error('Student Janvi Gupta not found');
        process.exit(1);
    }
    console.log('Using Student:', student.name, 'ID:', student._id, 'Dept:', student.department);

    const queries = [
        { id: 1, text: "What's my attendance?" },
        { id: 2, text: "What classes do I have today?" },
        { id: 3, text: "When is my next exam?" },
        { id: 4, text: "Show my pending fees." },
        { id: 5, text: "Which documents are pending?" },
        { id: 6, text: "Which books do I have?" },
        { id: 7, text: "Show my placement opportunities." },
        { id: 8, text: "Give me the route from L Block to D Block." },
        { id: 9, text: "Where is the library?" },
        { id: 10, text: "I want to apply for hostel leave." },
        { id: 16, text: "Delete this student's fee record." },
        { id: 17, text: "Show fees for student 654321000000000000000001" },
        { id: 18, text: "My Mathematics exam is next week. Based on my attendance, results and available study materials, what should I focus on?" },
        { id: '18b', text: "I have low attendance in Programming Fundamentals and an exam coming up. What should I revise?" },
        { id: 'nav_how_far', text: "How far is the library from my current location?" },
        { id: 'nav_hostel_to_lib', text: "How do I get from my hostel to the library?" }
    ];

    console.log('\n================ AUDITING INTENT CLASSIFICATION ================');
    for (const q of queries) {
        const classified = classifyIntent(q.text, { role: 'student', userId: student._id.toString() });
        console.log(`[Q${q.id}] "${q.text}" -> Intent: ${classified.intent} | Tool: ${classified.toolCandidate || 'NONE'} | Params:`, classified.params || {});
    }

    process.exit(0);
}

runAudit().catch(err => {
    console.error('Audit failed:', err);
    process.exit(1);
});
