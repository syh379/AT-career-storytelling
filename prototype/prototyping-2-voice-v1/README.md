# prototyping-2-voice-v1

A frontend-only, prerecorded walkthrough: press play to hear the original recording, switch it to a new voice, post it. Every screen carries a "Demo - prerecorded" label. Open `prototyping-2-voice-v1.html`, or serve the folder to get real waveforms.

Nobody speaks, nothing is recorded or uploaded, and no voice is converted live.

The story is "My first class at college": a real recording and two ElevenLabs Voice Changer versions (Mike and Dan). Alan is listed as "Coming soon" until there is a clip.

## Add a clip

1. Run the original recording through ElevenLabs Voice Changer, so the timing stays the same.
2. Put the file in `audio/`.
3. In `stories.js`, give the voice a `clip` path, for example `clip: 'audio/first-class-alan.mp3'`.
