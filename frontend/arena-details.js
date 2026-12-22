import * as T from 'three';

export function seatReflections(renderer) {
  const texture = display(256, 128, (ink, w, h) => {
    const fill = ink.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, '#435772');
    fill.addColorStop(.35, '#1b293d');
    fill.addColorStop(.60, '#101720');
    fill.addColorStop(1, '#303737');
    ink.fillStyle = fill;
    ink.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      ink.fillStyle = '#d6e5f7';
      ink.fillRect(x + 3, 42, 9, 3);
      ink.fillStyle = '#bc8750';
      ink.fillRect(x + 2, 62, 12, 2);
    }
  });
  texture.mapping = T.EquirectangularReflectionMapping;
  const generator = new T.PMREMGenerator(renderer);
  const reflections = generator.fromEquirectangular(texture);
  generator.dispose();
  texture.dispose();
  return reflections.texture;
}

function display(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function arenaDisplays(scene, fascia, event) {
  const [home, away] = event.name.toUpperCase().split(' VS. ');
  const scoreboard = display(1024, 256, (ink, w, h) => {
    const base = ink.createLinearGradient(0, 0, w, 0);
    base.addColorStop(0, '#102f58');
    base.addColorStop(.5, '#081626');
    base.addColorStop(1, '#173650');
    ink.fillStyle = base;
    ink.fillRect(0, 0, w, h);
    ink.fillStyle = '#881e31';
    ink.fillRect(0, 0, w, 7);
    ink.fillRect(0, 213, w, 43);
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.fillStyle = '#f6edda';
    ink.font = 'bold 19px sans-serif';
    ink.fillText(event.venue.toUpperCase(), 512, 35);
    ink.fillText('ICE HOCKEY', 512, 235);
    ink.font = 'bold 24px sans-serif';
    ink.fillText(home, 221, 101);
    ink.fillText(away, 803, 101);
    ink.font = 'bold 59px sans-serif';
    ink.fillText('0   :   0', 512, 132);
    ink.font = '18px monospace';
    ink.fillStyle = '#d9a76d';
    ink.fillText('PUCK DROP 19:30', 512, 183);
    ink.fillRect(379, 83, 2, 95);
    ink.fillRect(642, 83, 2, 95);
  });

  const scoreboardGroup = new T.Group();
  scoreboardGroup.name = 'Centre-hung scoreboard';
  const caseMaterial = new T.MeshStandardMaterial({ color: '#111924', roughness: .54, metalness: .22 });
  const screen = new T.MeshBasicMaterial({ map: scoreboard, toneMapped: false });
  const housing = new T.Mesh(new T.BoxGeometry(7.8, 3.45, 7.8), caseMaterial);
  housing.position.set(0, 17.7, 0);
  scoreboardGroup.add(housing);
  const panelsGeometry = new T.PlaneGeometry(7.56, 2.90);
  const bottomTrim = new T.Mesh(new T.BoxGeometry(7.86, .20, 7.86),
    new T.MeshStandardMaterial({ color: '#8b2343', emissive: '#571129', emissiveIntensity: .6 }));
  bottomTrim.position.y = 16.07;
  scoreboardGroup.add(bottomTrim);
  for (let side = 0; side < 4; side++) {
    const angle = side * Math.PI / 2;
    const face = new T.Mesh(panelsGeometry, screen);
    face.position.set(Math.sin(angle) * 3.916, 17.7, Math.cos(angle) * 3.916);
    face.rotation.y = angle;
    scoreboardGroup.add(face);
  }
  scene.add(scoreboardGroup);

  const panels = display(1024, 80, (ink, w, h) => {
    ink.fillStyle = '#0d213a';
    ink.fillRect(0, 0, w, h);
    ink.fillStyle = '#a62b41';
    ink.fillRect(346, 0, 294, h);
    ink.fillStyle = '#e8dbc3';
    ink.font = 'bold 30px sans-serif';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.fillText('MERIDIAN TIDE', 173, 40);
    ink.fillText('MATCHDAY', 493, 40);
    ink.fillText('MERIDIAN ICE HALL', 832, 40);
  });
  panels.wrapS = T.RepeatWrapping;
  const uv = fascia.attributes.uv;
  const pairs = uv.count / 2;
  for (let i = 0; i < pairs; i++) {
    const u = i / (pairs - 1) * 24;
    uv.setXY(i * 2, u, 0);
    uv.setXY(i * 2 + 1, u, 1);
  }
  scene.add(new T.Mesh(fascia, new T.MeshBasicMaterial({
    map: panels, side: T.DoubleSide, toneMapped: false,
  })));

  const ceiling = new T.Group();
  const steel = new T.MeshStandardMaterial({ color: '#29384b', roughness: .72 });
  const ceilingMat = new T.MeshStandardMaterial({ color: '#171d28', roughness: .92 });
  const lamp = new T.MeshBasicMaterial({ color: '#edf2ff', toneMapped: false });
  const box = new T.BoxGeometry(1, 1, 1);
  function member(mat, x, y, z, w, h, d) {
    const mesh = new T.Mesh(box, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    ceiling.add(mesh);
    return mesh;
  }
  member(ceilingMat, 0, 25.5, 0, 130, .48, 104);
  for (const z of [-33, -23, -13, 0, 13, 23, 33]) {
    member(steel, 0, 24.9, z, 112, .25, .18);
    member(steel, 0, 22.3, z, 104, .21, .16);
    for (let x = -48; x <= 48; x += 6) {
      const brace = member(steel, x, 23.6, z, .11, 6.55, .17);
      brace.rotation.z = (x % 12 ? -1 : 1) * 1.16;
      if (Math.abs(x) <= 36 && x % 12 === 0) {
        member(lamp, x, 22.16, z, .49, .085, .38);
      }
    }
  }
  for (const x of [-2.6, 2.6]) {
    for (const z of [-2.6, 2.6]) member(steel, x, 21.11, z, .055, 3.5, .055);
  }
  scene.add(ceiling);
  return { ceiling, scoreboard: scoreboardGroup };
}
