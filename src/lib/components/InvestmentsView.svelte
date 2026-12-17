<script lang="ts">
	import { appStore } from '$lib/store.svelte';
	import { formatMoney, todayISO } from '$lib/format';
	import type { AssetType, InvestmentAction } from '$lib/types';
	import { Plus, Trash2 } from 'lucide-svelte';

	let date = $state(todayISO());
	let assetType = $state<AssetType>('SIP');
	let action = $state<InvestmentAction>('BUY');
	let symbol = $state('');
	let totalAmount = $state('');
	let units = $state('');
	let notes = $state('');

	const totalBought = $derived(
		appStore.investments.filter((i) => i.action === 'BUY').reduce((s, i) => s + i.total_amount, 0)
	);
	const totalSold = $derived(
		appStore.investments.filter((i) => i.action === 'SELL').reduce((s, i) => s + i.total_amount, 0)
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
		<input type="text" bind:value={symbol} placeholder="Fund / Symbol" required class="px-2 py-1.5 border border-slate-200 rounded" />
		<input type="number" step="0.01" bind:value={totalAmount} placeholder="Amount" required class="px-2 py-1.5 border border-slate-200 rounded tabular-nums" />
		<input type="number" step="0.0001" bind:value={units} placeholder="Units (opt)" class="px-2 py-1.5 border border-slate-200 rounded tabular-nums" />
		<input type="text" bind:value={notes} placeholder="Notes" class="px-2 py-1.5 border border-slate-200 rounded" />
		<button type="submit" class="px-3 py-1.5 bg-slate-900 text-white rounded font-medium flex items-center justify-center gap-1 hover:bg-slate-800">
			<Plus class="w-3.5 h-3.5" /> Log
		</button>
	</form>

	<!-- Ledger Table -->
	<div class="bg-white border border-slate-200 rounded-lg overflow-x-auto">
		<table class="w-full text-xs border-collapse">
			<thead>
				<tr class="bg-slate-900 text-white text-left">
					<th class="px-3 py-2">Date</th>
					<th class="px-3 py-2">Type</th>
					<th class="px-3 py-2">Action</th>
					<th class="px-3 py-2">Symbol / Fund</th>
					<th class="px-3 py-2 text-right">Amount</th>
					<th class="px-3 py-2 text-right">Units</th>
					<th class="px-3 py-2">Notes</th>
					<th class="px-3 py-2 w-10"></th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-200">
				{#each appStore.investments as inv (inv.id)}
					<tr class="hover:bg-slate-50">
						<td class="px-3 py-2 tabular-nums text-slate-600">{inv.date}</td>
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
