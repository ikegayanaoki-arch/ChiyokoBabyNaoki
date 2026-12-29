(() => {
  const base = new URL('../', document.currentScript.src);
  const pages = [
    ['index.html', 'メニューに戻る'],
    ['babyInspection/index.html', '記録'],
    ['babyName/index.html', '名づけ'],
    ['babyDeliverySchedule/index.html', '出産準備'],
    ['salary/parental_leave_payments.html', '給与・育休給付'],
    ['https://calendar.google.com/', 'カレンダー'],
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
          :host { display: block; color: #fff; background: #173e43; font: 14px/1.8 -apple-system, BlinkMacSystemFont, "Hiragino Sans", "Yu Gothic", Meiryo, sans-serif; }
          * { box-sizing: border-box; }
          header { max-width: 1120px; margin: auto; padding: 24px 24px 18px; }
          .brand { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 24px; }
          .profile { text-align: center; }
          .portrait { display: block; width: 100px; height: 100px; object-fit: contain; }
          .updated { margin: 6px 0 0; color: #dbede7; font-size: 10px; line-height: 1.6; }
          .eyebrow { margin: 0 0 8px; color: #c7e2d6; font-size: 10px; letter-spacing: .2em; font-weight: 700; }
          h1 { margin: 0; font-family: "Helvetica Neue", "Arial", "Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", sans-serif; font-size: clamp(26px, 3.8vw, 42px); font-weight: 800; line-height: 1.15; letter-spacing: -.035em; text-wrap: balance; }
          h1 a { color: inherit; text-decoration: none; }
          .intro { margin: 12px 0 0; color: #dbede7; font-size: 12px; }
          .countdown { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border: 1px solid #ffffff60; border-radius: 10px; background: #ffffff10; color: #fff0bd; line-height: 1; font-variant-numeric: tabular-nums; }
          .caption { display: flex; flex-direction: column; gap: 6px; font-size: 11px; color: #fff0bd; text-align: right; white-space: nowrap; }
          .days { font-size: 44px; font-weight: 700; }
          .unit { align-self: flex-end; padding-bottom: 5px; font-size: 14px; }
          nav { grid-column: 1 / -1; min-width: 0; display: flex; justify-content: flex-start; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
          nav a { padding: 6px 14px; border: 1px solid #ffffff30; border-radius: 7px; background: #ffffff18; color: #e9f5f0; font-size: 12px; text-decoration: none; }
          nav a:hover { background: #ffffff30; }
          nav a[aria-current="page"] { background: #e5f4eb; border-color: #e5f4eb; color: #21674e; }
          a:focus-visible { outline: 3px solid #fff0bd; outline-offset: 4px; }
          @media (max-width: 600px) {
            header { padding: 18px 14px 14px; }
            .brand { gap: 10px; }
            .portrait { width: 64px; height: 64px; margin: auto; }
            .profile { width: 70px; }
            .updated { font-size: 9px; }
            h1 { font-size: clamp(18px, 4.5vw, 27px); overflow-wrap: anywhere; }
            .eyebrow { font-size: 8px; letter-spacing: .08em; }
            .intro { font-size: 10px; margin-top: 8px; }
            .countdown { width: 80px; flex-wrap: wrap; justify-content: center; gap: 5px; padding: 10px 4px; }
            .caption { width: 100%; font-size: 9px; text-align: center; }
            .days { font-size: 32px; }
            .unit { font-size: 11px; }
            nav { grid-column: 1 / -1; grid-row: 4; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-top: 12px; }
            .brand-copy { display: contents; }
            .eyebrow, h1, .intro { grid-column: 2; }
            .profile { grid-column: 1; grid-row: 1 / 4; }
            .countdown { grid-column: 3; grid-row: 1 / 4; }
            .brand { row-gap: 0; }
            nav a { padding: 8px 4px; font-size: 11px; white-space: normal; text-align: center; }
          }
        </style>
        <header>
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
            <div class="countdown" role="timer" aria-live="off">
              <span class="caption"><span class="label">出産予定日まで</span><span class="prefix">あと</span></span>
              <strong class="days">—</strong><span class="unit">日</span>
            </div>
          <nav aria-label="各ページへ移動">${pages.map(([path, label]) => {
            const url = new URL(path, base);
            const external = url.origin !== base.origin;
            return `<a href="${url.href}"${external ? ' target="_blank" rel="noopener noreferrer"' : url.pathname === current ? ' aria-current="page"' : ''}>${label}</a>`;
          }).join('')}</nav>
          </div>

        </header>`;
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
      const update = () => {
        const parts = Object.fromEntries(japanDate.formatToParts(new Date()).map(p => [p.type, p.value]));
        const today = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
        const days = Math.round((Date.UTC(2027, 1, 4) - today) / 86400000);
        const label = days > 0 ? '出産予定日まで' : days === 0 ? '今日は出産予定日です' : '出産予定日から';
        const prefix = days < 0 ? '経過' : 'あと';
        root.querySelector('.label').textContent = label;
        root.querySelector('.prefix').textContent = prefix;
        root.querySelector('.days').textContent = Math.abs(days);
        root.querySelector('.countdown').setAttribute('aria-label', `${label} ${prefix}${Math.abs(days)}日`);
      };
      update();
      this.timer = setInterval(update, 60000);
      this.onVisibility = () => { if (!document.hidden) update(); };
      document.addEventListener('visibilitychange', this.onVisibility);
    }
    disconnectedCallback() {
      clearInterval(this.timer);
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
  }
  customElements.define('family-header', FamilyHeader);
})();
