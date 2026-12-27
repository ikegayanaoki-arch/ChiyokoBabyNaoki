'use strict';
// Fit titles after layout, font loading, rotation, and browser restoration.
const mobileTitles=document.querySelectorAll('.page-title h1,.day-card .day-heading time,.day-card .thumb>span');
const mobileTitleQuery=window.matchMedia('(max-width:850px)');
function fitMobileTitles(){
 mobileTitles.forEach(title=>{
  title.style.removeProperty('font-size');
  if(!mobileTitleQuery.matches||!title.clientWidth)return;
  const baseSize=parseFloat(getComputedStyle(title).fontSize);
  // Verify each adjustment: font metrics and browser minimum sizes vary.
  let size=baseSize;
  for(let attempt=0;attempt<8&&title.scrollWidth>title.clientWidth;attempt++){
   size=Math.max(1,Math.min(size-0.25,size*(title.clientWidth-1)/title.scrollWidth));
   title.style.fontSize=`${size}px`;
  }
 });
}
let titleFitFrame;
function scheduleTitleFit(){
 cancelAnimationFrame(titleFitFrame);
 titleFitFrame=requestAnimationFrame(fitMobileTitles);
}
if('ResizeObserver' in window){
 const titleResizeObserver=new ResizeObserver(scheduleTitleFit);
 document.querySelectorAll('.day-card,.page-title').forEach(card=>titleResizeObserver.observe(card));
}
window.addEventListener('resize',scheduleTitleFit);
window.addEventListener('pageshow',scheduleTitleFit);
if(mobileTitleQuery.addEventListener)mobileTitleQuery.addEventListener('change',scheduleTitleFit);
else mobileTitleQuery.addListener(scheduleTitleFit);
if(document.fonts)document.fonts.ready.then(scheduleTitleFit);
scheduleTitleFit();
const days=JSON.parse(document.querySelector('#video-data').textContent);
const viewer=document.querySelector('#viewer'),movies=document.querySelector('#viewer-movies'),play=document.querySelector('#viewer-play'),seek=document.querySelector('#viewer-seek'),speed=document.querySelector('#viewer-speed'),mute=document.querySelector('#viewer-mute'),status=document.querySelector('#viewer-status');
let videos=[],running=false,generation=0;
const fmt=t=>Number.isFinite(t)?`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`:'--:--';
function duration(){return videos.length&&videos.every(v=>Number.isFinite(v.duration))?Math.min(...videos.map(v=>v.duration)):0}
function render(){seek.max=duration();seek.value=videos[0]?.currentTime||0;document.querySelector('#viewer-clock').textContent=`${fmt(videos[0]?.currentTime||0)} / ${fmt(duration()||NaN)}`}
function pause(){generation++;running=false;videos.forEach(v=>v.pause());play.textContent='再生'}
function jump(t){if(!duration())return;const time=Math.max(0,Math.min(duration(),t));videos.forEach(v=>v.currentTime=time);render()}
async function start(){const token=++generation;running=true;play.textContent='一時停止';status.textContent='読み込み中…';try{if(duration()&&videos[0].currentTime>=duration())jump(0);videos.forEach((v,i)=>{if(i)v.currentTime=videos[0].currentTime;v.playbackRate=Number(speed.value)});await Promise.all(videos.map(v=>v.play()));if(token===generation)status.textContent=videos.length>1?'同期再生中 · 音声は左の動画から再生します。':'再生中'}catch(e){if(token===generation){pause();status.textContent='再生ボタンを押して再開してください。動画を読み込めない場合はファイルの配置を確認してください。'}}}
function open(day){pause();movies.replaceChildren();videos=[];speed.value='1';mute.checked=false;document.querySelector('#viewer-title').textContent=day.date.replace(/-/g,' / ');movies.classList.toggle('single',day.videos.length===1);day.videos.forEach((item,i)=>{const figure=document.createElement('figure');figure.className='viewer-movie';const video=document.createElement('video');video.src=item.src;video.poster=item.poster;video.playsInline=true;video.preload='metadata';video.muted=i>0;video.setAttribute('aria-label',item.label);const caption=document.createElement('figcaption');caption.textContent=item.label;figure.append(video,caption);movies.append(figure);videos.push(video);video.addEventListener('loadedmetadata',render);video.addEventListener('ended',pause);video.addEventListener('pause',()=>{if(running)pause()});video.addEventListener('error',()=>{pause();status.textContent='動画を読み込めません。ファイルの配置を確認してください。'})});render();viewer.showModal();document.body.classList.add('viewer-open');start()}
document.querySelectorAll('.day-open').forEach(button=>button.onclick=()=>open(days.find(day=>day.date===button.dataset.date)));
play.onclick=()=>running?pause():start();seek.oninput=()=>jump(Number(seek.value));speed.onchange=()=>videos.forEach(v=>v.playbackRate=Number(speed.value));mute.onchange=()=>{if(videos[0])videos[0].muted=mute.checked};document.querySelector('#viewer-reset').onclick=()=>{pause();jump(0)};document.querySelector('#viewer-close').onclick=()=>viewer.close();viewer.addEventListener('close',()=>{pause();document.body.classList.remove('viewer-open');videos.forEach(v=>{v.removeAttribute('src');v.load()});videos=[];movies.replaceChildren()});viewer.addEventListener('click',e=>{if(e.target===viewer){const r=viewer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close()}});
setInterval(()=>{if(!viewer.open)return;if(running&&videos.length){const a=videos[0];if(!a.seeking&&a.readyState>=2)videos.slice(1).forEach(b=>{if(b.seeking||b.readyState<2)return;const delta=a.currentTime-b.currentTime;if(Math.abs(delta)>.15)b.currentTime=a.currentTime;else b.playbackRate=Number(speed.value)*(1+Math.max(-.04,Math.min(.04,delta*.4)))});if(duration()&&a.currentTime>=duration())pause()}render()},100);

// A reload starts at the page heading, including reloads from a date anchor.
if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
 history.scrollRestoration = 'manual';
 if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
 window.addEventListener('pageshow', () => {
  window.scrollTo({top: 0, left: 0, behavior: 'instant'});
  history.scrollRestoration = 'auto';
 }, {once: true});
}
