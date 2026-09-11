require('dotenv').config({ path: '/Users/mahindrachoudhary/UniHub/backend/.env' });
const mongoose = require('mongoose');
const Timetable = require('../models/Timetable');

async function migrateAndRecover() {
    console.log('=== STARTING TIMETABLE VERSIONING & RECOVERY MIGRATION ===');
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✓ Connected to MongoDB');

    try {
        const collection = mongoose.connection.collection('timetables');
        
        // 1. Drop old indexes that enforce single document per pattern
        const indexes = await collection.indexes();
        console.log('Existing indexes:', indexes.map(i => i.name));
        for (const idx of indexes) {
            if (idx.name.includes('slotPattern_1') && idx.name.includes('program_1')) {
                console.log(`Dropping old index: ${idx.name}`);
                await collection.dropIndex(idx.name);
            }
        }

        // 2. Fetch existing documents
        const allTT = await Timetable.find({});
        console.log(`Found ${allTT.length} timetable documents`);

        for (const tt of allTT) {
            console.log(`Processing TT: ${tt._id}, Pattern: ${tt.slotPattern}, Status: ${tt.status}`);

            // If it has a previousPublishedSchedule with slots, restore it as the ACTIVE PUBLISHED timetable
            const prevSlots = tt.previousPublishedSchedule?.flatMap(d => d.schedule?.flatMap(s => s.slots?.filter(sl => !sl.isEmpty))) || [];
            
            if (prevSlots.length > 0 && tt.slotPattern === 'A') {
                console.log(`  -> Restoring Pattern A as ACTIVE PUBLISHED TIMETABLE (Version 1, ${prevSlots.length} slots)`);
                tt.publishedSchedule = tt.previousPublishedSchedule;
                tt.status = 'published';
                tt.isActive = true;
                tt.versionNumber = 1;
                tt.timetableVersionId = 'TV-CSE-S1-V1';
                tt.publishedAt = tt.publishedAt || new Date('2026-09-01T10:00:00Z');
                await tt.save();
            } else if (tt.slotPattern === 'B') {
                console.log(`  -> Setting Pattern B as DRAFT (Version 2)`);
                tt.status = 'draft';
                tt.isActive = false;
                tt.versionNumber = 2;
                tt.timetableVersionId = 'TV-CSE-S1-V2';
                await tt.save();
            } else {
                tt.versionNumber = tt.versionNumber || 1;
                tt.timetableVersionId = tt.timetableVersionId || `TV-CSE-S1-V${tt.versionNumber}`;
                await tt.save();
            }
        }

        // 3. Ensure new indexes are built
        await Timetable.syncIndexes();
        console.log('✓ Synced new versioned indexes');

        console.log('=== MIGRATION AND RECOVERY COMPLETED SUCCESSFULLY ===');
    } catch (err) {
        console.error('Migration error:', err);
    } finally {
        await mongoose.disconnect();
    }
}

migrateAndRecover();
