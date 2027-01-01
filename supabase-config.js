const SUPABASE_URL = "https://ighlorkpwppklxdryaak.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "PASTE_YOUR_COPIED_KEY_HERE";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
