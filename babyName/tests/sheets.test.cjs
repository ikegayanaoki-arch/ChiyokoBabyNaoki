const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function setup(values){const calls=[];const ctx={window:{},fetch:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({values})}}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('sheets.js','utf8')+';globalThis.Sheet=NamingSheet',ctx);const sheet=new ctx.Sheet('client','sheet');sheet.token='test';sheet.expires=Date.now()+60000;return {sheet,calls}}
const header=['id','surname','name','surnameReading','readings','deleted','updatedAt','version'];
test('folds edits and tombstones without removing independent candidates',async()=>{const row=(id,name,deleted='false')=>[id,'山田',name,'やまだ','["はる"]',deleted,'','1'];const {sheet}=setup([header,row('a','春'),row('b','晴'),row('a','春','true'),row('b','陽')]);const rows=await sheet.load();assert.equal(rows.length,1);assert.equal(rows[0].id,'b');assert.equal(rows[0].name,'陽')});
test('appends RAW records instead of overwriting data',async()=>{const {sheet,calls}=setup([]);await sheet.append([{id:'a',surname:'山田',name:'春',reading:'=test'}]);assert.match(calls[0].url,/:append\?valueInputOption=RAW/);assert.ok(decodeURIComponent(calls[0].url).includes("'nameList'!A:J"));assert.equal(calls[0].options.method,'POST');assert.equal(JSON.parse(calls[0].options.body).values[0][4],'["=test"]')});
test('rejects malformed headers and expired sessions',async()=>{const {sheet,calls}=setup([['bad']]);await assert.rejects(()=>sheet.load(),/見出し/);sheet.expires=0;await assert.rejects(()=>sheet.load(),/再接続/);assert.equal(calls.length,1)});
test('rejects malformed readings before replacing the list',async()=>{const {sheet}=setup([header,['a','山田','春','','{}','false','','1']]);await assert.rejects(()=>sheet.load(),/読みデータ/)});

test('accepts Google Sheets automatic boolean and numeric conversion',async()=>{const {sheet}=setup([header,['a','山田','春','','["はる"]','FALSE','',1],['b','山田','晴','','[]',true,'','1']]);const rows=await sheet.load();assert.equal(rows.length,1);assert.equal(rows[0].id,'a')});

test('reads optional notes while keeping old eight-column rows compatible',async()=>{const {sheet}=setup([header,['a','池谷','春','','[]','false','','1','健やかに'],['b','池谷','晴','','[]','false','','1']]);const rows=await sheet.load();assert.equal(rows[0].notes,'健やかに');assert.equal(rows[1].notes,'')});
test('loads shared characters and adopts the last entry for the same character',async()=>{const {sheet}=setup([['character','strokes','readings','updatedAt'],['凪','6','なぎ',''],['凪',6,'なぎ,な','']]);const rows=await sheet.loadCharacters();assert.equal(rows['凪'].strokes,6);assert.equal(rows['凪'].readings.join(','),'なぎ,な')});
test('rejects invalid shared strokes and missing character headers',async()=>{const {sheet}=setup([['character','strokes','readings','updatedAt'],['凪',0,'なぎ','']]);await assert.rejects(()=>sheet.loadCharacters(),/2行目/);const empty=setup([]).sheet;await assert.rejects(()=>empty.loadCharacters(),/AddedCharacters/)});
test('appends characters as RAW cells to AddedCharacters',async()=>{const {sheet,calls}=setup([]);await sheet.appendCharacters({'凪':{strokes:6,readings:['なぎ','な']}});assert.ok(decodeURIComponent(calls[0].url).includes("'AddedCharacters'!A:D:append"));const row=JSON.parse(calls[0].options.body).values[0];assert.equal(row[0],'凪');assert.equal(row[1],6);assert.equal(row[2],'なぎ,な')});

test('loads proposal owners and preserves candidates without an owner',async()=>{const {sheet}=setup([header,['a','池谷','春','','[]','false','','1','','N'],['b','池谷','晴','','[]','false','','1','','C'],['c','池谷','凪','','[]','false','','1']]);const rows=await sheet.load();assert.equal(rows[0].proposedBy,'N');assert.equal(rows[1].proposedBy,'C');assert.equal(rows[2].proposedBy,'')});
test('preserves proposal owner when appending candidate changes',async()=>{const {sheet,calls}=setup([]);await sheet.append([{id:'a',surname:'池谷',name:'春',proposedBy:'C'}]);assert.equal(JSON.parse(calls[0].options.body).values[0][9],'C')});

test('restores Google profile with its session and clears it on disconnect',async()=>{
  const storage=new Map();
  const ctx={window:{sessionStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)}},AbortSignal,fetch:async()=>({ok:true,json:async()=>({name:'Test Parent',email:'parent@example.test',picture:'https://example.test/avatar.png'})})};
  vm.createContext(ctx);vm.runInContext(fs.readFileSync('sheets.js','utf8')+';globalThis.Sheet=NamingSheet',ctx);
  const sheet=new ctx.Sheet('client','sheet');sheet.token='test';sheet.expires=Date.now()+60000;
  await sheet.loadProfile();
  const restored=new ctx.Sheet('client','sheet');assert.equal(restored.profile.email,'parent@example.test');
  restored.clearSession();assert.equal(restored.profile,null);assert.equal(new ctx.Sheet('client','sheet').profile,null);
});

test('profile fetch failure preserves the usable Sheets session',async()=>{
  const {sheet}=setup([]);
  await sheet.loadProfile();
  assert.equal(sheet.token,'test');assert.equal(sheet.profile,null);
});
