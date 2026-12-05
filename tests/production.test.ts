import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePlan } from '../server/production.js';

test('valid model plan becomes a versioned editable project', () => {
  const result = parsePlan(JSON.stringify({ title:'Test film', script:'A sufficiently long documentary narration script.', visualBible:'Use restrained archival lighting and careful pacing.', scenes:[{ title:'Opening', start:0, duration:8, narration:'An opening line.', visual:'A paper archive.', camera:'Slow push-in', onScreenText:'1901', color:'#b69a66' },{ title:'Conclusion', start:8, duration:7, narration:'A closing line.', visual:'Fade to black.', camera:'Pull-back', onScreenText:'THE END' }] }), { idea:'A test idea about old machines', duration:15, aspectRatio:'9:16' });
  assert.equal(result.schemaVersion, 1);
  assert.equal(result.scenes.length, 2);
  assert.equal(result.aspectRatio, '9:16');
  assert.match(result.scenes[0].id, /^scene-1-/);
});

test('invalid model response is rejected rather than simulated', () => {
  assert.throws(() => parsePlan('not a JSON plan', { idea:'A test idea about old machines', duration:15, aspectRatio:'9:16' }), /not valid JSON/);
});
