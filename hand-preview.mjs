// Display-only hand skeleton. Camera capture continues to read the raw video.
export const HAND_CONNECTIONS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];

export function containRect(sourceWidth,sourceHeight,width,height) {
  if (![sourceWidth,sourceHeight,width,height].every(n=>Number.isFinite(n)&&n>0)) return null;
  const scale=Math.min(width/sourceWidth,height/sourceHeight);
  return {x:(width-sourceWidth*scale)/2,y:(height-sourceHeight*scale)/2,
    width:sourceWidth*scale,height:sourceHeight*scale};
}

export function drawHands(ctx,hands,rect) {
  if(!rect)return;
  for(const [index,landmarks] of hands.entries()) {
    if(landmarks.length!==21||landmarks.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))continue;
    const points=landmarks.map(p=>({x:rect.x+p.x*rect.width,y:rect.y+p.y*rect.height}));
    ctx.lineCap='round';ctx.lineJoin='round';
    for(const [width,color] of [[6,'#12382f'],[3,index?'#80e8ff':'#fff176']]) {
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.beginPath();
      for(const [a,b] of HAND_CONNECTIONS){ctx.moveTo(points[a].x,points[a].y);ctx.lineTo(points[b].x,points[b].y);}
      ctx.stroke();
    }
    for(const point of points){ctx.beginPath();ctx.arc(point.x,point.y,3.5,0,2*Math.PI);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#12382f';ctx.stroke();}
  }
}

export async function startHandPreview({video,canvas,container,createDetector,onStatus=()=>{},
  isCapturing=()=>false,isProcessing=()=>false,enabled=true}) {
  const detector=await createDetector();
  const ctx=canvas.getContext('2d'), input=document.createElement('canvas');
  const inputCtx=input.getContext('2d',{alpha:false});
  let closed=false,frameId=0,lastFrameTime=-Infinity,lastVideoTime=-1,lastTimestamp=-1;
  let lastStatus='',lastStatusAt=-Infinity,needsClear=true;
  function clear(){ctx.clearRect(0,0,canvas.width,canvas.height);}
  function announce(text,now){if(text!==lastStatus&&now-lastStatusAt>750){lastStatus=text;lastStatusAt=now;onStatus(text);}}
  function close(){if(closed)return;closed=true;cancelAnimationFrame(frameId);detector.close();clear();input.width=input.height=0;}
  function tick(now){
    if(closed)return;
    frameId=requestAnimationFrame(tick);
    if(!enabled||isProcessing()){
      if(needsClear){clear();needsClear=false;}
      announce(enabled?'Reading your sign…':'Hand skeleton hidden',now);return;
    }
    if(video.readyState<2||!video.videoWidth||!video.videoHeight)return;
    // Keep tracking light on phones, especially while collecting raw frames.
    if(now-lastFrameTime<(isCapturing()?220:140)||video.currentTime===lastVideoTime)return;
    lastFrameTime=now;lastVideoTime=video.currentTime;needsClear=true;
    try{
      const scale=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight));
      const width=Math.round(video.videoWidth*scale),height=Math.round(video.videoHeight*scale);
      if(input.width!==width||input.height!==height){input.width=width;input.height=height;}
      inputCtx.drawImage(video,0,0,width,height);
      lastTimestamp=Math.max(now,lastTimestamp+1);
      const result=detector.detectForVideo(input,lastTimestamp);
      const box=container.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
      const backingWidth=Math.round(box.width*dpr),backingHeight=Math.round(box.height*dpr);
      if(canvas.width!==backingWidth||canvas.height!==backingHeight){canvas.width=backingWidth;canvas.height=backingHeight;}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,box.width,box.height);
      drawHands(ctx,result.landmarks||[],containRect(video.videoWidth,video.videoHeight,box.width,box.height));
      const count=result.landmarks?.length||0;
      announce(count?`${count} hand${count===1?'':'s'} detected`:'Bring your hands into view',now);
    }catch(_){close();onStatus('Hand preview unavailable. You can still recognize a sign.');}
  }
  frameId=requestAnimationFrame(tick);
  return {close,setEnabled(value){enabled=Boolean(value);if(!enabled)clear();},clear};
}
