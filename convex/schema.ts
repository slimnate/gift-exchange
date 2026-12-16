import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export const eventType = v.union(v.literal('secret_santa'), v.literal('white_elephant'));

export const eventStatus = v.union(
	v.literal('setup'),
	v.literal('drawn'),
	v.literal('active'),
	v.literal('complete'),
);

export default defineSchema({
	users: defineTable({
		name: v.optional(v.string()),
		interests: v.array(v.string()),
		customInterests: v.optional(v.string()),
		passwordSetAt: v.optional(v.number()),
		createdAt: v.number(),
	}),

	events: defineTable({
		name: v.string(),
		type: eventType,
		year: v.number(),
		budget: v.optional(v.number()),
		organizerId: v.id('users'),
		status: eventStatus,
		createdAt: v.number(),
	})
		.index('by_organizer', ['organizerId'])
		.index('by_year', ['year']),

	participants: defineTable({
		eventId: v.id('events'),
		userId: v.id('users'),
		wishlist: v.optional(v.string()),
		hasBought: v.boolean(),
		joinedAt: v.number(),
	})
		.index('by_user', ['userId'])
		.index('by_event_and_user', ['eventId', 'userId']),

	exclusions: defineTable({
		eventId: v.id('events'),
		userId: v.id('users'),
		excludedUserId: v.id('users'),
	}).index('by_event_and_user', ['eventId', 'userId']),

	assignments: defineTable({
		eventId: v.id('events'),
		giverId: v.id('users'),
		receiverId: v.id('users'),
		createdAt: v.number(),
	})
		.index('by_giver', ['eventId', 'giverId'])
		.index('by_receiver', ['eventId', 'receiverId']),

	pastAssignments: defineTable({
		year: v.number(),
		giverId: v.id('users'),
		receiverId: v.id('users'),
		eventId: v.id('events'),
	})
		.index('by_year_and_giver', ['year', 'giverId'])
		.index('by_event', ['eventId']),

	inviteLinks: defineTable({
		eventId: v.id('events'),
		token: v.string(),
		createdBy: v.id('users'),
		expiresAt: v.optional(v.number()),
		reusable: v.boolean(),
		usedBy: v.optional(v.id('users')),
		usedAt: v.optional(v.number()),
	})
		.index('by_token', ['token'])
		.index('by_event', ['eventId']),
});
