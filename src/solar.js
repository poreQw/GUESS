import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './solar.css';

const bodies = [
  { id: 'sun', name: '태양', english: 'Sun', type: '항성', radius: 0.54, distance: 0, color: '#ffc85a', accent: '#ffefac',
    period: '약 25–35일', rotation: '자전 주기', temperature: '약 5500°C 표면', moons: '8개 행성계',
    description: '태양계의 중심에 있는 항성으로, 계 전체 질량의 약 99.86%를 차지합니다.' },
  { id: 'mercury', name: '수성', english: 'Mercury', type: '암석 행성', radius: 0.09, distance: 1.05, color: '#aaa39a',
    period: '87.97일', rotation: '58.6일', temperature: '약 167°C 평균', moons: '위성 없음',
    description: '태양에 가장 가까운 행성입니다.' },
  { id: 'venus', name: '금성', english: 'Venus', type: '암석 행성', radius: 0.14, distance: 1.38, color: '#d8b26b',
    period: '224.7일', rotation: '243일 역회전', temperature: '약 464°C 평균', moons: '위성 없음',
    description: '두꺼운 대기와 강한 온실효과를 가진 가장 뜨거운 행성입니다.' },
  { id: 'earth', name: '지구', english: 'Earth', type: '암석 행성', radius: 0.15, distance: 1.72, color: '#63a9dd',
    period: '365.25일', rotation: '23시간 56분', temperature: '약 15°C 평균', moons: '달 1개',
    description: '태양계에서 알려진 유일한 생명체가 서식하는 행성입니다.', earthTexture: true },
  { id: 'moon', name: '달', english: 'Moon', type: '지구의 위성', radius: 0.045, distance: 1.72, moonOf: 'earth', color: '#bdbbb3',
    period: '27.32일', rotation: '동주기 자전', temperature: '약 −20°C 평균', moons: '지구의 위성',
    description: '지구의 유일한 자연 위성입니다.' },
  { id: 'mars', name: '화성', english: 'Mars', type: '암석 행성', radius: 0.11, distance: 2.08, color: '#c66e48',
    period: '686.98일', rotation: '24시간 37분', temperature: '약 −63°C 평균', moons: '위성 2개',
    description: '붉은 표면과 거대한 화산, 계곡을 가진 행성입니다.' },
  { id: 'jupiter', name: '목성', english: 'Jupiter', type: '목성형 행성', radius: 0.34, distance: 2.82, color: '#d1aa7a',
    period: '11.86년', rotation: '9시간 56분', temperature: '약 −110°C 평균', moons: '확인된 위성 95개',
    description: '태양계에서 가장 큰 행성으로 강한 대기 띠와 자이언트 적점을 가지고 있습니다.' },
  { id: 'saturn', name: '토성', english: 'Saturn', type: '목성형 행성', radius: 0.29, distance: 3.58, color: '#d9c58f', ring: true,
    period: '29.45년', rotation: '10시간 33분', temperature: '약 −140°C 평균', moons: '확인된 위성 146개',
    description: '얼음과 암석으로 이루어진 밝고 넓은 고리를 가진 행성입니다.' },
  { id: 'uranus', name: '천왕성', english: 'Uranus', type: '천왕성형 행성', radius: 0.21, distance: 4.28, color: '#85c9d0', ring: true,
    period: '84년', rotation: '17시간 14분 역전 자전', temperature: '약 −195°C 평균', moons: '위성 28개',
    description: '측면에 가까운 축 기울기를 가진 얼음 거대 행성입니다.' },
  { id: 'neptune', name: '해왕성', english: 'Neptune', type: '천왕성형 행성', radius: 0.20, distance: 4.95, color: '#527fbe',
    period: '164.8년', rotation: '16시간 6분', temperature: '약 −200°C 평균', moons: '위성 16개',
    description: '강한 바람과 어두운 폭풍이 발생하는 태양계의 외곽 가스 행성입니다.' },
  { id: 'pluto', name: '명왕성', english: 'Pluto', type: '왜소행성', radius: 0.065, distance: 5.55, color: '#b6aa9a',
    period: '248년', rotation: '6.4일', temperature: '약 −225°C 평균', moons: '위성 5개',
    description: '명왕성은 카이퍼 벨트에 속한 왜소행성입니다.' }
];

