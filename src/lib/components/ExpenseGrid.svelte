<script lang="ts">
	import { appStore } from '$lib/store.svelte';
	import { formatMoney, todayISO, nextDateFormat, formatDateCell, startColumnResize, type DateFormatMode } from '$lib/format';
	import type { Expense, ExpenseTemplate, SplitDoneStatus } from '$lib/types';
	import PeopleSelect from './PeopleSelect.svelte';
	import { ArrowUpDown, Plus, Trash2, Filter, X, BookmarkPlus, Zap } from 'lucide-svelte';

	// Filters
	let searchQuery = $state('');
	let filterCategory = $state<string>('');
	let filterTag = $state<string>('');
	let filterSplitDone = $state<string>('');
	let filterDateFrom = $state('');
	let filterDateTo = $state('');
	let sortAsc = $state(false);
	let showMobileAdd = $state(false);
	let savingTemplate = $state(false);
	let newTemplateName = $state('');
	let dateFormat = $state<DateFormatMode>('DD MMM');
	let colWidths = $state<number[]>([9, 7, 7, 13, 8, 4, 11, 12, 8, 12, 6, 3]);

	// Quick-add state
	let newDate = $state(todayISO());
	let newPayment = $state<string>('');
	let paymentInput: HTMLInputElement | undefined = $state();
	let newMyExp = $state<string>('');
	let newSplitPeople = $state<string[]>(['Me']);
	let newSplitDone = $state<SplitDoneStatus>('NONE');
	let newCategoryId = $state<string>('');
	let newSubcategoryId = $state<string>('');
	let newTagId = $state<string>('');
	let newNotes = $state('');
	let newLocation = $state('');

	const parentCategories = $derived(appStore.categories.filter((c) => !c.parent_id));
	function subcategoriesFor(parentId: string | null) {
		if (!parentId) return [];
		return appStore.categories.filter((c) => c.parent_id === parentId);
	}

	const filteredExpenses = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		let list = appStore.expenses.filter((e) => {
			if (filterCategory && e.category_id !== filterCategory) return false;
			if (filterTag && !e.tag_ids.includes(filterTag)) return false;
			if (filterSplitDone && e.split_done !== filterSplitDone) return false;
			if (filterDateFrom && e.date < filterDateFrom) return false;
			if (filterDateTo && e.date > filterDateTo) return false;
			if (q) {
				const hay = `${e.notes} ${e.location} ${e.split_people.join(' ')}`.toLowerCase();
				if (!hay.includes(q)) return false;
			}
			return true;
		});
		if (sortAsc) {
			list = [...list].sort((a, b) => a.date.localeCompare(b.date));
		}
		return list;
	});

	const totalPayment = $derived(filteredExpenses.reduce((s, e) => s + e.payment, 0));
	const totalMyExp = $derived(filteredExpenses.reduce((s, e) => s + e.my_exp, 0));

	function toggleNewPerson(person: string) {
		if (newSplitPeople.includes(person)) {
			if (newSplitPeople.length === 1) return; // keep at least 1
			newSplitPeople = newSplitPeople.filter((p) => p !== person);
		} else {
			newSplitPeople = [...newSplitPeople, person];
		}
		handleNewPaymentInput();
	}

	function handleNewPaymentInput() {
		const pay = parseFloat(newPayment);
		if (isNaN(pay)) return;
		const count = Math.max(1, newSplitPeople.length);
		newMyExp = (pay / count).toFixed(2).replace(/\.00$/, '');
	}

	async function addExpense(e?: Event) {
		e?.preventDefault();
		const pay = parseFloat(newPayment) || 0;
		const count = Math.max(1, newSplitPeople.length);
		const myExp = newMyExp !== '' ? parseFloat(newMyExp) || 0 : pay / count;

		await appStore.saveExpense({
			date: newDate || todayISO(),
			payment: pay,
			my_exp: myExp,
			paid_by: 'Me',
			split_people: [...newSplitPeople],
			split_count: count,
			split_done: count > 1 && newSplitDone === 'NONE' ? 'PENDING' : newSplitDone,
			category_id: newCategoryId || null,
			subcategory_id: newSubcategoryId || null,
			tag_ids: newTagId ? [newTagId] : [],
			notes: newNotes.trim(),
			location: newLocation.trim()
		});

		newPayment = '';
		newMyExp = '';
		newSplitPeople = ['Me'];
		newSplitDone = 'NONE';
		newNotes = '';
		newLocation = '';
		showMobileAdd = false;
		paymentInput?.focus();
	}

	function saveCurrentAsTemplate(e?: Event) {
		e?.preventDefault();
		if (!newTemplateName.trim()) return;
		const pay = parseFloat(newPayment) || 0;
		const count = Math.max(1, newSplitPeople.length);
		const myExp = newMyExp !== '' ? parseFloat(newMyExp) || 0 : pay / count;
		appStore.addTemplate({
			name: newTemplateName.trim(),
			payment: pay,
			my_exp: myExp,
			split_people: [...newSplitPeople],
			split_done: newSplitDone,
			category_id: newCategoryId || null,
			subcategory_id: newSubcategoryId || null,
			tag_ids: newTagId ? [newTagId] : [],
			notes: newNotes.trim(),
			location: newLocation.trim()
		});
		newTemplateName = '';
		savingTemplate = false;
	}

	function applyTemplate(tpl: ExpenseTemplate) {
		newPayment = tpl.payment ? tpl.payment.toFixed(2) : '';
		newMyExp = tpl.my_exp ? tpl.my_exp.toFixed(2) : '';
		newSplitPeople = tpl.split_people.length > 0 ? [...tpl.split_people] : ['Me'];
		newSplitDone = tpl.split_done;
		newCategoryId = tpl.category_id ?? '';
		newSubcategoryId = tpl.subcategory_id ?? '';
		newTagId = tpl.tag_ids[0] ?? '';
		newNotes = tpl.notes;
		newLocation = tpl.location;
		paymentInput?.focus();
	}

	async function toggleRowPerson(exp: Expense, person: string) {
		let next = exp.split_people.includes(person)
			? exp.split_people.filter((p) => p !== person)
			: [...exp.split_people, person];
		if (next.length === 0) next = ['Me'];
		const count = next.length;
		const my_exp = Number((exp.payment / count).toFixed(2));
		await updateCell(exp, { split_people: next, split_count: count, my_exp });
	}

	async function updateCell(exp: Expense, patch: Partial<Expense>) {
		const updated: Expense = { ...exp, ...patch };
		if (patch.payment !== undefined) updated.payment = Number(patch.payment.toFixed(2));
		if (patch.my_exp !== undefined) updated.my_exp = Number(patch.my_exp.toFixed(2));
		if (patch.split_people !== undefined) {
			updated.split_count = Math.max(1, patch.split_people.length);
		}
		await appStore.saveExpense(updated);
	}

	function categoryName(id: string | null) {
		return appStore.categories.find((c) => c.id === id)?.name ?? '—';
	}

	function clearFilters() {
		searchQuery = '';
		filterCategory = '';
		filterTag = '';
		filterSplitDone = '';
		filterDateFrom = '';
		filterDateTo = '';
	}

	const splitBadgeClass: Record<SplitDoneStatus, string> = {
		NONE: 'bg-slate-100 text-slate-500',
		PENDING: 'bg-amber-100 text-amber-800',
		TRUE: 'bg-emerald-100 text-emerald-800',
		SKIP: 'bg-red-100 text-red-800'
	};
