import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchPeople, pairKey } from '../convex/lib/matching.ts';

function assertPerfect(ids: string[], pairs: { giver: string; receiver: string }[]) {
	assert.equal(pairs.length, ids.length);
	const givers = pairs.map((pair) => pair.giver).sort();
	const receivers = pairs.map((pair) => pair.receiver).sort();
	assert.deepEqual(givers, [...ids].sort());
	assert.deepEqual(receivers, [...ids].sort());
	for (const pair of pairs) {
		assert.notEqual(pair.giver, pair.receiver);
	}
}

test('a small unconstrained group is a single cycle', () => {
	const ids = ['a', 'b', 'c', 'd', 'e'];
	const result = matchPeople(ids, new Set());
	assert.equal(result.ok, true);
	if (!result.ok) return;
	assertPerfect(ids, result.pairs);
	assert.equal(result.cycles, 1);
});

test('two people who exclude each other cannot be drawn', () => {
	const result = matchPeople(['a', 'b'], new Set([pairKey('a', 'b'), pairKey('b', 'a')]));
	assert.equal(result.ok, false);
});

test('two people have only one possible pairing', () => {
	const result = matchPeople(['a', 'b'], new Set([pairKey('a', 'b')]));
	assert.equal(result.ok, false);
});

test('falls back to multiple cycles when a single cycle is impossible', () => {
	const ids = ['a', 'b', 'c', 'd'];
	const allowed = new Set([
		pairKey('a', 'b'),
		pairKey('b', 'a'),
		pairKey('c', 'd'),
		pairKey('d', 'c'),
	]);
	const forbidden = new Set<string>();
	for (const giver of ids) {
		for (const receiver of ids) {
			if (!allowed.has(pairKey(giver, receiver))) forbidden.add(pairKey(giver, receiver));
		}
	}
	const result = matchPeople(ids, forbidden);
	assert.equal(result.ok, true);
	if (!result.ok) return;
	assertPerfect(ids, result.pairs);
	assert.equal(result.cycles, 2);
	for (const pair of result.pairs) {
		assert.equal(allowed.has(pairKey(pair.giver, pair.receiver)), true);
	}
});

test('respects a previous-year pair', () => {
	const ids = ['a', 'b', 'c'];
	const result = matchPeople(ids, new Set([pairKey('a', 'b')]));
	assert.equal(result.ok, true);
	if (!result.ok) return;
	assertPerfect(ids, result.pairs);
	assert.equal(
		result.pairs.some((pair) => pair.giver === 'a' && pair.receiver === 'b'),
		false,
	);
});

test('one person is not enough', () => {
	const result = matchPeople(['a'], new Set());
	assert.equal(result.ok, false);
});
