export type Engine = 'hyperframes' | 'remotion' | 'cinematic-code';
export type AssetKind = 'image' | 'video' | 'audio' | 'document';

export interface Scene {
  id: string;
  title: string;
  start: number;
  duration: number;
  narration: string;
  visual: string;
  camera: string;
  onScreenText: string;
  color: string;
  transition: string;
}

export interface VideoProject {
  schemaVersion: 1;
  id: string;
  title: string;
  idea: string;
  duration: number;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
  engine: Engine;
  visualBible: string;
  script: string;
  scenes: Scene[];
  updatedAt: string;
}

export interface ProviderStatus {
  id: string;
  label: string;
  configured: boolean;
  source: 'environment' | 'encrypted-store' | 'not-configured';
  model: string;
  localOnly?: boolean;
}

export const demoProject: VideoProject = {
  schemaVersion: 1,
  id: 'demo-antikythera',
  title: 'The Antikythera Mechanism',
  idea: 'A 45-second cinematic documentary about the 2,000-year-old astronomical computer.',
  duration: 45,
  aspectRatio: '9:16',
  engine: 'cinematic-code',
  visualBible: 'Near-black archive; oxidized bronze and warm parchment; precise scientific typography; macro details; slow, deliberate camera moves. Demo direction only—no archival or generated media is included.',
  script: 'In 1901, divers exploring a Roman shipwreck found a corroded lump of bronze. Hidden inside was a machine unlike anything thought possible for the ancient world. More than thirty interlocking gears tracked the motions of the Sun and Moon—and predicted eclipses. Built over two thousand years ago, the Antikythera Mechanism was a hand-powered model of the cosmos. Its maker is unknown. Its ingenuity is not.',
  scenes: [
    { id: 's1', title: 'A discovery in the deep', start: 0, duration: 7, narration: 'In 1901, divers exploring a Roman shipwreck found a corroded lump of bronze.', visual: 'A dark archive gives way to a submerged silhouette and a small bronze fragment.', camera: 'Slow push-in', onScreenText: 'AEGEAN SEA · 1901', color: '#92754d', transition: 'Fade through black' },
    { id: 's2', title: 'A machine concealed', start: 7, duration: 7, narration: 'Hidden inside was a machine unlike anything thought possible for the ancient world.', visual: 'Oxidized bronze texture with a narrow beam revealing gear-like contours.', camera: 'Macro dolly-in', onScreenText: 'A MACHINE, LOST TO TIME', color: '#b69a66', transition: 'Match cut' },
    { id: 's3', title: 'Gears of the cosmos', start: 14, duration: 8, narration: 'More than thirty interlocking gears tracked the motions of the Sun and Moon—and predicted eclipses.', visual: 'A restrained schematic of nested gear rings and orbital paths.', camera: 'Orbit right', onScreenText: 'SUN · MOON · ECLIPSES', color: '#c4aa78', transition: 'Cross dissolve' },
    { id: 's4', title: 'A model of the heavens', start: 22, duration: 8, narration: 'Built over two thousand years ago, the Antikythera Mechanism was a hand-powered model of the cosmos.', visual: 'Parchment technical drawing layered over dark bronze, with measured annotations.', camera: 'Pan across diagram', onScreenText: 'A HAND-POWERED COSMOS', color: '#aa8e5e', transition: 'Ink reveal' },
    { id: 's5', title: 'The unknown maker', start: 30, duration: 7, narration: 'Its maker is unknown. Its ingenuity is not.', visual: 'A final silhouette of the mechanism recedes into black.', camera: 'Slow pull-back', onScreenText: 'THE ANTIKYTHERA MECHANISM', color: '#d0b77f', transition: 'Fade out' },
  ],
  updatedAt: new Date().toISOString(),
};

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60).toString().padStart(2, '0')}:${(safe % 60).toString().padStart(2, '0')}`;
}
