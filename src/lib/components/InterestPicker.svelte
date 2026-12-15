<script lang="ts">
	import { INTERESTS } from '../../../convex/interests';

	let {
		selected = $bindable(),
	}: {
		selected: string[];
	} = $props();

	function toggle(interest: string) {
		if (selected.includes(interest)) {
			selected = selected.filter((item) => item !== interest);
		} else {
			selected = [...selected, interest];
		}
	}
</script>

<div class="flex flex-wrap gap-2">
	{#each INTERESTS as interest (interest)}
		<button
			type="button"
			class="rounded-full px-3 py-1.5 text-sm {selected.includes(interest)
				? 'bg-pine text-paper'
				: 'bg-white text-ink shadow-[inset_0_0_0_1px_var(--color-line)]'}"
			aria-pressed={selected.includes(interest)}
			onclick={() => toggle(interest)}
		>
			{interest}
		</button>
	{/each}
</div>
