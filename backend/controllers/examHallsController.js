const ExamSeating = require('../models/ExamSeating');
const ExamSchedule = require('../models/ExamSchedule');
const Room = require('../models/Room');
const User = require('../models/User');
const Notification = require('../models/Notification');
const mongoose = require('mongoose');

// Exams that still need seating (schedule not cancelled/archived, exam not yet conducted)
const listHallExams = async (req, res) => {
    try {
        const exams = await ExamSchedule.find({
            status: { $nin: ['cancelled', 'archived'] },
        }).sort({ examDate: 1 });

        const seating = await ExamSeating.aggregate([
            { $group: { _id: '$examination', count: { $sum: 1 } } },
        ]);
        const seatingMap = new Map(seating.map(s => [String(s._id), s.count]));

        // Candidate counts per exam from the enrolled class (for completion checks)
        const examsWithCounts = await Promise.all(exams.map(async (e) => {
            const candidates = await User.countDocuments({
                role: 'student',
                department: e.department,
                semester: e.semester,
                division: e.division,
            });
            return { e, candidates };
        }));

        const enriched = examsWithCounts.map(({ e, candidates }) => ({
            _id: e._id,
            academicYear: e.academicYear,
            semester: e.semester,
            department: e.department,
            division: e.division,
            subject: e.subject,
            subjectCode: e.subjectCode,
            examType: e.examType,
            examDate: e.examDate,
            startTime: e.startTime,
            endTime: e.endTime,
            venue: e.venue,
            status: e.status,
            seatingStatus: e.seatingStatus || 'open',
            seatingPublishedAt: e.seatingPublishedAt,
            totalStudents: candidates,
            allocated: seatingMap.get(String(e._id)) || 0,
            complete: candidates > 0 && (seatingMap.get(String(e._id)) || 0) >= candidates,
        }));

        const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);

        res.json({
            exams: enriched,
            stats: {
                total: enriched.length,
                upcoming: enriched.filter(e => new Date(e.examDate).getTime() >= todayEnd.getTime()).length,
                today: enriched.filter(e => { const d = new Date(e.examDate); return d >= todayStart && d <= todayEnd; }).length,
                seated: seating.reduce((a, s) => a + s.count, 0),
            },
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Active halls free on the exam's date/time, with per-hall availability for this exam
const getAvailableHalls = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.examId);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });

        const date = exam.examDate;
        const startTime = exam.startTime;
        const endTime = exam.endTime;

        const existingSeats = await ExamSeating.find({ examination: exam._id }).select('room');
        const perRoom = {};
        existingSeats.forEach(s => { perRoom[String(s.room)] = (perRoom[String(s.room)] || 0) + 1; });

        // Exams (other than this one) that already claim a hall on this date/time slot
        const conflicting = await ExamSchedule.find({
            _id: { $ne: exam._id },
            isActive: true,
            status: { $nin: ['archived', 'rejected'] },
            examDate: date,
            $or: [
                { startTime: { $lt: endTime, $gte: startTime } },
                { endTime: { $gt: startTime, $lte: endTime } },
                { startTime: { $lte: startTime }, endTime: { $gte: endTime } },
            ],
        }).select('room venue');

        const bookedRoomIds = new Set();
        const bookedVenues = new Set();
        conflicting.forEach(c => {
            if (c.room) bookedRoomIds.add(String(c.room._id || c.room));
            if (c.venue) bookedVenues.add(String(c.venue).toLowerCase());
        });

        const rooms = await Room.find({ status: 'Active' }).populate('building', 'name').sort({ roomNumber: 1 });
        // Only leave a conflict when the room is already booked OR its room-number venue string is taken
        const available = rooms.map(r => {
            const isThisExamRoom = exam.room && String(exam.room._id || exam.room) === String(r._id);
            const conflict = !isThisExamRoom && (bookedRoomIds.has(String(r._id)) || bookedVenues.has(String(r.roomNumber).toLowerCase()));
            return {
                _id: r._id,
                roomNumber: r.roomNumber,
                building: r.building || null,
                capacity: r.capacity,
                allocated: perRoom[String(r._id)] || 0,
                availableSlots: Math.max(r.capacity - (perRoom[String(r._id)] || 0), 0),
                status: conflict ? 'booked' : 'free',
            };
        }).filter(r => r.status === 'free');

        res.json({ exam: { _id: exam._id, examDate: date, startTime, endTime }, halls: available });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const seatingLocked = (exam) => (exam.seatingStatus || 'open') === 'published';

