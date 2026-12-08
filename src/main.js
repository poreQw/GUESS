import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const stories = [
  {
    id: 'singapore',
    city: '新加坡',
    country: '新加坡',
    lat: 1.29,
    lon: 103.85,
    category: '科技',
    time: '09:42',
    title: '亚洲城市加速布局人工智能创新中心',
    summary: '多家研究机构与科技企业宣布合作计划，聚焦人工智能应用、人才培养与跨境创新。该项目预计分阶段启动。',
    source: '环球科技观察',
    icon: '✳'
  },
  {
    id: 'nairobi',
    city: '内罗毕',
    country: '肯尼亚',
    lat: -1.29,
    lon: 36.82,
    category: '环境',
    time: '08:56',
    title: '东非启动区域绿色能源合作计划',
    summary: '区域合作伙伴公布新的能源协作框架，计划推动可再生能源项目共享，并加强电网互联与社区供电。',
    source: '地球与气候',
    icon: '◉'
  },
  {
    id: 'berlin',
    city: '柏林',
    country: '德国',
    lat: 52.52,
    lon: 13.4,
    category: '经济',
    time: '08:21',
    title: '欧洲初创企业投资信心回升',
    summary: '最新行业报告显示，部分欧洲市场的早期融资活动有所回暖，清洁技术与企业软件仍是关注领域。',
    source: '国际商业简报',
    icon: '↗'
  },
  {
    id: 'santiago',
    city: '圣地亚哥',
    country: '智利',
    lat: -33.45,
    lon: -70.67,
    category: '环境',
    time: '07:48',
    title: '安第斯山脉周边发布水资源协作倡议',
    summary: '当地研究团队与社区组织提出跨区域监测方案，希望提升干旱预警能力并推动流域水资源长期管理。',
    source: '南方通讯社',
    icon: '◉'
  },
  {
    id: 'tokyo',
    city: '东京',
    country: '日本',
    lat: 35.68,
    lon: 139.69,
    category: '科技',
    time: '07:16',
    title: '东京公共交通试行新型无障碍导航',
    summary: '新服务将车站设施与步行路线信息整合，测试阶段重点收集行动不便乘客的使用反馈。',
    source: '亚洲城市新闻',
    icon: '✳'
  },
  {
    id: 'toronto',
    city: '多伦多',
    country: '加拿大',
    lat: 43.65,
    lon: -79.38,
    category: '社会',
    time: '06:35',
    title: '社区图书馆推出跨代数字技能计划',
    summary: '多家社区机构联合开设免费课程，帮助居民提升数字工具使用能力，并促进不同年龄群体交流。',
    source: '北美社区报道',
    icon: '⌂'
  }
];

const categoryColors = {
  科技: '#61c9f3',
  环境: '#82d6a0',
  经济: '#f3bd72',
  社会: '#c4a5ff'
};

const stage = document.querySelector('#globe-stage');
const newsList = document.querySelector('#news-list');
const detailContent = document.querySelector('#detail-content');
const loading = document.querySelector('#loading');
const storyCount = document.querySelector('#story-count');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, stage.clientWidth / stage.clientHeight, 0.1, 100);
camera.position.set(2.45, 1.35, 2.65);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.045;
controls.enablePan = false;
controls.minDistance = 1.65;
controls.maxDistance = 5.2;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.22;

scene.add(new THREE.AmbientLight(0x9eb9d6, 1.15));
const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
keyLight.position.set(-3, 2.2, 4);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0x2d9fe8, 8, 8);
rimLight.position.set(2.8, 0.4, -2.5);
scene.add(rimLight);

const globeGroup = new THREE.Group();
scene.add(globeGroup);
const globe = new THREE.Mesh(
  new THREE.SphereGeometry(1, 96, 64),
  new THREE.MeshStandardMaterial({
    map: makeEarthTexture(),
    roughness: 0.95,
    metalness: 0
  })
);
globeGroup.add(globe);

const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(1.035, 64, 48),
  new THREE.MeshBasicMaterial({
    color: 0x3f9be0,
    transparent: true,
    opacity: 0.12,
    side: THREE.BackSide
  })
);
globeGroup.add(atmosphere);
globeGroup.add(makeGrid());
scene.add(makeStars());

