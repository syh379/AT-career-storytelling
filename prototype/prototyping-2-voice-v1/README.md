# prototyping-2-voice-v1

A frontend-only, prerecorded walkthrough: press play to hear the original recording, switch it to a new voice, post it. Every screen carries a "Demo - prerecorded" label. Open `prototyping-2-voice-v1.html`. It is one self-contained file, so it can be shared on its own.

Nobody speaks, nothing is recorded or uploaded, and no voice is converted live.

The story is "My first class at college": a real recording and two ElevenLabs Voice Changer versions (Mike and Dan). Alan is listed as "Coming soon" until there is a clip.

## Editing

`source.html`, `app.js`, `stories.js`, `style.css` and `audio/` are the source. After a change, run `python3 build.py` to rebuild the shareable file. Don't edit that file by hand, and don't share `source.html`, which is blank without the rest of the folder.

## Add a clip

1. Run the original recording through ElevenLabs Voice Changer, so the timing stays the same.
2. Put the file in `audio/`.
3. In `stories.js`, give the voice a `clip` path, for example `clip: 'audio/first-class-alan.mp3'`.
4. Run `python3 build.py`.
