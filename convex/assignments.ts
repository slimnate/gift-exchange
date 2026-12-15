import { v } from 'convex/values';
import { internal } from './_generated/api';
import { mutation } from './_generated/server';
import { env } from './_generated/server';
import { matchPeople, pairKey } from './lib/matching';
import {
	MAX_EXCLUSIONS,
	MAX_PAST,
	participantsFor,
	requireOrganizer,
} from './lib/guards';

function emailIsConfigured(): boolean {
	return Boolean(env.RESEND_API_KEY && env.SENDER_EMAIL);
}

export const draw = mutation({
	args: {
		eventId: v.id('events'),
		ignorePreviousYear: v.boolean(),
	},
	returns: v.union(
		v.object({
			ok: v.literal(true),
			emailed: v.boolean(),
		}),
		v.object({
			ok: v.literal(false),
			reason: v.string(),
			canIgnorePreviousYear: v.boolean(),
		}),
	),
	handler: async (ctx, args) => {
		const { event } = await requireOrganizer(ctx, args.eventId);
		if (event.type !== 'secret_santa') {
			throw new Error('White elephant exchanges do not draw names.');
		}
		if (event.status !== 'setup') {
			throw new Error('Names have already been drawn.');
		}

		const participants = await participantsFor(ctx, event._id);
		const ids = participants.map((participant) => participant.userId);
		const exclusions = await ctx.db
			.query('exclusions')
			.withIndex('by_event_and_user', (q) => q.eq('eventId', event._id))
			.take(MAX_EXCLUSIONS);

		const forbidden = new Set<string>();
		for (const exclusion of exclusions) {
			forbidden.add(pairKey(exclusion.userId, exclusion.excludedUserId));
		}

		const previous = new Set<string>();
		if (!args.ignorePreviousYear) {
			for (const id of ids) {
				const past = await ctx.db
					.query('pastAssignments')
					.withIndex('by_year_and_giver', (q) =>
						q.eq('year', event.year - 1).eq('giverId', id),
					)
					.take(MAX_PAST);
				for (const row of past) {
					previous.add(pairKey(row.giverId, row.receiverId));
				}
			}
		}

		const strictForbidden = new Set<string>([...forbidden, ...previous]);
		const strict = matchPeople(ids, strictForbidden);
		if (!strict.ok) {
			const withoutPast = args.ignorePreviousYear ? null : matchPeople(ids, forbidden);
			const blockedByHistory = withoutPast?.ok === true;
			return {
				ok: false as const,
				reason: blockedByHistory
					? "Last year's pairs, together with the exclusions, don't leave a fair draw. You can draw again and allow a repeat from last year."
					: strict.reason,
				canIgnorePreviousYear: blockedByHistory,
			};
		}

		const now = Date.now();
		for (const pair of strict.pairs) {
			const giverId = pair.giver;
			const receiverId = pair.receiver;
			await ctx.db.insert('assignments', {
				eventId: event._id,
				giverId,
				receiverId,
				createdAt: now,
			});
			await ctx.db.insert('pastAssignments', {
				year: event.year,
				eventId: event._id,
				giverId,
				receiverId,
			});
		}
		await ctx.db.patch('events', event._id, { status: 'drawn' });

		const emailed = emailIsConfigured();
		if (emailed) {
			await ctx.scheduler.runAfter(0, internal.emails.sendDrawComplete, {
				eventId: event._id,
			});
		}
		return { ok: true as const, emailed };
	},
});

export const resetDraw = mutation({
	args: { eventId: v.id('events') },
	returns: v.null(),
	handler: async (ctx, args) => {
		const { event } = await requireOrganizer(ctx, args.eventId);
		if (event.type !== 'secret_santa' || event.status !== 'drawn') {
			throw new Error('There is no draw to undo.');
		}
		const participants = await participantsFor(ctx, event._id);
		if (participants.some((participant) => participant.hasBought)) {
			throw new Error(
				'Someone already marked their gift as purchased, so this draw stays as it is.',
			);
		}
		const assignments = await ctx.db
			.query('assignments')
			.withIndex('by_giver', (q) => q.eq('eventId', event._id))
			.take(50);
		for (const row of assignments) {
			await ctx.db.delete('assignments', row._id);
		}
		const past = await ctx.db
			.query('pastAssignments')
			.withIndex('by_event', (q) => q.eq('eventId', event._id))
			.take(50);
		for (const row of past) {
			await ctx.db.delete('pastAssignments', row._id);
		}
		await ctx.db.patch('events', event._id, { status: 'setup' });
		return null;
	},
});

export const setStatus = mutation({
	args: {
		eventId: v.id('events'),
		status: v.union(v.literal('active'), v.literal('complete')),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { event } = await requireOrganizer(ctx, args.eventId);
		if (event.status === 'complete') {
			throw new Error('This exchange is already complete.');
		}
		const from = event.status;
		const allowed =
			(from === 'setup' && event.type === 'white_elephant') ||
			from === 'drawn' ||
			from === 'active';
		if (!allowed) {
			throw new Error('That status change is not available yet.');
		}
		await ctx.db.patch('events', event._id, { status: args.status });
		return null;
	},
});
