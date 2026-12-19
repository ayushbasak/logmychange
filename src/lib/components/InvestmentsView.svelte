<script lang="ts">
	import { appStore } from '$lib/store.svelte';
	import { formatMoney, todayISO, nextDateFormat, formatDateCell, startColumnResize, type DateFormatMode } from '$lib/format';
	import type { AssetType, InvestmentAction, InvestmentTemplate } from '$lib/types';
	import { Plus, Trash2, Zap, BookmarkPlus, X, Filter } from 'lucide-svelte';

	let date = $state(todayISO());
	let assetType = $state<AssetType>('SIP');
	let filterSearch = $state('');
	let filterType = $state('');
	let filterAction = $state('');
	let filterSymbol = $state('');
	let filterDateFrom = $state('');
	let filterDateTo = $state('');
	let action = $state<InvestmentAction>('BUY');
	let symbol = $state('');
	let totalAmount = $state('');
	let units = $state('');
	let notes = $state('');
	let savingTemplate = $state(false);
	let newTemplateName = $state('');
	let amountInput: HTMLInputElement | undefined = $state();

	function saveCurrentAsTemplate(e?: Event) {
		e?.preventDefault();
		if (!newTemplateName.trim()) return;
		appStore.addInvestmentTemplate({
			name: newTemplateName.trim(),
			asset_type: assetType,
			action,
			symbol: symbol.trim(),
			total_amount: parseFloat(totalAmount) || 0,
			units: units !== '' ? parseFloat(units) : null,
			notes: notes.trim()
		});
		newTemplateName = '';
		savingTemplate = false;
	}

	function applyTemplate(tpl: InvestmentTemplate) {
		assetType = tpl.asset_type;
		action = tpl.action;
		symbol = tpl.symbol;
		totalAmount = tpl.total_amount ? tpl.total_amount.toFixed(2) : '';
		units = tpl.units !== null ? String(tpl.units) : '';
		notes = tpl.notes;
		amountInput?.focus();
	}
	let dateFormat = $state<DateFormatMode>('DD MMM');
	let colWidths = $state<number[]>([12, 8, 9, 25, 14, 10, 18, 4]);

	const filteredInvestments = $derived.by(() => {
		const q = filterSearch.trim().toLowerCase();
		return appStore.investments.filter((i) => {
			if (filterType && i.asset_type !== filterType) return false;
			if (filterAction && i.action !== filterAction) return false;
			if (filterSymbol && i.symbol !== filterSymbol) return false;
			if (filterDateFrom && i.date < filterDateFrom) return false;
			if (filterDateTo && i.date > filterDateTo) return false;
			if (q) {
				const hay = `${i.symbol} ${i.notes} ${i.total_amount}`.toLowerCase();
				if (!hay.includes(q)) return false;
			}
			return true;
		});
	});

	function clearFilters() {
		filterSearch = '';
		filterType = '';
		filterAction = '';
		filterSymbol = '';
		filterDateFrom = '';
		filterDateTo = '';
	}

	const totalBought = $derived(
		filteredInvestments.filter((i) => i.action === 'BUY').reduce((s, i) => s + i.total_amount, 0)
	);
	const totalSold = $derived(
		filteredInvestments.filter((i) => i.action === 'SELL').reduce((s, i) => s + i.total_amount, 0)
	);
	const netInvested = $derived(totalBought - totalSold);

	async function addInvestment(e: Event) {
		e.preventDefault();
		const amt = parseFloat(totalAmount);
		if (isNaN(amt) || amt <= 0) return;
		await appStore.saveInvestment({
			date,
			asset_type: assetType,
			action,
			symbol: symbol.trim(),
			total_amount: amt,
			units: units !== '' ? parseFloat(units) : null,
			notes: notes.trim()
		});
		symbol = '';
		totalAmount = '';
		units = '';
		notes = '';
	}
</script>

