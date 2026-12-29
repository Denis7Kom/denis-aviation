const fs = require('fs'),
  vm = require('vm'),
  assert = require('assert'),
  path = require('path');
let image;
const surface = {
  width: 0,
  height: 0,
  getContext(kind) {
    return kind === '2d'
      ? {
          createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData: (data) => {
            image = data.data.slice();
          },
        }
      : null;
  },
};
const ctx = {
  window: {},
  document: { createElement: () => surface },
  Float32Array,
  Uint8ClampedArray,
  Math,
  Set,
  Object,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'aircraft-renderer.js'), 'utf8'), ctx);
const renderer = ctx.window.createAircraftRenderer();
assert.equal(renderer.mode, 'software-depth');
const red = {
    p: [
      [-10, -10, -10],
      [10, -10, 10],
      [10, 10, 10],
      [-10, 10, -10],
    ],
    color: [255, 0, 0],
  },
  blue = {
    p: [
      [-10, -10, 0],
      [10, -10, 0],
      [10, 10, 0],
      [-10, 10, 0],
    ],
    color: [0, 0, 255],
  };
const options = {
  width: 200,
  height: 160,
  dpr: 1,
  angle: 0,
  pitch: 0,
  scale: 5,
  focus: [0, 0, 0],
  gear: 0,
  transform: (p) => p,
};
assert(renderer.draw({ drawImage() {} }, [red, blue], options));
const sample = (x, y) => Array.from(image.slice((y * 200 + x) * 4, (y * 200 + x) * 4 + 4));
let a = sample(75, 77),
  b = sample(125, 77);
assert(a[0] > a[2] && a[3] === 255, 'left intersection shows nearer red plane');
assert(b[2] > b[0] && b[3] === 255, 'right intersection shows nearer blue plane');
const first = image.slice();
renderer.draw({ drawImage() {} }, [blue, red], options);
assert.deepEqual(image, first, 'depth occlusion is independent of draw order');
assert.equal(sample(0, 0)[3], 0, 'background remains transparent');
for (const kind of ['spoiler', 'aileron', 'elevator']) {
  let calls = 0;
  renderer.draw({ drawImage() {} }, [{ ...red, part: { kind } }], {
    ...options,
    transform: (p) => {
      calls++;
      return p;
    },
  });
  assert(calls > 0, `${kind} must be transformed in software rendering`);
}
// DA-FR-315: without perspective a nearer plane covers a further one of the same size exactly.
const plane = (z, color) => ({ p: blue.p.map(([x, y]) => [x, y, z]), color });
const parallel = { ...options, perspective: 0 };
const covered = () => {
  const seen = new Set();
  for (let i = 0; i < image.length; i += 4) if (image[i + 3]) seen.add(image[i] > image[i + 2]);
  return [...seen];
};
for (const faces of [
  [plane(-30, [255, 0, 0]), plane(30, [0, 0, 255])],
  [plane(30, [0, 0, 255]), plane(-30, [255, 0, 0])],
]) {
  renderer.draw({ drawImage() {} }, faces, parallel);
  assert.deepEqual(covered(), [true], 'only the nearer red plane is seen');
}
const extent = () => {
  let count = 0;
  for (let i = 3; i < image.length; i += 4) count += image[i] ? 1 : 0;
  return count;
};
const near = extent();
renderer.draw({ drawImage() {} }, [plane(30, [0, 0, 255])], parallel);
assert.equal(extent(), near, 'distance does not change the size');
renderer.draw({ drawImage() {} }, [red, blue], parallel);
a = sample(75, 77);
b = sample(125, 77);
assert(a[0] > a[2] && b[2] > b[0], 'planes that cross are hidden per pixel without perspective');
const banked = { ...options, roll: 0.18 };
renderer.draw({ drawImage() {} }, [red], banked);
const staticImage = image.slice();
renderer.draw({ drawImage() {} }, [{ ...red, part: { kind: 'slat' } }], banked);
assert.deepEqual(image, staticImage, 'bank moves fixed wing and stationary slat identically');
console.log(
  'PASS: intersecting surfaces occlude per pixel, submission order has no effect, transparent background, WebGL-free fallback',
);
