const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const sheetSource = fs.readFileSync(path.join(root, 'todo-sheets.js'), 'utf8');
const sharingSource = fs.readFileSync(path.join(root, 'todo-sharing.js'), 'utf8');
const copy = value => JSON.parse(JSON.stringify(value));
const header = ['operationId', 'entity', 'id', 'field', 'value', 'updatedAt', 'version'];

function server(initial = [header]) {
  return {
    values: copy(initial), calls: [], failAfterAppend: false,
    async fetch(url, options) {
      assert.ok(decodeURIComponent(url).includes("'Todo'!A:G"));
      assert.equal(options.headers.Authorization, 'Bearer test-token');
      this.calls.push({url, method: options.method});
      if (options.method === 'PUT') {
        assert.equal(new URL(url).searchParams.get('valueInputOption'), 'RAW');
        this.values = copy(JSON.parse(options.body).values);
      }
      if (options.method === 'POST') {
        assert.equal(new URL(url).searchParams.get('valueInputOption'), 'RAW');
        assert.equal(new URL(url).searchParams.get('insertDataOption'), 'INSERT_ROWS');
        this.values.push(...copy(JSON.parse(options.body).values));
        if (this.failAfterAppend) { this.failAfterAppend = false; throw Error('Response lost'); }
      }
      return {ok: true, json: async () => options.method === 'GET' ? {values: copy(this.values)} : {}};
    }
  };
}

function device(remote, store = new Map()) {
  const nodes = new Map(), timers = new Map();
  let timerId = 0;
  const node = id => {
    if (!nodes.has(id)) nodes.set(id, {textContent: '', disabled: false, handlers: {},
      addEventListener(event, handler) { this.handlers[event] = handler; },
      click() { assert.equal(this.disabled, false, `${id} disabled`); return this.handlers.click(); }
    });
    return nodes.get(id);
  };
  const host = {
    localData: () => copy({todos: [{id: 7, title: '準備', status: '未対応', note: ''}], freeMemo: '相談'}),
    showShared(value) { this.current = copy(value); },
    setBusy(value) { this.busy = value; }, focusTodo(id) { this.focusedId = id; }
  };
  const context = vm.createContext({
    console, URL, AbortController, crypto: webcrypto,
    setTimeout: fn => { timers.set(++timerId, fn); return timerId; },
    clearTimeout: id => timers.delete(id),
    fetch: remote.fetch.bind(remote),
    document: {getElementById: node},
    localStorage: {getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value)},
    NamingSheet: class {
      constructor(clientId, id) { this.clientId = clientId; this.id = id; this.token = ''; this.expires = 0; }
      async authorize() { this.token = 'test-token'; this.expires = Date.now() + 3600000; }
    },
    deliveryTodoHost: host,
    NAMING_SHARING_CONFIG: {clientId: 'test.apps.googleusercontent.com', spreadsheetId: 'same-shared-spreadsheet'},
    addEventListener() {}
  });
  context.window = context;
  vm.runInContext(sheetSource + '\nglobalThis.Sheet = DeliveryTodoSheet;', context);
  vm.runInContext(sharingSource, context);
  return {context, Sheet: context.Sheet, api: context.deliveryTodoSharing, node, host, store,
    connect: () => node('todoConnect').click(),
    refresh: () => node('todoRefresh').click(),
    import: () => node('todoImport').click(),
    save: () => node('todoRetry').click(),
    cached: () => JSON.parse([...store.values()][0])};
}

test('blank Todo sheet gets a header; import is idempotent and includes the memo', async () => {
  const remote = server([]), a = device(remote);
  await a.connect();
  assert.deepEqual(remote.values, [header]);
  assert.equal(a.host.current.todos.length, 0);
  await a.import();
  assert.equal(a.host.current.todos.length, 1);
  assert.equal(a.host.current.freeMemo, '相談');
  const count = remote.values.length;
  await a.import();
  assert.equal(remote.values.length, count);
  assert.equal(a.host.localData().todos[0].id, 7);
});

test('two devices edit different fields without losing either change', async () => {
  const remote = server(), a = device(remote), b = device(remote);
  await a.connect(); await a.import(); await b.connect();
  a.api.changeTodo('legacy:7', {title: '夫の編集'});
  b.api.changeTodo('legacy:7', {status: '準備済み', note: '妻の編集'});
  await a.save(); await b.save(); await a.refresh();
  assert.equal(a.host.current.todos[0].title, '夫の編集');
  assert.equal(a.host.current.todos[0].status, '準備済み');
  assert.equal(a.host.current.todos[0].note, '妻の編集');
  a.api.changeMemo('共有メモ'); await a.save(); await b.refresh();
  assert.equal(b.host.current.freeMemo, '共有メモ');
});

test('a lost append response is safely retried and does not undo a subsequent edit', async () => {
  const remote = server(), a = device(remote), b = device(remote);
  await a.connect(); await a.import(); await b.connect();
  remote.failAfterAppend = true;
  a.api.changeTodo('legacy:7', {title: '一度目'});
  await a.save();
  assert.equal(a.cached().pending.length, 1);
  b.api.changeTodo('legacy:7', {title: '新しい編集'}); await b.save();
  await a.save(); await a.refresh();
  assert.equal(a.cached().pending.length, 0);
  assert.equal(a.host.current.todos[0].title, '新しい編集');
});

test('offline edits survive a page reload and are sent on reconnect', async () => {
  const remote = server(), a = device(remote);
  await a.connect(); await a.import();
  const offline = device(remote, a.store);
  offline.api.changeMemo('未接続で追記');
  assert.equal(offline.cached().pending.length, 1);
  const reopened = device(remote, a.store);
  assert.equal(reopened.host.current.freeMemo, '未接続で追記');
  await reopened.connect();
  assert.equal(reopened.host.current.freeMemo, '未接続で追記');
  assert.equal(reopened.cached().pending.length, 0);
  assert.ok(![...a.store.values()].join('').includes('test-token'));
});

test('deletion is not undone by an old device editing or reimporting the same item', async () => {
  const remote = server(), a = device(remote), b = device(remote);
  await a.connect(); await a.import(); await b.connect();
  a.api.deleteTodo('legacy:7'); await a.save();
  b.api.changeTodo('legacy:7', {title: '古い端末から編集'}); await b.save();
  await a.import();
  assert.equal(a.host.current.todos.length, 0);
  b.api.addTodo(); await b.save(); await a.refresh();
  assert.equal(a.host.current.todos.length, 1);
  assert.ok(a.host.current.todos[0].id.startsWith('todo:'));
});

test('an unrelated or invalid existing header is never overwritten', async () => {
  const remote = server([['unrelated', 'data']]), a = device(remote);
  await a.connect();
  assert.deepEqual(remote.values, [['unrelated', 'data']]);
  assert.ok(a.node('todoSharingStatus').textContent.includes('A1〜G1'));
  assert.ok(remote.calls.every(call => call.method === 'GET'));
});

test('invalid statuses and schema versions fail before writing', async () => {
  const remote = server(), a = device(remote);
  const sheet = new a.Sheet('client', 'sheet'); await sheet.authorize();
  const event = a.Sheet.operation('todo', 'id', 'status', '未知');
  await assert.rejects(sheet.append([event]), /形式/);
  event[4] = '未対応'; event[6] = '2';
  await assert.rejects(sheet.append([event]), /形式/);
  assert.equal(remote.calls.length, 0);
});
