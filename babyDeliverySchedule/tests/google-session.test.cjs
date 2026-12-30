const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(process.env.NAMING_SHEETS_SOURCE || path.resolve(__dirname, '../../babyName/sheets.js'), 'utf8');

function page(store = new Map(), {blocked = false, sdk = true} = {}) {
  let prompts = 0;
  const sessionStorage = {
    getItem(key) { if (blocked) throw Error('Storage blocked'); return store.get(key) ?? null; },
    setItem(key, value) { if (blocked) throw Error('Storage blocked'); store.set(key, value); },
    removeItem(key) { if (blocked) throw Error('Storage blocked'); store.delete(key); }
  };
  const context = vm.createContext({console, window: {sessionStorage},
    fetch: async () => ({ok: false, status: 401, json: async () => ({})})});
  if (sdk) {
    context.google = context.window.google = {accounts: {oauth2: {
      hasGrantedAllScopes: () => true,
      initTokenClient(options) {
        return {requestAccessToken(request) {
          assert.equal(request.prompt, 'select_account');
          prompts++;
          options.callback({access_token: 'session-test-token-' + prompts, expires_in: 3600});
        }};
      }
    }}};
  }
  vm.runInContext(source + '\nglobalThis.Sheet = NamingSheet;', context);
  return {Sheet: context.Sheet, store, prompts: () => prompts};
}

test('Google session is reused after a same-tab page navigation without another popup', async () => {
  const first = page();
  const naming = new first.Sheet('same-client', 'same-sheet');
  await naming.authorize();
  assert.equal(first.prompts(), 1);
  // A new JS context models navigation; only tab sessionStorage survives.
  const second = page(first.store, {sdk: false});
  const delivery = new second.Sheet('same-client', 'same-sheet');
  assert.equal(delivery.token, naming.token);
  await delivery.authorize();
  assert.equal(second.prompts(), 0);
});

test('another tab, client or spreadsheet does not inherit this session', async () => {
  const first = page();
  await new first.Sheet('client', 'sheet').authorize();
  assert.equal(new (page().Sheet)('client', 'sheet').token, '');
  const next = page(first.store);
  assert.equal(new next.Sheet('other-client', 'sheet').token, '');
  assert.equal(new next.Sheet('client', 'other-sheet').token, '');
});

test('expired sessions are removed rather than extending Google token lifetime', async () => {
  const first = page();
  const sheet = new first.Sheet('client', 'sheet');
  await sheet.authorize();
  const key = sheet.sessionKey();
  first.store.set(key, JSON.stringify({token: sheet.token, expires: Date.now() - 1}));
  const next = page(first.store);
  const expired = new next.Sheet('client', 'sheet');
  assert.equal(expired.token, '');
  assert.equal(next.store.has(key), false);
  await expired.authorize();
  assert.equal(next.prompts(), 1);
});

test('explicit reconnect still allows account selection', async () => {
  const current = page();
  const sheet = new current.Sheet('client', 'sheet');
  await sheet.authorize();
  await sheet.authorize({force: true});
  assert.equal(current.prompts(), 2);
  assert.equal(sheet.token, 'session-test-token-2');
});

test('401 clears the rejected session for the next page', async () => {
  const current = page();
  const sheet = new current.Sheet('client', 'sheet');
  await sheet.authorize();
  await assert.rejects(sheet.request("'nameList'!A:J"), /再接続/);
  assert.equal(new (page(current.store).Sheet)('client', 'sheet').token, '');
});

test('a delayed 401 from the old token does not delete a newly authorized session', async () => {
  const current = page();
  const old = new current.Sheet('client', 'sheet');
  await old.authorize();
  const fresh = new current.Sheet('client', 'sheet');
  await fresh.authorize({force: true});
  await assert.rejects(old.request("'nameList'!A:J"), /再接続/);
  assert.equal(new (page(current.store).Sheet)('client', 'sheet').token, fresh.token);
});

test('blocked tab storage falls back to the current page without breaking login', async () => {
  const current = page(new Map(), {blocked: true});
  await new current.Sheet('client', 'sheet').authorize();
  const anotherInstance = new current.Sheet('client', 'sheet');
  await anotherInstance.authorize();
  assert.equal(current.prompts(), 1);
});
