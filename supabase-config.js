const SUPABASE_URL = "https://ighlorkpwppklxdryaak.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_bB6t78huhzkQRBwO9EOoCw_EvJ2SC6F";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
