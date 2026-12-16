import { Resend } from '@convex-dev/resend';
import { v } from 'convex/values';
import { components } from './_generated/api';
import { env, internalMutation, query } from './_generated/server';
import { participantsFor } from './lib/guards';

const resend = new Resend(components.resend, { testMode: false });

export const emailConfigured = query({
	args: {},
	returns: v.object({ configured: v.boolean() }),
	handler: () => {
		return { configured: Boolean(env.RESEND_API_KEY && env.SENDER_EMAIL) };
	},
});

export const sendDrawComplete = internalMutation({
	args: { eventId: v.id('events') },
	returns: v.null(),
	handler: async (ctx, args) => {
		const apiKey = env.RESEND_API_KEY;
		const sender = env.SENDER_EMAIL;
		if (!apiKey || !sender) return null;
		const event = await ctx.db.get('events', args.eventId);
		if (event === null || event.type !== 'secret_santa') return null;
		const participants = await participantsFor(ctx, event._id);
		const from = `${env.SENDER_NAME ?? 'Gift Exchange'} <${sender}>`;
		const site = env.SITE_URL ?? 'http://localhost:5173';
		const link = `${site}/events/${event._id}`;
		const drawn = await ctx.db
			.query('assignments')
			.withIndex('by_giver', (q) => q.eq('eventId', event._id))
			.take(1);
		const stamp = drawn[0]?.createdAt ?? event._creationTime;
		for (const participant of participants) {
			const email = await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, {
				userId: participant.userId,
			});
			if (email === null) continue;
			try {
				await resend.sendEmail(ctx, {
					from,
					to: email,
					subject: `${event.name} names are drawn`,
					html: `<p>Names are drawn for <strong>${escapeHtml(event.name)}</strong>.</p><p>Sign in to see who you are buying for. Only you can see your match.</p><p><a href="${link}">Open the exchange</a></p>`,
					text: `Names are drawn for ${event.name}. Sign in to see who you are buying for: ${link}`,
					idempotencyKey: `draw:${event._id}:${participant.userId}:${stamp}`,
				});
			} catch (error) {
				console.error('Draw email failed', error);
			}
		}
		return null;
	},
});

export const sendParticipantJoined = internalMutation({
	args: {
		eventId: v.id('events'),
		userId: v.id('users'),
		joinedAt: v.number(),
	},
	returns: v.null(),
	handler: async (ctx, args) => {
		const apiKey = env.RESEND_API_KEY;
		const sender = env.SENDER_EMAIL;
		if (!apiKey || !sender) return null;
		const event = await ctx.db.get('events', args.eventId);
		if (event === null || event.organizerId === args.userId) return null;
		const organizerEmail = await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, {
			userId: event.organizerId,
		});
		if (organizerEmail === null) return null;
		const joiner = await ctx.db.get('users', args.userId);
		const joinerEmail = await ctx.runQuery(components.authEmail.verifiedEmails.getPrimaryEmail, {
			userId: args.userId,
		});
		const trimmedName = joiner?.name?.trim() ?? '';
		const name = trimmedName || joinerEmail || 'Someone';
		const detail = trimmedName && joinerEmail ? `${trimmedName} (${joinerEmail})` : name;
		const from = `${env.SENDER_NAME ?? 'Gift Exchange'} <${sender}>`;
		const site = env.SITE_URL ?? 'http://localhost:5173';
		const link = `${site}/events/${event._id}/admin`;
		try {
			await resend.sendEmail(ctx, {
				from,
				to: organizerEmail,
				subject: `${plain(name)} joined ${plain(event.name)}`,
				html: `<p><strong>${escapeHtml(detail)}</strong> joined <strong>${escapeHtml(event.name)}</strong>.</p><p><a href="${link}">See who's in</a></p>`,
				text: `${detail} joined ${event.name}. See who's in: ${link}`,
				idempotencyKey: `join:${event._id}:${args.userId}:${args.joinedAt}`,
			});
		} catch (error) {
			console.error('Join email failed', error);
		}
		return null;
	},
});

function plain(value: string): string {
	return value.replaceAll(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}
