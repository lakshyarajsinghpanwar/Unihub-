const { processAiMessage, executeConfirmedAction, getRoleAwareGreeting } = require('../services/aiGatewayService');
const { buildUserContext } = require('../services/aiAuthCheck');
const { reindexAllDocuments } = require('../services/aiRagService');
const { classifyComplaint } = require('../services/aiAnalyticsService');

// @desc    Get role-aware greeting and metadata
// @route   GET /api/ai/greeting
// @access  Private (All Authenticated UniHub Users)
const handleGetGreeting = async (req, res) => {
    try {
        const userContext = buildUserContext(req.user);
        const greeting = getRoleAwareGreeting(userContext);
        res.json({
            success: true,
            greeting,
            role: userContext.role,
            position: userContext.facultyPosition || userContext.staffPosition || userContext.adminRole || userContext.role
        });
    } catch (error) {
        console.error('[AI Greeting Error]:', error);
        res.status(500).json({ success: false, message: error.message || 'Failed to fetch greeting' });
    }
};

// @desc    Process AI chat query
// @route   POST /api/ai/chat
// @access  Private (All Authenticated UniHub Users)
const handleChatQuery = async (req, res) => {
    try {
        const response = await processAiMessage(req);
        res.json(response);
    } catch (error) {
        console.error('[AI Controller Error]:', error);
        res.status(500).json({ message: error.message || 'Error processing AI query' });
    }
};

// @desc    Execute user-confirmed AI write action
// @route   POST /api/ai/execute-action
// @access  Private (All Authenticated UniHub Users)
const handleActionExecution = async (req, res) => {
    try {
        const result = await executeConfirmedAction(req);
        res.json(result);
    } catch (error) {
        console.error('[AI Action Execution Error]:', error);
        res.status(400).json({ message: error.message || 'Failed to execute action' });
    }
};

// @desc    Trigger RAG document re-indexing
// @route   POST /api/ai/rag/reindex
// @access  Private (Admin / Faculty)
const handleRagReindex = async (req, res) => {
    try {
        const result = await reindexAllDocuments();
        res.json({ message: 'RAG documents re-indexed successfully', result });
    } catch (error) {
        console.error('[RAG Reindex Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    AI-powered complaint classification
// @route   POST /api/ai/classify-complaint
// @access  Private (All Authenticated UniHub Users)
const handleClassifyComplaint = async (req, res) => {
    try {
        const { subject, title, description, category } = req.body;
        const complaintText = description || '';
        const complaintSubject = subject || title || '';

        if (!complaintText || complaintText.trim().length < 10) {
            return res.status(400).json({ message: 'Please provide a complaint description of at least 10 characters.' });
        }
        // Reuse deterministic classifyComplaint from aiAnalyticsService
        const classification = classifyComplaint(complaintSubject, complaintText, category || '');
        res.json({
            category: classification.suggestedCategory,
            priority: classification.suggestedPriority,
            suggestedCategory: classification.suggestedCategory,
            suggestedPriority: classification.suggestedPriority,
            suggestedRecipient: classification.suggestedRecipient,
            aiSummary: classification.aiSummary,
            aiReason: classification.aiReason,
            confidence: classification.confidence,
            isSafetyCritical: classification.isSafetyCritical
        });
    } catch (error) {
        console.error('[AI Classify Complaint Error]:', error);
        res.status(500).json({ message: error.message || 'Classification failed' });
    }
};

// @desc    Get structured document topics and definitions for Study Mode
// @route   GET /api/ai/document/:noteId/topics
// @access  Private (Student/Faculty with dept access)
const handleGetDocumentTopics = async (req, res) => {
    try {
        const { getNoteStudyStructure } = require('../services/aiRagService');
        const { noteId } = req.params;
        const result = await getNoteStudyStructure(noteId, req.user);
        res.json(result);
    } catch (error) {
        console.error('[AI Document Topics Error]:', error);
        res.status(500).json({ message: error.message || 'Failed to extract topics' });
    }
};

// @desc    Get interactive study quiz grounded in the document
// @route   GET /api/ai/document/:noteId/quiz
// @access  Private (Student/Faculty with dept access)
const handleGetDocumentQuiz = async (req, res) => {
    try {
        const { getNoteStudyQuiz } = require('../services/aiRagService');
        const { noteId } = req.params;
        const result = await getNoteStudyQuiz(noteId, req.user);
        res.json(result);
    } catch (error) {
        console.error('[AI Document Quiz Error]:', error);
        res.status(500).json({ message: error.message || 'Failed to generate quiz' });
    }
};

// @desc    AI document study synthesis (Key Points, Definitions, Simple Explanation, etc.)
// @route   POST /api/ai/document/:noteId/summarize
// @access  Private (Student/Faculty with dept access)
const handleDocumentSummarize = async (req, res) => {
    try {
        const { summarizeNoteDocument } = require('../services/aiRagService');
        const { mode, topicId } = req.body;
        const { noteId } = req.params;
        const result = await summarizeNoteDocument(noteId, mode || 'keypoints', req.user, topicId);
        res.json(result);
    } catch (error) {
        console.error('[AI Document Summarize Error]:', error);
        res.status(500).json({ message: error.message || 'Summarization failed' });
    }
};

// @desc    AI question answering against specific document with conversational awareness
// @route   POST /api/ai/document/:noteId/ask
// @access  Private (Student/Faculty with dept access)
const handleDocumentAsk = async (req, res) => {
    try {
        const { askNoteDocument } = require('../services/aiRagService');
        const { question, conversationHistory, currentTopicId } = req.body;
        const { noteId } = req.params;
        if (!question || question.trim().length < 2) {
            return res.status(400).json({ message: 'Please provide a question.' });
        }
        const result = await askNoteDocument(noteId, question, req.user, conversationHistory || [], currentTopicId);
        res.json(result);
    } catch (error) {
        console.error('[AI Document Ask Error]:', error);
        res.status(500).json({ message: error.message || 'Could not answer the question' });
    }
};

// @desc    Record structured human feedback / override signals
// @route   POST /api/ai/feedback
// @access  Private (All Authenticated UniHub Users)
const handleCollectFeedback = async (req, res) => {
    try {
        const { module: fbModule, actionType, signal, aiSuggestion, userSelected, feedbackNote, meta } = req.body;
        const AiFeedback = require('../models/AiFeedback');

        if (!fbModule || !signal) {
            return res.status(400).json({ message: 'Missing module or feedback signal.' });
        }

        const validSignals = ['ACCEPTED', 'OVERRIDDEN', 'REJECTED', 'EDITED'];
        if (!validSignals.includes(signal)) {
            return res.status(400).json({ message: `Invalid signal. Must be one of: ${validSignals.join(', ')}` });
        }

        const feedback = await AiFeedback.create({
            userId: req.user._id,
            userRole: req.user.role,
            module: fbModule,
            actionType: actionType || 'USER_INTERACTION',
            signal,
            aiSuggestion,
            userSelected,
            feedbackNote,
            meta
        });

        res.status(201).json({
            success: true,
            feedbackId: feedback._id.toString(),
            message: 'Feedback signal recorded successfully.'
        });
    } catch (error) {
        console.error('[AI Collect Feedback Error]:', error);
        res.status(500).json({ message: error.message || 'Failed to record feedback' });
    }
};

module.exports = {
    handleGetGreeting,
    handleChatQuery,
    handleActionExecution,
    handleRagReindex,
    handleClassifyComplaint,
    handleGetDocumentTopics,
    handleGetDocumentQuiz,
    handleDocumentSummarize,
    handleDocumentAsk,
    handleCollectFeedback
};
