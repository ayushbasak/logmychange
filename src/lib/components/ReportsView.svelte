<script lang="ts">
	import { appStore } from '$lib/store.svelte';
	import { formatMoney, formatCompactNumber, todayISO } from '$lib/format';
	import { Plus, Trash2 } from 'lucide-svelte';

	const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	const currentYear = new Date().getFullYear();

	let viewMode = $state<'monthly' | 'yearly'>('monthly');
	let categoryChartMode = $state<'bars' | 'pie'>('bars');
	let selectedYear = $state(currentYear);
	let hiddenTrendCats = $state<string[]>([]);

	function toggleTrendCat(name: string) {
		hiddenTrendCats = hiddenTrendCats.includes(name)
			? hiddenTrendCats.filter((n) => n !== name)
			: [...hiddenTrendCats, name];
	}

	const PIE_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#ec4899', '#14b8a6', '#6366f1'];
	let selectedMonth = $state(new Date().getMonth()); // 0-11

	// Income quick-add
	let incDate = $state(todayISO());
	let incSource = $state('Salary');
	let incAmount = $state('');

	const parentCategories = $derived(appStore.categories.filter((c) => !c.parent_id));

	const monthPrefix = $derived(`${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`);

	const monthExpenses = $derived(appStore.expenses.filter((e) => e.date.startsWith(monthPrefix)));
	const monthIncomes = $derived(appStore.incomes.filter((i) => i.date.startsWith(monthPrefix)));
	const monthInvestments = $derived(appStore.investments.filter((i) => i.date.startsWith(monthPrefix)));

	const mIncome = $derived(monthIncomes.reduce((s, i) => s + i.amount, 0));
	const mExpense = $derived(monthExpenses.reduce((s, e) => s + e.my_exp, 0));
	const mSavings = $derived(mIncome - mExpense);
	const mSavingsRate = $derived(mIncome > 0 ? (mSavings / mIncome) * 100 : 0);
	const mInvested = $derived(
		monthInvestments.reduce((s, i) => s + (i.action === 'SELL' ? -i.total_amount : i.total_amount), 0)
	);
	const mUnallocated = $derived(mSavings - mInvested);

	const monthByCategory = $derived.by(() => {
		const map = new Map<string, number>();
		for (const e of monthExpenses) {
			const key = e.category_id ?? 'uncategorized';
			map.set(key, (map.get(key) ?? 0) + e.my_exp);
		}
		return Array.from(map.entries())
			.map(([id, total]) => ({
				id,
				name: id === 'uncategorized' ? 'Uncategorized' : (appStore.categories.find((c) => c.id === id)?.name ?? 'Unknown'),
				total
			}))
			.sort((a, b) => b.total - a.total);
	});

	const monthDaily = $derived.by(() => {
		const map = new Map<string, number>();
		for (const e of monthExpenses) {
			map.set(e.date, (map.get(e.date) ?? 0) + e.my_exp);
		}
		return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
	});

	// Yearly matrix
	const yearlyMatrix = $derived.by(() => {
		const yearStr = String(selectedYear);
		const yearExp = appStore.expenses.filter((e) => e.date.startsWith(yearStr));
		const yearInc = appStore.incomes.filter((i) => i.date.startsWith(yearStr));
		const yearInv = appStore.investments.filter((i) => i.date.startsWith(yearStr));

		const rows = parentCategories.map((cat) => {
			const months = Array(12).fill(0);
			for (const e of yearExp) {
				if (e.category_id === cat.id) {
					const m = parseInt(e.date.slice(5, 7), 10) - 1;
					if (m >= 0 && m < 12) months[m] += e.my_exp;
				}
			}
			const total = months.reduce((a, b) => a + b, 0);
			return { name: cat.name, months, total, avg: total / 12 };
		});

		const expTotals = Array(12).fill(0);
		for (const e of yearExp) {
			const m = parseInt(e.date.slice(5, 7), 10) - 1;
			if (m >= 0 && m < 12) expTotals[m] += e.my_exp;
		}
		const incTotals = Array(12).fill(0);
		for (const i of yearInc) {
			const m = parseInt(i.date.slice(5, 7), 10) - 1;
			if (m >= 0 && m < 12) incTotals[m] += i.amount;
		}
		const invTotals = Array(12).fill(0);
		for (const i of yearInv) {
			const m = parseInt(i.date.slice(5, 7), 10) - 1;
			if (m >= 0 && m < 12) invTotals[m] += i.action === 'SELL' ? -i.total_amount : i.total_amount;
		}

		const totalExp = expTotals.reduce((a, b) => a + b, 0);
		const totalInc = incTotals.reduce((a, b) => a + b, 0);
		const totalInv = invTotals.reduce((a, b) => a + b, 0);

		return {
			rows,
			expTotals,
			totalExp,
			incTotals,
			totalInc,
			invTotals,
			totalInv
		};
	});

	async function addIncome(e: Event) {
		e.preventDefault();
		const amt = parseFloat(incAmount);
		if (isNaN(amt) || amt === 0) return;
		await appStore.saveIncome({
			date: incDate,
			source: incSource.trim() || 'Salary',
			amount: amt,
			notes: ''
		});
		incAmount = '';
	}
