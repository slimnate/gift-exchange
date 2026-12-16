<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { useAuth, useConvexClient, useQuery } from 'convex-svelte';
	import type { Id } from '../../../../../convex/_generated/dataModel';
	import { api } from '../../../../../convex/_generated/api';
	import { actionError, displayName, eventTypeLabel, statusLabel, statusTextClass } from '#lib/format.ts';

	const auth = useAuth();
	const client = useConvexClient();
	const eventId = $derived(page.params.eventId as Id<'events'>);
	const panel = useQuery(api.events.admin, () =>
		auth.isAuthenticated ? { eventId } : 'skip',
	);

	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let pending = $state(false);
	let canIgnorePreviousYear = $state(false);
	let expiryDays = $state('');
	let copied = $state<string | null>(null);
	let removingId = $state<Id<'users'> | null>(null);
	let removingInviteId = $state<Id<'inviteLinks'> | null>(null);

	function canRemovePeople(status: string, type: string): boolean {
		if (status === 'setup' || status === 'drawn') return true;
		return type === 'white_elephant' && status === 'active';
	}

	$effect(() => {
		if (!auth.isLoading && !auth.isAuthenticated) void goto(resolve('/'));
	});

	function inviteUrl(token: string): string {
		return `${window.location.origin}/join/${token}`;
	}

	async function copy(token: string) {
		await navigator.clipboard.writeText(inviteUrl(token));
		copied = token;
	}

	async function makeInvite(reusable: boolean) {
		if (!panel.data) return;
		pending = true;
		error = null;
		try {
			const days =
				expiryDays === null || expiryDays === undefined ? '' : String(expiryDays).trim();
			await client.mutation(api.events.createInvite, {
				eventId: panel.data.event.id,
				reusable,
				expiresInDays: days === '' ? undefined : Number(days),
			});
			notice = reusable ? 'Reusable invite created.' : 'One-time invite created.';
		} catch (cause) {
			error = actionError(cause);
		} finally {
			pending = false;
		}
	}

	async function removeInvite(inviteId: Id<'inviteLinks'>) {
		if (!panel.data) return;
		pending = true;
		error = null;
		notice = null;
		try {
			await client.mutation(api.events.deleteInvite, {
				eventId: panel.data.event.id,
				inviteId,
			});
			removingInviteId = null;
			notice = 'Reusable link removed.';
		} catch (cause) {
			error = actionError(cause);
		} finally {
			pending = false;
		}
	}

	async function draw(ignorePreviousYear: boolean) {
		if (!panel.data) return;
		pending = true;
		error = null;
		notice = null;
		try {
			const result = await client.mutation(api.assignments.draw, {
				eventId: panel.data.event.id,
				ignorePreviousYear,
			});
			if (result.ok) {
				canIgnorePreviousYear = false;
				notice = result.emailed
					? 'Names are drawn. Everyone with an email will get a note.'
					: 'Names are drawn. Email is not configured, so tell people to sign in and look.';
			} else {
				error = result.reason;
				canIgnorePreviousYear = result.canIgnorePreviousYear;
			}
		} catch (cause) {
			error = actionError(cause);
		} finally {
			pending = false;
		}
	}

	async function resetDraw() {
		if (!panel.data) return;
		pending = true;
		error = null;
		try {
			await client.mutation(api.assignments.resetDraw, { eventId: panel.data.event.id });
			notice = 'The draw was cleared. You can draw again.';
		} catch (cause) {
			error = actionError(cause);
		} finally {
			pending = false;
		}
	}

	async function setStatus(status: 'active' | 'complete') {
		if (!panel.data) return;
		pending = true;
		error = null;
		try {
			await client.mutation(api.assignments.setStatus, {
				eventId: panel.data.event.id,
				status,
			});
		} catch (cause) {
			error = actionError(cause);
		} finally {
			pending = false;
		}
	}

	async function saveExclusions(userId: Id<'users'>, excludedUserIds: Id<'users'>[]) {
		if (!panel.data) return;
		error = null;
		try {
			await client.mutation(api.events.setExclusionsFor, {
				eventId: panel.data.event.id,
				userId,
				excludedUserIds,
			});
		} catch (cause) {
			error = actionError(cause);
		}
	}

	function excludedFor(userId: Id<'users'>): Id<'users'>[] {
		return (panel.data?.exclusions ?? [])
			.filter((row) => row.userId === userId)
			.map((row) => row.excludedUserId);
	}

	async function removePerson(userId: Id<'users'>) {
		if (!panel.data) return;
		const clearsDraw = panel.data.event.status === 'drawn';
		pending = true;
		error = null;
		notice = null;
		try {
			await client.mutation(api.events.removeParticipant, {
				eventId: panel.data.event.id,
				userId,
			});
			removingId = null;
			notice = clearsDraw
				? 'Removed. The name draw was cleared.'
				: 'Removed from the exchange.';
		} catch (cause) {
			error = actionError(cause);
		} finally {
			pending = false;
		}
	}

	function toggleOrganizerExclusion(userId: Id<'users'>, excludedUserId: Id<'users'>) {
		const current = excludedFor(userId);
		const next = current.includes(excludedUserId)
			? current.filter((id) => id !== excludedUserId)
			: [...current, excludedUserId];
		void saveExclusions(userId, next);
	}
