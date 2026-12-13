const EONET_EVENTS_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=50';
const USGS_EARTHQUAKES_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';
const GDELT_DOC_URL = 'https://api.gdeltproject.org/api/v2/doc/doc';
const GDELT_QUERY = 'domain:cctv.com';
const NEWS_CACHE_KEY = 'guess-xinwen-lianbo-v1';
const NEWS_CACHE_TTL = 24 * 60 * 60 * 1000;
const NEWS_FAILURE_COOLDOWN_KEY = 'guess-xinwen-lianbo-retry-after';
const NEWS_FAILURE_COOLDOWN = 15 * 60 * 1000;
const GDELT_REQUEST_INTERVAL = 5 * 1000;
let lastGdeltRequestAt = 0;

export function getEventImpactScale(story) {
  if (story?.category === '地震') {
    const magnitude = Number.isFinite(story.magnitude)
      ? story.magnitude
      : Number.parseFloat(String(story.summary || '').match(/震级 ([\d.]+)/)?.[1]);
    if (Number.isFinite(magnitude)) {
      const normalized = Math.max(0, Math.min(1, (magnitude - 2.5) / 6.5));
      return 0.62 + normalized * normalized * 1.38;
    }
  }
  if (story?.category === '野火') return 1.15;
  if (story?.category === '火山') return 1.25;
  if (story?.category === '强风暴') return 1.05;
  if (story?.category === '洪水') return 0.95;
  if (story?.category === '海洋警报') return 0.85;
  if (story?.category === '新闻联播') return 0.55;
  return 0.75;
}

const countryAliases = {
  unitedstates: 'unitedstatesofamerica',
  us: 'unitedstatesofamerica',
  russianfederation: 'russia',
  iranislamicrepublicof: 'iran',
  dominicanrepublic: 'dominicanrep',
  democraticrepublicofthecongo: 'demrepcongo',
  republicofthecongo: 'congo',
  ivorycoast: 'cotedivoire',
  czechrepublic: 'czechia',
  unitedrepublicoftanzania: 'tanzania',
  korearepublicof: 'southkorea',
  republicofkorea: 'southkorea',
  koreademocraticpeoplesrepublicof: 'northkorea',
  palestinianterritory: 'palestine',
  palestinianterritories: 'palestine',
  syrianarabrepublic: 'syria',
  laopeoplesdemocraticrepublic: 'laos',
  venezuelabolivarianrepublicof: 'venezuela',
  boliviaplurinationalstateof: 'bolivia',
  turkiye: 'turkey'
};

export async function fetchGlobalNews(countryCentroids, options = {}) {
  const cachedArticles = options.forceRefresh ? null : readNewsCache();
  if (cachedArticles) {
    const stories = normalizeGlobalNews(cachedArticles, countryCentroids);
    if (stories.length) return { stories, fromCache: true };
  }

  const refreshCache = readAnyNewsCache();
  if (isNewsRequestCoolingDown()) {
    const cachedStories = normalizeGlobalNews(refreshCache || [], countryCentroids);
    if (cachedStories.length) return { stories: cachedStories, fromCache: true };
  }

  const url = new URL(GDELT_DOC_URL);
  url.searchParams.set('query', GDELT_QUERY);
  url.searchParams.set('mode', 'artlist');
  url.searchParams.set('maxrecords', '50');
  url.searchParams.set('timespan', '3d');
  url.searchParams.set('sort', 'DateDesc');

  url.searchParams.set('format', 'jsonp');
  url.searchParams.set('callback', createGdeltCallbackName());
  let payload;
  try {
    payload = await fetchGdeltJsonp(url);
  } catch (error) {
    setNewsRequestCooldown();
    const cachedStories = normalizeGlobalNews(refreshCache || [], countryCentroids);
    if (cachedStories.length) return { stories: cachedStories, fromCache: true };
    throw error;
  }
  if (!Array.isArray(payload.articles)) {
    return useCachedNewsOrThrow(refreshCache, countryCentroids, 'response did not contain an articles list');
  }

  const stories = normalizeGlobalNews(payload.articles, countryCentroids);
  if (!stories.length) {
    return useCachedNewsOrThrow(refreshCache, countryCentroids, 'no recent CCTV articles were returned');
  }
  clearNewsRequestCooldown();
  writeNewsCache(payload.articles);
  return { stories, fromCache: false };
}

