const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const CampusLocation = require('../models/CampusLocation');
const Building = require('../models/Building');
const Room = require('../models/Room');

const PARUL_LOCATIONS = [
    {
        name: 'Parul Institute of Technology (PIT) - Block D',
        code: 'PIT-D',
        category: 'Academic Block',
        latitude: 22.2892,
        longitude: 73.3645,
        buildingName: 'Engineering Block D',
        floor: '4th Floor',
        roomNumbers: ['D-404', 'D-401', 'D-402', 'D-403', 'D-405', 'D-LAB-1', 'D-LAB-2'],
        aliases: ['D-404', 'PIT D', 'Block D', 'CSE Department', 'Engineering Block D', 'D404', 'CSE Lab'],
        description: 'Primary academic building for Computer Science & Engineering, Information Technology, and Advanced Computing Laboratories.',
        images: ['https://images.unsplash.com/photo-1562774053-701939374585?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Parul Institute of Technology (PIT) - Block A',
        code: 'PIT-A',
        category: 'Academic Block',
        latitude: 22.2896,
        longitude: 73.3648,
        buildingName: 'Academic Block A',
        floor: 'Ground to 3rd Floor',
        roomNumbers: ['ACA-001', 'ACA-002', 'ACA-101', 'ACA-102', 'ACA-201', 'ACA-202'],
        aliases: ['Block A', 'Academic Block A', 'ACA-101', 'ACA-102', 'Mechanical Block'],
        description: 'Houses Civil & Mechanical Engineering departments, seminar halls, and foundational lecture rooms.',
        images: ['https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Central Library (Swami Vivekananda Bhavan)',
        code: 'CLIB',
        category: 'Library',
        latitude: 22.2885,
        longitude: 73.3630,
        buildingName: 'Central Library & Seminar Block',
        floor: 'Ground to 4th Floor',
        roomNumbers: ['LIB-101', 'LIB-READING', 'LIB-DIGITAL'],
        aliases: ['Central Library', 'Library', 'Reading Hall', 'Vivekananda Bhavan', 'Digital Library'],
        description: 'Comprehensive 4-storey university library featuring over 100,000 volumes, international journal sections, and 500+ seat quiet study halls.',
        images: ['https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Parul Sevashram Hospital & Medical College',
        code: 'PSH',
        category: 'Hospital',
        latitude: 22.2905,
        longitude: 73.3615,
        buildingName: 'Sevashram Hospital Complex',
        floor: 'Ground Floor',
        roomNumbers: ['OPD-1', 'EMERGENCY', 'PHARMACY-1'],
        aliases: ['Hospital', 'Sevashram Hospital', 'Medical College', 'Emergency', 'Campus Clinic', 'Health Center'],
        description: '750-bed multi-specialty teaching hospital providing 24/7 emergency medical care, OPD consultations, and clinical training.',
        images: ['https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Sardar Patel University Administrative Block',
        code: 'SPAB',
        category: 'Administrative Block',
        latitude: 22.2878,
        longitude: 73.3638,
        buildingName: 'University Administrative Block',
        floor: '1st & 2nd Floor',
        roomNumbers: ['ADM-REGISTRAR', 'ADM-ACCOUNTS', 'ADM-EXAM', 'ADM-DEAN'],
        aliases: ['Admin Block', 'Registrar Office', 'Accounts Section', 'Main Office', 'Provost Office', 'Admissions'],
        description: 'Central administrative headquarters housing the Registrar Office, Examination Section, Student Finance Desk, and University Directorate.',
        images: ['https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Tagore Bhawan & Sardar Bhawan Hostel Block',
        code: 'TBH',
        category: 'Hostel',
        latitude: 22.2865,
        longitude: 73.3650,
        buildingName: 'Tagore Residential Complex',
        floor: 'Ground to 5th Floor',
        roomNumbers: ['TB-101', 'TB-201', 'SB-101', 'HOSTEL-MESS'],
        aliases: ['Tagore Hostel', 'Sardar Bhawan', 'Boys Hostel', 'Girls Hostel', 'Hostel Mess', 'Hostel Warden Office'],
        description: 'Air-conditioned and standard student residential towers with in-house dining mess, recreational lounges, and 24/7 security.',
        images: ['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'University Food Court & Student Canteen',
        code: 'FC1',
        category: 'Food/Canteen',
        latitude: 22.2882,
        longitude: 73.3642,
        buildingName: 'Student Plaza',
        floor: 'Ground Floor',
        roomNumbers: ['FC-MAIN', 'AMUL-PARLOUR', 'NESCAFE-KIOSK'],
        aliases: ['Canteen', 'Food Court', 'Cafeteria', 'Amul Parlour', 'Nescafe', 'Student Plaza', 'Snacks'],
        description: 'Multi-cuisine campus dining facility offering vegetarian thalis, fast food, beverages, and brand franchise counters.',
        images: ['https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Atal Bihari Vajpayee Sports Complex & Cricket Ground',
        code: 'ABSC',
        category: 'Sports',
        latitude: 22.2872,
        longitude: 73.3620,
        buildingName: 'Sports Arena',
        floor: 'Ground Level',
        roomNumbers: ['GYM-1', 'INDOOR-BADMINTON'],
        aliases: ['Sports Complex', 'Cricket Ground', 'Gym', 'Football Ground', 'Basketball Court', 'Athletic Track'],
        description: 'Full-size cricket oval, synthetic basketball and tennis courts, indoor badminton arena, and multi-station gymnasium.',
        images: ['https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Main Campus Gate 1 & Security Headquarters',
        code: 'GATE-1',
        category: 'Security',
        latitude: 22.2860,
        longitude: 73.3625,
        buildingName: 'Main Entrance Pavilion',
        floor: 'Ground Level',
        roomNumbers: ['SEC-HQ', 'VISITOR-PASS'],
        aliases: ['Gate 1', 'Main Gate', 'Security Office', 'Visitor Pass Counter', 'Entrance'],
        description: 'Primary vehicular and pedestrian access gateway on Limda-Waghodia Road with round-the-clock biometric and vehicle pass verification.',
        images: ['https://images.unsplash.com/photo-1577495508048-b635879837f1?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'University Bus Terminal & Transport Depot',
        code: 'TRANS-1',
        category: 'Transport',
        latitude: 22.2862,
        longitude: 73.3610,
        buildingName: 'Transport Yard',
        floor: 'Ground Level',
        roomNumbers: ['DISPATCH-OFFICE', 'DRIVER-LOUNGE'],
        aliases: ['Bus Depot', 'Transport Office', 'Bus Stand', 'Parking Lot', 'Transport Terminal', 'Bus Route Hub'],
        description: 'Designated boarding bay for over 80 university route buses connecting Vadodara, Anand, Nadiad, and Bharuch.',
        images: ['https://images.unsplash.com/photo-1570125909232-eb263c188f7e?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Campus Stationery & Academic Reprography Center',
        code: 'STAT-1',
        category: 'Stationery',
        latitude: 22.2880,
        longitude: 73.3640,
        buildingName: 'Student Service Arcade',
        floor: 'Ground Floor',
        roomNumbers: ['STAT-SHOP-1', 'PRINT-DESK'],
        aliases: ['Stationery Shop', 'Book Store', 'Xerox Shop', 'Printing Center', 'Stationery', 'Academic Supplies'],
        description: 'Official university bookstore for course textbooks, laboratory manuals, assignment sheets, engineering drawing tools, and xerox printing.',
        images: ['https://images.unsplash.com/photo-1589829085413-56de8ae18c73?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Tagore Bhawan - C (Boys Hostel)',
        code: 'TBH-C',
        category: 'Hostel',
        latitude: 22.2852,
        longitude: 73.3664,
        buildingName: 'Tagore Residential Block C',
        floor: 'Ground to 5th Floor',
        roomNumbers: ['TGC-101', 'TGC-201', 'TGC-301', 'TGC-401', 'TGC-501'],
        aliases: ['Tagore C', 'Tagore Bhawan C', 'Tagore Bhawan-C', 'TGC', 'Boys Hostel C'],
        description: 'One of the Tagore Bhawan residential towers (Tagore Bhawan-C) with AC and standard student rooms, in-house mess, Wi-Fi and 24x7 security.',
        images: ['https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Sardar Bhawan - A (Girls Hostel)',
        code: 'SBH-A',
        category: 'Hostel',
        latitude: 22.2869,
        longitude: 73.3662,
        buildingName: 'Sardar Residential Block A',
        floor: 'Ground to 5th Floor',
        roomNumbers: ['SB-A-101', 'SB-A-201', 'SB-A-301', 'SB-A-401', 'SB-A-501'],
        aliases: ['Sardar Bhawan-A', 'Sardar Bhawan A', 'Sardar Bhawan Block A', 'SB-A', 'Girls Hostel A'],
        description: 'Sardar Bhawan-A residential block with student accommodation, attached bathrooms, dining and campus security.',
        images: ['https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Sardar Bhawan - B (Boys Hostel)',
        code: 'SBH-B',
        category: 'Hostel',
        latitude: 22.2860,
        longitude: 73.3668,
        buildingName: 'Sardar Residential Block B',
        floor: 'Ground to 5th Floor',
        roomNumbers: ['SB-B-101', 'SB-B-201', 'SB-B-301', 'SB-B-401', 'SB-B-501'],
        aliases: ['Sardar Bhawan-B', 'Sardar Bhawan B', 'Sardar Bhawan Block B', 'SB-B', 'Boys Hostel B'],
        description: 'Sardar Bhawan-B residential block for male students with shared rooms, mess facility, Wi-Fi and round the clock security.',
        images: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Parul Institute of Technology - N Block',
        code: 'PIT-N',
        category: 'Academic Block',
        latitude: 22.2902,
        longitude: 73.3642,
        buildingName: 'Academic Block N',
        floor: 'Ground to 4th Floor',
        roomNumbers: ['N-101', 'N-102', 'N-201', 'N-301', 'N-LAB-1', 'N-LAB-2'],
        aliases: ['N-Block', 'N Block', 'Block N', 'Academic Block N'],
        description: 'Academic N-Block housing lecture classrooms and engineering practical laboratories.',
        images: ['https://images.unsplash.com/photo-1562774053-701939374585?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Parul Institute of Technology - L Block',
        code: 'PIT-L',
        category: 'Academic Block',
        latitude: 22.2908,
        longitude: 73.3646,
        buildingName: 'Academic Block L',
        floor: 'Ground to 4th Floor',
        roomNumbers: ['L-101', 'L-102', 'L-201', 'L-301', 'L-LAB-1'],
        aliases: ['L-Block', 'L Block', 'Block L', 'Academic Block L'],
        description: 'Academic L-Block with lecture rooms, tutorial halls and dedicated laboratory sections.',
        images: ['https://images.unsplash.com/photo-1541829070764-84a7d30dd3f3?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Administrative Block - A (University Directorate)',
        code: 'ADM-A',
        category: 'Administrative Block',
        latitude: 22.2881,
        longitude: 73.3631,
        buildingName: 'University Directorate - Block A',
        floor: 'Ground to 3rd Floor',
        roomNumbers: ['ADM-A-101', 'ADM-A-201', 'ADM-A-301'],
        aliases: ['Administrative Block-A', 'Admin Block A', 'Administrative Block A', 'Directorate'],
        description: 'Administrative Block-A housing the University Directorate, finance cell, and academic administration offices.',
        images: ['https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Main Campus Gate 2 (Vaghodia Side)',
        code: 'GATE-2',
        category: 'Security',
        latitude: 22.2912,
        longitude: 73.3622,
        buildingName: 'Secondary Entrance Pavilion',
        floor: 'Ground Level',
        roomNumbers: ['SEC-G2'],
        aliases: ['Gate 2', 'Second Gate', 'Secondary Gate', 'Vaghodia Gate'],
        description: 'Secondary vehicular and pedestrian access gate on the Vaghodia side of the main campus.',
        images: ['https://images.unsplash.com/photo-1577495508048-b635879837f1?w=800'],
        verificationStatus: 'Approved',
        source: 'Official'
    },
    {
        name: 'Central Campus Parking Plaza',
        code: 'PARK-1',
        category: 'Transport',
        latitude: 22.2900,
        longitude: 73.3620,
        buildingName: 'Central Parking Plaza',
        floor: 'Ground Level',
        roomNumbers: ['PARK-ZONE-A', 'PARK-ZONE-B'],
        aliases: ['Parking', 'Central Parking', 'Car Parking', 'Vehicle Parking'],
        description: 'Central multi-zone parking plaza for cars, two-wheelers and campus vehicles.',
        images: ['https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=800'],
        verificationStatus: 'Verified',
        source: 'Official'
    }
];

async function seed() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB. Seeding Parul University Vadodara Main Campus locations...');

        for (const loc of PARUL_LOCATIONS) {
            // Find or link matching building if exists
            const buildingDoc = await Building.findOne({
                $or: [
                    { name: new RegExp(loc.buildingName, 'i') },
                    { code: loc.code }
                ]
            });

            await CampusLocation.findOneAndUpdate(
                { name: loc.name },
                {
                    ...loc,
                    building: buildingDoc?._id || undefined,
                    verificationStatus: 'Approved',
                    reviewedBy: undefined,
                    verifiedAt: new Date(),
                    isArchived: false,
                    lastVerifiedDate: new Date()
                },
                { upsert: true, new: true }
            );
            console.log(`✓ Seeded/Updated: ${loc.name} (${loc.category})`);
        }

        console.log('\n✅ All Parul University Vadodara Main Campus locations seeded successfully!');
        process.exit(0);
    } catch (error) {
        console.error('Seeding error:', error);
        process.exit(1);
    }
}

seed();
