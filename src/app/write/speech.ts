// Browser speech recognition (Chrome, Edge, Safari). Only the words come back; no audio is recorded or sent anywhere.
type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
export type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> };
export type Rec = { start(): void; stop(): void; onresult: ((e: SpeechEvent) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null; continuous: boolean; interimResults: boolean };
type RecCtor = new () => Rec;
export const speechCtor = (): RecCtor | undefined => { const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor }; return w.SpeechRecognition || w.webkitSpeechRecognition; };
export const tid = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
