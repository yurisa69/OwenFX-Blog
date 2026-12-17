import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTICLE_SEARCH_FIELDS,
  MAX_SEARCH_TERMS,
  buildSearchOrGroup,
  countTermHits,
  countTermHitsInValues,
  matchesAllTerms,
  parseSearchTerms,
  scoreSearchHits,
} from '../lib/search.ts';

test('parseSearchTerms 按空格拆词并去重，不要求原文连着', () => {
  assert.deepEqual(parseSearchTerms('OBS 录屏 obs'), ['obs', '录屏']);
  assert.deepEqual(parseSearchTerms('  直播   推流  '), ['直播', '推流']);
});

test('parseSearchTerms 清洗 ilike 通配符与 PostgREST or 特殊字符', () => {
  assert.deepEqual(parseSearchTerms('%obs_ *录%屏'), ['obs', '录屏']);
  assert.deepEqual(parseSearchTerms('a,b (c) "d" e\\f'), ['ab', 'c', 'd', 'ef']);
  assert.deepEqual(parseSearchTerms('%%% ___'), []);
  assert.deepEqual(parseSearchTerms(''), []);
});

test('parseSearchTerms 最多保留 6 个词', () => {
  const terms = parseSearchTerms('一 二 三 四 五 六 七 八');
  assert.equal(terms.length, MAX_SEARCH_TERMS);
  assert.deepEqual(terms, ['一', '二', '三', '四', '五', '六']);
});

test('buildSearchOrGroup 每词一组 or 条件，标签关联走 id.in', () => {
  assert.equal(
    buildSearchOrGroup(ARTICLE_SEARCH_FIELDS, 'obs'),
    'title.ilike.%obs%,excerpt.ilike.%obs%,content_markdown.ilike.%obs%',
  );
  assert.equal(
    buildSearchOrGroup(['title'], '录屏', ['id-1', 'id-2']),
    'title.ilike.%录屏%,id.in.(id-1,id-2)',
  );
  // 清洗后的词不含逗号/括号/引号，拼出的 or 字符串不会被词本身截断。
  const [term] = parseSearchTerms('a,b(c)');
  assert.equal(buildSearchOrGroup(['title'], term), 'title.ilike.%abc%');
});

test('matchesAllTerms 每个词都要在某处命中（AND），位置不限', () => {
  const terms = ['obs', '录屏'];
  assert.equal(matchesAllTerms(['OBS 教程', null, '正文里讲录屏设置'], terms), true);
  assert.equal(matchesAllTerms(['OBS 教程', '直播推流'], terms), false);
  assert.equal(matchesAllTerms([null, undefined], terms), false);
});

test('命中计数与相关性权重 标题 > 摘要 > 标签 > 正文', () => {
  const terms = ['obs', '录屏'];
  assert.equal(countTermHits('OBS 录屏教程', terms), 2);
  assert.equal(countTermHits(null, terms), 0);
  // 同一个词在多个标签里出现也只计一次。
  assert.equal(countTermHitsInValues(['录屏', 'OBS录屏'], terms), 2);

  const title = scoreSearchHits({ title: 1, secondary: 0, tag: 0, body: 0 });
  const secondary = scoreSearchHits({ title: 0, secondary: 1, tag: 0, body: 0 });
  const tag = scoreSearchHits({ title: 0, secondary: 0, tag: 1, body: 0 });
  const body = scoreSearchHits({ title: 0, secondary: 0, tag: 0, body: 1 });
  assert.ok(title > secondary && secondary > tag && tag > body);
});
