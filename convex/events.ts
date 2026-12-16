import { v } from 'convex/values';
import { components, internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';
import { mutation, query } from './_generated/server';
import { eventStatus, eventType } from './schema';
import {
	MAX_EVENTS,
	MAX_EXCLUSIONS,
	MAX_INVITES,
	participantsFor,
	randomToken,
	requireEventMember,
	requireOrganizer,
	requireUserId,
} from './lib/guards';

const WISHLIST_MAX = 8_000;
const DAY_MS = 24 * 60 * 60 * 1000;

const personValidator = v.object({
	userId: v.id('users'),
	name: v.union(v.string(), v.null()),
	interests: v.array(v.string()),
	customInterests: v.union(v.string(), v.null()),
	wishlist: v.union(v.string(), v.null()),
	hasBought: v.boolean(),
	isOrganizer: v.boolean(),
	isYou: v.boolean(),
});

async function loadPeople(
	ctx: QueryCtx | MutationCtx,
	event: Doc<'events'>,
	viewerId: Id<'users'>,
) {
	const participants = await participantsFor(ctx, event._id);
	const people = [];
	for (const participant of participants) {
		const user = await ctx.db.get('users', participant.userId);
		people.push({
			userId: participant.userId,
			name: user?.name ?? null,
			interests: user?.interests ?? [],
			customInterests: user?.customInterests ?? null,
			wishlist: participant.wishlist ?? null,
			hasBought: participant.hasBought,
			isOrganizer: participant.userId === event.organizerId,
			isYou: participant.userId === viewerId,
		});
	}
	people.sort((a, b) => {
		if (a.isYou !== b.isYou) return a.isYou ? -1 : 1;
		return (a.name ?? '').localeCompare(b.name ?? '');
	});
	return { participants, people };
}

async function replaceExclusions(
	ctx: MutationCtx,
	eventId: Id<'events'>,
	userId: Id<'users'>,
	excludedUserIds: Id<'users'>[],
) {
	const participants = await participantsFor(ctx, eventId);
	const memberIds = new Set(participants.map((participant) => participant.userId));
	if (!memberIds.has(userId)) {
		throw new Error('That person is not in this exchange.');
	}
	const unique = [...new Set(excludedUserIds)];
	for (const excludedUserId of unique) {
		if (excludedUserId === userId) {
			throw new Error('Someone cannot be excluded from themselves.');
		}
		if (!memberIds.has(excludedUserId)) {
			throw new Error('Exclusions have to be people in this exchange.');
		}
	}
	const existing = await ctx.db
		.query('exclusions')
		.withIndex('by_event_and_user', (q) => q.eq('eventId', eventId).eq('userId', userId))
		.take(MAX_EXCLUSIONS);
	for (const row of existing) {
		await ctx.db.delete('exclusions', row._id);
	}
	for (const excludedUserId of unique) {
		await ctx.db.insert('exclusions', { eventId, userId, excludedUserId });
	}
}

function assertSetup(event: Doc<'events'>) {
	if (event.status !== 'setup') {
		throw new Error('Exclusions can be changed until names are drawn.');
	}
	if (event.type !== 'secret_santa') {
		throw new Error('White elephant exchanges do not use exclusions.');
	}
}

export const listMine = query({
	args: {},
	returns: v.array(
		v.object({
			eventId: v.id('events'),
			name: v.string(),
			type: eventType,
			year: v.number(),
			budget: v.union(v.number(), v.null()),
			status: eventStatus,
			isOrganizer: v.boolean(),
			hasBought: v.boolean(),
		}),
	),
	handler: async (ctx) => {
		const userId = await requireUserId(ctx);
		const memberships = await ctx.db
			.query('participants')
			.withIndex('by_user', (q) => q.eq('userId', userId))
			.take(MAX_EVENTS);
		const events = [];
		for (const membership of memberships) {
			const event = await ctx.db.get('events', membership.eventId);
			if (event === null) continue;
			events.push({
				eventId: event._id,
				name: event.name,
				type: event.type,
				year: event.year,
				budget: event.budget ?? null,
				status: event.status,
				isOrganizer: event.organizerId === userId,
				hasBought: membership.hasBought,
			});
		}
		events.sort((a, b) => b.year - a.year || a.name.localeCompare(b.name));
		return events;
	},
});

export const create = mutation({
	args: {
		name: v.string(),
		type: eventType,
		year: v.number(),
		budget: v.optional(v.number()),
	},
	returns: v.object({
		eventId: v.id('events'),
		inviteToken: v.string(),
	}),
	handler: async (ctx, args) => {
		const userId = await requireUserId(ctx);
		const name = args.name.trim();
		if (name.length < 1 || name.length > 80) {
			throw new Error('Give the exchange a name up to 80 characters.');
		}
		if (!Number.isInteger(args.year) || args.year < 2000 || args.year > 2100) {
			throw new Error('Pick a year between 2000 and 2100.');
		}
		if (args.budget !== undefined) {
			if (!Number.isFinite(args.budget) || args.budget < 0 || args.budget > 10000) {
				throw new Error('Budget should be a dollar amount from 0 to 10000.');
			}
		}
		const now = Date.now();
		const eventId = await ctx.db.insert('events', {
			name,
			type: args.type,
			year: args.year,
			budget: args.budget,
			organizerId: userId,
			status: 'setup',
			createdAt: now,
		});
		await ctx.db.insert('participants', {
			eventId,
			userId,
			hasBought: false,
			joinedAt: now,
		});
		const inviteToken = randomToken();
		await ctx.db.insert('inviteLinks', {
			eventId,
			token: inviteToken,
			createdBy: userId,
			reusable: true,
		});
		return { eventId, inviteToken };
	},
});

export const get = query({
	args: { eventId: v.id('events') },
	returns: v.union(
		v.null(),
		v.object({
			event: v.object({
				id: v.id('events'),
				name: v.string(),
				type: eventType,
				year: v.number(),
				budget: v.union(v.number(), v.null()),
				status: eventStatus,
				organizerId: v.id('users'),
			}),
			isOrganizer: v.boolean(),
			people: v.array(personValidator),
			myExclusions: v.array(v.id('users')),
			myAssignment: v.union(
				v.null(),
				v.object({
					userId: v.id('users'),
					name: v.union(v.string(), v.null()),
					wishlist: v.union(v.string(), v.null()),
					interests: v.array(v.string()),
					customInterests: v.union(v.string(), v.null()),
				}),
			),
		}),
	),
	handler: async (ctx, args) => {
		const { userId, event } = await requireEventMember(ctx, args.eventId);
		const { people } = await loadPeople(ctx, event, userId);
		const exclusions = await ctx.db
			.query('exclusions')
			.withIndex('by_event_and_user', (q) => q.eq('eventId', event._id).eq('userId', userId))
			.take(MAX_EXCLUSIONS);
		const assignment = await ctx.db
			.query('assignments')
			.withIndex('by_giver', (q) => q.eq('eventId', event._id).eq('giverId', userId))
			.unique();
		let myAssignment = null;
		if (assignment !== null && assignment.giverId === userId) {
			const receiver = people.find((person) => person.userId === assignment.receiverId);
			const receiverUser = await ctx.db.get('users', assignment.receiverId);
			myAssignment = {
				userId: assignment.receiverId,
				name: receiverUser?.name ?? null,
				wishlist: receiver?.wishlist ?? null,
				interests: receiverUser?.interests ?? [],
				customInterests: receiverUser?.customInterests ?? null,
			};
		}
		return {
			event: {
				id: event._id,
				name: event.name,
				type: event.type,
				year: event.year,
				budget: event.budget ?? null,
				status: event.status,
				organizerId: event.organizerId,
			},
			isOrganizer: event.organizerId === userId,
			people,
			myExclusions: exclusions.map((row) => row.excludedUserId),
			myAssignment,
		};
	},
});

export const updateWishlist = mutation({
	args: {
		eventId: v.id('events'),
		wishlist: v.string(),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { participant } = await requireEventMember(ctx, args.eventId);
		const wishlist = args.wishlist.trim();
		if (wishlist.length > WISHLIST_MAX) {
			throw new Error('That wishlist is too long.');
		}
		await ctx.db.patch('participants', participant._id, {
			wishlist: wishlist.length > 0 ? wishlist : undefined,
		});
		return null;
	},
});

export const setHasBought = mutation({
	args: {
		eventId: v.id('events'),
		hasBought: v.boolean(),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { participant } = await requireEventMember(ctx, args.eventId);
		await ctx.db.patch('participants', participant._id, { hasBought: args.hasBought });
		return null;
	},
});

export const setMyExclusions = mutation({
	args: {
		eventId: v.id('events'),
		excludedUserIds: v.array(v.id('users')),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { userId, event } = await requireEventMember(ctx, args.eventId);
		assertSetup(event);
		await replaceExclusions(ctx, event._id, userId, args.excludedUserIds);
		return null;
	},
});

export const setExclusionsFor = mutation({
	args: {
		eventId: v.id('events'),
		userId: v.id('users'),
		excludedUserIds: v.array(v.id('users')),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { event } = await requireOrganizer(ctx, args.eventId);
		assertSetup(event);
		await replaceExclusions(ctx, event._id, args.userId, args.excludedUserIds);
		return null;
	},
});

export const createInvite = mutation({
	args: {
		eventId: v.id('events'),
		reusable: v.boolean(),
		expiresInDays: v.optional(v.number()),
	},
	returns: v.object({ token: v.string() }),
	handler: async (ctx, args) => {
		const { userId, event } = await requireOrganizer(ctx, args.eventId);
		if (event.status === 'complete') {
			throw new Error('This exchange is already complete.');
		}
		if (event.type === 'secret_santa' && event.status !== 'setup') {
			throw new Error('Names are already drawn, so new invites are closed.');
		}
		let expiresAt: number | undefined;
		if (args.expiresInDays !== undefined) {
			if (
				!Number.isInteger(args.expiresInDays) ||
				args.expiresInDays < 1 ||
				args.expiresInDays > 90
			) {
				throw new Error('Expiry should be 1–90 days.');
			}
			expiresAt = Date.now() + args.expiresInDays * DAY_MS;
		}
		const token = randomToken();
		await ctx.db.insert('inviteLinks', {
			eventId: event._id,
			token,
			createdBy: userId,
			reusable: args.reusable,
			expiresAt,
		});
		return { token };
	},
});

export const deleteInvite = mutation({
	args: {
		eventId: v.id('events'),
		inviteId: v.id('inviteLinks'),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { event } = await requireOrganizer(ctx, args.eventId);
		const link = await ctx.db.get('inviteLinks', args.inviteId);
		if (link === null || link.eventId !== event._id) {
			throw new Error('That invite link is not part of this exchange.');
		}
		if (!link.reusable) {
			throw new Error('Only reusable links can be removed.');
		}
		await ctx.db.delete('inviteLinks', link._id);
		return null;
	},
});

export const previewInvite = query({
	args: { token: v.string() },
	returns: v.union(
		v.null(),
		v.object({
			eventId: v.id('events'),
			name: v.string(),
			type: eventType,
			year: v.number(),
			budget: v.union(v.number(), v.null()),
			status: eventStatus,
			reusable: v.boolean(),
			expiresAt: v.union(v.number(), v.null()),
			consumed: v.boolean(),
		}),
	),
	handler: async (ctx, args) => {
		const link = await ctx.db
			.query('inviteLinks')
			.withIndex('by_token', (q) => q.eq('token', args.token))
			.unique();
		if (link === null) return null;
		const event = await ctx.db.get('events', link.eventId);
		if (event === null) return null;
		return {
			eventId: event._id,
			name: event.name,
			type: event.type,
			year: event.year,
			budget: event.budget ?? null,
			status: event.status,
			reusable: link.reusable,
			expiresAt: link.expiresAt ?? null,
			consumed: !link.reusable && link.usedBy !== undefined,
		};
	},
});

export const join = mutation({
	args: { token: v.string() },
	returns: v.object({ eventId: v.id('events') }),
	handler: async (ctx, args) => {
		const userId = await requireUserId(ctx);
		const link = await ctx.db
			.query('inviteLinks')
			.withIndex('by_token', (q) => q.eq('token', args.token))
			.unique();
		if (link === null) {
			throw new Error('That invite link is not valid.');
		}
		if (link.expiresAt !== undefined && link.expiresAt < Date.now()) {
			throw new Error('That invite link has expired.');
		}
		if (!link.reusable && link.usedBy !== undefined && link.usedBy !== userId) {
			throw new Error('That invite link has already been used.');
		}
		const event = await ctx.db.get('events', link.eventId);
		if (event === null) {
			throw new Error("That exchange doesn't exist.");
		}
		if (event.status === 'complete') {
			throw new Error('This exchange is already complete.');
		}
		if (event.type === 'secret_santa' && event.status !== 'setup') {
			const existing = await ctx.db
				.query('participants')
				.withIndex('by_event_and_user', (q) =>
					q.eq('eventId', event._id).eq('userId', userId),
				)
				.unique();
			if (existing === null) {
				throw new Error("Names are already drawn, so new people can't join.");
			}
			return { eventId: event._id };
		}
		const existing = await ctx.db
			.query('participants')
			.withIndex('by_event_and_user', (q) => q.eq('eventId', event._id).eq('userId', userId))
			.unique();
		if (existing === null) {
			const count = await participantsFor(ctx, event._id);
			if (count.length >= 50) {
				throw new Error('This exchange is full.');
			}
			const joinedAt = Date.now();
			await ctx.db.insert('participants', {
				eventId: event._id,
				userId,
				hasBought: false,
				joinedAt,
			});
			if (!link.reusable) {
				await ctx.db.patch('inviteLinks', link._id, {
					usedBy: userId,
					usedAt: joinedAt,
				});
			}
			await ctx.scheduler.runAfter(0, internal.emails.sendParticipantJoined, {
				eventId: event._id,
				userId,
				joinedAt,
			});
		}
		return { eventId: event._id };
	},
});

export const removeParticipant = mutation({
	args: {
		eventId: v.id('events'),
		userId: v.id('users'),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const { event } = await requireOrganizer(ctx, args.eventId);
		if (args.userId === event.organizerId) {
			throw new Error("You can't remove the organizer.");
		}
		const removable =
			event.status === 'setup' ||
			event.status === 'drawn' ||
			(event.type === 'white_elephant' && event.status === 'active');
		if (!removable) {
			throw new Error(
				event.status === 'complete'
					? 'This exchange is already complete.'
					: "People can't be removed once the exchange is in progress.",
			);
		}
		const participant = await ctx.db
			.query('participants')
			.withIndex('by_event_and_user', (q) =>
				q.eq('eventId', event._id).eq('userId', args.userId),
			)
			.unique();
		if (participant === null) {
			throw new Error('That person is not in this exchange.');
		}
		if (event.status === 'drawn') {
			const participants = await participantsFor(ctx, event._id);
			if (participants.some((member) => member.hasBought)) {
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
		}
		const exclusions = await ctx.db
			.query('exclusions')
			.withIndex('by_event_and_user', (q) => q.eq('eventId', event._id))
			.take(500);
		for (const row of exclusions) {
			if (row.userId === args.userId || row.excludedUserId === args.userId) {
				await ctx.db.delete('exclusions', row._id);
			}
		}
		await ctx.db.delete('participants', participant._id);
		return null;
	},
});

export const admin = query({
	args: { eventId: v.id('events') },
	returns: v.union(
		v.null(),
		v.object({
			event: v.object({
				id: v.id('events'),
				name: v.string(),
				type: eventType,
				year: v.number(),
				budget: v.union(v.number(), v.null()),
				status: eventStatus,
			}),
			participants: v.array(
				v.object({
					userId: v.id('users'),
					name: v.union(v.string(), v.null()),
					email: v.union(v.string(), v.null()),
					hasBought: v.boolean(),
					isOrganizer: v.boolean(),
					joinedAt: v.number(),
				}),
			),
			exclusions: v.array(
				v.object({
					userId: v.id('users'),
					excludedUserId: v.id('users'),
				}),
			),
			invites: v.array(
				v.object({
					id: v.id('inviteLinks'),
					token: v.string(),
					reusable: v.boolean(),
					expiresAt: v.union(v.number(), v.null()),
					consumed: v.boolean(),
				}),
			),
			assignedCount: v.number(),
		}),
	),
	handler: async (ctx, args) => {
		const { event } = await requireOrganizer(ctx, args.eventId);
		const participants = await participantsFor(ctx, event._id);
		const rows = [];
		for (const participant of participants) {
			const user = await ctx.db.get('users', participant.userId);
			const email = await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, {
				userId: participant.userId,
			});
			rows.push({
				userId: participant.userId,
				name: user?.name ?? null,
				email,
				hasBought: participant.hasBought,
				isOrganizer: participant.userId === event.organizerId,
				joinedAt: participant.joinedAt,
			});
		}
		rows.sort((a, b) => (a.name ?? a.email ?? '').localeCompare(b.name ?? b.email ?? ''));
		const exclusions = await ctx.db
			.query('exclusions')
			.withIndex('by_event_and_user', (q) => q.eq('eventId', event._id))
			.take(MAX_EXCLUSIONS);
		const invites = await ctx.db
			.query('inviteLinks')
			.withIndex('by_event', (q) => q.eq('eventId', event._id))
			.take(MAX_INVITES);
		const assignments = await ctx.db
			.query('assignments')
			.withIndex('by_giver', (q) => q.eq('eventId', event._id))
			.take(50);
		return {
			event: {
				id: event._id,
				name: event.name,
				type: event.type,
				year: event.year,
				budget: event.budget ?? null,
				status: event.status,
			},
			participants: rows,
			exclusions: exclusions.map((row) => ({
				userId: row.userId,
				excludedUserId: row.excludedUserId,
			})),
			invites: invites.map((link) => ({
				id: link._id,
				token: link.token,
				reusable: link.reusable,
				expiresAt: link.expiresAt ?? null,
				consumed: !link.reusable && link.usedBy !== undefined,
			})),
			assignedCount: assignments.length,
		};
	},
});
