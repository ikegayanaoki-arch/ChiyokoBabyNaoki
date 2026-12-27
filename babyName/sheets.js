'use strict';
// Append-only records avoid replacing another device's entire candidate list.
class NamingSheet {
  constructor(clientId, spreadsheetId) {
    this.clientId=clientId;this.id=spreadsheetId;this.token='';this.expires=0;
  }
  authorize() {
    return new Promise((resolve,reject)=>{
      if(!window.google?.accounts?.oauth2)return reject(Error('Googleの接続機能を読み込めません。通信を確認して再度お試しください。'));
      const client=google.accounts.oauth2.initTokenClient({client_id:this.clientId,scope:'https://www.googleapis.com/auth/spreadsheets',
        callback:r=>{if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,'https://www.googleapis.com/auth/spreadsheets'))return reject(Error('スプレッドシートへのアクセスを許可してください。'));this.token=r.access_token;this.expires=Date.now()+Number(r.expires_in)*1000-30000;resolve()},
        error_callback:()=>reject(Error('Googleへの接続を完了できませんでした。もう一度接続してください。'))});
      client.requestAccessToken({prompt:'select_account'});
    });
  }
  async request(range,method='GET',body) {
    if(!this.token||Date.now()>=this.expires)throw Error('Googleに再接続してください。');
    let response;
    try {response=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.id}/values/${encodeURIComponent(range)}${method==='POST'?':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS':''}`,{method,headers:{Authorization:'Bearer '+this.token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})})}catch{throw Error('通信できませんでした。更新して保存結果を確認してください。')}
    if(!response.ok){
      if(response.status===401){this.token='';throw Error('Googleに再接続してください。')}
      let detail='';try{detail=(await response.json()).error?.message||''}catch{}
      const hint=response.status===403?'シートの編集権限とGoogle Sheets APIの有効化を確認してください。':response.status===404?'スプレッドシートIDを確認してください。':'シートのタブ名「nameList」を確認してください。';
      throw Error(`Google Sheets エラー ${response.status}：${hint}${detail?' 詳細：'+detail:''}`);
    }
    return response.json();
  }
  async load() {
    const {values=[]}=await this.request("'nameList'!A:I");
    const header=['id','surname','name','surnameReading','readings','deleted','updatedAt','version'];
    if(!header.every((v,i)=>values[0]?.[i]===v))throw Error('シート「nameList」の1行目に、手順書の見出しを設定してください。');
    const records=new Map();
    for(const row of values.slice(1)){
      if(!row[0])continue;
      const deleted=String(row[5]??'').trim().toLowerCase();
      if(String(row[7]).trim()!=='1'||!row[1]||!row[2]||!['true','false'].includes(deleted))throw Error('シートのデータ形式が一致しません。手順書を確認してください。');
      let readings;try{readings=JSON.parse(row[4]||'[]');if(!Array.isArray(readings)||!readings.every(v=>typeof v==='string'))throw Error()}catch{throw Error('シートの読みデータが不正です。')}
      records.set(row[0],{id:row[0],surname:row[1],name:row[2],surnameReading:row[3]||'',readings,reading:readings.join('・'),notes:row[8]||'',deleted:deleted==='true'});
    }
    return [...records.values()].filter(v=>!v.deleted);
  }
  async append(candidates) {
    if(!candidates.length)return;
    const values=candidates.map(v=>[v.id,v.surname,v.name,v.surnameReading||'',JSON.stringify(v.readings||[v.reading||'']),String(Boolean(v.deleted)),new Date().toISOString(),'1',v.notes||'']);
    await this.request("'nameList'!A:I",'POST',{values});
  }
}
