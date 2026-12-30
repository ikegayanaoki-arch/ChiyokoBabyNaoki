'use strict';

(() => {
  const host = window.deliveryTodoHost;
  const config = window.NAMING_SHARING_CONFIG;
  const get = id => document.getElementById(id);
  const status = get('todoSharingStatus');
  if (!host || !config?.clientId || !config?.spreadsheetId || typeof DeliveryTodoSheet === 'undefined') {
    status.textContent = '共有設定を読み込めません。ページを再読み込みしてください。';
    get('todoConnect').disabled = true;
    return;
  }
  const spreadsheetId = config.spreadsheetId.match(/\/spreadsheets\/d\/([\w-]+)/)?.[1] || config.spreadsheetId;
  const key = 'delivery-todo-shared-v1:' + spreadsheetId;
  let sheet = null, rows = [], pending = [], shared = false, busy = false, timer = null, sending = null;
  let cacheError = false;
  try {
    const cache = JSON.parse(localStorage.getItem(key) || 'null');
    if (cache && Array.isArray(cache.rows) && Array.isArray(cache.pending)) {
      DeliveryTodoSheet.materialize([...cache.rows, ...cache.pending]);
      rows = cache.rows; pending = cache.pending; shared = true;
    }
  } catch { status.textContent = '共有内容の端末キャッシュを読み込めません。Googleに接続して取得してください。'; }

  const connected = () => sheet && sheet.token && Date.now() < sheet.expires;
  const data = () => DeliveryTodoSheet.materialize([...rows, ...pending]);
  function persist() {
    try { localStorage.setItem(key, JSON.stringify({rows, pending})); cacheError = false; }
    catch { cacheError = true; }
  }
  function ui(message) {
    get('todoConnect').disabled = busy || Boolean(sending);
    get('todoConnect').textContent = connected() ? 'Googleに再接続' : 'Googleに接続';
    get('todoRefresh').disabled = busy || Boolean(sending) || !connected();
    get('todoRetry').disabled = busy || Boolean(sending) || !connected() || !pending.length;
    get('todoImport').disabled = busy || Boolean(sending) || !connected();
    host.setBusy(busy);
    get('todoSharingMode').textContent = shared ? '夫婦で共有' : '端末内のTo-Do';
    if (message) status.textContent = message;
    else if (sending) status.textContent = '共有シートに保存中…';
    else if (pending.length) status.textContent = `未送信 ${pending.length}件${connected() ? '。保存待ちです。' : '。Googleに接続すると保存します。'}`;
    else if (shared) status.textContent = connected() ? '共有シートに保存済み。相手の変更は「共有を更新」で取り込めます。' : '前回取得した共有内容です。Googleに接続して最新の内容を取得してください。';
    else status.textContent = 'Googleに接続して、To-Doと自由メモを夫婦で共有できます。';
    if (cacheError) status.textContent += ' 端末への一時保存ができません。このページを閉じる前にGoogleへ保存してください。';
  }
  function display() { host.showShared(data()); host.setBusy(busy); }
  function queue(changes, redraw = false) {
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
  get('todoConnect').addEventListener('click', () => task(async () => {
    const next = new DeliveryTodoSheet(config.clientId, spreadsheetId);
    await next.authorize();
    const remote = await next.load();
    sheet = next; rows = remote; shared = true; persist();
    display();
    await flush();
    rows = await sheet.load(); persist(); display();
  }));
  get('todoRefresh').addEventListener('click', () => task(async () => {
    await flush();
    rows = await sheet.load(); persist(); display();
  }));
  get('todoRetry').addEventListener('click', () => {
    return flush().catch(error => ui(error.message));
  });
  get('todoImport').addEventListener('click', () => task(async () => {
    await flush();
    rows = await sheet.load();
    const current = data(), knownIds = new Set(current.ids), local = host.localData();
    const additions = [];
    for (const todo of local.todos) {
      const id = 'legacy:' + todo.id;
      if (knownIds.has(id)) continue;
      knownIds.add(id);
      for (const field of ['title', 'status', 'note']) additions.push(DeliveryTodoSheet.operation('todo', id, field, todo[field] || (field === 'status' ? '未対応' : '')));
    }
    if (!current.hasMemo && local.freeMemo) additions.push(DeliveryTodoSheet.operation('memo', 'freeMemo', 'text', local.freeMemo));
    queue(additions, true);
    await flush();
    rows = await sheet.load(); persist(); display();
  }));
  window.deliveryTodoSharing = {
    changeTodo(id, fields) {
      queue(Object.entries(fields).map(([field, value]) => DeliveryTodoSheet.operation('todo', id, field, value)));
    },
    addTodo() {
      const id = 'todo:' + crypto.randomUUID();
      queue(['title', 'status', 'note'].map(field => DeliveryTodoSheet.operation('todo', id, field, field === 'status' ? '未対応' : '')), true);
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
})();
