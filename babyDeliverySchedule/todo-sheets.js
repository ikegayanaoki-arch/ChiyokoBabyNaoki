'use strict';

// The authentication settings and Google login are shared with Baby name.
// Each changed field is appended separately so editing different items or fields
// on two devices never replaces the other person's entire list.
class DeliveryTodoSheet extends NamingSheet {
  static header = ['operationId', 'entity', 'id', 'field', 'value', 'updatedAt', 'version'];

  authorize(options) {
    if (window.location?.protocol === 'file:') {
      return Promise.reject(Error('ファイルを直接開くとGoogleに接続できません。python3 dev.pyで起動し、http://localhost:8000/babyDeliverySchedule/ を開いてください。'));
    }
    return super.authorize(options);
  }

  async api(method = 'GET', body) {
    if (!this.token || Date.now() >= this.expires) throw Error('Googleに接続してください。未送信の変更はこの端末に残っています。');
    const range = encodeURIComponent("'Todo'!A:G");
    const suffix = method === 'POST' ? ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS'
      : method === 'PUT' ? '?valueInputOption=RAW' : '';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    let response;
    try {
      response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.id}/values/${range}${suffix}`, {
        method, signal: controller.signal,
        headers: {Authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json'},
        ...(body ? {body: JSON.stringify(body)} : {})
      });
    } catch {
      throw Error('通信できませんでした。未送信の変更は保持しています。接続後に自動で再送します。');
    } finally { clearTimeout(timeout); }
    if (!response.ok) {
      if (response.status === 401) {
        this.clearSession();
        throw Error('Googleの接続期限が切れました。再接続すると未送信の変更も保存します。');
      }
      if (response.status === 403) throw Error('このGoogleアカウントに共有スプレッドシートの編集権限があるか確認してください。');
      if (response.status === 400) throw Error('同じスプレッドシートに「Todo」タブを作り、A1に見出し行を貼り付けてください。');
      if (response.status === 404) throw Error('Baby nameの共有スプレッドシート設定を確認してください。');
      throw Error(`共有シートに接続できませんでした（${response.status}）。変更は端末に残っています。`);
    }
    return response.json();
  }

  async load() {
    const {values = []} = await this.api();
    if (!values.length || !values.some(row => row.some(value => String(value).trim()))) {
      await this.api('PUT', {values: [DeliveryTodoSheet.header]});
      return [];
    }
    if (!DeliveryTodoSheet.header.every((value, index) => values[0]?.[index] === value)) {
      throw Error('TodoタブのA1〜G1を確認してください：' + DeliveryTodoSheet.header.join(' / '));
    }
    const rows = values.slice(1).filter(row => row.some(value => String(value).trim()));
    DeliveryTodoSheet.materialize(rows);
    return rows;
  }

  async append(rows) {
    if (!rows.length) return;
    DeliveryTodoSheet.materialize(rows);
    await this.api('POST', {values: rows});
  }

  static operation(entity, id, field, value) {
    return [crypto.randomUUID(), entity, String(id), field, String(value), new Date().toISOString(), '1'];
  }

  static materialize(rows) {
    const seen = new Set(), todos = new Map();
    let freeMemo = '', hasMemo = false;
    for (const row of rows) {
      const [operationId, entity, rawId, field, value = '', , version] = row.map(value => String(value ?? ''));
      const validTodo = entity === 'todo' && rawId && ['title', 'status', 'note', 'deleted', 'createdBy'].includes(field);
      const validMemo = entity === 'memo' && rawId === 'freeMemo' && field === 'text';
      if (!operationId || version !== '1' || !(validTodo || validMemo)
        || (field === 'status' && !['未対応', '検討中', '対応中', '準備済み'].includes(value))
        || (field === 'deleted' && !['true', 'false'].includes(value))
        || (field === 'createdBy' && !['N', 'C'].includes(value))) {
        throw Error('Todoタブに形式の異なる行があります。見出しやデータを変更していないか確認してください。');
      }
      // A timeout can happen after an append succeeded. Re-sending the same
      // operation ID is safe and does not undo a later edit from another device.
      if (seen.has(operationId)) continue;
      seen.add(operationId);
      if (validMemo) { freeMemo = value; hasMemo = true; continue; }
      if (!todos.has(rawId)) todos.set(rawId, {id: rawId, title: '', status: '未対応', note: '', createdBy: '', deleted: false});
      const todo = todos.get(rawId);
      if (field === 'createdBy' && todo.createdBy) continue;
      todo[field] = field === 'deleted' ? value === 'true' : value;
    }
    return {todos: [...todos.values()].filter(todo => !todo.deleted), freeMemo, hasMemo, ids: [...todos.keys()]};
  }
}
