import {loadEngine,recognizeFrames,createPreviewHandDetector,createPreviewPoseDetector} from './engine.mjs?v=20261208-message';
import {startHandPreview} from './hand-preview.mjs?v=20261208-message';
import {initReferences} from './references.mjs?v=20261208-message';
import {VOCABULARY} from './vocabulary.mjs?v=20261208-message';
import {initMessageBuilder} from './message-builder.mjs?v=20261208-message';
const $=id=>document.getElementById(id), delay=ms=>new Promise(r=>setTimeout(r,ms));
let stream,token=0,busy=false,aborter,installPrompt,lastWord='';
let handPreview,phase='idle';
let references;
const pretty=label=>({thankyou:'Thank you',callonphone:'Call on phone'}[label]||label);
const message=initMessageBuilder({vocabulary:VOCABULARY,format:pretty});
function status(text){$('status').textContent=text;}
function overlay(text,mode=''){$('overlay').textContent=text;$('overlay').className=mode;}
function closeCamera(){
  message.invalidate();message.stopSpeech();
  token++;aborter?.abort();stream?.getTracks().forEach(t=>t.stop());stream=null;
  handPreview?.close();handPreview=null;phase='idle';$('tracking-row').hidden=true;
  references?.stopVideo();
  $('camera').srcObject=null;$('open').hidden=false;$('open').disabled=busy;
  $('record').hidden=true;$('record').disabled=true;$('stop').hidden=true;
  overlay('Your camera is off.');window.speechSynthesis?.cancel();
}
$('open').onclick=async()=>{
  if(busy)return;
  const own=++token;busy=true;$('open').disabled=true;
  try{
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('Open this page using its HTTPS link in Safari or Chrome to use the camera.');
    status('Allow the camera when your browser asks.');
    const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720}},audio:false});
    if(own!==token){acquired.getTracks().forEach(t=>t.stop());return;}
    stream=acquired;$('camera').srcObject=stream;await $('camera').play();
    $('open').hidden=true;$('record').hidden=false;$('stop').hidden=false;
    overlay('Get comfortable. Your hands and upper body should be visible.');
    await loadEngine(text=>{if(own===token)status(text)});
    if(own!==token)return;
    $('tracking-row').hidden=false;$('hand-status').textContent='Starting hand and upper-body tracking…';
    try{
      const preview=await startHandPreview({video:$('camera'),canvas:$('hand-overlay'),container:$('camera-box'),
        createDetector:createPreviewHandDetector,createPoseDetector:createPreviewPoseDetector,enabled:$('show-hands').checked,
        isCapturing:()=>phase==='capture',isProcessing:()=>phase==='inference',
        onStatus:text=>{if(own===token)$('hand-status').textContent=text;}});
      if(own!==token){preview.close();return;}
      handPreview=preview;
    }catch(_){$('hand-status').textContent='Skeleton preview unavailable. Recognition is ready.';}
    overlay('');
    $('record').disabled=false;status('Ready. Tap Recognize sign when you are comfortably in frame.');
  }catch(e){
    if(own===token){closeCamera();status(e.name==='NotAllowedError'?'Camera access was not allowed. Enable it for this site in your browser, then try again.':e.message);}
  }finally{busy=false;$('open').disabled=false;}
};
$('stop').onclick=()=>{closeCamera();status('Camera closed.');};
$('show-hands').addEventListener('change',()=>handPreview?.setEnabled($('show-hands').checked));
$('record').onclick=async()=>{
  if(busy||!stream)return;
  busy=true;$('record').disabled=true;$('result').hidden=true;lastWord='';
  message.invalidate();
  const own=token;aborter=new AbortController();const signal=aborter.signal,frames=[];
  try{
    phase='countdown';
    for(let n=3;n>0;n--){overlay(String(n),'countdown');await delay(1000);if(own!==token)return;}
    overlay('Sign now','capturing');status('Capture in progress. Complete one sign.');
    phase='capture';
    const video=$('camera'), scale=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight));
    if(!scale||!video.videoWidth)throw Error('The camera is still starting. Try again in a moment.');
    const width=Math.round(video.videoWidth*scale),height=Math.round(video.videoHeight*scale);
    const started=performance.now();let lastVideoTime=-1;
    while(performance.now()-started<2000&&frames.length<30){
      if(own!==token)return;
      if(video.currentTime!==lastVideoTime&&video.readyState>=2){
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
        canvas.getContext('2d',{alpha:false}).drawImage(video,0,0,width,height);
        frames.push({image:canvas,time:Math.max(frames.at(-1)?.time+1||0,Math.round(performance.now()-started))});
        lastVideoTime=video.currentTime;
      }
      await delay(67);
    }
    if(frames.length<15)throw Error('The camera captured too few frames. Use brighter light and try again.');
    overlay('One moment…');
    phase='inference';handPreview?.clear();
    const result=await recognizeFrames(frames,signal,text=>{if(own===token)status(text)});
    if(own!==token)return;
    lastWord=pretty(result.label);$('word').textContent=lastWord;
    message.setPrediction(result);
    $('confidence').textContent=`${Math.round(result.confidence*100)}% model confidence · ${result.accepted?'Please check the suggestion.':'Uncertain. Try the sign again.'}`;
    $('alternatives').replaceChildren();
    for(const alternative of result.top3.slice(1)){const tag=document.createElement('span');tag.textContent=`${pretty(alternative.label)} ${Math.round(alternative.confidence*100)}%`;$('alternatives').append(tag);}
    $('result').hidden=false;status('Your suggestion is ready. Check the word before speaking.');
    $('result').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});
  }catch(e){if(own===token&&e.name!=='AbortError')status(e.message);}
  finally{
    frames.forEach(frame=>{frame.image.width=0;frame.image.height=0;});
    phase='idle';busy=false;$('open').disabled=false;$('record').disabled=!stream;
    if(stream)overlay('');
  }
};
$('speak').onclick=()=>{
  if(!lastWord)return;
  if(!window.speechSynthesis){status('Speech is unavailable in this browser. You can show the word on screen.');return;}
  speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(lastWord);utterance.lang='en-US';
  utterance.onerror=()=>status('Your device could not play speech. The word is still shown on screen.');
  speechSynthesis.speak(utterance);
};
function showPage(page){
  document.querySelectorAll('main>section').forEach(section=>section.hidden=section.id!==page);
  document.querySelectorAll('nav button').forEach(item=>{const active=item.dataset.page===page;item.classList.toggle('active',active);if(active)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');});
  references?.stopVideo();if(page!=='translate')closeCamera();window.scrollTo({top:0});
}
document.querySelectorAll('[data-page]').forEach(button=>button.onclick=()=>showPage(button.dataset.page));
function openReference(word){references?.selectWord(word);showPage('guide');}
$('show-references').onclick=()=>openReference('thirsty');
references=initReferences();
window.addEventListener('pagehide',closeCamera);
document.addEventListener('visibilitychange',()=>{if(document.hidden)closeCamera();});
window.addEventListener('offline',()=>status('You are offline. Opening the app or downloading tools may need a connection.'));
const vocabulary=VOCABULARY;
function drawWords(){const query=$('search').value.trim().toLowerCase();$('vocabulary').replaceChildren();for(const word of vocabulary.filter(w=>pretty(w).toLowerCase().includes(query))){const item=document.createElement('button');item.type='button';item.className='word-chip';item.textContent=pretty(word);item.setAttribute('aria-label',`Watch ${pretty(word)} reference`);item.onclick=()=>openReference(word);$('vocabulary').append(item);}$('empty').hidden=$('vocabulary').childElementCount>0;}
$('search').addEventListener('input',drawWords);drawWords();
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;$('install').hidden=false;});
$('install').onclick=async()=>{if(!installPrompt)return;await installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('install').hidden=true;};
window.addEventListener('appinstalled',()=>{$('install').hidden=true;installPrompt=null;});
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
