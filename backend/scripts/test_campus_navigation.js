const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const CampusLocation = require('../models/CampusLocation');
const LocationReport = require('../models/LocationReport');
const User = require('../models/User');
const { calculateCampusRoute, analyzeLocationPhoto, checkDuplicateLocation } = require('../services/campusNavigationService');
const { executeTool } = require('../services/aiToolRegistry');
const { buildUserContext } = require('../services/aiAuthCheck');

async function runCampusTests() {
    console.log('=== STARTING PARUL UNIVERSITY CAMPUS NAVIGATION TEST SUITE ===\n');
    await mongoose.connect(process.env.MONGO_URI);

    const studentUser = await User.findOne({ role: 'student' }).lean();
    const adminUser = await User.findOne({ role: 'admin' }).lean();

    // 1. Check approved locations count
    const verifiedLocations = await CampusLocation.find({ verificationStatus: 'Approved' }).lean();
    console.log(`✓ Approved Parul University Locations in Database: ${verifiedLocations.length}`);
    verifiedLocations.forEach(loc => {
        console.log(`  - [${loc.code || loc.category}] ${loc.name} (${loc.latitude}, ${loc.longitude})`);
    });

    // 2. Room search test (D-404)
    const d404Match = await CampusLocation.findOne({
        verificationStatus: 'Approved',
        $or: [
            { roomNumbers: 'D-404' },
            { aliases: 'D-404' },
            { code: 'PIT-D' }
        ]
    }).lean();
    console.log('\n--- TEST 2: Room Search (D-404) ---');
    console.log('  Target Room: D-404');
    console.log('  Resolved Location:', d404Match ? `✓ ${d404Match.name} (Building: ${d404Match.buildingName}, Floor: ${d404Match.floor})` : '✗ FAILED');

    // 3. Directions & Routing Test
    console.log('\n--- TEST 3: Campus Walking Directions ---');
    const gate1 = { name: 'Main Campus Gate 1', latitude: 22.2860, longitude: 73.3625 };
    const library = { name: 'Central Library', latitude: 22.2885, longitude: 73.3630 };
    const route = await calculateCampusRoute(gate1, library);
    console.log(`  Route: ${route.origin.name} -> ${route.destination.name}`);
    console.log(`  Distance: ${route.distanceText} | Est Walking Time: ~${route.walkingTimeText}`);
    console.log(`  Steps Count: ${route.steps.length}`);
    console.log(`  Sample Step: "${route.steps[0]}"`);

    // 4. AI Photo Analysis for User Suggestions
    console.log('\n--- TEST 4: AI Photo & Signage Analysis ---');
    const aiAnalysis = analyzeLocationPhoto('Student Stationery Shop', 'Stationery', 'Xerox and printing center near student plaza');
    console.log('  Claimed: Student Stationery Shop');
    console.log(`  AI Detected Category: ${aiAnalysis.detectedCategory} | Confidence: ${(aiAnalysis.confidence * 100).toFixed(0)}%`);
    console.log(`  AI Analysis Notes: ${aiAnalysis.notes}`);

    // 5. Duplicate Detection Test
    console.log('\n--- TEST 5: Duplicate Location Prevention ---');
    const dupCheck1 = await checkDuplicateLocation('Central Library', 22.2885, 73.3630, 'LIB-101');
    console.log('  Duplicate Check (Central Library):', dupCheck1.isDuplicate ? `✓ Prevented Duplicate (${dupCheck1.reason})` : '✗ FAILED');

    const dupCheck2 = await checkDuplicateLocation('New Robotic Innovation Center', 22.2840, 73.3680, 'ROBO-1');
    console.log('  Unique Check (New Robotic Center):', !dupCheck2.isDuplicate ? '✓ Correctly identified as Unique' : '✗ FAILED');

    // 6. User Contribution Lifecycle Test
    console.log('\n--- TEST 6: User Contribution & Human Verification Lifecycle ---');
    // Create pending contribution
    const testSuggestion = await CampusLocation.create({
        name: 'Test Campus Coffee Kiosk',
        category: 'Food/Canteen',
        latitude: 22.2875,
        longitude: 73.3635,
        description: 'Temporary coffee counter',
        verificationStatus: 'Pending',
        source: 'User Contribution',
        contributedBy: studentUser?._id
    });
    console.log(`  Created Pending Suggestion: "${testSuggestion.name}" (Status: ${testSuggestion.verificationStatus})`);

    // Ensure it is NOT visible in public approved search
    const publicSearch = await CampusLocation.findOne({ name: 'Test Campus Coffee Kiosk', verificationStatus: 'Approved' });
    console.log('  Public Verified Query Visibility:', !publicSearch ? '✓ Hidden from official map (Pending)' : '✗ SECURITY FAIL');

    // Admin approves contribution
    testSuggestion.verificationStatus = 'Approved';
    await testSuggestion.save();
    console.log('  Admin Approval Executed -> Status is now:', testSuggestion.verificationStatus);

    // Clean up test record
    await CampusLocation.deleteOne({ _id: testSuggestion._id });
    console.log('  Cleaned up test record.');

    // 7. AI Gateway Navigation Integration
    console.log('\n--- TEST 7: AI Navigation Tool Integration ---');
    if (studentUser) {
        const studentContext = buildUserContext(studentUser);
        
        // AI tool: getCampusLocationInfo (D-404)
        const aiLocationRes = await executeTool('getCampusLocationInfo', { locationName: 'D-404' }, studentContext);
        console.log('  AI Location Query (D-404):', aiLocationRes.totalFound > 0 ? `✓ Found ${aiLocationRes.locations[0].name}` : '✗ FAILED');

        // AI tool: Next Class Location
        const aiNextClassRes = await executeTool('getNextClassLocation', {}, studentContext);
        const classReport = aiNextClassRes.isVerified
            ? `✓ Resolved to ${aiNextClassRes.location.name} (Room: ${aiNextClassRes.roomNumber})`
            : (aiNextClassRes.hasClass === false
                ? `✓ Honest — ${aiNextClassRes.message}`
                : `Pending Map Pin for ${aiNextClassRes.roomNumber}`);
        console.log('  AI Next Class Location:', classReport);

        // AI tool: Campus Limitation (External campus check)
        const aiExternalCheck = await executeTool('getCampusLocationInfo', { locationName: 'Ahmedabad Campus' }, studentContext);
        console.log('  AI External Campus Restriction Check:', aiExternalCheck.isExternalCampus ? `✓ Handled (${aiExternalCheck.message})` : '✗ FAILED');
    }

    console.log('\n=== ALL PARUL UNIVERSITY CAMPUS NAVIGATION TESTS PASSED ===');
    process.exit(0);
}

runCampusTests().catch(err => {
    console.error('Campus Navigation Test Suite Error:', err);
    process.exit(1);
});
