// Port of schema-v2 normalization and webcam_session.prepare_live_sequence.
const f = Math.fround;
export function evenRound(x) {
  const floor = Math.floor(x), fraction = x - floor;
  return fraction === 0.5 ? (floor % 2 ? floor + 1 : floor) : Math.round(x);
}
export function sampleIndices(length, count) {
  return Array.from({length: count}, (_, i) => evenRound(i * (length - 1) / Math.max(1, count - 1)));
}
export function normalize(raw) {
  if (raw.length !== 150 || !Array.from(raw).every(Number.isFinite)) throw Error('Invalid landmarks');
  const input = Float32Array.from(raw), out = new Float32Array(150);
  for (const start of [0, 63]) {
    if (!input.slice(start, start + 63).some(x => x !== 0)) continue;
    const relative = input.slice(start, start + 63);
    for (let i = 0; i < 63; i++) relative[i] = f(relative[i] - input[start + i % 3]);
    const scale = Math.max(1e-6, Math.sqrt(relative[27] ** 2 + relative[28] ** 2 + relative[29] ** 2));
    for (let i = 0; i < 63; i++) out[start+i] = f(relative[i] / scale);
  }
  if (input.slice(126).some(x => x !== 0)) {
    const origin = [0,1,2].map(k => f(f(input[126+k]+input[130+k]) / 2));
    const diff = [0,1,2].map(k => f(input[130+k]-input[126+k]));
    const scale = Math.max(1e-6, Math.sqrt(diff.reduce((sum,x)=>sum+x*x,0)));
    for (let i=0;i<6;i++) {
      for (let k=0;k<3;k++) out[126+i*4+k] = f(f(input[126+i*4+k]-origin[k])/scale);
      out[129+i*4] = input[129+i*4];
    }
  }
  return out;
}
// Port of aspect_normalization.correct, after the original v2 normalization.
export function correctAspect(features,width,height) {
  if(features.length!==150||!Array.from(features).every(Number.isFinite)||
    ![width,height].every(n=>Number.isFinite(n)&&n>0))throw Error('Invalid camera landmark dimensions.');
  const out=Float32Array.from(features),factor=f(width/height);
  const norm=(x,y,z)=>f(Math.sqrt(f(f(f(x*x)+f(y*y))+f(z*z))));
  for(const start of [0,63]){
    for(let j=0;j<21;j++){out[start+j*3]=f(out[start+j*3]*factor);out[start+j*3+2]=f(out[start+j*3+2]*factor);}
    const origin=out.slice(start,start+3);
    for(let j=0;j<63;j++)out[start+j]=f(out[start+j]-origin[j%3]);
    const scale=Math.max(norm(out[start+27],out[start+28],out[start+29]),f(1e-6));
    for(let j=0;j<63;j++)out[start+j]=f(out[start+j]/scale);
  }
  for(let j=0;j<6;j++){out[126+j*4]=f(out[126+j*4]*factor);out[128+j*4]=f(out[128+j*4]*factor);}
  const origin=[0,1,2].map(k=>f(f(out[126+k]+out[130+k])/2));
  for(let j=0;j<6;j++)for(let k=0;k<3;k++)out[126+j*4+k]=f(out[126+j*4+k]-origin[k]);
  const delta=[0,1,2].map(k=>f(out[130+k]-out[126+k]));
  const scale=Math.max(norm(...delta),f(1e-6));
  for(let j=0;j<6;j++)for(let k=0;k<3;k++)out[126+j*4+k]=f(out[126+j*4+k]/scale);
  if(!Array.from(out).every(Number.isFinite))throw Error('Invalid corrected landmarks.');
  return out;
}

export function extract(hand, pose, width, height) {
  const raw = new Float32Array(150), flags = [false,false,false];
  (hand.handedness || []).forEach((categories,i) => {
    const label = categories[0]?.categoryName;
    if (label !== 'Left' && label !== 'Right') return;
    const slot = label === 'Left' ? 0 : 1;
    flags[slot] = true;
    hand.landmarks[i].forEach((p,j) => raw.set([p.x,p.y,p.z], slot*63+j*3));
  });
  if (pose.landmarks?.length) {
    flags[2] = true;
    [11,12,13,14,15,16].forEach((index,i) => {
      const p = pose.landmarks[0][index];
      raw.set([p.x,p.y,p.z,p.visibility ?? 0],126+i*4);
    });
  }
  return {features:correctAspect(normalize(raw),width,height),flags};
}
export function prepare(rows) {
  if (rows.length < 15) throw Error('Too few camera frames. Use brighter lighting and try again.');
  const scan = sampleIndices(rows.length, Math.min(60, rows.length));
  const active = scan.map((index,i) => rows[index].flags[0] || rows[index].flags[1] ? i : -1).filter(i=>i>=0);
  let start = 0, end = scan.length-1;
  if (active.length) {
    const groups = [[active[0]]], maxGap = Math.max(3,evenRound(scan.length*.15));
    for (const index of active.slice(1)) {
      const group = groups[groups.length-1];
      if (index - group[group.length-1] <= maxGap) group.push(index); else groups.push([index]);
    }
    const best = groups.reduce((a,b)=>b.length>a.length || b.length===a.length && b.at(-1)-b[0]>a.at(-1)-a[0] ? b:a);
    const pad = Math.max(2,evenRound((best.at(-1)-best[0]+1)*.1));
    start = Math.max(0,best[0]-pad); end = Math.min(scan.length-1,best.at(-1)+pad);
  }
  const indices = sampleIndices(end-start+1,30).map(i=>scan[start+i]);
  const hands = indices.filter(i=>rows[i].flags[0]||rows[i].flags[1]).length;
  const poses = indices.filter(i=>rows[i].flags[2]).length;
  const input = new Float32Array(4500);
  indices.forEach((index,i)=>input.set(rows[index].features,i*150));
  return {input,indices,hands,poses,qualityPassed:hands>=20&&poses>=15};
}
