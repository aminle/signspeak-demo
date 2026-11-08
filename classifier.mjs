export function buildClassifier(tf, spec, buffer) {
  if (spec.schema !== 'signspeak-browser-v1' || spec.labels.length !== 30) throw Error('Unsupported recognition model.');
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
export async function classify(tf, model, input, spec) {
  const probabilities = tf.tidy(()=>model.predict(tf.tensor(input,[1,30,150])).dataSync());
  if (!Array.from(probabilities).every(Number.isFinite)) throw Error('Recognition could not finish. Try again.');
  const top3 = Array.from(probabilities,(confidence,index)=>({label:spec.labels[index],confidence})).sort((a,b)=>b.confidence-a.confidence).slice(0,3);
  return {...top3[0],top3,accepted:top3[0].confidence>=spec.threshold};
}