const markerMeshes = [];
const markerById = new Map();
let selectedId = stories[0].id;
let currentFilter = '全部';
let pointerStart = null;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

for (const story of stories) {
  const marker = createMarker(story);
  globeGroup.add(marker);
  markerMeshes.push(marker);
  markerById.set(story.id, marker);
}

renderNewsList();
selectStory(stories[0].id, false);
setToday();
loading.remove();
storyCount.textContent = String(stories.length).padStart(2, '0');

document.querySelector('#filters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  currentFilter = button.dataset.filter;
  document.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.classList.toggle('active', chip === button);
  });
  const visibleStories = stories.filter((story) => currentFilter === '全部' || story.category === currentFilter);
  if (!visibleStories.some((story) => story.id === selectedId)) {
    selectStory(visibleStories[0].id, false);
  } else {
    renderNewsList();
  }
  for (const story of stories) {
    const marker = markerById.get(story.id);
    const visible = currentFilter === '全部' || story.category === currentFilter;
    marker.visible = visible;
  }
});

newsList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-story-id]');
  if (button) selectStory(button.dataset.storyId);
});

document.querySelector('#reset-view').addEventListener('click', () => {
  camera.position.set(2.45, 1.35, 2.65);
  controls.target.set(0, 0, 0);
  controls.autoRotate = true;
  controls.update();
});

renderer.domElement.addEventListener('pointerdown', (event) => {
  pointerStart = { x: event.clientX, y: event.clientY };
});

renderer.domElement.addEventListener('pointerup', (event) => {
  if (!pointerStart || Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 5) {
    pointerStart = null;
    return;
  }
  pointerStart = null;
  const bounds = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
  pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(markerMeshes.filter((marker) => marker.visible), true)[0];
  if (hit) selectStory(hit.object.userData.storyId);
});

window.addEventListener('resize', resize);
animate();

function makeEarthTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const context = canvas.getContext('2d');
  const ocean = context.createLinearGradient(0, 0, 0, canvas.height);
  ocean.addColorStop(0, '#183d5a');
  ocean.addColorStop(0.52, '#0f2c46');
  ocean.addColorStop(1, '#10243a');
  context.fillStyle = ocean;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = '#527b72';
  context.strokeStyle = '#86a998';
  context.lineWidth = 2;
  const landmasses = [
    [[-168, 70], [-145, 71], [-128, 57], [-124, 48], [-117, 32], [-105, 23], [-97, 17], [-83, 9], [-78, 25], [-65, 45], [-54, 51], [-61, 60], [-82, 67], [-105, 73], [-132, 72]],
    [[-81, 12], [-70, 9], [-51, -2], [-44, -15], [-52, -29], [-66, -55], [-75, -43], [-80, -13]],
    [[-18, 35], [4, 38], [28, 32], [42, 12], [50, -12], [35, -34], [18, -35], [4, -27], [-8, -5], [-16, 15]],
    [[-11, 72], [10, 71], [28, 66], [42, 58], [58, 60], [72, 54], [88, 55], [103, 50], [120, 53], [137, 48], [151, 59], [170, 61], [179, 52], [166, 42], [145, 39], [134, 32], [122, 22], [111, 8], [101, 5], [91, 20], [78, 8], [67, 25], [56, 27], [47, 40], [34, 36], [24, 47], [12, 54], [-2, 50]],
    [[112, -11], [130, -12], [151, -24], [153, -38], [137, -43], [116, -34]],
    [[-53, 60], [-45, 59], [-40, 68], [-47, 82], [-58, 83], [-64, 75]],
    [[130, 32], [135, 34], [141, 40], [145, 44], [141, 35]],
    [[-8, 50], [-5, 58], [0, 58], [2, 51]],
    [[47, -13], [50, -16], [49, -25], [44, -22]]
  ];

  for (const polygon of landmasses) {
    context.beginPath();
    polygon.forEach(([longitude, latitude], index) => {
      const x = ((longitude + 180) / 360) * canvas.width;
      const y = ((90 - latitude) / 180) * canvas.height;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.fill();
    context.stroke();
  }

  context.strokeStyle = 'rgba(125, 185, 210, 0.10)';
  context.lineWidth = 1;
  for (let longitude = -180; longitude <= 180; longitude += 30) {
    const x = ((longitude + 180) / 360) * canvas.width;
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, canvas.height);
    context.stroke();
  }
  for (let latitude = -60; latitude <= 60; latitude += 30) {
    const y = ((90 - latitude) / 180) * canvas.height;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y);
    context.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

function makeGrid() {
  const grid = new THREE.Group();
  const material = new THREE.LineBasicMaterial({
    color: 0x92c4df,
    transparent: true,
    opacity: 0.13
  });
  const radius = 1.003;

  for (let latitude = -60; latitude <= 60; latitude += 30) {
    const points = [];
    for (let longitude = -180; longitude <= 180; longitude += 3) {
      points.push(latLonToVector(latitude, longitude, radius));
    }
    grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material));
  }
  for (let longitude = -180; longitude < 180; longitude += 30) {
    const points = [];
    for (let latitude = -90; latitude <= 90; latitude += 3) {
      points.push(latLonToVector(latitude, longitude, radius));
    }
    grid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material));
  }
  return grid;
}

