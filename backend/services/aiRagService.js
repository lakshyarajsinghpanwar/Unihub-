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
 * Generates a structured summary of a note document based on the requested mode.
 * NEVER fabricates content from title/description alone.
 */
const summarizeNoteDocument = async (noteId, mode = 'keypoints', user) => {
    const { note, error } = await authorizeNoteAccess(noteId, user);
    if (error) return { success: false, error };

    const content = await readNoteFileContent(note.fileUrl);
    if (!content) {
        return {
            success: false,
            error: 'Unable to read this document right now. The file may be in an unsupported format or unavailable. Please try downloading it directly.'
        };
    }

    // Chunk the document for processing (first 8000 chars to avoid overload)
    const excerpt = content.slice(0, 8000);
    const words = excerpt.split(/\s+/);
    const wordCount = words.length;

    // Extract key sentences (simple heuristic: non-trivial sentences > 8 words)
    const sentences = content
        .replace(/\n+/g, ' ')
        .split(/(?<=[.!?])\s+/)
        .filter(s => s.split(/\s+/).length > 6 && s.length > 40)
        .slice(0, 60);

    // Extract potential definitions (lines with "is defined as", "refers to", "means", "is a", "are")
    const definitions = sentences.filter(s =>
        /is defined as|refers to|is called|are called|means|is a type of|is an example of/i.test(s)
    ).slice(0, 10);

    // Extract potential key terms (capitalized phrases)
    const keyTerms = Array.from(new Set(
        (content.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*/g) || [])
            .filter(t => t.split(' ').length <= 4 && t.length > 3)
    )).slice(0, 20);

    let result = '';
    const docTitle = note.title;
    const subject = note.subject;

    switch (mode) {
        case 'short':
            result = `### 📄 Short Summary — ${docTitle}\n\n`;
            result += `**Subject:** ${subject}\n\n`;
            result += sentences.slice(0, 5).map(s => `> ${s.trim()}`).join('\n\n');
            result += `\n\n*Summary based on ${wordCount} words from the document.*`;
            break;

        case 'detailed':
            result = `### 📄 Detailed Summary — ${docTitle}\n\n`;
            result += `**Subject:** ${subject} | **Words:** ~${wordCount}\n\n`;
            const chunks = [];
            for (let i = 0; i < Math.min(sentences.length, 30); i += 5) {
                const group = sentences.slice(i, i + 5);
                if (group.length) chunks.push(`**Section ${Math.floor(i / 5) + 1}:**\n${group.map(s => `- ${s.trim()}`).join('\n')}`);
            }
            result += chunks.join('\n\n');
            break;

        case 'keypoints':
            result = `### 🔑 Key Points — ${docTitle}\n\n`;
            result += `**Subject:** ${subject}\n\n`;
            result += sentences.slice(0, 15).map((s, i) => `${i + 1}. ${s.trim()}`).join('\n');
            break;

        case 'definitions':
            result = `### 📚 Important Definitions — ${docTitle}\n\n`;
            result += `**Subject:** ${subject}\n\n`;
            if (definitions.length > 0) {
                result += definitions.map((d, i) => `**Definition ${i + 1}:** ${d.trim()}`).join('\n\n');
            } else {
                result += `No explicit definitions found in this document. Here are important sentences:\n\n`;
                result += sentences.slice(0, 8).map((s, i) => `${i + 1}. ${s.trim()}`).join('\n');
            }
            if (keyTerms.length > 0) {
                result += `\n\n**Key Terms Identified:** ${keyTerms.slice(0, 12).join(', ')}`;
            }
            break;

        case 'exam_revision':
            result = `### 📝 Exam Revision Notes — ${docTitle}\n\n`;
            result += `**Subject:** ${subject}\n\n`;
            result += `#### Important Points to Remember:\n`;
            result += sentences.slice(0, 15).map((s, i) => `${i + 1}. ${s.trim()}`).join('\n');
            if (definitions.length > 0) {
                result += `\n\n#### Key Definitions:\n`;
                result += definitions.slice(0, 5).map(d => `- ${d.trim()}`).join('\n');
            }
            if (keyTerms.length > 0) {
                result += `\n\n#### Key Terms: ${keyTerms.slice(0, 10).join(' · ')}`;
            }
            result += `\n\n> 💡 **Exam Tip:** Review these points carefully and cross-reference with your course notes.`;
            break;

        case 'simple':
            result = `### 💡 Simple Explanation — ${docTitle}\n\n`;
            result += `**Subject:** ${subject}\n\n`;
            result += `Here's what this document is about in simple terms:\n\n`;
            result += sentences.slice(0, 8).map(s => `- ${s.trim()}`).join('\n');
            result += `\n\n*This is a simplified overview. Open the document for complete details.*`;
            break;

        default:
            result = `### 📄 ${docTitle}\n\n`;
            result += sentences.slice(0, 10).map(s => `- ${s.trim()}`).join('\n');
    }

    return {
        success: true,
        mode,
        noteId,
        title: note.title,
        subject: note.subject,
        wordCount,
        summary: result
    };
};

/**
 * Answers a specific question about a note document using its actual content.
 */
const askNoteDocument = async (noteId, question, user) => {
    const { note, error } = await authorizeNoteAccess(noteId, user);
    if (error) return { success: false, error };

    const content = await readNoteFileContent(note.fileUrl);
    if (!content) {
        return {
            success: false,
            error: 'Unable to read this document right now. Please try downloading it directly.',
            answer: null
        };
    }

    // Find most relevant sentences using keyword overlap
    const questionKeywords = extractKeywords(question);
    const sentences = content
        .replace(/\n+/g, ' ')
        .split(/(?<=[.!?])\s+/)
        .filter(s => s.split(/\s+/).length > 5);

    const scored = sentences.map(s => {
        const lower = s.toLowerCase();
        const score = questionKeywords.reduce((acc, kw) =>
            acc + (lower.includes(kw) ? 2 : 0), 0);
        return { sentence: s, score };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);

    let answer;
    if (scored.length === 0) {
        answer = `### ❓ "${question}"\n\n*Based on "${note.title}" (${note.subject})*\n\n`;
        answer += `I could not find a specific answer to this question in the document. The document may not cover this topic explicitly.\n\n`;
        answer += `Here are the opening sentences of the document:\n`;
        answer += sentences.slice(0, 5).map(s => `- ${s.trim()}`).join('\n');
    } else {
        answer = `### ❓ "${question}"\n\n*From: "${note.title}" (${note.subject})*\n\n`;
        answer += `**Relevant content from the document:**\n\n`;
        answer += scored.slice(0, 5).map(x => `> ${x.sentence.trim()}`).join('\n\n');
        answer += `\n\n*Answer derived from actual document content. Review the full document for complete context.*`;
    }

    return {
        success: true,
        noteId,
        title: note.title,
        subject: note.subject,
        question,
        answer
    };
};

module.exports = {
    reindexAllDocuments,
    indexStudyNotes,
    indexCirculars,
    searchAuthorizedDocuments,
    summarizeNoteDocument,
    askNoteDocument
};