</script>

<svelte:head>
	<title>Organizer · Gift Exchange</title>
</svelte:head>

{#if auth.isLoading || panel.isLoading}
	<p class="text-muted">Loading organizer tools…</p>
{:else if panel.error}
	<p class="alert" role="alert">{panel.error.message}</p>
{:else if !panel.data}
	<p class="card">Only the organizer can open this page.</p>
{:else}
	{@const event = panel.data.event}
	<div class="space-y-6">
		<header>
			<a class="text-sm text-pine" href={resolve('/events/[eventId]', { eventId: event.id })}
				>Back to {event.name}</a
			>
			<p class="mt-3 text-xs tracking-[0.14em] text-muted uppercase">
				{eventTypeLabel(event.type)} ·
				<span class={statusTextClass(event.status)}>{statusLabel(event.status)}</span>
			</p>
			<h1 class="font-display text-5xl leading-none">Organizer</h1>
		</header>

		{#if error}
			<p class="alert" role="alert">{error}</p>
		{/if}
		{#if notice}
			<p class="card text-sm text-pine">{notice}</p>
		{/if}

		<section class="card space-y-3">
			<h2 class="font-display text-3xl">Invites</h2>
			<p class="text-sm text-muted">
				Share a reusable link with the whole family, or make a one-time link for one person.
			</p>
			<label class="field max-w-xs">
				<span>Expires in days (optional)</span>
				<input class="input" type="number" min="1" max="90" bind:value={expiryDays} />
			</label>
			<div class="flex flex-wrap gap-2">
				<button class="btn btn-pine" type="button" disabled={pending} onclick={() => makeInvite(true)}>
					New reusable link
				</button>
				<button class="btn btn-quiet" type="button" disabled={pending} onclick={() => makeInvite(false)}>
					New one-time link
				</button>
			</div>
			<ul class="space-y-2">
				{#each panel.data.invites as invite (invite.id)}
					<li class="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-paper px-3 py-2 text-sm">
						<div>
							<p class="font-medium">{invite.reusable ? 'Reusable' : 'One-time'}</p>
							<p class="text-muted">
								{#if invite.consumed}
									Used
								{:else if invite.expiresAt}
									Expires {new Date(invite.expiresAt).toLocaleDateString()}
								{:else}
									No expiry
								{/if}
							</p>
							{#if removingInviteId === invite.id}
								<p class="mt-1 text-cranberry">
									This link will stop working. People who already joined stay in the exchange.
								</p>
							{/if}
						</div>
						<div class="flex flex-wrap items-center gap-2">
							<button class="btn btn-quiet px-3 py-2" type="button" onclick={() => copy(invite.token)}>
								{copied === invite.token ? 'Copied' : 'Copy link'}
							</button>
							{#if invite.reusable}
								{#if removingInviteId === invite.id}
									<button
										class="btn btn-primary px-3 py-2"
										type="button"
										disabled={pending}
										onclick={() => removeInvite(invite.id)}
									>
										Remove
									</button>
									<button
										class="btn btn-quiet px-3 py-2"
										type="button"
										disabled={pending}
										onclick={() => (removingInviteId = null)}
									>
										Cancel
									</button>
								{:else}
									<button
										class="btn btn-quiet px-3 py-2"
										type="button"
										disabled={pending}
										onclick={() => (removingInviteId = invite.id)}
									>
										Remove
									</button>
								{/if}
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		</section>

		<section class="card">
			<h2 class="font-display text-3xl">People</h2>
			<p class="mt-1 text-sm text-muted">
				{panel.data.participants.length} joined
				{#if event.type === 'secret_santa'}
					· {panel.data.assignedCount} assigned
				{/if}
			</p>
			{#if event.status === 'drawn'}
				<p class="mt-2 text-sm text-muted">Removing someone clears the name draw.</p>
			{:else if event.type === 'secret_santa' && event.status === 'active'}
				<p class="mt-2 text-sm text-muted">People stay in once the exchange is in progress.</p>
			{/if}
			<ul class="mt-3 divide-y divide-line">
				{#each panel.data.participants as person (person.userId)}
					<li class="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
						<div>
							<p class="font-medium">
								{displayName(person.name)}
								{#if person.isOrganizer}
									<span class="chip ml-2">Organizer</span>
								{/if}
							</p>
							{#if person.email}
								<p class="text-muted">{person.email}</p>
							{/if}
							{#if removingId === person.userId}
								<p class="mt-1 text-cranberry">
									{event.status === 'drawn'
										? 'This removes them and clears the name draw.'
										: 'This removes them from the exchange.'}
								</p>
							{/if}
						</div>
						<div class="flex flex-wrap items-center gap-2">
							<span class="chip">{person.hasBought ? 'Purchased' : 'Not yet'}</span>
							{#if canRemovePeople(event.status, event.type) && !person.isOrganizer}
								{#if removingId === person.userId}
									<button
										class="btn btn-primary px-3 py-2"
										type="button"
										disabled={pending}
										onclick={() => removePerson(person.userId)}
									>
										Remove
									</button>
									<button
										class="btn btn-quiet px-3 py-2"
										type="button"
										disabled={pending}
										onclick={() => (removingId = null)}
									>
										Cancel
									</button>
								{:else}
									<button
										class="btn btn-quiet px-3 py-2"
										type="button"
										disabled={pending}
										onclick={() => (removingId = person.userId)}
									>
										Remove
									</button>
								{/if}
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		</section>

		{#if event.type === 'secret_santa'}
			<section class="card space-y-3">
				<h2 class="font-display text-3xl">Draw</h2>
				<p class="text-sm text-muted">
					The draw avoids self-matches, exclusions, and last year's pairs when it can. You will not see
					who was matched with whom.
				</p>
				{#if event.status === 'setup'}
					<button class="btn btn-primary" type="button" disabled={pending} onclick={() => draw(false)}>
						Draw names
					</button>
					{#if canIgnorePreviousYear}
						<button class="btn btn-quiet" type="button" disabled={pending} onclick={() => draw(true)}>
							Draw anyway, allowing last year's pairs
						</button>
					{/if}
				{:else if event.status === 'drawn'}
					<p class="text-sm">Names are drawn. {panel.data.assignedCount} assignments are stored.</p>
					<button class="btn btn-quiet" type="button" disabled={pending} onclick={resetDraw}>
						Undo the draw
					</button>
				{:else}
					<p class="text-sm text-muted">The draw is locked while the exchange is {statusLabel(event.status).toLowerCase()}.</p>
				{/if}
			</section>

			{#if event.status === 'setup'}
				<section class="card space-y-3">
					<h2 class="font-display text-3xl">Exclusions</h2>
					<p class="text-sm text-muted">People can set their own. You can adjust them here until the draw.</p>
					{#each panel.data.participants as person (person.userId)}
						<details class="rounded-2xl bg-paper px-3 py-2">
							<summary class="cursor-pointer text-sm font-medium">{displayName(person.name)}</summary>
							<ul class="mt-2 space-y-1">
								{#each panel.data.participants as other (other.userId)}
									{#if other.userId !== person.userId}
										<li>
											<label class="flex items-center gap-2 text-sm">
												<input
													type="checkbox"
													checked={excludedFor(person.userId).includes(other.userId)}
													onchange={() => toggleOrganizerExclusion(person.userId, other.userId)}
												/>
												{displayName(other.name)}
											</label>
										</li>
									{/if}
								{/each}
							</ul>
						</details>
					{/each}
				</section>
			{/if}
		{/if}

		<section class="card flex flex-wrap gap-2">
			{#if event.status === 'setup' && event.type === 'white_elephant'}
				<button class="btn btn-pine" type="button" disabled={pending} onclick={() => setStatus('active')}>
					Mark in progress
				</button>
			{/if}
			{#if event.status === 'drawn' || event.status === 'active'}
				{#if event.status === 'drawn'}
					<button class="btn btn-pine" type="button" disabled={pending} onclick={() => setStatus('active')}>
						Mark in progress
					</button>
				{/if}
				<button class="btn btn-quiet" type="button" disabled={pending} onclick={() => setStatus('complete')}>
					Mark complete
				</button>
			{/if}
			{#if event.type === 'white_elephant' && event.status === 'setup'}
				<button class="btn btn-quiet" type="button" disabled={pending} onclick={() => setStatus('complete')}>
					Mark complete
				</button>
			{/if}
		</section>
	</div>
{/if}
