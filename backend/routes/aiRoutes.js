const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const {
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
} = require('../controllers/aiController');
const {
    getAiStats,
    getAiLogs,
    getAiConfig,
    updateAiConfig
} = require('../controllers/aiAdminController');

// All AI routes require authentication
router.use(protect);

// ── General AI User Endpoints ───────────────────────────────────────────────
router.get('/greeting', handleGetGreeting);
router.post('/chat', handleChatQuery);
router.post('/execute-action', handleActionExecution);
router.post('/feedback', handleCollectFeedback);
router.post('/rag/reindex', authorize('admin', 'faculty'), handleRagReindex);

// ── Phase 1B: Complaint AI Classification ───────────────────────────────────
router.post('/classify-complaint', handleClassifyComplaint);

// ── UniHub AI Study Mode: Topics, Quiz, Summarize & Ask ─────────────────────
router.get('/document/:noteId/topics', handleGetDocumentTopics);
router.get('/document/:noteId/quiz', handleGetDocumentQuiz);
router.post('/document/:noteId/summarize', handleDocumentSummarize);
router.post('/document/:noteId/ask', handleDocumentAsk);

// ── Super Admin AI Control Center ───────────────────────────────────────────
router.get('/admin/stats', authorize('admin'), getAiStats);
router.get('/admin/logs', authorize('admin'), getAiLogs);
router.get('/admin/config', authorize('admin'), getAiConfig);
router.put('/admin/config', authorize('admin'), updateAiConfig);

module.exports = router;
