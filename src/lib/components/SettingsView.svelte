<script lang="ts">
	import { appStore } from '$lib/store.svelte';
	import { CURRENCIES } from '$lib/format';
	import { Plus, Trash2 } from 'lucide-svelte';

	let newCatName = $state('');
	let newSubName = $state('');
	let selectedParentId = $state('');
	let newTagName = $state('');
	let newPersonName = $state('');

	const parents = $derived(appStore.categories.filter((c) => !c.parent_id));

	async function addCategory(e: Event) {
		e.preventDefault();
		if (!newCatName.trim()) return;
		await appStore.createCategory(newCatName, null);
		newCatName = '';
	}

	async function addSubcategory(e: Event) {
		e.preventDefault();
		if (!newSubName.trim() || !selectedParentId) return;
		await appStore.createCategory(newSubName, selectedParentId);
		newSubName = '';
	}

	async function addTag(e: Event) {
		e.preventDefault();
		if (!newTagName.trim()) return;
		await appStore.createTag(newTagName);
		newTagName = '';
	}

	function addPerson(e: Event) {
		e.preventDefault();
		if (!newPersonName.trim()) return;
		appStore.addPerson(newPersonName);
		newPersonName = '';
	}
</script>

<div class="grid md:grid-cols-3 gap-4">
	<!-- Categories & Subcategories -->
	<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
		<h3 class="text-xs font-semibold uppercase text-slate-500">Categories &amp; Subcategories</h3>
		<form onsubmit={addCategory} class="flex gap-2 text-xs">
			<input type="text" bind:value={newCatName} placeholder="New Category (e.g. FOOD)" class="flex-1 px-2.5 py-1.5 border border-slate-200 rounded" />
			<button type="submit" class="px-3 py-1.5 bg-slate-900 text-white rounded font-medium flex items-center gap-1">
				<Plus class="w-3.5 h-3.5" /> Add
			</button>
		</form>

		{#if parents.length > 0}
			<form onsubmit={addSubcategory} class="flex gap-2 text-xs">
				<select bind:value={selectedParentId} required class="px-2 py-1.5 border border-slate-200 rounded bg-white">
					<option value="">Parent...</option>
					{#each parents as p}
						<option value={p.id}>{p.name}</option>
					{/each}
				</select>
				<input type="text" bind:value={newSubName} placeholder="Subcategory" class="flex-1 px-2.5 py-1.5 border border-slate-200 rounded" />
				<button type="submit" class="px-3 py-1.5 bg-slate-700 text-white rounded font-medium">Add</button>
			</form>
		{/if}

		<div class="space-y-2 text-xs">
			{#each parents as p (p.id)}
				<div class="border border-slate-200 rounded p-2">
					<div class="flex items-center justify-between font-semibold text-slate-900">
						<span>{p.name}</span>
						<button type="button" onclick={() => appStore.deleteCategory(p.id)} class="text-slate-400 hover:text-red-600">
							<Trash2 class="w-3.5 h-3.5" />
						</button>
					</div>
					<div class="mt-1.5 pl-3 space-y-1">
						{#each appStore.categories.filter((c) => c.parent_id === p.id) as sub (sub.id)}
							<div class="flex items-center justify-between text-slate-600">
								<span>↳ {sub.name}</span>
								<button type="button" onclick={() => appStore.deleteCategory(sub.id)} class="text-slate-400 hover:text-red-600">
									<Trash2 class="w-3 h-3" />
								</button>
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</div>

	<!-- Tags -->
	<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
		<h3 class="text-xs font-semibold uppercase text-slate-500">Tags</h3>
		<form onsubmit={addTag} class="flex gap-2 text-xs">
			<input type="text" bind:value={newTagName} placeholder="New Tag (e.g. Zomato)" class="flex-1 px-2.5 py-1.5 border border-slate-200 rounded" />
			<button type="submit" class="px-3 py-1.5 bg-slate-900 text-white rounded font-medium flex items-center gap-1">
				<Plus class="w-3.5 h-3.5" /> Add
			</button>
		</form>
		<div class="flex flex-wrap gap-1.5">
			{#each appStore.tags as tag (tag.id)}
				<span class="inline-flex items-center gap-1.5 px-2 py-1 bg-slate-100 text-slate-800 rounded text-xs">
					{tag.name}
					<button type="button" onclick={() => appStore.deleteTag(tag.id)} class="text-slate-400 hover:text-red-600">
						<Trash2 class="w-3 h-3" />
					</button>
				</span>
			{/each}
		</div>
	</div>

	<!-- Currency & Split People -->
	<div class="space-y-4">
		<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
			<h3 class="text-xs font-semibold uppercase text-slate-500">Split People</h3>
			<form onsubmit={addPerson} class="flex gap-2 text-xs">
				<input type="text" bind:value={newPersonName} placeholder="Add person (e.g. Vasu)" class="flex-1 px-2.5 py-1.5 border border-slate-200 rounded" />
				<button type="submit" class="px-3 py-1.5 bg-slate-900 text-white rounded font-medium flex items-center gap-1">
					<Plus class="w-3.5 h-3.5" /> Add
				</button>
			</form>
			<div class="flex flex-wrap gap-1.5">
				{#each appStore.people as person}
					<span class="inline-flex items-center gap-1.5 px-2 py-1 bg-slate-100 text-slate-800 rounded text-xs">
						{person}
						{#if person !== 'Me'}
							<button type="button" onclick={() => appStore.removePerson(person)} class="text-slate-400 hover:text-red-600">
								<Trash2 class="w-3 h-3" />
							</button>
						{/if}
					</span>
				{/each}
			</div>
		</div>

		<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
			<h3 class="text-xs font-semibold uppercase text-slate-500">Preferences</h3>
		<div class="space-y-1.5 text-xs">
			<label class="block font-medium text-slate-700" for="currency-sel">Display Currency</label>
			<select
				id="currency-sel"
				value={appStore.currency}
				onchange={(e) => appStore.updateCurrency(e.currentTarget.value)}
				class="w-full px-2.5 py-2 border border-slate-200 rounded bg-white"
			>
				{#each Object.entries(CURRENCIES) as [code, cfg]}
					<option value={code}>{cfg.label}</option>
				{/each}
			</select>
		</div>
		<div class="space-y-1.5 text-xs">
			<label class="block font-medium text-slate-700" for="theme-sel">Theme</label>
			<select
				id="theme-sel"
				value={appStore.theme}
				onchange={(e) => appStore.setTheme(e.currentTarget.value as 'system' | 'light' | 'dark')}
				class="w-full px-2.5 py-2 border border-slate-200 rounded bg-white"
			>
				<option value="system">System (Default)</option>
				<option value="light">Light</option>
				<option value="dark">Dark</option>
			</select>
		</div>
		</div>
	</div>
</div>
