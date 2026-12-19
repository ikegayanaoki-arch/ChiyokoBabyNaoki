'use strict';
const video=document.querySelector('#shot-video'), status=document.querySelector('#shot-status');
let pending=0;
document.querySelectorAll('[data-time]').forEach(button=>button.addEventListener('click',async()=>{
 const token=++pending;
 try{
  if(!video.readyState) await new Promise((resolve,reject)=>{video.addEventListener('loadedmetadata',resolve,{once:true});video.addEventListener('error',reject,{once:true});video.load()});
  if(token!==pending)return;
  video.currentTime=Number(button.dataset.time);
  video.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});
  await video.play();status.textContent=button.textContent.trim()+' から再生中';
 }catch(e){status.textContent='再生できませんでした。動画の再生ボタンを押してください。'}
}));
video.addEventListener('error',()=>{status.textContent='動画を読み込めません。ファイルの配置を確認してください。'});
