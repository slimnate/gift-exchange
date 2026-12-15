export type Pair<T extends string = string> = {
	giver: T;
	receiver: T;
};

export type MatchResult<T extends string = string> =
	| { ok: true; pairs: Pair<T>[]; cycles: number }
	| { ok: false; reason: string };

const CYCLE_BUDGET = 100_000;
const DERANGEMENT_BUDGET = 200_000;

export function pairKey(giver: string, receiver: string): string {
	return `${giver}\t${receiver}`;
}

type Budget = {
	hit: boolean;
	tick: () => boolean;
};

function makeBudget(max: number): Budget {
	let count = 0;
	return {
		hit: false,
		tick() {
			count += 1;
			if (count > max) {
				this.hit = true;
				return true;
			}
			return false;
		},
	};
}

function shuffled<T>(items: readonly T[]): T[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i -= 1) {
		const j = Math.floor(Math.random() * (i + 1));
		const current = copy[i];
		const swap = copy[j];
		if (current === undefined || swap === undefined) continue;
		copy[i] = swap;
		copy[j] = current;
	}
	return copy;
}

function findSingleCycle<T extends string>(
	ids: readonly T[],
	forbidden: ReadonlySet<string>,
	budget: Budget,
): Pair<T>[] | null {
	const start = ids[0];
	if (start === undefined) return null;
	const path: T[] = [start];
	const used = new Set<T>([start]);

	function dfs(): boolean {
		if (budget.tick()) return false;
		const current = path[path.length - 1];
		if (current === undefined) return false;
		if (path.length === ids.length) {
			return !forbidden.has(pairKey(current, start));
		}
		for (const next of shuffled(ids)) {
			if (used.has(next)) continue;
			if (forbidden.has(pairKey(current, next))) continue;
			used.add(next);
			path.push(next);
			if (dfs()) return true;
			path.pop();
			used.delete(next);
			if (budget.hit) return false;
		}
		return false;
	}

	if (!dfs() || budget.hit || path.length !== ids.length) return null;

	const pairs: Pair<T>[] = [];
	for (let i = 0; i < path.length; i += 1) {
		const giver = path[i];
		const receiver = path[(i + 1) % path.length];
		if (giver === undefined || receiver === undefined) return null;
		pairs.push({ giver, receiver });
	}
	return pairs;
}

function findDerangement<T extends string>(
	ids: readonly T[],
	forbidden: ReadonlySet<string>,
	budget: Budget,
): Pair<T>[] | null {
	const givers = shuffled(ids);
	const pool = new Set<T>(ids);
	const pairs: Pair<T>[] = [];

	function visit(): boolean {
		if (budget.tick()) return false;
		if (pairs.length === givers.length) return true;
		const giver = givers[pairs.length];
		if (giver === undefined) return false;
		for (const receiver of shuffled([...pool])) {
			if (forbidden.has(pairKey(giver, receiver))) continue;
			pool.delete(receiver);
			pairs.push({ giver, receiver });
			if (visit()) return true;
			pairs.pop();
			pool.add(receiver);
			if (budget.hit) return false;
		}
		return false;
	}

	if (!visit() || pairs.length !== ids.length) return null;
	return pairs;
}

function countCycles<T extends string>(pairs: readonly Pair<T>[]): number {
	const next = new Map<T, T>();
	for (const pair of pairs) next.set(pair.giver, pair.receiver);
	const seen = new Set<T>();
	let cycles = 0;
	for (const start of next.keys()) {
		if (seen.has(start)) continue;
		cycles += 1;
		let current = start;
		do {
			seen.add(current);
			const following = next.get(current);
			if (following === undefined) break;
			current = following;
		} while (current !== start && !seen.has(current));
	}
	return cycles;
}

export function matchPeople<T extends string>(
	ids: readonly T[],
	forbidden: ReadonlySet<string>,
): MatchResult<T> {
	if (ids.length < 2) {
		return {
			ok: false,
			reason: 'At least two people are needed before names can be drawn.',
		};
	}
	if (new Set(ids).size !== ids.length) {
		return { ok: false, reason: 'The participant list has a duplicate.' };
	}

	const blocked = new Set(forbidden);
	for (const id of ids) blocked.add(pairKey(id, id));

	const cycleBudget = makeBudget(CYCLE_BUDGET);
	const cycle = findSingleCycle(ids, blocked, cycleBudget);
	if (cycle !== null) {
		return { ok: true, pairs: cycle, cycles: 1 };
	}

	const derangementBudget = makeBudget(DERANGEMENT_BUDGET);
	const derangement = findDerangement(ids, blocked, derangementBudget);
	if (derangement !== null) {
		return { ok: true, pairs: derangement, cycles: countCycles(derangement) };
	}

	if (cycleBudget.hit || derangementBudget.hit) {
		return {
			ok: false,
			reason:
				'The draw could not finish under these restrictions. Remove an exclusion and try again.',
		};
	}

	return {
		ok: false,
		reason:
			'No fair draw exists. Someone is blocked from too many people for a valid matching.',
	};
}