const textbookGuides = {
  sun: {
    lesson: '태양은 스스로 빛과 열을 내는 항성입니다. 중심부에서는 수소 원자핵이 헬륨으로 합쳐지는 핵융합이 일어나며, 이때 나온 에너지가 빛과 열로 우주에 퍼집니다. 태양의 중력이 행성·소행성·혜성의 운동을 이끕니다.',
    point: '태양계 질량의 대부분이 태양에 모여 있어 행성들이 태양 주위를 공전합니다.'
  },
  mercury: {
    lesson: '수성은 태양에서 가장 가까우며 태양계 행성 가운데 가장 작습니다. 대기가 거의 없어 낮에는 매우 뜨겁고 밤에는 급격히 추워집니다. 표면에는 충돌로 생긴 분화구가 많이 남아 있습니다.',
    point: '태양에 가장 가까운 행성이지만, 가장 뜨거운 행성은 두꺼운 온실 대기를 가진 금성입니다.'
  },
  venus: {
    lesson: '금성은 두꺼운 이산화탄소 대기와 황산 구름으로 덮여 있습니다. 대기가 열을 가두는 강한 온실효과 때문에 표면 온도가 매우 높습니다. 자전 방향은 대부분의 행성과 반대이며 자전도 매우 느립니다.',
    point: '표면 온도는 약 465°C로 태양계 행성 중 가장 높습니다.'
  },
  earth: {
    lesson: '지구는 액체 상태의 물이 표면에 안정적으로 존재하고, 생명체가 살아가는 대기와 자기장을 지닌 암석 행성입니다. 대기는 온도를 조절하고 유해한 복사와 작은 천체로부터 지표를 보호하는 데 도움을 줍니다.',
    point: '지구는 태양에서 세 번째 행성이며, 지금까지 생명체가 확인된 유일한 천체입니다.'
  },
  moon: {
    lesson: '달은 지구를 도는 자연 위성입니다. 스스로 빛을 내지 않고 태양빛을 반사하며, 달의 공전 위치가 달라져 지구에서 보이는 밝은 부분이 변하면서 초승달·보름달 같은 위상이 나타납니다.',
    point: '달은 지구를 향한 면이 거의 늘 같아 보이는 동주기 자전을 합니다.'
  },
  mars: {
    lesson: '화성 표면의 붉은색은 토양에 많은 산화철에서 비롯됩니다. 현재 대기는 희박하고 주성분은 이산화탄소입니다. 과거에 물이 흘렀던 흔적이 관측되어 탐사선과 로봇이 생명체가 살 수 있었던 환경을 연구합니다.',
    point: '화성에는 태양계에서 가장 큰 화산인 올림푸스산이 있습니다.'
  },
  jupiter: {
    lesson: '목성은 수소와 헬륨이 주성분인 태양계 최대 행성입니다. 단단한 지표가 드러나 있지 않고, 대기에는 여러 색의 띠와 거대한 폭풍이 있습니다. 갈릴레이 위성인 이오·유로파·가니메데·칼리스토를 비롯해 많은 위성을 거느립니다.',
    point: '대적점은 지구보다 큰 규모의 대기 폭풍으로, 오래 관측되어 온 목성의 대표적인 특징입니다.'
  },
  saturn: {
    lesson: '토성은 목성처럼 수소와 헬륨이 주성분인 거대 행성입니다. 눈에 띄는 고리는 수많은 얼음 조각과 암석 입자가 행성 주위를 도는 구조입니다. 위성 타이탄에는 두꺼운 대기가 있고, 엔셀라두스에서는 얼음 표면 아래 바다의 단서가 발견됐습니다.',
    point: '토성의 고리는 하나의 단단한 판이 아니라 크기가 다양한 입자들의 모임입니다.'
  },
  uranus: {
    lesson: '천왕성은 메테인 등이 포함된 대기 때문에 청록색으로 보이는 얼음 거대 행성입니다. 자전축이 공전 궤도면에 거의 누워 있어 옆으로 누운 채 태양 주위를 도는 것처럼 보이며, 계절 변화가 매우 깁니다.',
    point: '천왕성의 자전축 기울기는 약 98도로, 다른 주요 행성들과 큰 차이가 있습니다.'
  },
  neptune: {
    lesson: '해왕성은 태양에서 가장 먼 주요 행성이며, 메테인이 포함된 대기 때문에 푸르게 보입니다. 태양빛이 매우 약한 먼 곳에 있지만 대기에서는 매우 빠른 바람과 폭풍이 관측됩니다. 가장 큰 위성 트리톤은 해왕성의 자전과 반대 방향으로 공전합니다.',
    point: '해왕성은 망원경 관측뿐 아니라 천왕성 궤도의 변화를 계산한 결과를 바탕으로 발견되었습니다.'
  },
  pluto: {
    lesson: '명왕성은 해왕성 바깥의 카이퍼대에 있는 왜소행성입니다. 얼음과 암석으로 이루어졌으며, 큰 위성 카론과 함께 서로의 공통 질량중심을 돕니다. 태양 주위를 공전하지만 궤도 주변을 다른 천체와 충분히 정리하지 못해 행성이 아닌 왜소행성으로 분류됩니다.',
    point: '2006년 국제천문연맹의 행성 정의에 따라 명왕성은 왜소행성으로 분류됐습니다.'
  }
};

const orbitalElements = {
  mercury: { a: 0.3871, e: 0.2056, period: 87.969, inclination: 7.005, node: 48.331, peri: 77.456, mean: 174.795, longitude: 252.251 },
  venus: { a: 0.7233, e: 0.0068, period: 224.701, inclination: 3.394, node: 76.680, peri: 131.533, mean: 50.115, longitude: 181.980 },
  earth: { a: 1.0000, e: 0.0167, period: 365.256, inclination: 0.000, node: 0.000, peri: 102.947, mean: 357.529, longitude: 100.464 },
  mars: { a: 1.5237, e: 0.0934, period: 686.980, inclination: 1.850, node: 49.558, peri: 336.041, mean: 19.373, longitude: 355.453 },
  jupiter: { a: 5.2026, e: 0.0484, period: 4332.59, inclination: 1.303, node: 100.556, peri: 14.753, mean: 20.020, longitude: 34.396 },
  saturn: { a: 9.5549, e: 0.0539, period: 10759.22, inclination: 2.485, node: 113.715, peri: 92.431, mean: 317.021, longitude: 49.944 },
  uranus: { a: 19.2184, e: 0.0469, period: 30685.4, inclination: 0.773, node: 74.006, peri: 172.434, mean: 142.590, longitude: 314.055 },
  neptune: { a: 30.1104, e: 0.0097, period: 60189.0, inclination: 1.770, node: 131.784, peri: 46.682, mean: 259.883, longitude: 304.348 },
  pluto: { a: 39.4821, e: 0.2488, period: 90560.0, inclination: 17.140, node: 110.299, peri: 224.067, mean: 14.530, longitude: 238.929 }
};

