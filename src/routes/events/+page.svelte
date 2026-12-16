<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { useAuth, useQuery } from 'convex-svelte';
	import { api } from '../../../convex/_generated/api';
	import { useConvexClient } from 'convex-svelte';
	import { actionError, eventTypeLabel, formatBudget, statusChipClass, statusLabel } from '#lib/format.ts';

	const auth = useAuth();
	const client = useConvexClient();
	const events = useQuery(api.events.listMine, () => (auth.isAuthenticated ? {} : 'skip'));

	let name = $state('');
	let type = $state<'secret_santa' | 'white_elephant'>('secret_santa');
	let year = $state(new Date().getFullYear());
	let budget = $state('');
	let pending = $state(false);
	let error = $state<string | null>(null);

	$effect(() => {
		if (!auth.isLoading && !auth.isAuthenticated) {
			void goto(resolve('/'));
		}
	});

	async function createEvent(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		pending = true;
		try {
			const trimmedBudget =
				budget === null || budget === undefined ? '' : String(budget).trim();
			const created = await client.mutation(api.events.create, {
				name,
				type,
				year: Number(year),
				budget: trimmedBudget === '' ? undefined : Number(trimmedBudget),
			});
			await goto(resolve('/events/[eventId]/admin', { eventId: created.eventId }));
		} catch (cause) {
			error = actionError(cause);
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Exchanges · Gift Exchange</title>
</svelte:head>

{#if auth.isLoading || events.isLoading}
	<p class="text-muted">Loading your exchanges…</p>
{:else}
	<div class="space-y-6">
		<section>
			<h1 class="font-display text-4xl">Your exchanges</h1>
			<p class="mt-2 text-muted">Events you organize or have joined.</p>
		</section>

		{#if events.error}
			<p class="alert" role="alert">{events.error.message}</p>
		{:else if events.data && events.data.length === 0}
			<p class="card text-sm text-muted">
				You are not in an exchange yet. Start one below, or open an invite from the organizer.
			</p>
		{:else if events.data}
			<ul class="space-y-3">
				{#each events.data as event (event.eventId)}
					<li>
						<a class="card block" href={resolve('/events/[eventId]', { eventId: event.eventId })}>
							<div class="flex items-start justify-between gap-3">
								<div>
									<p class="text-xs tracking-wide text-muted uppercase">
										{eventTypeLabel(event.type)} · {event.year}
									</p>
									<h2 class="font-display mt-1 text-3xl leading-none">{event.name}</h2>
								</div>
								<span class={statusChipClass(event.status)}>{statusLabel(event.status)}</span>
							</div>
							<p class="mt-3 text-sm text-muted">
								{event.isOrganizer ? 'You organize this' : 'You joined this'}
								{#if formatBudget(event.budget)}
									· {formatBudget(event.budget)}
								{/if}
								{#if event.hasBought}
									· Gift purchased
								{/if}
							</p>
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		<section class="card">
			<h2 class="font-display text-3xl">Start an exchange</h2>
			<form class="mt-4 space-y-4" onsubmit={createEvent}>
				<label class="field">
					<span>Name</span>
					<input class="input" required maxlength="80" bind:value={name} placeholder="Christmas 2026" />
				</label>
				<div class="grid gap-4 sm:grid-cols-3">
					<label class="field">
						<span>Type</span>
						<select class="select" bind:value={type}>
							<option value="secret_santa">Secret Santa</option>
							<option value="white_elephant">White Elephant</option>
						</select>
					</label>
					<label class="field">
						<span>Year</span>
						<input class="input" type="number" min="2000" max="2100" required bind:value={year} />
					</label>
					<label class="field">
						<span>Budget (optional)</span>
						<input class="input" type="number" min="0" max="10000" bind:value={budget} placeholder="50" />
					</label>
				</div>
				{#if error}
					<p class="alert" role="alert">{error}</p>
				{/if}
				<button class="btn btn-pine" type="submit" disabled={pending}>
					{pending ? 'Creating…' : 'Create exchange'}
				</button>
			</form>
		</section>
	</div>
{/if}
