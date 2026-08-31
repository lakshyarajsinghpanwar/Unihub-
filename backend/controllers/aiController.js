const { processAiMessage, executeConfirmedAction } = require('../services/aiGatewayService');
const { reindexAllDocuments } = require('../services/aiRagService');
const { classifyComplaint } = require('../services/aiAnalyticsService');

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
        const { subject, description, category } = req.body;
        if (!description || description.trim().length < 10) {
            return res.status(400).json({ message: 'Please provide a complaint description of at least 10 characters.' });
        }
        // Reuse the deterministic classifyComplaint from aiAnalyticsService
        const classification = classifyComplaint(subject || '', description || '', category || '');
        res.json({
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

// @desc    AI document summarization
// @route   POST /api/ai/document/:noteId/summarize
// @access  Private (Student/Faculty with dept access)
const handleDocumentSummarize = async (req, res) => {
    try {
        const { summarizeNoteDocument } = require('../services/aiRagService');
        const { mode } = req.body;
        const { noteId } = req.params;
        const result = await summarizeNoteDocument(noteId, mode || 'keypoints', req.user);
        res.json(result);
    } catch (error) {
        console.error('[AI Document Summarize Error]:', error);
        res.status(500).json({ message: error.message || 'Summarization failed' });
    }
};

// @desc    AI question answering against specific document
// @route   POST /api/ai/document/:noteId/ask
// @access  Private (Student/Faculty with dept access)
const handleDocumentAsk = async (req, res) => {
    try {
        const { askNoteDocument } = require('../services/aiRagService');
        const { question } = req.body;
        const { noteId } = req.params;
        if (!question || question.trim().length < 3) {
            return res.status(400).json({ message: 'Please provide a question.' });
        }
        const result = await askNoteDocument(noteId, question, req.user);
        res.json(result);
    } catch (error) {
        console.error('[AI Document Ask Error]:', error);
        res.status(500).json({ message: error.message || 'Could not answer the question' });
    }
};

module.exports = {
    handleChatQuery,
    handleActionExecution,
    handleRagReindex,
    handleClassifyComplaint,
    handleDocumentSummarize,
    handleDocumentAsk
};