const stage = document.querySelector('#solar-stage');
const bodyList = document.querySelector('#body-list');
const bodyDetail = document.querySelector('#body-detail');
const selectedReadout = document.querySelector('#selected-readout');
const travelStatus = document.querySelector('#travel-status');
const travelStatusTitle = document.querySelector('#travel-status-title');
const travelStatusCaption = document.querySelector('#travel-status-caption');
const cosmicViewButton = document.querySelector('#cosmic-view-button');
const cosmicLocation = document.querySelector('.cosmic-location');
const galaxySpinToggle = document.querySelector('#galaxy-spin-toggle');
const solarControlsHint = document.querySelector('#solar-controls-hint');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, stage.clientWidth / stage.clientHeight, 0.01, 100);
camera.position.set(0, 5.6, 8.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 1.4;
controls.maxDistance = 16;
controls.target.set(0, 0, 0);

scene.add(new THREE.AmbientLight(0x6f7690, 1.1));
const sunLight = new THREE.PointLight(0xffedc2, 18, 30);
scene.add(sunLight);

const system = new THREE.Group();
system.rotation.x = 0.08;
scene.add(system);
const galaxyGroup = makeGalaxyModel();
galaxyGroup.visible = false;
scene.add(galaxyGroup);
scene.add(makeStars());

const bodyMeshes = new Map();
const orbitGroups = new Map();
const orbitLines = new Map();
let selectedId = 'sun';
let isAnimating = true;
let galaxyAutoRotate = true;
let travelTargetId = null;
let cameraTravelProgress = 1;
const travelStartPosition = new THREE.Vector3();
const travelStartTarget = new THREE.Vector3();
const travelTargetPosition = new THREE.Vector3();

renderBodyList();
createSolarSystem();
selectBody('sun');
animate();

bodyList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-body-id]');
  if (button) selectBody(button.dataset.bodyId);
});

bodyDetail.addEventListener('click', (event) => {
  const button = event.target.closest('[data-visit-id]');
  if (button) travelToBody(button.dataset.visitId);
});

document.querySelector('#reset-solar').addEventListener('click', resetView);
cosmicViewButton.addEventListener('click', showCosmicLocation);
document.querySelector('#galaxy-zoom-in').addEventListener('click', () => zoomGalaxy(0.8));
document.querySelector('#galaxy-zoom-out').addEventListener('click', () => zoomGalaxy(1.25));
galaxySpinToggle.addEventListener('click', toggleGalaxyRotation);
document.querySelector('#galaxy-reset-view').addEventListener('click', resetGalaxyView);
window.addEventListener('resize', resize);

renderer.domElement.addEventListener('pointerup', (event) => {
  if (event.button !== 0) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects([...bodyMeshes.values()], true)[0];
  if (hit) {
    let object = hit.object;
    while (object && !object.userData.bodyId) object = object.parent;
    if (object?.userData.bodyId) selectBody(object.userData.bodyId);
  }
});

function createSolarSystem() {
  for (const body of bodies) {
    if (body.id === 'moon') continue;
    const group = new THREE.Group();
    if (body.distance > 0) {
      const initialPosition = getCurrentOrbitalPosition(body.id);
      group.position.copy(initialPosition);
      system.add(makeOrbit(body));
      const orbitSpeed = body.id === 'pluto' ? 0.018 : 0.12 / Math.sqrt(body.distance);
      orbitGroups.set(body.id, { group, speed: orbitSpeed, phase: body.distance * 0.73 });
    }
    const mesh = makePlanet(body);
    mesh.userData.bodyId = body.id;
    group.add(mesh);
    bodyMeshes.set(body.id, mesh);
    system.add(group);

    if (body.id === 'saturn') addSaturnRings(mesh);
    if (body.id === 'uranus') addUranusRings(mesh);
    if (body.id === 'earth') {
      const moonGroup = new THREE.Group();
      moonGroup.position.set(0.34, 0, 0);
      const moon = makePlanet(bodies.find((item) => item.id === 'moon'));
      moon.userData.bodyId = 'moon';
      moonGroup.add(moon);
      group.add(moonGroup);
      orbitGroups.set('moon', { group: moonGroup, speed: 0.9, phase: 0 });
      bodyMeshes.set('moon', moon);
    }
  }
}

function makePlanet(body) {
  const material = body.id === 'sun'
    ? new THREE.MeshBasicMaterial({ map: makeSurfaceTexture(body), toneMapped: false })
    : new THREE.MeshStandardMaterial({
        map: makeSurfaceTexture(body),
        roughness: body.id === 'earth' ? 0.78 : 0.92,
        metalness: 0
      });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(body.radius, 48, 32), material);
  mesh.userData.bodyId = body.id;
  return mesh;
}

