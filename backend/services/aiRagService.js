/**
 * Authorized RAG Document Ingestion & Retrieval Service
 * 
 * Enforces Scope-First filtering:
 * Only documents authorized for the user's Department, Semester, and Role
 * are searched and returned to the LLM context.
 */

const DocumentChunk = require('../models/DocumentChunk');
const Note = require('../models/Note');
const Circular = require('../models/Circular');
const Assignment = require('../models/Assignment');

/**
 * Splits text into overlapping token-friendly chunks
 * @param {string} text 
 * @param {number} chunkSize 
 * @param {number} overlap 
 * @returns {string[]}
 */
const chunkText = (text, chunkSize = 400, overlap = 50) => {
    if (!text || typeof text !== 'string') return [];
    const words = text.trim().split(/\s+/);
    if (words.length <= chunkSize) return [words.join(' ')];

    const chunks = [];
    let i = 0;
    while (i < words.length) {
        const chunk = words.slice(i, i + chunkSize).join(' ');
        chunks.push(chunk);
        i += chunkSize - overlap;
    }
    return chunks;
};

/**
 * Extracts salient search keywords from text
 * @param {string} text 
 * @returns {string[]}
 */
const extractKeywords = (text) => {
    if (!text) return [];
    const cleaned = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    const stopWords = new Set([
        'the', 'is', 'at', 'which', 'on', 'and', 'a', 'an', 'in', 'to', 'for', 'of', 'with', 'as', 'by', 'that', 'this', 'it', 'from', 'are', 'be', 'or', 'was'
    ]);
    const words = cleaned.split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w));
    return Array.from(new Set(words)).slice(0, 30);
};

/**
 * Ingests and chunks all published Notes from the database
 */
