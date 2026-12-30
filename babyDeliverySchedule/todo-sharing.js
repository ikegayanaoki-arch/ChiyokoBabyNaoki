'use strict';

(() => {
  const host = window.deliveryTodoHost;
  const config = window.NAMING_SHARING_CONFIG;
  const get = id => document.getElementById(id);
  const status = get('todoSharingStatus');
  if (!host || !config?.clientId || !config?.spreadsheetId || typeof DeliveryTodoSheet === 'undefined') {
    status.textContent = '共有設定を読み込めません。ページを再読み込みしてください。';

    return;
  }
  const spreadsheetId = config.spreadsheetId.match(/\/spreadsheets\/d\/([\w-]+)/)?.[1] || config.spreadsheetId;
  const key = 'delivery-todo-shared-v1:' + spreadsheetId;
  let sheet = null, rows = [], pending = [], shared = false, busy = false, timer = null, sending = null;
  let cacheError = false, refreshing = false, revision = 0;
  try {
    const cache = JSON.parse(localStorage.getItem(key) || 'null');
    if (cache && Array.isArray(cache.rows) && Array.isArray(cache.pending)) {
      DeliveryTodoSheet.materialize([...cache.rows, ...cache.pending]);
      rows = cache.rows; pending = cache.pending; shared = true;
    }
  } catch { status.textContent = '共有内容の端末キャッシュを読み込めません。Googleに接続して取得してください。'; }

  const connected = () => Boolean(sheet && sheet.token && Date.now() < sheet.expires);
  const data = () => DeliveryTodoSheet.materialize([...rows, ...pending]);
  function persist() {
    try { localStorage.setItem(key, JSON.stringify({rows, pending})); cacheError = false; }
    catch { cacheError = true; }
  }
  function ui(message) {
    get('todoConnectionRequired').hidden = connected();
    get('todoInlineConnect').disabled = busy || Boolean(sending);
    window.familyGoogleConnection = {
      profile: connected() ? sheet.profile : null,
      connected: connected(), busy: busy || Boolean(sending), user: host.currentUser(),
      connect: () => connectSharing(true),
      selectUser: user => {
        const select = get('todoUser');
        select.value = user === 'C' ? 'C' : 'N';
        select.dispatchEvent(new Event('change', {bubbles:true}));
        ui();
      }
    };
    if (window.dispatchEvent) window.dispatchEvent(new Event('family-google-state'));
    host.setBusy(busy);
    if (message) status.textContent = message;
    else if (sending) status.textContent = '共有シートに保存中…';
    else if (pending.length) status.textContent = `未送信 ${pending.length}件${connected() ? '。保存待ちです。' : '。Googleに接続すると保存します。'}`;
    else if (shared) status.textContent = '';
    else status.textContent = '';
    if (cacheError) status.textContent += ' 端末への一時保存ができません。このページを閉じる前にGoogleへ保存してください。';
  }
  function display() { host.showShared(data()); host.setBusy(busy); }
  function queue(changes, redraw = false) {
    revision++;
    pending.push(...changes);
    persist();
    if (redraw) display();
    ui();
    clearTimeout(timer);
    timer = setTimeout(() => { flush().catch(error => ui(error.message)); }, 900);
  }
  function flush() {
    clearTimeout(timer);
    if (sending) return sending;
    if (!pending.length) return Promise.resolve();
    if (!connected()) { ui(); return Promise.reject(Error('Googleに接続すると未送信の変更を保存します。')); }
    sending = (async () => {
      // Text can still be edited during the request. Only remove operations
      // acknowledged by this batch, then send any newly queued operations.
      while (pending.length) {
        const batch = pending.slice();
        await sheet.append(batch);
        const acknowledged = new Set(batch.map(row => row[0]));
        rows.push(...batch);
        pending = pending.filter(row => !acknowledged.has(row[0]));
        persist();
      }
    })();
    ui();
    sending = sending.finally(() => { sending = null; ui(); });
    return sending;
  }
  async function task(action) {
    if (busy || sending) return;
    busy = true; ui('共有シートと通信中…');
    try { await action(); ui(); }
    catch (error) { ui(error.message); }
    finally { busy = false; ui(status.textContent); }
  }
  function connectSharing(force = false) { return task(async () => {
    const next = new DeliveryTodoSheet(config.clientId, spreadsheetId);
    await next.authorize({force});
    const remote = await next.load();
    sheet = next; rows = remote; shared = true; persist();
    display();
    await flush();
    rows = await sheet.load(); persist(); display();
  }); }
  get('todoInlineConnect').addEventListener('click', () => connectSharing(true));
  function editingTodo() {
    const active = document.activeElement;
    return active && (active.id === 'freeMemo' || active.closest?.('#todoList'));
  }
  async function refreshShared() {
    if (!connected()) { ui(); return; }
    if (busy || sending || refreshing || document.hidden || editingTodo()) return;
    refreshing = true;
    const currentSheet = sheet, currentRevision = revision;
    try {
      await flush();
      const remote = await currentSheet.load();
      // Never replace a draft, or a save made while this read was in flight.
      if (sheet !== currentSheet || busy || editingTodo() || pending.length || revision !== currentRevision) return;
      rows = remote; persist(); display(); ui();
    } catch (error) { ui(error.message); }
    finally { refreshing = false; }
  }
  setInterval(refreshShared, 30000);
  window.addEventListener('focus', refreshShared);
  window.addEventListener('online', refreshShared);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshShared(); });
  window.deliveryTodoSharing = {
    refresh: refreshShared,
    savePending: flush,
    changeTodo(id, fields) {
      queue(Object.entries(fields).map(([field, value]) => DeliveryTodoSheet.operation('todo', id, field, value)));
    },
    addTodo() {
      const id = 'todo:' + crypto.randomUUID();
      queue([
        ...['title', 'status', 'note'].map(field => DeliveryTodoSheet.operation('todo', id, field, field === 'status' ? '未対応' : '')),
        DeliveryTodoSheet.operation('todo', id, 'createdBy', host.currentUser())
      ], true);
      host.focusTodo(id);
    },
    deleteTodo(id) { queue([DeliveryTodoSheet.operation('todo', id, 'deleted', 'true')], true); },
    changeMemo(value) { queue([DeliveryTodoSheet.operation('memo', 'freeMemo', 'text', value)]); }
  };
  window.addEventListener('beforeunload', event => {
    if (pending.length) { event.preventDefault(); event.returnValue = ''; }
  });
  if (shared) display();
  ui(status.textContent);
  const session = new DeliveryTodoSheet(config.clientId, spreadsheetId);
  if (session.token && Date.now() < session.expires) connectSharing();
})();