</script>

<div class="space-y-3">
	<!-- Top Filter Bar -->
	<div class="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center gap-2 text-xs">
		<div class="flex items-center gap-1.5 text-slate-500 font-medium mr-1">
			<Filter class="w-3.5 h-3.5" /> Filters
		</div>
		<input
			type="text"
			bind:value={searchQuery}
			placeholder="Search notes, location, people..."
			class="px-2.5 py-1.5 border border-slate-200 rounded w-48 focus:outline-none focus:border-slate-900"
		/>
		<label class="flex items-center gap-1 text-slate-500">
			<span>From</span>
			<input
				type="date"
				bind:value={filterDateFrom}
				class="px-2 py-1.5 border border-slate-200 rounded focus:outline-none focus:border-slate-900 text-slate-800"
			/>
		</label>
		<label class="flex items-center gap-1 text-slate-500">
			<span>To</span>
			<input
				type="date"
				bind:value={filterDateTo}
				class="px-2 py-1.5 border border-slate-200 rounded focus:outline-none focus:border-slate-900 text-slate-800"
			/>
		</label>
		<select
			bind:value={filterCategory}
			class="px-2 py-1.5 border border-slate-200 rounded bg-white focus:outline-none focus:border-slate-900"
		>
			<option value="">All Categories</option>
			{#each parentCategories as cat}
				<option value={cat.id}>{cat.name}</option>
			{/each}
		</select>
		<select
			bind:value={filterTag}
			class="px-2 py-1.5 border border-slate-200 rounded bg-white focus:outline-none focus:border-slate-900"
		>
			<option value="">All Tags</option>
			{#each appStore.tags as tag}
				<option value={tag.id}>{tag.name}</option>
			{/each}
		</select>
		<select
			bind:value={filterSplitDone}
			class="px-2 py-1.5 border border-slate-200 rounded bg-white focus:outline-none focus:border-slate-900"
		>
			<option value="">All Splits</option>
			<option value="PENDING">PENDING</option>
			<option value="TRUE">TRUE</option>
			<option value="SKIP">SKIP</option>
			<option value="NONE">NONE</option>
		</select>

		{#if searchQuery || filterCategory || filterTag || filterSplitDone || filterDateFrom || filterDateTo}
			<button
				type="button"
				onclick={clearFilters}
				class="px-2 py-1.5 text-slate-600 hover:text-slate-900 flex items-center gap-1"
			>
				<X class="w-3.5 h-3.5" /> Clear
			</button>
		{/if}

		<div class="ml-auto flex items-center gap-4 tabular-nums font-medium text-slate-700">
			<span>Rows: {filteredExpenses.length}</span>
			<span>Paid: {formatMoney(totalPayment, appStore.currency)}</span>
			<span class="text-slate-900 font-semibold">My Exp: {formatMoney(totalMyExp, appStore.currency)}</span>
		</div>
	</div>

	<!-- Templates Bar -->
	<div class="flex flex-wrap items-center gap-1.5 text-xs">
		<span class="text-[11px] font-medium text-slate-400 mr-1 flex items-center gap-1">
			<Zap class="w-3 h-3" /> Templates:
		</span>
		{#each appStore.templates as tpl (tpl.id)}
			<span class="inline-flex items-center rounded border border-slate-200 bg-white overflow-hidden">
				<button
					type="button"
					onclick={() => applyTemplate(tpl)}
					class="px-2 py-1 font-medium text-slate-700 hover:bg-slate-50"
				>
					{tpl.name}
				</button>
				<button
					type="button"
					onclick={() => appStore.removeTemplate(tpl.id)}
					title="Remove template"
					class="px-1.5 py-1 text-slate-400 hover:text-red-600 border-l border-slate-200"
				>
					<X class="w-3 h-3" />
				</button>
			</span>
		{/each}
		{#if savingTemplate}
			<form onsubmit={saveCurrentAsTemplate} class="inline-flex items-center gap-1">
				<input
					type="text"
					bind:value={newTemplateName}
					placeholder="Template name..."
					class="px-2 py-1 border border-slate-300 rounded text-xs w-36 focus:outline-none focus:border-slate-900"
				/>
				<button type="submit" class="px-2 py-1 bg-slate-900 text-white rounded text-xs font-medium">Save</button>
				<button type="button" onclick={() => { savingTemplate = false; newTemplateName = ''; }} class="px-1.5 py-1 text-slate-400 hover:text-slate-700">
					<X class="w-3.5 h-3.5" />
				</button>
			</form>
		{:else}
			<button
				type="button"
				onclick={() => (savingTemplate = true)}
				class="px-2 py-1 rounded border border-dashed border-slate-300 text-slate-500 hover:text-slate-800 hover:border-slate-400 flex items-center gap-1 text-[11px]"
			>
				<BookmarkPlus class="w-3 h-3" /> Save current row
			</button>
		{/if}
	</div>

	<!-- Mobile Quick Add Button -->
	<div class="md:hidden">
		<button
			type="button"
			onclick={() => (showMobileAdd = !showMobileAdd)}
			class="w-full py-2.5 bg-slate-900 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-1.5"
		>
			<Plus class="w-4 h-4" /> {showMobileAdd ? 'Close' : 'Add Expense'}
		</button>
		{#if showMobileAdd}
			<form onsubmit={addExpense} class="mt-2 bg-white border border-slate-200 rounded-lg p-3 space-y-2.5 text-sm">
				<div class="grid grid-cols-2 gap-2">
					<input type="date" bind:value={newDate} required class="px-2.5 py-2 border border-slate-200 rounded" />
					<input
						type="number"
						step="0.01"
						bind:value={newPayment}
						oninput={handleNewPaymentInput}
						placeholder="Payment"
						required
						class="px-2.5 py-2 border border-slate-200 rounded tabular-nums"
					/>
				</div>
				<div class="grid grid-cols-2 gap-2">
					<input
						type="number"
						step="0.01"
						bind:value={newMyExp}
						placeholder="My Exp"
						class="px-2.5 py-2 border border-slate-200 rounded tabular-nums"
					/>
				<div class="flex flex-wrap gap-1.5">
					{#each appStore.people as person}
						<button
							type="button"
							onclick={() => toggleNewPerson(person)}
							class="px-2 py-1 rounded text-xs font-medium border {newSplitPeople.includes(person) ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}"
						>
							{person}
						</button>
					{/each}
				</div>
				</div>
				<div class="grid grid-cols-2 gap-2">
					<select bind:value={newCategoryId} class="px-2.5 py-2 border border-slate-200 rounded bg-white">
						<option value="">Category</option>
						{#each parentCategories as cat}
							<option value={cat.id}>{cat.name}</option>
						{/each}
					</select>
					<select bind:value={newSubcategoryId} class="px-2.5 py-2 border border-slate-200 rounded bg-white">
						<option value="">Subcategory</option>
						{#each subcategoriesFor(newCategoryId) as sub}
							<option value={sub.id}>{sub.name}</option>
						{/each}
					</select>
				</div>
				<input
					type="text"
					bind:value={newNotes}
					placeholder="Notes (e.g. Chicken Biryani)"
					class="w-full px-2.5 py-2 border border-slate-200 rounded"
				/>
				<button type="submit" class="w-full py-2 bg-slate-900 text-white rounded font-medium">Save Expense</button>
			</form>
		{/if}
	</div>

	<!-- Desktop Spreadsheet Grid -->
	<div class="hidden md:block bg-white border border-slate-200 rounded-lg overflow-x-auto">
		<table class="w-full table-fixed text-xs border-collapse">
			<colgroup>
				{#each colWidths as w}
					<col style="width: {w}%" />
				{/each}
			</colgroup>
			<thead>
				<tr class="bg-slate-900 text-white text-left font-medium select-none">
					<th class="relative px-2 py-2 border-r border-slate-700">
						<div class="flex items-center justify-between gap-1">
							<button type="button" onclick={() => (sortAsc = !sortAsc)} class="flex items-center gap-1 hover:text-slate-200">
								Date <ArrowUpDown class="w-3 h-3" />
							</button>
							<button type="button" onclick={() => (dateFormat = nextDateFormat(dateFormat))} title="Cycle date format" class="text-[10px] px-1 rounded bg-slate-800 text-slate-300 hover:text-white">
								{dateFormat}
							</button>
						</div>
						<div onmousedown={(e) => startColumnResize(colWidths, 0, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div>
					</th>
					<th class="relative px-2 py-2 border-r border-slate-700">Payment<div onmousedown={(e) => startColumnResize(colWidths, 1, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-2 py-2 border-r border-slate-700">My Exp<div onmousedown={(e) => startColumnResize(colWidths, 2, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-2 py-2 border-r border-slate-700">Split People<div onmousedown={(e) => startColumnResize(colWidths, 3, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-2 py-2 border-r border-slate-700">Split Done<div onmousedown={(e) => startColumnResize(colWidths, 4, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-2 py-2 border-r border-slate-700 text-center">Cnt<div onmousedown={(e) => startColumnResize(colWidths, 5, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-2 py-2 border-r border-slate-700">Category<div onmousedown={(e) => startColumnResize(colWidths, 6, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-2 py-2 border-r border-slate-700">Subcategory<div onmousedown={(e) => startColumnResize(colWidths, 7, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-2 py-2 border-r border-slate-700">Tag<div onmousedown={(e) => startColumnResize(colWidths, 8, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-2 py-2 border-r border-slate-700">Notes<div onmousedown={(e) => startColumnResize(colWidths, 9, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-2 py-2 border-r border-slate-700">Location<div onmousedown={(e) => startColumnResize(colWidths, 10, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="px-2 py-2"></th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-200">
				<!-- Quick-Add Row -->
				<tr class="bg-slate-50">
					<td class="p-1 border-r border-slate-200">
						<input type="date" bind:value={newDate} class="w-full px-1.5 py-1 bg-white border border-slate-200 rounded" />
					</td>
					<td class="p-1 border-r border-slate-200">
						<input
							bind:this={paymentInput}
							type="number"
							step="0.01"
							bind:value={newPayment}
							oninput={handleNewPaymentInput}
							placeholder="0.00"
							class="w-full px-1.5 py-1 bg-white border border-slate-200 rounded tabular-nums text-right"
						/>
					</td>
					<td class="p-1 border-r border-slate-200">
						<input
							type="number"
							step="0.01"
							bind:value={newMyExp}
							placeholder="0.00"
							class="w-full px-1.5 py-1 bg-white border border-slate-200 rounded tabular-nums text-right"
						/>
					</td>
					<td class="p-1 border-r border-slate-200">
						<PeopleSelect selected={newSplitPeople} onToggle={toggleNewPerson} />
					</td>
					<td class="p-1 border-r border-slate-200">
						<select bind:value={newSplitDone} class="w-full px-1 py-1 bg-white border border-slate-200 rounded">
							<option value="NONE">—</option>
							<option value="PENDING">PENDING</option>
							<option value="TRUE">TRUE</option>
							<option value="SKIP">SKIP</option>
						</select>
					</td>
					<td class="p-1 border-r border-slate-200 text-center text-slate-400 tabular-nums">
						{Math.max(1, newSplitPeople.length)}
					</td>
					<td class="p-1 border-r border-slate-200">
						<select
							bind:value={newCategoryId}
							onchange={() => (newSubcategoryId = '')}
							class="w-full px-1 py-1 bg-white border border-slate-200 rounded"
						>
							<option value="">Select...</option>
							{#each parentCategories as cat}
								<option value={cat.id}>{cat.name}</option>
							{/each}
						</select>
					</td>
					<td class="p-1 border-r border-slate-200">
						<select bind:value={newSubcategoryId} class="w-full px-1 py-1 bg-white border border-slate-200 rounded">
							<option value="">Select...</option>
							{#each subcategoriesFor(newCategoryId) as sub}
								<option value={sub.id}>{sub.name}</option>
							{/each}
						</select>
					</td>
					<td class="p-1 border-r border-slate-200">
						<select bind:value={newTagId} class="w-full px-1 py-1 bg-white border border-slate-200 rounded">
							<option value="">None</option>
							{#each appStore.tags as tag}
								<option value={tag.id}>{tag.name}</option>
							{/each}
						</select>
					</td>
					<td class="p-1 border-r border-slate-200">
						<input
							type="text"
							bind:value={newNotes}
							placeholder="Notes..."
							onkeydown={(e) => e.key === 'Enter' && addExpense()}
							class="w-full px-1.5 py-1 bg-white border border-slate-200 rounded"
						/>
					</td>
					<td class="p-1 border-r border-slate-200">
						<input
							type="text"
							bind:value={newLocation}
							placeholder="Location"
							onkeydown={(e) => e.key === 'Enter' && addExpense()}
							class="w-full px-1.5 py-1 bg-white border border-slate-200 rounded"
						/>
					</td>
					<td class="p-1 text-center">
						<button
							type="button"
							onclick={() => addExpense()}
							title="Add row"
							class="p-1 bg-slate-900 text-white rounded hover:bg-slate-800"
						>
							<Plus class="w-3.5 h-3.5" />
						</button>
					</td>
				</tr>

				<!-- Spacer between Quick-Add and Data Rows -->
				<tr class="h-3 bg-slate-100/80 dark:bg-slate-800/50">
					<td colspan="12"></td>
				</tr>

				<!-- Data Rows (Inline Editable) -->
				{#each filteredExpenses as exp (exp.id)}
					<tr class="hover:bg-slate-50/80">
						<td class="p-0.5 border-r border-slate-200 relative">
							<span class="block px-1.5 py-1 tabular-nums text-slate-700 pointer-events-none">{formatDateCell(exp.date, dateFormat)}</span>
							<input
								type="date"
								value={exp.date}
								onchange={(e) => updateCell(exp, { date: e.currentTarget.value })}
								class="opacity-0 focus:opacity-100 absolute inset-0 w-full h-full px-1.5 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 rounded cursor-pointer"
							/>
						</td>
						<td class="p-0.5 border-r border-slate-200">
							<input
								type="number"
								step="0.01"
								value={exp.payment.toFixed(2)}
								onchange={(e) => updateCell(exp, { payment: parseFloat(e.currentTarget.value) || 0 })}
								class="w-full px-1.5 py-1 bg-transparent text-right tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 rounded"
							/>
						</td>
						<td class="p-0.5 border-r border-slate-200">
							<input
								type="number"
								step="0.01"
								value={exp.my_exp.toFixed(2)}
								onchange={(e) => updateCell(exp, { my_exp: parseFloat(e.currentTarget.value) || 0 })}
								class="w-full px-1.5 py-1 bg-transparent text-right tabular-nums font-medium focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 rounded"
							/>
						</td>
						<td class="p-0.5 border-r border-slate-200">
							<PeopleSelect selected={exp.split_people} onToggle={(p) => toggleRowPerson(exp, p)} />
						</td>
						<td class="p-0.5 border-r border-slate-200">
							<select
								value={exp.split_done}
								onchange={(e) => updateCell(exp, { split_done: e.currentTarget.value as SplitDoneStatus })}
								class="w-full px-1 py-1 rounded font-medium {splitBadgeClass[exp.split_done]} focus:outline-none"
							>
								<option value="NONE">—</option>
								<option value="PENDING">PENDING</option>
								<option value="TRUE">TRUE</option>
								<option value="SKIP">SKIP</option>
							</select>
						</td>
						<td class="px-2 py-1 border-r border-slate-200 text-center tabular-nums text-slate-600">
							{exp.split_count}
						</td>
						<td class="p-0.5 border-r border-slate-200">
							<select
								value={exp.category_id ?? ''}
								onchange={(e) => updateCell(exp, { category_id: e.currentTarget.value || null, subcategory_id: null })}
								class="w-full px-1 py-1 bg-transparent focus:bg-white rounded"
							>
								<option value="">—</option>
								{#each parentCategories as cat}
									<option value={cat.id}>{cat.name}</option>
								{/each}
							</select>
						</td>
						<td class="p-0.5 border-r border-slate-200">
							<select
								value={exp.subcategory_id ?? ''}
								onchange={(e) => updateCell(exp, { subcategory_id: e.currentTarget.value || null })}
								class="w-full px-1 py-1 bg-transparent focus:bg-white rounded"
							>
								<option value="">—</option>
								{#each subcategoriesFor(exp.category_id) as sub}
									<option value={sub.id}>{sub.name}</option>
								{/each}
							</select>
						</td>
						<td class="p-0.5 border-r border-slate-200">
							<select
								value={exp.tag_ids[0] ?? ''}
								onchange={(e) => updateCell(exp, { tag_ids: e.currentTarget.value ? [e.currentTarget.value] : [] })}
								class="w-full px-1 py-1 bg-transparent focus:bg-white rounded"
							>
								<option value="">None</option>
								{#each appStore.tags as tag}
									<option value={tag.id}>{tag.name}</option>
								{/each}
							</select>
						</td>
						<td class="p-0.5 border-r border-slate-200">
							<input
								type="text"
								value={exp.notes}
								onchange={(e) => updateCell(exp, { notes: e.currentTarget.value })}
								class="w-full px-1.5 py-1 bg-transparent focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 rounded"
							/>
						</td>
						<td class="p-0.5 border-r border-slate-200">
							<input
								type="text"
								value={exp.location}
								onchange={(e) => updateCell(exp, { location: e.currentTarget.value })}
								class="w-full px-1.5 py-1 bg-transparent focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-900 rounded"
							/>
						</td>
						<td class="p-0.5 text-center">
							<button
								type="button"
								onclick={() => appStore.deleteExpense(exp.id)}
								title="Delete"
								class="p-1 text-slate-400 hover:text-red-600"
							>
								<Trash2 class="w-3.5 h-3.5" />
							</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<!-- Mobile Card View -->
	<div class="md:hidden space-y-2">
		{#each filteredExpenses as exp (exp.id)}
			<div class="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
				<div class="flex items-center justify-between">
					<span class="text-xs text-slate-500 tabular-nums">{exp.date}</span>
					<span class="text-sm font-semibold tabular-nums text-slate-900">
						{formatMoney(exp.my_exp, appStore.currency)}
					</span>
				</div>
				<div class="flex items-center justify-between text-xs">
					<span class="font-medium text-slate-800">{exp.notes || 'No notes'}</span>
					<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
						{categoryName(exp.category_id)}
					</span>
				</div>
				{#if exp.split_count > 1}
					<div class="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
						<span>Paid {formatMoney(exp.payment, appStore.currency)} · {exp.split_people.join(', ')}</span>
						<span class="px-1.5 py-0.5 rounded font-medium {splitBadgeClass[exp.split_done]}">{exp.split_done}</span>
					</div>
				{/if}
			</div>
		{/each}
	</div>
</div>
