<script lang="ts">
	import { suggestionsFor } from '../../../convex/interests';
	import { displayName } from '#lib/format.ts';

	let {
		assignment,
		budgetLabel,
	}: {
		assignment: {
			name: string | null;
			wishlist: string | null;
			interests: string[];
			customInterests: string | null;
		};
		budgetLabel: string | null;
	} = $props();

	const groups = $derived(suggestionsFor(assignment.interests));
</script>

<section class="card border-pine/30 bg-pine text-paper">
	<p class="text-sm tracking-wide text-paper/75 uppercase">You're buying for</p>
	<h2 class="font-display mt-1 text-4xl leading-none">{displayName(assignment.name)}</h2>
	{#if budgetLabel}
		<p class="mt-3 text-sm text-paper/80">Aim for about {budgetLabel}.</p>
	{/if}
	{#if assignment.wishlist}
		<div class="mt-4 rounded-2xl bg-paper/10 p-3 text-sm leading-relaxed whitespace-pre-wrap">
			{assignment.wishlist}
		</div>
	{:else}
		<p class="mt-4 text-sm text-paper/80">They haven't written a wishlist yet.</p>
	{/if}
	{#if assignment.customInterests}
		<p class="mt-3 text-sm text-paper/90">They also said: {assignment.customInterests}</p>
	{/if}
	{#if groups.length > 0}
		<div class="mt-4 space-y-3">
			{#each groups as group (group.tag)}
				<div>
					<p class="text-xs tracking-wide text-paper/70 uppercase">{group.tag}</p>
					<ul class="mt-1 flex flex-wrap gap-1.5">
						{#each group.ideas as idea (idea)}
							<li class="rounded-full bg-paper/15 px-2.5 py-1 text-xs">{idea}</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	{/if}
</section>
