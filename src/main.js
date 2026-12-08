import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { geoCentroid, geoEquirectangular, geoGraticule, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldTopology from 'world-atlas/countries-110m.json';
import { fetchGlobalNews, fetchLiveEvents, normalizeCountryName } from './news.js';
import './style.css';

const categoryPalette = ['#61c9f3', '#82d6a0', '#f3bd72', '#c4a5ff', '#f28f8f', '#72d4c3'];
const countryCentroids = makeCountryCentroids();

const stage = document.querySelector('#globe-stage');
const newsList = document.querySelector('#news-list');
const detailContent = document.querySelector('#detail-content');
const loading = document.querySelector('#loading');
const storyCount = document.querySelector('#story-count');
const feedStatus = document.querySelector('#feed-status');
const liveDot = document.querySelector('.live-dot');
const filters = document.querySelector('#filters');
const contentTabs = document.querySelector('#content-tabs');
const newsTab = document.querySelector('#news-tab');
const eventsTab = document.querySelector('#events-tab');
const newsCount = document.querySelector('#news-count');
const eventsCount = document.querySelector('#events-count');
const panelTitle = document.querySelector('#panel-title');
const globeHintLabel = document.querySelector('#globe-hint-label');
const mapLegendLabel = document.querySelector('#map-legend-label');
const impactTitle = document.querySelector('#impact-title');
const impactCaption = document.querySelector('#impact-caption');
const overviewToggle = document.querySelector('#overview-toggle');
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
const targetGlobeQuaternion = new THREE.Quaternion();
const impactGroup = new THREE.Group();
globeGroup.add(impactGroup);
let newsStories = [];
let eventStories = [];
let stories = [];
let markerMeshes = [];
const markerById = new Map();
let activeContent = 'news';
let selectedId = null;
let currentFilter = '全部';
let overviewMode = false;
let newsFailed = false;
let newsFromCache = false;
let eventFailedSources = [];
let eventsUnavailable = false;
let pointerStart = null;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

const impactRings = Array.from({ length: 3 }, () => {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.003, 8, 64),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })
  );
  impactGroup.add(ring);
  return ring;
});
const impactCore = new THREE.Mesh(
  new THREE.SphereGeometry(0.018, 16, 16),
  new THREE.MeshBasicMaterial()
);
impactCore.position.z = 0.008;
impactGroup.add(impactCore);
const globeMaterial = new THREE.MeshStandardMaterial({
  map: makeEarthTexture(),
  roughness: 0.95,
  metalness: 0
});
const globe = new THREE.Mesh(
  new THREE.SphereGeometry(1, 96, 64),
  globeMaterial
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

renderFilters();
renderNewsList();
setToday();
loadFeeds();

filters.addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  currentFilter = button.dataset.filter;
  filters.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.classList.toggle('active', chip === button);
  });
  const visibleStories = stories.filter(matchesCurrentFilter);
  if (visibleStories.length && !visibleStories.some((story) => story.id === selectedId)) {
    selectStory(visibleStories[0].id, false);
  } else {
    renderNewsList();
  }
  updateMarkerVisibility();
});

contentTabs.addEventListener('click', (event) => {
  const button = event.target.closest('[data-content]');
  if (button && !button.disabled) setContentMode(button.dataset.content);
});

newsList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-story-id]');
  if (button) selectStory(button.dataset.storyId);
});

document.querySelector('#reset-view').addEventListener('click', () => {
  overviewMode = false;
  updateOverviewMode();
  camera.position.set(2.45, 1.35, 2.65);
  controls.target.set(0, 0, 0);
  targetGlobeQuaternion.identity();
  controls.autoRotate = true;
  controls.update();
});

