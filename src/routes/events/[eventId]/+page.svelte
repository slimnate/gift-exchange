<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { useAuth, useConvexClient, useQuery } from 'convex-svelte';
	import type { Id } from '../../../../convex/_generated/dataModel';
	import { api } from '../../../../convex/_generated/api';
	import AssignmentCard from '#lib/components/AssignmentCard.svelte';
	import WishlistBoard from '#lib/components/WishlistBoard.svelte';
	import { actionError, displayName, eventTypeLabel, formatBudget, statusLabel } from '#lib/format.ts';

	const auth = useAuth();
	const client = useConvexClient();
	const eventId = $derived(page.params.eventId as Id<'events'>);
	const detail = useQuery(api.events.get, () =>
		auth.isAuthenticated ? { eventId: eventId } : 'skip',
	);

	let wishlist = $state('');
	let wishlistReady = $state(false);
	let savingList = $state(false);
	let listMessage = $state<string | null>(null);
	let error = $state<string | null>(null);
	let exclusionPending = $state(false);

	$effect(() => {
		if (!auth.isLoading && !auth.isAuthenticated) {
			void goto(resolve('/'));
		}
	});

	$effect(() => {
		const me = detail.data?.people.find((person) => person.isYou);
		if (!detail.data || wishlistReady || me === undefined) return;
		wishlist = me.wishlist ?? '';
		wishlistReady = true;
	});

	const me = $derived(detail.data?.people.find((person) => person.isYou) ?? null);
	const others = $derived(detail.data?.people.filter((person) => !person.isYou) ?? []);
	const budgetLabel = $derived(formatBudget(detail.data?.event.budget));

	async function saveWishlist(event: SubmitEvent) {
		event.preventDefault();
		if (!detail.data) return;
		savingList = true;
		listMessage = null;
		error = null;
		try {
			await client.mutation(api.events.updateWishlist, {
				eventId: detail.data.event.id,
				wishlist,
			});
			listMessage = 'Wishlist saved.';
		} catch (cause) {
			error = actionError(cause);
		} finally {
			savingList = false;
		}
	}

	async function setBought(hasBought: boolean) {
		if (!detail.data) return;
		error = null;
		try {
			await client.mutation(api.events.setHasBought, {
				eventId: detail.data.event.id,
				hasBought,
			});
		} catch (cause) {
			error = actionError(cause);
		}
	}

	async function toggleExclusion(userId: Id<'users'>) {
		if (!detail.data) return;
		const current = detail.data.myExclusions;
		const next = current.includes(userId)
			? current.filter((id) => id !== userId)
			: [...current, userId];
		exclusionPending = true;
		error = null;
		try {
			await client.mutation(api.events.setMyExclusions, {
				eventId: detail.data.event.id,
				excludedUserIds: next,
			});
		} catch (cause) {
			error = actionError(cause);
		} finally {
			exclusionPending = false;
		}
	}
</script>

<svelte:head>
	<title>{detail.data ? `${detail.data.event.name} · Gift Exchange` : 'Exchange'}</title>
</svelte:head>

{#if auth.isLoading || detail.isLoading}
	<p class="text-muted">Loading the exchange…</p>
{:else if detail.error}
	<p class="alert" role="alert">{detail.error.message}</p>
{:else if !detail.data}
	<p class="card">You are not part of this exchange.</p>
{:else}
	{@const event = detail.data.event}
	<div class="space-y-6">
		<header>
			<p class="text-xs tracking-[0.14em] text-muted uppercase">
				{eventTypeLabel(event.type)} · {event.year}
				{#if budgetLabel}
					· {budgetLabel}
				{/if}
			</p>
			<div class="mt-2 flex flex-wrap items-end justify-between gap-3">
				<h1 class="font-display text-5xl leading-none">{event.name}</h1>
				<span class="chip">{statusLabel(event.status)}</span>
			</div>
			{#if detail.data.isOrganizer}
				<a class="btn btn-quiet mt-4" href={resolve('/events/[eventId]/admin', { eventId: event.id })}
					>Organizer tools</a
				>
			{/if}
		</header>

		{#if error}
			<p class="alert" role="alert">{error}</p>
		{/if}

		{#if event.type === 'secret_santa' && detail.data.myAssignment}
			<AssignmentCard assignment={detail.data.myAssignment} {budgetLabel} />
		{:else if event.type === 'secret_santa'}
			<section class="card">
				<h2 class="font-display text-3xl">Your match</h2>
				<p class="mt-2 text-sm text-muted">
					Names have not been drawn yet. When they are, only you will see who you are buying for.
				</p>
			</section>
		{/if}

		<section class="card">
			<h2 class="font-display text-3xl">My wishlist</h2>
			<p class="mt-1 text-sm text-muted">Everyone in this exchange can read this.</p>
			<form class="mt-4 space-y-3" onsubmit={saveWishlist}>
				<textarea
					class="textarea"
					maxlength="8000"
					bind:value={wishlist}
					placeholder="Sizes, links, things you would actually use…"
				></textarea>
				<div class="flex flex-wrap items-center gap-3">
					<button class="btn btn-pine" type="submit" disabled={savingList}>
						{savingList ? 'Saving…' : 'Save wishlist'}
					</button>
					{#if listMessage}
						<p class="text-sm text-pine">{listMessage}</p>
					{/if}
				</div>
			</form>
			<label class="mt-4 flex items-center gap-3 text-sm">
				<input
					type="checkbox"
					checked={me?.hasBought ?? false}
					onchange={(change) => setBought(change.currentTarget.checked)}
				/>
				I've purchased a gift
			</label>
		</section>

		{#if event.type === 'secret_santa' && event.status === 'setup'}
			<section class="card">
				<h2 class="font-display text-3xl">Don't match me with</h2>
				<p class="mt-1 text-sm text-muted">
					You still might buy for other people. This only blocks you from drawing them.
				</p>
				{#if others.length === 0}
					<p class="mt-3 text-sm text-muted">Waiting for other people to join.</p>
				{:else}
					<ul class="mt-3 space-y-2">
						{#each others as person (person.userId)}
							<li>
								<label class="flex items-center gap-3 text-sm">
									<input
										type="checkbox"
										disabled={exclusionPending}
										checked={detail.data.myExclusions.includes(person.userId)}
										onchange={() => toggleExclusion(person.userId)}
									/>
									{displayName(person.name)}
								</label>
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		{/if}

		<section class="space-y-3">
			<h2 class="font-display text-3xl">Everyone's lists</h2>
			<WishlistBoard people={detail.data.people} />
		</section>
	</div>
{/if}