const indexStudyNotes = async () => {
    try {
        const notes = await Note.find({}).populate('faculty', 'name department');
        let totalIndexed = 0;

        for (const note of notes) {
            // Delete existing chunks for this note
            await DocumentChunk.deleteMany({ sourceId: note._id });

            const textToChunk = `${note.title}\n${note.subject}\n${note.description || ''}\n${note.tags ? note.tags.join(', ') : ''}`;
            const chunks = chunkText(textToChunk, 300, 40);

            for (let idx = 0; idx < chunks.length; idx++) {
                await DocumentChunk.create({
                    sourceId: note._id,
                    sourceType: 'Note',
                    title: note.title || 'Study Material',
                    chunkIndex: idx,
                    totalChunks: chunks.length,
                    content: chunks[idx],
                    keywords: extractKeywords(`${note.title} ${note.subject} ${chunks[idx]}`),
                    department: note.department || (note.faculty && note.faculty.department) || 'General',
                    subject: note.subject,
                    semester: note.semester,
                    division: note.division,
                    allowedRoles: ['all', 'student', 'faculty'],
                    uploader: note.faculty ? note.faculty._id : null,
                    isPublished: true
                });
                totalIndexed++;
            }
        }
        return { success: true, totalNotes: notes.length, totalChunks: totalIndexed };
    } catch (error) {
        console.error('[RAG Indexing Error - Notes]:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Ingests and chunks published Circulars
 */
const indexCirculars = async () => {
    try {
        const circulars = await Circular.find({});
        let totalIndexed = 0;

        for (const circ of circulars) {
            await DocumentChunk.deleteMany({ sourceId: circ._id });

            const textToChunk = `${circ.title}\n${circ.content || circ.description || ''}`;
            const chunks = chunkText(textToChunk, 350, 50);

            for (let idx = 0; idx < chunks.length; idx++) {
                await DocumentChunk.create({
                    sourceId: circ._id,
                    sourceType: 'Circular',
                    title: circ.title,
                    chunkIndex: idx,
                    totalChunks: chunks.length,
                    content: chunks[idx],
                    keywords: extractKeywords(`${circ.title} ${chunks[idx]}`),
                    department: circ.department || 'General',
                    allowedRoles: circ.targetRole ? [circ.targetRole, 'all'] : ['all'],
                    targetPosition: circ.targetPosition || null,
                    isPublished: true
                });
                totalIndexed++;
            }
        }
        return { success: true, totalCirculars: circulars.length, totalChunks: totalIndexed };
    } catch (error) {
        console.error('[RAG Indexing Error - Circulars]:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Reindexes all university documents for RAG
 */
const reindexAllDocuments = async () => {
    const notesRes = await indexStudyNotes();
    const circRes = await indexCirculars();
    return {
        notes: notesRes,
        circulars: circRes,
        timestamp: new Date()
    };
};

/**
 * Scope-Aware RAG Retrieval
 * Applies user authorization and departmental boundaries before retrieving content.
 * 
 * @param {string} queryText 
 * @param {Object} userContext 
 * @param {number} topK 
 * @returns {Promise<Array>} Authorized matching chunks
 */
const searchAuthorizedDocuments = async (queryText, userContext, topK = 4) => {
    try {
        if (!queryText) return [];

        // Build strict security filters
        const securityFilter = {
            isPublished: true
        };

        // If user is a student, restrict to student-accessible docs and their department / general
        if (userContext.role === 'student') {
            securityFilter.$and = [
                {
                    $or: [
                        { allowedRoles: { $in: ['all', 'student'] } },
                        { allowedRoles: { $size: 0 } },
                        { allowedRoles: { $exists: false } }
                    ]
                },
                {
                    $or: [
                        { department: userContext.department },
                        { department: 'General' },
                        { department: { $exists: false } },
                        { department: null }
                    ]
                }
            ];

            // If student has a semester, prefer matching semester or null
            if (userContext.semester) {
                securityFilter.$and.push({
                    $or: [
                        { semester: userContext.semester },
                        { semester: { $exists: false } },
                        { semester: null }
                    ]
                });
            }
        } else if (userContext.role === 'faculty') {
            securityFilter.$or = [
                { allowedRoles: { $in: ['all', 'faculty'] } },
                { department: userContext.department },
                { department: 'General' }
            ];
        }

        // Keywords extraction from query
        const queryTerms = extractKeywords(queryText);
        const searchRegex = queryTerms.length > 0 ? new RegExp(queryTerms.join('|'), 'i') : new RegExp(queryText, 'i');

        // Query database with scope enforcement
        const candidateChunks = await DocumentChunk.find({
            ...securityFilter,
            $or: [
                { content: { $regex: searchRegex } },
                { title: { $regex: searchRegex } },
                { keywords: { $in: queryTerms } }
            ]
        })
        .limit(topK * 3)
        .lean();

        if (candidateChunks.length === 0) {
            // Fallback: search by title partial match within scope
            const fallback = await DocumentChunk.find(securityFilter).sort({ createdAt: -1 }).limit(topK).lean();
            return fallback.map(c => ({
                id: c._id,
                title: c.title,
                sourceType: c.sourceType,
                subject: c.subject,
                content: c.content,
                department: c.department
            }));
        }

        // Score results based on term frequency
        const scored = candidateChunks.map(chunk => {
            let score = 0;
            const text = `${chunk.title} ${chunk.content}`.toLowerCase();
            queryTerms.forEach(term => {
                const count = (text.match(new RegExp(term, 'g')) || []).length;
                score += count * 2;
            });
            if (chunk.subject && queryText.toLowerCase().includes(chunk.subject.toLowerCase())) {
                score += 10;
            }
            return {
                id: chunk._id,
                title: chunk.title,
                sourceType: chunk.sourceType,
                subject: chunk.subject,
                content: chunk.content,
                department: chunk.department,
                score
            };
        });

        scored.sort((a, b) => b.score - a.score);
        return scored.slice(0, topK);
    } catch (error) {
        console.error('[RAG Retrieval Error]:', error);
        return [];
    }
};

// ── Document AI: Summarize & Ask ─────────────────────────────────────────────

const path = require('path');
const fs = require('fs');

/**
 * Reads text content from a note's file (PDF or text).
 * Returns null if the file cannot be read.
 */
const readNoteFileContent = async (fileUrl) => {
    try {
        // Resolve local file path
        let filePath;
        if (fileUrl.startsWith('/uploads/')) {
            filePath = path.join(__dirname, '..', fileUrl);
        } else if (fileUrl.startsWith('http')) {
            // Cloudinary/remote URL — cannot read server-side without download
            return null;
        } else {
            filePath = path.join(__dirname, '..', fileUrl);
        }

        if (!fs.existsSync(filePath)) return null;

        const ext = path.extname(filePath).toLowerCase();

        if (ext === '.pdf') {
            const pdfModule = require('pdf-parse');
            const buffer = fs.readFileSync(filePath);
            let extractedText = '';

            if (pdfModule.PDFParse) {
                const parser = new pdfModule.PDFParse(new Uint8Array(buffer));
                const res = await parser.getText();
                extractedText = typeof res === 'string' ? res : (res?.text || '');
            } else if (typeof pdfModule === 'function') {
                const res = await pdfModule(buffer);
                extractedText = res?.text || '';
            }

            return extractedText && extractedText.trim().length > 20 ? extractedText : null;
        } else if (['.txt', '.md', '.csv'].includes(ext)) {
            return fs.readFileSync(filePath, 'utf8');
        }
        return null;
    } catch (err) {
        console.error('[Document AI] File read error:', err.message);
        return null;
    }
};

const { cleanPdfExtractionArtifacts, extractDocumentStructure } = require('./documentNormalizationService');
const { generateStudySynthesis, generateStudyQuiz, answerStudyQuestion } = require('./aiStudyService');

const normalizeDept = (d = '') => (d || '').toLowerCase().replace(/&/g, ' ').replace(/\band\b/gi, ' ').replace(/[^a-z0-9]/g, '');

/**
 * Verifies user is authorized to access a Note document.
 * Students: must match department (or note is "General").
 * Faculty: must match department.
 * Returns the note or null if unauthorized.
 */
const authorizeNoteAccess = async (noteId, user) => {
    const note = await Note.findById(noteId).populate('faculty', 'name department').lean();
    if (!note) return { note: null, error: 'Document not found.' };

    const userDeptNorm = normalizeDept(user.department || '');
    const noteDeptNorm = normalizeDept(note.department || '');

    if (user.role === 'student') {
        if (note.department && note.department !== 'General' &&
            noteDeptNorm !== userDeptNorm) {
            return { note: null, error: 'You are not authorized to access this document.' };
        }
    } else if (user.role === 'faculty') {
        if (note.department && note.department !== 'General' &&
            noteDeptNorm !== userDeptNorm) {
            // Faculty from same dept or uploader can access
            const isUploader = note.faculty && note.faculty._id.toString() === user._id.toString();
            if (!isUploader) return { note: null, error: 'You are not authorized to access this document.' };
        }
    }
    return { note, error: null };
};

/**
 * Returns structured document topics and formal definitions for the Study Mode Topic Navigator
 */
const getNoteStudyStructure = async (noteId, user) => {
    const { note, error } = await authorizeNoteAccess(noteId, user);
    if (error) return { success: false, error };

    const rawContent = await readNoteFileContent(note.fileUrl);
    const cleanedContent = cleanPdfExtractionArtifacts(rawContent || '');
    const structure = extractDocumentStructure(cleanedContent, note);

    return {
        success: true,
        noteId,
        title: note.title,
        subject: note.subject,
        faculty: note.faculty?.name,
        department: note.department,
        topics: structure.topics,
        definitions: structure.definitions,
        totalTopics: structure.totalTopics
    };
};

/**
 * Generates an interactive study quiz grounded strictly in the course material
 */
const getNoteStudyQuiz = async (noteId, user) => {
    const { note, error } = await authorizeNoteAccess(noteId, user);
    if (error) return { success: false, error };

    const rawContent = await readNoteFileContent(note.fileUrl);
    const cleanedContent = cleanPdfExtractionArtifacts(rawContent || '');
    const structure = extractDocumentStructure(cleanedContent, note);
    const questions = generateStudyQuiz(structure);

    return {
        success: true,
        noteId,
        title: note.title,
        subject: note.subject,
        totalQuestions: questions.length,
        questions
    };
};

/**
 * Generates structured, pedagogical study content (Key Points, Definitions, Exam Revision, Simple Explanation, etc.)
 */
const summarizeNoteDocument = async (noteId, mode = 'keypoints', user, topicId = null) => {
    const { note, error } = await authorizeNoteAccess(noteId, user);
    if (error) return { success: false, error };

    const rawContent = await readNoteFileContent(note.fileUrl);
    if (!rawContent) {
        return {
            success: false,
            error: 'Unable to read this document right now. The file may be in an unsupported format or unavailable. Please try downloading it directly.'
        };
    }

    const cleanedContent = cleanPdfExtractionArtifacts(rawContent);
    const structure = extractDocumentStructure(cleanedContent, note);
    const result = generateStudySynthesis(structure, mode, topicId);

    return {
        success: true,
        mode,
        topicId,
        noteId,
        title: note.title,
        subject: note.subject,
        faculty: note.faculty?.name,
        department: note.department,
        summary: result
    };
};

/**
 * Answers a specific question about a note document with conversational awareness and source grounding
 */
const askNoteDocument = async (noteId, question, user, conversationHistory = [], currentTopicId = null) => {
    const { note, error } = await authorizeNoteAccess(noteId, user);
    if (error) return { success: false, error };

    const rawContent = await readNoteFileContent(note.fileUrl);
    if (!rawContent) {
        return {
            success: false,
            error: 'Unable to read this document right now. Please try downloading it directly.',
            answer: null
        };
    }

    const cleanedContent = cleanPdfExtractionArtifacts(rawContent);
    const structure = extractDocumentStructure(cleanedContent, note);
    const response = answerStudyQuestion(structure, question, conversationHistory, currentTopicId, user);

    return {
        success: true,
        noteId,
        title: note.title,
        subject: note.subject,
        faculty: note.faculty?.name,
        question,
        answer: response.answer,
        source: response.source
    };
};

module.exports = {
    reindexAllDocuments,
    indexStudyNotes,
    indexCirculars,
    searchAuthorizedDocuments,
    getNoteStudyStructure,
    getNoteStudyQuiz,
    summarizeNoteDocument,
    askNoteDocument
};
