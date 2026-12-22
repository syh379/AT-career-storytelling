/* Everything you'd want to change lives here: the story, its recording and the voices.
   A voice with no `clip` is listed but can't be picked ("Coming soon").
   To turn one on, put the file in audio/ and add its path. `orb` is three colors for the round picture. */
window.DEMO = {
  question: 'What was your first class at college like?',
  title: 'My first class at college',
  hook: 'Two thousand students, impossible to concentrate.', /* one line from the recording */
  /* Made-up neighbors, so the post lands in a feed. They fade out and can't be played. */
  others: [
    { title: 'An hour in the wrong room', hook: 'I was too embarrassed to get up.', who: 'Nadia', role: 'Sophomore' },
    { title: 'Nine of us and a whiteboard', hook: 'There was nowhere to hide.', who: 'Arun', role: 'Senior' }
  ],
  original: 'audio/first-class-original.m4a',
  /* What is said, word by word, with the second each word starts: [['I', 0.25], ['got', 0.4], ...].
     Voice Changer keeps the timing, so this fits every voice. Empty = no transcript shown. */
  transcript: [
    ['I', 0.22], ['took', 0.42], ['in', 0.65], ['college', 0.8], ['was', 1.22], ['Data', 2.0], ['Eight,', 2.17],
    ['Intro', 3.1], ['to', 3.45], ['Data', 3.58], ['Science.', 3.82],
    ['Class', 6.74], ['was', 7.02], ['held', 7.21], ['at', 7.44], ['the', 9.9], ['TEDx', 10.1], ['Hall.', 10.49],
    ['It', 11.22], ['was', 11.32], ['crazy.', 11.53],
    ['Two', 12.16], ['thousand', 12.4], ['students,', 12.65], ['impossible', 13.38], ['to', 13.76], ['concentrate.', 13.97],
    ['It', 15.96], ['was', 16.08], ['pretty', 16.17], ['fun', 16.33], ['though.', 16.5]
  ],
  /* What the clips were made with in ElevenLabs. Shown under Settings, read-only. */
  settings: [
    { label: 'Model', value: 'Voice Changer v2', as: 'box' },
    { label: 'Stability', value: '50%', as: 'slider' },
    { label: 'Similarity boost', value: '75%', as: 'slider' },
    { label: 'Style', value: '0%', as: 'slider' },
    { label: 'Speed', value: '1', as: 'pill' },
    { label: 'Speaker boost', value: 'Enabled', as: 'switch' }
  ],
  voices: [
    { name: 'Mike', style: 'Animation, Explainers & Gaming', accent: 'American', orb: ['#dfe6d2', '#8fa68c', '#8db4e2'], clip: 'audio/first-class-mike.mp3' },
    { name: 'Dan', style: 'Friendly, Relaxed & Real', accent: '', orb: ['#f0dcb4', '#6f7f5c', '#d9a35f'], clip: 'audio/first-class-dan.mp3' },
    { name: 'Alan', style: 'Warm & Conversational Commercial', accent: 'American', orb: ['#b98a94', '#1f3a2f', '#54303f'] }
  ]
};
