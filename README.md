# UniHub — University Management System

A centralized, role-aware University Management & Campus Intelligence System built on the MERN stack (MongoDB, Express.js, React.js, Node.js). UniHub digitizes and unifies academic planning, institutional administration, faculty teaching workflows, student lifecycle management, campus infrastructure, hostel and transportation logistics, financial tracking, and operational campus intelligence with server-authorized AI assistance.

---

## Table of Contents

1. [Executive Overview & Purpose](#1-executive-overview--purpose)
2. [Technology Stack & System Architecture](#2-technology-stack--system-architecture)
3. [Project Directory Structure](#3-project-directory-structure)
4. [Authentication, Sessions & Authorization (RBAC)](#4-authentication-sessions--authorization-rbac)
5. [User Roles & Institutional Hierarchies](#5-user-roles--institutional-hierarchies)
6. [Academic Master & Curriculum Architecture](#6-academic-master--curriculum-architecture)
7. [Timetable Engine & Publishing Lifecycle](#7-timetable-engine--publishing-lifecycle)
8. [Student Lifecycle & Profile Management](#8-student-lifecycle--profile-management)
9. [Faculty Workflows & Classroom Operations](#9-faculty-workflows--classroom-operations)
10. [Document Verification & Profile Correction Workflows](#10-document-verification--profile-correction-workflows)
11. [Campus Infrastructure & Facility Management](#11-campus-infrastructure--facility-management)
12. [Campus Map, GPS Geofencing & Walking Navigation](#12-campus-map-gps-geofencing--walking-navigation)
13. [Hostel Administration & Resident Logistics](#13-hostel-administration--resident-logistics)
14. [Transportation & Fleet Operations](#14-transportation--fleet-operations)
15. [Library Inventory & Circulation Management](#15-library-inventory--circulation-management)
16. [Campus Security & Visitor Operations](#16-campus-security--visitor-operations)
17. [Financial Structures & Student Fee Accounts](#17-financial-structures--student-fee-accounts)
18. [Examination Cell, Results & Academic Records](#18-examination-cell-results--academic-records)
19. [Training & Placement Management](#19-training--placement-management)
20. [Academic Calendar, Events & Notifications](#20-academic-calendar-events--notifications)
21. [Grievance Redressal & Institutional Feedback](#21-grievance-redressal--institutional-feedback)
22. [UniHub AI Assistant & Operational Gateway](#22-unihub-ai-assistant--operational-gateway)
23. [Dashboards Overview by User Role](#23-dashboards-overview-by-user-role)
24. [Audit Logs, Idempotency & Data Validation](#24-audit-logs-idempotency--data-validation)
25. [REST API Endpoints Reference](#25-rest-api-endpoints-reference)
26. [Installation, Environment Setup & Local Execution](#26-installation-environment-setup--local-execution)
27. [Database Backup & Master Data Seeding](#27-database-backup--master-data-seeding)
28. [Current Limitations & Production Roadmap](#28-current-limitations--production-roadmap)
29. [License & Credits](#29-license--credits)

---

## 1. Executive Overview & Purpose

Higher education institutions frequently suffer from fragmented software silos: course scheduling is isolated from room allocation, document verification is disconnected from student enrollment, hostel allocations do not integrate with academic registries, and students lack centralized visibility into their attendance, schedules, and fee balances.

**UniHub** resolves these structural challenges by delivering a single, unified database schema and API gateway that connects:
- **Academic Governance:** Program, course, department, specialization, subject master, and weekly curriculum requirements.
- **Automated Scheduling:** Multi-constraint timetable generation, conflict detection, dean review, and atomic published version swapping.
- **Institutional Compliance:** Mandatory document upload pipelines, role-partitioned review queues (Registrar, Admin, Administrative Officer), and profile change audit trails.
- **Physical Campus Logistics:** Real-world campus facility directories (Buildings, Floors, Rooms, Labs, Beds), interactive maps with GPS boundary validation, and OSRM-powered turn-by-turn walking navigation.
- **Auxiliary Campus Services:** Comprehensive management suites for Hostels, Transport Fleets, Central Library, Campus Security, Finance, and Placement Drives.
- **Role-Aware AI Intelligence:** An AI gateway enforcing strict server-side authorization boundaries, allowing authorized queries and multi-turn mutation actions with mandatory human confirmation.

---

## 2. Technology Stack & System Architecture

UniHub operates on a decoupled client-server model communicating over HTTP/REST with JSON payloads and JWT bearer authorization.

```
┌────────────────────────────────────────────────────────────────────────┐
│                          REACT FRONTEND CLIENT                         │
│   Vite · React 18 · React Router 6 · Tailwind CSS · React Icons / Lucide │
│   Axios Interceptors · Context API (Auth / Notification / AI Drawer)   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTP / REST (Bearer JWT)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                           EXPRESS API SERVER                           │
│   Node.js · Express 4 · CORS · Helmet · Express Validator              │
│   RBAC Auth Middleware · Multer / Cloudinary Uploader                  │
└──────────┬────────────────────────┬────────────────────────┬───────────┘
           │                        │                        │
           ▼                        ▼                        ▼
┌────────────────────┐   ┌────────────────────┐   ┌──────────────────────┐
│  REST CONTROLLERS  │   │   AI GATEWAY LAYER │   │ EXTERNAL INTEGRATIONS│
│  Academic, Timetable│  │  aiAuthCheck.js    │   │  OSRM Routing Engine │
│  Users, Facilities │   │  aiToolRegistry.js │   │  Cloudinary CDN      │
│  Hostel, Transport │   │  aiGatewayService  │   │  MongoDB Atlas       │
└──────────┬─────────┘   └──────────┬─────────┘   └──────────────────────┘
           │                        │
           ▼                        ▼
┌────────────────────────────────────────────────────────────────────────┐
│                           MONGODB DATABASE                             │
│   88 Mongoose Collections · Compound Indexes · Unique Constraints      │
│   Versioned Timetables · Geofenced Campus Locations · Audit Trails     │
└────────────────────────────────────────────────────────────────────────┘
```

### Core Technologies

| Layer | Technologies Used | Purpose |
| :--- | :--- | :--- |
| **Frontend Framework** | React 18, Vite | Single Page Application (SPA), fast HMR, reactive component rendering |
| **Styling & Icons** | Tailwind CSS, Lucide React, React Icons (`fa`, `md`, `hi`) | Responsive design, modern institutional theme, modal dialogs, status badges |
| **State & Navigation** | React Router v6, React Context (`AuthContext`, `AiContext`) | Client-side routing, protected route guards, centralized user state |
| **Backend Runtime** | Node.js (v18+), Express.js (v4) | RESTful API server, modular routing, error handling middleware |
| **Database & ODM** | MongoDB (v6+), Mongoose (v8) | NoSQL document storage, schemas, validation hooks, compound indexes |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` | Stateless session management, password hashing (salt factor 10) |
| **Media & Assets** | Cloudinary, Multer | Secure cloud storage for documents, identity proofs, and profile photos |
| **Routing & Geodata** | OpenStreetMap (OSRM API), Haversine Formula | Walking distance calculation, path geometry, campus geofencing |

---

## 3. Project Directory Structure

```text
UniHub/
├── backend/
│   ├── config/                  # Cloudinary and database connection configurations
│   ├── controllers/             # REST endpoint business logic (36 modular controllers)
│   │   ├── academicCalendarController.js
│   │   ├── academicMasterController.js
│   │   ├── authController.js
│   │   ├── complaintController.js
│   │   ├── documentVerificationController.js
│   │   ├── facilityController.js
│   │   ├── financeController.js
│   │   ├── hostelAdminController.js
│   │   ├── libraryController.js
│   │   ├── locationController.js
│   │   ├── placementController.js
│   │   ├── securityController.js
│   │   ├── timetableController.js
│   │   ├── transportController.js
│   │   └── userController.js
│   ├── middleware/              # Auth, role-verification, and upload middleware
│   │   ├── authMiddleware.js    # JWT verification & req.user population
│   │   ├── rbacMiddleware.js    # Role, position, and permission validation
│   │   └── uploadMiddleware.js  # Multer configuration for file uploads
│   ├── models/                  # 88 Mongoose data models
│   │   ├── AcademicEvent.js, AcademicRecord.js, AcademicYear.js
│   │   ├── Assignment.js, Attendance.js, Submission.js, Result.js
│   │   ├── Building.js, Floor.js, Room.js, CampusLocation.js
│   │   ├── Complaint.js, Feedback.js, Notification.js
│   │   ├── DocumentRequirement.js, DocumentVerification.js, ProfileRequest.js
│   │   ├── FeeStructure.js, StudentFee.js, FeeTransaction.js
│   │   ├── Hostel.js, HostelBlock.js, HostelRoom.js, HostelBed.js, HostelLeave.js
│   │   ├── LibraryLoan.js, Book.js, BookReservation.js
│   │   ├── PlacementDrive.js, PlacementApplication.js, PlacementOffer.js
│   │   ├── SecurityIncident.js, VisitorLog.js, GateLog.js, SecurityAlert.js
│   │   ├── Subject.js, CourseAllocation.js, Curriculum.js, Timetable.js
│   │   ├── TransportVehicle.js, TransportRoute.js, TransportRegistration.js
│   │   └── User.js, UserAuditLog.js, SystemConfig.js, AiAuditLog.js
│   ├── routes/                  # Express route declarations (36 route files)
│   ├── services/                # Core domain engines & intelligence layers
│   │   ├── aiAuthCheck.js       # Server-side tool authorization & security boundary
│   │   ├── aiToolRegistry.js    # 60+ server-side database tool implementations
│   │   ├── aiGatewayService.js  # Intent classification, multi-turn state, response formatting
│   │   ├── aiAnalyticsService.js# Attendance forecasting, risk tier classification
│   │   ├── aiTimetablePlannerService.js # Curriculum requirements matrix planner
│   │   ├── aiTimetableScorer.js # Algorithmic scoring & badge generation for schedules
│   │   └── timetableValidator.js# Hard & soft constraint clash detector
│   ├── utils/                   # Department normalization, geofence polygons, date parsers
│   ├── scripts/                 # Maintenance, migration, audit & verification scripts
│   ├── backups/                 # Canonical database snapshots for recovery
│   ├── server.js                # Server entry point & Express application mounting
│   └── package.json
│
├── frontend/
│   ├── public/                  # Static institutional assets, logos, map markers
│   ├── src/
│   │   ├── components/          # Reusable UI widgets
│   │   │   ├── AiAssistant/     # AiDrawer, ActionConfirmationCard, FloatingAiButton
│   │   │   ├── Common/          # Navbar, Sidebar, Modal, Table, Loader, StatCard
│   │   │   ├── Timetable/       # Grid view, slot editor, clash badges
│   │   │   └── Map/             # Leaflet canvas, route polylines, category filters
│   │   ├── context/             # React context providers (AuthContext, NotificationContext)
│   │   ├── hooks/               # Custom hooks (useAuth, useFetch, useDebounce)
│   │   ├── pages/               # 20 feature-based application page directories
│   │   │   ├── Academics/       # Timetable, Subject Master, Allocations, Attendance
│   │   │   ├── Admin/           # User Management, System Config, Audit Logs, AI Ops
│   │   │   ├── Calendar/        # Academic calendar milestones & event scheduling
│   │   │   ├── Complaints/      # Grievance logging, tracking, and escalations
│   │   │   ├── Dashboard/       # Role-specific entry pages (Student, Staff, Admin)
│   │   │   ├── Exams/           # Exam timetables, hall allocations, seating, marks
│   │   │   ├── Facilities/      # Buildings, floors, rooms, labs, beds infrastructure
│   │   │   ├── Finance/         # Fee structures, student balances, payment history
│   │   │   ├── Hostel/          # Student hostel view, leaves, outpass, complaints
│   │   │   ├── HostelAdmin/     # Warden room allocations, resident lists, leave review
│   │   │   ├── Library/         # Book search, circulation desk, active loans, fines
│   │   │   ├── Map/             # Campus navigator, route finder, location contributions
│   │   │   ├── Placement/       # Drives, company registration, student applications
│   │   │   ├── Registrar/       # Document review queue, student registry, stats
│   │   │   ├── Security/        # Incident logging, gate check-in, alerts, lost & found
│   │   │   ├── Student/         # Personal academic records, grade cards, courses
│   │   │   ├── Transport/       # Fleet management, route stops, bus pass requests
│   │   │   └── Login.jsx        # Institutional multi-role sign-in portal
│   │   ├── routes/              # AppRoutes.jsx with protected route wrappers
│   │   ├── App.jsx              # Root component with ToastContainer & global layouts
│   │   ├── main.jsx             # React DOM root mounting
│   │   └── index.css            # Tailwind directives and custom animation classes
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
└── README.md                    # Authoritative system documentation
```

---

## 4. Authentication, Sessions & Authorization (RBAC)

### Authentication Mechanism
UniHub enforces authenticated access across all private APIs using signed JSON Web Tokens (JWT).
1. **Sign-In:** The user selects their role (`Student`, `Teaching Staff`, `Non-Teaching Staff`, or `Admin`) on the login screen, provides their university email (`@university.edu`) and password.
2. **Password Verification:** Passwords are encrypted with `bcryptjs` (salt rounds: 10) and verified server-side.
3. **Token Issuance:** Upon successful verification, the backend generates a JWT containing `{ id: user._id }` with a configured expiration (default: `1d`).
4. **Context Hydration:** The login response delivers the user record, including their `role`, `facultyPosition`, `staffPosition`, `adminRole`, `department`, and `permissions`.
5. **Persistence:** The token and user profile are saved in browser `localStorage`. Axios request interceptors automatically append `Authorization: Bearer <token>` to all subsequent requests.

### Role-Based Access Control (RBAC) Architecture
Authorization is strictly enforced in two distinct layers:
1. **Frontend Route Guards (`ProtectedRoute.jsx`):** Validates authentication state and allowed roles before rendering page components. Unauthorized routes redirect to `/login` or the appropriate home dashboard.
2. **Backend API Middleware (`protect`, `authorize`, `checkPermission`):**
   - `protect`: Validates the bearer token, verifies that the user still exists in the database, and attaches the complete database document to `req.user`.
   - `authorize(...roles)`: Verifies that `req.user.role` matches the required role.
   - Position & Scope Checks: Specialized controllers verify that teaching staff only manage their assigned divisions/subjects, HODs only operate within their assigned department, and non-teaching staff only access their operational module.

---

## 5. User Roles & Institutional Hierarchies

UniHub recognizes four primary user roles, enriched with granular positions, departmental assignments, and administrative permission tags:

```
                                    ┌──────────────────────┐
                                    │      SUPER ADMIN     │
                                    └──────────┬───────────┘
                                               │
               ┌───────────────────────────────┼───────────────────────────────┐
               ▼                               ▼                               ▼
     ┌──────────────────┐            ┌──────────────────┐            ┌──────────────────┐
     │   ACADEMIC ADMIN │            │   SYSTEM ADMIN   │            │ DEPARTMENT ADMIN │
     └─────────┬────────┘            └──────────────────┘            └─────────┬────────┘
               │                                                               │
               ├───────────────────────────────┐                               │
               ▼                               ▼                               ▼
     ┌──────────────────┐            ┌──────────────────┐            ┌──────────────────┐
     │  FACULTY (DEAN)  │            │    REGISTRAR     │            │  FACULTY (HOD)   │
     └─────────┬────────┘            └──────────────────┘            └─────────┬────────┘
               │                                                               │
               └───────────────────────────────┬───────────────────────────────┘
                                               ▼
                                    ┌──────────────────────┐
                                    │    TEACHING FACULTY  │
                                    │ Prof / Assoc / Asst  │
                                    └──────────┬───────────┘
                                               ▼
                                    ┌──────────────────────┐
                                    │       STUDENT        │
                                    └──────────────────────┘
```

### 1. Student (`role: 'student'`)
- **Scope:** Bounded strictly to their own enrollment number, enrolled courses, section/division, attendance records, exam marks, hostel room, and fee balances.
- **Actions:** View timetables, track subject-wise attendance, download lab manuals, submit assignments, apply for hostel outpasses/leaves, view fee invoices, log complaints, submit faculty feedback, and use student-scoped AI tools.

### 2. Teaching Staff (`role: 'faculty'`)
Partitioned by `facultyPosition`:
- **Dean:** Cross-department academic oversight, final approval of generated department timetables, faculty workload evaluation, semester syllabus approvals.
- **Head of Department (HOD):** Department-level governance. Generates candidate timetables, manages course-faculty allocations, monitors faculty teaching loads, and resolves department grievances.
- **Professor / Associate Professor / Assistant Professor / Lecturer:** Marks daily lecture attendance, manages student assignments, enters mid-semester examination marks, uploads lab manuals, and views their personal teaching timetable.

### 3. Non-Teaching Staff (`role: 'staff'`)
Partitioned strictly by `staffPosition`:
- **Registrar:** University-wide student records, document verification approvals/rejections, profile correction requests, enrollment tracking.
- **Administrative Officer:** Campus infrastructure oversight, facility maintenance tracking, document verifications.
- **Examination Officer:** Exam scheduling, examination hall capacity planning, seating arrangement generation, grade and result publications.
- **Finance Officer:** Fee structure configuration, fee slabs by program/course/semester, invoice generation, payment tracking, overdue reminders.
- **Hostel Warden:** Room allocation, bed assignments, resident check-in/out logs, student hostel leave approvals, hostel grievance resolution.
- **Librarian:** Book cataloging, physical copy barcode/accession tracking, book circulation (issue/return), overdue fine management, reservations.
- **Transport Manager:** Vehicle fleet tracking, route and stop definitions, driver allocations, student bus pass issuance, maintenance logs.
- **Placement Officer:** Placement drives, corporate visit coordination, candidate eligibility matching by CGPA/branch, offer tracking.
- **Security Officer:** Security incident investigations, visitor log check-in/out, campus gate traffic, security alerts, safety hazard reports, lost & found custody.
- **IT Administrator:** System server status, database health metrics, audit log review, backup/restore execution.

### 4. Administrator (`role: 'admin'`)
Partitioned by `adminRole`:
- **Super Admin:** Unrestricted global access across every module, user management (create, update, deactivate, reset credentials), system configurations, AI governance, and master audits.
- **Academic Admin:** Master academic data management (Programs, Courses, Departments, Subjects, Academic Calendar).
- **System Admin:** Server maintenance, database health, audit log monitoring, and technical settings.
- **Department Admin:** Administrative tasks restricted to a designated academic department.

---

## 6. Academic Master & Curriculum Architecture

UniHub enforces strict relational constraints across academic structures to ensure that students, timetables, and courses always map to valid university entities.

```
┌──────────────┐       ┌──────────────┐       ┌─────────────────┐       ┌─────────────────┐
│   PROGRAM    │──────<│    COURSE    │──────<│   DEPARTMENT    │──────<│ SPECIALIZATION  │
│ UG, PG, etc. │       │ B.Tech, etc. │       │ Computer Science│       │ Core, AI, Cyber │
└──────────────┘       └──────────────┘       └────────┬────────┘       └─────────────────┘
                                                       │
                                                       ▼
                                              ┌─────────────────┐
                                              │ SUBJECT MASTER  │
                                              │ Code, Credits,  │
                                              │ Theory / Lab    │
                                              └────────┬────────┘
                                                       │
                                                       ▼
                                              ┌─────────────────┐
                                              │COURSE ALLOCATION│
                                              │Faculty <-> Class│
                                              └─────────────────┘
```

### Master Data Entities
1. **Programs (`Program.js`):** Defines institutional degree levels (`UG`, `PG`, `Doctoral Programs`, `Diploma`).
2. **Courses (`Course.js`):** Specific degree programs (`B.Tech`, `M.Tech`, `BCA`, `MCA`, `B.Sc`, `MBA`, `Diploma in Engineering`).
3. **Departments (`Department.js`):** Academic departments (`Computer Science & Engineering`, `Information Technology`, `Mechanical Engineering`, `Civil Engineering`, etc.). Includes department normalization utilities (`departmentUtils.js`) ensuring resilient string matching.
4. **Specializations (`Specialization.js`):** Department-specific tracks (`Core`, `Artificial Intelligence`, `Cyber Security`, `Data Science`).
5. **Academic Year (`AcademicYear.js`):** Tracks institutional operational periods (e.g. `2025-2026`, `2026-2027`) with active status flags.
6. **Subject Master (`Subject.js`):** Authoritative registry of all university subjects. Includes `subjectName`, `subjectCode`, `program`, `course`, `department`, `year` (1–4), `semester` (1–8), `credits`, and component flags (`isTheory`, `isPractical`, `isLab`).
7. **Course Allocation (`CourseAllocation.js`):** Maps approved subjects to teaching faculty members for specific divisions and academic semesters.

---

## 7. Timetable Engine & Publishing Lifecycle

UniHub features an algorithmic, multi-tier timetable planning, validation, and publishing engine.

### Shift & Slot Pattern Definition
Timetables operate on two standard institutional slot patterns:
- **Pattern A:** Early Shift (7:30 AM – 2:30 PM, 6 slots).
- **Pattern B:** Regular Shift (9:30 AM – 4:20 PM, 6 slots).

### The Timetable Lifecycle Workflow
```
   [HOD: Generate]
          │
          ▼
   [aiTimetablePlannerService: Matrix Builder]
          │ Builds weekly subject hours, lab requirements, faculty limits
          ▼
   [aiTimetableScorer & validator]
          │ Generates 5 candidate options, checks room/faculty clashes, assigns score
          ▼
   [HOD: Review & Select Option]
          │ Submits chosen option (Status: 'pending_approval')
          ▼
   [DEAN: Review & Approval]
          │ Reviews conflict reports & scores; Approves or Rejects with feedback
          ▼
   [HOD / ADMIN: Atomic Publish]
          │ 1. Previous active timetable archived to previousPublishedSchedule
          │ 2. Target version swapped: status='published', isActive=true
          │ 3. Automated notifications broadcast to all assigned faculty & students
```

### Collision & Validation Rules
- **Hard Constraints (Zero Tolerance):** No faculty member can be scheduled in two different rooms at the same slot; no physical room can host two classes simultaneously; lab sessions must occupy contiguous 2-hour blocks in authorized lab rooms.
- **Soft Constraints (Optimization):** Balanced faculty daily workload; avoiding excessive gaps between lectures for student cohorts; equitable room distribution.

---

## 8. Student Lifecycle & Profile Management

### Student Registration & Identification
- **Enrollment Number:** Unique institutional key generated systematically based on admission year, course code, and sequence.
- **Admission Categories:** `Regular`, `Lateral Entry`, `Diploma Entry`, `Transfer`, and `International`.
- **Academic History:** Structured storage of 10th Standard, 12th Standard, Diploma, and Prior Undergraduate records (board, school, passing year, marks/percentage).
- **Personal Information:** Date of birth, blood group, permanent/current addresses, parent/guardian contact details, and emergency phone numbers.

### Verification Status Lifecycle
Every student account maintains an authoritative verification status:
`UNVERIFIED` $\rightarrow$ `UNDER_REVIEW` $\rightarrow$ `VERIFIED` (or `REJECTED` / `OVERDUE` / `RESTRICTED`).
Restricted students are blocked from course registration and outpass issuance until verified.

---

## 9. Faculty Workflows & Classroom Operations

### Attendance Management (`Attendance.js`)
- **Daily Attendance Marking:** Faculty members select their assigned subject, division, and date to mark individual students as `Present`, `Absent`, or `Late`.
- **Subject-Wise Aggregation:** System automatically aggregates student attendance percentages against the mandatory 75% university threshold.
- **Analytics & Risk Detection:** Integrated analytics identify students at critical attendance risk and alert both the student and the HOD.

### Coursework & Assignment Submissions (`Assignment.js`, `Submission.js`)
- Faculty members create assignments specifying title, description, deadline, maximum marks, and attachments.
- Students upload submissions (PDF/images) before the deadline.
- Faculty members evaluate submissions, assign marks, and provide structured qualitative feedback.

### Mid-Semester Examination Marks & Lab Manuals
- Dedicated interfaces for faculty to enter internal evaluation, practical marks, and mid-term scores.
- Lab instructors upload laboratory manuals, experiment lists, and rubrics accessible directly by enrolled students.

---

## 10. Document Verification & Profile Correction Workflows

UniHub eliminates paper-based document verification with a structured digital compliance pipeline.

```
┌───────────────────────────┐      ┌───────────────────────────┐      ┌───────────────────────────┐
│   ADMIN / REGISTRAR       │      │         STUDENT           │      │    VERIFYING OFFICER      │
│  Creates Document Master  │      │  Uploads Required Files   │      │   Reviews Submitted Docs  │
│  (e.g. 10th, 12th, ID)    │─────>│  (PDF / Images via Cloud) │─────>│  Approve / Reject Window  │
└───────────────────────────┘      └───────────────────────────┘      └─────────────┬─────────────┘
                                                                                    │
                                       ┌────────────────────────────────────────────┴─────────────┐
                                       ▼                                                          ▼
                         ┌───────────────────────────┐                              ┌───────────────────────────┐
                         │         APPROVED          │                              │   REJECTED / CORRECTION   │
                         │ Document Verified Badge   │                              │ Correction Window Opened  │
                         └───────────────────────────┘                              └───────────────────────────┘
```

1. **Document Requirements Master (`DocumentRequirement.js`):** Defined by Administrators and Registrars. Specifies requirement name, code, applicable role (`student`, `faculty`, `staff`, `all`), verifying role (`Registrar`, `Admin`, `Administrative Officer`), correction period (days), and mandatory flag.
2. **Verification Lifecycle (`DocumentVerification.js`):** Tracks upload status, file URLs, review notes, rejection reasons, and automated deadlines.
3. **Profile Correction Requests (`ProfileRequest.js`):** When a student or staff member needs to alter immutable fields (name, date of birth, blood group, enrollment number), they submit a formal request with supporting documentation. The Registrar reviews the audit diff and approves or denies the alteration.

---

## 11. Campus Infrastructure & Facility Management

UniHub models the physical university campus through a four-tier hierarchical infrastructure:

$$\text{Building} \longrightarrow \text{Floor} \longrightarrow \text{Room / Lab} \longrightarrow \text{Bed (Hostels)}$$

### Infrastructure Models
- **Buildings (`Building.js`):** Name, unique building code (e.g. `A`, `D`, `L`), number of floors, location area (`Main Campus`), operational status (`Active`, `Inactive`, `Maintenance`), and description.
- **Floors (`Floor.js`):** Linked to building; floor number, floor name, room count, and descriptions.
- **Rooms & Labs (`Room.js`):** Linked to building and floor; room number, room type (`Classroom`, `Computer Lab`, `Physics Lab`, `Seminar Hall`, `Faculty Office`), seating capacity, assigned department, projector/smartboard availability.
- **Facility Auditing (`FacilityAuditLog.js`):** Immutable log recording additions, edits, capacity adjustments, and deactivations of physical campus spaces.

---

## 12. Campus Map, GPS Geofencing & Walking Navigation

UniHub provides an interactive spatial campus map with point-to-point walking navigation.

### Capabilities & Engine
- **Georeferenced Points of Interest (`CampusLocation.js`):** Official campus landmarks including academic blocks, administration offices, libraries, hostels, food courts, cafeterias, sports complexes, stationery shops, and campus gates.
- **Geofencing & Boundary Validation (`campusBoundary.js`):** Validates latitude and longitude coordinates against the university's geographic boundary polygon.
- **Real-World Walking Routes:** Integrates with the open-source OSRM routing engine (`router.project-osrm.org/route/v1/foot/...`) to calculate genuine pedestrian pathways, walking distances in meters, estimated travel time in minutes, and step-by-step turn-by-turn directions.
- **Crowdsourced Campus Contributions:** Students and staff can submit location suggestions. Administrators review, approve, or reject submissions before they appear on the public map.
- **Location Issue Reporting (`LocationReport.js`):** Users can report closed facilities, incorrect coordinates, or maintenance hazards directly to campus facility administrators.

---

## 13. Hostel Administration & Resident Logistics

Dedicated module supporting both residential students and Hostel Wardens.

### Operations & Workflows
- **Hostel Blocks & Rooms (`Hostel.js`, `HostelBlock.js`, `HostelRoom.js`, `HostelBed.js`):** Granular management of gender-specific hostel blocks, room occupancy, air conditioning types, and individual bed allocations.
- **Resident Allocations (`HostelAllocation.js`):** Tracks student check-in, room key assignment, and check-out status.
- **Hostel Leave & Outpass System (`HostelLeave.js`):**
  1. Student submits leave request specifying leave dates, departure/arrival times, reason, emergency contact, and destination.
  2. Warden reviews pending requests on their dashboard.
  3. Warden approves or rejects with comments.
  4. System updates gate security logs for outpass validation.
- **Hostel Visitors (`HostelVisitor.js`):** Check-in and check-out tracking for parents and authorized guardians visiting hostel premises.
- **Mess Menu (`MessMenu.js`):** Day-wise breakfast, lunch, snacks, and dinner schedules managed by hostel administration.

---

## 14. Transportation & Fleet Operations

Supervised by the **Transport Manager**.

### Operations & Workflows
- **Fleet Management (`TransportVehicle.js`):** Registration number, vehicle model, total seating capacity, insurance expiry, fitness certificate status, and operational health.
- **Route & Stop Master (`TransportRoute.js`):** Bus routes, pickup/drop-off stop sequences, morning/evening timings, and assigned buses.
- **Driver Records (`TransportDriver.js`):** Commercial license numbers, contact details, assigned routes, and emergency contacts.
- **Student Bus Pass Registrations (`TransportRegistration.js`):** Student transport pass applications, route selection, approval by Transport Manager, and active pass verification.
- **Fleet Maintenance Logs (`TransportMaintenance.js`):** Service schedules, repair logs, odometer readings, and inspection records.

---

## 15. Library Inventory & Circulation Management

Supervised by the **Librarian**.

### Operations & Workflows
- **Book Master & Physical Copies (`Book.js`, `BookCopy.js`):** ISBN, title, authors, edition, publisher, category/genre, shelf location, total copies, and individual barcode/accession numbers.
- **Circulation Desk (`LibraryLoan.js`):** Issuing books to students and staff, recording due dates, processing returns, and tracking damaged/lost items.
- **Automated Fine Calculations (`LibraryFine.js`):** Daily overdue fine calculations based on configurable university library policies (`LibrarySetting.js`).
- **Book Reservations (`BookReservation.js`):** Students can reserve checked-out titles; when returned, the reserving student receives an automated collection notification.
- **Catalog Search:** Real-time search across titles, authors, categories, and availability.

---

## 16. Campus Security & Visitor Operations

Supervised by the **Security Officer**.

### Operations & Workflows
- **Visitor Logs & Gate Passes (`VisitorLog.js`):** Real-time gate logging of outside visitors, host person/department, vehicle registration number, purpose of visit, entry badge issuance, and check-out timestamp.
- **Gate Checkpoint Activity (`GateLog.js`):** In/out movement tracking of campus vehicles, transport buses, and authorized personnel.
- **Security Incidents (`SecurityIncident.js`):** Logging security occurrences (trespassing, vandalism, safety breaches, parking violations) with severity tiers, assigned investigating officers, witness logs, and resolution reports.
- **Campus Security Alerts (`SecurityAlert.js`):** High-priority alerts broadcast by security officers regarding severe weather, perimeter safety, emergency drills, or traffic diversions.
- **Lost & Found Custody (`LostFoundItem.js`):** Found items logged with photo, discovery location, custodian, and claim verification workflow upon return to rightful owner.
- **Safety Reports (`SafetyReport.js`):** Environmental and physical safety hazards logged for remediation by maintenance crews.

---

## 17. Financial Structures & Student Fee Accounts

Supervised by the **Finance Officer** and Administrators.

### Operations & Workflows
- **Fee Structures Master (`FeeStructure.js`):** Configures institutional tuition, laboratory, hostel, library, and examination fees broken down by Program, Course, Department, Specialization, and Semester.
- **Student Fee Accounts (`StudentFee.js`):** Individual student balances reflecting total billed fees, scholarship waivers, discounts, amount paid, and outstanding balance.
- **Transactions & Receipts (`FeeTransaction.js`):** Immutable payment records detailing transaction reference, payment mode (Online, Bank Transfer, Cash, Cheque), payment date, and downloadable digital fee receipts.
- **Fee Alerts & Reminders (`FeeAlert.js`):** Targeted financial notices dispatched to students with outstanding balances prior to semester payment deadlines.

---

## 18. Examination Cell, Results & Academic Records

Supervised by the **Examination Officer** and Faculty Evaluators.

### Operations & Workflows
- **Examination Schedules (`ExamSchedule.js`):** Master schedules for Mid-Term, End-Term, and Practical exams detailing exam date, time slot, course, semester, and subject code.
- **Exam Hall & Seating Management (`ExamSeating.js`):** Calculates available seating capacities in examination blocks and allocates seat numbers to students preventing adjacent same-course seating.
- **Grade & Result Publication (`Result.js`):** Official publication of semester grades, SGPA, CGPA, credits earned, and pass/fail/remedial status.
- **Academic Transcripts (`AcademicRecord.js`):** Cumulative academic performance history across all enrolled semesters.

---

## 19. Training & Placement Management

Supervised by the **Placement Officer**.

### Operations & Workflows
- **Corporate Company Registry (`PlacementCompany.js`):** Company name, sector, contact representatives, and partnership tier.
- **Placement & Internship Drives (`PlacementDrive.js`, `PlacementInternship.js`):** Job title, CTC / stipend package, eligibility criteria (minimum CGPA, allowed branches, maximum allowed backlogs), drive dates, and selection rounds.
- **Application & Offer Management (`PlacementApplication.js`, `PlacementOffer.js`):** Student drive applications, status tracking (Applied, Shortlisted, Interviewed, Selected), offer letters, and acceptance tracking.
- **Campus Visit Logistics (`PlacementVisit.js`, `PlacementTransportRequest.js`):** Logistics, guest suite bookings, and transport coordination for visiting recruitment teams.

---

## 20. Academic Calendar, Events & Notifications

### Academic Calendar (`AcademicEvent.js`)
- Institutional milestone tracking: Term start/end dates, mid-term examinations, semester registration windows, fee payment deadlines, university convocation, and declared holidays.
- Scoped audience targeting: Events can target `all`, `student`, `faculty`, or specific departments.

### Notification System (`Notification.js`, `Circular.js`)
- **Real-Time Notification Center:** In-app notifications with read/unread tracking.
- **Category Tags:** `Academic`, `Fee`, `Hostel`, `Security`, `Examination`, `Placement`, and `Administrative`.
- **Targeted Broadcasting:** Notifications can be dispatched to specific roles, specific academic departments, or individual user IDs.

---

## 21. Grievance Redressal & Institutional Feedback

### Grievance / Complaint Management (`Complaint.js`)
- **Filing:** Students and staff can lodge structured complaints categorized by `Academic`, `Hostel`, `Infrastructure`, `Finance`, `Transport`, `Security`, or `Administrative`.
- **Priority Tiers:** `Low`, `Medium`, `High`, `Urgent`.
- **Escalation & Resolution:** Tickets are routed to the relevant authority (e.g. Hostel Warden for hostel issues, HOD for academic issues, Administrative Officer for facilities). Officers update status (`Pending`, `In Progress`, `Resolved`, `Rejected`) with mandatory resolution notes.

### Anonymous Faculty Feedback (`Feedback.js`)
- Students submit periodic anonymous ratings (teaching methodology, punctuality, course coverage, doubt clarification) for faculty members teaching their assigned subjects.
- HODs and Deans access aggregated analytics without exposing student identities.

---

## 22. UniHub AI Assistant & Operational Gateway

UniHub includes an enterprise, role-aware AI Assistant operating through a floating action button and drawer interface (`AiDrawer.jsx`).

```
┌────────────────────────────────────────────────────────────────────────┐
│                        USER CHAT INPUT (NATURAL LANGUAGE)              │
│       "List all Security Officers" / "Show the CSE timetable"          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      aiGatewayService.classifyIntent                   │
│        Resolves user intent & maps to specific backend tool candidate   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        aiAuthCheck.authorizeTool                       │
│    SERVER-SIDE SECURITY BOUNDARY: Validates req.user role & position    │
│    Unauthorized queries immediately rejected with formal denial reason  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Allowed
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                      aiToolRegistry.executeTool                        │
│   Queries REAL MongoDB models / executes REAL database operations       │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
          ┌─────────────────────────┴─────────────────────────┐
          ▼                                                   ▼
┌──────────────────────────────────┐        ┌──────────────────────────────────┐
│        READ-ONLY QUERIES         │        │         MUTATION ACTIONS         │
│ Formats real data into Markdown  │        │ Returns confirmation summary     │
│ tables, fact summaries, routes   │        │ Requires user confirmation card  │
└──────────────────────────────────┘        └─────────────────┬────────────────┘
                                                              │ User clicks "Confirm" / says "Yes"
                                                              ▼
                                            ┌──────────────────────────────────┐
                                            │ executeConfirmedAction (Server)  │
                                            │ Idempotency check + DB mutation  │
                                            │ Writes audit log to AiAuditLog   │
                                            └──────────────────────────────────┘
```

### Critical Architecture Principles
1. **The LLM is Never the Security Boundary:** All permissions, data scopes, and tool invocations are evaluated strictly server-side by `aiAuthCheck.js` using the authenticated, decoded `req.user` database session.
2. **Zero Hallucination Policy:** If the database contains no matching records, the assistant explicitly states that no records were found. It never fabricates faculty, staff, buildings, timetables, or counts.
3. **No Unilateral Mutations:** All write operations (creating calendar events, adding document requirements, registering subjects, applying for leave) require a two-phase protocol:
   - **Phase 1 (Prepare):** AI validates fields, collects missing parameters step-by-step, and presents a structured `ActionConfirmationCard`.
   - **Phase 2 (Execute):** Executes the write operation only after explicit user confirmation (via confirmation button or natural affirmative response like *"Yes, confirm"*).

### Implemented AI Tool Scopes

| Scope | Allowed Roles / Positions | Registered AI Tools |
| :--- | :--- | :--- |
| **Universal Tools** | All authenticated users | `getCampusBuildingInfo`, `getDepartmentTimetable`, `getFacultyByDepartment`, `getNavigationRoute`, `getCampusLocationInfo`, `getAcademicCalendarEvents`, `getUniversityAnnouncements` |
| **Student Tools** | `student` only | `getMyAcademicProfile`, `getMyEnrolledSubjects`, `getMyFacultyMembers`, `getMyAttendance`, `getMyAttendancePrediction`, `getMyMarks`, `getMyTimetable`, `getMyExamSchedule`, `getMyExamCountdown`, `getMyHostelDetails`, `getMyFees`, `prepareHostelLeave`, `executeHostelLeave`, `prepareComplaint`, `executeComplaint` |
| **Administrator Tools** | `admin` only | `getAdminUniversityOverview`, `getAdminStudentRiskAnalysis`, `getDepartmentAcademicRiskOverview`, `getAdminTodayPriorities`, `getStaffMembersByPosition`, `getFacultyByDepartment`, `getAdminTeachingStaffWorkload`, `getAdminNonTeachingStaffDistribution`, `getAdminDocumentVerificationsOverview`, `prepareAdminDocumentRequirement`, `executeAdminDocumentRequirement`, `prepareAdminSubject`, `executeAdminSubject`, `getAdminSubjectsQuery`, `prepareAdminCalendarEvent`, `executeAdminCalendarEvent`, `getAiManagementMetrics` |
| **Faculty & HOD Tools** | `faculty` (`HOD`, `Dean`) | `getAssignedClasses`, `getClassAttendance`, `getFacultyTimetable`, `getDepartmentAttendanceSummary`, `getFacultyWorkloadOverview`, `getDepartmentComplaints`, `getTimetableImprovementSuggestions` |
| **Non-Teaching Positions** | Position-Specific | • Security: `getSecurityOverview`, `getSecurityIncidents`, `getActiveVisitors`, `prepareSecurityAlert`<br>• Warden: `getHostelResidentsSummary`, `getPendingHostelLeaves`<br>• Finance: `getFeeAccountsOverview`, `getFinancialCollectionReport`<br>• Librarian: `getLibraryInventoryOverview`, `getOverdueBooksSummary`<br>• Transport: `getTransportVehiclesList`, `getTransportRoutesOverview` |

---

## 23. Dashboards Overview by User Role

UniHub provides dedicated dashboard interfaces for every recognized institutional persona:

```
                                    ┌──────────────────────┐
                                    │    UNIHUB PORTAL     │
                                    │     /login page      │
                                    └──────────┬───────────┘
                                               │
         ┌───────────────────┬─────────────────┴─────────────────┬───────────────────┐
         ▼                   ▼                                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐                 ┌─────────────────┐ ┌─────────────────┐
│     STUDENT     │ │     FACULTY     │                 │   NON-TEACHING  │ │      ADMIN      │
│  /student-dash  │ │  /faculty-dash  │                 │   /staff-dash   │ │   /admin-dash   │
└─────────────────┘ └────────┬────────┘                 └────────┬────────┘ └────────┬────────┘
                             │                                   │                   │
                     ┌───────┴───────┐                   ┌───────┴───────┐   ┌───────┴───────┐
                     ▼               ▼                   ▼               ▼   ▼               ▼
                 [TEACHER]         [HOD]             [WARDEN]       [SECURITY] [SUPER]     [ACADEMIC]
```

- **Student Dashboard (`/student`):** Summary of enrolled subjects, quick attendance dial, upcoming assignment deadlines, published timetable shortcuts, and recent notifications.
- **Faculty Dashboard (`/faculty`):** Overview of today's lectures, pending assignment submissions awaiting grading, attendance marking quick-links, and student mentoring alerts.
- **HOD Dashboard (`/academics/timetable`):** Department timetable generator workspace, faculty workload analysis cards, course allocation matrix, and unresolved department complaints.
- **Admin Dashboard (`/admin`):** University KPI overview (enrolled student counts, active faculty, staff counts), system health monitor, pending document verifications queue, global grievance summary, and AI management audit statistics.
- **Staff Specialized Portals (`/staff/...`):**
  - Warden: Resident bed occupancy, outpass approvals, visitor logs.
  - Security: Incident logging desk, live visitor checkpoint, active campus alerts.
  - Finance: Fee collection progress, overdue student dues, fee structure manager.
  - Librarian: Catalog search, circulation issue/return scanner, overdue fine records.
  - Transport: Fleet status, bus route planner, driver assignment table.
  - Registrar: Student verification queue, document compliance, profile change approvals.

---

## 24. Audit Logs, Idempotency & Data Validation

UniHub enforces accountability and data integrity across all sensitive operations:

### 1. Audit Logging Collections
- **`AiAuditLog`:** Logs every AI prompt, resolved intent, tools requested, authorization outcome (`ALLOWED` or `DENIED`), execution status, user position, and response summary.
- **`UserAuditLog`:** Tracks critical modifications to user accounts, role elevations, and account suspensions.
- **`FacilityAuditLog`:** Records structural infrastructure modifications (adding/removing floors, rooms, or altering room seating capacities).
- **`HostelAuditLog`:** Tracks room and bed reallocations.
- **`SystemConfigAudit`:** Records changes to global university configuration flags.

### 2. Mutation Idempotency
To prevent duplicate actions caused by double-clicks or repeated AI prompts:
- Write actions generate an operation key:
  $$\text{OpKey} = \text{ActionType} + \text{UserId} + \text{SerializedParams}$$
- If an operation with the same key was already executed within the active session, the system returns the cached result without executing duplicate database writes.

### 3. Server-Side Validation
- All inputs are validated using Mongoose schema validation rules, custom regex patterns, and Express validator checks.
- Sensitive identifiers (Enrollment Numbers, Staff IDs, Subject Codes, Building Codes, Document Requirement Codes) enforce unique indexes preventing race condition duplicates.

---

## 25. REST API Endpoints Reference

UniHub provides 36 modular REST API route controllers. A representative overview of core endpoints:

### Authentication & Users (`/api/auth`, `/api/users`)
- `POST /api/auth/login` — Authenticate user and issue JWT
- `GET /api/auth/me` — Retrieve current authenticated session profile
- `POST /api/auth/register` — Administrative user onboarding
- `GET /api/users` — List and filter university users
- `PUT /api/users/:id` — Update user profile and administrative positions
- `DELETE /api/users/:id` — Deactivate or remove user account
- `GET /api/users/next-non-teaching-staff-id` — Calculate sequential staff ID

### Academic Master & Timetable (`/api/academic-master`, `/api/timetable`)
- `GET /api/academic-master/departments` — List university departments
- `GET /api/academic-master/subjects` — Filter subjects by program, course, semester
- `POST /api/academic-master/subjects` — Create new Subject Master record
- `POST /api/timetable/generate` — Run algorithmic candidate timetable generator
- `POST /api/timetable/submit-for-approval` — HOD submits selected schedule option
- `PATCH /api/timetable/dean-approval` — Dean approves or rejects timetable draft
- `PATCH /api/timetable/publish` — Atomic version swap to active published timetable
- `GET /api/timetable/my-timetable` — Fetch authenticated student/faculty daily timetable

### Document Verification (`/api/document-verification`)
- `GET /api/document-verification/requirements` — List active document requirements
- `POST /api/document-verification/requirements` — Admin creates new requirement
- `GET /api/document-verification/overview` — University-wide verification statistics
- `POST /api/document-verification/upload` — Upload supporting document file
- `PATCH /api/document-verification/review/:id` — Approve or reject with correction window

### Facilities & Campus Navigation (`/api/facilities`, `/api/location`)
- `GET /api/facilities/buildings` — List all campus buildings with floor counts
- `POST /api/facilities/buildings` — Create new campus building
- `GET /api/location/locations` — Fetch georeferenced campus landmarks
- `POST /api/location/navigate` — Calculate walking route & distance via OSRM
- `POST /api/location/contribute` — Submit user campus landmark contribution

### UniHub AI Assistant (`/api/ai`)
- `POST /api/ai/chat` — Process natural-language queries through authorization layer
- `POST /api/ai/execute-action` — Execute confirmed write actions with audit logging
- `GET /api/ai/audit-logs` — Administrative audit view of AI invocations

---

## 26. Installation, Environment Setup & Local Execution

### Prerequisites
- **Node.js:** v18.0.0 or higher
- **npm:** v9.0.0 or higher
- **MongoDB:** v6.0+ (Local MongoDB Community Server or MongoDB Atlas cluster)

### 1. Clone the Repository
```bash
git clone https://github.com/Mahindra021/UniHub.git
cd UniHub
```

### 2. Backend Configuration
Navigate to the `backend/` directory and install dependencies:
```bash
cd backend
npm install
```

Create a `.env` configuration file in `backend/.env`:
```env
# Server Configuration
PORT=5001
NODE_ENV=development

# Database Connection (Local or Atlas)
MONGO_URI=mongodb://localhost:27017/unihub

# JWT Authentication Secret
JWT_SECRET=your_secure_jwt_secret_key_change_in_production

# Cloudinary Cloud Storage (Required for Document Uploads)
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

> [!WARNING]
> Never commit actual passwords, secrets, or cloud credentials to source control.

### 3. Frontend Configuration
Navigate to the `frontend/` directory and install dependencies:
```bash
cd ../frontend
npm install
```

### 4. Running the Development Environment
Open two terminal windows:

**Terminal 1 (Backend API Server):**
```bash
cd backend
npm run dev
# Server starts on http://localhost:5001
```

**Terminal 2 (Frontend Vite Client):**
```bash
cd frontend
npm run dev
# Client starts on http://localhost:5173
```

Access the application in your browser at `http://localhost:5173`.

---

## 27. Database Backup & Master Data Seeding

UniHub provides utilities to seed initial master data or restore complete snapshots.

### Seeding Master Data
From the `backend/` directory:
- **Seed Subjects & Programs:**
  ```bash
  node scripts/seedAcademicMasterData.js
  ```
- **Seed Campus Facilities & Locations:**
  ```bash
  node scripts/seed_parul_campus_locations.js
  ```
- **Seed Hostel Infrastructure:**
  ```bash
  node scripts/seedHostel.js
  ```
- **Register & Verify Security Staff:**
  ```bash
  node scripts/register_security_officer.js
  ```

### Automated End-to-End Verification
To verify the complete server authorization layer, database models, and AI gateway operations:
```bash
cd backend
node scripts/test_admin_ai_e2e.js
```

---

## 28. Current Limitations & Production Roadmap

Based strictly on the current codebase implementation:
1. **Third-Party Payment Gateway:** The Finance module tracks fee structures, balances, manual transactions, and invoices; direct online payment gateway integration (e.g. Razorpay / Stripe webhook processing) is prepared at the data model level but operates on manual/simulated transaction IDs in development.
2. **Push Notifications:** The notification center operates via real-time database polling and in-app alerts; Web Push API (Service Worker push notifications) is not yet configured.
3. **Automated Offline Sync:** The application requires an active internet/network connection to interact with the Express API and MongoDB database.

---

## 29. License & Credits

UniHub is developed as an academic and institutional university management platform.

- **Lead Developers:** Mahindra Choudhary, LakshyaRaj Singh Panwar, Rohan Agar, Arpit
- **Institution:** Parul University
- **License:** Distributed under the MIT License.