const getSeatingPlan = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.examId);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });

        const seats = await ExamSeating.find({ examination: exam._id })
            .populate('room', 'roomNumber building floor roomType capacity')
            .populate('student', 'name rollNumber enrollmentNumber')
            .sort({ 'room.roomNumber': 1, studentName: 1 });

        // Group by room, then assign sequential seat numbers
        const byRoom = {};
        seats.forEach(s => {
            const key = String(s.room._id);
            if (!byRoom[key]) byRoom[key] = { room: s.room, students: [] };
            byRoom[key].students.push(s);
        });

        const rooms = Object.values(byRoom).map(grp => ({
            room: grp.room,
            capacity: grp.room.capacity,
            allocated: grp.students.length,
            seats: grp.students.map((s, i) => ({
                allocationId: s._id,
                seatNumber: s.seatNumber || `${i + 1}`,
                student: s.student,
            })),
        }));

        res.json({
            exam: {
                _id: exam._id, subject: exam.subject, subjectCode: exam.subjectCode, examType: exam.examType,
                department: exam.department, division: exam.division, semester: exam.semester,
                examDate: exam.examDate, startTime: exam.startTime, endTime: exam.endTime, venue: exam.venue,
                academicYear: exam.academicYear,
            },
            rooms,
            totalAllocated: seats.length,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Students that should be seated for an exam (scope = exam class)
const getAllocateCandidates = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.examId);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });

        const [students, allocated] = await Promise.all([
            User.find({
                role: 'student',
                department: exam.department,
                semester: exam.semester,
                division: exam.division,
            }).select('name rollNumber enrollmentNumber').sort('name'),
            ExamSeating.find({ examination: exam._id }).select('student'),
        ]);

        const allocatedIds = new Set(allocated.map(a => String(a.student)));
        const candidates = students.map(s => ({
            ...s.toObject(),
            allocated: allocatedIds.has(String(s._id)),
        }));

        res.json({ students: candidates, total: candidates.length, allocated: allocated.length });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const allocateStudents = async (req, res) => {
    try {
        const { roomId, studentIds } = req.body;
        const exam = await ExamSchedule.findById(req.params.examId);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (exam.status === 'cancelled' || exam.status === 'archived') {
            return res.status(400).json({ message: 'Cannot seat a cancelled or archived exam' });
        }
        if (!roomId || !Array.isArray(studentIds) || studentIds.length === 0) {
            return res.status(400).json({ message: 'roomId and studentIds[] are required' });
        }

        const room = await Room.findById(roomId);
        if (!room) return res.status(404).json({ message: 'Room not found' });
        if (room.status !== 'Active') return res.status(400).json({ message: 'Selected exam hall is not active' });
        if (seatingLocked(exam)) {
            return res.status(400).json({ message: 'Seating plan is already published and locked. Reopen the seating plan before making changes.' });
        }

        // The hall must be free on this exam's date/time slot (no other live exam booked in it)
        const conflictingRoom = await ExamSchedule.findOne({
            _id: { $ne: exam._id },
            isActive: true,
            status: { $nin: ['archived', 'rejected'] },
            examDate: exam.examDate,
            $and: [
                { $or: [{ room: room._id }, { venue: { $regex: `^${room.roomNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }] },
                {
                    $or: [
                        { startTime: { $lt: exam.endTime, $gte: exam.startTime } },
                        { endTime: { $gt: exam.startTime, $lte: exam.endTime } },
                        { startTime: { $lte: exam.startTime }, endTime: { $gte: exam.endTime } },
                    ],
                },
            ],
        });
        if (conflictingRoom) {
            return res.status(400).json({
                message: `Hall unavailable: "${room.roomNumber}" is already booked for ${conflictingRoom.subject} (${conflictingRoom.division}) during this exam slot`,
            });
        }

        // capacity = existing allocations in this room + new students, must not exceed room capacity
        const existingInRoom = await ExamSeating.countDocuments({ examination: exam._id, room: room._id });
        if (existingInRoom + studentIds.length > room.capacity) {
            return res.status(400).json({ message: `Room capacity exceeded: ${room.capacity} seats available in this hall` });
        }

        // validate student ids and restrict seating to enrolled students of this class (must run before any $in query)
        const validIds = studentIds.filter(sid => mongoose.Types.ObjectId.isValid(sid));
        if (validIds.length !== studentIds.length) {
            return res.status(400).json({ message: 'One or more student ids are invalid' });
        }
        const enrolled = await User.find({
            _id: { $in: validIds },
            role: 'student',
            department: exam.department,
            semester: exam.semester,
            division: exam.division,
        }).select('_id');
        if (enrolled.length !== validIds.length) {
            return res.status(400).json({ message: 'Only students enrolled in this class (department/division/semester) can be seated' });
        }

        // reject students already seated elsewhere for this exam
        const already = await ExamSeating.find({ examination: exam._id, student: { $in: studentIds } }).select('student');
        if (already.length > 0) {
            return res.status(400).json({ message: 'One or more selected students already have a seat for this exam' });
        }

        const docs = studentIds.map((sid, i) => ({
            examination: exam._id,
            room: room._id,
            student: sid,
            seatNumber: `${room.roomNumber}-${existingInRoom + i + 1}`,
            allocatedBy: req.user._id,
            allocatedAt: new Date(),
        }));
        await ExamSeating.insertMany(docs);

        res.status(201).json({ message: `${docs.length} student(s) seated in ${room.roomNumber}` });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: 'A student in the selection already has a seat for this exam' });
        }
        res.status(500).json({ message: error.message });
    }
};

const removeAllocation = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.examId);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (seatingLocked(exam)) {
            return res.status(400).json({ message: 'Seating plan is published and locked. Reopen it before removing allocations.' });
        }
        const seat = await ExamSeating.findOne({ _id: req.params.allocationId, examination: req.params.examId });
        if (!seat) return res.status(404).json({ message: 'Allocation not found' });
        await seat.deleteOne();
        res.json({ message: 'Seat allocation removed' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const clearSeating = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.examId);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (seatingLocked(exam)) {
            return res.status(400).json({ message: 'Seating plan is published and locked. Reopen it before clearing.' });
        }
        const r = await ExamSeating.deleteMany({ examination: exam._id });
        res.json({ message: `Cleared ${r.deletedCount} seat allocation(s)` });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const publishSeating = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.examId);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (seatingLocked(exam)) {
            return res.status(400).json({ message: 'Seating plan is already published and locked' });
        }
        const count = await ExamSeating.countDocuments({ examination: exam._id });
        if (count === 0) return res.status(400).json({ message: 'Nothing to publish. Allocate students to halls first.' });

        // Publish is only allowed when every roster student has been seated
        const roster = await User.countDocuments({
            role: 'student',
            department: exam.department,
            semester: exam.semester,
            division: exam.division,
        });
        if (roster > 0 && count < roster) {
            return res.status(400).json({
                message: `Seating plan incomplete: ${count} of ${roster} roster student(s) seated. All students must be seated before publishing.`,
            });
        }

        exam.seatingStatus = 'published';
        exam.seatingPublishedAt = new Date();
        exam.seatingPublishedBy = req.user._id;
        await exam.save();

        await Notification.create({
            title: 'Exam Hall Seating Published',
            message: `${exam.examType} - ${exam.subject} (${exam.division}) on ${exam.examDate?.toISOString?.()?.split('T')[0] || ''} at ${exam.startTime}. Hall seating is now available with your Examination Officer.`,
            targetRole: 'student',
            targetDepartment: exam.department,
            targetDivision: exam.division,
            createdBy: req.user._id,
        });

        res.json({ message: `Seating plan published and locked for ${exam.division} (${count}/${roster} students seated)` });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Reopen a published (locked) seating plan so allocations can be corrected
const reopenSeating = async (req, res) => {
    try {
        const exam = await ExamSchedule.findById(req.params.examId);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        if (!seatingLocked(exam)) {
            return res.status(400).json({ message: 'Seating plan is not published, nothing to reopen' });
        }
        exam.seatingStatus = 'open';
        exam.seatingPublishedAt = undefined;
        exam.seatingPublishedBy = undefined;
        await exam.save();
        res.json({ message: 'Seating plan reopened. Allocations can be edited again (students already notified should be re-informed on publish).' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    listHallExams,
    getAvailableHalls,
    getSeatingPlan,
    getAllocateCandidates,
    allocateStudents,
    removeAllocation,
    clearSeating,
    publishSeating,
    reopenSeating,
};