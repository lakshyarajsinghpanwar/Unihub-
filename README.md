# UniHub – University Management System

---

## Project Description

**UniHub** is a comprehensive, centralized University Management System designed to streamline academic and administrative operations. Built using the **MERN stack (MongoDB, Express.js, React.js, Node.js)**, this platform modernizes typical university workflows, replacing tedious manual paperwork with a fast, secure, and digital experience.

The system was built to solve common problems in university management, such as disconnected data silos, inefficient timetable generation, scattered communication, and complicated grievance redressal. By providing tailored, **role-based dashboards for students, teaching staff, non-teaching staff, Heads of Departments (HODs), and administrators**, UniHub ensures that the right people have the right access to critical academic operations, in real-time.

---

## Table of Contents

- [Introduction](#project-description)
- [Features](#features)
  - [Student Features](#student-features)
  - [Teaching Staff Features](#teaching-staff-features)
  - [HOD Features](#hod-features)
  - [Admin Features](#admin-features)
  - [Non-Teaching Staff Features](#non-teaching-staff-features)
- [System Architecture](#system-architecture)
- [Tech Stack](#tech-stack)
- [Installation Guide](#installation-guide)
- [Usage](#usage)
- [User Roles](#user-roles)
- [Project Structure](#project-structure)
- [Database Structure](#database-structure)
- [API Overview](#api-overview)
- [Screenshots](#screenshots)
- [Future Improvements](#future-improvements)
- [Contributing](#contributing)
- [License](#license)
- [Author](#author)

---

## Features

### Student Features
- **Student Dashboard**: A personalized home screen showing an overview of academic progress, upcoming classes, and recent notifications.
- **Assignment & Coursework Tracking**: View assigned coursework, track submission deadlines, and monitor grading status.
- **Attendance Tracking**: Check daily attendance records and visualize subject-wise attendance percentages to maintain required minimums.
- **Student Progress View**: A detailed breakdown of academic performance across different semesters and courses.
- **Feedback System**: Submit monthly feedback for faculty members to help improve teaching quality.
- **Complaint / Grievance System**: Log and track complaints related to infrastructure, academics, or administration, enabling swift resolution.
- **Timetable Viewing**: Access personalized daily classroom schedules based on the student's specific program, course, and semester.
- **Academic Notifications**: Receive real-time announcements from faculty, HODs, or admins regarding exams, events, or deadlines.
- **Profile Management**: Maintain and update personal contact information and access basic profile details.

### Teaching Staff Features
- **My Classes**: An overview of all subjects and batches assigned to the faculty member.
- **Attendance Management**: Effortlessly mark and manage daily attendance for specific classes, with options to view past attendance logs.
- **Assignment Management**: Create, distribute, collect, and grade assignments for different student cohorts.
- **Student List**: Access comprehensive lists of students enrolled in specific courses or divisions.
- **Student Progress Monitoring**: Track the academic standing and performance of individual students over time.
- **Faculty Timetable View**: View a clear daily schedule of teaching commitments, preventing time conflicts.
- **Student Feedback Review**: Securely view aggregated anonymous feedback from students to help assess teaching effectiveness.

### HOD Features
- **Timetable Generation System**: Automatically generate, review, and finalize semester timetables for the entire department, resolving staff and room conflicts.
- **Faculty List**: Manage and oversee all teaching staff assigned to the department.
- **Faculty Workload Analyzer**: Monitor the distribution of teaching hours among faculty members to ensure balanced workloads.
- **Department Complaint Dashboard**: Review, assign, and resolve grievances raised by students or staff within the specific department.

*Note: The HOD is exclusively responsible for managing all academic operations logically constrained to their assigned department, program, and course.*

### Admin Features
- **User Management**: Add, edit, remove, and manage core permissions for all system users (Students, Staff, HODs).
- **Complaint Resolution Dashboard**: A global view of all critical campus grievances, enabling the admin to monitor or step in for escalations.
- **Academic Data Management**: Maintain structural data like Programs, Courses, Departments, and active Semesters.
- **System Monitoring**: Oversee the general health and activity logs of the entire UniHub application.

*Note: The Admin has unrestricted operational oversight of the entire university system.*

### Non-Teaching Staff Features
- **Hostel Management**: Manage room allocations, hostel complaints, and student records for on-campus housing.
- **Transport Management**: Handle bus routes, scheduling, student transport passes, and vehicle tracking.
- **Library Management**: Oversee book inventories, issuing, returns, and digital resource reservations.
- **Infrastructure Monitoring**: Track and maintain university facilities, logging maintenance requests and service schedules.

---

## System Architecture

UniHub is built on a scalable and modular client-server architecture separating the visual interface from business logic and data storage.

- **Frontend → React + Tailwind CSS**: Handles all user interactions, dynamically rendering responsive dashboards and data grids.
- **Backend → Node.js + Express.js**: Serves a secure RESTful API, enforcing business workflows, authenticating users, and processing complex logic.
- **Database → MongoDB**: A flexible NoSQL database storing user profiles, attendance logs, timetables, and academic records in structured JSON-like documents.

**Role-Based Access Control (RBAC) Architecture**:
The system enforces strict RBAC middleware at the API level. When a user authenticates, a JWT (JSON Web Token) is issued holding their specific role (`student`, `faculty`, `HOD`, `admin`, `non_teaching`). Every subsequent request is checked against this role, ensuring that users can only fetch or modify data they are explicitly permitted to access.

---

## Tech Stack

**Frontend**
- React.js
- Tailwind CSS

**Backend**
- Node.js
- Express.js

**Database**
- MongoDB (Mongoose ODM)

**Other Tools & Technologies**
- REST APIs
- JSON Web Tokens (JWT) for Authentication
- Git / GitHub for Version Control

---

## Installation Guide

Follow these steps to run the UniHub project locally:

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd UniHub
   ```

2. **Install Frontend Dependencies**
   ```bash
   cd frontend
   npm install
   ```

3. **Install Backend Dependencies**
   ```bash
   cd ../backend
   npm install
   ```

4. **Environment Variables**
   Create a `.env` file in the `backend/` directory and configure your MongoDB URI and JWT secrets. Example:
   ```env
   MONGO_URI=mongodb://localhost:27017/unihub
   JWT_SECRET=your_super_secret_key
   PORT=5001
   ```

5. **Run the Backend Server**
   ```bash
   cd backend
   npm run dev
   ```

6. **Run the Frontend Application**
   ```bash
   cd ../frontend
   npm start
   # or npm run dev (depending on your package.json setup)
   ```

---

## Usage

Once installed and running, different users interact with the system via distinct workflows:

- **Student:** Logs in to view their specific dashboard, checks upcoming assignments, monitors their attendance trends, and reviews the week's timetable.
- **Teaching Staff:** Checks their daily class schedule, marks attendance for a completed lecture, and uploads new assignment materials for their students.
- **HOD:** Monitors faculty workloads, generates the upcoming semester timetable for their specific department, and manages department-level complaints.
- **Admin:** Accesses the master dashboard to onboard new students/staff, manages global university data structures, and resolves high-priority system-wide complaints.

---

## User Roles

UniHub employs strict role definition to ensure data security and operational clarity:

- **Student**: Can view personal academic data, submit assignments, log complaints, and provide periodic faculty feedback.
- **Teaching Staff**: Can mark attendance, upload assignments, grade students, and view their assigned timetable and feedback.
- **HOD (Head of Department)**: A specialized faculty role. Can manage all department staff, generate timetables, and oversee department metrics.
- **Admin**: Has ultimate control. Manages system settings, user creation, global complaints, and master academic data.
- **Non-Teaching Staff**: Specialized access tailored to specific auxiliary services (Hostel, Transport, Library).

---

## Project Structure

```text
UniHub/
├── frontend/                     # React Frontend Application
│   ├── src/
│   │   ├── components/           # Reusable UI components (Buttons, Modals, Cards)
│   │   ├── pages/                # Role-specific dashboard views and features
│   │   ├── App.jsx               # Application routing and layout configuration
│   │   └── index.css             # Tailwind configurations and global styles
│   └── package.json
│
└── backend/                      # Express Backend Server
    ├── controllers/              # Application logic and request handling
    ├── models/                   # Mongoose Database Schemas
    ├── routes/                   # API endpoint definitions and router logic
    ├── middleware/               # Auth verification and role checking
    ├── server.js                 # Express server initialization
    └── package.json
```

---

## Database Structure

The system utilizes MongoDB with the following core collections:

- **Users**: Core authentication data, role assignments, passwords (hashed), and shared profile information.
- **Students**: Extended academic details linked to a user (enrollment number, program, course, semester).
- **TeachingStaff**: Faculty-specific information (department, specific qualifications, HOD status).
- **Assignments**: Coursework descriptions, files, due dates, and submissions.
- **Attendance**: Daily logs of student presence/absence per subject, date, and division.
- **Timetable**: Complex structured documents defining which faculty teaches what subject, in which room, at what time slot.
- **Complaints**: Grievance tickets containing details, status (Open, Resolved, Rejected), timeline, and resolution comments.
- **Feedback**: Anonymous monthly reviews and ratings provided by students for their faculty.

---

## API Overview

The backend REST API is categorized to handle distinct entities efficiently:

- **Authentication APIs (`/api/auth`)**: Login, token verification, and session management.
- **Assignment APIs (`/api/assignments`)**: CRUD operations for coursework and submission handling.
- **Attendance APIs (`/api/attendance`)**: Submitting and retrieving daily class attendance logs.
- **Complaint APIs (`/api/complaints`)**: Raising, updating, resolving, and fetching grievance tickets.
- **Timetable APIs (`/api/timetable`)**: Generating schedules, fetching daily grids, and managing slot patterns.

---

## Future Improvements

- **AI-Based Timetable Optimization**: Implementing machine learning algorithms to auto-resolve highly complex room and faculty scheduling conflicts.
- **Dedicated Mobile Application**: Releasing native iOS and Android apps using React Native for students and faculty on the go.
- **Advanced Analytics Dashboards**: Providing Admins and HODs with deep predictive analytics regarding student drop-out risks or faculty performance trends.
- **AI Complaint Prioritization**: Automatically categorizing and routing complaints based on sentiment and urgency using Natural Language Processing.

---

## Contributing

Contributions are welcome! To contribute to UniHub:

1. **Fork the repository**
2. **Create a feature branch** (`git checkout -b feature/AmazingFeature`)
3. **Commit your changes** (`git commit -m 'Add some AmazingFeature'`)
4. **Push to the branch** (`git push origin feature/AmazingFeature`)
5. **Submit a Pull Request** detailing your changes

---

## Author

Project successfully developed by:

- **Name**: Mahindra Choudhary, LakshyaRaj Singh Panwar, Rohan Agar, Arpit
- **University**: [Parul University]
- **Project Type**: B.Tech / Major Project
