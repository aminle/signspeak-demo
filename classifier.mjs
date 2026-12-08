export function buildClassifier(tf, spec, buffer) {
  if (spec.schema !== 'signspeak-browser-v2' || spec.feature_schema!=='signspeak-landmarks-v3-aspect-height' ||
      spec.inference_aggregation!=='mean_original_and_anatomically_mirrored' || spec.labels.length !== 30 ||
      spec.input_shape?.[0]!==30 || spec.input_shape?.[1]!==150) throw Error('Unsupported recognition model. Reload the app.');
  const model = tf.sequential();
  model.add(tf.layers.lstm({units:64,inputShape:[30,150],returnSequences:true,activation:'tanh',recurrentActivation:'sigmoid',kernelInitializer:'zeros',recurrentInitializer:'zeros'}));
  model.add(tf.layers.lstm({units:32,activation:'tanh',recurrentActivation:'sigmoid',kernelInitializer:'zeros',recurrentInitializer:'zeros'}));
  model.add(tf.layers.dense({units:64,activation:'relu'}));
  model.add(tf.layers.dense({units:30,activation:'softmax'}));
  const values = new Float32Array(buffer);
  const weights = spec.weights.map(w=>tf.tensor(values.slice(w.offset,w.offset+w.length),w.shape,'float32'));
  try { model.setWeights(weights); } finally {weights.forEach(w=>w.dispose());}
  return model;
}
export function mirrorInput(input){
  if(input.length!==4500||!Array.from(input).every(Number.isFinite))throw Error('Invalid sign sequence.');
  const output=new Float32Array(4500),order=[1,0,3,2,5,4];
  for(let frame=0;frame<30;frame++){
    const start=frame*150;
    for(let hand=0;hand<2;hand++)for(let j=0;j<63;j++)output[start+hand*63+j]=(j%3===0?-1:1)*input[start+(1-hand)*63+j];
    for(let joint=0;joint<6;joint++)for(let k=0;k<4;k++)output[start+126+joint*4+k]=(k===0?-1:1)*input[start+126+order[joint]*4+k];
  }
  return output;
}
export function predictProbabilities(tf,model,input){
  const batch=new Float32Array(9000);batch.set(input);batch.set(mirrorInput(input),4500);
  const both=tf.tidy(()=>model.predict(tf.tensor(batch,[2,30,150])).dataSync());
  return Float32Array.from({length:30},(_,i)=>Math.fround(Math.fround(.5*both[i])+Math.fround(.5*both[i+30])));
}
export function roundConfidence(value){
  const scaled=value*10000,floor=Math.floor(scaled),fraction=scaled-floor;
  return (fraction===.5?(floor%2?floor+1:floor):Math.round(scaled))/10000;
}
export async function classify(tf, model, input, spec) {
  const probabilities = predictProbabilities(tf,model,input);
  if (!Array.from(probabilities).every(Number.isFinite)) throw Error('Recognition could not finish. Try again.');
  const ranked=Array.from(probabilities,(confidence,index)=>({label:spec.labels[index],confidence,index})).sort((a,b)=>b.confidence-a.confidence||b.index-a.index).slice(0,3);
  const top3=ranked.map(({label,confidence},i)=>({label,confidence:roundConfidence(confidence),rank:i+1}));
  return {...top3[0],top3,accepted:top3[0].confidence>=spec.threshold};
}
