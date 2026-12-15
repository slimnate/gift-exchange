import { getAuthUserId } from '@convex-dev/auth/server';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';

export const MAX_PARTICIPANTS = 50;
export const MAX_EVENTS = 40;
export const MAX_EXCLUSIONS = 80;
export const MAX_INVITES = 40;
export const MAX_PAST = 20;

type Ctx = QueryCtx | MutationCtx;

export async function requireUserId(ctx: Ctx): Promise<Id<'users'>> {
	const userId = await getAuthUserId(ctx);
	if (userId === null) {
		throw new Error('You need to sign in.');
	}
	return userId;
}

export async function requireEventMember(ctx: Ctx, eventId: Id<'events'>) {
	const userId = await requireUserId(ctx);
	const event = await ctx.db.get('events', eventId);
	if (event === null) {
		throw new Error("That exchange doesn't exist.");
	}
	const participant = await ctx.db
		.query('participants')
		.withIndex('by_event_and_user', (q) => q.eq('eventId', eventId).eq('userId', userId))
		.unique();
	if (participant === null) {
		throw new Error("You aren't part of this exchange.");
	}
	return { userId, event, participant };
}

export async function requireOrganizer(ctx: Ctx, eventId: Id<'events'>) {
	const member = await requireEventMember(ctx, eventId);
	if (member.event.organizerId !== member.userId) {
		throw new Error('Only the organizer can do that.');
	}
	return member;
}

export async function participantsFor(
	ctx: Ctx,
	eventId: Id<'events'>,
): Promise<Doc<'participants'>[]> {
	return await ctx.db
		.query('participants')
		.withIndex('by_event_and_user', (q) => q.eq('eventId', eventId))
		.take(MAX_PARTICIPANTS);
}

export function randomToken(): string {
	const bytes = new Uint8Array(18);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
