# UniHub - University Management System

UniHub is a comprehensive role-based University Management System built with the MERN stack (MongoDB, Express, React, Node.js). It supports Students, Faculty, Staff, and Admins with specific features for each role.

## Features

- **Role-Based Access Control (RBAC)**: Secure pages and API endpoints for Student, Faculty, Staff, and Admin.
- **Authentication**: JWT-based auth with password encryption.
- **Dashboard**: Tailored dashboards for each role.
- **Real-time Notifications**: Socket.io integration for instant alerts.
- **Campus Map**: Interactive map using Leaflet.js.
- **Complaint Management**: Dispute resolution system with priority tracking.
- **Academic Resources**: Notes upload/download (Faculty/Student).
- **Admin Controls**: User management and system oversight.

## Tech Stack

- **Frontend**: React (Vite), Tailwind CSS, Axios, React Router, Socket.io Client, Leaflet
- **Backend**: Node.js, Express, Mongoose, Socket.io, JWT, Bcrypt, Multer
- **Database**: MongoDB

## Prerequisites

- Node.js (v14+)
- MongoDB (Local or Atlas)
- Cloudinary Account (for file uploads)

## Setup Instructions

### 1. Clone the repository
\`\`\`bash
git clone <repository-url>
cd UniHub
\`\`\`

### 2. Backend Setup
\`\`\`bash
cd backend
npm install
\`\`\`

Create a `.env` file in the `backend` directory:
\`\`\`env
PORT=5000
MONGO_URI=mongodb://localhost:27017/unihub
JWT_SECRET=your_secret_key
NODE_ENV=development
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_key
CLOUDINARY_API_SECRET=your_secret
\`\`\`

Start the server:
\`\`\`bash
npm run dev
\`\`\`

### 3. Frontend Setup
\`\`\`bash
cd ../frontend
npm install
npm run dev
\`\`\`

### 4. Access the Application
Open [http://localhost:5173](http://localhost:5173) in your browser.

## Default Login Credentials (Sample)
You can register a new user or use seed data (if applicable).
- **Student**: Register via API or Admin.
- **Admin**: Register a user and manually change role to 'admin' in MongoDB for first setup.

## Deployment

- **Backend**: Docker ready. Can be deployed to Render, Railway, etc.
- **Frontend**: Build with `npm run build` and deploy to Vercel/Netlify.
