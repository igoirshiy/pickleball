-- Mactan Pickleball Club - Demo Seed Data
-- Safe to run on a fresh database (clears existing demo rows first)

TRUNCATE TABLE
  court_slot_locks,
  private_booking_equipment,
  private_booking_slots,
  private_bookings,
  session_registrations,
  sessions,
  court_blocks,
  equipment_items,
  courts,
  venue_settings
RESTART IDENTITY CASCADE;

SELECT setval('booking_ref_seq', 1010, false);

-- 1. Venue Settings
INSERT INTO venue_settings (id, name, initials, location, contact_link, booking_instructions, show_open_play, show_coaching)
VALUES (
  1,
  'Mactan Pickleball Club',
  'MPC',
  'Lapu-Lapu City, Cebu',
  'm.me/mactanpickleballclub',
  'Submit your request and the venue will confirm your schedule.',
  TRUE,
  TRUE
);

-- 2. Four Courts
INSERT INTO courts (id, name, sort_order, mode, open_hour, close_hour, weekday_rate, weekend_rate) VALUES
  (1, 'Court 1', 1, '24_HOURS', 6, 22, 350, 400),
  (2, 'Court 2', 2, '24_HOURS', 6, 22, 400, 500),
  (3, 'Court 3', 3, '24_HOURS', 6, 22, 450, 550),
  (4, 'Court 4', 4, '24_HOURS', 6, 22, 380, 450);

SELECT setval('courts_id_seq', 4, true);

-- 3. Equipment & Extras
INSERT INTO equipment_items (id, name, description, pricing_type, price, stock, is_active, sort_order) VALUES
  (1, 'Rental paddle', 'Carbon-fiber pickleball paddle', 'PER_BOOKING', 80, 6, TRUE, 1),
  (2, 'Ball pack', '3-pack outdoor pickleballs', 'PER_PACK', 150, 12, TRUE, 2),
  (3, 'Training kit with cones and targets', 'Agility cones & target markers', 'PER_HOUR', 150, 1, TRUE, 3),
  (4, 'Ball machine', 'Automatic pickleball launcher', 'PER_HOUR', 300, 1, TRUE, 4);

SELECT setval('equipment_items_id_seq', 4, true);

-- 4. Sample Bookings, Sessions, and Locks relative to Manila tomorrow (+1 day)
DO $$
DECLARE
  v_tomorrow DATE := (NOW() AT TIME ZONE 'Asia/Manila')::date + 1;
  v_day2 DATE := (NOW() AT TIME ZONE 'Asia/Manila')::date + 2;
  v_b1 INTEGER;
  v_b2 INTEGER;
  v_s1 INTEGER;
  v_s2 INTEGER;
  v_s3 INTEGER;
  v_s4 INTEGER;
  v_s5 INTEGER;
  v_c1_rate INTEGER;
  v_c2_rate INTEGER;
