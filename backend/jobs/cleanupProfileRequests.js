const cron = require('node-cron');
const ProfileRequest = require('../models/ProfileRequest');

/**
 * Runs every hour and deletes profile requests that have been
 * Rejected or Completed for more than 24 hours.
 */
const startCleanupJob = () => {
    cron.schedule('0 * * * *', async () => {
        try {
            const cutoff = new Date(Date.now() - 14 * 60 * 60 * 1000); // 14 hours ago

            const result = await ProfileRequest.deleteMany({
                status: { $in: ['Rejected', 'Completed'] },
                updatedAt: { $lt: cutoff }
            });

            if (result.deletedCount > 0) {
                console.log(`[Cleanup] Removed ${result.deletedCount} resolved profile request(s) older than 24h`);
            }
        } catch (err) {
            console.error('[Cleanup] Failed to clean up profile requests:', err.message);
        }
    });

    console.log('[Cleanup] Profile request cleanup job scheduled (runs every hour)');
};

module.exports = startCleanupJob;
