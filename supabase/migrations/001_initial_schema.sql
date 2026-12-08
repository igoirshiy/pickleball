-- Mactan Pickleball Club - Initial Schema & Atomic Booking RPCs
-- Timezone: Asia/Manila (UTC+8)

-- 1. Venue Settings (single configurable venue)
CREATE TABLE IF NOT EXISTS venue_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name TEXT NOT NULL DEFAULT 'Mactan Pickleball Club',
  initials TEXT NOT NULL DEFAULT 'MPC',
  location TEXT NOT NULL DEFAULT 'Lapu-Lapu City, Cebu',
  contact_link TEXT NOT NULL DEFAULT 'm.me/mactanpickleballclub',
  booking_instructions TEXT NOT NULL DEFAULT 'Submit your request and the venue will confirm your schedule.',
  show_open_play BOOLEAN NOT NULL DEFAULT TRUE,
  show_coaching BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Courts
CREATE TABLE IF NOT EXISTS courts (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  mode TEXT NOT NULL DEFAULT '24_HOURS' CHECK (mode IN ('24_HOURS', 'CUSTOM', 'CLOSED')),
  open_hour INTEGER NOT NULL DEFAULT 6 CHECK (open_hour >= 0 AND open_hour <= 23),
  close_hour INTEGER NOT NULL DEFAULT 22 CHECK (close_hour >= 1 AND close_hour <= 24),
  weekday_rate INTEGER NOT NULL CHECK (weekday_rate >= 0),
  weekend_rate INTEGER NOT NULL CHECK (weekend_rate >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Equipment & Extras
CREATE TABLE IF NOT EXISTS equipment_items (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  pricing_type TEXT NOT NULL CHECK (pricing_type IN ('PER_BOOKING', 'PER_PACK', 'PER_HOUR')),
  price INTEGER NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 1
);

-- 4. Private Bookings
CREATE TABLE IF NOT EXISTS private_bookings (
  id SERIAL PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  player_name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  booking_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED')),
  source TEXT NOT NULL DEFAULT 'ONLINE' CHECK (source IN ('ONLINE', 'WALK_IN', 'MESSENGER')),
  court_subtotal INTEGER NOT NULL DEFAULT 0,
  equipment_subtotal INTEGER NOT NULL DEFAULT 0,
  total_amount INTEGER NOT NULL DEFAULT 0,
  payment_received INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS private_booking_slots (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES private_bookings(id) ON DELETE CASCADE,
  court_id INTEGER NOT NULL REFERENCES courts(id),
  court_name TEXT NOT NULL,
  slot_date DATE NOT NULL,
  slot_hour INTEGER NOT NULL CHECK (slot_hour >= 0 AND slot_hour <= 23),
  hourly_rate INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS private_booking_equipment (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES private_bookings(id) ON DELETE CASCADE,
  equipment_id INTEGER NOT NULL REFERENCES equipment_items(id),
  equipment_name TEXT NOT NULL,
  pricing_type TEXT NOT NULL,
  unit_price INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  slot_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  line_total INTEGER NOT NULL
);

-- 5. Staff Court Blocks
CREATE TABLE IF NOT EXISTS court_blocks (
  id SERIAL PRIMARY KEY,
  court_id INTEGER NOT NULL REFERENCES courts(id),
  block_date DATE NOT NULL,
  start_hour INTEGER NOT NULL CHECK (start_hour >= 0 AND start_hour <= 23),
  end_hour INTEGER NOT NULL CHECK (end_hour >= 1 AND end_hour <= 24 AND end_hour > start_hour),
  reason TEXT NOT NULL DEFAULT 'Maintenance',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Open Play & Coaching Sessions
CREATE TABLE IF NOT EXISTS sessions (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('OPEN_PLAY', 'CLINIC', 'PRIVATE_LESSON')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  court_id INTEGER NOT NULL REFERENCES courts(id),
  session_date DATE NOT NULL,
  start_hour INTEGER NOT NULL CHECK (start_hour >= 0 AND start_hour <= 23),
  end_hour INTEGER NOT NULL CHECK (end_hour >= 1 AND end_hour <= 24 AND end_hour > start_hour),
  skill_level TEXT NOT NULL DEFAULT 'All' CHECK (skill_level IN ('All', 'Beginner', 'Intermediate', 'Advanced')),
  coach_name TEXT,
  fee INTEGER NOT NULL CHECK (fee >= 0),
  capacity INTEGER NOT NULL CHECK (capacity >= 1),
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS session_registrations (
  id SERIAL PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'WAITLISTED', 'DECLINED', 'CANCELLED')),
  quoted_fee INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate active registrations for the same session and mobile number
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_active_session_registration
  ON session_registrations (session_id, mobile_number)
  WHERE status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'WAITLISTED');

-- 7. Shared Availability Lock Table
-- Guarantees no two bookings, sessions, or staff blocks can ever occupy the same court + date + hour.
-- Adjacent hours (e.g. hour 9 and hour 10) are distinct rows and are allowed.
CREATE TABLE IF NOT EXISTS court_slot_locks (
  id SERIAL PRIMARY KEY,
  court_id INTEGER NOT NULL REFERENCES courts(id),
  slot_date DATE NOT NULL,
  slot_hour INTEGER NOT NULL CHECK (slot_hour >= 0 AND slot_hour <= 23),
  lock_type TEXT NOT NULL CHECK (lock_type IN ('PRIVATE_BOOKING', 'SESSION', 'STAFF_BLOCK')),
  booking_id INTEGER REFERENCES private_bookings(id) ON DELETE CASCADE,
  session_id INTEGER REFERENCES sessions(id) ON DELETE CASCADE,
  block_id INTEGER REFERENCES court_blocks(id) ON DELETE CASCADE,
  CONSTRAINT unique_court_date_hour UNIQUE (court_id, slot_date, slot_hour)
);

-- Sequence for human-friendly booking references (MPC-1001, MPC-1002, ...)
CREATE SEQUENCE IF NOT EXISTS booking_ref_seq START WITH 1010;

-- Helper: Is date a weekend in Asia/Manila? (Saturday=6, Sunday=0)
CREATE OR REPLACE FUNCTION is_weekend_date(d DATE) RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXTRACT(DOW FROM d) IN (0, 6);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Atomic RPC: Create Private Booking (or Manual Staff Booking)
-- p_slots: JSONB array of {"court_id": int, "slot_hour": int}
-- p_equipment: JSONB array of {"equipment_id": int, "quantity": int, "slot_refs": [{"court_id": int, "slot_hour": int}]}
CREATE OR REPLACE FUNCTION create_private_booking(
  p_player_name TEXT,
  p_mobile_number TEXT,
  p_booking_date DATE,
  p_slots JSONB,
  p_equipment JSONB DEFAULT '[]'::jsonb,
  p_expected_total INTEGER DEFAULT NULL,
  p_source TEXT DEFAULT 'ONLINE',
  p_initial_status TEXT DEFAULT 'PENDING',
  p_notes TEXT DEFAULT NULL
) RETURNS JSONB AS $$
DECLARE
  v_now_manila TIMESTAMP := (NOW() AT TIME ZONE 'Asia/Manila');
  v_today_manila DATE := v_now_manila::date;
  v_current_hour_manila INTEGER := EXTRACT(HOUR FROM v_now_manila)::integer;
  v_is_weekend BOOLEAN := is_weekend_date(p_booking_date);
  v_slot JSONB;
  v_court RECORD;
  v_rate INTEGER;
  v_court_subtotal INTEGER := 0;
  v_equip JSONB;
  v_item RECORD;
  v_used_stock INTEGER;
  v_equip_qty INTEGER;
  v_equip_line_total INTEGER;
  v_equip_subtotal INTEGER := 0;
  v_total INTEGER := 0;
  v_booking_id INTEGER;
  v_ref TEXT;
  v_slot_ref JSONB;
  v_slot_ref_count INTEGER;
  v_lock_conflict RECORD;
BEGIN
  IF jsonb_array_length(COALESCE(p_slots, '[]'::jsonb)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'EMPTY_SLOTS', 'message', 'Select at least one court and time slot.');
  END IF;

  IF p_booking_date < v_today_manila THEN
    RETURN jsonb_build_object('ok', false, 'code', 'PAST_DATE', 'message', 'Cannot book slots in the past.');
  END IF;

  -- Validate each requested slot and lock court rows
  FOR v_slot IN SELECT * FROM jsonb_array_elements(p_slots)
  LOOP
    SELECT * INTO v_court FROM courts WHERE id = (v_slot->>'court_id')::integer FOR SHARE;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'code', 'INVALID_COURT', 'message', 'Selected court does not exist.');
    END IF;

    IF v_court.mode = 'CLOSED' THEN
      RETURN jsonb_build_object('ok', false, 'code', 'COURT_CLOSED', 'message', v_court.name || ' is closed for bookings.');
    END IF;

    IF v_court.mode = 'CUSTOM' AND (
      (v_slot->>'slot_hour')::integer < v_court.open_hour OR
      (v_slot->>'slot_hour')::integer >= v_court.close_hour
    ) THEN
      RETURN jsonb_build_object('ok', false, 'code', 'OUTSIDE_HOURS', 'message', v_court.name || ' is closed at the selected hour.');
    END IF;

    IF p_booking_date = v_today_manila AND (v_slot->>'slot_hour')::integer <= v_current_hour_manila AND p_source = 'ONLINE' THEN
      RETURN jsonb_build_object('ok', false, 'code', 'PAST_SLOT', 'message', 'One or more selected time slots have already passed.');
    END IF;

    -- Check if slot is already locked
    SELECT * INTO v_lock_conflict FROM court_slot_locks
      WHERE court_id = v_court.id AND slot_date = p_booking_date AND slot_hour = (v_slot->>'slot_hour')::integer;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', false,
        'code', 'SLOT_CONFLICT',
        'message', v_court.name || ' at ' || lpad((v_slot->>'slot_hour'), 2, '0') || ':00 is no longer available. Please revise your selection.',
        'conflict_court_id', v_court.id,
        'conflict_hour', (v_slot->>'slot_hour')::integer
      );
    END IF;

    v_rate := CASE WHEN v_is_weekend THEN v_court.weekend_rate ELSE v_court.weekday_rate END;
    v_court_subtotal := v_court_subtotal + v_rate;
  END LOOP;

  -- Validate equipment stock & compute equipment subtotal
  FOR v_equip IN SELECT * FROM jsonb_array_elements(COALESCE(p_equipment, '[]'::jsonb))
  LOOP
    SELECT * INTO v_item FROM equipment_items WHERE id = (v_equip->>'equipment_id')::integer FOR UPDATE;
    IF NOT FOUND OR NOT v_item.is_active THEN
      RETURN jsonb_build_object('ok', false, 'code', 'INVALID_EQUIPMENT', 'message', 'Selected equipment item is unavailable.');
    END IF;

    IF v_item.pricing_type = 'PER_HOUR' THEN
      v_slot_ref_count := jsonb_array_length(COALESCE(v_equip->'slot_refs', '[]'::jsonb));
      IF v_slot_ref_count <= 0 THEN
        CONTINUE;
      END IF;
      -- Check stock for each hour in slot_refs
      FOR v_slot_ref IN SELECT * FROM jsonb_array_elements(v_equip->'slot_refs')
      LOOP
        SELECT COALESCE(SUM(
          (SELECT COUNT(*) FROM jsonb_array_elements(pbe.slot_refs) sr WHERE (sr->>'slot_hour')::integer = (v_slot_ref->>'slot_hour')::integer)
        ), 0)::integer INTO v_used_stock
        FROM private_booking_equipment pbe
        JOIN private_bookings pb ON pb.id = pbe.booking_id
        WHERE pbe.equipment_id = v_item.id
          AND pb.booking_date = p_booking_date
          AND pb.status IN ('PENDING', 'CONFIRMED');

        IF v_used_stock + 1 > v_item.stock THEN
          RETURN jsonb_build_object(
            'ok', false,
            'code', 'EQUIPMENT_OUT_OF_STOCK',
            'message', v_item.name || ' has no remaining stock for that hour.'
          );
        END IF;
      END LOOP;
      v_equip_line_total := v_item.price * v_slot_ref_count;
    ELSE
      v_equip_qty := COALESCE((v_equip->>'quantity')::integer, 0);
      IF v_equip_qty <= 0 THEN
        CONTINUE;
      END IF;
      SELECT COALESCE(SUM(pbe.quantity), 0)::integer INTO v_used_stock
      FROM private_booking_equipment pbe
      JOIN private_bookings pb ON pb.id = pbe.booking_id
      WHERE pbe.equipment_id = v_item.id
        AND pb.booking_date = p_booking_date
        AND pb.status IN ('PENDING', 'CONFIRMED');

      IF v_used_stock + v_equip_qty > v_item.stock THEN
        RETURN jsonb_build_object(
          'ok', false,
          'code', 'EQUIPMENT_OUT_OF_STOCK',
          'message', 'Only ' || GREATEST(0, v_item.stock - v_used_stock) || ' of ' || v_item.name || ' remaining for this date.'
        );
      END IF;
      v_equip_line_total := v_item.price * v_equip_qty;
    END IF;

    v_equip_subtotal := v_equip_subtotal + v_equip_line_total;
  END LOOP;

  v_total := v_court_subtotal + v_equip_subtotal;

  -- If price changed since the player viewed the quote, return updated quote for review before saving
  IF p_expected_total IS NOT NULL AND p_expected_total <> v_total THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'PRICE_CHANGED',
      'message', 'Rates or item prices were updated. Please review the new quote before confirming.',
      'updated_court_subtotal', v_court_subtotal,
      'updated_equipment_subtotal', v_equip_subtotal,
      'updated_total', v_total
    );
  END IF;

  v_ref := 'MPC-' || nextval('booking_ref_seq')::text;

  INSERT INTO private_bookings (
    reference, player_name, mobile_number, booking_date, status, source,
    court_subtotal, equipment_subtotal, total_amount, notes
  ) VALUES (
    v_ref, trim(p_player_name), trim(p_mobile_number), p_booking_date, p_initial_status, p_source,
    v_court_subtotal, v_equip_subtotal, v_total, p_notes
  ) RETURNING id INTO v_booking_id;

  -- Insert slots and acquire unique locks
  FOR v_slot IN SELECT * FROM jsonb_array_elements(p_slots)
  LOOP
    SELECT * INTO v_court FROM courts WHERE id = (v_slot->>'court_id')::integer;
    v_rate := CASE WHEN v_is_weekend THEN v_court.weekend_rate ELSE v_court.weekday_rate END;

    INSERT INTO private_booking_slots (booking_id, court_id, court_name, slot_date, slot_hour, hourly_rate)
    VALUES (v_booking_id, v_court.id, v_court.name, p_booking_date, (v_slot->>'slot_hour')::integer, v_rate);

    INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, booking_id)
    VALUES (v_court.id, p_booking_date, (v_slot->>'slot_hour')::integer, 'PRIVATE_BOOKING', v_booking_id);
  END LOOP;

  -- Insert equipment snapshots
  FOR v_equip IN SELECT * FROM jsonb_array_elements(COALESCE(p_equipment, '[]'::jsonb))
  LOOP
    SELECT * INTO v_item FROM equipment_items WHERE id = (v_equip->>'equipment_id')::integer;
    IF v_item.pricing_type = 'PER_HOUR' THEN
      v_slot_ref_count := jsonb_array_length(COALESCE(v_equip->'slot_refs', '[]'::jsonb));
      IF v_slot_ref_count > 0 THEN
        INSERT INTO private_booking_equipment (
          booking_id, equipment_id, equipment_name, pricing_type, unit_price, quantity, slot_refs, line_total
        ) VALUES (
          v_booking_id, v_item.id, v_item.name, v_item.pricing_type, v_item.price, v_slot_ref_count, v_equip->'slot_refs', v_item.price * v_slot_ref_count
        );
      END IF;
    ELSE
      v_equip_qty := COALESCE((v_equip->>'quantity')::integer, 0);
      IF v_equip_qty > 0 THEN
        INSERT INTO private_booking_equipment (
          booking_id, equipment_id, equipment_name, pricing_type, unit_price, quantity, slot_refs, line_total
        ) VALUES (
          v_booking_id, v_item.id, v_item.name, v_item.pricing_type, v_item.price, v_equip_qty, '[]'::jsonb, v_item.price * v_equip_qty
        );
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'ok', true,
    'booking_id', v_booking_id,
    'reference', v_ref,
    'status', p_initial_status,
    'total_amount', v_total
  );
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'SLOT_CONFLICT',
      'message', 'One of the selected slots was just claimed by another player. Please refresh and choose another time.'
    );
