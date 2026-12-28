import { createEarth, type Land } from './scene.ts';

// app.js reads this file when a globe comes near and draws its flat Earth until then.
Object.assign(window, { DKEarth: (land: Land) => createEarth(land) });
