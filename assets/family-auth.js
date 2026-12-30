(() => {
  if (window.familyGoogleAuth) return;
  const base = new URL('../', document.currentScript.src);
  const scriptLoads = new Map();
  let sheet = null, initializing = null;
  const readUser = () => {
    try { return JSON.parse(localStorage.getItem('naming-user-name')) === 'C' ? 'C' : 'N'; }
    catch { return 'N'; }
  };
  const state = {
    connected: false, busy: true, user: readUser(), profile: null, message: '',
    connect, selectUser(user) {
      state.user = user === 'C' ? 'C' : 'N';
      try { localStorage.setItem('naming-user-name', JSON.stringify(state.user)); } catch {}
      publish();
    }
  };
  function publish() {
    if (!window.familyGoogleConnection) window.dispatchEvent(new Event('family-google-state'));
  }
  function loadScript(url, ready) {
    if (ready()) return Promise.resolve();
    const source = new URL(url, base).href;
    if (scriptLoads.has(source)) return scriptLoads.get(source);
    const promise = new Promise((resolve, reject) => {
      let script = [...document.scripts].find(element => {
        if (!element.src) return false;
        const existing = new URL(element.src);
        const requested = new URL(source);
        return existing.origin === requested.origin && existing.pathname === requested.pathname;
      });
      const timer = setTimeout(() => reject(Error('Google接続機能を読み込めません。通信を確認し、ページを再読み込みしてください。')), 15000);
      const loaded = () => {
        clearTimeout(timer);
        if (ready()) resolve();
        else reject(Error('Google接続の設定を読み込めません。ページを再読み込みしてください。'));
      };
      const failed = () => { clearTimeout(timer); reject(Error('Google接続機能を読み込めません。通信を確認してください。')); };
      if (script) {
        script.addEventListener('load', loaded, {once:true});
        script.addEventListener('error', failed, {once:true});
      } else {
        script = document.createElement('script');
        script.src = source;
        script.addEventListener('load', loaded, {once:true});
        script.addEventListener('error', failed, {once:true});
        document.head.append(script);
      }
    });
    scriptLoads.set(source, promise);
    return promise;
  }
  function refresh() {
    if (window.familyGoogleConnection) return;
    state.user = readUser();
    if (sheet) {
      sheet.restoreSession();
      state.connected = Boolean(sheet.token && Date.now() < sheet.expires);
      state.profile = state.connected ? sheet.profile || null : null;
    }
    publish();
  }
  function initialize() {
    if (initializing) return initializing;
    if (window.familyGoogleConnection) { state.busy = false; return Promise.resolve(); }
    state.busy = true; publish();
    initializing = (async () => {
      try {
        await Promise.all([
          loadScript('babyName/sharing-config.js?v=20261230-common-auth-1', () => Boolean(window.NAMING_SHARING_CONFIG)),
          loadScript('babyName/sheets.js?v=20261230-account-profile-1', () => typeof NamingSheet !== 'undefined')
        ]);
        const config = window.NAMING_SHARING_CONFIG;
        const id = String(config?.spreadsheetId || '').match(/\/spreadsheets\/d\/([\w-]+)/)?.[1] || config?.spreadsheetId;
        if (!config?.clientId || !id) throw Error('Google接続の共通設定を確認してください。');
        sheet = new NamingSheet(config.clientId, id);
        refresh();
        await loadScript('https://accounts.google.com/gsi/client', () => Boolean(window.google?.accounts?.oauth2));
        state.message = '';
      } catch (error) { state.message = error.message; }
      finally { state.busy = false; refresh(); }
    })();
    return initializing;
  }
  async function connect() {
    if (state.busy) return;
    if (window.familyGoogleConnection) return window.familyGoogleConnection.connect();
    if (location.protocol === 'file:') {
      state.message = 'Google接続は公開サイトから行ってください。'; publish(); return;
    }
    await initialize();
    if (!sheet) return;
    state.busy = true; state.message = ''; publish();
    try { await sheet.authorize({force:true}); }
    catch (error) { state.message = error.message; }
    finally { state.busy = false; refresh(); }
  }
  window.familyGoogleAuth = {state, ready: initialize, refresh};
  publish();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once:true});
  else initialize();
  setInterval(refresh, 30000);
  window.addEventListener('focus', refresh);
  window.addEventListener('storage', event => { if (event.key === 'naming-user-name') refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