function makeSurfaceTexture(body) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  gradient.addColorStop(0, body.color);
  gradient.addColorStop(0.55, adjustColor(body.color, body.id === 'jupiter' ? 22 : -18));
  gradient.addColorStop(1, adjustColor(body.color, 35));
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.globalAlpha = body.id === 'moon' ? 0.12 : 0.22;
  for (let index = 0; index < (body.id === 'earth' ? 20 : 42); index += 1) {
    const x = (index * 83 + body.radius * 200) % canvas.width;
    const y = (index * 47 + 31) % canvas.height;
    const size = 5 + (index * 13) % 24;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fillStyle = index % 3 === 0 ? '#ffffff' : '#1b2430';
    context.fill();
  }

  if (body.id === 'earth') {
    context.globalAlpha = 0.92;
    context.fillStyle = '#6d9b6c';
    for (const [x, y, rx, ry] of [[116,82,70,36],[210,145,92,42],[360,92,64,48],[430,170,44,28]]) {
      context.beginPath();
      context.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2);
      context.fill();
    }
  }
  if (body.id === 'jupiter') {
    context.globalAlpha = 0.5;
    for (let y = 40; y < 220; y += 38) {
      context.fillStyle = y % 76 === 40 ? '#9a704e' : '#f1dec0';
      context.fillRect(0, y, canvas.width, 18);
    }
  }
  if (body.id === 'saturn') {
    context.globalAlpha = 0.32;
    for (let y = 35; y < 220; y += 24) context.fillRect(0, y, canvas.width, 8);
  }
  context.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function adjustColor(hex, amount) {
  const value = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (value >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((value >> 8) & 255) + amount));
  const b = Math.min(255, Math.max(0, (value & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function makeOrbit(body) {
  const points = [];
  const elements = orbitalElements[body.id];
  if (!elements) {
    for (let i = 0; i <= 128; i += 1) {
      const angle = (i / 128) * Math.PI * 2;
      points.push(new THREE.Vector3(Math.cos(angle) * body.distance, 0, Math.sin(angle) * body.distance));
    }
  } else {
    for (let i = 0; i <= 128; i += 1) {
      const eccentricAnomaly = (i / 128) * Math.PI * 2;
      const orbitalRadius = 1 - elements.e * Math.cos(eccentricAnomaly);
      const baseX = elements.a * (Math.cos(eccentricAnomaly) - elements.e);
      const baseZ = elements.a * Math.sqrt(1 - elements.e * elements.e) * Math.sin(eccentricAnomaly);
      const normalizedRadius = orbitalRadius;
      const visualScale = body.distance / elements.a;
      const inclination = THREE.MathUtils.degToRad(elements.inclination);
      const node = THREE.MathUtils.degToRad(elements.node);
      const rotatedX = baseX * Math.cos(node) - baseZ * Math.cos(inclination) * Math.sin(node);
      const rotatedZ = baseX * Math.sin(node) + baseZ * Math.cos(inclination) * Math.cos(node);
      const rotatedY = baseZ * Math.sin(inclination);
      points.push(new THREE.Vector3(
        rotatedX * visualScale,
        rotatedY * visualScale,
        rotatedZ * visualScale
      ));
    }
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0x9ec7d8, transparent: true, opacity: 0.045 })
  );
  line.userData.bodyId = body.id;
  orbitLines.set(body.id, line);
  system.add(line);
  return line;
}

function getCurrentOrbitalPosition(id) {
  const body = bodies.find((item) => item.id === id);
  const elements = orbitalElements[id];
  if (!body || !elements) return new THREE.Vector3(body?.distance || 0, 0, 0);

  const daysSinceJ2000 = (Date.now() - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const meanAnomaly = THREE.MathUtils.degToRad(
    elements.mean + (360 / elements.period) * daysSinceJ2000
  );
  let eccentricAnomaly = meanAnomaly;
  for (let iteration = 0; iteration < 8; iteration += 1) {
    eccentricAnomaly -= (
      eccentricAnomaly - elements.e * Math.sin(eccentricAnomaly) - meanAnomaly
    ) / (1 - elements.e * Math.cos(eccentricAnomaly));
  }

  const baseX = elements.a * (Math.cos(eccentricAnomaly) - elements.e);
  const baseZ = elements.a * Math.sqrt(1 - elements.e * elements.e) * Math.sin(eccentricAnomaly);
  const inclination = THREE.MathUtils.degToRad(elements.inclination);
  const node = THREE.MathUtils.degToRad(elements.node);
  const perihelion = THREE.MathUtils.degToRad(elements.peri);
  const argument = perihelion - node;
  const cosArgument = Math.cos(argument);
  const sinArgument = Math.sin(argument);
  const orbitalX = baseX * cosArgument - baseZ * sinArgument;
  const orbitalZ = baseX * sinArgument + baseZ * cosArgument;
  const rotatedX = orbitalX * Math.cos(node) - orbitalZ * Math.cos(inclination) * Math.sin(node);
  const rotatedZ = orbitalX * Math.sin(node) + orbitalZ * Math.cos(inclination) * Math.cos(node);
  const rotatedY = orbitalZ * Math.sin(inclination);
  const visualScale = body.distance / elements.a;
  return new THREE.Vector3(
    rotatedX * visualScale,
    rotatedY * visualScale,
    rotatedZ * visualScale
  );
}

function makeOrbitChart(body) {
  if (body.id === 'sun') {
    return `
      <div class="orbit-chart">
        <div class="orbit-chart-heading"><span>태양계 중심 위치</span><strong>중심 항성</strong></div>
        <svg viewBox="0 0 180 100" role="img" aria-label="태양계 중심 위치 도표">
          <circle cx="90" cy="50" r="31" fill="none" stroke="rgba(215,197,161,.18)" />
          <circle cx="90" cy="50" r="17" fill="rgba(215,197,161,.12)" stroke="rgba(215,197,161,.55)" />
          <circle cx="90" cy="50" r="7" fill="#ffc85a" />
        </svg>
      </div>
    `;
  }

  if (body.id === 'moon') {
    const daysSinceJ2000 = (Date.now() - Date.UTC(2000, 0, 1, 12)) / 86400000;
    const angle = ((218.32 + (360 / 29.53059) * daysSinceJ2000) % 360) * Math.PI / 180;
    const moonX = 90 + Math.cos(angle) * 62;
    const moonY = 50 + Math.sin(angle) * 31;
    return `
      <div class="orbit-chart">
        <div class="orbit-chart-heading"><span>지구 주회 궤도도</span><strong>평균 거리 38만 km</strong></div>
        <svg viewBox="0 0 180 100" role="img" aria-label="달의 지구 주회 궤도도">
          <ellipse cx="90" cy="50" rx="62" ry="31" fill="none" stroke="rgba(118,155,174,.32)" stroke-dasharray="3 4" />
          <circle cx="90" cy="50" r="13" fill="#63a9dd" opacity=".75" />
          <circle cx="${moonX.toFixed(2)}" cy="${moonY.toFixed(2)}" r="5" fill="#bdbbb3" stroke="#eef1f2" stroke-width="1" />
        </svg>
      </div>
    `;
  }

  const elements = orbitalElements[body.id];
  if (!elements) return '';
  const daysSinceJ2000 = (Date.now() - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const meanAnomaly = ((elements.mean + (360 / elements.period) * daysSinceJ2000) % 360) * Math.PI / 180;
  let eccentricAnomaly = meanAnomaly;
  for (let iteration = 0; iteration < 8; iteration += 1) {
    eccentricAnomaly -= (
      eccentricAnomaly - elements.e * Math.sin(eccentricAnomaly) - meanAnomaly
    ) / (1 - elements.e * Math.cos(eccentricAnomaly));
  }
  const planetX = 90 + (70 * (Math.cos(eccentricAnomaly) - elements.e));
  const planetY = 50 + (31 * Math.sqrt(1 - elements.e * elements.e) * Math.sin(eccentricAnomaly));
  const distance = elements.a * (1 - elements.e * Math.cos(eccentricAnomaly));
  const dateLabel = new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());

  return `
    <div class="orbit-chart">
      <div class="orbit-chart-heading"><span>${dateLabel} 위치 · 공전 궤도도</span><strong>${distance.toFixed(2)} AU</strong></div>
      <svg viewBox="0 0 180 100" role="img" aria-label="${body.name}의 태양 주회 공전 궤도도">
        <ellipse cx="90" cy="50" rx="70" ry="31" fill="none" stroke="rgba(118,155,174,.32)" stroke-dasharray="3 4" />
        <circle cx="90" cy="50" r="5" fill="#ffc85a" />
        <circle cx="${planetX.toFixed(2)}" cy="${planetY.toFixed(2)}" r="5" fill="${body.color}" stroke="#eef1f2" stroke-width="1" />
      </svg>
    </div>
  `;
}

function addSaturnRings(mesh) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.58, 96),
    new THREE.MeshBasicMaterial({ color: 0xd8cb9d, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
  );
  ring.rotation.x = Math.PI / 2;
  ring.userData.bodyId = 'saturn';
  mesh.parent.add(ring);
}

function addUranusRings(mesh) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.31, 64),
    new THREE.MeshBasicMaterial({ color: 0x91c5c9, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
  );
  ring.rotation.z = 1.1;
  ring.userData.bodyId = 'uranus';
  mesh.parent.add(ring);
}