function makeStars() {
  const positions = [];
  for (let index = 0; index < 900; index += 1) {
    const radius = 7 + Math.random() * 15;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions.push(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xa9c8df, size: 0.025, transparent: true, opacity: 0.75 })
  );
}

function createMarker(story) {
  const color = categoryColors[story.category];
  const group = new THREE.Group();
  group.position.copy(latLonToVector(story.lat, story.lon, 1.018));
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), group.position.clone().normalize());
  group.userData.storyId = story.id;

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.027, 16, 16),
    new THREE.MeshBasicMaterial({ color })
  );
  core.userData.storyId = story.id;
  group.add(core);

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 16, 16),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false })
  );
  group.add(halo);
  group.userData.halo = halo;
  group.userData.story = story;
  return group;
}

function latLonToVector(latitude, longitude, radius) {
  const phi = THREE.MathUtils.degToRad(90 - latitude);
  const theta = THREE.MathUtils.degToRad(longitude + 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function renderNewsList() {
  const filteredStories = stories.filter((story) => currentFilter === '全部' || story.category === currentFilter);
  newsList.innerHTML = filteredStories.map((story, index) => `
    <button class="news-item ${story.id === selectedId ? 'selected' : ''}" type="button" data-story-id="${story.id}">
      <span class="news-number">${String(index + 1).padStart(2, '0')}</span>
      <span class="news-item-content">
        <span class="news-meta"><span class="category-dot" style="--category-color:${categoryColors[story.category]}"></span>${story.category}<span class="meta-separator">·</span>${story.city}</span>
        <span class="news-title">${story.title}</span>
        <span class="news-time">${story.time} <span>当地时间</span></span>
      </span>
      <span class="news-arrow" aria-hidden="true">↗</span>
    </button>
  `).join('');
  storyCount.textContent = String(filteredStories.length).padStart(2, '0');
}

function selectStory(id, stopRotation = true) {
  const story = stories.find((item) => item.id === id);
  if (!story) return;
  selectedId = id;
  if (stopRotation) controls.autoRotate = false;
  renderNewsList();
  const color = categoryColors[story.category];
  detailContent.innerHTML = `
    <div class="detail-meta"><span class="detail-category" style="--category-color:${color}">${story.category}</span><span>${story.city}，${story.country}</span><span>${story.time}</span></div>
    <h3>${story.title}</h3>
    <p class="detail-summary">${story.summary}</p>
    <div class="detail-source"><span class="source-avatar">${story.icon}</span><span><strong>${story.source}</strong><small>示例报道 · 非实时内容</small></span></div>
  `;
}

function setToday() {
  document.querySelector('#today').textContent = new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  }).format(new Date());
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
  for (const marker of markerMeshes) {
    const pulse = 1 + Math.sin(time * 2.5 + marker.position.x * 5) * 0.11;
    marker.userData.halo.scale.setScalar(pulse);
    marker.userData.halo.material.opacity = marker.userData.storyId === selectedId ? 0.42 : 0.22;
    marker.scale.setScalar(marker.userData.storyId === selectedId ? 1.18 : 1);
  }
  controls.update();
  renderer.render(scene, camera);
}