function useCachedNewsOrThrow(articles, countryCentroids, message) {
  setNewsRequestCooldown();
  const stories = normalizeGlobalNews(articles || [], countryCentroids);
  if (stories.length) return { stories, fromCache: true };
  throw new Error(message);
}

function isNewsRequestCoolingDown() {
  try {
    return Number(localStorage.getItem(NEWS_FAILURE_COOLDOWN_KEY)) > Date.now();
  } catch (error) {
    console.warn('Unable to check CCTV news retry cooldown:', error);
    return false;
  }
}

function setNewsRequestCooldown() {
  try {
    localStorage.setItem(NEWS_FAILURE_COOLDOWN_KEY, String(Date.now() + NEWS_FAILURE_COOLDOWN));
  } catch (error) {
    console.warn('Unable to save CCTV news retry cooldown:', error);
  }
}

function clearNewsRequestCooldown() {
  try {
    localStorage.removeItem(NEWS_FAILURE_COOLDOWN_KEY);
  } catch (error) {
    console.warn('Unable to clear CCTV news retry cooldown:', error);
  }
}

function createGdeltCallbackName() {
  return `gdeltCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

function fetchGdeltJsonp(url) {
  const waitTime = Math.max(0, GDELT_REQUEST_INTERVAL - (Date.now() - lastGdeltRequestAt));
  if (waitTime) {
    return waitFor(waitTime).then(() => fetchGdeltJsonp(url));
  }
  lastGdeltRequestAt = Date.now();
  return fetchGdeltJsonpOnce(url, 1);
}

function fetchGdeltJsonpOnce(url, attempt) {
  return new Promise((resolve, reject) => {
    const callbackName = url.searchParams.get('callback');
    const script = document.createElement('script');
    let completed = false;
    const timeout = window.setTimeout(() => {
      completed = true;
      cleanup();
      reject(new Error('GDELT DOC API request timed out'));
    }, 10000);

    function cleanup() {
      window.clearTimeout(timeout);
      script.remove();
      delete window[callbackName];
    }

    window[callbackName] = (payload) => {
      completed = true;
      cleanup();
      resolve(payload);
    };
    script.async = true;
    script.src = url.toString();
    script.onerror = () => {
      if (completed) return;
      completed = true;
      cleanup();
      if (attempt < 2) {
        waitFor(GDELT_REQUEST_INTERVAL).then(() => {
          fetchGdeltJsonpOnce(new URL(url), attempt + 1).then(resolve, reject);
        });
      } else {
        reject(new Error('GDELT DOC API JSONP request failed'));
      }
    };
    script.onload = () => {
      if (completed) return;
      completed = true;
      cleanup();
      reject(new Error('GDELT DOC API response did not invoke its JSONP callback'));
    };
    document.head.append(script);
  });
}

function waitFor(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

export function normalizeGlobalNews(articles, countryCentroids) {
  const seenUrls = new Set();
  return articles.flatMap((article, index) => {
    if (
      typeof article?.title !== 'string' ||
      typeof article.url !== 'string' ||
      typeof article.sourcecountry !== 'string'
    ) {
      return [];
    }

    const countryKey = normalizeCountryName(article.sourcecountry);
    const position = countryCentroids.get(countryKey);
    const date = parseGdeltDate(article.seendate);
    const url = normalizeArticleUrl(article.url);
    if (!position || !date || !url || seenUrls.has(url)) return [];

    seenUrls.add(url);
    return [{
      id: `gdelt-${index}`,
      title: article.title,
      summary: `来源：中央广播电视总台 CCTV · 语言：${article.language || '未提供'}。地图位置为央视新闻联播来源地，北京。`,
      category: '新闻联播',
      sourceCountry: '中央广播电视总台',
      lat: 39.9042,
      lon: 116.4074,
      locationLabel: '中央广播电视总台 · 北京',
      locationAccuracy: '央视新闻联播官方报道',
      date,
      sourceName: article.domain || new URL(url).hostname,
      sourceUrl: url,
      icon: '新'
    }];
  });
}

export function normalizeCountryName(countryName) {
  const key = String(countryName)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return countryAliases[key] || key;
}

export async function fetchLiveEvents() {
  const results = await Promise.allSettled([fetchEonetEvents(), fetchEarthquakes()]);
  const stories = [];
  const failedSources = [];

  if (results[0].status === 'fulfilled') {
    stories.push(...results[0].value);
  } else {
    failedSources.push(`NASA EONET: ${errorMessage(results[0].reason)}`);
  }
  if (results[1].status === 'fulfilled') {
    stories.push(...results[1].value);
  } else {
    failedSources.push(`USGS: ${errorMessage(results[1].reason)}`);
  }

  if (!stories.length) {
    throw new Error(`All live event sources failed. ${failedSources.join('; ')}`);
  }

  stories.sort((left, right) => Date.parse(right.date) - Date.parse(left.date));
  return { stories, failedSources };
}

export function normalizeEarthquakes(features) {
  return features.flatMap((feature) => {
    const properties = feature?.properties;
    const coordinates = feature?.geometry?.coordinates;
    const date = Number(properties?.time);
    if (
      typeof feature?.id !== 'string' ||
      typeof properties?.title !== 'string' ||
      !Array.isArray(coordinates) ||
      !isValidPosition(coordinates) ||
      !Number.isFinite(date)
    ) {
      return [];
    }

    const [lon, lat, depth] = coordinates;
    const magnitude = Number.isFinite(properties.mag)
      ? `震级 ${properties.mag.toFixed(1)}`
      : '震级未提供';
    const depthText = Number.isFinite(depth) ? ` · 深度 ${depth.toFixed(0)} km` : '';
    return [{
      id: `usgs-${feature.id}`,
      title: properties.title,
      summary: `${magnitude}${depthText}`,
      category: '地震',
      magnitude: Number.isFinite(properties.mag) ? properties.mag : null,
      lat,
      lon,
      locationLabel: formatCoordinates(lat, lon),
      locationAccuracy: 'USGS 震中坐标',
      date: new Date(date).toISOString(),
      sourceName: 'USGS',
      sourceUrl: properties.url || 'https://earthquake.usgs.gov/',
      icon: '震'
    }];
  });
}

export function normalizeEvents(events) {
  return events.flatMap((event) => {
    if (!event || typeof event.id !== 'string' || typeof event.title !== 'string') return [];
    const category = event.categories?.[0];
    if (!category || typeof category.title !== 'string') return [];

    const latestGeometry = getLatestGeometry(event.geometry);
    if (!latestGeometry) return [];

    const [lon, lat] = latestGeometry.coordinates;
    const locationAccuracy = latestGeometry.type === 'Point' ? '报告坐标' : '范围中心估算';
    const source = event.sources?.find((item) => typeof item.url === 'string');

    return [{
      id: event.id,
      title: event.title,
      summary: typeof event.description === 'string' && event.description
        ? event.description
        : 'NASA EONET 未提供补充说明。',
      category: translateCategory(category.id, category.title),
      lat,
      lon,
      locationLabel: formatCoordinates(lat, lon),
      locationAccuracy,
      date: latestGeometry.date,
      sourceName: source?.id || 'NASA EONET',
      sourceUrl: source?.url || event.link || 'https://eonet.gsfc.nasa.gov/',
      icon: category.title.slice(0, 1)
    }];
  });
}

async function fetchEonetEvents() {
  const payload = await fetchJson(EONET_EVENTS_URL, 'NASA EONET');
  if (!Array.isArray(payload.events)) {
    throw new Error('response did not contain an events list');
  }
  return normalizeEvents(payload.events);
}

async function fetchEarthquakes() {
  const payload = await fetchJson(USGS_EARTHQUAKES_URL, 'USGS');
  if (!Array.isArray(payload.features)) {
    throw new Error('response did not contain a GeoJSON feature list');
  }
  return normalizeEarthquakes(payload.features);
}

async function fetchJson(url, sourceName) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  try {
    return await response.json();
  } catch (error) {
    throw new Error(`${sourceName} returned invalid JSON`, { cause: error });
  }
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

function parseGdeltDate(value) {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value || '');
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeArticleUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function readNewsCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(NEWS_CACHE_KEY) || 'null');
    return cached?.expiresAt > Date.now() && Array.isArray(cached.articles)
      ? cached.articles
      : null;
  } catch (error) {
    console.warn('Unable to read cached global news:', error);
    return null;
  }
}

function readAnyNewsCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(NEWS_CACHE_KEY) || 'null');
    return Array.isArray(cached?.articles) ? cached.articles : null;
  } catch (error) {
    console.warn('Unable to read stale global news:', error);
    return null;
  }
}

function writeNewsCache(articles) {
  try {
    localStorage.setItem(NEWS_CACHE_KEY, JSON.stringify({
      expiresAt: Date.now() + NEWS_CACHE_TTL,
      articles
    }));
  } catch (error) {
    console.warn('Unable to cache global news:', error);
  }
}

function getLatestGeometry(geometries) {
  if (!Array.isArray(geometries)) return null;

  let latest = null;
  let latestTimestamp = -Infinity;
  for (const geometry of geometries) {
    if (!geometry || !['Point', 'Polygon'].includes(geometry.type)) continue;
    const coordinates = representativePoint(geometry);
    if (!coordinates) continue;

    const timestamp = Date.parse(geometry.date);
    const comparableTimestamp = Number.isNaN(timestamp) ? latestTimestamp + 1 : timestamp;
    if (!latest || comparableTimestamp >= latestTimestamp) {
      latest = { type: geometry.type, coordinates, date: geometry.date };
      latestTimestamp = comparableTimestamp;
    }
  }

  return latest;
}

function representativePoint(geometry) {
  const positions = [];
  collectPositions(geometry.coordinates, positions);
  if (!positions.length) return null;

  if (geometry.type === 'Point') return positions[0];

  let x = 0;
  let y = 0;
  let z = 0;
  for (const [longitude, latitude] of positions) {
    const phi = latitude * Math.PI / 180;
    const theta = longitude * Math.PI / 180;
    x += Math.cos(phi) * Math.cos(theta);
    y += Math.cos(phi) * Math.sin(theta);
    z += Math.sin(phi);
  }

  const horizontal = Math.hypot(x, y);
  if (horizontal === 0 && z === 0) return null;
  return [
    Math.atan2(y, x) * 180 / Math.PI,
    Math.atan2(z, horizontal) * 180 / Math.PI
  ];
}

function collectPositions(value, positions) {
  if (!Array.isArray(value)) return;
  if (value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') {
    const [longitude, latitude] = value;
    if (isValidPosition([longitude, latitude])) {
      positions.push([longitude, latitude]);
    }
    return;
  }

  for (const child of value) collectPositions(child, positions);
}

function isValidPosition(coordinates) {
  const [longitude, latitude] = coordinates;
  return Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    latitude >= -90 &&
    latitude <= 90;
}

function formatCoordinates(latitude, longitude) {
  return `${Math.abs(latitude).toFixed(2)}°${latitude < 0 ? 'S' : 'N'}, ${Math.abs(longitude).toFixed(2)}°${longitude < 0 ? 'W' : 'E'}`;
}

function translateCategory(id, title) {
  const translations = {
    drought: '干旱',
    dustHaze: '沙尘',
    earthquakes: '地震',
    floods: '洪水',
    landslides: '滑坡',
    seaLakeIce: '海冰',
    severeStorms: '强风暴',
    snow: '降雪',
    tempExtremes: '极端温度',
    volcanoes: '火山',
    waterColor: '水体变化',
    wildfires: '野火'
  };
  return translations[id] || title;
}