END;
$$ LANGUAGE plpgsql;

-- Atomic RPC: Register for Open Play or Coaching Session
CREATE OR REPLACE FUNCTION register_for_session(
  p_session_id INTEGER,
  p_player_name TEXT,
  p_mobile_number TEXT
) RETURNS JSONB AS $$
DECLARE
  v_session RECORD;
  v_active_count INTEGER;
  v_status TEXT;
  v_ref TEXT;
  v_reg_id INTEGER;
BEGIN
  SELECT * INTO v_session FROM sessions WHERE id = p_session_id AND is_published = TRUE FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NOT_FOUND', 'message', 'Session not found.');
  END IF;

  -- Check duplicate active registration
  IF EXISTS (
    SELECT 1 FROM session_registrations
    WHERE session_id = p_session_id
      AND mobile_number = trim(p_mobile_number)
      AND status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'WAITLISTED')
  ) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'DUPLICATE', 'message', 'This mobile number already has an active registration for this session.');
  END IF;

  SELECT COUNT(*)::integer INTO v_active_count
  FROM session_registrations
  WHERE session_id = p_session_id
    AND status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN');

  IF v_active_count < v_session.capacity THEN
    v_status := 'PENDING';
  ELSE
    v_status := 'WAITLISTED';
  END IF;

  v_ref := 'MPC-' || nextval('booking_ref_seq')::text;

  INSERT INTO session_registrations (reference, session_id, player_name, mobile_number, status, quoted_fee)
  VALUES (v_ref, p_session_id, trim(p_player_name), trim(p_mobile_number), v_status, v_session.fee)
  RETURNING id INTO v_reg_id;

  RETURN jsonb_build_object(
    'ok', true,
    'registration_id', v_reg_id,
    'reference', v_ref,
    'status', v_status,
    'quoted_fee', v_session.fee
  );
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('ok', false, 'code', 'DUPLICATE', 'message', 'This mobile number already has an active registration for this session.');
END;
$$ LANGUAGE plpgsql;

