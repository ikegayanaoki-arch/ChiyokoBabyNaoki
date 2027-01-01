(() => {
  const base = new URL('../', document.currentScript.src);
  if (!window.familyGoogleAuth && !document.querySelector('script[data-family-google-auth]')) {
    const auth = document.createElement('script');
    auth.src = new URL('assets/family-auth.js?v=20261230-account-profile-1', base).href;
    auth.dataset.familyGoogleAuth = '';
    document.head.append(auth);
  }
  const pages = [
    ['index.html', 'メニューに戻る'],
    ['babyInspection/index.html', '記録'],
    ['babyName/index.html', '名づけ'],
    ['babyDeliverySchedule/index.html', '出産準備'],
    ['salary/parental_leave_payments.html', '給与'],
    ['babyStats/index.html', '出生統計'],
    ['calendar/index.html', 'カレンダー'],
  ];
  const japanDate = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: 'numeric', day: 'numeric',
  });
  class FamilyHeader extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return;
      const root = this.attachShadow({ mode: 'open' });
      const current = location.pathname.endsWith('/') ? location.pathname + 'index.html' : location.pathname;
      root.innerHTML = `
        <style>
          :host { display: block; position: relative; z-index: 101; color: #fff; background: #173e43; font: 14px/1.8 -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Yu Gothic", Meiryo, sans-serif; }
          * { box-sizing: border-box; }
          header { position:relative;max-width: 1120px; margin: auto; padding: 64px 24px 18px; }
          [hidden] { display:none!important; }
          .account-bar { position:absolute;top:22px;right:24px;z-index:20;display:flex;align-items:center;justify-content:flex-end;gap:8px;margin:0;height:28px; }
          .account-controls { position:absolute;right:0;top:calc(100% + 8px);display:flex;flex-direction:column;align-items:stretch;gap:8px;width:300px;max-width:calc(100vw - 28px);padding:12px;border:1px solid #b9ccc4;border-radius:10px;background:#fff;box-shadow:0 6px 22px #112e3430; }
          .account-controls select,.account-controls button,.account-user { font:inherit;font-size:13px;line-height:1.5;padding:7px 12px;min-height:36px;border:1px solid #ffffff60;border-radius:7px;background:#fff;color:#285851; }
          .account-controls select[data-user="N"],.account-user[data-user="N"] { background:#edf5ff;color:#24568a;border-color:#6b9bcb; }
          .account-controls select[data-user="C"],.account-user[data-user="C"] { background:#fff0f2;color:#a03b48;border-color:#cf7f8b; }
          .account-user { font-weight:700;cursor:pointer;border-radius:100px;min-height:28px;padding:3px 10px;font-size:12px; }
          .google-account { display:grid;place-items:center;width:32px;height:32px;padding:0;border:2px solid #ffffff80;border-radius:50%;background:#e5f4eb;color:#285851;font:700 16px/1 sans-serif;cursor:pointer;overflow:hidden; }
          .google-account img { width:100%;height:100%;object-fit:cover; }
          .google-account:focus-visible,.account-user:focus-visible { outline:3px solid #fff0bd;outline-offset:3px; }
          .account-profile { text-align:center;color:#285851;overflow-wrap:anywhere;padding:8px 0; }
          .account-profile strong { display:block;font-size:16px; }
          .account-email,.account-profile-note { margin:4px 0;font-size:12px;line-height:1.5; }
          .account-close { align-self:flex-end; }
          .account-role-label { color:#285851;font-size:12px; }

          .account-controls button { cursor:pointer; }
          .account-controls button:disabled,.account-controls select:disabled { opacity:.6;cursor:wait; }
          .account-error { margin:0;color:#942e2a;font-size:12px;line-height:1.5;overflow-wrap:anywhere; }
          .account-status { position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap; }
          .brand-copy { min-width:0; }
          .brand h1 { max-width:100%;overflow-wrap:anywhere; }
          .brand { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 24px; }
          .profile { text-align: center; }
          .portrait { display: block; width: 100px; height: 100px; object-fit: contain; }
          .updated { margin: 6px 0 0; color: #dbede7; font-size: 10px; line-height: 1.6; }
          .eyebrow { margin: 0 0 8px; color: #c7e2d6; font-size: 10px; letter-spacing: .2em; font-weight: 700; }
          h1 { margin: 0; font-family: "Helvetica Neue", "Arial", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", sans-serif; font-size: clamp(26px, 3.8vw, 42px); font-weight: 800; line-height: 1.15; letter-spacing: -.035em; text-wrap: balance; }
          h1 a { color: inherit; text-decoration: none; }
          .intro { margin: 12px 0 0; color: #dbede7; font-size: 12px; }
          .countdown { display:block;position:relative;margin:0;padding:0;border:1px solid #ffffff60;border-radius:10px;background:#ffffff10;color:#fff0bd;font:inherit;line-height:1;font-variant-numeric:tabular-nums;cursor:pointer;perspective:700px; }
          .countdown-inner { display:block;position:relative;transform-style:preserve-3d;transition:transform .55s ease; }
          .countdown[data-view="weeks"] .countdown-inner { transform:rotateY(180deg); }
          .countdown-face { display:flex;align-items:center;gap:8px;padding:12px 14px;backface-visibility:hidden;-webkit-backface-visibility:hidden; }
          .countdown-back { position:absolute;inset:0;transform:rotateY(180deg);flex-direction:row;justify-content:center;gap:8px;padding:6px; }
          .week-caption { display:flex;flex-direction:column;gap:6px;flex-shrink:0;font-size:11px;line-height:1.4;text-align:right; }
          .day-value { display:inline-flex;align-items:baseline;gap:3px;white-space:nowrap; }
          .week-value { display:inline-flex;align-items:baseline;justify-content:center;gap:3px;white-space:nowrap; }
          .weeks { font-size:44px;font-weight:700; }
          .week-remainder { font-size:24px;font-weight:700; }
          .week-unit { font-size:13px; }
          .countdown:focus-visible { outline:3px solid #fff0bd;outline-offset:4px; }
          @media(prefers-reduced-motion:reduce) { .countdown-inner { transition:none; } }
          .caption { display: flex; flex-direction: column; gap: 6px; font-size: 11px; color: #fff0bd; text-align: right; white-space: nowrap; }
          .days { font-size: 44px; font-weight: 700; }
          .unit { align-self: flex-end; padding-bottom: 5px; font-size: 14px; }
          nav { min-width: 0; display: flex; justify-content: flex-start; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
          nav a { padding: 6px 14px; border: 1px solid #ffffff30; border-radius: 7px; background: #ffffff18; color: #e9f5f0; font-size: 12px; text-decoration: none; }
          nav a:hover { background: #ffffff30; }
          nav a[aria-current="page"] { background: #e5f4eb; border-color: #e5f4eb; color: #21674e; }
          a:focus-visible { outline: 3px solid #fff0bd; outline-offset: 4px; }
          @media (max-width: 600px) {
            header { padding: 56px 14px 14px; }
            .account-bar { top:12px;right:14px; }
            .countdown { align-self:end; }
            .brand { gap: 10px; }
            .portrait { width: 64px; height: 64px; margin: auto; }
            .profile { width: 70px; }
            .updated { font-size: 9px; }
            h1 { font-size: clamp(18px, 4.5vw, 27px); overflow-wrap: anywhere; }
            .eyebrow { font-size: 8px; letter-spacing: .08em; }
            .intro { font-size: 10px; margin-top: 8px; }
            .countdown { width:80px; }
            .countdown-face { flex-direction:column;justify-content:center;gap:5px;padding:10px 3px; }
            .countdown-front { flex-wrap:nowrap; }
            .countdown-back { flex-wrap:nowrap; }
            .caption,.week-caption { display:flex;flex-direction:column;justify-content:center;width:100%;min-height:24px;gap:6px;font-size:9px;line-height:1;text-align:center;white-space:nowrap; }
            .days,.weeks { font-size:32px;font-weight:700; }
            .day-value,.week-value { display:inline-flex;align-items:baseline;justify-content:center;gap:1px;white-space:nowrap;line-height:1; }
            .week-remainder { font-size:18px; }
            .unit,.week-unit { align-self:auto;padding:0;font-size:9px; }
            nav { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 12px; }
            .brand-copy { display: contents; }
            .eyebrow, h1, .intro { grid-column: 2; }
            .profile { grid-column: 1; grid-row: 1 / 4; }
            .countdown { grid-column: 3; grid-row: 1 / 4; }
            .brand { row-gap: 0; }
            nav a { padding: 8px 4px; font-size: 11px; white-space: normal; text-align: center; }
          }
        </style>
        <header>
          <div class="account-bar" hidden aria-label="Googleアカウント">
            <div class="account-controls" id="account-panel" role="region" aria-label="Googleアカウント情報" hidden>
              <button class="account-close" type="button" aria-label="アカウント情報を閉じる">閉じる</button>
              <div class="account-profile" hidden><strong class="account-display-name"></strong><p class="account-email"></p><p class="account-profile-note"></p></div>
              <label class="account-role-label" for="account-role">このサイトでのユーザー</label>
              <select id="account-role" class="account-select" aria-label="ユーザー名"><option value="N">Papa</option><option value="C">Mama</option></select>
              <button class="account-login" type="button">Googleに接続</button>
              <p class="account-error" role="alert" hidden></p>
            </div>
            <button class="account-user" type="button" hidden title="ユーザー・Google接続を切り替え" aria-expanded="false"></button>
            <button class="google-account" type="button" hidden aria-label="Googleアカウント情報を表示" aria-controls="account-panel" aria-expanded="false"><span class="account-initial" aria-hidden="true">G</span><img class="account-avatar" alt="" referrerpolicy="no-referrer" hidden></button>
            <span class="account-status" role="status" aria-live="polite"></span>
          </div>
          <div class="brand">
            <div class="profile">
              <img class="portrait" src="${new URL('kamura-family-icon.png', base).href}" alt="直樹と智陽子の家族アイコン" width="100" height="100">
              <p class="updated">最終更新日<br><time></time></p>
            </div>
            <div class="brand-copy">
              <p class="eyebrow">OUR FAMILY NOTEBOOK</p>
              <h1><a href="${new URL('index.html', base).href}">Chiyoko&amp;Naoki Baby Delivery Journey</a></h1>
              <p class="intro">Chiyoko&Naoki Babyを迎えるまでの記録とこれからの準備のための忘備録</p>

            </div>
            <button class="countdown" type="button" data-view="days" aria-pressed="false" aria-label="出産予定日までの日数。クリックして妊娠週数に切り替え">
              <span class="countdown-inner">
                <span class="countdown-face countdown-front" aria-hidden="false"><span class="caption"><span class="label">出産予定日まで</span><span class="prefix">あと</span></span><span class="day-value"><strong class="days">—</strong><span class="unit">日</span></span></span>
                <span class="countdown-face countdown-back" aria-hidden="true"><span class="week-caption"><span>現在の</span><span>妊娠週数</span></span><span class="week-value"><strong class="weeks">—</strong><span class="week-unit">週</span><strong class="week-remainder">—</strong><span class="week-unit">日</span></span></span>
              </span>
            </button>
          </div>
          <nav aria-label="各ページへ移動">${pages.map(([path, label]) => {
            const url = new URL(path, base);
            const external = url.origin !== base.origin;
            return `<a href="${url.href}"${external ? ' target="_blank" rel="noopener noreferrer"' : url.pathname === current ? ' aria-current="page"' : ''}>${label}</a>`;
          }).join('')}</nav>
        </header>`;
      this.renderGoogleConnection = () => {
        const state = window.familyGoogleConnection || window.familyGoogleAuth?.state || {connected:false,busy:true,user:'N'};
        const bar = root.querySelector('.account-bar');
        bar.hidden = false;
        if (this.accountWasBusy && !state.busy && state.connected) this.accountEditing = false;
        this.accountWasBusy = state.busy;
        const user = state.user === 'C' ? 'C' : 'N';
        const editing = Boolean(this.accountEditing);
        const controls = root.querySelector('.account-controls');
        const select = root.querySelector('.account-select');
        const login = root.querySelector('.account-login');
        const name = root.querySelector('.account-user');
        controls.hidden = !editing;
        select.value = user;select.dataset.user = user;select.disabled = Boolean(state.busy);
        login.disabled = Boolean(state.busy);login.textContent = state.connected ? 'Googleに再接続' : 'Googleに接続';
        name.hidden = false;name.dataset.user = state.connected ? user : '';name.textContent = state.connected ? (user === 'C' ? 'Mama' : 'Papa') : 'Googleに接続';
        name.title = state.connected ? 'ユーザー・Google接続を切り替え' : 'ユーザーを選んでGoogleに接続';
        name.setAttribute('aria-expanded',String(Boolean(this.accountEditing)));
        const avatarButton = root.querySelector('.google-account');
        avatarButton.hidden = !state.connected;
        avatarButton.setAttribute('aria-expanded',String(editing));
        const profile = state.connected ? state.profile : null;
        avatarButton.title = profile?.email ? `Googleアカウント: ${profile.email}` : 'Googleアカウント情報を表示';
        const avatar = root.querySelector('.account-avatar');
        const picture = typeof profile?.picture === 'string' && profile.picture.startsWith('https://') ? profile.picture : '';
        if (picture && avatar.getAttribute('src') !== picture) { avatar.hidden = false; avatar.src = picture; }
        if (!picture) { avatar.hidden = true; avatar.removeAttribute('src'); }
        root.querySelector('.account-initial').hidden = !avatar.hidden;
        root.querySelector('.account-initial').textContent = Array.from(profile?.name || profile?.email || 'G')[0].toUpperCase();
        root.querySelector('.account-profile').hidden = !state.connected;
        root.querySelector('.account-display-name').textContent = profile?.name || 'Googleアカウント';
        root.querySelector('.account-email').textContent = profile?.email || '';
        root.querySelector('.account-profile-note').textContent = profile ? '接続済み' : 'プロフィールを表示するにはGoogleに再接続してください。';
        root.querySelector('.account-status').textContent = state.busy ? '接続中…' : '';
        const error=root.querySelector('.account-error');error.textContent=state.message||'';error.hidden=!state.message;
      };
      root.querySelector('.account-select').addEventListener('change', event => {
        (window.familyGoogleConnection || window.familyGoogleAuth?.state)?.selectUser?.(event.target.value);
      });
      root.querySelector('.account-login').addEventListener('click', () => (window.familyGoogleConnection || window.familyGoogleAuth?.state)?.connect?.());
      root.querySelector('.account-user').addEventListener('click', () => {
        this.accountEditing = !this.accountEditing;this.renderGoogleConnection();
      });
      root.querySelector('.account-avatar').addEventListener('error', () => {
        root.querySelector('.account-avatar').hidden = true;
        root.querySelector('.account-initial').hidden = false;
      });
      const closeAccount = (focus = false) => {
        this.accountEditing = false;this.renderGoogleConnection();
        if (focus) (root.querySelector('.google-account').hidden ? root.querySelector('.account-user') : root.querySelector('.google-account')).focus();
      };
      root.querySelector('.google-account').addEventListener('click', () => {
        this.accountEditing = !this.accountEditing;this.renderGoogleConnection();
        if (this.accountEditing) root.querySelector('.account-close').focus();
      });
      root.querySelector('.account-close').addEventListener('click', () => closeAccount(true));
      root.addEventListener('keydown', event => {
        if (event.key === 'Escape' && this.accountEditing) { event.preventDefault();closeAccount(true); }
      });
      this.onAccountOutside = event => {
        if (this.accountEditing && !event.composedPath().includes(root.querySelector('.account-bar'))) closeAccount();
      };
      document.addEventListener('click', this.onAccountOutside);
      window.addEventListener('family-google-state', this.renderGoogleConnection);
      this.renderGoogleConnection();
      const time = root.querySelector('time');
      const showUpdated = (value) => {
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return;
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).formatToParts(date).map(part => [part.type, part.value]));
        time.dateTime = date.toISOString();
        time.textContent = `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute} JST`;
      };
      showUpdated(document.lastModified);
      fetch(new URL('assets/last-updated.json', base), { cache: 'no-store' })
        .then(response => {
          if (!response.ok) throw new Error('Timestamp unavailable');
          return response.json();
        })
        .then(data => showUpdated(data.updated))
        .catch(() => {});
      const countdown = root.querySelector('.countdown');
      this.showWeeks = false;
      let daysDescription = '', weeksDescription = '';
      const showCountdownView = () => {
        countdown.dataset.view = this.showWeeks ? 'weeks' : 'days';
        countdown.setAttribute('aria-pressed',String(this.showWeeks));
        root.querySelector('.countdown-front').setAttribute('aria-hidden',String(this.showWeeks));
        root.querySelector('.countdown-back').setAttribute('aria-hidden',String(!this.showWeeks));
        countdown.setAttribute('aria-label',this.showWeeks ? weeksDescription+'。予定日までの日数に切り替え' : daysDescription+'。妊娠週数に切り替え');
        countdown.title = '予定日2027年2月4日を40週0日として計算。クリックで表示を切り替え';
      };
      countdown.addEventListener('click',() => { this.showWeeks = !this.showWeeks;showCountdownView(); });
      const update = () => {
        const parts = Object.fromEntries(japanDate.formatToParts(new Date()).map(p => [p.type, p.value]));
        const today = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
        const days = Math.round((Date.UTC(2027, 1, 4) - today) / 86400000);
        const label = days > 0 ? '出産予定日まで' : days === 0 ? '今日は出産予定日です' : '出産予定日から';
        const prefix = days < 0 ? '経過' : 'あと';
        root.querySelector('.label').textContent = label;
        root.querySelector('.prefix').textContent = prefix;
        root.querySelector('.days').textContent = Math.abs(days);
        daysDescription = `${label} ${prefix}${Math.abs(days)}日`;
        const gestationalDays = 280 - days;
        const weeks = gestationalDays >= 0 ? Math.floor(gestationalDays / 7) : null;
        const remainder = gestationalDays >= 0 ? gestationalDays % 7 : null;
        root.querySelector('.weeks').textContent = weeks === null ? '—' : String(weeks);
        root.querySelector('.week-remainder').textContent = remainder === null ? '—' : String(remainder);
        weeksDescription = weeks === null ? '妊娠週数は予定日の280日前から表示します' : `妊娠${weeks}週${remainder}日`;
        showCountdownView();
      };
      update();
      this.timer = setInterval(update, 60000);
      this.onVisibility = () => { if (!document.hidden) update(); };
      document.addEventListener('visibilitychange', this.onVisibility);
    }
    disconnectedCallback() {
      clearInterval(this.timer);
      document.removeEventListener('click', this.onAccountOutside);
      document.removeEventListener('visibilitychange', this.onVisibility);
      window.removeEventListener('family-google-state', this.renderGoogleConnection);
    }
  }
  customElements.define('family-header', FamilyHeader);
})();
