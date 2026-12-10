import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultLanguage, supportedLanguages, translate } from './i18n.js';

test('provides the news interface in Korean, Chinese, and English', () => {
  assert.deepEqual(supportedLanguages, ['ko', 'zh', 'en']);
  assert.equal(translate('ko', 'news'), '글로벌 뉴스');
  assert.equal(translate('zh', 'news'), '全球新闻');
  assert.equal(translate('en', 'news'), 'Global News');
});

test('falls back to Chinese for unsupported languages and to the key for missing strings', () => {
  assert.equal(defaultLanguage, 'zh');
  assert.equal(translate('fr', 'events'), '自然事件');
  assert.equal(translate('en', 'missing.label'), 'missing.label');
});