function makeGalaxyModel() {
  const group = new THREE.Group();
  const armCount = 4;
  const positions = [];
  const colors = [];
  const dustPositions = [];
  const haloPositions = [];
  const haloColors = [];
  const coreColor = new THREE.Color(0xffdda0);
  const armColor = new THREE.Color(0x78b5cf);
  const blueColor = new THREE.Color(0x76aeca);

  const nebula = new THREE.Mesh(
    new THREE.PlaneGeometry(19, 19),
    new THREE.MeshBasicMaterial({
      map: makeGalaxyNebulaTexture(),
      color: 0xc3d7ee,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    })
  );
  nebula.rotation.x = -Math.PI / 2;
  group.add(nebula);

  for (let index = 0; index < 18000; index += 1) {
    const arm = index % armCount;
    const radius = 0.55 + Math.pow(Math.random(), 0.58) * 7.8;
    const angle = arm * (Math.PI * 2 / armCount)
      + radius * 0.69
      + Math.sin(radius * 1.7 + arm) * 0.08
      + (Math.random() - 0.5) * (0.3 + radius * 0.06);
    const diskHeight = (Math.random() - 0.5) * (0.06 + radius * 0.012);
    positions.push(
      Math.cos(angle) * radius + (Math.random() - 0.5) * 0.09,
      diskHeight,
      Math.sin(angle) * radius + (Math.random() - 0.5) * 0.09
    );
    const centerMix = Math.max(0, 1 - radius / 8.4);
    const color = armColor.clone().lerp(coreColor, 0.5 + centerMix * 0.5);
    if (index % 11 === 0) color.lerp(blueColor, 0.42);
    colors.push(color.r, color.g, color.b);

    if (index % 4 === 0) {
      const dustRadius = radius + (Math.random() - 0.5) * 0.32;
      const dustAngle = angle + (Math.random() - 0.5) * 0.055;
      dustPositions.push(
        Math.cos(dustAngle) * dustRadius,
        (Math.random() - 0.5) * 0.035,
        Math.sin(dustAngle) * dustRadius
      );
    }
  }

  for (let index = 0; index < 2200; index += 1) {
    const radius = 1.2 + Math.random() * 9.6;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    haloPositions.push(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi) * 0.34,
      radius * Math.sin(phi) * Math.sin(theta)
    );
    const haloMix = Math.random();
    haloColors.push(0.55 + haloMix * 0.25, 0.67 + haloMix * 0.18, 0.82);
  }

  const diskGeometry = new THREE.BufferGeometry();
  diskGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  diskGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  group.add(new THREE.Points(
    diskGeometry,
    new THREE.PointsMaterial({ size: 0.032, vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false, sizeAttenuation: true })
  ));

  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dustPositions, 3));
  group.add(new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({ color: 0x5d4c46, size: 0.055, transparent: true, opacity: 0.36, depthWrite: false, sizeAttenuation: true })
  ));

  const haloGeometry = new THREE.BufferGeometry();
  haloGeometry.setAttribute('position', new THREE.Float32BufferAttribute(haloPositions, 3));
  haloGeometry.setAttribute('color', new THREE.Float32BufferAttribute(haloColors, 3));
  group.add(new THREE.Points(
    haloGeometry,
    new THREE.PointsMaterial({ size: 0.018, vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false })
  ));

  const bulge = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 48, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd59a, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  bulge.scale.set(1, 0.24, 1);
  group.add(bulge);
  const innerBulge = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 32, 20),
    new THREE.MeshBasicMaterial({ color: 0xffefbd, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  innerBulge.scale.y = 0.28;
  group.add(innerBulge);

  const solarMarker = new THREE.Group();
  const markerRadius = 5.05;
  const markerAngle = THREE.MathUtils.degToRad(218);
  solarMarker.position.set(
    Math.cos(markerAngle) * markerRadius,
    0.12,
    Math.sin(markerAngle) * markerRadius
  );

  const markerCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xffedb0, toneMapped: false })
  );
  solarMarker.add(markerCore);

  const markerHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0xd7c5a1,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  solarMarker.add(markerHalo);

  const localBubble = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 24, 16),
    new THREE.MeshBasicMaterial({
      color: 0x86c7df,
      transparent: true,
      opacity: 0.09,
      wireframe: true,
      depthWrite: false
    })
  );
  solarMarker.add(localBubble);

  const spurPoints = [];
  for (let index = 0; index <= 28; index += 1) {
    const progress = index / 28;
    const angle = THREE.MathUtils.degToRad(208 + progress * 24);
    const radius = 4.35 + progress * 1.22;
    spurPoints.push(new THREE.Vector3(
      Math.cos(angle) * radius,
      0.04 + Math.sin(progress * Math.PI) * 0.09,
      Math.sin(angle) * radius
    ));
  }
  const spur = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spurPoints), 64, 0.018, 8, false),
    new THREE.MeshBasicMaterial({
      color: 0x86c7df,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending
    })
  );
  group.add(spur);

  const solarLabel = makeGalaxyLabel('태양계 · 오리온 팔');
  solarLabel.position.set(0.18, 0.55, 0);
  solarMarker.add(solarLabel);
  group.add(solarMarker);
  group.userData.solarMarker = solarMarker;
  group.userData.markerHalo = markerHalo;
  group.userData.localBubble = localBubble;
  group.rotation.x = 0.26;
  return group;
}

