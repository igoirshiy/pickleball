import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  loadEnvLocal();

  const dbUrl = process.env.DATABASE_URL;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const staffEmail = process.env.STAFF_DEMO_EMAIL || "staff@mactanpickleball.ph";
  const staffPassword = process.env.STAFF_DEMO_PASSWORD || "MactanStaff2026!";

  if (!dbUrl) {
    throw new Error("DATABASE_URL is not set in .env.local");
  }

  console.log("1/3 Connecting to Supabase PostgreSQL...");
  const client = new pg.Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  try {
    const migrationSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/migrations/001_initial_schema.sql"),
      "utf8"
    );
    console.log("2/3 Running 001_initial_schema.sql...");
    await client.query(migrationSql);

    const seedSql = fs.readFileSync(
      path.resolve(process.cwd(), "supabase/seed.sql"),
      "utf8"
    );
    console.log("2/3 Running seed.sql...");
    await client.query(seedSql);
  } finally {
    await client.end();
  }

  if (supabaseUrl && serviceKey) {
    console.log(`3/3 Ensuring staff user (${staffEmail}) exists...`);
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await supabase.auth.admin.createUser({
      email: staffEmail,
      password: staffPassword,
      email_confirm: true,
    });
    if (error && !error.message.toLowerCase().includes("already")) {
      throw error;
    }
    console.log(`Staff login ready: ${staffEmail} / ${staffPassword}`);
  }

  console.log("Database setup complete!");
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
