# Mactan Pickleball Club — Booking & Club Operations System

Web application for **Mactan Pickleball Club** (4 courts, `Asia/Manila` UTC+8, Philippine Peso `₱`) built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, and **Supabase (PostgreSQL + Auth)**.

---

## 1. Tech Stack

- **Frontend & Backend:** Next.js 15 (App Router, TypeScript), React 19, Tailwind CSS v4
- **Database:** Supabase PostgreSQL with atomic PL/pgSQL RPC functions & `UNIQUE` slot-lock constraints
- **Authentication:** Supabase Auth (`@supabase/ssr`) with server-side session checks on all `/staff` pages and `/api/staff/*` routes

---

## 2. Setup & Run Commands

### Prerequisites
- Node.js 20+ and npm
- A [Supabase](https://supabase.com) project

### Step 1: Install dependencies
```bash
npm install
```

### Step 2: Configure environment variables
Copy `.env.example` to `.env.local` and fill in your Supabase project credentials (found under **Project Settings → API Keys** in the Supabase dashboard):
```bash
cp .env.example .env.local
```
- `NEXT_PUBLIC_SUPABASE_URL` — your Supabase Project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — your Supabase Publishable (`anon`) key
- `SUPABASE_SERVICE_ROLE_KEY` — your Supabase Secret (`service_role`) key *(server-only; never exposed to the browser)*

### Step 3: Run database schema, seed data & create staff user
**Option A (One-command setup via terminal):**
Add `DATABASE_URL` to `.env.local` and run:
```bash
node scripts/setup-db.mjs
```
This applies `supabase/migrations/001_initial_schema.sql`, loads `supabase/seed.sql`, and creates the demo staff account.

**Option B (Supabase Dashboard SQL Editor):**
1. Run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) in **SQL Editor**.
2. Run [`supabase/seed.sql`](supabase/seed.sql) in **SQL Editor**.
3. In **Authentication → Users → Add user**, create `staff@mactanpickleball.ph` (with **Auto Confirm User** checked).

### Step 4: Run locally
```bash
npm run dev
```
- **Landing Page:** `http://localhost:3000`
- **Player Booking Portal:** `http://localhost:3000/book`
- **Staff Portal:** `http://localhost:3000/staff`
  - Demo Staff Login: `staff@mactanpickleball.ph` / `MactanStaff2026!`
- **Demo Lookup References:** `MPC-1001` (`09171234567`, Confirmed) and `MPC-1002` (`09182345678`, Pending)

---

## 3. Data Model & Booking Integrity Rules

- **Shared Availability (`court_slot_locks`):**
  Every `PENDING` or `CONFIRMED` private booking, published `Session`, and `StaffBlock` acquires rows in `court_slot_locks` with `UNIQUE (court_id, slot_date, slot_hour)`.
  - Adjacent slots (e.g. `9:00–10:00` and `10:00–11:00`) are distinct hours and allowed.
  - Overlapping bookings, sessions, or blocks are rejected at the database level.
  - Declining or cancelling a booking, or deleting a block, deletes its lock rows and immediately reopens those slots.
- **Atomic All-or-Nothing Requests (`create_private_booking` RPC):**
  - Re-validates court operating hours, past slots (`Asia/Manila`), equipment stock, and server-side weekday/weekend pricing inside a single PostgreSQL transaction.
  - If rates changed between viewing and submitting (`PRICE_CHANGED`), returns the updated quote for player review before saving.
  - If any slot or item is unavailable, the entire transaction rolls back—no partial bookings are saved.
  - Snapshots hourly rates, equipment prices, and totals at submission so later rate changes never alter existing quotes.
- **Session Capacity & Waitlist (`register_for_session` RPC):**
  - Counts `PENDING + CONFIRMED + CHECKED_IN` toward capacity; `WAITLISTED` uses 0 capacity until promoted.
  - Enforces a partial unique index preventing duplicate active registrations for the same `(session_id, mobile_number)`.

---

## 4. Changes & Improvements Over the Figma Prototype

- **Authenticated Staff Portal instead of open `Player | Staff` toggle:** Per Part B security requirements, staff screens and `/api/staff/*` endpoints require a valid Supabase Auth session rather than an unauthenticated header toggle.
- **Date-change confirmation:** When a player has selected slots and changes the booking date, an inline confirmation prompt warns that existing selections will be cleared before switching.
- **Live price-change review banner:** If staff updates a court rate while a player is reviewing their cart, the server detects the mismatch and prompts the player to review and accept the updated quote before saving.
- **Status text + color indicators:** All slot states (`Available`, `✓ Selected`, `Pending`, `Booked`, `Closed`, `Past`) include explicit text labels in addition to color.

---

## 5. Completed Features

- **Player Experience:**
  - Multi-court, multi-slot private court booking in `Asia/Manila` (UTC+8) grouped into Overnight, Morning, Afternoon, and Evening
  - Weekday/weekend rates per court + stock-limited equipment (per-booking, per-pack, and per-hour slot-linked gear) + Beginner bundle shortcut
  - Booking reference generation (`MPC-XXXX`) and Reference + Mobile Number status lookup (returns no details on mismatch)
  - Open Play with date & skill-level filters (`Beginner`, `Intermediate`, `Advanced`) and automatic waitlist when full
  - Coaching (Beginner Clinic + 1-on-1 Private Lesson)
- **Staff Dashboard:**
  - Protected Agenda & 24-hour Grid calendar, collapsible Pending Requests banner, Booking Detail slide-over drawer (confirm, decline, cancel, record payment, add equipment), manual walk-in/Messenger booking modal, and court block modal
  - Session creation & roster management (confirm, decline, check in, release spot, promote waitlisted)
  - Venue profile, per-court operating mode (`24_HOURS`, `CUSTOM`, `CLOSED`) & pricing, and equipment inventory settings
  - Daily Snapshot Reports with booking counts by status, confirmed hours by court, and confirmed private booking total clearly labeled as **Quoted value**

---

## 6. Acceptance Test Results (`scripts/verify-acceptance.mjs`)

Verified against the production Next.js server (`npm run build` + `next start`) and Supabase PostgreSQL:

| Check | Outcome | Details |
| :--- | :--- | :--- |
| Staff auth protection | **PASS** | `GET /api/staff/dashboard` returns `401` without a valid staff session |
| Invalid lookup privacy | **PASS** | Wrong mobile for `MPC-1001` returns `404` with zero booking details leaked |
| Valid booking lookup | **PASS** | `MPC-1001` + `09171234567` returns full booking breakdown |
| Multi-court + equipment | **PASS** | Created single reference across Court 1 & Court 2 + Rental paddle |
| Staff confirmation | **PASS** | Confirmed pending request via `/api/staff/bookings/[id]` |
| Fixed quote after rate change | **PASS** | Updated Court 1 rate; existing booking retained its original quoted total |
| Concurrent slot race | **PASS** | Two simultaneous requests for the same slot yielded `201` + `409` (no double-booking) |
| Partial-conflict rollback | **PASS** | 2-slot request with 1 occupied slot returned `409`; free slot remained `AVAILABLE` |
| Cancel reopens slot | **PASS** | Cancelling a booking released its `court_slot_locks` rows immediately |
| Open Play, waitlist & overlap | **PASS** | Verified skill filters, waitlist join, duplicate block, spot release + promotion, and session-overlap rejection |
