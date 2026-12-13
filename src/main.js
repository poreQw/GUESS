import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { geoCentroid, geoEquirectangular, geoGraticule, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import worldTopology from 'world-atlas/countries-110m.json';
import { fetchGlobalNews, fetchLiveEvents, getEventImpactScale, normalizeCountryName } from './news.js';
import { defaultLanguage, supportedLanguages, translate } from './i18n.js';
import './style.css';

const categoryPalette = ['#61c9f3', '#82d6a0', '#f3bd72', '#c4a5ff', '#f28f8f', '#72d4c3'];
const languageStorageKey = 'guess-language';
const localeCodes = { ko: 'ko-KR', zh: 'zh-CN', en: 'en-US' };
let currentLanguage = getPreferredLanguage();
const countryCentroids = makeCountryCentroids();

const stage = document.querySelector('#globe-stage');
const flatMap = document.querySelector('#flat-map');
const terrainLegend = document.querySelector('#terrain-legend');
const terrainStatus = document.querySelector('#terrain-status');
const mapModeToggle = document.querySelector('#map-mode-switch');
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
const globeCaption = document.querySelector('.globe-caption');
const globeHintLabel = document.querySelector('#globe-hint-label');
const mapLegendLabel = document.querySelector('#map-legend-label');
const impactTitle = document.querySelector('#impact-title');
const impactCaption = document.querySelector('#impact-caption');
const overviewToggle = document.querySelector('#overview-toggle');
const languageSelect = document.querySelector('#language-select');
const refreshNewsButton = document.querySelector('#refresh-news');
const liveNewsLink = document.querySelector('#live-news-link');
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
controls.dampingFactor = 0.1;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.7;
controls.enablePan = false;
controls.minDistance = 1.65;
controls.maxDistance = 5.2;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.16;
controls.minPolarAngle = 0.05;
controls.maxPolarAngle = Math.PI - 0.05;
controls.touches.ONE = THREE.TOUCH.ROTATE;
controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;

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
let mapMode = 'globe';
let terrainReliefDataUrl = null;
let terrainLoadPromise = null;
let terrainState = 'idle';
let selectedId = null;
let currentFilter = '全部';
let overviewMode = false;
let newsFailed = false;
let newsFromCache = false;
let feedsLoaded = false;
let eventFailedSources = [];
let eventsUnavailable = false;
let pointerStart = null;
let isControllingGlobe = false;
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
const wildfireEffect = createWildfireEffect();
globeGroup.add(wildfireEffect.group);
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

applyTranslations();
renderFilters();
renderNewsList();
loadFeeds();

languageSelect.addEventListener('change', () => {
  currentLanguage = supportedLanguages.includes(languageSelect.value)
    ? languageSelect.value
    : defaultLanguage;
  try {
    localStorage.setItem(languageStorageKey, currentLanguage);
  } catch (error) {
    console.warn('Unable to save the selected language:', error);
  }
  applyTranslations();
  globeCaption.textContent = t(mapMode === 'flat' ? 'flatMapCaption' : 'globeCaption');
  if (mapMode === 'flat') renderFlatMap();
  updateTerrainStatus();
  updateOverviewLabels();
  if (feedsLoaded) {
    const previousFilter = currentFilter;
    const previousSelection = selectedId;
    setContentMode(activeContent);
    currentFilter = previousFilter;
    renderFilters();
    filters.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.filter === currentFilter);
    });
    const visibleStories = stories.filter(matchesCurrentFilter);
    const selectedStory = visibleStories.find((story) => story.id === previousSelection) || visibleStories[0];
    if (selectedStory) selectStory(selectedStory.id, false, false);
  } else {
    feedStatus.textContent = t('statusConnecting');
    renderFilters();
    renderNewsList();
  }
});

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

flatMap.addEventListener('click', (event) => {
  const marker = event.target.closest('[data-story-id]');
  if (marker) {
    selectStory(marker.dataset.storyId);
    return;
  }
  const svg = flatMap.querySelector('svg');
  if (!svg) return;
  const bounds = svg.getBoundingClientRect();
  const scale = Math.min(bounds.width / 1000, bounds.height / 500);
  const offsetX = (bounds.width - scale * 1000) / 2;
  const offsetY = (bounds.height - scale * 500) / 2;
  const x = (event.clientX - bounds.left - offsetX) / scale;
  const y = (event.clientY - bounds.top - offsetY) / scale;
  let nearest = null;
  let nearestDistance = Infinity;
  for (const candidate of flatMap.querySelectorAll('.flat-marker')) {
    const distance = Math.hypot(
      Number(candidate.dataset.mapX) - x,
      Number(candidate.dataset.mapY) - y
    );
    if (distance < nearestDistance) {
      nearest = candidate;
      nearestDistance = distance;
    }
  }
  if (nearest && nearestDistance <= 14 / scale) selectStory(nearest.dataset.storyId);
});

