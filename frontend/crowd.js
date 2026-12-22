import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const jackets = ['#233249', '#2c3940', '#121e28', '#416282', '#d9dcda', '#a6a69a',
  '#591f30', '#32616a', '#69717c', '#b78349', '#273937', '#42578c'];
const skinTones = ['#e7bb9b', '#c88f70', '#a36b52', '#794c3c', '#58382d', '#e2a88a'];
const hairColors = ['#221c1b', '#382a22', '#7b6049', '#a09478', '#232322'];

function shape(x, y, z, width, height, depth, yaw = 0) {
  return new T.SphereGeometry(1, 8, 5).scale(width, height, depth)
    .rotateY(yaw).translate(x, y, z);
}

function combine(parts) {
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return geometry;
}

export function createCrowd(backgroundSeats, sectionSeats) {
  const group = new T.Group();
  const time = { value: 0 };
  const material = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .92 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.crowdTime = time;
    shader.vertexShader = 'uniform float crowdTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 origin = instanceMatrix[3].xyz;
        float seed = fract(sin(dot(origin.xz, vec2(19.73, 73.13))) * 4831.83);
        float motion = sin(crowdTime * (0.65 + seed) + seed * 47.0);
        float shift = smoothstep(0.75, 1.0, motion) * step(0.78, seed);
        float weight = smoothstep(0.38, 1.18, position.y);
        transformed.x += weight * shift * (seed > 0.89 ? 0.09 : -0.09);
        transformed.z -= weight * shift * 0.11;
      #endif
    `);
  };

  const makeParts = (detailed) => [
    [combine([
      shape(0, .76, .13, .25, .30, .18),
      shape(-.23, .69, .085, .085, .20, .092),
      shape(.23, .69, .085, .085, .20, .092),
      ...(detailed ? [
        shape(-.21, .51, -.065, .08, .075, .16),
        shape(.21, .51, -.065, .08, .075, .16),
      ] : []),
    ]), jackets],
    [combine([
      shape(-.115, .43, -.13, .105, .095, .245, -.12),
      shape(.115, .43, -.13, .105, .095, .245, .12),
      ...(detailed ? [
        shape(-.14, .23, -.32, .083, .23, .086),
        shape(.14, .23, -.32, .083, .23, .086),
      ] : []),
    ]), ['#263043', '#293339', '#3b4858', '#4b4239', '#53555a']],
    [shape(0, 1.145, .10, .113, .145, .106), skinTones],
    [shape(0, 1.215, .135, .116, .094, .105), hairColors],
  ];

  let state = 9071;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };

  const fullBowl = backgroundSeats.filter(({ p }) => {
    // Break up occupancy by block, with a denser home end and more gaps up top.
    const homeEnd = p.z < 0 ? .12 : 0;
    const upperTier = p.y > 9.8 ? .14 : 0;
    const blockVariation = .08 * Math.cos(p.x * .22 + p.z * .17);
    return random() < .76 + homeEnd - upperTier + blockVariation;
  });

  const transform = new T.Object3D();
  function populate(records, target, detailed) {
    const parts = makeParts(detailed);
    const people = records.map(({ p }) => ({
      p,
      scale: .88 + random() * .19,
      yaw: Math.atan2(p.x * .3, p.z) + (random() - .5) * .32,
      colors: parts.map(([, palette]) => new T.Color(palette[Math.floor(random() * palette.length)])),
    }));
    parts.forEach(([geometry], partIndex) => {
      const mesh = new T.InstancedMesh(geometry, material, people.length);
      people.forEach(({ p, scale, yaw, colors }, index) => {
        transform.position.copy(p);
        transform.rotation.set(0, yaw, 0);
        transform.scale.setScalar(scale);
        transform.updateMatrix();
        mesh.setMatrixAt(index, transform.matrix);
        mesh.setColorAt(index, colors[partIndex]);
      });
      // Nearby figures benefit from contact shadows. On distant figures subpixel
      // shadow edges can shimmer during camera movement.
      mesh.receiveShadow = detailed;
      target.add(mesh);
    });
  }

  populate(fullBowl, group, false);
  const neighbors = new T.Group();
  populate(sectionSeats, neighbors, true);
  neighbors.visible = false;
  group.add(neighbors);

  return { group, neighbors, time };
}
