const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
function setup(values){const calls=[];const ctx={window:{},fetch:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({values})}}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('sheets.js','utf8')+';globalThis.Sheet=NamingSheet',ctx);const sheet=new ctx.Sheet('client','sheet');sheet.token='test';sheet.expires=Date.now()+60000;return {sheet,calls}}
const header=['id','surname','name','surnameReading','readings','deleted','updatedAt','version'];
test('folds edits and tombstones without removing independent candidates',async()=>{const row=(id,name,deleted='false')=>[id,'山田',name,'やまだ','["はる"]',deleted,'','1'];const {sheet}=setup([header,row('a','春'),row('b','晴'),row('a','春','true'),row('b','陽')]);const rows=await sheet.load();assert.equal(rows.length,1);assert.equal(rows[0].id,'b');assert.equal(rows[0].name,'陽')});
test('appends RAW records instead of overwriting data',async()=>{const {sheet,calls}=setup([]);await sheet.append([{id:'a',surname:'山田',name:'春',reading:'=test'}]);assert.match(calls[0].url,/:append\?valueInputOption=RAW/);assert.ok(decodeURIComponent(calls[0].url).includes("'nameList'!A:I"));assert.equal(calls[0].options.method,'POST');assert.equal(JSON.parse(calls[0].options.body).values[0][4],'["=test"]')});
test('rejects malformed headers and expired sessions',async()=>{const {sheet,calls}=setup([['bad']]);await assert.rejects(()=>sheet.load(),/見出し/);sheet.expires=0;await assert.rejects(()=>sheet.load(),/再接続/);assert.equal(calls.length,1)});
test('rejects malformed readings before replacing the list',async()=>{const {sheet}=setup([header,['a','山田','春','','{}','false','','1']]);await assert.rejects(()=>sheet.load(),/読みデータ/)});

test('accepts Google Sheets automatic boolean and numeric conversion',async()=>{const {sheet}=setup([header,['a','山田','春','','["はる"]','FALSE','',1],['b','山田','晴','','[]',true,'','1']]);const rows=await sheet.load();assert.equal(rows.length,1);assert.equal(rows[0].id,'a')});

test('reads optional notes while keeping old eight-column rows compatible',async()=>{const {sheet}=setup([header,['a','池谷','春','','[]','false','','1','健やかに'],['b','池谷','晴','','[]','false','','1']]);const rows=await sheet.load();assert.equal(rows[0].notes,'健やかに');assert.equal(rows[1].notes,'')});
