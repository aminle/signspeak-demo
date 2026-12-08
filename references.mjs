const pretty=label=>({thankyou:'Thank you',callonphone:'Call on phone'}[label]||label);
const allowedSource=url=>{try{const parsed=new URL(url);return parsed.protocol==='https:'&&['www.lifeprint.com','lifeprint.com'].includes(parsed.hostname);}catch(_){return false;}};

export function validReference(row){
  return row&&typeof row.word==='string'&&allowedSource(row.source_url)&&
    (row.video_id===null||/^[\w-]{11}$/.test(row.video_id));
}

export function initReferences(){
  const $=id=>document.getElementById(id),select=$('reference-word'),message=$('reference-status');
  let refs=[],requested='hello';
  function stopVideo(){$('reference-player').replaceChildren();$('reference-player').hidden=true;}
  function selectWord(word){
    requested=word;if(!refs.length)return;
    const row=refs.find(item=>item.word===word);if(!row)return;
    stopVideo();select.value=row.word;
    $('reference-source').href=row.source_url;
    $('reference-source').textContent='ASL University source';
    $('reference-open').href=row.video_id?`https://www.youtube.com/watch?v=${row.video_id}`:row.source_url;
    $('reference-open').textContent=row.video_id?'Open video ↗':'Open reference ↗';
    $('reference-watch').disabled=!row.video_id;
    message.textContent=row.video_id?`Watch the ${pretty(row.word)} example, then return to Translate to try it.`:
      'Open the source page to view this sign’s reference.';
  }
  select.addEventListener('change',()=>selectWord(select.value));
  $('reference-watch').addEventListener('click',()=>{
    const row=refs.find(item=>item.word===select.value);if(!row?.video_id)return;
    stopVideo();const frame=document.createElement('iframe');
    const url=new URL(`https://www.youtube-nocookie.com/embed/${row.video_id}`);
    url.search=new URLSearchParams({playsinline:'1',rel:'0',autoplay:'1',origin:location.origin});
    frame.src=url.href;frame.title=`ASL ${pretty(row.word)} reference — ASL University`;
    frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    $('reference-player').append(frame);$('reference-player').hidden=false;
    message.textContent='If the player cannot open, tap Open video. Use the player settings for slower playback.';
  });
  const ready=fetch('./references.json?v=20261208-message').then(r=>{
    if(!r.ok)throw Error('Reference guide unavailable');return r.json();
  }).then(data=>{
    if(!Array.isArray(data.references)||data.references.length!==30||!data.references.every(validReference)||new Set(data.references.map(r=>r.word)).size!==30)throw Error('Incomplete reference guide');
    refs=data.references;select.replaceChildren();
    for(const row of refs){const option=document.createElement('option');option.value=row.word;option.textContent=pretty(row.word);select.append(option);}
    select.disabled=false;selectWord(requested);
  }).catch(()=>{message.textContent='The video guide could not load. Check your connection and reload.';});
  return {selectWord,stopVideo,ready};
}
