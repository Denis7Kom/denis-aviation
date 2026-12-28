import { magnetic } from './pointer.ts';
import { openPhotos } from './photos.ts';
import { flap } from './split-flap.ts';
import { turnWithScroll } from './hangar.ts';

// Movement of the page «Полёты» (DA-FR-234 to 237). Without this file the page is complete.
magnetic(document, '.schedule-buy');
flap(document.querySelector<HTMLElement>('[data-schedule-list]'));
openPhotos(document.querySelector<HTMLDialogElement>('#gallery-dialog'));
turnWithScroll(document.querySelector<HTMLElement>('.model-wrap'));
