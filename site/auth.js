(() => {
  'use strict';
  const config = window.MARKET_PULSE_CONFIG || {};
  const configured = Boolean(config.supabaseUrl && config.supabasePublishableKey && window.supabase?.createClient);
  const client = configured ? window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
  }) : null;
  const listeners = new Set();
  let currentUser = null;
  const callbackUrl = () => `${window.location.origin}${window.location.pathname}`;
  const ready = (async () => {
    if (!client) return null;
    const { data, error } = await client.auth.getSession();
    if (error) console.warn('Supabase session could not be loaded:', error.message);
    currentUser = data?.session?.user || null;
    client.auth.onAuthStateChange((event, session) => {
      currentUser = session?.user || null;
      listeners.forEach(callback => { Promise.resolve().then(() => callback(currentUser, event)); });
    });
    return currentUser;
  })();

  const api = {
    configured,
    client,
    ready,
    subscribe(callback) {
      listeners.add(callback);
      ready.then(user => callback(user, 'INITIAL_SESSION'));
      return () => listeners.delete(callback);
    },
    async signUp(email, password) {
      if (!client) return { data: null, error: new Error('Supabase ist noch nicht konfiguriert.') };
      return client.auth.signUp({ email, password, options: { emailRedirectTo: callbackUrl() } });
    },
    async signIn(email, password) {
      if (!client) return { data: null, error: new Error('Supabase ist noch nicht konfiguriert.') };
      return client.auth.signInWithPassword({ email, password });
    },
    async resetPassword(email) {
      if (!client) return { error: new Error('Supabase ist noch nicht konfiguriert.') };
      return client.auth.resetPasswordForEmail(email, { redirectTo: callbackUrl() });
    },
    async updatePassword(password) {
      if (!client) return { error: new Error('Supabase ist noch nicht konfiguriert.') };
      return client.auth.updateUser({ password });
    },
    async signOut() {
      if (!client) return { error: new Error('Supabase ist noch nicht konfiguriert.') };
      return client.auth.signOut();
    }
  };
  window.MarketPulseAuth = api;
})();
