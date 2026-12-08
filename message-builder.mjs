// User-confirmed words only. Message text stays in this page's memory.
export function initMessageBuilder({root=document,vocabulary,format=word=>word,host=window}) {
  const byId=id=>root.getElementById(id);
  const text=byId('message-text'),add=byId('message-add'),status=byId('message-status');
  const speak=byId('message-speak'),undo=byId('message-undo');
  const copy=byId('message-copy'),clear=byId('message-clear');
  const words=new Set(vocabulary),history=[];
  let pending=null,previous=text.value,utterance=null;
  function update(){
    const empty=!text.value.trim();
    speak.disabled=copy.disabled=empty;clear.disabled=!text.value;undo.disabled=!history.length;
  }
  function remember(value){history.push(value);if(history.length>100)history.shift();}
  function stopSpeech(){
    if(!utterance)return;
    utterance=null;host.speechSynthesis?.cancel();
  }
  function replace(value){stopSpeech();text.value=value;previous=value;update();}
  function invalidate(){pending=null;add.disabled=true;add.textContent='Add recognized word';}
  function setPrediction(result){
    invalidate();
    if(result?.accepted===true&&words.has(result.label)){
      pending=result.label;add.disabled=false;add.textContent=`Add “${format(pending)}” to message`;
      status.textContent=`Check “${format(pending)}” before adding it to your message.`;
    }else if(result){
      status.textContent='The result is uncertain. Try again, or type your intended message.';
    }
  }
  add.addEventListener('click',()=>{
    if(!pending||add.disabled)return;
    const word=format(pending),base=text.value.trimEnd();
    const next=(base.trim()?base+' ':'')+word;
    if(next.length>text.maxLength){status.textContent='The message is full. Shorten it before adding another word.';return;}
    remember(text.value);replace(next);invalidate();
    status.textContent=`Added “${word}”. Add another sign, or edit and speak your message.`;
  });
  text.addEventListener('input',()=>{
    if(text.value!==previous){remember(previous);stopSpeech();previous=text.value;}
    update();status.textContent='Message edited. Check it before speaking.';
  });
  undo.addEventListener('click',()=>{
    if(!history.length)return;
    replace(history.pop());status.textContent='Last message change undone.';
  });
  clear.addEventListener('click',()=>{
    if(!text.value)return;
    remember(text.value);replace('');status.textContent='Message cleared. Use Undo to restore it.';
  });
  copy.addEventListener('click',async()=>{
    if(!text.value.trim())return;
    try{
      if(!host.navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
      await host.navigator.clipboard.writeText(text.value);status.textContent='Message copied.';
    }catch(_){
      text.focus();text.select();status.textContent='Use your phone’s Copy option to copy the selected message.';
    }
  });
  speak.addEventListener('click',()=>{
    if(!text.value.trim())return;
    if(!host.speechSynthesis||!host.SpeechSynthesisUtterance){
      status.textContent='Speech is unavailable in this browser. You can copy or show the message instead.';return;
    }
    stopSpeech();host.speechSynthesis.cancel();
    const spoken=new host.SpeechSynthesisUtterance(text.value.trim());utterance=spoken;
    spoken.lang='en-US';spoken.rate=.9;
    spoken.onstart=()=>{if(utterance===spoken)status.textContent='Speaking your message…';};
    spoken.onend=()=>{if(utterance===spoken){utterance=null;status.textContent='Message spoken.';}};
    spoken.onerror=()=>{if(utterance===spoken){utterance=null;status.textContent='Speech could not finish. Try again or copy the message.';}};
    status.textContent='Speech requested. If you cannot hear it, check your device volume.';
    try{host.speechSynthesis.speak(spoken);}
    catch(_){utterance=null;status.textContent='Speech could not start. Try again or copy the message.';}
  });
  invalidate();update();
  return {setPrediction,invalidate,stopSpeech};
}
