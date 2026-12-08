export interface VenueSettings {
  id: number;
  name: string;
  initials: string;
  location: string;
  contact_link: string;
  booking_instructions: string;
  show_open_play: boolean;
  show_coaching: boolean;
}

export interface Court {
  id: number;
  name: string;
  sort_order: number;
  mode: "24_HOURS" | "CUSTOM" | "CLOSED";
  open_hour: number;
  close_hour: number;
  weekday_rate: number;
  weekend_rate: number;
}

export interface EquipmentItem {
  id: number;
  name: string;
  description: string;
  pricing_type: "PER_BOOKING" | "PER_PACK" | "PER_HOUR";
  price: number;
  stock: number;
  remaining_stock?: number;
  is_active: boolean;
  sort_order: number;
}

export type SlotAvailabilityStatus =
  | "AVAILABLE"
  | "PENDING"
  | "BOOKED"
  | "SESSION"
  | "BLOCKED"
  | "CLOSED"
  | "PAST";

export interface SlotCell {
  court_id: number;
  hour: number;
  status: SlotAvailabilityStatus;
  label?: string;
  reference?: string;
  booking_id?: number;
  session_id?: number;
  block_id?: number;
}

export interface SessionItem {
  id: number;
  type: "OPEN_PLAY" | "CLINIC" | "PRIVATE_LESSON";
  title: string;
  description: string;
  court_id: number;
  court_name?: string;
  session_date: string;
  start_hour: number;
  end_hour: number;
  skill_level: "All" | "Beginner" | "Intermediate" | "Advanced";
  coach_name: string | null;
  fee: number;
  capacity: number;
  is_published: boolean;
  active_count: number;
  pending_count: number;
  confirmed_count: number;
  checked_in_count: number;
  waitlisted_count: number;
  spots_remaining: number;
}

export interface SessionRegistration {
  id: number;
  reference: string;
  session_id: number;
  player_name: string;
  mobile_number: string;
  status: "PENDING" | "CONFIRMED" | "CHECKED_IN" | "WAITLISTED" | "DECLINED" | "CANCELLED";
  quoted_fee: number;
  created_at: string;
}

export interface PrivateBookingRecord {
  id: number;
  reference: string;
  player_name: string;
  mobile_number: string;
  booking_date: string;
  status: "PENDING" | "CONFIRMED" | "DECLINED" | "CANCELLED";
  source: "ONLINE" | "WALK_IN" | "MESSENGER";
  court_subtotal: number;
  equipment_subtotal: number;
  total_amount: number;
  payment_received: number;
  payment_method: string | null;
  notes: string | null;
  created_at: string;
  slots: {
    id: number;
    court_id: number;
    court_name: string;
    slot_date: string;
    slot_hour: number;
    hourly_rate: number;
  }[];
  equipment: {
    id: number;
    equipment_id: number;
    equipment_name: string;
    pricing_type: string;
    unit_price: number;
    quantity: number;
    slot_refs: { court_id: number; slot_hour: number }[];
    line_total: number;
  }[];
}
