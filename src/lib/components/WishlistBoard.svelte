<script lang="ts">
	import { suggestionsFor } from '../../../convex/interests';
	import { displayName } from '#lib/format.ts';

	let {
		people,
	}: {
		people: {
			userId: string;
			name: string | null;
			interests: string[];
			customInterests: string | null;
			wishlist: string | null;
			hasBought: boolean;
			isYou: boolean;
		}[];
	} = $props();
</script>

<div class="space-y-3">
	{#each people as person (person.userId)}
		{@const groups = suggestionsFor(person.interests)}
		<article class="card">
			<div class="flex items-start justify-between gap-3">
				<div>
					<h3 class="font-display text-2xl leading-none">
						{person.isYou ? 'You' : displayName(person.name)}
					</h3>
					{#if person.hasBought}
						<p class="mt-1 text-xs font-medium text-pine">Gift purchased</p>
					{/if}
				</div>
			</div>
			{#if person.interests.length > 0}
				<ul class="mt-3 flex flex-wrap gap-1.5">
					{#each person.interests as interest (interest)}
						<li class="chip">{interest}</li>
					{/each}
				</ul>
			{/if}
			{#if person.customInterests}
				<p class="mt-3 text-sm text-muted">{person.customInterests}</p>
			{/if}
			{#if person.wishlist}
				<p class="mt-3 text-sm leading-relaxed whitespace-pre-wrap">{person.wishlist}</p>
			{:else}
				<p class="mt-3 text-sm text-muted">No wishlist yet.</p>
			{/if}
			{#if groups.length > 0}
				<details class="mt-3">
					<summary class="cursor-pointer text-sm font-medium text-pine">Gift ideas</summary>
					<div class="mt-2 space-y-2">
						{#each groups as group (group.tag)}
							<p class="text-xs text-muted">{group.tag}</p>
							<ul class="flex flex-wrap gap-1.5">
								{#each group.ideas as idea (idea)}
									<li class="chip">{idea}</li>
								{/each}
							</ul>
						{/each}
					</div>
				</details>
			{/if}
		</article>
	{/each}
</div>