overviewToggle.addEventListener('click', () => {
  overviewMode = !overviewMode;
  updateOverviewMode();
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

async function loadFeeds() {
  const [newsResult, eventResult] = await Promise.allSettled([
    fetchGlobalNews(countryCentroids),
    fetchLiveEvents()
  ]);
  if (newsResult.status === 'fulfilled') {
    newsStories = newsResult.value.stories;
    newsFromCache = newsResult.value.fromCache;
  } else {
    newsFailed = true;
    console.error('Unable to load global news:', newsResult.reason);
  }
  if (eventResult.status === 'fulfilled') {
    eventStories = eventResult.value.stories;
    eventFailedSources = eventResult.value.failedSources;
    if (eventResult.value.failedSources.length) {
      console.warn('Some live event sources failed:', eventResult.value.failedSources);
    }
  } else {
    eventsUnavailable = true;
    console.error('Unable to load live global events:', eventResult.reason);
  }

  newsCount.textContent = String(newsStories.length);
  eventsCount.textContent = String(eventStories.length);
  newsTab.disabled = newsStories.length === 0;
  eventsTab.disabled = eventStories.length === 0;

  for (const story of [...newsStories, ...eventStories]) {
    const marker = createMarker(story);
    marker.visible = false;
    globeGroup.add(marker);
    markerMeshes.push(marker);
    markerById.set(story.id, marker);
  }

  if (newsStories.length || eventStories.length) {
    setContentMode(newsStories.length ? 'news' : 'events');
  } else {
    feedStatus.textContent = '数据暂不可用';
    feedStatus.classList.add('error');
    liveDot.classList.add('error');
    newsList.innerHTML = '<p class="feed-error">暂时无法连接全球新闻或自然事件数据源。请检查网络后重新加载。</p>';
    detailContent.innerHTML = '<p class="detail-summary">没有展示虚构内容；数据源恢复后重新加载页面即可再次尝试。</p>';
    storyCount.textContent = '00';
  }
  loading.remove();
}

function setContentMode(mode) {
  activeContent = mode;
  stories = mode === 'news' ? newsStories : eventStories;
  currentFilter = '全部';
  selectedId = null;
  panelTitle.textContent = mode === 'news' ? '全球新闻' : '全球自然事件';
  globeHintLabel.textContent = mode === 'news' ? '报道来源国' : '自然事件位置';
  mapLegendLabel.textContent = mode === 'news'
    ? '媒体来源国 · 3D 报道分布示意'
    : '自然事件位置 · 坐标精度依来源而异';
  newsTab.classList.toggle('active', mode === 'news');
  newsTab.setAttribute('aria-selected', String(mode === 'news'));
  eventsTab.classList.toggle('active', mode === 'events');
  eventsTab.setAttribute('aria-selected', String(mode === 'events'));
  renderFilters();
  renderNewsList();
  updateMarkerVisibility();

  const sourceErrors = newsFailed || eventsUnavailable || eventFailedSources.length > 0;
  const currentUnavailable = stories.length === 0;
  feedStatus.textContent = currentUnavailable
    ? '此数据源暂不可用'
    : sourceErrors
      ? '部分数据源不可用'
      : mode === 'news'
        ? newsFromCache ? 'GDELT · 缓存新闻' : 'GDELT · 全球新闻'
        : 'NASA EONET + USGS · 自然事件';
  feedStatus.classList.toggle('error', currentUnavailable || sourceErrors);
  liveDot.classList.toggle('error', currentUnavailable || sourceErrors);
  if (stories.length) selectStory(stories[0].id, false, false);
  else {
    newsList.innerHTML = mode === 'news'
      ? '<p class="feed-error">无法加载全球新闻。请检查网络后重新加载。</p>'
      : '<p class="feed-error">无法加载全球自然事件。请检查网络后重新加载。</p>';
    detailContent.innerHTML = '<p class="detail-summary">当前没有展示虚构内容；连接恢复后重新加载页面即可再次尝试。</p>';
    storyCount.textContent = '00';
  }
}

function renderFilters() {
  const filtersForContent = activeContent === 'news'
    ? [...new Set(stories.map((story) => story.sourceCountry))]
    : [...new Set(stories.map((story) => story.category))];
  filters.innerHTML = ['全部', ...filtersForContent].map((filter, index) => `
    <button class="filter-chip ${index === 0 ? 'active' : ''}" type="button" data-filter="${escapeHtml(filter)}">${escapeHtml(filter)}</button>
  `).join('');
}

function matchesCurrentFilter(story) {
  if (currentFilter === '全部') return true;
  return activeContent === 'news'
    ? story.sourceCountry === currentFilter
    : story.category === currentFilter;
}

function updateMarkerVisibility() {
  const visibleIds = new Set(stories.filter(matchesCurrentFilter).map((story) => story.id));
  for (const marker of markerMeshes) {
    marker.visible = visibleIds.has(marker.userData.storyId);
    marker.userData.impactRing.visible = overviewMode && marker.visible;
  }
}

function categoryColor(category) {
  let hash = 0;
  for (const character of category) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0;
  }
  return categoryPalette[Math.abs(hash) % categoryPalette.length];
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function formatEventDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return '时间未提供';
  const formatted = new Intl.DateTimeFormat('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(date);
  return `${formatted} UTC`;
}

function makeCountryCentroids() {
  const countries = feature(worldTopology, worldTopology.objects.countries).features;
  const centroids = new Map();
  for (const country of countries) {
    const name = country.properties?.name;
    if (typeof name !== 'string' || !country.geometry) continue;
    const centroid = geoCentroid(country);
    if (centroid.every(Number.isFinite)) {
      centroids.set(normalizeCountryName(name), centroid);
    }
  }
  return centroids;
}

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
  context.strokeStyle = 'rgba(134, 169, 152, 0.38)';
  context.lineWidth = 0.8;
  const countries = feature(worldTopology, worldTopology.objects.countries).features;
  const projection = geoEquirectangular()
    .scale(canvas.width / (2 * Math.PI))
    .translate([canvas.width / 2, canvas.height / 2]);
  const path = geoPath(projection, context);

  for (const country of countries) {
    if (!country.geometry) continue;
    context.beginPath();
    path(country);
    context.fill('evenodd');
    context.stroke();
  }

  context.strokeStyle = 'rgba(125, 185, 210, 0.10)';
  context.lineWidth = 1;
  const graticule = geoGraticule()
    .step([30, 30])
    .extent([[-180, -85], [180, 85]])();
  context.beginPath();
  path(graticule);
  context.stroke();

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
  const color = categoryColor(story.sourceCountry || story.category);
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
  const impactRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.07, 0.0025, 8, 48),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })
  );
  impactRing.rotation.x = Math.PI / 2;
  impactRing.position.y = 0.004;
  impactRing.visible = false;
  group.add(impactRing);
  group.userData.halo = halo;
  group.userData.impactRing = impactRing;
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
  const filteredStories = stories.filter(matchesCurrentFilter);
  if (!filteredStories.length) {
    newsList.innerHTML = stories.length
      ? '<p class="feed-error">当前筛选条件下没有内容。</p>'
      : '<p class="feed-error">正在等待实时数据。</p>';
    storyCount.textContent = '00';
    return;
  }

  newsList.innerHTML = filteredStories.map((story, index) => `
    <button class="news-item ${story.id === selectedId ? 'selected' : ''}" type="button" data-story-id="${escapeHtml(story.id)}">
      <span class="news-number">${String(index + 1).padStart(2, '0')}</span>
      <span class="news-item-content">
        <span class="news-meta"><span class="category-dot" style="--category-color:${categoryColor(story.sourceCountry || story.category)}"></span>${escapeHtml(activeContent === 'news' ? `${story.sourceCountry} · 媒体来源国` : `${story.category} · ${story.locationLabel}`)}</span>
        <span class="news-title">${escapeHtml(story.title)}</span>
        <span class="news-time">${escapeHtml(formatEventDate(story.date))}</span>
      </span>
      <span class="news-arrow" aria-hidden="true">↗</span>
    </button>
  `).join('');
  storyCount.textContent = String(filteredStories.length).padStart(2, '0');
}

