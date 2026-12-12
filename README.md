# nl-debugging

# one-day-intracodathon-2k26

# DEBUGGING 2K27 — Official Online Coding Competition Platform

> **Ayya Nadar Janaki Ammal College (Autonomous)**  
> Department of Computer Applications (MCA)  
> Sivakasi - 626124, Tamil Nadu, India  

---

## Overview
**DEBUGGING 2K27** is a competitive programming championship platform built with Next.js (App Router), TypeScript, Tailwind CSS, Monaco Editor, Firebase Authentication, Cloud Firestore, Cloudinary, and OnlineCompiler.io.

The platform includes a **25-Module Admin Control Center** that enables complete real-time configuration of competition rules, dynamic team sizes, face recognition modes, server timers, compiler runtimes, API keys, and security settings with zero hardcoding.

---

## Key Platform Features

1. **Centralized Dynamic Configuration**: All event rules, team sizes, schedules, and feature switches are persisted on the backend and dynamically enforced across student terminals and server APIs.
2. **Dynamic Team Size Generator**: If the administrator sets 2, 3, or 4 members per team in the Admin Center, the registration portal dynamically renders the exact number of member cards.
3. **Strict 1-PC-Per-Team Enforcement**: Backend hardware session lock prevents concurrent logins with the required prompt:
   > **ALREADY LOGGED IN!**  
   > "This team is already active on another computer. Only ONE PC or laptop is permitted per team. Please contact the event administrator if you need assistance."
4. **Three-Member Biometric Face Verification**: Webcam face verification compares live camera snapshots against registered student photos. Can be set to Required, Optional, Manual Review, or Disabled (which waives camera access automatically).
5. **Server-Authoritative Dynamic Timer**: Countdown calculated from server-stored deadline (supports 60, 90, 120, or 180 minutes). Cannot be manipulated by browser refresh or local clock tampering.
6. **Professional Coding Workspace**: Split-screen interface with Monaco Editor (C++ GCC 15 & Java OpenJDK 25), custom stdin/stdout console, and **Focus Editor Mode** toggle.
7. **Dynamic Anti-Leak Watermark**: Overlays authenticated participant tracking IDs across protected problem text without obstructing code writing.
8. **Continuous Autosave**: Debounced background drafts save code to cloud database.
9. **Leader-Only Final Submission & Hidden Evaluation**: Solutions execute against confidential hidden test cases with organizer-only marks.
10. **25-Module Admin Control Center**: Complete operational oversight spanning Event Lifecycle, Scheduling, Team Rules, Compiler Engine, API Keys, Execution Queue, Device Locks, Leaderboard, Audit Logs, and User Roles.

---

## 25 Admin Control Center Modules

1. **Overview** (`/admin/dashboard`)
2. **Event Management** (`/admin/event`)
3. **Event Schedule** (`/admin/schedule`)
4. **General Settings** (`/admin/general-settings`)
5. **Registration Settings** (`/admin/registration-settings`)
6. **Team Configuration** (`/admin/team-config`)
7. **Participant Management** (`/admin/registrations`)
8. **Face Recognition Settings** (`/admin/face-recognition`)
9. **Examination Management** (`/admin/examination-settings`)
10. **Question Management** (`/admin/questions`)
11. **Watermark Management** (`/admin/watermark-settings`)
12. **Submission Management** (`/admin/submissions`)
13. **Evaluation Management** (`/admin/evaluation-management`)
14. **Compiler Management** (`/admin/compiler-management`)
15. **API Key Management** (`/admin/api-keys`)
16. **Execution Queue** (`/admin/execution-queue`)
17. **Session & Device Locks** (`/admin/sessions`)
18. **Leaderboard Management** (`/admin/leaderboard`)
19. **Notification Broadcast** (`/admin/notifications`)
20. **Website Menu Control** (`/admin/menu-management`)
21. **Feature Switches** (`/admin/feature-management`)
22. **Security Settings** (`/admin/security-settings`)
23. **System Health** (`/admin/system-health`)
24. **Activity Audit Logs** (`/admin/activity-logs`)
25. **Admin User Management** (`/admin/admin-users`)

---

## Tech Stack
- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Animations**: Framer Motion & Canvas Confetti
- **Code Editor**: Monaco Editor (`@monaco-editor/react`)
- **Database & Auth**: Firebase Auth, Cloud Firestore, Firebase Admin SDK
- **Photo Uploads**: Cloudinary
- **Code Execution**: OnlineCompiler.io (Piston GCC 15 & OpenJDK 25)

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and configure credentials:
```bash
cp .env.example .env.local
```

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Build for Production
```bash
npm run build
npm run start
```

---

## Testing Compiler Connectivity
```bash
# Test C++ (GCC 15)
node scripts/test-compiler.mjs

# Test Java (OpenJDK 25)
node scripts/test-java.mjs
```

---

## Documentation
- [Admin Operations Manual (25 Modules)](docs/ADMIN_GUIDE.md)
- [Firebase Setup Guide](docs/FIREBASE_SETUP.md)
- [Firestore Schema Documentation](docs/FIRESTORE_SCHEMA.md)
- [Firebase Security Rules](docs/FIREBASE_SECURITY_RULES.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Compiler Setup Guide](docs/COMPILER_SETUP.md)
- [Cloudinary Setup Guide](docs/CLOUDINARY_SETUP.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Testing Guide](docs/TESTING_GUIDE.md)

# Intra-codathon-debugging
