'use strict';
const $ = id => document.getElementById(id);
const initialGokakuGuide = $('result').firstElementChild.cloneNode(true);
function showGokakuGuide(){$('result').replaceChildren(initialGokakuGuide.cloneNode(true));syncMissingCharacters()}
const GOKAKU_ORDER = ['天格','人格','地格','外格','総格'];
const normalize = s => s.normalize('NFC').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).trim();
const clean = s => s.replace(/[\s　]/gu,'');
function read(key,fallback){try{return JSON.parse(localStorage.getItem('naming-'+key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem('naming-'+key,JSON.stringify(value));return true}catch{$('error').textContent='ブラウザの保存領域を使えません。保存は反映されません。';return false}}
function selectedUser(){return $('user-name').value==='C'?'C':'N'}
function userLabel(user){return ({N:'Papa',C:'Mama'})[user]||user||'未設定'}
const savedUserName=read('user-name','N');
$('user-name').value=['N','C'].includes(savedUserName)?savedUserName:'N';
$('user-name').onchange=()=>{save('user-name',selectedUser());renderBookmarks()};
const imageFortunes = Object.fromEntries(FORTUNE_DATABASE.records.map(r=>[r.strokes,r]));
const imageSource = FORTUNE_DATABASE.source.file + '「' + FORTUNE_DATABASE.source.heading + '」';
const savedFortuneTable = read('fortune-table-v2', null);
let custom=read('custom',{}), fortunes=savedFortuneTable?.records || imageFortunes, source=savedFortuneTable?.source || imageSource, bookmarks=read('bookmarks',[]);
function fortuneFor(num){
  if(num===0)return {symbol:'',rating:'対象外',description:'0画は判定表の対象外です。'};
  return fortunes[num] || {symbol:'',rating:'未収録',description: num>60 && source===imageSource ? '提供画像には61画以上の記載がありません。' : '採用中の吉凶表に記載がありません。'};
}
function fortuneView(num){
  const f=fortuneFor(num), box=element('div',undefined,'fortune');
  box.dataset.symbol=f.symbol;
  box.append(element('span',`${f.symbol} ${f.rating}`.trim(),'fortune-rating'),element('p',f.description,'fortune-description'));
  return box;
}
function syncFortuneEditor(){
  $('fortune-source').value=source;
  $('fortune-table').value=Object.entries(fortunes).map(([n,v])=>[n,v.symbol,v.rating,v.description].join(',')).join('\n');
  renderFortuneDatabase();
}
function renderFortuneDatabase(){
  const root=$('fortune-database');root.replaceChildren();
  for(const [num,f] of Object.entries(fortunes)){
    const card=element('div',undefined,'fortune-record');
    card.append(element('strong',num+'画'),fortuneView(Number(num)));root.append(card);
  }
  $('active-fortune-source').textContent='使用中：'+source+'（'+Object.keys(fortunes).length+'件）';
}
let sharedCharacters={};
const dictionary=()=>({...KANJI_DATA,...custom,...sharedCharacters});
function calculateGokaku(s,n){const sum=a=>a.reduce((x,y)=>x+y,0),is=s.length===1?1:0,inn=n.length===1?1:0;const g=sum(s)+sum(n),p=s[s.length-1]+n[0];return {天格:sum(s)+is,人格:p,地格:sum(n)+inn,外格:g-p+is+inn,総格:g}}
function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el}
let selectedNameCharacters=[];
function search(){
  const length=Number($('name-length').value),reading=normalize($('reading').value),dict=dictionary();
  $('second-stroke-field').hidden=length!==2;
  const root=$('characters');root.replaceChildren();root.style.setProperty('--character-slots',length);
  const summaries=[];
  for(let index=0;index<length;index++){
    const stroke=$(index===0?'strokes':'strokes-second').value;
    const results=Object.entries(dict).filter(([c,d])=>d.strokes<=30&&(!stroke||d.strokes===Number(stroke))&&(!reading||d.readings.some(r=>$('prefix').checked?normalize(r).startsWith(reading):normalize(r)===reading))).sort((a,b)=>a[1].strokes-b[1].strokes||a[0].localeCompare(b[0],'ja'));
    const slot=element('section',undefined,'character-slot'),heading=element('h3',`${index+1}文字目`),selection=element('p',selectedNameCharacters[index]?'選択中：'+selectedNameCharacters[index]:'未選択','slot-selection'),list=element('div',undefined,'slot-characters');
    summaries.push(`${index+1}文字目：${results.length}字`);
    slot.append(heading,selection,list);
    if(!results.length)list.append(element('p','該当する漢字はありません。','hint'));
    for(const [c,d] of results){
      const button=element('button',undefined,'character');button.type='button';
      const category=d.impression||KANJI_DATA[c]?.impression,impression=['boy','girl'].includes(category)?category:'both';
      const label={boy:'男の子寄り',girl:'女の子寄り',both:'どちらも'}[impression];
      button.dataset.impression=impression;button.title=`${c} ${d.strokes}画：${d.readings.join('・')}`;
      button.append(element('strong',c),element('span',d.strokes+'画'),element('span',d.readings.join('・')));
      button.setAttribute('aria-label',`${index+1}文字目に${c} ${d.strokes}画 ${label}を選択`);
      button.onclick=()=>{
        selectedNameCharacters[index]=c;selection.textContent='選択中：'+c;
        for(const item of list.querySelectorAll('button'))item.setAttribute('aria-pressed',String(item===button));
        if(Array.from({length},(_,i)=>selectedNameCharacters[i]).every(Boolean)){
          $('given').value=selectedNameCharacters.slice(0,length).join('');render();
        }else{
          $('given').value='';showGokakuGuide();$('error').textContent='残りの文字を選んでください。';
        }
      };
      button.setAttribute('aria-pressed',String(selectedNameCharacters[index]===c));list.append(button);
    }
    root.append(slot);
  }
  $('search-status').textContent=summaries.join(' ／ ')+'。各一覧から漢字を選んでください。';
}
function syncMissingCharacters(){
  const dict=dictionary(),missing=[...new Set([...clean($('surname').value),...clean($('given').value)].filter(c=>!dict[c]))];
  $('missing-character-registration').hidden=!missing.length;
  if(missing.length&&!missing.includes($('custom-char').value)){
    $('custom-char').value=missing[0];$('custom-strokes').value='';$('custom-readings').value='';$('custom-status').textContent='';
  }
}
function current(){const surname=clean($('surname').value),name=clean($('given').value);if(!surname||!name)throw Error('苗字と名前を入力してください。');const dict=dictionary(),missing=[...new Set([...surname,...name].filter(c=>!dict[c]))];if(missing.length)throw Error(`画数が未登録の文字：${missing.join('・')}。「名前を組み立てる」パネル下部で確認済みの画数を登録してください。`);const s=[...surname].map(c=>dict[c].strokes),n=[...name].map(c=>dict[c].strokes);return {surname,surnameReading:$('surname-reading').value.trim(),name,reading:$('name-reading').value.trim(),notes:$('name-notes').value.trim(),proposedBy:selectedUser(),s,n,values:calculateGokaku(s,n)}}
function render(){syncMissingCharacters();try{const v=current();$('error').textContent='';const root=element('div',undefined,'result-content');$('result').replaceChildren(root);root.append(element('div',v.surname+' '+v.name,'fullname'),element('p',v.reading));const tiles=element('dl',undefined,'tiles');tiles.setAttribute('aria-label','五格の一覧');const fs=v.s.length===1?1:0,fn=v.n.length===1?1:0;const sums={天格:v.s.join(' + ')+(fs?' + 1（仮数）':''),人格:`${v.s.at(-1)} + ${v.n[0]}`,地格:v.n.join(' + ')+(fn?' + 1（仮数）':''),外格:`${v.values.総格} − ${v.values.人格}`+((fs+fn)?` + ${fs+fn}（仮数）`:''),総格:[...v.s,...v.n].join(' + ')};for(const label of GOKAKU_ORDER){const num=v.values[label];const tile=element('div',undefined,'tile');const detail=element('dd',undefined,'grid-detail'),count=element('div',undefined,'grid-count');count.append(element('b',String(num)),element('span','画'));detail.append(count,fortuneView(num),element('small','計算：'+sums[label]));tile.append(element('dt',label),detail);tiles.append(tile)}root.append(tiles,element('p',[...v.surname].map((c,i)=>`${c} ${v.s[i]}画`).join(' ／ ')+' ｜ '+[...v.name].map((c,i)=>`${c} ${v.n[i]}画`).join(' ／ '),'breakdown'));return v}catch(e){$('error').textContent=e.message;showGokakuGuide();return null}}
function candidateReadings(candidate){
  const values=candidate.readings||[candidate.reading||''];
  return [...new Set(values.flatMap(value=>value.split(/[,，、・\n]+/)).map(value=>value.trim()).filter(Boolean))];
}
function renderBookmarks(){
  for(const id of ['user-panel','user-name','bookmarks-panel'])$(id).dataset.user=selectedUser();
  $('bookmarks-panel').querySelector('h2').textContent=`${userLabel(selectedUser())}が保存した名前候補の編集`;
  renderSavedGokaku();$('export-bookmarks').disabled=bookmarks.length===0;
  const root=$('bookmarks');root.replaceChildren();
  if(!bookmarks.some(v=>v.proposedBy===selectedUser()))return;
  bookmarks.forEach((v,i)=>{
    if(v.proposedBy!==selectedUser())return;
    const row=element('div',undefined,'saved'),info=element('div',undefined,'saved-info');
    row.dataset.user=v.proposedBy;
    info.append(element('strong',v.surname+' '+v.name),element('p',[v.surnameReading,candidateReadings(v).join('・')].filter(Boolean).join(' ')));
    if(v.notes)info.append(element('p',v.notes,'candidate-notes'));
    const open=element('button','表示','secondary');
    open.onclick=()=>{$('surname').value=v.surname;$('surname-reading').value=v.surnameReading||'';$('given').value=v.name;$('name-reading').value=candidateReadings(v).join('・');$('name-notes').value=v.notes||'';selectedNameCharacters=[...v.name];if(selectedNameCharacters.length<=2)$('name-length').value=String(selectedNameCharacters.length);search();render();refreshCombinations()};
    const edit=element('button','編集','secondary'),editor=element('form',undefined,'reading-editor');editor.hidden=true;
    const surnameLabel=element('label','苗字の読み'),surnameInput=element('input');surnameInput.value=v.surnameReading||'';surnameLabel.append(surnameInput);
    const readingLabel=element('label','名前の読み（1行に1つ）'),readingInput=element('textarea');readingInput.rows=3;readingInput.value=candidateReadings(v).join('\n');readingLabel.append(readingInput);
    const notesLabel=element('label','意味・思い（任意）'),notesInput=element('textarea');notesInput.rows=3;notesInput.value=v.notes||'';notesLabel.append(notesInput);
    const actions=element('div',undefined,'actions'),submit=element('button','変更を保存'),cancel=element('button','キャンセル','secondary');submit.type='submit';cancel.type='button';
    actions.append(submit,cancel);const status=element('p',undefined,'error');status.setAttribute('role','status');editor.append(surnameLabel,readingLabel,notesLabel,actions,status);
    edit.onclick=()=>{editor.hidden=!editor.hidden;if(!editor.hidden)readingInput.focus()};
    cancel.onclick=()=>{surnameInput.value=v.surnameReading||'';readingInput.value=candidateReadings(v).join('\n');notesInput.value=v.notes||'';editor.hidden=true;status.textContent=''};
    editor.onsubmit=async event=>{
      event.preventDefault();const readings=candidateReadings({reading:readingInput.value});
      const updated={...v,notes:notesInput.value.trim(),surnameReading:surnameInput.value.trim(),readings,reading:readings.join('・')};
      const next=bookmarks.map((item,index)=>index===i?updated:item);
      try{await persistCandidate(updated,next)}catch(e){status.textContent=e.message}
    };
    const remove=element('button','削除','secondary');remove.onclick=async()=>{try{await persistCandidate({...v,deleted:true},bookmarks.filter((_,index)=>index!==i))}catch(e){$('sharing-status').textContent=e.message}};
    const buttons=element('div',undefined,'actions');buttons.append(open,edit,remove);info.append(editor);row.append(info,buttons);root.append(row);
  });
}
let selectedCertificateKey = null;
const certificateKey = candidate => candidate.id || JSON.stringify([candidate.surname,candidate.name,candidate.reading,candidate.proposedBy]);
function selectedCertificate(){return bookmarks.find(candidate=>certificateKey(candidate)===selectedCertificateKey)}
function updateCertificateSelection(){
  const selected = selectedCertificate();
  if (!selected) selectedCertificateKey = null;
  $('certificate-selection-count').hidden = true;
  $('certificate-selection-count').textContent = '';
}
$('open-certificates').onclick=()=>{
  const selected=selectedCertificate();
  if(!selected){
    $('certificate-selection-count').textContent = '名前を選択してください';
    $('certificate-selection-count').hidden = false;
    return;
  }
  const candidate={surname:selected.surname,name:selected.name,reading:candidateReadings(selected).join('・'),message:selected.notes||''};
  const url=new URL('certificate.html?v=20270102-15',document.baseURI);
  url.hash=encodeURIComponent(JSON.stringify(candidate));
  // Open synchronously in the click handler so Safari retains the user gesture.
  window.open(url.href,'_blank','popup=yes,width=1180,height=900,scrollbars=yes,resizable=yes,noopener');
};
let savedGokakuSort={key:null,direction:1};
function savedGokakuRows(){
  const dict=dictionary();
  const rows=bookmarks.map(candidate=>{
    const missing=[...new Set([...candidate.surname,...candidate.name].filter(c=>!dict[c]))];
    const values=missing.length?null:calculateGokaku([...candidate.surname].map(c=>dict[c].strokes),[...candidate.name].map(c=>dict[c].strokes));
    return {candidate,missing,values};
  });
  const {key,direction}=savedGokakuSort;
  if(!key)return rows;
  const value=row=>key==='名前'?row.candidate.surname+' '+row.candidate.name:key==='意味'?row.candidate.notes||'':key==='提案者'?userLabel(row.candidate.proposedBy):row.values?.[key];
  return rows.sort((a,b)=>{
    const av=value(a),bv=value(b);
    if(av==null||bv==null)return av==null?(bv==null?0:1):-1;
    return direction*(typeof av==='number'?av-bv:av.localeCompare(bv,'ja',{numeric:true}));
  });
}
function renderSavedGokaku(){
  updateCertificateSelection();
  $('export-names-pdf').disabled=bookmarks.length===0;
  const root=$('saved-gokaku');root.replaceChildren();
  if(!bookmarks.length)return;
  const table=element('table'),head=element('thead'),header=element('tr');
  for(const title of ['名前','意味','提案者',...GOKAKU_ORDER]){
    const cell=element('th'),active=savedGokakuSort.key===title;
    cell.scope='col';cell.setAttribute('aria-sort',active?(savedGokakuSort.direction===1?'ascending':'descending'):'none');
    const button=element('button',undefined,'saved-sort');button.type='button';
    const indicator=element('span',active?(savedGokakuSort.direction===1?'▲':'▼'):'↕','sort-indicator');indicator.setAttribute('aria-hidden','true');
    button.append(document.createTextNode(title),indicator);
    button.setAttribute('aria-label',title+'で'+(active&&savedGokakuSort.direction===1?'降順':'昇順')+'に並べ替え');
    button.onclick=()=>{
      savedGokakuSort={key:title,direction:active?-savedGokakuSort.direction:1};
      renderSavedGokaku();
      root.querySelectorAll('.saved-sort')[['名前','意味','提案者',...GOKAKU_ORDER].indexOf(title)].focus({preventScroll:true});
    };
    cell.append(button);header.append(cell);
  }
  head.append(header);table.append(head);
  const body=element('tbody');
  for(const {candidate,missing,values} of savedGokakuRows()){
    const row=element('tr'),name=element('th');name.scope='row';
    row.dataset.user=candidate.proposedBy;
    const selectionLabel=element('label',undefined,'certificate-select');
    const selection=element('input');selection.type='radio';selection.name='certificate-candidate';selection.checked=selectedCertificateKey===certificateKey(candidate);
    selection.setAttribute('aria-label',candidate.surname+' '+candidate.name+'の命名証書を選択');
    selection.onchange=()=>{if(selection.checked)selectedCertificateKey=certificateKey(candidate);updateCertificateSelection()};
    selectionLabel.append(selection,element('span','命名証書'));name.append(selectionLabel);
    name.append(element('strong',candidate.surname+' '+candidate.name),element('small',[candidate.surnameReading,candidateReadings(candidate).join('・')].filter(Boolean).join(' ')));
    const proposer=element('td'),badge=element('span',userLabel(candidate.proposedBy),'proposer-badge');
    if(['N','C'].includes(candidate.proposedBy))badge.dataset.user=candidate.proposedBy;
    proposer.append(badge);row.append(name,element('td',candidate.notes||'','candidate-meaning'),proposer);
    if(missing.length){const cell=element('td','画数が未登録：'+missing.join('・'));cell.colSpan=GOKAKU_ORDER.length;row.append(cell)}
    else{
      for(const label of GOKAKU_ORDER){
        const num=values[label],f=fortuneFor(num),cell=element('td');
        cell.append(element('span',`${num}画 `));
        const mark=element('span',f.symbol||f.rating,'fortune-symbol');
        mark.dataset.symbol=f.symbol||'';
        mark.setAttribute('aria-label',f.symbol?`${f.symbol} ${f.rating}`:f.rating);
        mark.title=f.rating;
        cell.append(mark);row.append(cell);
      }
    }
    body.append(row);
  }
  table.append(body);root.append(table);
}
function bookmarksCsv(rows){
  const cell=value=>{
    let text=String(value??'');
    if(/^[\s\uFEFF]*[=+@-]/u.test(text))text="'"+text;
    return '"'+text.replace(/"/g,'""')+'"';
  };
  return '\uFEFF'+[['苗字','名前','苗字の読み','名前の読み','意味・思い','提案者'],...rows.map(v=>[v.surname,v.name,v.surnameReading,candidateReadings(v).join('・'),v.notes||'',v.proposedBy||''])].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
$('export-bookmarks').onclick=()=>{
  if(!bookmarks.length)return;
  const url=URL.createObjectURL(new Blob([bookmarksCsv(bookmarks)],{type:'text/csv;charset=utf-8;'}));
  const link=element('a');link.href=url;link.download='保存した名前候補.csv';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
// Enumerate ordered stroke counts using the same five-grid rules as individual names.
function findLuckyCombinations(s, length, allowed=['◎','○']){
  const good = num => allowed.includes(fortuneFor(num).symbol);
  const surnameSum = s.reduce((a,b)=>a+b,0);
  if(!good(surnameSum+(s.length===1?1:0)))return [];
  const maxTotal = Math.max(0,...Object.keys(fortunes).map(Number).filter(good));
  const results=[];
  function visit(n,total){
    if(n.length===length){
      const values=calculateGokaku(s,n);
      if(Object.values(values).every(good))results.push({strokes:n,values});
      return;
    }
    const remaining=length-n.length-1;
    const maxStroke=Math.min(30,maxTotal-surnameSum-total-remaining);
    for(let stroke=1;stroke<=maxStroke;stroke++){
      if(!n.length&&!good(s.at(-1)+stroke))continue;
      visit([...n,stroke],total+stroke);
    }
  }
  visit([],0);
  return results;
}
let combinationResults=[], combinationPage=0;
function renderCombinationPage(){
  const root=$('combination-results'),pages=$('combination-pages');
  root.replaceChildren();pages.replaceChildren();
  if(!combinationResults.length)return;
  const size=100,table=element('table'),head=element('thead'),header=element('tr');
  for(const title of ['名前の画数（先頭から）',...GOKAKU_ORDER]){
    const cell=element('th',title);cell.scope='col';header.append(cell);
  }
  head.append(header);table.append(head);
  const body=element('tbody');
  for(const item of combinationResults.slice(combinationPage*size,(combinationPage+1)*size)){
    const row=element('tr'),choice=element('button',item.strokes.map(n=>n+'画').join('・'),'secondary');choice.type='button';choice.title='この画数で漢字を探す';choice.onclick=()=>{$('strokes').value=String(item.strokes[0]);if(item.strokes.length===2)$('strokes-second').value=String(item.strokes[1]);search()};const strokeCell=element('td');strokeCell.append(choice);row.append(strokeCell);
    for(const label of GOKAKU_ORDER){const num=item.values[label];row.append(element('td',`${num}画 ${fortuneFor(num).symbol}`));}
    body.append(row);
  }
  table.append(body);root.append(table);
  const count=Math.ceil(combinationResults.length/size);
  if(count>1){
    const prev=element('button','前へ','secondary'),next=element('button','次へ','secondary');
    prev.type=next.type='button';prev.disabled=combinationPage===0;next.disabled=combinationPage===count-1;
    prev.onclick=()=>{combinationPage--;renderCombinationPage()};next.onclick=()=>{combinationPage++;renderCombinationPage()};
    pages.append(prev,element('span',`${combinationPage+1} / ${count}ページ（全${combinationResults.length}件）`),next);
  }
}
function refreshCombinations(){
  syncMissingCharacters();
  combinationResults=[];combinationPage=0;renderCombinationPage();
  const status=$('combination-status'),surname=clean($('surname').value);
  if(!surname){status.textContent='苗字を入力すると、条件に合う画数の組み合わせを表示します。';return}
  const dict=dictionary(),missing=[...new Set([...surname].filter(c=>!dict[c]))];
  if(missing.length){status.textContent=`画数が未登録の文字：${missing.join('・')}。「名前を組み立てる」パネル下部で確認済みの画数を登録してください。`;return}
  const strokes=[...surname].map(c=>dict[c].strokes),ten=strokes.reduce((a,b)=>a+b,0)+(strokes.length===1?1:0),fortune=fortuneFor(ten);
  const allowed=$('fortune-filter').value==='excellent'?['◎']:['◎','○'];
  const condition=allowed.length===1?'◎のみ':'◎または○';
  if(!allowed.includes(fortune.symbol)){
    status.textContent=`「${surname}」の天格は${ten}画（${fortune.symbol||fortune.rating}）です。天格は苗字で決まるため、五格すべてが${condition}になる組み合わせはありません。`;return;
  }
  combinationResults=findLuckyCombinations(strokes,Number($('name-length').value),allowed);
  status.textContent=`「${surname}」の天格：${ten}画 ${fortune.symbol}。五格すべて${condition}、名前${$('name-length').value}文字の組み合わせは${combinationResults.length}件です。`+(combinationResults.length?'':'指定した文字数・画数の範囲では、条件に合う組み合わせはありません。');
  renderCombinationPage();
}
$('fortune-filter').onchange=refreshCombinations;
$('name-length').onchange=()=>{selectedNameCharacters=[...clean($('given').value)].slice(0,Number($('name-length').value));refreshCombinations();search()};
$('strokes').onchange=search;
$('strokes-second').onchange=search;
$('surname').value=read('surname','池谷')||'池谷';
$('surname-reading').value=read('surname-reading','いけがや')||'いけがや';
syncFortuneEditor();
$('surname-form').onsubmit=e=>{e.preventDefault();const val=clean($('surname').value);if(!val)return;$('surname').value=val;const reading=$('surname-reading').value.trim();$('surname-reading').value=reading;const surnameSaved=save('surname',val),readingSaved=save('surname-reading',reading);if(surnameSaved&&readingSaved)$('saved-status').textContent='苗字「'+val+'」'+(reading?'（'+reading+'）':'')+'を保存しました。';refreshCombinations();if($('given').value)render()};
$('surname-reading').oninput=()=>{$('saved-status').textContent='保存ボタンで苗字と読み仮名を登録してください。'};
$('search-form').onsubmit=e=>{e.preventDefault();search()};$('calculate').onclick=render;$('given').oninput=()=>{selectedNameCharacters=[...clean($('given').value)];search();if($('given').value)render();else{showGokakuGuide();$('error').textContent=''}};$('surname').oninput=()=>{$('saved-status').textContent='保存ボタンで苗字を登録してください。';refreshCombinations();if($('given').value)render()};$('name-reading').oninput=()=>{if($('given').value)render()};$('clear').onclick=()=>{selectedNameCharacters=[];search();$('given').value='';$('name-reading').value='';$('name-notes').value='';showGokakuGuide();$('error').textContent=''};
$('bookmark').onclick=async()=>{const v=render();if(!v)return;try{if(sharedMode&&(!sharedSheet||Date.now()>=sharedSheet.expires))await connectSharing()}catch(e){$('error').textContent=e.message;return}if(bookmarks.some(b=>b.surname===v.surname&&b.name===v.name&&b.reading===v.reading&&(b.surnameReading||'')===v.surnameReading&&(b.notes||'')===v.notes&&b.proposedBy===v.proposedBy))return;const candidate={id:crypto.randomUUID(),surname:v.surname,surnameReading:v.surnameReading,name:v.name,reading:v.reading,notes:v.notes,proposedBy:v.proposedBy,readings:candidateReadings(v)};try{await persistCandidate(candidate,[...bookmarks,candidate])}catch(e){$('error').textContent=e.message}};
$('save-table').onclick=()=>{
  const next={};
  for(const line of $('fortune-table').value.split('\n').filter(x=>x.trim())){
    const parts=line.split(/[,，]/).map(x=>x.trim()), [n,symbol,rating,...descriptionParts]=parts;
    const description=descriptionParts.join('、');
    if(parts.length<4||!/^\d+$/.test(n)||+n<1||+n>999||!['◎','○','△'].includes(symbol)||!rating||!description){$('table-status').textContent='「画数,記号（◎・○・△）,判定,説明」の形式で入力してください。';return}
    if(next[+n]){$('table-status').textContent='同じ画数が重複しています。';return}
    next[+n]={strokes:+n,symbol,rating,description,keywords:description.split('・')};
  }
  if(!Object.keys(next).length||!$('fortune-source').value.trim()){$('table-status').textContent='判定表と出典を入力してください。';return}
  fortunes=next;source=$('fortune-source').value.trim();
  const ok=save('fortune-table-v2',{records:fortunes,source});
  $('table-status').textContent=ok?'記号・判定・説明を保存しました。':'保存できませんでした。';
  renderFortuneDatabase();renderSavedGokaku();refreshCombinations();if($('given').value)render();
};
$('reset-table').onclick=()=>{
  fortunes=imageFortunes;source=imageSource;
  const ok=save('fortune-table-v2',{records:fortunes,source});syncFortuneEditor();
  $('table-status').textContent=ok?'画像から抽出した60件の表に戻しました。':'保存できませんでした。';
  refreshCombinations();renderSavedGokaku();if($('given').value)render();
};
$('custom-form').onsubmit=async e=>{
  e.preventDefault();const c=$('custom-char').value.trim(),s=Number($('custom-strokes').value),r=$('custom-readings').value.split(/[,，、]/).map(normalize).filter(Boolean);
  if([...c].length!==1||!/^\p{Script=Han}$/u.test(c)||!Number.isInteger(s)||s<1||s>64||!r.length){$('custom-status').textContent='漢字1字・1〜64の画数・読みを入力してください。';return}
  try{
    if(sharedMode){
      if(!sharedSheet||Date.now()>=sharedSheet.expires)await connectSharing();
      await sharingTask(async()=>{await sharedSheet.appendCharacters({[c]:{strokes:s,readings:r}});sharedCharacters=await sharedSheet.loadCharacters();save(sharedCacheKey()+'-characters',sharedCharacters)});
    }else{
      const next={...custom,[c]:{strokes:s,readings:r}};if(!save('custom',next))throw Error('保存できませんでした。');custom=next;
    }
    $('custom-status').textContent=`${c}を登録しました。`;refreshCharacterViews();
  }catch(error){$('custom-status').textContent=error.message}
};
function refreshCharacterViews(){search();refreshCombinations();renderBookmarks();if($('given').value)render()}

search();renderBookmarks();refreshCombinations();

const panelToggles=[...document.querySelectorAll('[data-panel]')];
let panelVisibility={...read('panel-visibility',{}),'surname-panel':false,'combinations-panel':false,'search-panel':false,'settings-panel':false};
function applyPanelVisibility(){
  for(const toggle of panelToggles){
    const visible=panelVisibility[toggle.dataset.panel]??!['surname-panel','combinations-panel','search-panel','settings-panel'].includes(toggle.dataset.panel);
    toggle.checked=visible;$(toggle.dataset.panel).hidden=!visible;
  }
  for(const group of document.querySelectorAll('.name-candidates-row,.primary-panels,.utility-panels')){
    const count=group.querySelectorAll('.panel:not([hidden])').length;
    group.style.setProperty('--panel-count',Math.max(1,count));
    group.hidden=count===0;
  }
}
for(const toggle of panelToggles)toggle.onchange=()=>{
  panelVisibility[toggle.dataset.panel]=toggle.checked;
  applyPanelVisibility();save('panel-visibility',panelVisibility);
};
$('show-all-panels').onclick=()=>{panelVisibility=Object.fromEntries(panelToggles.map(toggle=>[toggle.dataset.panel,true]));applyPanelVisibility();save('panel-visibility',panelVisibility)};
applyPanelVisibility();

// Fit the complete five-grid result to the space left below the name controls.
let resultFitPending=false;
function scheduleResultFit(){
  if(resultFitPending)return;
  resultFitPending=true;
  requestAnimationFrame(()=>{
    resultFitPending=false;
    const viewport=$('result'),content=viewport.querySelector('.result-content');
    if(!content||!viewport.clientHeight||!viewport.clientWidth)return;
    content.style.zoom='1';
    if(!window.matchMedia('(min-width:1100px)').matches)return;
    const height=content.getBoundingClientRect().height;
    if(height>0)content.style.zoom=String(Math.min(1,Math.max(0.01,(viewport.clientHeight-4)/height)));
  });
}
new ResizeObserver(scheduleResultFit).observe($('result'));
new MutationObserver(scheduleResultFit).observe($('result'),{childList:true,subtree:true,characterData:true});
if(document.fonts)document.fonts.ready.then(scheduleResultFit);
window.addEventListener('resize',scheduleResultFit);
scheduleResultFit();

function applyGokakuDescriptions(){
  $('name-panel').classList.toggle('hide-gokaku-descriptions',!$('show-gokaku-descriptions').checked);
  scheduleResultFit();
}
$('show-gokaku-descriptions').checked=false;
$('show-gokaku-descriptions').onchange=()=>{
  applyGokakuDescriptions();
  save('show-gokaku-descriptions',$('show-gokaku-descriptions').checked);
};
applyGokakuDescriptions();



// Shared candidates are kept separate from the original local collection.
function normalizeSharingConfig(config){
  const clientId=String(config?.clientId||'').trim(),raw=String(config?.spreadsheetId||'').trim();
  const spreadsheetId=raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/)?.[1]||raw;
  return clientId.endsWith('.apps.googleusercontent.com')&&/^[a-zA-Z0-9_-]{20,}$/.test(spreadsheetId)?{clientId,spreadsheetId}:null;
}
const defaultSharingConfig=normalizeSharingConfig(window.NAMING_SHARING_CONFIG);
let sharingConfig=defaultSharingConfig||normalizeSharingConfig(read('sharing-config',null)), sharedSheet=null, sharingBusy=false;
let sharedMode=Boolean(sharingConfig);
function sharedCacheKey(){return 'shared-cache-'+sharingConfig.spreadsheetId}
function cacheSharedCandidates(){save(sharedCacheKey(),bookmarks)}
if(sharedMode){sharedCharacters=read(sharedCacheKey()+'-characters',{});bookmarks=read(sharedCacheKey(),[]);refreshCharacterViews()}
function sharingUI(message){
  const connected=Boolean(sharedSheet&&sharedSheet.token&&Date.now()<sharedSheet.expires);
  $('google-connection-required').hidden=connected;
  $('naming-inline-connect').disabled=sharingBusy;
  window.familyGoogleConnection={
    connected,busy:sharingBusy,user:selectedUser(),profile:connected ? sharedSheet.profile : null,
    connect:()=>connectSharing(true).catch(error=>sharingUI(error.message)),
    selectUser:user=>{$('user-name').value=user==='C'?'C':'N';$('user-name').onchange();sharingUI()}
  };
  if(window.dispatchEvent)window.dispatchEvent(new Event('family-google-state'));
  if(message)$('sharing-status').textContent=message;
  $('bookmark').disabled=sharingBusy;
  for(const control of $('custom-form').elements)control.disabled=sharingBusy;
  for(const button of $('bookmarks').querySelectorAll('button'))button.disabled=sharingBusy||(sharedMode&&!sharedSheet);
}
async function sharingTask(action){
  if(sharingBusy)throw Error('処理中です。完了をお待ちください。');
  sharingBusy=true;sharingUI('共有シートと通信中…');
  try{await action();sharingUI('共有候補：'+bookmarks.length+'件。最終更新 '+new Date().toLocaleTimeString('ja-JP')+'。')}
  catch(e){sharingUI(e.message);throw e}
  finally{sharingBusy=false;sharingUI()}
}
async function persistCandidate(candidate,next){
  if(sharedMode){
    if(!sharedSheet)throw Error('Googleに接続してから保存してください。');
    await sharingTask(async()=>{await sharedSheet.append([candidate]);bookmarks=await sharedSheet.load();cacheSharedCandidates();renderBookmarks()});
  }else{if(!save('bookmarks',next))throw Error('端末に保存できませんでした。');bookmarks=next;renderBookmarks()}
  sharingUI();
}
async function connectSharing(force=false){
  if(!sharingConfig)throw Error('先に共有設定を保存してください。');
  const sheet=new NamingSheet(sharingConfig.clientId,sharingConfig.spreadsheetId);
  await sharingTask(async()=>{await sheet.authorize({force});const [rows,characters]=await Promise.all([sheet.load(),sheet.loadCharacters()]);sharedSheet=sheet;sharedMode=true;bookmarks=rows;sharedCharacters=characters;save(sharedCacheKey()+'-characters',characters);cacheSharedCandidates();refreshCharacterViews()});
}
$('naming-inline-connect').onclick=()=>connectSharing(true).catch(error=>sharingUI(error.message));
sharingUI();

$('export-names-pdf').onclick=()=>{if(bookmarks.length){renderSavedGokaku();window.print()}};

// Reuse the current tab's Google session without opening a login popup.
if(sharingConfig){
  const session=new NamingSheet(sharingConfig.clientId,sharingConfig.spreadsheetId);
  if(session.token&&Date.now()<session.expires)connectSharing().catch(error=>sharingUI(error.message));
}

setInterval(()=>{if(sharedSheet&&Date.now()>=sharedSheet.expires)sharingUI()},30000);
