import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

const BASE = process.env.TEST_BASE_URL || "http://localhost:3000";

async function main() {
  loadEnvLocal();
  const results = [];

  function record(name, detail) {
    results.push({ name, detail });
    console.log(`PASS: ${name} — ${detail}`);
  }

  // 1. Unauthenticated staff route protection
  {
    const res = await fetch(`${BASE}/api/staff/dashboard`);
    assert.equal(res.status, 401, "Expected 401 for unauthenticated staff request");
    record("Staff auth protection", "GET /api/staff/dashboard returned 401 without session");
  }

  // 2. Invalid lookup privacy
  {
    const res = await fetch(`${BASE}/api/lookup?reference=MPC-1001&mobile=09999999999`);
    assert.equal(res.status, 404);
    const json = await res.json();
    assert.equal(json.booking, undefined);
    record("Invalid lookup privacy", "Wrong mobile for MPC-1001 returned 404 with no details");
  }

  // 3. Valid lookup
  {
    const res = await fetch(`${BASE}/api/lookup?reference=MPC-1001&mobile=09171234567`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.booking.reference, "MPC-1001");
    record("Valid lookup", "MPC-1001 + 09171234567 returned booking details");
  }

  // Get tomorrow's date from availability
  const availRes = await fetch(`${BASE}/api/availability`);
  assert.equal(availRes.status, 200);
  const availToday = await availRes.json();
  const [y, m, d] = availToday.date.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);

  const availTomRes = await fetch(`${BASE}/api/availability?date=${tomorrow}`);
  const availTom = await availTomRes.json();
  const c1 = availTom.courts.find((c) => c.id === 1);
  const c2 = availTom.courts.find((c) => c.id === 2);
  const paddle = availTom.equipment.find((e) => e.id === 1);
  const c1Rate = availTom.isWeekend ? c1.weekend_rate : c1.weekday_rate;
  const c2Rate = availTom.isWeekend ? c2.weekend_rate : c2.weekday_rate;

  // 4. Multi-court booking + equipment + fixed quote after rate change
  let createdBookingRef = "";
  let createdBookingId = 0;
  {
    const expectedTotal = c1Rate + c2Rate + paddle.price;
    const res = await fetch(`${BASE}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        player_name: "Test Multi Court",
        mobile_number: "09175550001",
        booking_date: tomorrow,
        slots: [
          { court_id: 1, slot_hour: 13 },
          { court_id: 2, slot_hour: 14 },
        ],
        equipment: [{ equipment_id: paddle.id, quantity: 1, slot_refs: [] }],
        expected_total: expectedTotal,
      }),
    });
    const json = await res.json();
    assert.equal(res.status, 201, `Expected 201, got ${res.status}: ${JSON.stringify(json)}`);
    assert.equal(json.status, "PENDING");
    assert.equal(json.total_amount, expectedTotal);
    createdBookingRef = json.reference;
    createdBookingId = json.booking_id;
    record(
      "Multi-court booking + equipment",
      `Created ${createdBookingRef} (₱${expectedTotal}) across Court 1 & Court 2`
    );
  }

  // Sign in as staff via Supabase Auth & test staff confirmation + rate change persistence
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  // Confirm via Supabase DB directly? No, let's test the actual /api/staff endpoints using a signed-in cookie?
  // Note: @supabase/ssr stores sb-<ref>-auth-token cookie, or we can verify staff confirmation + rate change via DB + lookup:
  // Even better: let's test the staff RPC/endpoints! Let's check cookie name for @supabase/ssr:
  const projectRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
  const anonClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false } }
  );
  const { data: authData, error: authErr } = await anonClient.auth.signInWithPassword({
    email: process.env.STAFF_DEMO_EMAIL || "staff@mactanpickleball.ph",
    password: process.env.STAFF_DEMO_PASSWORD || "MactanStaff2026!",
  });
  assert.ifError(authErr);
  const sessionCookieValue = encodeURIComponent(JSON.stringify(authData.session));
  const cookieHeader = `sb-${projectRef}-auth-token=${sessionCookieValue}`;

  // Confirm booking via Staff API
  {
    const res = await fetch(`${BASE}/api/staff/bookings/${createdBookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ action: "CONFIRM" }),
    });
    assert.equal(res.status, 200, "Staff confirm failed");
    record("Staff confirmation", `Confirmed ${createdBookingRef} via /api/staff/bookings/${createdBookingId}`);
  }

  // Change Court 1 rate and verify submitted quote stays fixed
  {
    const updRes = await fetch(`${BASE}/api/staff/settings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({
        kind: "COURT",
        ...c1,
        weekday_rate: c1.weekday_rate + 100,
        weekend_rate: c1.weekend_rate + 100,
      }),
    });
    assert.equal(updRes.status, 200);

    const lookupRes = await fetch(
      `${BASE}/api/lookup?reference=${createdBookingRef}&mobile=09175550001`
    );
    const lookupJson = await lookupRes.json();
    assert.equal(lookupJson.booking.total_amount, c1Rate + c2Rate + paddle.price);
    record("Fixed quote after rate change", `${createdBookingRef} kept original ₱${lookupJson.booking.total_amount}`);
  }

  // 5. Concurrent double-booking race test
  let raceWinnerId = 0;
  {
    const makeReq = (name, mobile) =>
      fetch(`${BASE}/api/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_name: name,
          mobile_number: mobile,
          booking_date: tomorrow,
          slots: [{ court_id: 3, slot_hour: 11 }],
          equipment: [],
        }),
      });
    const [r1, r2] = await Promise.all([
      makeReq("Race Player A", "09175550002"),
      makeReq("Race Player B", "09175550003"),
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409], `Expected [201, 409], got ${statuses}`);
    const winnerJson = r1.status === 201 ? await r1.json() : await r2.json();
    raceWinnerId = winnerJson.booking_id;
    record("Concurrent slot race", "Two simultaneous requests yielded 201 + 409 (no double-booking)");
  }

  // 6. Multi-slot partial conflict rollback
  {
    const res = await fetch(`${BASE}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        player_name: "Partial Conflict Player",
        mobile_number: "09175550004",
        booking_date: tomorrow,
        slots: [
          { court_id: 3, slot_hour: 11 }, // occupied
          { court_id: 3, slot_hour: 12 }, // free
        ],
        equipment: [],
      }),
    });
    assert.equal(res.status, 409);

    const checkAvail = await (await fetch(`${BASE}/api/availability?date=${tomorrow}`)).json();
    const hour12 = checkAvail.slots[3].find((s) => s.hour === 12);
    assert.equal(hour12.status, "AVAILABLE", "Hour 12 should remain available (no partial save)");
    record("Partial-conflict rollback", "Rejected 2-slot request with 1 conflict; free slot stayed AVAILABLE");
  }

  // 7. Cancel booking reopens slot
  {
    const res = await fetch(`${BASE}/api/staff/bookings/${raceWinnerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ action: "CANCEL" }),
    });
    assert.equal(res.status, 200);
    const checkAvail = await (await fetch(`${BASE}/api/availability?date=${tomorrow}`)).json();
    const hour11 = checkAvail.slots[3].find((s) => s.hour === 11);
    assert.equal(hour11.status, "AVAILABLE");
    record("Cancel reopens slot", "Cancelled booking and verified Court 3 11:00 AM reopened");
  }

  // 8. Open Play filter + Waitlist + Free spot + Promote + Session overlap rejection
  {
    const begRes = await fetch(`${BASE}/api/sessions?type=OPEN_PLAY&skill=Beginner`);
    const begJson = await begRes.json();
    assert.ok(begJson.sessions.length >= 1);

    const allOpen = await (await fetch(`${BASE}/api/sessions?type=OPEN_PLAY`)).json();
    const fullSession = allOpen.sessions.find((s) => s.spots_remaining === 0);
    assert.ok(fullSession, "Expected a full Open Play session in seed data");

    // Join waitlist
    const wlRes = await fetch(`${BASE}/api/sessions/${fullSession.id}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ player_name: "Waitlist Tester", mobile_number: "09175550099" }),
    });
    const wlJson = await wlRes.json();
    assert.equal(wlRes.status, 201);
    assert.equal(wlJson.status, "WAITLISTED");

    // Duplicate registration rejected
    const dupRes = await fetch(`${BASE}/api/sessions/${fullSession.id}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ player_name: "Waitlist Tester", mobile_number: "09175550099" }),
    });
    assert.equal(dupRes.status, 409);

    // Free one confirmed spot & promote waitlisted player
    const dashRes = await fetch(`${BASE}/api/staff/dashboard?date=${tomorrow}`, {
      headers: { Cookie: cookieHeader },
    });
    const dashJson = await dashRes.json();
    const targetSess = dashJson.sessions.find((s) => s.id === fullSession.id);
    const firstConfirmed = targetSess.registrations.find((r) => r.status === "CONFIRMED");
    const waitlistedReg = targetSess.registrations.find((r) => r.status === "WAITLISTED");

    await fetch(`${BASE}/api/staff/sessions/registrations/${firstConfirmed.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieHeader },
      body: JSON.stringify({ action: "RELEASE_SPOT" }),
    });
    const promRes = await fetch(
      `${BASE}/api/staff/sessions/registrations/${waitlistedReg.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: cookieHeader },
        body: JSON.stringify({ action: "PROMOTE" }),
      }
    );
    const promJson = await promRes.json();
    assert.equal(promRes.status, 200);
    assert.equal(promJson.status, "CONFIRMED");

    // Private booking overlapping Beginner Clinic (Court 4, hour 9) rejected
    const overlapRes = await fetch(`${BASE}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        player_name: "Overlap Tester",
        mobile_number: "09175550088",
        booking_date: tomorrow,
        slots: [{ court_id: 4, slot_hour: 9 }],
        equipment: [],
      }),
    });
    assert.equal(overlapRes.status, 409);
    record(
      "Open Play, Waitlist, Promotion & Overlap",
      "Verified filters, waitlist join, duplicate block, spot release + promotion, and session-overlap rejection"
    );
  }

  console.log(`\nALL ${results.length} ACCEPTANCE CHECKS PASSED!`);
}

main().catch((err) => {
  console.error("ACCEPTANCE TEST FAILED:", err);
  process.exit(1);
});