function makeGalaxyNebulaTexture() {
  const canvas = document.createElement('canvas');
  const size = 1024;
  const center = size / 2;
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const arms = 4;

  const core = context.createRadialGradient(center, center, 5, center, center, 230);
  core.addColorStop(0, 'rgba(255,244,218,0.96)');
  core.addColorStop(0.08, 'rgba(255,218,170,0.66)');
  core.addColorStop(0.3, 'rgba(250,193,145,0.27)');
  core.addColorStop(0.68, 'rgba(128,168,207,0.11)');
  core.addColorStop(1, 'rgba(66,99,145,0)');
  context.fillStyle = core;
  context.fillRect(0, 0, size, size);

  context.globalCompositeOperation = 'screen';
  for (let arm = 0; arm < arms; arm += 1) {
    const startAngle = (arm / arms) * Math.PI * 2 - 0.5;
    const points = [];
    for (let step = 0; step <= 240; step += 1) {
      const progress = step / 240;
      const radius = 72 + progress * 385;
      const angle = startAngle + progress * Math.PI * 2.15;
      points.push({
        x: center + Math.cos(angle) * radius,
        y: center + Math.sin(angle) * radius * 0.9
      });
    }

    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (let step = 1; step < points.length; step += 1) {
      context.lineTo(points[step].x, points[step].y);
    }
    context.filter = 'blur(42px)';
    context.strokeStyle = arm % 2 === 0
      ? 'rgba(146,190,232,0.075)'
      : 'rgba(255,215,172,0.06)';
    context.lineWidth = 140;
    context.lineCap = 'round';
    context.stroke();
    context.filter = 'none';

    for (let step = 1; step < points.length; step += 1) {
      const progress = step / (points.length - 1);
      const width = 4 + Math.sin(progress * Math.PI) * 34;
      const color = progress < 0.46
        ? `rgba(255,218,168,${0.10 + progress * 0.12})`
        : `rgba(${125 + arm * 5},${170 + arm * 3},${220 + arm * 2},${0.08 + (1 - progress) * 0.1})`;
      context.beginPath();
      context.moveTo(points[step - 1].x, points[step - 1].y);
      context.lineTo(points[step].x, points[step].y);
      context.strokeStyle = color;
      context.lineWidth = width;
      context.lineCap = 'round';
      context.stroke();
    }

    for (let index = 0; index < 110; index += 1) {
      const progress = 0.12 + Math.random() * 0.85;
      const radius = 72 + progress * 385 + (Math.random() - 0.5) * 52;
      const angle = startAngle + progress * Math.PI * 2.15 + (Math.random() - 0.5) * 0.13;
      const x = center + Math.cos(angle) * radius;
      const y = center + Math.sin(angle) * radius * 0.9;
      const blobRadius = 10 + Math.random() * 32;
      const cloud = context.createRadialGradient(x, y, 0, x, y, blobRadius);
      cloud.addColorStop(0, `rgba(166,207,240,${0.18 + Math.random() * 0.2})`);
      cloud.addColorStop(1, 'rgba(111,157,204,0)');
      context.fillStyle = cloud;
      context.beginPath();
      context.arc(x, y, blobRadius, 0, Math.PI * 2);
      context.fill();
    }
  }

  context.globalCompositeOperation = 'source-over';
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeGalaxyLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  context.fillStyle = 'rgba(7,9,13,0.82)';
  context.roundRect(8, 8, 496, 80, 18);
  context.fill();
  context.strokeStyle = 'rgba(215,197,161,0.48)';
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = '#e5eadf';
  context.font = '500 32px Malgun Gothic, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 256, 50);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false
  }));
  sprite.scale.set(1.55, 0.29, 1);
  return sprite;
}

