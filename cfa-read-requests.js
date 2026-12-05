/* Coalesce identical in-flight read RPCs only. No cached roles or financial mutations. */
(() => {
  'use strict';
  if (window.CFAReadRequests) return;
  const names = new Set(['cfa_is_owner', 'cfa_can_manage_events', 'cfa_live_payment_info', 'cfa_safety_state']);
  const pending = new Map();
  const original = supabaseClient.rpc.bind(supabaseClient);
  let epoch = 0;
  supabaseClient.rpc = function (name, args, options) {
    if (!names.has(name)) { epoch++; pending.clear(); return original(name, args, options); }
    if (options !== undefined) return original(name, args, options);
    const user = typeof currentUser === 'undefined' ? null : currentUser?.id || null;
    const key = JSON.stringify([epoch, user, name, args || {}]);
    if (pending.has(key)) return pending.get(key);
    const result = Promise.resolve(original(name, args)).finally(() => {
      if (pending.get(key) === result) pending.delete(key);
    });
    pending.set(key, result);
    return result;
  };
  supabaseClient.auth.onAuthStateChange(() => { epoch++; pending.clear(); });
  window.CFAReadRequests = {get inFlight() { return pending.size; }};
})();