BEGIN
  v_c1_rate := CASE WHEN is_weekend_date(v_tomorrow) THEN 400 ELSE 350 END;
  v_c2_rate := CASE WHEN is_weekend_date(v_tomorrow) THEN 500 ELSE 400 END;

  -- Confirmed booking MPC-1001
  INSERT INTO private_bookings (reference, player_name, mobile_number, booking_date, status, source, court_subtotal, equipment_subtotal, total_amount, payment_received, payment_method)
  VALUES ('MPC-1001', 'Carlo Reyes', '09171234567', v_tomorrow, 'CONFIRMED', 'ONLINE', v_c1_rate, 0, v_c1_rate, v_c1_rate, 'GCash')
  RETURNING id INTO v_b1;

  INSERT INTO private_booking_slots (booking_id, court_id, court_name, slot_date, slot_hour, hourly_rate)
  VALUES (v_b1, 1, 'Court 1', v_tomorrow, 8, v_c1_rate);

  INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, booking_id)
  VALUES (1, v_tomorrow, 8, 'PRIVATE_BOOKING', v_b1);

  -- Pending booking MPC-1002
  INSERT INTO private_bookings (reference, player_name, mobile_number, booking_date, status, source, court_subtotal, equipment_subtotal, total_amount)
  VALUES ('MPC-1002', 'Mia Santos', '09182345678', v_tomorrow, 'PENDING', 'ONLINE', v_c2_rate, 80, v_c2_rate + 80)
  RETURNING id INTO v_b2;

  INSERT INTO private_booking_slots (booking_id, court_id, court_name, slot_date, slot_hour, hourly_rate)
  VALUES (v_b2, 2, 'Court 2', v_tomorrow, 9, v_c2_rate);

  INSERT INTO private_booking_equipment (booking_id, equipment_id, equipment_name, pricing_type, unit_price, quantity, line_total)
  VALUES (v_b2, 1, 'Rental paddle', 'PER_BOOKING', 80, 1, 80);

  INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, booking_id)
  VALUES (2, v_tomorrow, 9, 'PRIVATE_BOOKING', v_b2);

  -- Open Play 1: Beginner Open Play (6/8 spots taken)
  INSERT INTO sessions (type, title, description, court_id, session_date, start_hour, end_hour, skill_level, coach_name, fee, capacity)
  VALUES ('OPEN_PLAY', 'Beginner Open Play', 'Friendly rotating doubles for newer players learning scoring and dinks.', 1, v_tomorrow, 17, 19, 'Beginner', NULL, 200, 8)
  RETURNING id INTO v_s1;
  INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, session_id) VALUES
    (1, v_tomorrow, 17, 'SESSION', v_s1),
    (1, v_tomorrow, 18, 'SESSION', v_s1);

  INSERT INTO session_registrations (reference, session_id, player_name, mobile_number, status, quoted_fee) VALUES
    ('MPC-1003', v_s1, 'Liza Cruz', '09170001111', 'CONFIRMED', 200),
    ('MPC-1004', v_s1, 'Paolo Mendoza', '09170001112', 'CONFIRMED', 200),
    ('MPC-1005', v_s1, 'Nina Villanueva', '09170001113', 'PENDING', 200);

  -- Open Play 2: Intermediate Rally Night (FULL: 4/4 for easy waitlist demo)
  INSERT INTO sessions (type, title, description, court_id, session_date, start_hour, end_hour, skill_level, coach_name, fee, capacity)
  VALUES ('OPEN_PLAY', 'Intermediate Rally Night', 'Fast-paced social rotation for players comfortable with third-shot drops.', 2, v_tomorrow, 18, 20, 'Intermediate', NULL, 250, 4)
  RETURNING id INTO v_s2;
  INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, session_id) VALUES
    (2, v_tomorrow, 18, 'SESSION', v_s2),
    (2, v_tomorrow, 19, 'SESSION', v_s2);

  INSERT INTO session_registrations (reference, session_id, player_name, mobile_number, status, quoted_fee) VALUES
    ('MPC-1006', v_s2, 'Rafael Tan', '09170002221', 'CONFIRMED', 250),
    ('MPC-1007', v_s2, 'Denise Lim', '09170002222', 'CONFIRMED', 250),
    ('MPC-1008', v_s2, 'Kenji Bautista', '09170002223', 'CONFIRMED', 250),
    ('MPC-1009', v_s2, 'Trisha Go', '09170002224', 'CONFIRMED', 250);

  -- Open Play 3: Advanced Challenge Court (Day 2)
  INSERT INTO sessions (type, title, description, court_id, session_date, start_hour, end_hour, skill_level, coach_name, fee, capacity)
  VALUES ('OPEN_PLAY', 'Advanced Challenge Court', 'King-of-the-court format for competitive DUPR 3.5+ players.', 3, v_day2, 19, 21, 'Advanced', NULL, 300, 8)
  RETURNING id INTO v_s3;
  INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, session_id) VALUES
    (3, v_day2, 19, 'SESSION', v_s3),
    (3, v_day2, 20, 'SESSION', v_s3);

  -- Coaching 1: Beginner Clinic
  INSERT INTO sessions (type, title, description, court_id, session_date, start_hour, end_hour, skill_level, coach_name, fee, capacity)
  VALUES ('CLINIC', 'Beginner Clinic', 'Grip, serve, return, and kitchen fundamentals with Coach Ana.', 4, v_tomorrow, 9, 11, 'Beginner', 'Coach Ana', 350, 6)
  RETURNING id INTO v_s4;
  INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, session_id) VALUES
    (4, v_tomorrow, 9, 'SESSION', v_s4),
    (4, v_tomorrow, 10, 'SESSION', v_s4);

  -- Coaching 2: Private Lesson (capacity 1)
  INSERT INTO sessions (type, title, description, court_id, session_date, start_hour, end_hour, skill_level, coach_name, fee, capacity)
  VALUES ('PRIVATE_LESSON', 'Private lesson with Coach Marco', '1-on-1 footwork, dinking, and strategy session.', 4, v_tomorrow, 14, 15, 'All', 'Coach Marco', 900, 1)
  RETURNING id INTO v_s5;
  INSERT INTO court_slot_locks (court_id, slot_date, slot_hour, lock_type, session_id) VALUES
    (4, v_tomorrow, 14, 'SESSION', v_s5);
END $$;
