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
  const [home = 'MERIDIAN FC', away = 'HARBOUR ATHLETIC'] = event.name.toUpperCase().split(' VS. ');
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
    ink.fillText('MERIDIAN STADIUM', 512, 35);
    ink.fillText('MATCHDAY', 512, 235);
    ink.font = 'bold 24px sans-serif';
    ink.fillText(home, 221, 101);
    ink.fillText(away, 803, 101);
    ink.font = 'bold 59px sans-serif';
    ink.fillText('0   :   0', 512, 132);
    ink.font = '18px monospace';
    ink.fillStyle = '#d9a76d';
    ink.fillText('PRE-MATCH', 512, 183);
    ink.fillRect(379, 83, 2, 95);
    ink.fillRect(642, 83, 2, 95);
  });

  const caseMaterial = new T.MeshStandardMaterial({ color: '#111924', roughness: .54, metalness: .22 });
  const screen = new T.MeshBasicMaterial({ map: scoreboard, toneMapped: false });
  for (const side of [-1, 1]) {
    const housing = new T.Mesh(new T.BoxGeometry(.66, 3.45, 13.9), caseMaterial);
    housing.position.set(side * 81.5, 17.12, 0);
    scene.add(housing);
    const face = new T.Mesh(new T.PlaneGeometry(13.5, 3.03), screen);
    face.position.set(side * 81.145, 17.12, 0);
    face.rotation.y = -side * Math.PI / 2;
    scene.add(face);
  }

  const panels = display(1024, 80, (ink, w, h) => {
    ink.fillStyle = '#0d213a';
    ink.fillRect(0, 0, w, h);
    ink.fillStyle = '#a62b41';
    ink.fillRect(346, 0, 294, h);
    ink.fillStyle = '#e8dbc3';
    ink.font = 'bold 30px sans-serif';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.fillText('MERIDIAN FC', 173, 40);
    ink.fillText('MATCHDAY', 493, 40);
    ink.fillText('MERIDIAN STADIUM', 832, 40);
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
}
