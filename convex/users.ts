import { getAuthUserId } from '@convex-dev/auth/server';
import { v } from 'convex/values';
import { components } from './_generated/api';
import { internalMutation, mutation, query, type MutationCtx } from './_generated/server';
import { INTEREST_SET } from './interests';
import { requireUserId } from './lib/guards';

const NAME_MAX = 60;
const NOTE_MAX = 500;

async function insertUser(ctx: MutationCtx) {
	return await ctx.db.insert('users', {
		interests: [],
		createdAt: Date.now(),
	});
}

export const createUser = internalMutation({
	args: {
		method: v.object({
			name: v.literal('emailMagicLink'),
			profile: v.object({}),
		}),
	},
	returns: v.id('users'),
	handler: async (ctx) => {
		return await insertUser(ctx);
	},
});

export const createPasswordUser = internalMutation({
	args: {
		method: v.object({
			name: v.literal('emailPassword'),
			profile: v.object({}),
		}),
	},
	returns: v.id('users'),
	handler: async (ctx) => {
		return await insertUser(ctx);
	},
});

export const accountAccess = query({
	args: {},
	returns: v.union(
		v.null(),
		v.object({ hasPassword: v.boolean(), hasProfile: v.boolean() }),
	),
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (userId === null) return null;
		const user = await ctx.db.get('users', userId);
		if (user === null) return null;
		return {
			hasPassword: user.passwordSetAt !== undefined,
			hasProfile: (user.name?.trim().length ?? 0) > 0,
		};
	},
});

export const viewer = query({
	args: {},
	returns: v.union(
		v.null(),
		v.object({
			id: v.id('users'),
			name: v.union(v.string(), v.null()),
			email: v.union(v.string(), v.null()),
			interests: v.array(v.string()),
			customInterests: v.union(v.string(), v.null()),
		}),
	),
	handler: async (ctx) => {
		const userId = await getAuthUserId(ctx);
		if (userId === null) return null;
		const user = await ctx.db.get('users', userId);
		if (user === null) return null;
		const email = await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, {
			userId,
		});
		return {
			id: user._id,
			name: user.name ?? null,
			email,
			interests: user.interests,
			customInterests: user.customInterests ?? null,
		};
	},
});

export const updateProfile = mutation({
	args: {
		name: v.string(),
		interests: v.array(v.string()),
		customInterests: v.optional(v.string()),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const userId = await requireUserId(ctx);
		const name = args.name.trim();
		if (name.length < 1 || name.length > NAME_MAX) {
			throw new Error(`Name needs to be 1–${NAME_MAX} characters.`);
		}
		if (args.interests.length > INTEREST_SET.size) {
			throw new Error('Too many interests.');
		}
		for (const interest of args.interests) {
			if (!INTEREST_SET.has(interest)) {
				throw new Error('Unknown interest.');
			}
		}
		const note = args.customInterests?.trim() ?? '';
		if (note.length > NOTE_MAX) {
			throw new Error(`Notes need to be under ${NOTE_MAX} characters.`);
		}
		const unique = [...new Set(args.interests)];
		await ctx.db.patch('users', userId, {
			name,
			interests: unique,
			customInterests: note.length > 0 ? note : undefined,
		});
		return null;
	},
});