flatMap.addEventListener('keydown', (event) => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-story-id]')) {
    event.preventDefault();
    selectStory(event.target.dataset.storyId);
  }
});

mapModeToggle.addEventListener('click', () => {
  setMapMode(mapMode === 'flat' ? 'globe' : 'flat');
});

if (refreshNewsButton) {
  refreshNewsButton.addEventListener('click', () => {
    refreshNewsButton.disabled = true;
    feedStatus.textContent = t('statusConnecting');
    loadFeeds({ forceRefresh: true }).finally(() => {
      refreshNewsButton.disabled = false;
    });
  });
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  pointerStart = { x: event.clientX, y: event.clientY };
});

controls.addEventListener('start', () => {
  isControllingGlobe = true;
  controls.autoRotate = false;
  targetGlobeQuaternion.identity();
});

controls.addEventListener('end', () => {
  isControllingGlobe = false;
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
  const signalObjects = impactGroup.visible
    ? [...impactRings, impactCore]
    : [];
  const hitTargets = [
    ...markerMeshes.filter((marker) => marker.visible),
    ...signalObjects
  ];
  const hit = raycaster.intersectObjects(hitTargets, true)[0];
  if (hit) {
    const storyId = hit.object.userData.storyId;
    if (storyId) selectStory(storyId);
  }
});

window.addEventListener('resize', resize);
animate();

function t(key) {
  return translate(currentLanguage, key);
}

function getPreferredLanguage() {
  try {
    const savedLanguage = localStorage.getItem(languageStorageKey);
    return supportedLanguages.includes(savedLanguage) ? savedLanguage : defaultLanguage;
  } catch (error) {
    console.warn('Unable to read the saved language:', error);
    return defaultLanguage;
  }
}

function applyTranslations() {
  const locale = localeCodes[currentLanguage];
  document.documentElement.lang = locale;
  document.title = t('document.title');
  document.querySelector('meta[name="description"]').content = t('document.description');
  languageSelect.value = currentLanguage;
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
    element.setAttribute('aria-label', t(element.dataset.i18nAria));
  });
  document.querySelectorAll('[data-i18n-title]').forEach((element) => {
    element.title = t(element.dataset.i18nTitle);
  });
  updateMapModeLabel();
  setToday();
}