function selectStory(id, stopRotation = true, focus = true) {
  const story = stories.find((item) => item.id === id);
  if (!story) return;
  selectedId = id;
  if (stopRotation) controls.autoRotate = false;
  showImpact(story);
  if (focus) {
    targetGlobeQuaternion.setFromUnitVectors(
      latLonToVector(story.lat, story.lon, 1).normalize(),
      camera.position.clone().normalize()
    );
  }
  renderNewsList();
  const isNews = activeContent === 'news';
  const color = categoryColor(story.sourceCountry || story.category);
  impactTitle.textContent = isNews ? `${story.sourceCountry} · 报道来源` : story.category;
  impactCaption.textContent = isNews
    ? '媒体来源国中心位置估算 · 非事件发生地'
    : `${story.locationLabel} · ${story.locationAccuracy}`;
  const sourceUrl = safeHttpUrl(story.sourceUrl);
  const sourceLink = sourceUrl
    ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(story.sourceName)}</a>`
    : escapeHtml(story.sourceName);
  detailContent.innerHTML = `
    <div class="detail-meta"><span class="detail-category" style="--category-color:${color}">${escapeHtml(story.category)}</span><span>${escapeHtml(story.locationLabel)}</span><span>${escapeHtml(formatEventDate(story.date))}</span></div>
    <h3>${escapeHtml(story.title)}</h3>
    <p class="detail-summary">${escapeHtml(story.summary)}</p>
    <div class="detail-impact"><span class="impact-note-icon">◎</span><span><strong>${isNews ? '新闻地图位置' : '3D 影响效果'}</strong><small>${isNews ? '标记表示发布媒体所在国，不表示新闻事件发生地点。' : '位置标记与扩散脉冲为视觉示意，不代表实际影响范围。'}</small></span></div>
    <div class="detail-source"><span class="source-avatar">${escapeHtml(story.icon)}</span><span><strong>${sourceLink}</strong><small>${isNews ? `GDELT 全球新闻 · ${escapeHtml(story.locationAccuracy)}` : `${story.sourceName === 'USGS' ? 'USGS 全球地震目录' : 'NASA EONET 活跃事件'} · ${escapeHtml(story.locationAccuracy)}`}</small></span></div>
  `;
}

function showImpact(story) {
  const normal = latLonToVector(story.lat, story.lon, 1).normalize();
  impactGroup.position.copy(normal.clone().multiplyScalar(1.022));
  impactGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  impactCore.material.color.set(categoryColor(story.sourceCountry || story.category));
  for (const ring of impactRings) {
    ring.material.color.set(categoryColor(story.sourceCountry || story.category));
  }
}

function updateOverviewMode() {
  overviewToggle.setAttribute('aria-pressed', String(overviewMode));
  overviewToggle.textContent = overviewMode ? '退出全域透视' : '全域透视';
  overviewToggle.classList.toggle('active', overviewMode);
  globeMaterial.transparent = overviewMode;
  globeMaterial.opacity = overviewMode ? 0.28 : 1;
  globeMaterial.depthWrite = !overviewMode;
  globeMaterial.needsUpdate = true;
  controls.autoRotate = !overviewMode;
  camera.position.set(0, 0, overviewMode ? 4.25 : 3.8);
  targetGlobeQuaternion.identity();
  for (const marker of markerMeshes) {
    marker.userData.impactRing.visible = overviewMode && marker.visible;
  }
  impactCaption.textContent = overviewMode
    ? `透视模式 · 显示地球两侧的${activeContent === 'news' ? '媒体来源国报道' : '活跃自然事件'}`
    : activeContent === 'news'
      ? '报道来源国分布 · 视觉示意'
      : '3D 影响脉冲 · 动画示意';
  controls.update();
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
  globeGroup.quaternion.slerp(targetGlobeQuaternion, 0.04);
  impactRings.forEach((ring, index) => {
    const phase = (time * 0.38 + index / impactRings.length) % 1;
    ring.scale.setScalar(0.8 + phase * 3.8);
    ring.material.opacity = (1 - phase) * 0.58;
  });
  for (const marker of markerMeshes) {
    const pulse = 1 + Math.sin(time * 2.5 + marker.position.x * 5) * 0.11;
    marker.userData.halo.scale.setScalar(pulse);
    marker.userData.halo.material.opacity = marker.userData.storyId === selectedId ? 0.42 : 0.22;
    marker.scale.setScalar(marker.userData.storyId === selectedId ? 1.18 : 1);
    const impactRing = marker.userData.impactRing;
    if (overviewMode && impactRing.visible) {
      const phase = (time * 0.32 + stories.indexOf(marker.userData.story) / stories.length) % 1;
      impactRing.scale.setScalar(0.7 + phase * 2.2);
      impactRing.material.opacity = (1 - phase) * 0.46;
    }
  }
  controls.update();
  renderer.render(scene, camera);
}