function makeStars() {
  const positions = [];
  for (let i = 0; i < 1500; i += 1) {
    const radius = 12 + Math.random() * 18;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions.push(radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xc8d7e2, size: 0.018, transparent: true, opacity: 0.78 }));
}

function renderBodyList() {
  bodyList.innerHTML = bodies.map((body) => `
    <button class="body-item" type="button" data-body-id="${body.id}">
      <span class="body-swatch" style="--body-color:${body.color}"></span>
      <span><strong>${body.name}</strong><small>${body.type}</small></span>
    </button>
  `).join('');
}

function selectBody(id) {
  selectedId = id;
  const body = bodies.find((item) => item.id === id);
  if (!body) return;
  const guide = textbookGuides[id];
  system.scale.setScalar(1);
  system.visible = true;
  galaxyGroup.visible = false;
  cosmicLocation?.classList.remove('active');
  stage.classList.remove('cosmic-mode');
  cosmicViewButton.classList.remove('active');
  cosmicViewButton.textContent = '은하 위치 보기';
  solarControlsHint.textContent = '드래그: 회전 · 휠: 확대 · 행성 클릭: 교과서 해설';
  controls.maxDistance = 16;
  galaxyAutoRotate = true;
  galaxySpinToggle.setAttribute('aria-pressed', 'false');
  galaxySpinToggle.textContent = '회전 멈춤';
  updateOrbitEmphasis(id);
  if (travelTargetId !== id) {
    travelTargetId = null;
    cameraTravelProgress = 1;
    travelStatus.classList.remove('active');
  }
  bodyList.querySelectorAll('.body-item').forEach((button) => {
    button.classList.toggle('active', button.dataset.bodyId === id);
  });
  selectedReadout.textContent = `${body.name} 선택됨`;
  const factsMarkup = body.id === 'sun'
    ? `
      <div><span>표면 온도</span><strong>약 5,500°C</strong></div>
      <div><span>중심부 온도</span><strong>약 1,500만°C</strong></div>
      <div><span>나이</span><strong>약 46억 년</strong></div>
      <div><span>행성</span><strong>8개</strong></div>
    `
    : `
      <div><span>공전 주기</span><strong>${body.period}</strong></div>
      <div><span>자전 주기</span><strong>${body.rotation}</strong></div>
      <div><span>평균 온도</span><strong>${body.temperature}</strong></div>
      <div><span>위성</span><strong>${body.moons}</strong></div>
    `;
  bodyDetail.innerHTML = `
    <p class="body-type">${body.type}</p>
    <div class="body-title"><h3>${body.name}</h3><span>태양계 천체</span></div>
    <p class="body-description">${body.description}</p>
    <div class="body-facts">${factsMarkup}</div>
    ${makeOrbitChart(body)}
    <section class="textbook-guide" aria-label="${body.name} 교과서 해설">
      <p class="textbook-guide-heading">교과서 해설</p>
      <p class="textbook-guide-text">${guide.lesson}</p>
      <div class="textbook-point"><strong>핵심 포인트</strong><span>${guide.point}</span></div>
    </section>
    <button class="visit-button" type="button" data-visit-id="${body.id}">이 천체로 항해하기</button>
  `;

  const mesh = bodyMeshes.get(id);
  if (mesh) {
    isAnimating = false;
    const worldPosition = new THREE.Vector3();
    mesh.getWorldPosition(worldPosition);
    controls.target.copy(worldPosition);
    camera.position.copy(worldPosition).add(new THREE.Vector3(body.radius * 7 + 0.8, body.radius * 5 + 0.6, body.radius * 8 + 1.1));
  }
  controls.update();
}

function updateOrbitEmphasis(id) {
  const emphasizedId = id === 'moon' ? 'earth' : id;
  for (const [bodyId, line] of orbitLines) {
    const emphasized = bodyId === emphasizedId;
    line.material.opacity = emphasized ? 0.34 : 0.035;
    line.material.color.set(emphasized ? 0xc4deea : 0x9ec7d8);
  }
}

function travelToBody(id) {
  const body = bodies.find((item) => item.id === id);
  const mesh = bodyMeshes.get(id);
  if (!body || !mesh) return;

  selectBody(id);
  travelTargetId = id;
  isAnimating = false;
  cameraTravelProgress = 0;
  travelStartPosition.copy(camera.position);
  travelStartTarget.copy(controls.target);
  mesh.getWorldPosition(travelTargetPosition);
  travelStatus.classList.add('active');
  travelStatusTitle.textContent = `${body.name}로 항해 중`;
  travelStatusCaption.textContent = '카메라가 천체 궤도에 진입합니다';
  controls.autoRotate = false;
}