-- Atomic RPC: Create Staff Court Block
CREATE OR REPLACE FUNCTION create_staff_block(
  p_court_id INTEGER,
  p_block_date DATE,
  p_start_hour INTEGER,
  p_end_hour INTEGER,
  p_reason TEXT
) RETURNS JSONB AS $$
DECLARE
  v_h INTEGER;
  v_block_id INTEGER;
BEGIN
  IF p_end_hour <= p_start_hour THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_RANGE', 'message', 'End hour must be after start hour.');
  END IF;

  INSERT INTO court_blocks (court_id, block_date, start_hour, end_hour, reason)
  VALUES (p_court_id, p_block_date, p_start_hour, p_end_hour, p_reason)
  RETURNING id INTO v_block_id;

  FOR v_h IN p_start_hour..(p_end_hour - 1) LOOP
    INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, block_id)
    VALUES (p_court_id, p_block_date, v_h, 'STAFF_BLOCK', v_block_id);
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'block_id', v_block_id);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SLOT_CONFLICT', 'message', 'Selected time overlaps with an existing booking, session, or block.');
END;
$$ LANGUAGE plpgsql;

-- Atomic RPC: Create Staff Session (Open Play / Clinic / Private Lesson)
CREATE OR REPLACE FUNCTION create_staff_session(
  p_type TEXT,
  p_title TEXT,
  p_description TEXT,
  p_court_id INTEGER,
  p_session_date DATE,
  p_start_hour INTEGER,
  p_end_hour INTEGER,
  p_skill_level TEXT,
  p_coach_name TEXT,
  p_fee INTEGER,
  p_capacity INTEGER
) RETURNS JSONB AS $$
DECLARE
  v_h INTEGER;
  v_session_id INTEGER;
BEGIN
  IF p_end_hour <= p_start_hour THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_RANGE', 'message', 'End hour must be after start hour.');
  END IF;

  INSERT INTO sessions (
    type, title, description, court_id, session_date, start_hour, end_hour,
    skill_level, coach_name, fee, capacity
  ) VALUES (
    p_type, p_title, p_description, p_court_id, p_session_date, p_start_hour, p_end_hour,
    p_skill_level, p_coach_name, p_fee, p_capacity
  ) RETURNING id INTO v_session_id;

  FOR v_h IN p_start_hour..(p_end_hour - 1) LOOP
    INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, session_id)
    VALUES (p_court_id, p_session_date, v_h, 'SESSION', v_session_id);
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'session_id', v_session_id);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('ok', false, 'code', 'SLOT_CONFLICT', 'message', 'Selected court and time overlaps with an existing booking, session, or block.');
END;
$$ LANGUAGE plpgsql;

-- Ensure Supabase service_role has full privileges even when migrations run via direct Postgres connection
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
