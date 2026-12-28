// The surface: land and sea from one texture, day and night by the sun, a glint on the water and
// the thin blue edge of the air (DA-FR-238).
export const surface = {
  vertex: /* glsl */ `
    varying vec2 place;
    varying vec3 outward;
    varying vec3 seen;
    void main() {
      place = uv;
      outward = normalize(position);
      seen = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragment: /* glsl */ `
    uniform sampler2D ground;
    uniform vec3 sun;
    uniform vec3 sunSeen;
    varying vec2 place;
    varying vec3 outward;
    varying vec3 seen;
    void main() {
      vec4 texel = texture2D(ground, place);
      float land = texel.r;
      float coast = texel.g;
      vec3 sea = mix(vec3(0.020, 0.075, 0.140), vec3(0.030, 0.130, 0.235), seen.z);
      vec3 color = mix(sea, vec3(0.150, 0.310, 0.430), land) + coast * vec3(0.20, 0.27, 0.30);
      float light = dot(normalize(outward), sun);
      float day = smoothstep(-0.14, 0.24, light);
      // The night keeps enough light to read the coasts.
      color *= mix(0.62, 1.0, day);
      // Dusk is a warm narrow belt between the two.
      float dusk = smoothstep(-0.16, 0.0, light) * smoothstep(0.2, 0.02, light);
      color += dusk * vec3(0.16, 0.075, 0.02);
      vec3 glance = reflect(-sunSeen, normalize(seen));
      color += (1.0 - land) * day * pow(max(glance.z, 0.0), 26.0) * vec3(0.30, 0.40, 0.46);
      float edge = pow(1.0 - max(seen.z, 0.0), 3.2);
      color += edge * mix(0.35, 1.0, day) * vec3(0.24, 0.55, 0.95);
      gl_FragColor = vec4(color, 1.0);
    }`,
};

// The air above the edge, thinner with height and brighter over the day.
export const air = {
  vertex: /* glsl */ `
    varying vec2 plane;
    void main() {
      plane = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragment: /* glsl */ `
    uniform vec3 sunSeen;
    varying vec2 plane;
    void main() {
      float height = length(plane) - 1.0;
      if (height < -0.02 || height > 0.2) discard;
      float day = smoothstep(-0.5, 0.6, dot(normalize(plane), sunSeen.xy));
      float haze = exp(-max(height, 0.0) * 26.0) * smoothstep(0.2, 0.1, height);
      float strength = haze * mix(0.28, 0.85, day) * smoothstep(-0.02, 0.0, height);
      gl_FragColor = vec4(vec3(0.33, 0.66, 1.0) * strength, strength);
    }`,
};
