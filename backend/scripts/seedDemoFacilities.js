// Seed the campus facilities domain (Buildings / Floors / Rooms).
// Idempotent: buildings, floors and rooms are upserted by natural keys.
// Usage: node scripts/seedDemoFacilities.js
require('dotenv').config();
const mongoose = require('mongoose');

const Building = require('../models/Building');
const Floor = require('../models/Floor');
const Room = require('../models/Room');

const log = (...a) => console.log('[seedDemoFacilities]', ...a);

// buildingCode -> room definitions (roomNumber, roomType, capacity, department metadata)
const PLANS = [
    {
        building: { name: 'Academic Block A', code: 'ACA-A', numberOfFloors: 3, locationArea: 'Main Campus', status: 'Active', description: 'Teaching and departmental offices' },
        floors: [
            { floorNumber: 0, floorName: 'Ground Floor' },
            { floorNumber: 1, floorName: 'Floor 1' },
            { floorNumber: 2, floorName: 'Floor 2' }
        ],
        rooms: [
            { building: 'ACA-A', floor: 0, roomNumber: 'ACA-001', roomType: 'Classroom', capacity: 72, department: 'Computer Science & Engineering' },
            { building: 'ACA-A', floor: 0, roomNumber: 'ACA-002', roomType: 'Laboratory', capacity: 45, department: 'Computer Science & Engineering', facilities: ['Projector', 'Whiteboard'] },
            { building: 'ACA-A', floor: 1, roomNumber: 'ACA-101', roomType: 'Seminar Hall', capacity: 120, department: 'Academic Administration', facilities: ['Projector', 'PA System'] },
            { building: 'ACA-A', floor: 1, roomNumber: 'ACA-102', roomType: 'Office', capacity: 10, department: 'Computer Science & Engineering' },
            { building: 'ACA-A', floor: 2, roomNumber: 'ACA-201', roomType: 'Conference Room', capacity: 25, department: 'Academic Administration', facilities: ['Conference Table', 'Video Conferencing'] },
            { building: 'ACA-A', floor: 2, roomNumber: 'ACA-202', roomType: 'Classroom', capacity: 72, department: 'Computer Science & Engineering' }
        ]
    },
    {
        building: { name: 'University Administrative Block', code: 'ADM', numberOfFloors: 2, locationArea: 'Main Campus', status: 'Active', description: 'Administrative offices' },
        floors: [
            { floorNumber: 0, floorName: 'Ground Floor' },
            { floorNumber: 1, floorName: 'Floor 1' }
        ],
        rooms: [
            { building: 'ADM', floor: 0, roomNumber: 'ADM-001', roomType: 'Office', capacity: 12, department: 'Administration' },
            { building: 'ADM', floor: 0, roomNumber: 'ADM-002', roomType: 'Office', capacity: 8, department: 'Academic Administration' },
            { building: 'ADM', floor: 1, roomNumber: 'ADM-101', roomType: 'Conference Room', capacity: 20, department: 'Administration', facilities: ['Conference Table', 'Projector'] }
        ]
    },
    {
        building: { name: 'Central Library & Seminar Block', code: 'LIB', numberOfFloors: 2, locationArea: 'Main Campus', status: 'Active', description: 'Library and large gatherings' },
        floors: [
            { floorNumber: 0, floorName: 'Ground Floor' },
            { floorNumber: 1, floorName: 'Floor 1' }
        ],
        rooms: [
            { building: 'LIB', floor: 0, roomNumber: 'LIB-001', roomType: 'Auditorium', capacity: 200, department: 'Academic Administration', facilities: ['Stage', 'PA System'] },
            { building: 'LIB', floor: 1, roomNumber: 'LIB-101', roomType: 'Other', capacity: 60, department: 'Library', facilities: ['Reading Tables'] }
        ]
    }
];

async function upsertBuilding(def) {
    const b = await Building.findOneAndUpdate(
        { code: def.code },
        { $set: def },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    return b;
}

async function upsertFloor(building, floorNumber, floorName) {
    return Floor.findOneAndUpdate(
        { building: building._id, floorNumber },
        { $set: { building: building._id, floorNumber, floorName, status: 'Active' } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
}

async function upsertRoom(building, floor, roomDef) {
    return Room.findOneAndUpdate(
        { building: building._id, roomNumber: roomDef.roomNumber },
        {
            $set: {
                building: building._id,
                floor: floor._id,
                roomNumber: roomDef.roomNumber,
                roomType: roomDef.roomType,
                capacity: roomDef.capacity,
                status: 'Active',
                department: roomDef.department || '',
                facilities: roomDef.facilities || [],
                description: roomDef.description || ''
            }
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
}

async function main() {
    await mongoose.connect(process.env.MONGO_URI);
    log('connected');

    // Remove orphan floors (no valid building reference) — consistency cleanup for the empty facilities domain.
    const orphanFloors = await Floor.find({});
    let removed = 0;
    for (const f of orphanFloors) {
        const b = await Building.findById(f.building).lean();
        if (!b) {
            await Floor.deleteOne({ _id: f._id });
            removed++;
        }
    }
    if (removed > 0) log(`removed ${removed} orphan floor record(s)`);

    let bCount = 0, fCount = 0, rCount = 0;
    for (const plan of PLANS) {
        const building = await upsertBuilding(plan.building);
        bCount++;
        for (const fl of plan.floors) {
            const floor = await upsertFloor(building, fl.floorNumber, fl.floorName);
            fCount++;
        }
        for (const roomDef of plan.rooms) {
            const floor = await Floor.findOne({ building: building._id, floorNumber: roomDef.floor }).lean();
            if (!floor) continue;
            await upsertRoom(building, floor, roomDef);
            rCount++;
        }
    }

    log(`buildings: ${bCount} | floors: ${fCount} | rooms: ${rCount}`);
    log('done');
    process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });