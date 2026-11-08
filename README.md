# SignSpeak browser prototype

[Open SignSpeak](https://aminle.github.io/signspeak-demo/) on your phone or computer.

An experimental 30-word ASL sign-to-text-and-speech prototype. Open the site in
Safari or Chrome, allow the camera, wait for the tools to download, and capture
one sign. Place the phone on a stable surface so both hands are free.

The site is static and can run on GitHub Pages. No Python server or account is
required for visitors. Camera images and landmarks remain in browser memory and
are discarded after each attempt. There is no analytics or recording upload.
GitHub serves the app; jsDelivr serves libraries; Google serves detector models.
The device/browser speech service controls text-to-speech behavior.

## Model and limitations

The inference weights are exported from SignSpeak's frozen epoch-5 PopSign VIDEO
baseline. The network is LSTM64 → LSTM32 → Dense64 ReLU → Dense30 softmax.
Dropout has no effect at inference. Model input is 30 × 150 normalized hand and
upper-body features with schema `signspeak-landmarks-v2`.

The browser uses TensorFlow.js 4.22.0 and MediaPipe Tasks Vision 0.10.35 with
Hand Landmarker (2 hands) and Pose Landmarker Lite (1 pose). It processes up to
30 sampled camera frames after a two-second capture. Preview mirroring is only
visual. A fresh VIDEO tracker is created for each attempt. The Python trim,
round-to-even resampling, normalization, and coverage rules are ported to JS.

The original Python model scored 78.74% top-1 on 2,281 videos from a custom
signer-disjoint PopSign split. This is not the mobile/browser accuracy. The
browser version needs broader Android/iPhone and signer testing. Word confusions
remain; confidence is not calibrated correctness. Confirm before using Speak.
This is isolated-word recognition, not sentence translation or an interpreter.

The exported classifier matched Python's top prediction in 32 verification cases
(30 held-out feature sequences plus two synthetic inputs), with a maximum
probability difference of 0.000000537. Nine preprocessing checks matched frame
selection and tracking-quality decisions. Chrome also loaded both landmark
detectors, processed 15 blank frames, and correctly rejected the empty capture.
These are compatibility checks, not a new accuracy evaluation or phone benchmark.

First use needs internet for model/library downloads. The service worker caches
the interface, not the complete ML runtime; offline recognition is not promised.

## Attribution

- [PopSign](https://www.popsign.org/): source dataset for the trained classifier.
- [MediaPipe](https://github.com/google-ai-edge/mediapipe): hand and pose models/tools.
- [TensorFlow.js](https://github.com/tensorflow/tfjs): browser model inference.

Raw datasets, training samples, webcam recordings, credentials, and Python
environments are not included in this demo repository.

## Hosting

Serve this directory with any static HTTPS host, or enable GitHub Pages for the
main branch, root folder. All app URLs are relative so project subpaths work.
For local inspection: `python -m http.server 5004 --bind 127.0.0.1`.

Model export checks and source development live in the separate SignSpeak FYP
research repository. The demo ships inference weights only (286,072 bytes).
