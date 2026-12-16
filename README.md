# TaskFlow — Smart Task Management

TaskFlow is a full-stack task management application built with vanilla HTML/CSS/JavaScript, Node.js, Express and MongoDB.

## Features

- User registration, login and JWT-protected API routes
- Password hashing with bcryptjs
- Password reset flow through SMTP (Brevo-compatible configuration)
- Per-user task ownership and CRUD operations
- Task search, filtering, sorting and pagination
- Priorities, categories, due dates and monthly calendar
- Dashboard statistics and browser-side notifications
- User profile management

## Project structure

```text
task-manager/
├── backend/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── frontend/
    ├── assets/
    ├── css/
    ├── html/
    ├── js/
    ├── index.html
    └── vercel.json
```

## Local setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and set a real MongoDB Atlas connection string and a random `JWT_SECRET` of at least 32 characters. Then run:

```bash
npm run dev
```

The API runs at `http://localhost:5000`. Health check: `http://localhost:5000/health`.

### 2. Frontend

Open `frontend/html/login.html` using VS Code Live Server. The local API URL is configured in `frontend/js/config.js`.

## Deployment

### Backend on Render

Create a **Web Service** from this GitHub repository with:

- Root Directory: `backend`
- Runtime: Node
- Build Command: `npm install`
- Start Command: `npm start`

Set these environment variables in Render:

- `NODE_ENV=production`
- `MONGO_URI` = your MongoDB Atlas connection string
- `JWT_SECRET` = a unique random secret (at least 32 characters)
- `CLIENT_URL` = the exact deployed frontend origin, e.g. `https://your-app.vercel.app`
- `FRONTEND_URL` = the deployed frontend origin, used to build password-reset links
- `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` = only if password-reset emails are enabled

Health endpoint: `/health` or `/api/health`.

### Frontend on Vercel

Import the same repository into Vercel and set **Root Directory** to `frontend`. This is a static HTML project; no build command is required. `frontend/vercel.json` rewrites `/` to `/html/index.html`.

Before deploying the frontend, edit `frontend/js/config.js` and replace `https://YOUR-RENDER-SERVICE.onrender.com` with the actual Render URL, without a trailing slash. Commit and push this change, then redeploy Vercel.

After Vercel gives you its production URL, set that exact origin in Render's `CLIENT_URL` and `FRONTEND_URL`, then redeploy the backend.

## Security notes

- Never commit `.env`, database credentials, SMTP keys or JWT secrets.
- Keep MongoDB Atlas network access limited where practical. If using Render, configure Atlas Network Access to permit the Render service's outbound IPs or use the provider's documented network option. Avoid leaving database access open to the world permanently.
- The current authentication request limiter is in-memory. It is suitable as a basic single-instance safeguard, not a distributed rate limiter for multiple instances.
- Use HTTPS in production.

## Smoke-test checklist

- [ ] Register a new account
- [ ] Log in and load the dashboard
- [ ] Create, update, complete and delete a task
- [ ] Verify search, filters, sorting and pagination
- [ ] Verify calendar dates and dashboard statistics
- [ ] Update profile details
- [ ] Test password reset only after SMTP is configured
- [ ] Confirm one user cannot access another user's tasks

## Important

This repository contains application source code and deployment configuration, not production credentials. Configure secrets in Render's Environment settings and keep the local `.env` file private.
