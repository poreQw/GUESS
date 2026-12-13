import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultLanguage, supportedLanguages, translate } from './i18n.js';

test('provides the news interface in Korean, Chinese, and English', () => {
  assert.deepEqual(supportedLanguages, ['ko', 'zh', 'en']);
  assert.equal(translate('ko', 'news'), '뉴스 리안보');
  assert.equal(translate('zh', 'news'), '新闻联播');
  assert.equal(translate('en', 'news'), 'Xinwen Lianbo');
  assert.equal(translate('zh', 'watchLive'), '观看直播');
  assert.equal(translate('zh', 'mapFlat'), '平面图');
  assert.equal(translate('en', 'mapFlat'), 'Flat map');
});

test('falls back to Chinese for unsupported languages and to the key for missing strings', () => {
  assert.equal(defaultLanguage, 'zh');
  assert.equal(translate('fr', 'events'), '自然事件');
  assert.equal(translate('en', 'missing.label'), 'missing.label');
});
