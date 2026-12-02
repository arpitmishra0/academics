/* ======================= server (Supabase) =======================
   Empty = demo mode: dummy data kept only on this device.
   Filled = live mode: sign-in and data on the institute's server. Put ONLY the project URL and the publishable
   (anon) key here, never the secret key. loginDomain must match LOGIN_EMAIL_DOMAIN in backend/admin/.env. */
const CONFIG={supabaseUrl:'__SUPABASE_URL__',supabaseKey:'__SUPABASE_KEY__',loginDomain:'students.example.com'};
const LIVE=!!(CONFIG.supabaseUrl&&CONFIG.supabaseKey);
