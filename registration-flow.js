/* Registration and email confirmation: never save passwords or auth tokens. */
(function () {
  'use strict';
  if (window.CFARegistrationFlow) return;
  const $ = id => document.getElementById(id);
  const form = $('registerForm'), submit = $('registerSubmitBtn');
  if (!form || !submit) return;
  const tr = (sk, en) => currentLanguage === 'en' ? en : sk;
  const email = () => $('registerEmail').value.trim().toLowerCase();
  const storageKey = 'cfa.registration.pending';
  let pending = null, busy = false, generation = 0, entered = null;
  const another = document.createElement('button');
  another.type = 'button';
  another.className = 'secondary-btn';
  another.hidden = true;
  submit.after(another);
  function save() {
    try {
      if (pending) sessionStorage.setItem(storageKey, JSON.stringify(pending));
      else sessionStorage.removeItem(storageKey);
    } catch (_) {}
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (saved && typeof saved.email === 'string' && saved.email.length < 320 &&
        Number.isFinite(saved.time) && Date.now() - saved.time >= 0 &&
        Date.now() - saved.time < 86400000) pending = saved;
  } catch (_) {}
  const message = (sk, en, kind = 'info') =>
    showMessage('registerMessage', tr(sk, en), kind);
  function recovery() {
    return sessionStorage.getItem('passwordRecoveryPending') === 'true';
  }
  function render() {
    if (pending) {
      submit.type = 'button';
      submit.textContent = busy ? tr('Prihlasujem…', 'Signing in…') :
        tr('E-mail som potvrdil/a – prihlásiť sa', 'I confirmed my email – sign in');
      submit.disabled = busy;
      another.hidden = false;
      another.textContent = tr('Použiť inú e-mailovú adresu', 'Use another email address');
      another.disabled = busy;
      $('registerEmail').value = pending.email;
      $('registerEmail').readOnly = true;
    } else {
      submit.type = 'submit';
      submit.textContent = busy ? tr('Vytváram účet…', 'Creating account…') :
        tr('Vytvoriť účet', 'Create account');
      submit.disabled = busy || !(
        $('cfaTermsAccepted')?.checked && $('cfaPrivacyAcknowledged')?.checked &&
        $('cfaAdultConfirmed')?.checked && !$('cfaTermsAccepted')?.disabled
      );
      $('registerEmail').readOnly = false;
      another.hidden = true;
    }
    form.setAttribute('aria-busy', String(busy));
  }
  function clearPasswords() {
    $('registerPassword').value = '';
    $('registerPassword2').value = '';
  }
  function clearPending() {
    pending = null;
    save();
    render();
  }
  another.onclick = () => {
    if (busy) return;
    generation++;
    clearPasswords();
    clearPending();
    $('registerEmail').focus();
    message('Zadajte adresu pre nový účet.', 'Enter the email address for the new account.');
  };
  async function enter(session, expected, gen) {
    if (!session?.user?.email_confirmed_at || !session.access_token || recovery()) return false;
    const user = session.user;
    if (expected && user.email?.toLowerCase() !== expected) return false;
    if (gen !== generation) return false;
    currentUser = user;
    if (entered === user.id) return true;
    entered = user.id;
    clearPasswords();
    clearPending();
    const loginPassword = $('loginPassword');
    if (loginPassword) loginPassword.value = '';
    window.CFAEmailConfirmationReturn = false;
    const url = new URL(location.href);
    if (url.searchParams.get('cfa-auth') === 'signup') {
      url.searchParams.delete('cfa-auth');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    // Render the account immediately; optional network refreshes must not delay it.
    showAccount();
    Promise.resolve(updateUserButton()).catch(() => {});
    Promise.resolve(refreshCartBadge()).catch(() => {});
    return true;
  }
  function waitForStartup() {
    if (window.CFAStartupComplete !== false) return Promise.resolve();
    return new Promise(resolve => window.addEventListener('cfa-startup-ready', resolve, {once:true}));
  }
  async function signInPending() {
    if (busy || !pending) return;
    const password = $('registerPassword').value;
    if (!password) {
      message('Zadajte heslo vytvoreného účtu a kliknite na prihlásenie.',
        'Enter the password for the account you created, then sign in.');
      $('registerPassword').focus();
      return;
    }
    const expected = pending.email, gen = generation;
    busy = true;
    render();
    try {
      const {data, error} = await supabaseClient.auth.signInWithPassword({email:expected,password});
      if (gen !== generation) return;
      if (error || !data?.session) {
        message('Prihlásenie sa nepodarilo. Najprv potvrďte e-mail a skontrolujte heslo. Účet znova nevytvárajte.',
          'Sign in failed. Confirm your email first and check your password. Do not create the account again.', 'error');
        return;
      }
      await waitForStartup();
      await enter(data.session, expected, gen);
    } catch (_) {
      if (gen === generation) message('Pripojenie sa nepodarilo. Skúste prihlásenie znova.',
        'Connection failed. Try signing in again.', 'error');
    } finally { busy = false; render(); }
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    if (pending) return signInPending();
    if (!window.CFALegal?.validate()) return;
    const password = $('registerPassword').value;
    if (password !== $('registerPassword2').value) {
      message('Heslá sa nezhodujú.', 'Passwords do not match.', 'error');
      return;
    }
    const expected = email(), gen = generation;
    busy = true;
    render();
    try {
      const redirect = new URL('index.html', APP_URL);
      redirect.searchParams.set('cfa-auth', 'signup');
      const {data, error} = await supabaseClient.auth.signUp({
        email:expected, password,
        options:{emailRedirectTo:redirect.href, data:{
          ...window.CFALegal.acceptanceMetadata(), username:$('registerUsername').value.trim()
        }}
      });
      if (gen !== generation) return;
      if (error) {
        showMessage('registerMessage', error.message, 'error');
        return;
      }
      pending = {email:expected,time:Date.now()};
      save();
      if (data?.session) {
        await waitForStartup();
        if (await enter(data.session, expected, gen)) return;
      }
      message('Otvorte potvrdzovací e-mail. Po potvrdení vás odkaz prihlási v prehliadači, kde sa otvorí. Ak sa vrátite sem, použite zelené tlačidlo „E-mail som potvrdil/a – prihlásiť sa“.',
        'Open the confirmation email. The link signs you in in the browser where it opens. If you return here, use the green “I confirmed my email – sign in” button.', 'success');
    } catch (_) {
      if (gen === generation) message('Registráciu sa nepodarilo dokončiť. Skontrolujte pripojenie a skúste znova.',
        'Registration could not be completed. Check your connection and try again.', 'error');
    } finally { busy = false; render(); }
  };
  submit.onclick = event => {
    if (pending) { event.preventDefault(); signInPending(); }
  };
  async function checkReturn(session) {
    if (recovery()) return;
    const callback = window.CFAEmailConfirmationReturn === true;
    const visible = $('registerPage')?.style.display === 'block';
    if (!callback && !(pending && visible)) return;
    const gen = generation, expected = pending?.email || null;
    await waitForStartup();
    if (gen !== generation || recovery()) return;
    try {
      if (!session) {
        const result = await supabaseClient.auth.getSession();
        if (result.error) throw result.error;
        session = result.data?.session;
      }
      if (await enter(session, expected, gen)) return;
      if (callback) {
        window.CFAEmailConfirmationReturn = false;
        showLogin();
        if (pending && $('loginEmail')) $('loginEmail').value = pending.email;
        showMessage('loginMessage', tr(
          'Dokončite prihlásenie e-mailom a heslom svojho účtu. Ak potvrdzovací odkaz vypršal, vyžiadajte nový.',
          'Sign in with your account email and password. If the confirmation link expired, request a new one.'), 'info');
      }
    } catch (_) {
      if (gen === generation && callback) {
        showLogin();
        showMessage('loginMessage', tr('Prihlásenie z odkazu sa nepodarilo. Použite e-mail a heslo svojho účtu.',
          'Sign in from the link failed. Use your account email and password.'), 'error');
      }
    }
  }
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      generation++;
      entered = null;
      clearPasswords();
      clearPending();
    } else if (['SIGNED_IN','INITIAL_SESSION'].includes(event)) {
      setTimeout(() => checkReturn(session), 0);
    }
  });
  window.addEventListener('focus', () => checkReturn());
  document.addEventListener('visibilitychange', () => {if (!document.hidden) checkReturn();});
  form.addEventListener('change', render);
  const oldLanguage = window.setLanguage;
  if (typeof oldLanguage === 'function') window.setLanguage = function () {
    const result = oldLanguage.apply(this, arguments);
    render();
    return result;
  };
  window.CFARegistrationFlow = {refresh:render};
  render();
  setTimeout(() => checkReturn(), 0);
})();
