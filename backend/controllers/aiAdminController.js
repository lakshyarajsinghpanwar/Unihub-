const AiAuditLog = require('../models/AiAuditLog');
const AiConfig = require('../models/AiConfig');
const DocumentChunk = require('../models/DocumentChunk');

// @desc    Get AI usage statistics and metrics
// @route   GET /api/ai/admin/stats
// @access  Private (Super Admin)
const getAiStats = async (req, res) => {
    try {
        const totalRequests = await AiAuditLog.countDocuments();
        const allowedRequests = await AiAuditLog.countDocuments({ authorizationResult: 'ALLOWED' });
        const deniedRequests = await AiAuditLog.countDocuments({ authorizationResult: 'DENIED' });
        const informationalRequests = await AiAuditLog.countDocuments({ 
            authorizationResult: { $nin: ['ALLOWED', 'DENIED'] } 
        });

        const actionsExecuted = await AiAuditLog.countDocuments({ actionStatus: 'EXECUTED' });
        const actionsPrepared = await AiAuditLog.countDocuments({ actionStatus: 'PREPARED' });
        const actionsInformational = await AiAuditLog.countDocuments({ 
            actionStatus: { $nin: ['EXECUTED', 'PREPARED'] } 
        });

        const indexedChunksCount = await DocumentChunk.countDocuments();
        const indexedDocsCount = (await DocumentChunk.distinct('sourceId')).length;

        // Group by role
        const byRole = await AiAuditLog.aggregate([
            { $group: { _id: '$role', count: { $sum: 1 } } }
        ]);

        // Group by intent
        const byIntent = await AiAuditLog.aggregate([
            { $group: { _id: '$intent', count: { $sum: 1 } } }
        ]);

        // Average latency
        const latencyAgg = await AiAuditLog.aggregate([
            { $group: { _id: null, avgLatency: { $avg: '$latencyMs' } } }
        ]);

        res.json({
            totalRequests,
            allowedRequests,
            deniedRequests,
            informationalRequests,
            actionsExecuted,
            actionsPrepared,
            actionsInformational,
            indexedChunksCount,
            indexedDocsCount,
            averageLatencyMs: Math.round(latencyAgg[0]?.avgLatency || 0),
            requestsByRole: byRole.map(r => ({ role: r._id, count: r.count })),
            requestsByIntent: byIntent.map(i => ({ intent: i._id, count: i.count }))
        });
    } catch (error) {
        console.error('[AI Admin Stats Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get AI Audit Logs with filtering and pagination
// @route   GET /api/ai/admin/logs
// @access  Private (Super Admin)
const getAiLogs = async (req, res) => {
    try {
        const { role, authorizationResult, page = 1, limit = 20 } = req.query;
        const query = {};

        if (role) query.role = role;
        if (authorizationResult) query.authorizationResult = authorizationResult;

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
        const logs = await AiAuditLog.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit, 10))
            .lean();

        const total = await AiAuditLog.countDocuments(query);

        res.json({
            logs,
            total,
            page: parseInt(page, 10),
            pages: Math.ceil(total / parseInt(limit, 10))
        });
    } catch (error) {
        console.error('[AI Admin Logs Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get current AI configuration
// @route   GET /api/ai/admin/config
// @access  Private (Super Admin)
const getAiConfig = async (req, res) => {
    try {
        let config = await AiConfig.findOne({ configKey: 'GLOBAL_AI_CONFIG' }).lean();
        if (!config) {
            config = await AiConfig.create({ configKey: 'GLOBAL_AI_CONFIG' });
        }
        res.json(config);
    } catch (error) {
        console.error('[AI Config Fetch Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update AI configuration
// @route   PUT /api/ai/admin/config
// @access  Private (Super Admin)
const updateAiConfig = async (req, res) => {
    try {
        const updated = await AiConfig.findOneAndUpdate(
            { configKey: 'GLOBAL_AI_CONFIG' },
            { ...req.body, lastUpdatedBy: req.user._id },
            { new: true, upsert: true }
        );
        res.json({ message: 'AI Configuration updated successfully', config: updated });
    } catch (error) {
        console.error('[AI Config Update Error]:', error);
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getAiStats,
    getAiLogs,
    getAiConfig,
    updateAiConfig
};
