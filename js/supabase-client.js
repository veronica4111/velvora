(function () {
  const config = window.VELVORA_CONFIG;
  const hasConfig = config &&
    config.SUPABASE_URL &&
    config.SUPABASE_KEY &&
    config.SUPABASE_URL !== "PASTE_URL" &&
    config.SUPABASE_KEY !== "PASTE_PUBLISHABLE_KEY";

  if (!hasConfig) {
    console.error("Velvora Supabase is not configured. Set SUPABASE_URL and SUPABASE_KEY in js/config.js.");
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("Velvora Supabase client library failed to load.");
    return;
  }

  window.velvoraDb = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_KEY);
})();
