import {extract,prepare} from './features.mjs?v=20261208-message';
import {buildClassifier,classify} from './classifier.mjs?v=20261208-message';
import {VOCABULARY,SOURCE_MODEL_SHA256,FEATURE_SCHEMA,INFERENCE_SHA256} from './vocabulary.mjs?v=20261208-message';
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35';
const HAND = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const POSE = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
let spec,model,vision,tasks,handBytes,poseBytes,loading;
async function read(url,type='json') {
  const r = await fetch(url);
  if (!r.ok) throw Error('Model download failed. Check your connection and try again.');
  return r[type]();
}
async function sha(buffer) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('');
}
export function loadEngine(notify=()=>{}) {
  if (loading) return loading;
  loading = (async()=>{
    notify('Downloading recognition tools. First setup can take a little while…');
    if (!window.tf) throw Error('Recognition tools did not load. Check your internet connection and reload.');
    await tf.setBackend('cpu'); await tf.ready();
    tasks = await import(`${CDN}/vision_bundle.mjs`);
    const [manifest,weights,wasm,hands,pose] = await Promise.all([
      read('./model/model.json?v=20261208-message'),read('./model/weights.bin?v=20261208-message','arrayBuffer'),
      tasks.FilesetResolver.forVisionTasks(`${CDN}/wasm`),
      read(HAND,'arrayBuffer'),read(POSE,'arrayBuffer')]);
    if (await sha(weights) !== manifest.weights_sha256) throw Error('Model check failed. Reload the app.');
    if(manifest.source_sha256!==SOURCE_MODEL_SHA256||manifest.feature_schema!==FEATURE_SCHEMA||
      manifest.inference_semantics_sha256!==INFERENCE_SHA256||JSON.stringify(manifest.labels)!==JSON.stringify(VOCABULARY))throw Error('The model and app versions differ. Reload the app.');
    spec=manifest;vision=wasm;handBytes=new Uint8Array(hands);poseBytes=new Uint8Array(pose);
    model=buildClassifier(tf,spec,weights);
    notify('Recognition is ready.');
    return spec;
  })().catch(e=>{loading=null;throw e});
  return loading;
}
// Preview has its own tracker; captured-frame recognition starts with fresh trackers.
export async function createPreviewHandDetector() {
  await loadEngine();
  return tasks.HandLandmarker.createFromOptions(vision,{
    baseOptions:{modelAssetBuffer:handBytes,delegate:'CPU'},runningMode:'VIDEO',numHands:2,
    minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5});
}
export async function createPreviewPoseDetector() {
  await loadEngine();
  return tasks.PoseLandmarker.createFromOptions(vision,{
    baseOptions:{modelAssetBuffer:poseBytes,delegate:'CPU'},runningMode:'VIDEO',numPoses:1,
    minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5});
}
export async function recognizeFrames(frames,signal,notify=()=>{}) {
  await loadEngine(notify);
  let hands,pose;
  const check=()=>{if(signal.aborted)throw new DOMException('Cancelled','AbortError')};
  try {
    check();notify('Reading your movement…');
    hands=await tasks.HandLandmarker.createFromOptions(vision,{
      baseOptions:{modelAssetBuffer:handBytes,delegate:'CPU'},runningMode:'VIDEO',numHands:2,
      minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5});
    check();
    pose=await tasks.PoseLandmarker.createFromOptions(vision,{
      baseOptions:{modelAssetBuffer:poseBytes,delegate:'CPU'},runningMode:'VIDEO',numPoses:1,
      minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5});
    const rows=[];
    for (let i=0;i<frames.length;i++) {
      check();
      const frame=frames[i];
      rows.push(extract(hands.detectForVideo(frame.image,frame.time),pose.detectForVideo(frame.image,frame.time),frame.image.width,frame.image.height));
      if(i%3===0){notify(`Reading your movement… ${Math.round((i+1)/frames.length*100)}%`);await new Promise(r=>setTimeout(r,0));}
    }
    const prepared=prepare(rows);
    if(!prepared.qualityPassed)throw Error('We could not see enough of your sign. Keep your hands and upper body in view, then try again.');
    check();notify('Finding your word…');
    return await classify(tf,model,prepared.input,spec);
  } finally {hands?.close();pose?.close();}
}