</script>

<div class="space-y-4">
	<!-- Controls -->
	<div class="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center gap-3 text-xs">
		<div class="inline-flex rounded border border-slate-200 overflow-hidden">
			<button
				type="button"
				onclick={() => (viewMode = 'monthly')}
				class="px-3 py-1.5 font-medium {viewMode === 'monthly' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'}"
			>
				Monthly
			</button>
			<button
				type="button"
				onclick={() => (viewMode = 'yearly')}
				class="px-3 py-1.5 font-medium {viewMode === 'yearly' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'}"
			>
				Yearly
			</button>
		</div>

		<select bind:value={selectedYear} class="px-2.5 py-1.5 border border-slate-200 rounded bg-white">
			{#each [currentYear - 2, currentYear - 1, currentYear, currentYear + 1] as yr}
				<option value={yr}>{yr}</option>
			{/each}
		</select>

		{#if viewMode === 'monthly'}
			<select bind:value={selectedMonth} class="px-2.5 py-1.5 border border-slate-200 rounded bg-white">
				{#each MONTHS as m, idx}
					<option value={idx}>{m}</option>
				{/each}
			</select>
		{/if}
	</div>

	{#if viewMode === 'monthly'}
		<!-- KPI Cards -->
		<div class="grid grid-cols-2 md:grid-cols-5 gap-3">
			<div class="bg-white border border-slate-200 rounded-lg p-3">
				<div class="text-[11px] text-slate-500 uppercase font-medium">Income</div>
				<div class="text-lg font-semibold tabular-nums text-slate-900 mt-0.5">{formatMoney(mIncome, appStore.currency)}</div>
			</div>
			<div class="bg-white border border-slate-200 rounded-lg p-3">
				<div class="text-[11px] text-slate-500 uppercase font-medium">Actual Exp</div>
				<div class="text-lg font-semibold tabular-nums text-slate-900 mt-0.5">{formatMoney(mExpense, appStore.currency)}</div>
			</div>
			<div class="bg-white border border-slate-200 rounded-lg p-3">
				<div class="text-[11px] text-slate-500 uppercase font-medium">Net Savings</div>
				<div class="text-lg font-semibold tabular-nums {mSavings >= 0 ? 'text-emerald-700' : 'text-red-600'} mt-0.5">
					{formatMoney(mSavings, appStore.currency)}
				</div>
				<div class="text-[11px] text-slate-500 tabular-nums">{mSavingsRate.toFixed(1)}% rate</div>
			</div>
			<div class="bg-white border border-slate-200 rounded-lg p-3">
				<div class="text-[11px] text-slate-500 uppercase font-medium">Net Invested</div>
				<div class="text-lg font-semibold tabular-nums text-slate-900 mt-0.5">{formatMoney(mInvested, appStore.currency)}</div>
			</div>
			<div class="bg-white border border-slate-200 rounded-lg p-3 col-span-2 md:col-span-1">
				<div class="text-[11px] text-slate-500 uppercase font-medium">Unallocated</div>
				<div class="text-lg font-semibold tabular-nums text-slate-900 mt-0.5">{formatMoney(mUnallocated, appStore.currency)}</div>
			</div>
		</div>

		<div class="grid md:grid-cols-3 gap-4">
			<!-- Category Breakdown -->
			<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
				<div class="flex items-center justify-between">
					<h3 class="text-xs font-semibold uppercase text-slate-500">By Category</h3>
					<div class="inline-flex rounded border border-slate-200 overflow-hidden text-[11px] font-medium">
						<button
							type="button"
							onclick={() => (categoryChartMode = 'bars')}
							class="px-2 py-0.5 {categoryChartMode === 'bars' ? 'bg-slate-900 text-white' : 'text-slate-600'}"
						>
							Bars
						</button>
						<button
							type="button"
							onclick={() => (categoryChartMode = 'pie')}
							class="px-2 py-0.5 {categoryChartMode === 'pie' ? 'bg-slate-900 text-white' : 'text-slate-600'}"
						>
							Pie
						</button>
					</div>
				</div>
				{#if monthByCategory.length === 0}
					<p class="text-xs text-slate-400">No expenses this month.</p>
				{:else if categoryChartMode === 'bars'}
					<div class="space-y-2.5">
						{#each monthByCategory as row}
							{@const pct = mExpense > 0 ? (row.total / mExpense) * 100 : 0}
							{@const budget = appStore.categories.find((c) => c.id === row.id)?.monthly_budget ?? null}
							{@const budgetPct = budget && budget > 0 ? (row.total / budget) * 100 : null}
							{@const barColor =
								budgetPct === null
									? 'bg-sky-500'
									: budgetPct > 100
										? 'bg-red-500'
										: budgetPct >= 80
											? 'bg-amber-500'
											: 'bg-emerald-500'}
							<div class="space-y-1 text-xs">
								<div class="flex justify-between">
									<span class="font-medium text-slate-800">{row.name}</span>
									<span class="tabular-nums text-slate-700">
										{#if budgetPct !== null && budget !== null}
											{formatMoney(row.total, appStore.currency)} / {formatMoney(budget, appStore.currency)} ({budgetPct.toFixed(0)}%)
										{:else}
											{formatMoney(row.total, appStore.currency)} ({pct.toFixed(1)}%)
										{/if}
									</span>
								</div>
								<div class="w-full h-1.5 bg-slate-100 rounded overflow-hidden">
									<div class="h-full {barColor}" style="width: {Math.min(100, budgetPct ?? pct)}%"></div>
								</div>
							</div>
						{/each}
					</div>
				{:else}
					{@const slices = monthByCategory.reduce(
						(acc, row, idx) => {
							const pct = mExpense > 0 ? (row.total / mExpense) * 100 : 0;
							const start = acc.offset;
							const catColor = appStore.categories.find((c) => c.id === row.id)?.color;
							const color = catColor && catColor !== '#334155' ? catColor : PIE_COLORS[idx % PIE_COLORS.length];
							acc.items.push({
								...row,
								pct,
								color,
								offset: start
							});
							acc.offset += pct;
							return acc;
						},
						{ offset: 0, items: [] as Array<{ id: string; name: string; total: number; pct: number; color: string; offset: number }> }
					).items}
					<div class="flex flex-col items-center gap-3">
						<svg viewBox="0 0 42 42" class="w-40 h-40 -rotate-90">
							{#each slices as s}
								<circle
									cx="21"
									cy="21"
									r="15.915"
									fill="transparent"
									stroke={s.color}
									stroke-width="6"
									stroke-dasharray="{s.pct} {100 - s.pct}"
									stroke-dashoffset={-s.offset}
								/>
							{/each}
						</svg>
						<div class="w-full space-y-1.5 text-xs">
							{#each slices as s}
								<div class="flex items-center justify-between">
									<span class="flex items-center gap-1.5 font-medium text-slate-800">
										{#if s.id !== 'uncategorized'}
											<input
												type="color"
												value={s.color}
												onchange={(e) => appStore.updateCategoryColor(s.id, e.currentTarget.value)}
												title="Pick color"
												class="w-3.5 h-3.5 p-0 border-0 rounded-xs cursor-pointer bg-transparent shrink-0"
											/>
										{:else}
											<span class="w-3 h-3 rounded-xs shrink-0" style="background-color: {s.color}"></span>
										{/if}
										{s.name}
									</span>
									<span class="tabular-nums text-slate-600">
										{formatMoney(s.total, appStore.currency)} ({s.pct.toFixed(1)}%)
									</span>
								</div>
							{/each}
						</div>
					</div>
				{/if}
			</div>

			<!-- Income Log -->
			<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
				<h3 class="text-xs font-semibold uppercase text-slate-500">Income (All Months)</h3>
				<form onsubmit={addIncome} class="flex gap-1.5 text-xs">
					<input type="date" bind:value={incDate} class="px-2 py-1 border border-slate-200 rounded w-32" />
					<input type="text" bind:value={incSource} placeholder="Source" class="px-2 py-1 border border-slate-200 rounded w-24" />
					<input type="number" step="0.01" bind:value={incAmount} placeholder="Amount" required class="px-2 py-1 border border-slate-200 rounded w-24 tabular-nums" />
					<button type="submit" class="p-1.5 bg-slate-900 text-white rounded"><Plus class="w-3.5 h-3.5" /></button>
				</form>
				<div class="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
					{#each appStore.incomes as inc (inc.id)}
						<div class="py-1.5 flex items-center justify-between">
							<div>
								<span class="font-medium text-slate-800">{inc.source}</span>
								<span class="text-slate-400 ml-1.5 tabular-nums">{inc.date}</span>
							</div>
							<div class="flex items-center gap-2">
								<span class="tabular-nums font-medium">{formatMoney(inc.amount, appStore.currency)}</span>
								<button type="button" onclick={() => appStore.deleteIncome(inc.id)} class="text-slate-400 hover:text-red-600">
									<Trash2 class="w-3.5 h-3.5" />
								</button>
							</div>
						</div>
					{/each}
				</div>
			</div>

			<!-- Daily Sum -->
			<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
				<h3 class="text-xs font-semibold uppercase text-slate-500">Daily Spend</h3>
				<div class="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
					{#each monthDaily as [date, sum]}
						<div class="py-1.5 flex justify-between tabular-nums">
							<span class="text-slate-600">{date}</span>
							<span class="font-medium text-slate-900">{formatMoney(sum, appStore.currency)}</span>
						</div>
					{/each}
				</div>
			</div>
		</div>
	{:else}
		<!-- Yearly Matrix -->
		<div class="bg-white border border-slate-200 rounded-lg overflow-x-auto">
			<table class="w-full text-xs border-collapse tabular-nums">
				<thead>
					<tr class="bg-slate-900 text-white text-right">
						<th class="px-3 py-2 text-left">Category</th>
						{#each MONTHS as m}
							<th class="px-2 py-2">{m}</th>
						{/each}
						<th class="px-3 py-2">Total</th>
						<th class="px-3 py-2">Average</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-200 text-right">
					{#each yearlyMatrix.rows as row}
						<tr class="hover:bg-slate-50">
							<td class="px-3 py-2 text-left font-medium text-slate-900">{row.name}</td>
							{#each row.months as val}
								<td class="px-2 py-2 text-slate-700">{val > 0 ? formatCompactNumber(val, appStore.currency) : '—'}</td>
							{/each}
							<td class="px-3 py-2 font-semibold text-slate-900">{formatCompactNumber(row.total, appStore.currency)}</td>
							<td class="px-3 py-2 text-slate-500">{formatCompactNumber(row.avg, appStore.currency)}</td>
						</tr>
					{/each}
					<tr class="bg-slate-100 font-semibold">
						<td class="px-3 py-2 text-left">TOTAL EXP</td>
						{#each yearlyMatrix.expTotals as val}
							<td class="px-2 py-2">{formatCompactNumber(val, appStore.currency)}</td>
						{/each}
						<td class="px-3 py-2">{formatCompactNumber(yearlyMatrix.totalExp, appStore.currency)}</td>
						<td class="px-3 py-2">{formatCompactNumber(yearlyMatrix.totalExp / 12, appStore.currency)}</td>
					</tr>
					<tr class="bg-emerald-50/60 font-semibold text-emerald-900">
						<td class="px-3 py-2 text-left">INCOME</td>
						{#each yearlyMatrix.incTotals as val}
							<td class="px-2 py-2">{formatCompactNumber(val, appStore.currency)}</td>
						{/each}
						<td class="px-3 py-2">{formatCompactNumber(yearlyMatrix.totalInc, appStore.currency)}</td>
						<td class="px-3 py-2">{formatCompactNumber(yearlyMatrix.totalInc / 12, appStore.currency)}</td>
					</tr>
					<tr class="bg-slate-50 font-medium text-slate-700">
						<td class="px-3 py-2 text-left">NET INVESTED</td>
						{#each yearlyMatrix.invTotals as val}
							<td class="px-2 py-2">{formatCompactNumber(val, appStore.currency)}</td>
						{/each}
						<td class="px-3 py-2">{formatCompactNumber(yearlyMatrix.totalInv, appStore.currency)}</td>
						<td class="px-3 py-2">{formatCompactNumber(yearlyMatrix.totalInv / 12, appStore.currency)}</td>
					</tr>
				</tbody>
			</table>
		</div>

		<!-- Yearly Category Spend Line Chart -->
		{@const visibleRows = yearlyMatrix.rows.filter((r) => !hiddenTrendCats.includes(r.name))}
		{@const maxCatVal = Math.max(1, ...visibleRows.flatMap((r) => r.months))}
		<div class="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<h3 class="text-xs font-semibold uppercase text-slate-500">Category Spend Trend ({selectedYear})</h3>
				<div class="flex flex-wrap gap-1.5 text-[11px]">
					{#each yearlyMatrix.rows as row, idx}
						{@const active = !hiddenTrendCats.includes(row.name)}
						<button
							type="button"
							onclick={() => toggleTrendCat(row.name)}
							class="flex items-center gap-1.5 px-2 py-0.5 rounded border font-medium {active ? 'border-slate-300 text-slate-800 bg-white' : 'border-slate-200 text-slate-400 opacity-50'}"
						>
							<span class="w-2.5 h-2.5 rounded-xs" style="background-color: {PIE_COLORS[idx % PIE_COLORS.length]}"></span>
							{row.name}
						</button>
					{/each}
				</div>
			</div>
			<div class="w-full overflow-x-auto">
				<svg viewBox="0 0 720 220" class="w-full min-w-[540px] h-52">
					<!-- Horizontal grid lines -->
					{#each [0, 0.25, 0.5, 0.75, 1] as tick}
						{@const y = 185 - tick * 160}
						<line x1="48" y1={y} x2="700" y2={y} stroke="#e2e8f0" stroke-width="1" />
						<text x="42" y={y + 3} text-anchor="end" class="fill-slate-400 text-[9px] tabular-nums">
							{formatCompactNumber(maxCatVal * tick, appStore.currency)}
						</text>
					{/each}

					<!-- Month labels -->
					{#each MONTHS as m, i}
						{@const x = 58 + (i * 630) / 11}
						<text x={x} y="206" text-anchor="middle" class="fill-slate-500 text-[10px]">{m}</text>
					{/each}

					<!-- Category lines -->
					{#each yearlyMatrix.rows as row, idx}
						{#if !hiddenTrendCats.includes(row.name)}
							{@const color = PIE_COLORS[idx % PIE_COLORS.length]}
							{@const pts = row.months
								.map((v, i) => `${58 + (i * 630) / 11},${185 - (v / maxCatVal) * 160}`)
								.join(' ')}
							<polyline fill="none" stroke={color} stroke-width="2" points={pts} />
							{#each row.months as v, i}
								{@const cx = 58 + (i * 630) / 11}
								{@const cy = 185 - (v / maxCatVal) * 160}
								<circle {cx} {cy} r="3" fill={color}>
									<title>{row.name} ({MONTHS[i]}): {formatMoney(v, appStore.currency)}</title>
								</circle>
							{/each}
						{/if}
					{/each}
				</svg>
			</div>
		</div>
	{/if}
</div>
