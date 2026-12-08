# SignSpeak browser prototype

[Open SignSpeak](https://aminle.github.io/signspeak-demo/) on your phone or computer.

An experimental 30-word ASL sign-to-text-and-speech prototype. Open the site in
Safari or Chrome, allow the camera, wait for the tools to download, and capture
one sign. Place the phone on a stable surface so both hands are free.

The site is static and can run on GitHub Pages. No Python server or account is
required for visitors. Camera images and landmarks remain in browser memory and
are discarded after each attempt. There is no analytics or recording upload.
GitHub serves the app; jsDelivr serves libraries; Google serves detector models.
The device/browser speech service controls text-to-speech behavior. The video
guide loads a YouTube player only after the user chooses Watch example.

## Hand skeletons and video guide — 8 December 2026

Open the camera to see tracked finger joints and hand connections over the
mirrored preview. Purple shoulder, elbow and wrist landmarks connect the upper
body; hands use yellow/cyan connections and white finger joints. The Skeleton
switch controls both. Preview tracking uses separate Hand and Pose Landmarkers,
a smaller image and a limited update rate; it slows
during capture and pauses while recognition processes the saved frames. Closing
the camera, leaving the tab or changing screens closes both preview trackers.
The overlay never appears in the raw camera frames used by the classifier.
The skeleton indicates detected hands, not whether a sign is correct. Device
performance still needs testing on physical phones.

Choose **Watch a sign reference**, open **Guide**, or tap a word in **Words**.
All 30 currently supported labels have a teaching-video link. Videos are from
ASL University / Dr. Bill Vicars, selected from the publisher's public
[video index](https://www.lifeprint.com/search/index.htm), with links to the
corresponding source pages. Videos stream through YouTube's privacy-enhanced
embed; Open video is available if embedding is blocked. No source video files
are hosted in this repository. Teaching variants can differ from the model's
training examples. The guide selection does not set a recognition target.

The classifier, exported weights, feature normalization, thresholds and capture
sampling are unchanged. The 32 classifier and nine preprocessing compatibility
checks still pass. These additions do not establish a new phone accuracy score.

## Build a message — 8 December 2026

The Translate screen includes an editable message card. After recognition, check
the suggestion and choose **Add “[word]” to message**. Only accepted predictions
from the active 30-word vocabulary can be added, and each result can be added
once. New attempts invalidate the old result while preserving the message.
Words are never added automatically. The reference selection does not affect it.

Type or edit up to 2,000 characters, then choose **Speak message**, **Copy**,
**Undo** or **Clear**. Clear can be undone. If clipboard access is unavailable,
the text is selected for manual copying. Device speech availability varies.
Messages stay in page memory, survive camera closure and navigation inside the
app, and clear on reload. No message storage, analytics or upload is added.
Combining words does not translate ASL grammar or recognize continuous signing.

## Current model and limitations

The phone uses the same frozen CAR prototype checkpoint as the latest laptop
version: SHA-256
`9387bdbf9f17a8174448c9244c2ba89a666554afca4986267107ba49c811b193`.
The vocabulary has 30 isolated ASL words; CAR replaces MOM. The network remains
LSTM64 → LSTM32 → Dense64 ReLU → Dense30 softmax. Dropout is inactive at inference.

Input is 30 × 150 normalized hand and six upper-body landmark features, with
schema `signspeak-landmarks-v3-aspect-height`. After the original normalization,
x/z coordinates are corrected using each captured image's actual width/height,
then each group is re-centered and scaled. Missing groups and pose visibility
are preserved. A single prediction batch contains the original sequence and its
anatomical mirror (hand/pose sides swapped and x reflected). The two probability
vectors are averaged. Confidence rounds to four decimals before the unchanged
80% acceptance threshold is applied. The inference fingerprint is
`113d5d5778e54aaa12a85676ff1c469e8793883d14871ad2ccb1706428139829`.

TensorFlow.js 4.22.0 and MediaPipe Tasks Vision 0.10.35 run in the browser. The
recognizer uses fresh Hand Landmarker and Pose Landmarker Lite trackers per
attempt. Preview trackers are separate. Capture, hand-active trimming,
round-to-even sampling and tracking-quality gates remain unchanged.

The frozen laptop prototype scored 2058/2242 (91.79%) on reused internal
regression clips; validation top-1 was 85.71%. These are not physical-phone
accuracy estimates. Its documented THIRSTY acceptance tradeoff remains:
82/97 accepted correct validation outputs versus 87/97 previously. Strict
readiness remains false; this is an assessed prototype for trials.

The updated browser implementation matched Python's labels, rounded confidence
and acceptance decisions in 68 compatibility cases. Maximum probability error
was 0.000000477. Thirty-five aspect-correction cases matched, as did nine prior
frame-selection/quality cases. Compatibility does not establish accuracy on
new signers, cameras or physical phones. Confirm results before using speech.
This recognizes isolated words, not continuous signing or ASL sentence grammar.

The earlier phone model is preserved in the preceding Git history and local
recovery backup. Model conversion exports weights; it does not train a model.

First use needs internet for model/library downloads. The service worker caches
the interface and reference catalog, not the complete ML runtime or YouTube
videos; offline recognition and reference playback are not promised.

## Attribution

- [PopSign](https://www.popsign.org/): source dataset for the trained classifier.
- [MediaPipe](https://github.com/google-ai-edge/mediapipe): hand and pose models/tools.
- [TensorFlow.js](https://github.com/tensorflow/tfjs): browser model inference.
- [ASL University](https://www.lifeprint.com/): public teaching-video references.

Raw datasets, training samples, webcam recordings, credentials, and Python
environments are not included in this demo repository.

## Hosting

Serve this directory with any static HTTPS host, or enable GitHub Pages for the
main branch, root folder. All app URLs are relative so project subpaths work.
For local inspection: `python -m http.server 5004 --bind 127.0.0.1`.

Model export checks and source development live in the separate SignSpeak FYP
research repository. The demo ships inference weights only (286,072 bytes).
