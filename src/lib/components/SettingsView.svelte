<script lang="ts">
	import { appStore } from '$lib/store.svelte';
	import { CURRENCIES } from '$lib/format';
	import { Plus, Trash2, Info, Pencil, Check, X, ChevronRight, ChevronDown, Download, Eye, EyeOff } from 'lucide-svelte';

	let newCatName = $state('');
	let newSubName = $state('');
	let newSubDesc = $state('');
	let selectedParentId = $state('');
	let newTagName = $state('');
	let newSymbolName = $state('');
	let newPersonName = $state('');

	let editingSubId = $state<string | null>(null);
	let editSubName = $state('');
	let editSubDesc = $state('');
	let expandedCatId = $state<string | null>(null);
	let deleteConfirm = $state('');
	let deleting = $state(false);
	let deleteErr = $state<string | null>(null);

	let currentPw = $state('');
	let newPw = $state('');
	let confirmNewPw = $state('');
	let showPw = $state(false);
	let changingPw = $state(false);
	let pwErr = $state<string | null>(null);
	let pwSuccess = $state(false);

	async function handleChangePassword(e: Event) {
		e.preventDefault();
		pwErr = null;
		pwSuccess = false;
		if (newPw !== confirmNewPw) {
			pwErr = 'New passwords do not match.';
			return;
		}
		changingPw = true;
		try {
			await appStore.changePassword(currentPw, newPw);
			currentPw = '';
			newPw = '';
			confirmNewPw = '';
			pwSuccess = true;
		} catch (err) {
			pwErr = err instanceof Error ? err.message : 'Failed to change password';
		} finally {
			changingPw = false;
		}
	}

	async function handleDeleteAccount() {
		if (deleteConfirm !== 'DELETE') return;
		deleting = true;
		deleteErr = null;
		try {
			await appStore.deleteAccount();
		} catch (e) {
			deleteErr = e instanceof Error ? e.message : 'Failed to delete account';
			deleting = false;
		}
	}

	function downloadFile(filename: string, content: string, mime: string) {
		const blob = new Blob([content], { type: mime });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
	}

	function exportExpensesCSV() {
		const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
		const catName = (id: string | null) => appStore.categories.find((c) => c.id === id)?.name ?? '';
		const tagNames = (ids: string[]) =>
			ids.map((id) => appStore.tags.find((t) => t.id === id)?.name ?? '').filter(Boolean).join('; ');

		const headers = ['Date', 'Payment', 'My Exp', 'Split People', 'Split Count', 'Split Done', 'Category', 'Subcategory', 'Tags', 'Notes', 'Location'];
		const rows = appStore.expenses.map((e) =>
			[
				e.date,
				e.payment,
				e.my_exp,
				e.split_people.join('; '),
				e.split_count,
				e.split_done,
				catName(e.category_id),
				catName(e.subcategory_id),
				tagNames(e.tag_ids),
				e.notes,
				e.location
			]
				.map(esc)
				.join(',')
		);
		const csv = [headers.join(','), ...rows].join('\n');
		downloadFile(`logmychange-expenses-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8;');
	}

	function exportFullJSON() {
		const backup = {
			exported_at: new Date().toISOString(),
			currency: appStore.currency,
			people: appStore.people,
			categories: appStore.categories,
			tags: appStore.tags,
			expenses: appStore.expenses,
			incomes: appStore.incomes,
			investments: appStore.investments
		};
		downloadFile(
			`logmychange-backup-${new Date().toISOString().slice(0, 10)}.json`,
			JSON.stringify(backup, null, 2),
			'application/json'
		);
	}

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
		await appStore.createCategory(newSubName, selectedParentId, '#334155', newSubDesc);
		newSubName = '';
		newSubDesc = '';
	}

	async function saveSubEdit(id: string) {
		if (!editSubName.trim()) return;
		await appStore.updateCategory(id, editSubName, editSubDesc);
		editingSubId = null;
	}

	async function addTag(e: Event) {
		e.preventDefault();
		if (!newTagName.trim()) return;
		await appStore.createTag(newTagName);
		newTagName = '';
	}

	function addSymbol(e: Event) {
		e.preventDefault();
		if (!newSymbolName.trim()) return;
		appStore.addSymbol(newSymbolName);
		newSymbolName = '';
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
			<form onsubmit={addSubcategory} class="space-y-2 text-xs">
				<div class="flex gap-2">
					<select bind:value={selectedParentId} required class="px-2 py-1.5 border border-slate-200 rounded bg-white">
						<option value="">Parent...</option>
						{#each parents as p}
							<option value={p.id}>{p.name}</option>
						{/each}
					</select>
					<input type="text" bind:value={newSubName} placeholder="Subcategory" class="flex-1 px-2.5 py-1.5 border border-slate-200 rounded" />
					<button type="submit" class="px-3 py-1.5 bg-slate-700 text-white rounded font-medium">Add</button>
				</div>
				<input
					type="text"
					bind:value={newSubDesc}
					placeholder="Optional info/note (e.g. Netflix, Spotify, Prime)"
					class="w-full px-2.5 py-1.5 border border-slate-200 rounded"
				/>
			</form>
		{/if}

		<div class="space-y-2 text-xs">
			{#each parents as p (p.id)}
				{@const subs = appStore.categories.filter((c) => c.parent_id === p.id)}
				{@const isOpen = expandedCatId === p.id}
				<div class="border border-slate-200 rounded p-2">
					<div class="flex items-center justify-between font-semibold text-slate-900">
						<button
							type="button"
							onclick={() => (expandedCatId = isOpen ? null : p.id)}
							class="flex items-center gap-1.5 text-left flex-1 hover:text-slate-600"
						>
							{#if isOpen}
								<ChevronDown class="w-3.5 h-3.5 text-slate-400" />
							{:else}
								<ChevronRight class="w-3.5 h-3.5 text-slate-400" />
							{/if}
							<span>{p.name}</span>
							<span class="text-[10px] font-normal text-slate-400">({subs.length})</span>
						</button>
						<button type="button" onclick={() => appStore.deleteCategory(p.id)} class="text-slate-400 hover:text-red-600">
							<Trash2 class="w-3.5 h-3.5" />
						</button>
					</div>
					{#if isOpen}
					<div class="mt-1.5 pl-3 space-y-1">
						<div class="flex items-center justify-between gap-2 pb-1.5 mb-1 border-b border-slate-100">
							<span class="text-[11px] text-slate-500">Monthly Budget</span>
							<input
								type="number"
								step="1"
								min="0"
								value={p.monthly_budget ?? ''}
								placeholder="No limit"
								onchange={(e) => {
									const v = parseFloat(e.currentTarget.value);
									appStore.updateCategoryBudget(p.id, isNaN(v) || v <= 0 ? null : v);
								}}
								class="w-24 px-1.5 py-0.5 text-right tabular-nums border border-slate-200 rounded text-[11px]"
							/>
						</div>
						{#each subs as sub (sub.id)}
							{#if editingSubId === sub.id}
								<div class="flex flex-col gap-1.5 py-1 bg-slate-50 dark:bg-slate-800/50 p-1.5 rounded">
									<div class="flex gap-1">
										<input type="text" bind:value={editSubName} class="flex-1 px-1.5 py-1 border border-slate-200 rounded text-xs" />
										<button type="button" onclick={() => saveSubEdit(sub.id)} class="p-1 text-emerald-600 hover:text-emerald-700" title="Save">
											<Check class="w-3.5 h-3.5" />
										</button>
										<button type="button" onclick={() => (editingSubId = null)} class="p-1 text-slate-400 hover:text-slate-600" title="Cancel">
											<X class="w-3.5 h-3.5" />
										</button>
									</div>
									<input type="text" bind:value={editSubDesc} placeholder="Optional info/note" class="w-full px-1.5 py-1 border border-slate-200 rounded text-xs" />
								</div>
							{:else}
								<div class="flex items-center justify-between text-slate-600">
									<span class="flex items-center gap-1.5">
										↳ {sub.name}
										{#if sub.description}
											<span class="relative group inline-flex items-center">
												<Info class="w-3 h-3 text-slate-400 group-hover:text-slate-700 cursor-pointer" />
												<span class="hidden group-hover:block absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-40 w-48 px-2 py-1.5 rounded bg-slate-900 text-white text-[11px] leading-snug shadow-lg pointer-events-none">
													{sub.description}
												</span>
											</span>
										{/if}
									</span>
									<div class="flex items-center gap-1.5">
										<button
											type="button"
											onclick={() => {
												editingSubId = sub.id;
												editSubName = sub.name;
												editSubDesc = sub.description ?? '';
											}}
											class="text-slate-400 hover:text-slate-700"
											title="Edit"
										>
											<Pencil class="w-3 h-3" />
										</button>
										<button type="button" onclick={() => appStore.deleteCategory(sub.id)} class="text-slate-400 hover:text-red-600" title="Delete">
											<Trash2 class="w-3 h-3" />
										</button>
									</div>
								</div>
							{/if}
						{/each}
					</div>
					{/if}
				</div>
			{/each}
		</div>
	</div>

	<!-- Split People, Tags & Symbols -->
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

		<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
			<h3 class="text-xs font-semibold uppercase text-slate-500">Funds / Stock Symbols</h3>
			<form onsubmit={addSymbol} class="flex gap-2 text-xs">
				<input type="text" bind:value={newSymbolName} placeholder="e.g. Nifty 50, Motilal Oswal" class="flex-1 px-2.5 py-1.5 border border-slate-200 rounded" />
				<button type="submit" class="px-3 py-1.5 bg-slate-900 text-white rounded font-medium flex items-center gap-1">
					<Plus class="w-3.5 h-3.5" /> Add
				</button>
			</form>
			<div class="flex flex-wrap gap-1.5">
				{#each appStore.symbols as sym}
					<span class="inline-flex items-center gap-1.5 px-2 py-1 bg-slate-100 text-slate-800 rounded text-xs">
						{sym}
						<button type="button" onclick={() => appStore.removeSymbol(sym)} class="text-slate-400 hover:text-red-600">
							<Trash2 class="w-3 h-3" />
						</button>
					</span>
				{/each}
			</div>
		</div>
	</div>

	<!-- Preferences, Export, Password & Delete -->
	<div class="space-y-4">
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

		<!-- Data Export -->
		<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
			<h3 class="text-xs font-semibold uppercase text-slate-500">Data Export</h3>
			<p class="text-xs text-slate-500">Download your decrypted data anytime.</p>
			<div class="flex gap-2 text-xs">
				<button
					type="button"
					onclick={exportExpensesCSV}
					class="flex-1 py-1.5 px-3 border border-slate-200 rounded font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5"
				>
					<Download class="w-3.5 h-3.5" /> Expenses CSV
				</button>
				<button
					type="button"
					onclick={exportFullJSON}
					class="flex-1 py-1.5 px-3 bg-slate-900 text-white rounded font-medium hover:bg-slate-800 flex items-center justify-center gap-1.5"
				>
					<Download class="w-3.5 h-3.5" /> Full JSON Backup
				</button>
			</div>
		</div>

		<!-- Change Password -->
		<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
			<h3 class="text-xs font-semibold uppercase text-slate-500">Change Password</h3>
			{#if pwErr}
				<div class="p-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded">{pwErr}</div>
			{/if}
			{#if pwSuccess}
				<div class="p-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded">Password updated.</div>
			{/if}
			<form onsubmit={handleChangePassword} class="space-y-2 text-xs">
				<div class="relative">
					<input
						type={showPw ? 'text' : 'password'}
						bind:value={currentPw}
						placeholder="Current password"
						required
						class="w-full px-2.5 py-1.5 pr-8 border border-slate-200 rounded"
					/>
					<button type="button" onclick={() => (showPw = !showPw)} class="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
						{#if showPw}<EyeOff class="w-3.5 h-3.5" />{:else}<Eye class="w-3.5 h-3.5" />{/if}
					</button>
				</div>
				<input
					type={showPw ? 'text' : 'password'}
					bind:value={newPw}
					placeholder="New password (min 6 chars)"
					minlength={6}
					required
					class="w-full px-2.5 py-1.5 border border-slate-200 rounded"
				/>
				<input
					type={showPw ? 'text' : 'password'}
					bind:value={confirmNewPw}
					placeholder="Re-enter new password"
					minlength={6}
					required
					class="w-full px-2.5 py-1.5 border border-slate-200 rounded"
				/>
				<button
					type="submit"
					disabled={changingPw}
					class="w-full py-1.5 px-3 bg-slate-900 text-white rounded font-medium hover:bg-slate-800 disabled:opacity-50"
				>
					{changingPw ? 'Updating...' : 'Update Password'}
				</button>
			</form>
		</div>

		<!-- Danger Zone -->
		<div class="bg-white border border-red-200 dark:border-red-900/60 rounded-lg p-4 space-y-3">
			<h3 class="text-xs font-semibold uppercase text-red-600">Danger Zone</h3>
			<p class="text-xs text-slate-500">
				Permanently delete your account and all encrypted data. This cannot be undone.
			</p>
			{#if deleteErr}
				<div class="p-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded">{deleteErr}</div>
			{/if}
			<div class="flex gap-2 text-xs">
				<input
					type="text"
					bind:value={deleteConfirm}
					placeholder='Type "DELETE" to confirm'
					class="flex-1 px-2.5 py-1.5 border border-slate-200 rounded"
				/>
				<button
					type="button"
					disabled={deleteConfirm !== 'DELETE' || deleting}
					onclick={handleDeleteAccount}
					class="px-3 py-1.5 bg-red-600 text-white rounded font-medium hover:bg-red-700 disabled:opacity-40"
				>
					{deleting ? 'Deleting...' : 'Delete Account'}
				</button>
			</div>
		</div>
	</div>
</div>
