import {
  Map as WorldMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';
import type { Feature, Geometry } from 'geojson';
import css from 'maplibre-gl/dist/maplibre-gl.css';
import { bounds, course, flown, parts, type Flight, type Moment, type Place } from './route.ts';

type Options = {
  flight: Flight;
  ends: [index: number, name: string][];
  land: Place[][][];
  plane: string;
  still: boolean;
  words: Record<'title' | 'zoomIn' | 'zoomOut' | 'north' | 'wheel' | 'command' | 'fingers', string>;
};

// The library asks its worker from the site itself, never from another server.
const root = new URL('.', (document.currentScript as HTMLScriptElement).src);
setWorkerUrl(new URL('vendor/maplibre-gl/maplibre-gl-worker.js?v=6.23.1', root).href);
const style = document.createElement('style');
style.textContent = css;
// Before the styles of the site, so that they win.
document.head.prepend(style);

const shape = (geometry: Geometry): Feature => ({
  type: 'Feature',
  properties: {},
  geometry,
});
const lines = (coordinates: Place[][]) => shape({ type: 'MultiLineString', coordinates });

// The track on a map that can be moved, turned and brought near (DA-FR-240).
async function openWorld(host: HTMLElement, { flight, ends, land, words, ...options }: Options) {
  const { known, gaps } = parts(flight);
  const map = new WorldMap({
    container: host,
    bounds: bounds(flight),
    fitBoundsOptions: { padding: 48, maxZoom: 7 },
    maxZoom: 9,
    attributionControl: false,
    // The page of the window goes on with one finger or the wheel.
    cooperativeGestures: true,
    reduceMotion: options.still,
    locale: {
      'Map.Title': words.title,
      'NavigationControl.ZoomIn': words.zoomIn,
      'NavigationControl.ZoomOut': words.zoomOut,
      'NavigationControl.ResetBearing': words.north,
      'CooperativeGesturesHandler.WindowsHelpText': words.wheel,
      'CooperativeGesturesHandler.MacHelpText': words.command,
      'CooperativeGesturesHandler.MobileHelpText': words.fingers,
    },
    style: {
      version: 8,
      projection: { type: 'globe' },
      sources: {
        land: {
          type: 'geojson',
          data: shape({ type: 'MultiPolygon', coordinates: land }),
        },
        way: { type: 'geojson', data: lines(known.map(({ way }) => way)) },
        gaps: { type: 'geojson', data: lines(gaps) },
        flown: { type: 'geojson', data: lines([]) },
      },
      layers: [
        { id: 'sea', type: 'background', paint: { 'background-color': '#071726' } },
        { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#1b3547' } },
        {
          ...{ id: 'coast', type: 'line', source: 'land' },
          paint: { 'line-color': '#3d6078', 'line-width': 1 },
        },
        {
          ...{ id: 'way', type: 'line', source: 'way' },
          paint: { 'line-color': '#7d9bb8', 'line-width': 1.5 },
        },
        {
          ...{ id: 'gaps', type: 'line', source: 'gaps' },
          paint: { 'line-color': '#7d9bb8', 'line-width': 1.5, 'line-dasharray': [2, 4] },
        },
        {
          ...{ id: 'flown', type: 'line', source: 'flown' },
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#73baff', 'line-width': 3 },
        },
      ],
    },
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const late = setTimeout(() => reject(new Error('The map did not open.')), 12000);
      map.once('load', () => {
        clearTimeout(late);
        resolve();
      });
      map.once('error', ({ error }) => {
        clearTimeout(late);
        reject(error);
      });
    });
  } catch (error) {
    map.remove();
    throw error;
  }
  map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
  for (const [index, name] of ends) {
    const point = flight.track.at(index);
    if (!point) continue;
    const label = document.createElement('span');
    label.className = 'replay-place';
    label.textContent = name;
    new Marker({ element: label, anchor: 'top', offset: [0, -6] })
      .setLngLat([point.longitude, point.latitude])
      .addTo(map);
  }
  const drawing = document.createElement('div');
  drawing.innerHTML = `<svg viewBox="-15 -15 30 30" width="34" height="34" aria-hidden="true"><path class="replay-plane" d="${options.plane}"/></svg>`;
  const plane = new Marker({ element: drawing, rotationAlignment: 'map', pitchAlignment: 'map' })
    .setLngLat(known[0]!.way[0]!)
    .addTo(map);
  return {
    move(now: Moment) {
      plane.setLngLat([now.longitude, now.latitude]);
      const angle = course(flight, now);
      if (angle !== null) plane.setRotation(angle);
      map.getSource<GeoJSONSource>('flown')?.setData(lines(flown(flight, known, now)));
    },
    remove: () => map.remove(),
  };
}

// The replay reads this file when the passenger asks for the map.
Object.assign(window, { DKReplayMap: openWorld });
