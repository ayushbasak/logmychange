<script lang="ts">
	import { appStore } from '$lib/store.svelte';
	import { ChevronDown } from 'lucide-svelte';

	let {
		selected = ['Me'],
		onToggle
	}: {
		selected: string[];
		onToggle: (person: string) => void;
	} = $props();

	let open = $state(false);
	let search = $state('');
	let container: HTMLDivElement | undefined = $state();
	let btn: HTMLButtonElement | undefined = $state();
	let menuStyle = $state('');

	const filtered = $derived(
		appStore.people.filter((p) => p.toLowerCase().includes(search.trim().toLowerCase()))
	);

	function toggleOpen() {
		open = !open;
		if (open && btn) {
			const r = btn.getBoundingClientRect();
			menuStyle = `top: ${r.bottom + 4}px; left: ${r.left}px;`;
		} else {
			search = '';
		}
	}

	function handleWindowClick(e: MouseEvent) {
		if (open && container && !container.contains(e.target as Node)) {
			open = false;
			search = '';
		}
	}
</script>

<svelte:window onclick={handleWindowClick} />

<div bind:this={container} class="relative">
	<button
		bind:this={btn}
		type="button"
		onclick={toggleOpen}
		class="w-full px-1.5 py-1 text-left flex items-center justify-between gap-1 rounded hover:bg-slate-100/70 focus:outline-none focus:ring-1 focus:ring-slate-900"
	>
		<div class="flex flex-wrap gap-1 truncate">
			{#if selected.length === 0}
				<span class="text-slate-400">Me</span>
			{:else}
				{#each selected as p}
					<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-medium">
						{p}
					</span>
				{/each}
			{/if}
		</div>
		<ChevronDown class="w-3 h-3 text-slate-400 shrink-0" />
	</button>

	{#if open}
		<div
			style={menuStyle}
			class="fixed z-50 w-48 bg-white border border-slate-200 rounded-md shadow-lg p-1.5 space-y-1"
		>
			<input
				type="text"
				bind:value={search}
				placeholder="Search people..."
				class="w-full px-2 py-1 text-xs border border-slate-200 rounded focus:outline-none focus:border-slate-900"
			/>
			<div class="max-h-40 overflow-y-auto space-y-0.5">
				{#each filtered as person}
					<label class="flex items-center gap-2 px-1.5 py-1 rounded hover:bg-slate-50 cursor-pointer text-xs">
						<input
							type="checkbox"
							checked={selected.includes(person)}
							onchange={() => onToggle(person)}
							class="rounded border-slate-300 text-slate-900 focus:ring-0"
						/>
						<span class="text-slate-800 truncate">{person}</span>
					</label>
				{/each}
				{#if filtered.length === 0}
					<div class="px-2 py-1 text-[11px] text-slate-400">No matches</div>
				{/if}
			</div>
		</div>
	{/if}
</div>