async function loadFeeds(options = {}) {
  const [newsResult, eventResult] = await Promise.allSettled([
    fetchGlobalNews(countryCentroids, options),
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

  feedsLoaded = true;
  newsCount.textContent = String(newsStories.length);
  eventsCount.textContent = String(eventStories.length);
  newsTab.disabled = newsStories.length === 0;
  eventsTab.disabled = eventStories.length === 0;

  for (const marker of markerMeshes) globeGroup.remove(marker);
  markerMeshes = [];
  markerById.clear();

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
    feedStatus.textContent = t('statusUnavailable');
    feedStatus.classList.add('error');
    liveDot.classList.add('error');
    newsList.innerHTML = `<p class="feed-error">${escapeHtml(t('errorNewsAndEvents'))}</p>`;
    detailContent.innerHTML = `<p class="detail-summary">${escapeHtml(t('noFiction'))}</p>`;
    storyCount.textContent = '00';
  }
  loading.remove();
}

function setContentMode(mode) {
  activeContent = mode;
  stories = mode === 'news' ? newsStories : eventStories;
  if (liveNewsLink) liveNewsLink.hidden = mode !== 'news';
  currentFilter = '全部';
  selectedId = null;
  wildfireEffect.group.visible = false;
  panelTitle.textContent = mode === 'news' ? t('news') : t('events');
  globeHintLabel.textContent = mode === 'news' ? t('hintNews') : t('hintEvents');
  updateMapLegend();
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
    ? t('statusSourceUnavailable')
    : sourceErrors
      ? t('statusPartial')
      : mode === 'news'
        ? newsFromCache ? t('statusCached') : t('statusGlobalNews')
        : t('statusEvents');
  feedStatus.classList.toggle('error', currentUnavailable || sourceErrors);
  liveDot.classList.toggle('error', currentUnavailable || sourceErrors);
  if (stories.length) selectStory(stories[0].id, false, false);
  else {
    newsList.innerHTML = mode === 'news'
      ? `<p class="feed-error">${escapeHtml(t('errorNews'))}</p>`
      : `<p class="feed-error">${escapeHtml(t('errorEvents'))}</p>`;
    detailContent.innerHTML = `<p class="detail-summary">${escapeHtml(t('detailNoFiction'))}</p>`;
    storyCount.textContent = '00';
  }
}

function renderFilters() {
  const filtersForContent = activeContent === 'news'
    ? [...new Set(stories.map((story) => story.sourceCountry))]
    : [...new Set(stories.map((story) => story.category))];
  filters.innerHTML = ['全部', ...filtersForContent].map((filter, index) => `
    <button class="filter-chip ${index === 0 ? 'active' : ''}" type="button" data-filter="${escapeHtml(filter)}">${escapeHtml(filter === '全部' ? t('all') : localizedCategory(filter))}</button>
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
  if (mapMode === 'flat') renderFlatMap();
}

function setMapMode(mode) {
  mapMode = mode === 'flat' ? 'flat' : 'globe';
  const isFlat = mapMode === 'flat';
  stage.classList.toggle('flat-mode', isFlat);
  flatMap.hidden = !isFlat;
  mapModeToggle.classList.toggle('active', isFlat);
  mapModeToggle.setAttribute('aria-pressed', String(isFlat));
  updateMapModeLabel();
  overviewToggle.hidden = isFlat;
  terrainLegend.hidden = !isFlat;
  globeCaption.textContent = t(isFlat ? 'flatMapCaption' : 'globeCaption');
  controls.enabled = !isFlat;
  controls.autoRotate = !isFlat && !overviewMode && selectedId === null;
  updateMapLegend();
  if (isFlat) {
    renderFlatMap();
    loadTerrainRelief();
  } else resize();
}

function updateMapModeLabel() {
  mapModeToggle.textContent = t(mapMode === 'flat' ? 'mapGlobe' : 'mapFlat');
}

function updateMapLegend() {
  const key = activeContent === 'news'
    ? mapMode === 'flat' ? 'legendNewsFlat' : 'legendNews'
    : mapMode === 'flat' ? 'legendEventsFlat' : 'legendEvents';
  mapLegendLabel.textContent = t(key);
}

function renderFlatMap() {
  if (!flatMap || mapMode !== 'flat') return;

  const countries = feature(worldTopology, worldTopology.objects.countries).features;
  const collection = { type: 'FeatureCollection', features: countries };
  const projection = createFlatMapProjection(collection);
  const path = geoPath(projection);
  const gridPath = path(geoGraticule().step([30, 30])());
  const landMaskPath = path(collection);
  const countryPaths = countries
    .filter((country) => country.geometry)
    .map((country) => `<path class="${terrainReliefDataUrl ? 'flat-relief-country' : 'flat-country'}" d="${path(country)}"></path>`)
    .join('');
  const reliefLayer = terrainReliefDataUrl
    ? `<image class="flat-relief" href="${terrainReliefDataUrl}" x="0" y="0" width="1000" height="500" preserveAspectRatio="none"></image>`
    : '';
  const positions = new Map();
  const markerGroups = stories.filter(matchesCurrentFilter).map((story) => {
    const position = projection([story.lon, story.lat]);
    if (!position || !position.every(Number.isFinite)) return '';
    const key = `${Math.round(position[0])}:${Math.round(position[1])}`;
    const overlapIndex = positions.get(key) || 0;
    positions.set(key, overlapIndex + 1);
    const spread = overlapIndex ? 2 + Math.sqrt(overlapIndex) * 2.2 : 0;
    const angle = overlapIndex * 2.4;
    const x = position[0] + Math.cos(angle) * spread;
    const y = position[1] + Math.sin(angle) * spread;
    const color = story.category === '野火' ? '#ff7a22' : categoryColor(story.sourceCountry || story.category);
    const radius = 2.2 + Math.min(getEventImpactScale(story), 2) * 1.4;
    const selected = story.id === selectedId;
    return `
      <g class="flat-marker ${selected ? 'selected' : ''}" data-story-id="${escapeHtml(story.id)}" data-map-x="${x}" data-map-y="${y}" tabindex="0" role="button" aria-label="${escapeHtml(story.title)}" style="color:${color}">
        <title>${escapeHtml(story.title)}</title>
        <circle class="flat-marker-ring" cx="${x}" cy="${y}" r="5"></circle>
        <circle class="flat-marker-core" cx="${x}" cy="${y}" r="${radius}" fill="${color}"></circle>
      </g>
    `;
  }).join('');

  flatMap.innerHTML = `
    <svg viewBox="0 0 1000 500" role="group" aria-label="${escapeHtml(t('flatMapStage'))}" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="flat-ocean" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#102c42"></stop>
          <stop offset="1" stop-color="#091a29"></stop>
        </linearGradient>
        <clipPath id="flat-land-mask">
          <path d="${landMaskPath}" fill-rule="evenodd"></path>
        </clipPath>
      </defs>
      <rect x="0" y="0" width="1000" height="500" fill="url(#flat-ocean)"></rect>
      <g clip-path="url(#flat-land-mask)">${reliefLayer}</g>
      <path class="flat-grid" d="${gridPath}"></path>
      ${countryPaths}
      ${markerGroups}
    </svg>
  `;
}

function createFlatMapProjection(collection) {
  return geoEquirectangular().fitExtent([[22, 14], [978, 486]], collection);
}

function updateTerrainStatus() {
  const key = terrainState === 'ready'
    ? 'terrainReady'
    : terrainState === 'unavailable'
      ? 'terrainUnavailable'
      : 'terrainLoading';
  terrainStatus.textContent = t(key);
}

function loadTerrainRelief() {
  if (terrainLoadPromise) return terrainLoadPromise;
  terrainState = 'loading';
  updateTerrainStatus();
  terrainLoadPromise = createTerrainReliefDataUrl()
    .then((dataUrl) => {
      terrainReliefDataUrl = dataUrl;
      terrainState = 'ready';
      updateTerrainStatus();
      renderFlatMap();
    })
    .catch((error) => {
      terrainState = 'unavailable';
      updateTerrainStatus();
      console.warn('Unable to load terrain elevation tiles:', error);
    });
  return terrainLoadPromise;
}

async function createTerrainReliefDataUrl() {
  const zoom = 2;
  const tileSize = 256;
  const tilesPerAxis = 2 ** zoom;
  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = tileSize * tilesPerAxis;
  sourceCanvas.height = tileSize * tilesPerAxis;
  const sourceContext = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const tileRequests = [];

  for (let tileY = 0; tileY < tilesPerAxis; tileY += 1) {
    for (let tileX = 0; tileX < tilesPerAxis; tileX += 1) {
      tileRequests.push((async () => {
        const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${zoom}/${tileX}/${tileY}.png`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Terrain tile returned HTTP ${response.status}`);
        const bitmap = await createImageBitmap(await response.blob());
        sourceContext.drawImage(bitmap, tileX * tileSize, tileY * tileSize);
        bitmap.close();
      })());
    }
  }

  const tileResults = await Promise.allSettled(tileRequests);
  const loadedTiles = tileResults.filter((result) => result.status === 'fulfilled').length;
  if (loadedTiles < 12) {
    throw new Error(`Only ${loadedTiles} of ${tileRequests.length} terrain tiles loaded`);
  }

  const source = sourceContext.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
  const width = 1000;
  const height = 500;
  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = width;
  outputCanvas.height = height;
  const outputContext = outputCanvas.getContext('2d');
  const output = outputContext.createImageData(width, height);
  const countries = feature(worldTopology, worldTopology.objects.countries).features;
  const projection = createFlatMapProjection({ type: 'FeatureCollection', features: countries });
  const sourceWidth = sourceCanvas.width;
  const sourceHeight = sourceCanvas.height;
  const elevations = new Float32Array(sourceWidth * sourceHeight);

  for (let pixel = 0; pixel < elevations.length; pixel += 1) {
    const channel = pixel * 4;
    elevations[pixel] = source.data[channel] * 256 +
      source.data[channel + 1] +
      source.data[channel + 2] / 256 -
      32768;
  }

  function sampleElevation(longitude, latitude) {
    const latitudeRadians = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(latitude, -85.0511, 85.0511));
    const mercatorY = (1 - Math.log(Math.tan(Math.PI / 4 + latitudeRadians / 2)) / Math.PI) / 2;
    const sourceX = (((longitude + 180) / 360) * sourceWidth + sourceWidth) % sourceWidth;
    const sourceY = THREE.MathUtils.clamp(mercatorY * sourceHeight, 0, sourceHeight - 1);
    const x0 = Math.floor(sourceX);
    const y0 = Math.floor(sourceY);
    const x1 = (x0 + 1) % sourceWidth;
    const y1 = Math.min(y0 + 1, sourceHeight - 1);
    const xWeight = sourceX - x0;
    const yWeight = sourceY - y0;
    const top = THREE.MathUtils.lerp(
      elevations[y0 * sourceWidth + x0],
      elevations[y0 * sourceWidth + x1],
      xWeight
    );
    const bottom = THREE.MathUtils.lerp(
      elevations[y1 * sourceWidth + x0],
      elevations[y1 * sourceWidth + x1],
      xWeight
    );
    return THREE.MathUtils.lerp(top, bottom, yWeight);
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const coordinates = projection.invert([x + 0.5, y + 0.5]);
      if (!coordinates || Math.abs(coordinates[1]) > 85.0511) continue;
      const [longitude, latitude] = coordinates;
      const elevation = sampleElevation(longitude, latitude);
      if (!Number.isFinite(elevation) || elevation < -1200) continue;
      const left = sampleElevation(longitude - 0.7, latitude);
      const right = sampleElevation(longitude + 0.7, latitude);
      const north = sampleElevation(longitude, latitude + 0.7);
      const south = sampleElevation(longitude, latitude - 0.7);
      const shade = THREE.MathUtils.clamp(
        0.9 + (left - right) * 0.00022 + (south - north) * 0.00016,
        0.66,
        1.28
      );
      const color = terrainColor(elevation, shade);
      const offset = (y * width + x) * 4;
      output.data[offset] = color[0];
      output.data[offset + 1] = color[1];
      output.data[offset + 2] = color[2];
      output.data[offset + 3] = 238;
    }
  }

  outputContext.putImageData(output, 0, 0);
  return outputCanvas.toDataURL('image/png');
}

function terrainColor(elevation, shade) {
  const stops = [
    [-500, [43, 79, 91]],
    [-100, [54, 91, 86]],
    [0, [48, 91, 73]],
    [250, [77, 116, 77]],
    [800, [126, 133, 87]],
    [1800, [151, 129, 94]],
    [3200, [181, 157, 125]],
    [5000, [211, 199, 171]],
    [7000, [242, 237, 222]]
  ];
  let lower = stops[0];
  let upper = stops[stops.length - 1];
  for (let index = 1; index < stops.length; index += 1) {
    if (elevation <= stops[index][0]) {
      lower = stops[index - 1];
      upper = stops[index];
      break;
    }
  }
  const amount = THREE.MathUtils.clamp(
    (elevation - lower[0]) / (upper[0] - lower[0]),
    0,
    1
  );
  return lower[1].map((channel, index) => Math.round(
    THREE.MathUtils.clamp(THREE.MathUtils.lerp(channel, upper[1][index], amount) * shade, 0, 255)
  ));
}

function categoryColor(category) {
  let hash = 0;
  for (const character of category) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0;
  }
  return categoryPalette[Math.abs(hash) % categoryPalette.length];
}

function getStoryImpactScale(story) {
  return getEventImpactScale(story);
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

function localizedCategory(category) {
  const result = t(`category.${category}`);
  return result.startsWith('category.') ? category : result;
}

function localizedLocationAccuracy(story) {
  if (story.category === '新闻联播') return t('locationNews');
  if (story.locationAccuracy === 'USGS 震中坐标') return t('locationUs');
  if (story.locationAccuracy === '报告坐标') return t('locationReported');
  if (story.locationAccuracy === '范围中心估算') return t('locationArea');
  return story.locationAccuracy;
}

function localizedLocationLabel(story) {
  return activeContent === 'news'
    ? `${story.sourceCountry} · ${t('mediaCountry')}`
    : story.locationLabel;
}

function localizedSummary(story) {
  if (activeContent === 'news') {
    return t('newsSummary').replace('{country}', story.sourceCountry);
  }
  if (story.sourceName === 'USGS') {
    const match = /^震级 ([\d.]+)(?: · 深度 ([\d.]+) km)?$/.exec(story.summary);
    if (match) {
      const magnitude = currentLanguage === 'ko'
        ? `규모 ${match[1]}`
        : currentLanguage === 'en'
          ? `Magnitude ${match[1]}`
          : `震级 ${match[1]}`;
      const depth = match[2]
        ? currentLanguage === 'ko'
          ? ` · 깊이 ${match[2]} km`
          : currentLanguage === 'en'
            ? ` · Depth ${match[2]} km`
            : ` · 深度 ${match[2]} km`
        : '';
      return `${magnitude}${depth}`;
    }
  }
  return story.summary;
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
  if (!value || Number.isNaN(date.getTime())) return t('dateUnavailable');
  const formatted = new Intl.DateTimeFormat(localeCodes[currentLanguage], {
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
  const color = story.category === '野火'
    ? '#ff7a22'
    : categoryColor(story.sourceCountry || story.category);
  const impactScale = getStoryImpactScale(story);
  const group = new THREE.Group();
  group.position.copy(latLonToVector(story.lat, story.lon, 1.018));
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), group.position.clone().normalize());
  group.userData.storyId = story.id;

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(story.category === '野火' ? 0.012 : 0.027, 16, 16),
    new THREE.MeshBasicMaterial({ color })
  );
  core.userData.storyId = story.id;
  group.add(core);

  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(story.category === '野火' ? 0.03 : 0.055, 16, 16),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false })
  );
  halo.userData.storyId = story.id;
  group.add(halo);
  const impactRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.07, 0.0025, 8, 48),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })
  );
  impactRing.userData.storyId = story.id;
  impactRing.rotation.x = Math.PI / 2;
  impactRing.position.y = 0.004;
  impactRing.visible = false;
  group.add(impactRing);
  group.userData.halo = halo;
  group.userData.impactRing = impactRing;
  group.userData.story = story;
  group.userData.impactScale = impactScale;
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
      ? `<p class="feed-error">${escapeHtml(t('emptyFilter'))}</p>`
      : `<p class="feed-error">${escapeHtml(t('waitingData'))}</p>`;
    storyCount.textContent = '00';
    return;
  }

  newsList.innerHTML = filteredStories.map((story, index) => `
    <button class="news-item ${story.id === selectedId ? 'selected' : ''}" type="button" data-story-id="${escapeHtml(story.id)}">
      <span class="news-number">${String(index + 1).padStart(2, '0')}</span>
      <span class="news-item-content">
        <span class="news-meta"><span class="category-dot" style="--category-color:${categoryColor(story.sourceCountry || story.category)}"></span>${escapeHtml(activeContent === 'news' ? `${story.sourceCountry} · ${t('mediaCountry')}` : `${localizedCategory(story.category)} · ${story.locationLabel}`)}</span>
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
  updateWildfireEffect(story);
  if (focus) {
    targetGlobeQuaternion.setFromUnitVectors(
      latLonToVector(story.lat, story.lon, 1).normalize(),
      camera.position.clone().normalize()
    );
  }
  renderNewsList();
  const isNews = activeContent === 'news';
  const color = categoryColor(story.sourceCountry || story.category);
  const categoryLabel = localizedCategory(story.category);
  const locationLabel = localizedLocationLabel(story);
  const locationAccuracy = localizedLocationAccuracy(story);
  impactTitle.textContent = isNews
    ? `${story.sourceCountry} · ${t('sourceMedia')}`
    : categoryLabel;
  impactCaption.textContent = isNews
    ? t('newsAccuracy')
    : story.category === '野火'
      ? t('wildfireVisual')
      : `${locationLabel} · ${locationAccuracy}`;
  const sourceUrl = safeHttpUrl(story.sourceUrl);
  const sourceLink = sourceUrl
    ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(story.sourceName)}</a>`
    : escapeHtml(story.sourceName);
  detailContent.innerHTML = `
    <div class="detail-meta"><span class="detail-category" style="--category-color:${color}">${escapeHtml(categoryLabel)}</span><span>${escapeHtml(locationLabel)}</span><span>${escapeHtml(formatEventDate(story.date))}</span></div>
    <h3>${escapeHtml(story.title)}</h3>
    <p class="detail-summary">${escapeHtml(localizedSummary(story))}</p>
    <div class="detail-impact"><span class="impact-note-icon">◎</span><span><strong>${isNews ? t('newsMapLocation') : story.category === '野火' ? t('wildfireEffect') : t('impactEffect')}</strong><small>${isNews ? t('newsMapNote') : story.category === '野火' ? t('wildfireNote') : t('impactNote')}</small></span></div>
    <div class="detail-source"><span class="source-avatar">${escapeHtml(story.icon)}</span><span><strong>${sourceLink}</strong><small>${isNews ? `${t('newsProvider')} · ${escapeHtml(locationAccuracy)}` : `${story.sourceName === 'USGS' ? t('usgsProvider') : t('nasaProvider')} · ${escapeHtml(locationAccuracy)}`}</small></span></div>
  `;
  if (mapMode === 'flat') renderFlatMap();
}

function createWildfireEffect() {
  const group = new THREE.Group();
  const groundGroup = new THREE.Group();
  const flameGroup = new THREE.Group();
  group.visible = false;
  group.add(groundGroup, flameGroup);
  const flameTexture = createFlameTexture();
  const smokeTexture = createSmokeTexture();
  const flames = [];
  const flameCones = [];
  const smoke = [];
  const embers = [];

  const groundGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.105, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff3d12,
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    })
  );
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.y = 0.006;
  groundGroup.add(groundGlow);

  const burnRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.004, 8, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff6a20,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  burnRing.rotation.x = Math.PI / 2;
  burnRing.position.y = 0.008;
  groundGroup.add(burnRing);

  for (let index = 0; index < 7; index += 1) {
    const angle = index * 2.399;
    const radius = index === 0 ? 0 : 0.018 + (index % 3) * 0.012;
    const height = 0.15 + (index % 3) * 0.045;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.032 + (index % 2) * 0.009, height, 12, 3),
      new THREE.MeshBasicMaterial({
        color: index % 3 === 0 ? 0xffc247 : 0xff5b16,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false
      })
    );
    cone.userData = {
      phase: index * 1.7,
      baseX: Math.cos(angle) * radius,
      baseZ: Math.sin(angle) * radius,
      baseY: 0.018 + height / 2,
      baseHeight: height
    };
    flameGroup.add(cone);
    flameCones.push(cone);
  }

  for (let index = 0; index < 9; index += 1) {
    const material = new THREE.SpriteMaterial({
      map: flameTexture,
      color: index % 3 === 0 ? 0xffb52c : 0xe94b16,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      toneMapped: false
    });
    const sprite = new THREE.Sprite(material);
    const angle = index * 2.399;
    const radius = 0.018 + (index % 3) * 0.018;
    sprite.userData = {
      phase: (index * 0.173) % 1,
      speed: 0.72 + (index % 4) * 0.11,
      rise: 0.12 + (index % 3) * 0.025,
      baseX: Math.cos(angle) * radius,
      baseZ: Math.sin(angle) * radius,
      width: 0.058 + (index % 3) * 0.012,
      height: 0.16 + (index % 2) * 0.035
    };
    flameGroup.add(sprite);
    flames.push(sprite);
  }

  for (let index = 0; index < 16; index += 1) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: smokeTexture,
      color: index % 3 === 0 ? 0xb7afa2 : 0x9e9c94,
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    }));
    sprite.userData = {
      phase: (index * 0.137) % 1,
      speed: 0.16 + (index % 4) * 0.025,
      rise: 0.34 + (index % 5) * 0.045,
      baseX: Math.sin(index * 2.1) * 0.04,
      baseZ: Math.cos(index * 2.1) * 0.035,
      width: 0.075 + (index % 4) * 0.02,
      height: 0.08 + (index % 3) * 0.018
    };
    flameGroup.add(sprite);
    smoke.push(sprite);
  }

  for (let index = 0; index < 18; index += 1) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flameTexture,
      color: index % 2 ? 0xffb52e : 0xff5a18,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      toneMapped: false
    }));
    sprite.userData = {
      phase: (index * 0.191) % 1,
      speed: 0.48 + (index % 5) * 0.09,
      rise: 0.12 + (index % 4) * 0.04,
      baseX: Math.sin(index * 1.7) * 0.065,
      baseZ: Math.cos(index * 1.7) * 0.05,
      width: 0.009 + (index % 3) * 0.003,
      height: 0.012 + (index % 2) * 0.006
    };
    flameGroup.add(sprite);
    embers.push(sprite);
  }

  return { group, groundGroup, flameGroup, flames, flameCones, smoke, embers, groundGlow, burnRing };
}

function createFlameTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const context = canvas.getContext('2d');
  const outer = context.createRadialGradient(64, 124, 6, 64, 124, 82);
  outer.addColorStop(0, 'rgba(255,239,130,0.95)');
  outer.addColorStop(0.28, 'rgba(255,189,37,0.98)');
  outer.addColorStop(0.62, 'rgba(255,92,16,0.83)');
  outer.addColorStop(1, 'rgba(214,27,5,0)');
  context.fillStyle = outer;
  context.beginPath();
  context.moveTo(64, 4);
  context.bezierCurveTo(53, 38, 22, 57, 25, 111);
  context.bezierCurveTo(8, 147, 30, 184, 64, 188);
  context.bezierCurveTo(104, 183, 122, 148, 103, 111);
  context.bezierCurveTo(104, 77, 80, 57, 64, 4);
  context.fill();

  const inner = context.createRadialGradient(63, 139, 2, 63, 139, 44);
  inner.addColorStop(0, 'rgba(255,249,193,0.9)');
  inner.addColorStop(0.42, 'rgba(255,223,105,0.9)');
  inner.addColorStop(1, 'rgba(255,157,24,0)');
  context.fillStyle = inner;
  context.beginPath();
  context.moveTo(64, 69);
  context.bezierCurveTo(53, 91, 40, 113, 43, 143);
  context.bezierCurveTo(44, 165, 55, 177, 66, 180);
  context.bezierCurveTo(84, 166, 87, 144, 78, 124);
  context.bezierCurveTo(76, 105, 70, 90, 64, 69);
  context.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSmokeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 8, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(78,79,75,0.52)');
  gradient.addColorStop(0.48, 'rgba(92,94,88,0.34)');
  gradient.addColorStop(1, 'rgba(88,91,88,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function updateWildfireEffect(story) {
  const isWildfire = activeContent === 'events' && story.category === '野火';
  wildfireEffect.group.visible = isWildfire;
  impactGroup.visible = !isWildfire;
  if (!isWildfire) return;
  const normal = latLonToVector(story.lat, story.lon, 1).normalize();
  wildfireEffect.group.position.copy(normal.clone().multiplyScalar(1.022));
  wildfireEffect.group.quaternion.identity();
  wildfireEffect.groundGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
  let tangentUp = new THREE.Vector3(0, 1, 0).addScaledVector(normal, -normal.y);
  if (tangentUp.lengthSq() < 0.001) {
    tangentUp = new THREE.Vector3(1, 0, 0).addScaledVector(normal, -normal.x);
  }
  const plumeDirection = normal.clone().multiplyScalar(0.65).add(tangentUp.normalize()).normalize();
  wildfireEffect.flameGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), plumeDirection);
}

function showImpact(story) {
  const normal = latLonToVector(story.lat, story.lon, 1).normalize();
  impactGroup.position.copy(normal.clone().multiplyScalar(1.022));
  impactGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  const impactColor = story.category === '野火'
    ? '#ff7a22'
    : categoryColor(story.sourceCountry || story.category);
  impactCore.material.color.set(impactColor);
  impactCore.userData.storyId = story.id;
  for (const ring of impactRings) {
    ring.material.color.set(impactColor);
    ring.userData.storyId = story.id;
  }
}

function updateOverviewMode() {
  updateOverviewLabels();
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
  controls.update();
}

function updateOverviewLabels() {
  overviewToggle.setAttribute('aria-pressed', String(overviewMode));
  overviewToggle.textContent = overviewMode ? t('overviewExit') : t('overview');
  overviewToggle.classList.toggle('active', overviewMode);
  impactCaption.textContent = overviewMode
    ? activeContent === 'news' ? t('overviewNews') : t('overviewEvents')
    : activeContent === 'news'
      ? t('newsDistribution')
      : t('impactPulse');
}

function setToday() {
  document.querySelector('#today').textContent = new Intl.DateTimeFormat(localeCodes[currentLanguage], {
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
  if (!isControllingGlobe) {
    globeGroup.quaternion.slerp(targetGlobeQuaternion, 0.08);
  }
  const selectedStory = stories.find((story) => story.id === selectedId);
  const selectedScale = selectedStory ? getStoryImpactScale(selectedStory) : 1;
  impactRings.forEach((ring, index) => {
    const phase = (time * 0.38 + index / impactRings.length) % 1;
    ring.scale.setScalar(selectedScale * selectedScale * (0.8 + phase * 4.8));
    ring.material.opacity = (1 - phase) * 0.68;
  });
  impactCore.scale.setScalar(selectedScale);
  for (const marker of markerMeshes) {
    const impactScale = marker.userData.impactScale;
    const pulse = impactScale * (1 + Math.sin(time * 2.5 + marker.position.x * 5) * 0.11);
    marker.userData.halo.scale.setScalar(pulse);
    marker.userData.halo.material.opacity = marker.userData.storyId === selectedId
      ? marker.userData.story.category === '野火' ? 0.3 : 0.42
      : marker.userData.story.category === '野火' ? 0.12 : 0.22;
    marker.scale.setScalar(impactScale * (marker.userData.storyId === selectedId ? 1.18 : 1));
    const impactRing = marker.userData.impactRing;
    if (overviewMode && impactRing.visible) {
      const phase = (time * 0.32 + stories.indexOf(marker.userData.story) / stories.length) % 1;
      impactRing.scale.setScalar(impactScale * impactScale * (0.7 + phase * 2.8));
      impactRing.material.opacity = (1 - phase) * 0.46;
    }
  }
  animateFireParticles(wildfireEffect.flames, time, 'flame');
  animateFireParticles(wildfireEffect.smoke, time, 'smoke');
  animateFireParticles(wildfireEffect.embers, time, 'ember');
  for (const cone of wildfireEffect.flameCones) {
    const { phase, baseX, baseZ, baseY, baseHeight } = cone.userData;
    const flicker = 0.82 + (Math.sin(time * 8 + phase) + 1) * 0.12;
    cone.position.set(baseX, baseY * flicker, baseZ);
    cone.scale.y = flicker;
    cone.rotation.y = Math.sin(time * 2 + phase) * 0.12;
    cone.material.opacity = 0.68 + (Math.sin(time * 6 + phase) + 1) * 0.08;
  }
  wildfireEffect.groundGlow.material.opacity = 0.08 + (Math.sin(time * 3.4) + 1) * 0.04;
  wildfireEffect.burnRing.scale.setScalar(0.92 + (Math.sin(time * 1.8) + 1) * 0.08);
  controls.update();
  renderer.render(scene, camera);
}

function animateFireParticles(particles, time, type) {
  for (const sprite of particles) {
    const data = sprite.userData;
    const progress = (time * data.speed + data.phase) % 1;
    const drift = Math.sin(time * (type === 'smoke' ? 0.8 : 2.8) + data.phase * 9);
    sprite.position.set(
      data.baseX + (type === 'smoke' ? progress * 0.18 : 0) + drift * (type === 'smoke' ? 0.025 : 0.008),
      (type === 'flame' ? 0.018 : type === 'smoke' ? 0.26 : 0.035) + progress * data.rise,
      data.baseZ + Math.cos(time + data.phase * 7) * (type === 'smoke' ? 0.018 : 0.006)
    );
    const width = type === 'smoke'
      ? data.width * (0.55 + progress * 1.6)
      : data.width * (1 - progress * (type === 'flame' ? 0.45 : 0.2));
    const height = type === 'smoke'
      ? data.height * (0.6 + progress * 1.7)
      : data.height * (1 - progress * (type === 'flame' ? 0.72 : 0.25));
    sprite.scale.set(width, height, 1);
    sprite.material.opacity = type === 'smoke'
      ? 0.54 * Math.sin(Math.PI * progress)
      : (type === 'flame' ? 0.8 : 0.95) * (1 - progress) * (0.72 + Math.sin(time * 8 + data.phase * 10) * 0.18);
    sprite.material.rotation = Math.sin(time * 2 + data.phase * 11) * (type === 'smoke' ? 0.12 : 0.24);
  }
}
