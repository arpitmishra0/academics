// Supabase Edge Function "admin-users": the admin's account actions that need the auth service.
// Deploy: Supabase dashboard -> Edge Functions -> Deploy a new function -> Via Editor -> name "admin-users"
//         -> paste this file -> Deploy. Keep "Verify JWT" ON. Add secret LOGIN_EMAIL_DOMAIN (Edge Functions -> Secrets).
// The service-role key is provided to the function by Supabase itself; it never leaves the server.
//
// Body (JSON), always sent by a signed-in ADMIN from the app:
//   { action: "create", people: [ {login_id, name, role: "student"|"teacher"|"admin",
//                                  batch_id? (students), roll?, attendance?, dob?, password?, classes?: [] } ] }
//   { action: "reset_password", id, password? }      -> returns a temporary password (shown once)
//   { action: "set_active", id, active: true|false } -> deactivate blocks sign-in, keeps all data
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
function tempPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => ALPHABET.charAt(b % ALPHABET.length)).join("");
}
function dobPassword(dob: string): string | null {
  const d = (dob || "").trim();
  let m = d.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return m[3].padStart(2, "0") + m[2].padStart(2, "0") + m[1];
  m = d.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return m[1].padStart(2, "0") + m[2].padStart(2, "0") + m[3];
  return /^\d{8}$/.test(d) ? d : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const domain = Deno.env.get("LOGIN_EMAIL_DOMAIN") ?? "students.example.com";
    const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

    // 1. Who is calling? Must be an active admin.
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: who, error: whoErr } = await db.auth.getUser(jwt);
    if (whoErr || !who?.user) return json({ error: "Please sign in again." }, 401);
    const me = who.user.id;
    const { data: meProf } = await db.from("profiles").select("role, active").eq("id", me).single();
    if (!meProf || meProf.role !== "admin" || !meProf.active) return json({ error: "Only the admin can do this." }, 403);

    const body = await req.json();
    const audit = (action: string, details: unknown) =>
      db.from("audit_log").insert({ actor: me, action, details });

    // 2. Create or update people
    if (body.action === "create") {
      const people = Array.isArray(body.people) ? body.people.slice(0, 1000) : [];
      const results: unknown[] = [];
      for (const p of people) {
        const login = String(p.login_id ?? "").trim().toUpperCase();
        try {
          if (!/^[A-Z0-9_-]{3,30}$/.test(login)) throw new Error("ID must be 3–30 letters, digits, - or _");
          const name = String(p.name ?? "").trim();
          if (!name) throw new Error("Name is missing");
          const role = ["student", "teacher", "admin"].includes(p.role) ? p.role : "student";
          let classId: string | null = p.class_id ?? null;
          const batchId: string | null = p.batch_id ? String(p.batch_id) : null;
          if (batchId) {   // a student's class always follows their batch
            const { data: b } = await db.from("batches").select("class_id").eq("id", batchId).maybeSingle();
            if (!b) throw new Error(`Batch ${batchId} not found`);
            classId = b.class_id;
          }
          if (role === "student" && !classId) throw new Error("Batch is missing");

          const { data: existing } = await db.from("profiles").select("id, role").eq("login_id", login).maybeSingle();
          let id: string, created = false, password: string | null = null;
          if (existing) {
            if (existing.role !== role && (existing.role === "student" || role === "student"))
              throw new Error(`${login} already exists as a ${existing.role}`);
            id = existing.id;
          } else {
            password = role === "student" ? dobPassword(p.dob ?? "") : (p.password || tempPassword());
            if (!password) throw new Error("Date of birth missing or not DD/MM/YYYY");
            const { data: u, error } = await db.auth.admin.createUser({
              email: `${login.toLowerCase()}@${domain}`, password, email_confirm: true,
              user_metadata: { login_id: login, name },
            });
            if (error) throw new Error(error.message);
            id = u.user.id; created = true;
          }
          const { error: pe } = await db.from("profiles").upsert({ id, login_id: login, name, role, active: true });
          if (pe) throw new Error(pe.message);
          if (role === "student") {
            const { data: before } = await db.from("students").select("batch_id").eq("id", id).maybeSingle();
            const row: Record<string, unknown> = {
              id, class_id: classId, roll: p.roll === "" || p.roll == null ? null : Number(p.roll),
              attendance: p.attendance === "" || p.attendance == null ? null : Number(p.attendance),
            };
            if (batchId) row.batch_id = batchId;
            const { error: se } = await db.from("students").upsert(row);
            if (se) throw new Error(se.message);
            if (batchId && before && before.batch_id !== batchId)   // moved by an import: record the promotion
              await db.from("batch_history").insert({ student_id: id, from_batch: before.batch_id, to_batch: batchId, moved_by: me });
          } else if (Array.isArray(p.classes)) {
            await db.from("teacher_classes").delete().eq("teacher_id", id);
            if (p.classes.length) await db.from("teacher_classes").insert(p.classes.map((c: string) => ({ teacher_id: id, class_id: c })));
          }
          // Students' first password is their date of birth (they know it); staff passwords are returned once.
          results.push({ login_id: login, status: created ? "created" : "updated", password: created && role !== "student" ? password : undefined });
        } catch (e) {
          results.push({ login_id: login || "?", status: "error", message: (e as Error).message });
        }
      }
      await audit("create_people", { count: people.length, created: results.filter((r: any) => r.status === "created").length });
      return json({ results });
    }

    const { data: target } = await db.from("profiles").select("id, login_id, role").eq("id", body.id).maybeSingle();
    if (!target) return json({ error: "No such account." }, 404);

    // 3. Reset a password (forces a change at next sign-in)
    if (body.action === "reset_password") {
      const password = body.password && String(body.password).length >= 8 ? String(body.password) : tempPassword();
      const { error } = await db.auth.admin.updateUserById(target.id, { password });
      if (error) return json({ error: error.message }, 400);
      await db.from("profiles").update({ must_change_password: true }).eq("id", target.id);
      await audit("reset_password", { login_id: target.login_id });
      return json({ login_id: target.login_id, password });
    }

    // 4. Deactivate / activate (data is kept; a deactivated account cannot sign in)
    if (body.action === "set_active") {
      if (target.id === me) return json({ error: "You cannot deactivate your own account." }, 400);
      const active = !!body.active;
      const { error } = await db.auth.admin.updateUserById(target.id, { ban_duration: active ? "none" : "876000h" });
      if (error) return json({ error: error.message }, 400);
      await db.from("profiles").update({ active }).eq("id", target.id);
      await audit(active ? "activate" : "deactivate", { login_id: target.login_id });
      return json({ login_id: target.login_id, active });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    return json({ error: (e as Error).message || "Server error" }, 500);
  }
});
