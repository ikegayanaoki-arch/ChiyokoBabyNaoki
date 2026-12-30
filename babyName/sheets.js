'use strict';
// Append-only records avoid replacing another device's entire candidate list.
class NamingSheet {
  static sessions=new Map();
  constructor(clientId, spreadsheetId) {
    this.clientId=clientId;this.id=spreadsheetId;this.token='';this.expires=0;this.profile=null;
    this.restoreSession();
  }
  sessionKey(){return 'family-google-session-v1:'+this.clientId+':'+this.id}
  restoreSession(){
    const key=this.sessionKey();
    let cached=NamingSheet.sessions.get(key);
    try{cached=JSON.parse(window.sessionStorage.getItem(key)||'null')||cached}catch{}
    if(cached&&typeof cached.token==='string'&&cached.token&&Number.isFinite(cached.expires)&&cached.expires>Date.now()){
      this.token=cached.token;this.expires=cached.expires;this.profile=cached.profile||null;return true;
    }
    if(cached){NamingSheet.sessions.delete(key);try{window.sessionStorage.removeItem(key)}catch{}}
    this.token='';this.expires=0;this.profile=null;return false;
  }
  rememberSession(){
    const cached={token:this.token,expires:this.expires,profile:this.profile};
    NamingSheet.sessions.set(this.sessionKey(),cached);
    try{window.sessionStorage.setItem(this.sessionKey(),JSON.stringify(cached))}catch{}
  }
  clearSession(){
    const key=this.sessionKey(),invalidToken=this.token;
    if(NamingSheet.sessions.get(key)?.token===invalidToken)NamingSheet.sessions.delete(key);
    try{
      const cached=JSON.parse(window.sessionStorage.getItem(key)||'null');
      if(cached?.token===invalidToken)window.sessionStorage.removeItem(key);
    }catch{}
    this.token='';this.expires=0;this.profile=null;
  }
  authorize({force=false}={}) {
    if(!force&&this.restoreSession())return Promise.resolve();
    return new Promise((resolve,reject)=>{
      if(!window.google?.accounts?.oauth2)return reject(Error('Googleの接続機能を読み込めません。通信を確認して再度お試しください。'));
      const client=google.accounts.oauth2.initTokenClient({client_id:this.clientId,scope:'https://www.googleapis.com/auth/spreadsheets openid email profile',
        callback:async r=>{if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,'https://www.googleapis.com/auth/spreadsheets'))return reject(Error('スプレッドシートへのアクセスを許可してください。'));this.token=r.access_token;this.expires=Date.now()+Number(r.expires_in)*1000-30000;this.profile=null;this.rememberSession();await this.loadProfile();resolve()},
        error_callback:()=>reject(Error('Googleへの接続を完了できませんでした。もう一度接続してください。'))});
      client.requestAccessToken({prompt:'select_account'});
    });
  }
  async loadProfile() {
    const token=this.token;
    try {
      const response=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{
        headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)
      });
      if(!response.ok)return;
      const data=await response.json();
      if(this.token!==token||Date.now()>=this.expires)return;
      const picture=typeof data.picture==='string'&&data.picture.startsWith('https://')?data.picture:'';
      this.profile={name:typeof data.name==='string'?data.name:'',email:typeof data.email==='string'?data.email:'',picture};
      this.rememberSession();
    } catch {}
  }
  async request(range,method='GET',body) {
    if(!this.token||Date.now()>=this.expires)throw Error('Googleに再接続してください。');
    let response;
    try {response=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.id}/values/${encodeURIComponent(range)}${method==='POST'?':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS':''}`,{method,headers:{Authorization:'Bearer '+this.token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})})}catch{throw Error('通信できませんでした。更新して保存結果を確認してください。')}
    if(!response.ok){
      if(response.status===401){this.clearSession();throw Error('Googleに再接続してください。')}
      let detail='';try{detail=(await response.json()).error?.message||''}catch{}
      const hint=response.status===403?'シートの編集権限とGoogle Sheets APIの有効化を確認してください。':response.status===404?'スプレッドシートIDを確認してください。':`シートのタブ名「${range.startsWith("'AddedCharacters'")?'AddedCharacters':'nameList'}」を確認してください。`;
      throw Error(`Google Sheets エラー ${response.status}：${hint}${detail?' 詳細：'+detail:''}`);
    }
    return response.json();
  }
  async load() {
    const {values=[]}=await this.request("'nameList'!A:J");
    const header=['id','surname','name','surnameReading','readings','deleted','updatedAt','version'];
    if(!header.every((v,i)=>values[0]?.[i]===v))throw Error('シート「nameList」の1行目に、手順書の見出しを設定してください。');
    const records=new Map();
    for(const row of values.slice(1)){
      if(!row[0])continue;
      const deleted=String(row[5]??'').trim().toLowerCase();
      if(String(row[7]).trim()!=='1'||!row[1]||!row[2]||!['true','false'].includes(deleted))throw Error('シートのデータ形式が一致しません。手順書を確認してください。');
      let readings;try{readings=JSON.parse(row[4]||'[]');if(!Array.isArray(readings)||!readings.every(v=>typeof v==='string'))throw Error()}catch{throw Error('シートの読みデータが不正です。')}
      records.set(row[0],{id:row[0],surname:row[1],name:row[2],surnameReading:row[3]||'',readings,reading:readings.join('・'),notes:row[8]||'',proposedBy:['N','C'].includes(row[9])?row[9]:'',deleted:deleted==='true'});
    }
    return [...records.values()].filter(v=>!v.deleted);
  }
  async loadCharacters() {
    const {values=[]}=await this.request("'AddedCharacters'!A:D");
    if(!['character','strokes','readings','updatedAt'].every((v,i)=>values[0]?.[i]===v))throw Error('シート「AddedCharacters」のA1に見出し character・strokes・readings・updatedAt を設定してください。');
    const records={};
    for(const [index,row] of values.slice(1).entries()){
      if(!row.some(v=>String(v).trim()))continue;
      const character=String(row[0]||'').trim(),strokes=Number(row[1]);
      const readings=String(row[2]||'').split(/[,，、]/).map(v=>v.trim()).filter(Boolean);
      if([...character].length!==1||!/^\p{Script=Han}$/u.test(character)||!Number.isInteger(strokes)||strokes<1||strokes>64||!readings.length)throw Error(`AddedCharacters の${index+2}行目を確認してください。漢字1字・1〜64画・読みが必要です。`);
      records[character]={strokes,readings};
    }
    return records;
  }
  async appendCharacters(characters) {
    const values=Object.entries(characters).map(([character,v])=>[character,v.strokes,v.readings.join(','),new Date().toISOString()]);
    if(values.length)await this.request("'AddedCharacters'!A:D",'POST',{values});
  }
  async append(candidates) {
    if(!candidates.length)return;
    const values=candidates.map(v=>[v.id,v.surname,v.name,v.surnameReading||'',JSON.stringify(v.readings||[v.reading||'']),String(Boolean(v.deleted)),new Date().toISOString(),'1',v.notes||'',v.proposedBy||'']);
    await this.request("'nameList'!A:J",'POST',{values});
  }
}
