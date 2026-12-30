import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const data = JSON.parse(fs.readFileSync(new URL('../tools/data/bls-machinist-wage.json', import.meta.url), 'utf8'));
const h = data.hourly;

test('BLS machinist wage: percentiles are ordered and the mean is plausible', () => {
  assert.ok(h.p10 < h.p25 && h.p25 < h.median && h.median < h.p75 && h.p75 < h.p90);
  assert.ok(h.mean > h.p25 && h.mean < h.p75);
});

test('BLS machinist wage: annual mean equals hourly mean x 2080 h within rounding of the hourly value', () => {
  const annual = h.mean * data.annualHoursBls;
  assert.ok(Math.abs(annual - data.annualMean) <= 0.005 * data.annualHoursBls + 1, `${annual} vs ${data.annualMean}`);
});

test('BLS machinist wage: source, survey, occupation and retrieval date are recorded', () => {
  for (const k of ['source', 'survey', 'occupation', 'retrieved', 'url', 'currency']) assert.ok(data[k], k);
  assert.match(data.occupation, /^51-4041/);
  assert.equal(Object.keys(data.series).length, 8);
});

test('cost estimator page shows the wage, its source and says it is not a rate', () => {
  const html = fs.readFileSync(new URL('../tools/machining-cost-estimator/index.html', import.meta.url), 'utf8');
  assert.match(html, /id="rate-ref"/);
  assert.ok(html.includes('$' + h.mean.toFixed(2)));
  assert.ok(html.includes('$' + h.p10.toFixed(2)) && html.includes('$' + h.p90.toFixed(2)));
  assert.match(html, /Bureau of Labor Statistics/);
  assert.match(html, /not a rate/);
  // the rate field itself keeps the example value and is not derived from the wage
  assert.match(html, /id="rate"[^>]*value="60"/);
});
