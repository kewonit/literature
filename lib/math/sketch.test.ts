import assert from 'node:assert/strict';
import test from 'node:test';

import { climaxChapter } from './escalation';
import { sampleSignals, sketchThreads } from './sketch';

test('sketched threads open before they close, stay in the book and the central one lands on the climax', () => {
  for (const chapters of [11, 23, 46]) {
    for (let count = 2; count <= 8; count++) {
      const climax = climaxChapter(chapters);
      const threads = sketchThreads(chapters, count, climax);
      assert.equal(threads.length, count);
      assert.equal(threads[0].closes, climax);
      for (const thread of threads) assert.ok(thread.opens >= 1 && thread.opens < thread.closes && thread.closes <= chapters, JSON.stringify(thread));
      assert.ok(threads.filter(thread => thread.opens <= chapters / 2).length >= count / 2);
    }
  }
});

test('sample signals follow the length, repair with more rounds and lose their payoff without threads', () => {
  const normal = sampleSignals(11);
  assert.equal(normal.length, 11);
  assert.equal(normal[6].contradictions, 2);
  assert.equal(normal[9].overdue, 1);
  assert.equal(sampleSignals(11, { rounds: 3 })[6].contradictions, 1);
  assert.ok(sampleSignals(11, { threads: false }).every(signal => signal.overdue === 0));
});