<div class="space-y-4">
	<!-- Filter Bar -->
	<div class="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center gap-2 text-xs">
		<div class="flex items-center gap-1.5 text-slate-500 font-medium mr-1">
			<Filter class="w-3.5 h-3.5" /> Filters
		</div>
		<input
			type="text"
			bind:value={filterSearch}
			placeholder="Search symbol, notes, amount..."
			class="px-2.5 py-1.5 border border-slate-200 rounded w-48 focus:outline-none focus:border-slate-900"
		/>
		<label class="flex items-center gap-1 text-slate-500">
			<span>From</span>
			<input type="date" bind:value={filterDateFrom} class="px-2 py-1.5 border border-slate-200 rounded text-slate-800" />
		</label>
		<label class="flex items-center gap-1 text-slate-500">
			<span>To</span>
			<input type="date" bind:value={filterDateTo} class="px-2 py-1.5 border border-slate-200 rounded text-slate-800" />
		</label>
		<select bind:value={filterType} class="px-2 py-1.5 border border-slate-200 rounded bg-white">
			<option value="">All Types</option>
			<option value="SIP">SIP</option>
			<option value="MF">MF</option>
			<option value="STOCK">STOCK</option>
			<option value="FD">FD</option>
			<option value="OTHER">OTHER</option>
		</select>
		<select bind:value={filterAction} class="px-2 py-1.5 border border-slate-200 rounded bg-white">
			<option value="">All Actions</option>
			<option value="BUY">BUY</option>
			<option value="SELL">SELL</option>
			<option value="DIVIDEND">DIVIDEND</option>
		</select>
		<select bind:value={filterSymbol} class="px-2 py-1.5 border border-slate-200 rounded bg-white">
			<option value="">All Symbols</option>
			{#each appStore.symbols as sym}
				<option value={sym}>{sym}</option>
			{/each}
		</select>
		{#if filterSearch || filterType || filterAction || filterSymbol || filterDateFrom || filterDateTo}
			<button type="button" onclick={clearFilters} class="px-2 py-1.5 text-slate-600 hover:text-slate-900 flex items-center gap-1">
				<X class="w-3.5 h-3.5" /> Clear
			</button>
		{/if}
		<div class="ml-auto tabular-nums font-medium text-slate-700">
			Rows: {filteredInvestments.length}
		</div>
	</div>

	<!-- Summary -->
	<div class="grid grid-cols-3 gap-3">
		<div class="bg-white border border-slate-200 rounded-lg p-3">
			<div class="text-[11px] text-slate-500 uppercase font-medium">Total Bought</div>
			<div class="text-lg font-semibold tabular-nums text-slate-900 mt-0.5">{formatMoney(totalBought, appStore.currency)}</div>
		</div>
		<div class="bg-white border border-slate-200 rounded-lg p-3">
			<div class="text-[11px] text-slate-500 uppercase font-medium">Total Sold</div>
			<div class="text-lg font-semibold tabular-nums text-slate-900 mt-0.5">{formatMoney(totalSold, appStore.currency)}</div>
		</div>
		<div class="bg-white border border-slate-200 rounded-lg p-3">
			<div class="text-[11px] text-slate-500 uppercase font-medium">Net Invested</div>
			<div class="text-lg font-semibold tabular-nums text-emerald-700 mt-0.5">{formatMoney(netInvested, appStore.currency)}</div>
		</div>
	</div>

	<!-- Templates Bar -->
	<div class="flex flex-wrap items-center gap-1.5 text-xs">
		<span class="text-[11px] font-medium text-slate-400 mr-1 flex items-center gap-1">
			<Zap class="w-3 h-3" /> Templates:
		</span>
		{#each appStore.investmentTemplates as tpl (tpl.id)}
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
					onclick={() => appStore.removeInvestmentTemplate(tpl.id)}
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

	<!-- Quick Add -->
	<form onsubmit={addInvestment} class="bg-white border border-slate-200 rounded-lg p-3 grid grid-cols-2 md:grid-cols-8 gap-2 text-xs">
		<input type="date" bind:value={date} required class="px-2 py-1.5 border border-slate-200 rounded" />
		<select bind:value={assetType} class="px-2 py-1.5 border border-slate-200 rounded bg-white">
			<option value="SIP">SIP</option>
			<option value="MF">MF</option>
			<option value="STOCK">STOCK</option>
			<option value="FD">FD</option>
			<option value="OTHER">OTHER</option>
		</select>
		<select bind:value={action} class="px-2 py-1.5 border border-slate-200 rounded bg-white">
			<option value="BUY">BUY</option>
			<option value="SELL">SELL</option>
			<option value="DIVIDEND">DIVIDEND</option>
		</select>
		<select bind:value={symbol} required class="px-2 py-1.5 border border-slate-200 rounded bg-white">
			<option value="">Fund / Symbol</option>
			{#each appStore.symbols as sym}
				<option value={sym}>{sym}</option>
			{/each}
		</select>
		<input bind:this={amountInput} type="number" step="0.01" bind:value={totalAmount} placeholder="Amount" required class="px-2 py-1.5 border border-slate-200 rounded tabular-nums" />
		<input type="number" step="0.0001" bind:value={units} placeholder="Units (opt)" class="px-2 py-1.5 border border-slate-200 rounded tabular-nums" />
		<input type="text" bind:value={notes} placeholder="Notes" class="px-2 py-1.5 border border-slate-200 rounded" />
		<button type="submit" class="px-3 py-1.5 bg-slate-900 text-white rounded font-medium flex items-center justify-center gap-1 hover:bg-slate-800">
			<Plus class="w-3.5 h-3.5" /> Log
		</button>
	</form>

	<!-- Ledger Table -->
	<div class="bg-white border border-slate-200 rounded-lg overflow-x-auto">
		<table class="w-full table-fixed text-xs border-collapse">
			<colgroup>
				{#each colWidths as w}
					<col style="width: {w}%" />
				{/each}
			</colgroup>
			<thead>
				<tr class="bg-slate-900 text-white text-left select-none">
					<th class="relative px-3 py-2">
						<div class="flex items-center justify-between gap-1">
							<span>Date</span>
							<button type="button" onclick={() => (dateFormat = nextDateFormat(dateFormat))} title="Cycle date format" class="text-[10px] px-1 rounded bg-slate-800 text-slate-300 hover:text-white">
								{dateFormat}
							</button>
						</div>
						<div onmousedown={(e) => startColumnResize(colWidths, 0, e, 4)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div>
					</th>
					<th class="relative px-3 py-2">Type<div onmousedown={(e) => startColumnResize(colWidths, 1, e, 4)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2">Action<div onmousedown={(e) => startColumnResize(colWidths, 2, e, 4)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2">Symbol / Fund<div onmousedown={(e) => startColumnResize(colWidths, 3, e, 4)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2 text-right">Amount<div onmousedown={(e) => startColumnResize(colWidths, 4, e, 4)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2 text-right">Units<div onmousedown={(e) => startColumnResize(colWidths, 5, e, 4)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2">Notes<div onmousedown={(e) => startColumnResize(colWidths, 6, e, 4)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="px-3 py-2"></th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-200">
				{#each filteredInvestments as inv (inv.id)}
					<tr class="hover:bg-slate-50">
						<td class="px-3 py-2 tabular-nums text-slate-600">{formatDateCell(inv.date, dateFormat)}</td>
						<td class="px-3 py-2 font-medium">{inv.asset_type}</td>
						<td class="px-3 py-2">
							<span class="px-1.5 py-0.5 rounded font-medium {inv.action === 'BUY' ? 'bg-emerald-100 text-emerald-800' : inv.action === 'SELL' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}">
								{inv.action}
							</span>
						</td>
						<td class="px-3 py-2 font-medium text-slate-900">{inv.symbol}</td>
						<td class="px-3 py-2 text-right tabular-nums font-semibold">{formatMoney(inv.total_amount, appStore.currency)}</td>
						<td class="px-3 py-2 text-right tabular-nums text-slate-500">{inv.units ?? '—'}</td>
						<td class="px-3 py-2 text-slate-600">{inv.notes}</td>
						<td class="px-3 py-2 text-center">
							<button type="button" onclick={() => appStore.deleteInvestment(inv.id)} class="text-slate-400 hover:text-red-600">
								<Trash2 class="w-3.5 h-3.5" />
							</button>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