function showCosmicLocation() {
  if (stage.classList.contains('cosmic-mode')) {
    resetView();
    return;
  }
  isAnimating = true;
  travelTargetId = null;
  system.scale.setScalar(0.45);
  system.visible = false;
  galaxyGroup.visible = true;
  stage.classList.add('cosmic-mode');
  galaxyAutoRotate = true;
  galaxyGroup.rotation.set(0.26, 0, 0);
  galaxySpinToggle.setAttribute('aria-pressed', 'false');
  galaxySpinToggle.textContent = '회전 멈춤';
  cosmicLocation?.classList.add('active');
  cosmicViewButton.classList.add('active');
  cosmicViewButton.textContent = '은하 위치 화면 닫기';
  solarControlsHint.textContent = '드래그: 은하 회전 · 휠/+/−: 확대 · 회전 버튼으로 자동 회전 조절';
  selectedReadout.textContent = '은하수 · 오리온 팔';
  controls.target.set(0, 0, 0);
  controls.maxDistance = 36;
  camera.position.set(0, 18, 22);
  travelStatus.classList.remove('active');
  travelStatusTitle.textContent = '은하 위치 표시 중';
  travelStatusCaption.textContent = '태양계는 은하수의 오리온 팔에 있습니다';
  controls.autoRotate = false;
  controls.update();
}

function zoomGalaxy(factor) {
  const offset = camera.position.clone().sub(controls.target);
  const distance = THREE.MathUtils.clamp(
    offset.length() * factor,
    controls.minDistance,
    controls.maxDistance
  );
  camera.position.copy(controls.target).add(offset.normalize().multiplyScalar(distance));
  controls.update();
}

function toggleGalaxyRotation() {
  galaxyAutoRotate = !galaxyAutoRotate;
  galaxySpinToggle.setAttribute('aria-pressed', String(!galaxyAutoRotate));
  galaxySpinToggle.textContent = galaxyAutoRotate ? '회전 멈춤' : '회전 시작';
}

function resetGalaxyView() {
  if (!stage.classList.contains('cosmic-mode')) return;
  galaxyAutoRotate = true;
  galaxyGroup.rotation.set(0.26, 0, 0);
  controls.target.set(0, 0, 0);
  camera.position.set(0, 18, 22);
  galaxySpinToggle.setAttribute('aria-pressed', 'false');
  galaxySpinToggle.textContent = '회전 멈춤';
  controls.update();
}

function resetView() {
  isAnimating = true;
  travelTargetId = null;
  cameraTravelProgress = 1;
  selectedId = 'sun';
  system.scale.setScalar(1);
  system.visible = true;
  galaxyGroup.visible = false;
  cosmicLocation?.classList.remove('active');
  stage.classList.remove('cosmic-mode');
  cosmicViewButton.classList.remove('active');
  cosmicViewButton.textContent = '은하 위치 보기';
  solarControlsHint.textContent = '드래그: 회전 · 휠: 확대 · 행성 클릭: 교과서 해설';
  controls.maxDistance = 16;
  galaxyAutoRotate = true;
  galaxySpinToggle.setAttribute('aria-pressed', 'false');
  galaxySpinToggle.textContent = '회전 멈춤';
  travelStatus.classList.remove('active');
  travelStatusTitle.textContent = '태양계 항법 대기 중';
  travelStatusCaption.textContent = '목록에서 천체를 선택하거나 방문하기';
  selectBody('sun');
  controls.target.set(0, 0, 0);
  camera.position.set(0, 5.6, 8.2);
  controls.update();
}

function resize() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

function animate() {
  requestAnimationFrame(animate);
  const time = performance.now() * 0.001;
  if (galaxyGroup.visible && galaxyAutoRotate) {
    galaxyGroup.rotation.y = time * 0.018;
    galaxyGroup.userData.markerHalo.scale.setScalar(1 + Math.sin(time * 2.2) * 0.18);
    galaxyGroup.userData.localBubble.scale.setScalar(1 + Math.sin(time * 1.4) * 0.08);
  }

  for (const [id, orbit] of orbitGroups) {
    if (id === 'moon') {
      const lunarCycleDays = 29.53059;
      const daysSinceJ2000 = (Date.now() - Date.UTC(2000, 0, 1, 12)) / 86400000;
      const lunarAngle = ((218.32 + (360 / lunarCycleDays) * daysSinceJ2000) % 360) * Math.PI / 180;
      orbit.group.position.set(Math.cos(lunarAngle) * 0.34, 0, Math.sin(lunarAngle) * 0.34);
    } else {
      orbit.group.position.copy(getCurrentOrbitalPosition(id));
    }
  }

  if (travelTargetId) {
    const body = bodies.find((item) => item.id === travelTargetId);
    const mesh = bodyMeshes.get(travelTargetId);
    if (body && mesh) {
      cameraTravelProgress = Math.min(1, cameraTravelProgress + 0.018);
      const eased = 1 - Math.pow(1 - cameraTravelProgress, 3);
      const worldPosition = new THREE.Vector3();
      mesh.getWorldPosition(worldPosition);
      controls.target.lerp(worldPosition, 0.12);

      const offsetScale = Math.max(body.radius * 7 + 0.8, body.radius * 8 + 1.1);
      const targetCamera = worldPosition.clone().add(
        new THREE.Vector3(offsetScale, body.radius * 5 + 0.6, offsetScale)
      );
      camera.position.lerpVectors(travelStartPosition, targetCamera, eased);

      if (cameraTravelProgress >= 1) {
        travelStatus.classList.remove('active');
        travelStatusTitle.textContent = `${body.name} 방문 중`;
        travelStatusCaption.textContent = '드래그하여 주변을 둘러보세요';
        travelTargetId = null;
      }
    }
  }

  for (const [id, mesh] of bodyMeshes) {
    if (id !== 'moon') mesh.rotation.y = time * (id === 'venus' ? -0.05 : 0.12);
    const selected = id === selectedId;
    mesh.scale.setScalar(selected ? 1.12 : 1);
  }
  system.rotation.y = 0;
  controls.update();
  renderer.render(scene, camera);
}
