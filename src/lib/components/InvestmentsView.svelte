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
	let dateFormat = $state<'DD MMM' | 'DD/MM/YY' | 'YYYY-MM-DD'>('DD MMM');

	function cycleDateFormat() {
		const order: Array<'DD MMM' | 'DD/MM/YY' | 'YYYY-MM-DD'> = ['DD MMM', 'DD/MM/YY', 'YYYY-MM-DD'];
		dateFormat = order[(order.indexOf(dateFormat) + 1) % order.length];
	}

	const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	function formatDateCell(iso: string): string {
		if (!iso) return '';
		if (dateFormat === 'YYYY-MM-DD') return iso;
		const [y, m, d] = iso.split('-');
		if (!y || !m || !d) return iso;
		if (dateFormat === 'DD/MM/YY') return `${d}/${m}/${y.slice(2)}`;
		return `${d} ${MONTHS_SHORT[parseInt(m, 10) - 1] ?? m}`;
	}

	let colWidths = $state<number[]>([12, 8, 9, 25, 14, 10, 18, 4]);
	function startResize(idx: number, e: MouseEvent) {
		e.preventDefault();
		const startX = e.clientX;
		const table = (e.currentTarget as HTMLElement).closest('table');
		const totalPx = table?.getBoundingClientRect().width || 1200;
		const startW = colWidths[idx];
		const nextW = colWidths[idx + 1];
		if (nextW === undefined) return;
		function onMove(ev: MouseEvent) {
			const deltaPct = ((ev.clientX - startX) / totalPx) * 100;
			const clamped = Math.max(4 - startW, Math.min(nextW - 4, deltaPct));
			colWidths[idx] = Number((startW + clamped).toFixed(2));
			colWidths[idx + 1] = Number((nextW - clamped).toFixed(2));
		}
		function onUp() {
			window.removeEventListener('mousemove', onMove);
			window.removeEventListener('mouseup', onUp);
		}
		window.addEventListener('mousemove', onMove);
		window.addEventListener('mouseup', onUp);
	}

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
		<select bind:value={symbol} required class="px-2 py-1.5 border border-slate-200 rounded bg-white">
			<option value="">Fund / Symbol</option>
			{#each appStore.symbols as sym}
				<option value={sym}>{sym}</option>
			{/each}
		</select>
		<input type="number" step="0.01" bind:value={totalAmount} placeholder="Amount" required class="px-2 py-1.5 border border-slate-200 rounded tabular-nums" />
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
							<button type="button" onclick={cycleDateFormat} title="Cycle date format" class="text-[10px] px-1 rounded bg-slate-800 text-slate-300 hover:text-white">
								{dateFormat}
							</button>
						</div>
						<div onmousedown={(e) => startResize(0, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div>
					</th>
					<th class="relative px-3 py-2">Type<div onmousedown={(e) => startResize(1, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2">Action<div onmousedown={(e) => startResize(2, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2">Symbol / Fund<div onmousedown={(e) => startResize(3, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2 text-right">Amount<div onmousedown={(e) => startResize(4, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2 text-right">Units<div onmousedown={(e) => startResize(5, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="relative px-3 py-2">Notes<div onmousedown={(e) => startResize(6, e)} class="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-slate-500"></div></th>
					<th class="px-3 py-2"></th>
				</tr>
			</thead>
			<tbody class="divide-y divide-slate-200">
				{#each appStore.investments as inv (inv.id)}
					<tr class="hover:bg-slate-50">
						<td class="px-3 py-2 tabular-nums text-slate-600">{formatDateCell(inv.date)}</td>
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
