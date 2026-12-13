import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchGlobalNews, getEventImpactScale, normalizeEarthquakes, normalizeEvents, normalizeGlobalNews, normalizeCountryName } from './news.js';

test('loads CCTV news, uses stale data after an empty result, and reuses cache', async (context) => {
  const savedGlobals = ['window', 'document', 'localStorage'].map((name) => [
    name,
    Object.getOwnPropertyDescriptor(globalThis, name)
  ]);
  const cache = new Map();
  let serveEmpty = false;
  let requestCount = 0;
  globalThis.localStorage = {
    getItem: (key) => cache.get(key) || null,
    setItem: (key, value) => cache.set(key, value),
    removeItem: (key) => cache.delete(key)
  };
  globalThis.window = {
    setTimeout,
    clearTimeout
  };
  globalThis.document = {
    createElement: () => ({ remove() {} }),
    head: {
      append(script) {
        requestCount += 1;
        const requestUrl = new URL(script.src);
        assert.equal(requestUrl.searchParams.get('format'), 'jsonp');
        assert.equal(requestUrl.searchParams.get('maxrecords'), '50');
        assert.equal(requestUrl.searchParams.get('timespan'), '3d');
        assert.equal(requestUrl.searchParams.get('query'), 'domain:cctv.com');
        const callbackName = requestUrl.searchParams.get('callback');
        queueMicrotask(() => globalThis.window[callbackName]({
          articles: serveEmpty ? [] : [{
            title: 'Global headline',
            url: 'https://example.com/global',
            seendate: '20261208T090000Z',
            sourcecountry: 'Japan',
            domain: 'example.com',
            language: 'Japanese'
          }]
        }));
      }
    }
  };
  context.after(() => {
    for (const [name, descriptor] of savedGlobals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });

  const countryCentroids = new Map([['japan', [138, 36]]]);
  const firstResult = await fetchGlobalNews(countryCentroids);
  const cachedResult = await fetchGlobalNews(countryCentroids);

  assert.equal(firstResult.fromCache, false);
  assert.equal(cachedResult.fromCache, true);
  assert.equal(cachedResult.stories[0].sourceCountry, '中央广播电视总台');
  assert.equal(cachedResult.stories[0].lon, 116.4074);
  assert.equal(cachedResult.stories[0].lat, 39.9042);
  assert.equal(cachedResult.stories[0].category, '新闻联播');

  const cachedPayload = JSON.parse(cache.get('guess-xinwen-lianbo-v1'));
  cachedPayload.expiresAt = 0;
  cache.set('guess-xinwen-lianbo-v1', JSON.stringify(cachedPayload));
  serveEmpty = true;
  const staleResult = await fetchGlobalNews(countryCentroids, { forceRefresh: true });
  assert.equal(staleResult.fromCache, true);
  assert.equal(staleResult.stories.length, 1);
  const requestsAfterFailure = requestCount;
  await fetchGlobalNews(countryCentroids, { forceRefresh: true });
  assert.equal(requestCount, requestsAfterFailure);
});

test('maps CCTV Xinwen Lianbo stories to the official broadcaster location', () => {
  const articles = Array.from({ length: 6 }, (_, index) => ({
    title: `US headline ${index}`,
    url: `https://example.com/us-${index}`,
    seendate: '20261208T080000Z',
    sourcecountry: 'United States',
    domain: 'example.com',
    language: 'English'
  }));
  articles.push({
    title: 'Russia headline',
    url: 'https://example.com/ru',
    seendate: '20261208T070000Z',
    sourcecountry: 'Russia',
    domain: 'example.com',
    language: 'Russian'
  });
  const countryCentroids = new Map([
    ['unitedstatesofamerica', [-98, 39]],
    ['russia', [100, 60]]
  ]);

  const stories = normalizeGlobalNews(articles, countryCentroids);

  assert.equal(stories.length, 7);
  assert.equal(stories.filter((story) => story.sourceCountry === '中央广播电视总台').length, 7);
  assert.equal(stories[0].lon, 116.4074);
  assert.equal(stories[0].lat, 39.9042);
  assert.equal(stories[0].category, '新闻联播');
  assert.match(stories[0].summary, /中央广播电视总台/);
  assert.equal(stories[0].locationAccuracy, '央视新闻联播官方报道');
});

test('normalizes GDELT country names to match Natural Earth map names', () => {
  assert.equal(normalizeCountryName('United States'), 'unitedstatesofamerica');
  assert.equal(normalizeCountryName("Côte d'Ivoire"), 'cotedivoire');
  assert.equal(normalizeCountryName('Dem. Rep. Congo'), 'demrepcongo');
});

test('earthquake signal scales follow magnitude instead of remaining the same', () => {
  const small = getEventImpactScale({ category: '地震', magnitude: 2.5 });
  const moderate = getEventImpactScale({ category: '地震', magnitude: 5.0 });
  const strong = getEventImpactScale({ category: '地震', magnitude: 8.5 });

  assert.ok(moderate > small);
  assert.ok(strong > moderate);
  assert.ok(strong / small > 2);
});

test('normalizes an event using its latest point geometry and source', () => {
  const stories = normalizeEvents([{
    id: 'EONET_1',
    title: 'Tropical Cyclone Test',
    categories: [{ id: 'severeStorms', title: 'Severe Storms' }],
    sources: [{ id: 'JTWC', url: 'https://example.com/storm' }],
    geometry: [
      { type: 'Point', date: '2026-01-01T00:00:00Z', coordinates: [12, 34] },
      { type: 'Point', date: '2026-01-02T00:00:00Z', coordinates: [13, 35] }
    ]
  }]);

  assert.equal(stories.length, 1);
  assert.equal(stories[0].lat, 35);
  assert.equal(stories[0].lon, 13);
  assert.equal(stories[0].category, '强风暴');
  assert.equal(stories[0].sourceName, 'JTWC');
  assert.equal(stories[0].locationAccuracy, '报告坐标');
});

test('uses a spherical center for polygon coordinates crossing the dateline', () => {
  const stories = normalizeEvents([{
    id: 'EONET_2',
    title: 'Island region event',
    categories: [{ id: 'volcanoes', title: 'Volcanoes' }],
    geometry: [{
      type: 'Polygon',
      date: '2026-01-02T00:00:00Z',
      coordinates: [[
        [179, 10],
        [-179, 10],
        [-179, 12],
        [179, 12],
        [179, 10]
      ]]
    }]
  }]);

  assert.equal(stories.length, 1);
  assert.ok(Math.abs(Math.abs(stories[0].lon) - 180) < 2);
  assert.ok(Math.abs(stories[0].lat - 10.8) < 0.2);
  assert.equal(stories[0].locationAccuracy, '范围中心估算');
});

test('skips events without usable coordinates', () => {
  const stories = normalizeEvents([{
    id: 'EONET_3',
    title: 'Missing location',
    categories: [{ id: 'wildfires', title: 'Wildfires' }],
    geometry: [{ type: 'Point', coordinates: [181, 91] }]
  }]);

  assert.deepEqual(stories, []);
});

test('normalizes global USGS earthquake records into linked globe events', () => {
  const stories = normalizeEarthquakes([{
    id: 'us6000ugxw',
    properties: {
      title: 'M 4.9 - 175 km NE of Lospalos, Timor Leste',
      mag: 4.9,
      time: Date.parse('2026-12-08T08:00:00Z'),
      url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us6000ugxw'
    },
    geometry: {
      type: 'Point',
      coordinates: [128.1716, -7.4437, 138.304]
    }
  }]);

  assert.equal(stories.length, 1);
  assert.equal(stories[0].category, '地震');
  assert.equal(stories[0].lat, -7.4437);
  assert.equal(stories[0].lon, 128.1716);
  assert.equal(stories[0].sourceName, 'USGS');
  assert.equal(stories[0].magnitude, 4.9);
  assert.match(stories[0].summary, /震级 4.9/);
});
