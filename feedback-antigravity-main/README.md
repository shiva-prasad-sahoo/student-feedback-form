# FeedbackIQ — Student Feedback Collection & CO Mapping System

A full-stack university feedback system for collecting student feedback, performing statistical analysis, and mapping results to Course Outcomes (COs) to calculate attainment levels.

## 🚀 Quick Start

### Prerequisites
- Node.js v18+
- npm

### 1. Backend Setup
```bash
cd server
npm install
npx prisma migrate dev --name init
node prisma/seed.js
npm run dev
```
Backend runs at: http://localhost:5000

### 2. Frontend Setup
```bash
cd client
npm install
npm run dev
```
Frontend runs at: http://localhost:3000

## 🔑 Demo Credentials

| Role    | Email                        | Password      |
|---------|------------------------------|---------------|
| Admin   | admin@university.edu         | password123   |
| Faculty | prof.sharma@university.edu   | password123   |
| Faculty | prof.patel@university.edu    | password123   |
| Student | student1@university.edu      | password123   |
| Student | student2@university.edu      | password123   |

Students can also login with Registration Number (e.g., REG2026001)

## 📂 Project Structure

```
├── server/                 # Express.js Backend
│   ├── prisma/
│   │   ├── schema.prisma   # Database schema
│   │   └── seed.js         # Sample data seeder
│   ├── src/
│   │   ├── index.js        # Server entry point
│   │   ├── middleware/
│   │   │   └── auth.js     # JWT + RBAC middleware
│   │   └── routes/
│   │       ├── auth.js     # Login & register
│   │       ├── courses.js  # Course/Subject/CO CRUD
│   │       ├── feedback.js # Forms & submission
│   │       ├── analysis.js # Stats & CO attainment
│   │       ├── upload.js   # Spreadsheet import
│   │       └── users.js    # User management
│   └── uploads/            # Spreadsheet upload folder
│
├── client/                 # React + Vite Frontend
│   └── src/
│       ├── contexts/       # Auth context
│       ├── components/     # Layout, shared UI
│       ├── pages/
│       │   ├── Login.jsx
│       │   ├── student/    # Student dashboard & feedback
│       │   ├── faculty/    # Faculty dashboard & analysis
│       │   └── admin/      # Admin: forms, courses, users, upload, reports
│       └── utils/          # API client
```

## 🎛️ Features

### Student Portal
- View pending/submitted feedback forms
- Submit feedback with 1-5 Likert scale ratings
- Optional comments per question
- Duplicate submission prevention
- Anonymous feedback (response not linked to student)

### Faculty Portal
- View assigned subjects and feedback forms
- CO attainment bar charts
- Rating distribution pie charts
- Question-wise analysis table
- Auto-generated improvement suggestions

### Admin Portal
- Dashboard with system-wide stats
- Create/manage feedback forms with CO mapping
- Course, Subject, and CO management
- User management with role-based filtering
- **Spreadsheet Import**: Upload .xlsx/.csv files for bulk import
- **Folder Scan**: Auto-detect and import all files in uploads/ folder
- Reports with charts and CSV export

## 📤 Spreadsheet Import Format

### Students
| Name | Email | RegistrationNumber |
|------|-------|--------------------|
| Student Name | email@example.com | REG001 |

### Courses & Subjects
| CourseCode | CourseName | SubjectCode | SubjectName | Semester |
|------------|------------|-------------|-------------|----------|
| CS | Computer Science | CS301 | Data Structures | 3 |

### Course Outcomes
| SubjectCode | COCode | Description |
|-------------|--------|-------------|
| CS301 | CO1 | Understand data structures |

## 📊 CO Attainment Calculation

- Each question is mapped to a Course Outcome (CO)
- Average rating per question is calculated
- CO attainment = weighted average of all mapped question scores
- Threshold: ≥75% = Attained

## 🔐 Security

- JWT-based authentication (24h expiry)
- bcrypt password hashing (12 rounds)
- Role-Based Access Control (RBAC)
- Anonymous feedback (student ID not linked to responses)
- Duplicate submission prevention via separate tracking table

## 🛠️ Tech Stack

- **Frontend**: React 18, Vite, Recharts, Vanilla CSS
- **Backend**: Node.js, Express.js
- **Database**: SQLite (dev) / PostgreSQL (prod) via Prisma ORM
- **Auth**: JWT + bcrypt
- **File Processing**: multer + xlsx
