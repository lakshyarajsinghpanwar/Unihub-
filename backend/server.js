const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const { errorHandler } = require('./middleware/errorHandler');
const startCleanupJob = require('./jobs/cleanupProfileRequests');

// Load environment variables
dotenv.config();

// Connect to database
connectDB();

const app = express();
const server = http.createServer(app);

// Allowed origins: local dev + production Vercel frontend
const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:3000",
    process.env.FRONTEND_URL,
].filter(Boolean);

const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, Render health checks)
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error(`CORS blocked: ${origin}`));
        }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
};

// Initialize Socket.io
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST", "PUT", "DELETE"],
        credentials: true
    }
});

// Middleware
app.use(cors(corsOptions));
app.use(helmet());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Debug Middleware
app.use((req, res, next) => {
    console.log(`[Request] ${req.method} ${req.path}`);
    console.log('Origin:', req.headers.origin);
    next();
});

// Maintenance Mode Guard
const maintenanceMiddleware = require('./middleware/maintenanceMiddleware');
app.use(maintenanceMiddleware);

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/academic', require('./routes/academicRoutes'));
app.use('/api/complaints', require('./routes/complaintRoutes'));
app.use('/api/locations', require('./routes/locationRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/timetable', require('./routes/timetableRoutes'));
app.use('/api/subjects', require('./routes/subjectRoutes'));
app.use('/api/feedback', require('./routes/feedbackRoutes'));
app.use('/api/assignments', require('./routes/assignmentRoutes'));
app.use('/api/profile-requests', require('./routes/profileRequestRoutes'));
app.use('/api/calendar', require('./routes/academicCalendarRoutes'));
app.use('/api/exams', require('./routes/examRoutes'));
app.use('/api/exam-halls', require('./routes/examHallsRoutes'));
app.use('/api/results', require('./routes/resultsRoutes'));
app.use('/api/academic-master', require('./routes/academicMasterRoutes'));
app.use('/api/system-admin', require('./routes/systemAdminRoutes'));
app.use('/api/it-admin', require('./routes/itAdminRoutes'));
app.use('/api/facilities', require('./routes/facilityRoutes'));
app.use('/api/registrar', require('./routes/registrarRoutes'));
app.use('/api/registrations', require('./routes/studentRegistrationRoutes'));
app.use('/api/hostel', require('./routes/hostelRoutes'));
app.use('/api/hostel-admin', require('./routes/hostelAdminRoutes'));
app.use('/api/student/hostel', require('./routes/studentHostelRoutes'));
app.use('/api/leave', require('./routes/leaveRoutes'));
app.use('/api/admin-officer', require('./routes/adminOfficerRoutes'));
app.use('/api/student/documents', require('./routes/studentDocumentRoutes'));
app.use('/api/circulars', require('./routes/circularFeedRoutes'));
app.use('/api/meetings', require('./routes/meetingParticipantRoutes'));
app.use('/api/finance', require('./routes/financeRoutes'));
app.use('/api/transport', require('./routes/transportRoutes'));
app.use('/api/placement', require('./routes/placementRoutes'));
app.use('/api/library', require('./routes/libraryRoutes'));
app.use('/api/security', require('./routes/securityRoutes'));
app.use('/api/documents', require('./routes/documentVerificationRoutes'));
app.use('/api/ai', require('./routes/aiRoutes'));


// Static folders
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
    res.send('UniHub API is running...');
});

// Socket.io connection handler
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);

    socket.on('join_room', (room) => {
        socket.join(room);
        console.log(`User ${socket.id} joined room ${room}`);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

// Make io accessible to routes
app.set('io', io);

// Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5001;

server.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
    startCleanupJob();
});

// Robust port handling
server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is in use, attempting to clear...`);
        const { execSync } = require('child_process');
        try {
            execSync(`lsof -t -i :${PORT} | xargs kill -9`);
            console.log(`Port ${PORT} cleared. Restarting server in 2s...`);
            setTimeout(() => {
                server.listen(PORT);
            }, 2000);
        } catch (err) {
            console.error('Failed to clear port automatically:', err.message);
            process.exit(1);
        }
    }
});

// Graceful shutdown
const shutdown = () => {
    console.log('Shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });

    // If server takes too long to close, force exit
    setTimeout(() => {
        console.error('Could not close connections in time, forcefully shutting down');
        process.exit(1);
    }, 10000);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Handle unhandled promise rejections
process.on('unhandledRejection', (err, promise) => {
    console.error(`[Unhandled Rejection] Error: ${err.message}`);
    console.error(err.stack);
    // Graceful shutdown on fatal errors
    shutdown();
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
    console.error(`[Uncaught Exception] Error: ${err.message}`);
    console.error(err.stack);
    process.exit(1);
});
