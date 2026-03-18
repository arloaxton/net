# NFX Code Portal

A full-stack web app that lets authorised users retrieve Netflix verification codes (OTP) from a shared Gmail inbox — without any browser scraping.

**Stack:** React + Vite + TypeScript · Node.js + Express + TypeScript · Supabase Auth & Postgres · IMAP (imapflow)

---

## Prerequisites

| Requirement | Notes |
|---|---|
| Node.js ≥ 20 | `node -v` to check |
| npm ≥ 10 | comes with Node 20 |
| Supabase account | [supabase.com](https://supabase.com) – free tier is fine |
| Gmail account | Must enable IMAP + generate an App Password |

---

## 1 · Set Up Supabase

### 1a. Create a Project
1. Go to [app.supabase.com](https://app.supabase.com) → **New Project**.
2. Note your **Project URL** and **API keys** (Settings → API).

### 1b. Enable Email Auth
Settings → Authentication → Email Provider → ensure **Enable Email** is on.
(Optional) Disable email confirmation for development: Auth → Settings → toggle off "Confirm email".

### 1c. Run the SQL Schema
1. Supabase Dashboard → **SQL Editor** → **New query**.
2. Paste the contents of [`supabase/schema.sql`](./supabase/schema.sql).
3. Click **Run**.

This creates:
- `profiles` table (id, full_name, netflix_email, timestamps)
- `otp_requests` table (audit log)
- `updated_at` trigger on `profiles`
- RLS policies so users can only access their own rows

---

## 2 · Set Up Gmail IMAP

1. Sign in to the Gmail account that receives Netflix emails.
2. Enable IMAP: Settings → See all settings → Forwarding and POP/IMAP → Enable IMAP.
3. Generate an **App Password** (requires 2FA to be on):
   [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords) → App: Mail, Device: Other → Generate.
4. Copy the 16-character password (format: `xxxx xxxx xxxx xxxx`).

---

## 3 · Configure Environment Variables

### Server (`server/.env`)
```bash
cp server/.env.example server/.env
```
Edit `server/.env`:
```env
PORT=3001
CLIENT_ORIGIN=http://localhost:5173

GMAIL_USER=your-gmail@gmail.com
GMAIL_APP_PASSWORD=xxxx-xxxx-xxxx-xxxx   # App Password, spaces optional
NETFLIX_SENDER=info@account.netflix.com
OTP_LOOKBACK_MINUTES=5

SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...          # Found in Settings → API → service_role
```

### Client (`client/.env`)
```bash
cp client/.env.example client/.env
```
Edit `client/.env`:
```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...             # Public anon key only
```

---

## 4 · Install & Run Locally

```bash
# From project root
npm install          # installs all workspace packages

# Run frontend + backend concurrently
npm run dev
```

This starts:
- **Backend** → http://localhost:3001
- **Frontend** → http://localhost:5173

The Vite dev server proxies `/api/*` requests to the backend automatically.

### Run separately (optional)
```bash
# Terminal 1 – backend
cd server && npm run dev

# Terminal 2 – frontend
cd client && npm run dev
```

---

## 5 · End-to-End Test

1. Open http://localhost:5173
2. **Register** a new account (use a real email if Supabase confirmation is enabled).
3. Go to **Profile** → enter your Netflix account email → **Save**.
4. Trigger a Netflix sign-in on another device so Netflix sends a verification email to the Gmail inbox.
5. Return to **Dashboard** → click **Minta Kode**.
6. The OTP should appear within a few seconds.

### Health check
```bash
curl http://localhost:3001/api/health
# → {"status":"ok","timestamp":"..."}
```

---

## 6 · Project Structure

```
/
├── client/                 # React + Vite frontend
│   └── src/
│       ├── components/     # Navbar, ProtectedRoute
│       ├── hooks/          # useAuth, useProfile
│       ├── lib/            # supabase client
│       ├── pages/          # AuthPage, DashboardPage, ProfilePage
│       ├── styles/         # globals.css, components.css
│       ├── App.tsx
│       └── main.tsx
├── server/                 # Express + TypeScript backend
│   └── src/
│       ├── middleware/     # auth (token verification)
│       ├── routes/         # health, otp
│       ├── services/       # gmail (IMAP), supabase (admin)
│       └── index.ts
├── supabase/
│   └── schema.sql          # Tables, triggers, RLS policies
├── .env.example
└── README.md
```

---

## 7 · Troubleshooting

### IMAP Authentication Failed
- Ensure IMAP is enabled in Gmail settings.
- Use an **App Password**, not your Gmail login password.
- If using Google Workspace, your admin may need to allow less-secure app access or per-app passwords.
- Check `GMAIL_USER` and `GMAIL_APP_PASSWORD` in `server/.env`.

### OTP Not Found
- Verify `NETFLIX_SENDER` matches the actual sender (check Gmail → show original → From header).
- Increase `OTP_LOOKBACK_MINUTES` (e.g. `10`) if the email arrives slowly.
- Confirm the email body contains the code as plain text (not only inside an image).
- Check the server logs for parsing errors.

### Token Invalid / 401 Errors
- Ensure `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are correct in `server/.env`.
- Ensure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are correct in `client/.env`.
- The service role key is different from the anon key — check Supabase Dashboard → Settings → API.

### Rate Limit Hit (429)
- The OTP endpoint is limited to **3 requests per 10 minutes per IP**.
- Wait 10 minutes or restart the server (rate limit resets in memory).

### Profile Not Saving
- Ensure the SQL schema was applied (check Supabase → Table Editor → profiles).
- Confirm RLS policies were created (Table Editor → policies).
- The `netflix_email` column has a `UNIQUE NOT NULL` constraint — a duplicate email will fail.

---

## Security Notes

- Gmail credentials never leave the server.
- OTPs are masked in the database log (e.g. `**21`).
- Full OTPs are never written to server logs.
- All protected endpoints require a valid Supabase access token.
- Rate limiting is applied at the OTP endpoint (3 req / 10 min / IP).
- RLS ensures users can only access their own data.
