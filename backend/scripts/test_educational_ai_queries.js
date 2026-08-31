const mongoose = require('mongoose');
require('dotenv').config({ path: 'backend/.env' });

const User = require('../models/User');
const { processAiMessage } = require('../services/aiGatewayService');
const { buildUserContext, authorizeTool } = require('../services/aiAuthCheck');

(async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB for Educational AI Tests...\n');

        const student = await User.findOne({ role: 'student', name: /Rahul/i });
        if (!student) {
            console.error('Rahul Nishad student record not found.');
            process.exit(1);
        }

        console.log(`Testing with Authenticated Student: ${student.name} (${student.department})\n`);

        const tests = [
            {
                name: 'Exact Bug User Prompt (Typo)',
                query: 'what is the normalzation',
                mustContain: ['Normalization', '1NF', '2NF', 'redundancy'],
                mustNotContain: ['Please specify a topic', 'For comprehensive conceptual assistance']
            },
            {
                name: 'Standard Educational Question',
                query: 'What is normalization?',
                mustContain: ['Normalization', 'anomal', 'database'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Subject Context Wording',
                query: 'Explain normalization in DBMS.',
                mustContain: ['DBMS Normalization', '1NF', '2NF', '3NF'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Beginner-Adapted Explanation',
                query: "Explain normalization like I'm a beginner.",
                mustContain: ['Simple Analogy', 'spreadsheet', 'Normalization'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Example Request',
                query: 'Give me an example of normalization.',
                mustContain: ['Normalization', '1NF', '2NF', '3NF'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Normal Forms Breakdown',
                query: 'What is 1NF, 2NF and 3NF?',
                mustContain: ['1NF', '2NF', '3NF', 'dependency'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Comparison Question',
                query: 'What is the difference between normalization and denormalization?',
                mustContain: ['Normalization', 'Denormalization', 'JOIN'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Database Keys Question',
                query: 'What is a primary key?',
                mustContain: ['Primary Key', 'Candidate Key', 'Foreign Key'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Data Structures / Algorithm Concept',
                query: 'What is recursion?',
                mustContain: ['Recursion', 'Base Case', 'stack'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Networking Protocol Concept',
                query: 'What is TCP?',
                mustContain: ['TCP', 'Handshake', 'Transport Layer'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Operating System Concept',
                query: 'Explain operating system.',
                mustContain: ['Operating System', 'Process', 'Scheduling', 'Deadlock'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Informal / Natural Phrasing',
                query: 'normalization kya hai?',
                mustContain: ['Normalization', 'Database'],
                mustNotContain: ['Please specify a topic']
            },
            {
                name: 'Regression: Personal Data Tool Check',
                query: 'What course am I enrolled in?',
                mustContain: ['B.Tech', 'Computer Science & Engineering'],
                mustNotContain: ['Please specify a topic']
            }
        ];

        let passedCount = 0;

        for (const t of tests) {
            console.log(`=======================================================`);
            console.log(`TEST: ${t.name}`);
            console.log(`QUERY: "${t.query}"`);

            const mockReq = {
                user: student,
                body: { message: t.query }
            };

            const res = await processAiMessage(mockReq);
            const msg = res.message || '';

            console.log(`Intent Detected: ${res.intent || 'None'}`);
            console.log(`Response Snippet:\n${msg.slice(0, 180)}...\n`);

            let failedReasons = [];

            // Check mustContain
            for (const keyword of t.mustContain) {
                if (!msg.toLowerCase().includes(keyword.toLowerCase())) {
                    failedReasons.push(`Missing expected keyword: "${keyword}"`);
                }
            }

            // Check mustNotContain
            for (const forbidden of t.mustNotContain) {
                if (msg.toLowerCase().includes(forbidden.toLowerCase())) {
                    failedReasons.push(`Found forbidden fallback text: "${forbidden}"`);
                }
            }

            if (failedReasons.length === 0) {
                console.log(`✓ PASSED\n`);
                passedCount++;
            } else {
                console.error(`✗ FAILED:`, failedReasons.join(', '), '\n');
            }
        }

        console.log('=======================================================');
        console.log(`EDUCATIONAL AI TEST SUMMARY: ${passedCount}/${tests.length} TESTS PASSED!`);
        console.log('=======================================================');

        process.exit(passedCount === tests.length ? 0 : 1);
    } catch (err) {
        console.error('Educational AI Test Failed:', err);
        process.exit(1);
    }
})();
