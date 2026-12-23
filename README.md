# AMS Social Hub

An internal tool to track social media content calendars for each client. No login, no signup, no user roles.

## Folder structure

- **Frontend** (`D:\Ams_social_hub\`): React + Vite (JavaScript), React Router, Axios, plain CSS
  - `src/pages/` — `HomePage.jsx`, `ClientCalendarPage.jsx`
  - `src/components/` — `ClientModal.jsx`, `EventModal.jsx`, `DayEventsModal.jsx`, `ConfirmModal.jsx`, `Modal.jsx`, `Toast.jsx`, `Icons.jsx`
  - `src/api/` — Axios client & API helpers
  - `src/utils/` — `YYYY-MM-DD` date utilities & constants
  - `.env` — Frontend environment config (`VITE_API_BASE_URL`, `VITE_APP_NAME`, `VITE_DEV_PORT`)
- **Backend** (`D:\AMS_social_hub_be\`): Node.js + Express + `mysql2` (plain SQL, Aiven MySQL compatible)
  - `database/schema.sql` — SQL tables (`Client`, `Event`)
  - `database/migrate.js` — Runs `schema.sql` against your database
  - `routes/` — Express routes
  - `controllers/` — Client & event SQL controllers
  - `utils/` — `db.js` (MySQL pool + Aiven SSL), `dateUtils.js`, `validation.js`
  - `index.js` — Express server entry point
  - `.env` — Backend environment config (`PORT`, `CORS_ORIGIN`, `DATABASE_URL` or `DB_*`)

## 1. Backend setup (`D:\AMS_social_hub_be`)

1. Install dependencies:
   ```powershell
   cd D:\AMS_social_hub_be
   npm install
   ```
2. Configure `.env` (copy from `.env.example` if needed).
   - **Aiven MySQL (Option A — Service URI):**
     ```env
     DATABASE_URL="mysql://avnadmin:YOUR_AIVEN_PASSWORD@YOUR_HOST.aivencloud.com:YOUR_PORT/defaultdb?ssl-mode=REQUIRED"
     ```
   - **Individual variables (Option B):**
     ```env
     DB_HOST=YOUR_HOST.aivencloud.com
     DB_PORT=YOUR_PORT
     DB_USER=avnadmin
     DB_PASSWORD=YOUR_AIVEN_PASSWORD
     DB_NAME=defaultdb
     ```
   - *(Optional strict CA verification)*: Download `ca.pem` from Aiven Console → Service → Overview, save it as `D:\AMS_social_hub_be\certs\ca.pem`, and set `DB_SSL_CA_PATH=certs/ca.pem`.
3. Create the SQL tables:
   ```powershell
   npm run db:migrate
   ```
   *(Or paste `database/schema.sql` directly into your MySQL console / DBeaver / Workbench.)*
4. Start the API server:
   ```powershell
   npm run dev
   ```
   Health check: `http://localhost:5000/api/health`

## 2. Frontend setup (`D:\Ams_social_hub`)

1. Install dependencies:
   ```powershell
   cd D:\Ams_social_hub
   npm install
   ```
2. Check `.env`:
   ```env
   VITE_APP_NAME=AMS Social Hub
   VITE_API_BASE_URL=http://localhost:5000/api
   VITE_DEV_PORT=5173
   ```
3. Start the Vite dev server:
   ```powershell
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

## API endpoints

| Method | URL | Purpose |
|---|---|---|
| GET | `/api/health` | API + MySQL connectivity check |
| GET | `/api/clients` | All clients with posted counts |
| POST | `/api/clients` | Add client |
| GET | `/api/clients/:id` | Client with its events |
| PUT | `/api/clients/:id` | Edit client (blocks date changes that orphan events) |
| DELETE | `/api/clients/:id` | Delete client and its events |
| POST | `/api/clients/:id/events` | Add event |
| PUT | `/api/events/:id` | Edit event or status |
| DELETE | `/api/events/:id` | Delete event |
