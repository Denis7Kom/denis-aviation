import {
  CanvasTexture,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { air, surface } from './shaders.ts';
import { subsolarPoint } from './sun.ts';

type Ring = Array<[longitude: number, latitude: number]>;
export type Land = Ring[][];

const DEGREE = Math.PI / 180;
const EDGE = 1.2;
const LARGEST = 1280;
const MINUTE = 60_000;

// Red is land, green is its coast.
function groundTexture(land: Land): CanvasTexture {
  const canvas = document.createElement('canvas');
  // A phone shows a small globe: a quarter of the texture is as sharp there.
  canvas.width = Math.min(innerWidth, innerHeight) < 700 ? 2048 : 4096;
  canvas.height = canvas.width / 2;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const unit = canvas.width / 360;
  context.fillStyle = '#f00';
  context.strokeStyle = '#ff0';
  context.lineWidth = 0.21 * unit;
  for (const polygon of land) {
    context.beginPath();
    for (const ring of polygon) {
      ring.forEach(([longitude, latitude], index) => {
        const [x, y] = [(longitude + 180) * unit, (90 - latitude) * unit];
        if (index) context.lineTo(x, y);
        else context.moveTo(x, y);
      });
      context.closePath();
    }
    context.fill('evenodd');
    context.stroke();
  }
  return new CanvasTexture(canvas);
}

// The place of a point on the sphere of Three.js, whose texture begins at 180° W.
const onSphere = (latitude: number, longitude: number) =>
  new Vector3(
    Math.cos(latitude * DEGREE) * Math.cos(longitude * DEGREE),
    Math.sin(latitude * DEGREE),
    -Math.cos(latitude * DEGREE) * Math.sin(longitude * DEGREE),
  );

export type View = {
  x: number;
  y: number;
  radius: number;
  latitude: number;
  longitude: number;
  /** Day and night of this minute; without it the light falls from the upper left. */
  now?: boolean;
};

// The Earth under the points, names and lines that the page draws itself (DA-FR-238). One scene
// serves both globes: it is drawn aside and copied under them, so that the pressed places stay.
export function createEarth(
  land: Land,
): (context: CanvasRenderingContext2D, view: View) => boolean {
  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new OrthographicCamera(-EDGE, EDGE, EDGE, -EDGE, 0.1, 10);
  camera.position.z = 3;
  const ground = groundTexture(land);
  ground.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const light = { sun: { value: new Vector3() }, sunSeen: { value: new Vector3() } };
  const earth = new Mesh(
    new SphereGeometry(1, 128, 64),
    new ShaderMaterial({
      uniforms: { ...light, ground: { value: ground } },
      vertexShader: surface.vertex,
      fragmentShader: surface.fragment,
    }),
  );
  const halo = new Mesh(
    new PlaneGeometry(2 * EDGE, 2 * EDGE),
    new ShaderMaterial({
      uniforms: { sunSeen: light.sunSeen },
      vertexShader: air.vertex,
      fragmentShader: air.fragment,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    }),
  );
  halo.position.z = -1.5;
  scene.add(halo, earth);
  let size = 0;
  let minute = 0;
  let noon = new Vector3();
  let lost = false;
  // A still globe is one picture: the shader runs again only for another view (DA-FR-295).
  const stills = new WeakMap<
    HTMLCanvasElement,
    { view: string; picture: HTMLCanvasElement | null }
  >();
  renderer.domElement.addEventListener('webglcontextlost', () => (lost = true));

  return (context, { x, y, radius, latitude, longitude, now }) => {
    if (lost) return false;
    const wanted = Math.min(LARGEST, Math.ceil(2 * EDGE * radius * context.getTransform().a));
    if (wanted > size) {
      size = wanted;
      renderer.setSize(size, size, false);
    }
    const current = now ? Math.floor(Date.now() / MINUTE) : 0;
    const view = [size, wanted, latitude, longitude, current].join();
    const half = radius * EDGE;
    const copy = (picture: HTMLCanvasElement) => {
      context.drawImage(picture, x - half, y - half, 2 * half, 2 * half);
      return true;
    };
    const still = stills.get(context.canvas);
    if (still?.view === view && still.picture) return copy(still.picture);
    // The chosen place comes to the middle: first around the axis, then up or down.
    earth.rotation.set(latitude * DEGREE, -Math.PI / 2 - longitude * DEGREE, 0);
    earth.updateMatrixWorld();
    if (now) {
      if (current !== minute) {
        minute = current;
        const point = subsolarPoint(current * MINUTE);
        noon = onSphere(point.latitude, point.longitude);
      }
      light.sun.value.copy(noon);
      light.sunSeen.value.copy(noon).transformDirection(earth.matrixWorld);
    } else {
      light.sunSeen.value.set(-0.45, 0.5, 0.74).normalize();
      light.sun.value
        .copy(light.sunSeen.value)
        .transformDirection(earth.matrixWorld.clone().invert());
    }
    renderer.render(scene, camera);
    // A moving globe is not kept: the second frame of the same view says that it stands still.
    let picture: HTMLCanvasElement | null = null;
    if (still?.view === view) {
      picture = document.createElement('canvas');
      picture.width = picture.height = size;
      picture.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
    }
    stills.set(context.canvas, { view, picture });
    return copy(renderer.domElement);
  };
}
