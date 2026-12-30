const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.resolve(__dirname, '../../assets/family-auth.js'), 'utf8');

function page({connected = false, user = 'N', app = null, rejectLogin = false} = {}) {
  const local = new Map([['naming-user-name', JSON.stringify(user)]]);
  const session = {token: connected ? 'shared-tab-token' : '', expires: connected ? Date.now() + 60000 : 0};
  const calls = {auth: 0, signals: 0};
  const context = vm.createContext({
    URL, Event, console, setTimeout, clearTimeout, setInterval: () => 1,
    location: {protocol: 'https:'},
    localStorage: {getItem: key => local.get(key) ?? null, setItem: (key, value) => local.set(key, value)},
    document: {
      currentScript: {src: 'https://example.test/assets/family-auth.js'},
      readyState: 'complete', addEventListener() {}, scripts: []
    },
    addEventListener() {}, dispatchEvent() { calls.signals++; },
    google: {accounts: {oauth2: {}}},
    NAMING_SHARING_CONFIG: {clientId: 'shared-client', spreadsheetId: 'shared-sheet'},
    NamingSheet: class {
      constructor() { this.restoreSession(); }
      restoreSession() {
        this.token = session.expires > Date.now() ? session.token : '';
        this.expires = session.expires;
      }
      async authorize(options) {
        calls.auth++;
        assert.equal(options.force, true);
        if (rejectLogin) throw Error('Googleに接続できませんでした');
        session.token = this.token = 'shared-tab-token';
        session.expires = this.expires = Date.now() + 60000;
      }
    }
  });
  context.window = context;
  if (app) context.familyGoogleConnection = app;
  vm.runInContext(source, context);
  return {context, api: context.familyGoogleAuth, local, session, calls};
}

test('a page without its own Sheets UI restores the shared login and selected user', async () => {
  const current = page({connected: true, user: 'C'});
  await current.api.ready();
  assert.equal(current.api.state.connected, true);
  assert.equal(current.api.state.user, 'C');
  assert.equal(current.api.state.busy, false);
  assert.equal(current.calls.auth, 0);
});

test('the common header can log in on a standalone page', async () => {
  const current = page(); await current.api.ready();
  assert.equal(current.api.state.connected, false);
  await current.api.state.connect();
  assert.equal(current.api.state.connected, true);
  assert.equal(current.calls.auth, 1);
});

test('shared user selection is stored and refresh reflects session expiry', async () => {
  const current = page({connected: true}); await current.api.ready();
  current.api.state.selectUser('C');
  assert.equal(JSON.parse(current.local.get('naming-user-name')), 'C');
  current.session.expires = Date.now() - 1;
  current.api.refresh();
  assert.equal(current.api.state.connected, false);
});

test('page-specific controllers remain authoritative and are not replaced', async () => {
  let reconnects = 0;
  const app = {connected: true, user: 'C', connect: () => { reconnects++; }};
  const current = page({app}); await current.api.ready();
  await current.api.state.connect();
  assert.equal(current.context.familyGoogleConnection, app);
  assert.equal(current.calls.auth, 0);
  assert.equal(reconnects, 1);
});

test('failed login leaves the standalone header disconnected with an error', async () => {
  const current = page({rejectLogin: true}); await current.api.ready();
  await current.api.state.connect();
  assert.equal(current.api.state.connected, false);
  assert.equal(current.api.state.busy, false);
  assert.ok(current.api.state.message.includes('Googleに接続できませんでした'));
});
