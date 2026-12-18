<script lang="ts">
	import { onMount } from 'svelte';
	import { appStore } from '$lib/store.svelte';
	import AuthGate from '$lib/components/AuthGate.svelte';
	import ExpenseGrid from '$lib/components/ExpenseGrid.svelte';
	import ReportsView from '$lib/components/ReportsView.svelte';
	import InvestmentsView from '$lib/components/InvestmentsView.svelte';
	import SettingsView from '$lib/components/SettingsView.svelte';
	import { Table, BarChart3, TrendingUp, Settings, LogOut, RefreshCw, Sun, Moon, Monitor } from 'lucide-svelte';

	let activeTab = $state<'expenses' | 'reports' | 'investments' | 'settings'>('expenses');
	const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.1.0';

	function cycleTheme() {
		const order: Array<'system' | 'light' | 'dark'> = ['system', 'light', 'dark'];
		const next = order[(order.indexOf(appStore.theme) + 1) % order.length];
		appStore.setTheme(next);
	}

	onMount(() => {
		appStore.initSession();
	});
</script>

{#if appStore.loading}
	<div class="min-h-screen flex items-center justify-center bg-slate-50 text-xs text-slate-500">
		Loading vault...
	</div>
{:else if !appStore.isUnlocked}
	<AuthGate />
{:else}
	<div class="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
		<!-- Top Nav -->
		<header class="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20">
			<div class="max-w-[1400px] mx-auto px-3 md:px-6 h-12 flex items-center justify-between gap-4">
				<div class="flex items-center gap-6">
					<div class="flex items-center gap-2">
						<img src="/logo.jpg" alt="LogMyChange" class="w-6 h-6 rounded object-cover" />
						<span class="font-semibold text-sm tracking-tight text-slate-900 dark:text-slate-100">LogMyChange</span>
					</div>
					<nav class="flex items-center gap-1 text-xs font-medium">
						<button
							type="button"
							onclick={() => (activeTab = 'expenses')}
							class="px-2.5 py-1.5 rounded flex items-center gap-1.5 {activeTab === 'expenses' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}"
						>
							<Table class="w-3.5 h-3.5" /> <span class="hidden sm:inline">Expenses</span>
						</button>
						<button
							type="button"
							onclick={() => (activeTab = 'reports')}
							class="px-2.5 py-1.5 rounded flex items-center gap-1.5 {activeTab === 'reports' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}"
						>
							<BarChart3 class="w-3.5 h-3.5" /> <span class="hidden sm:inline">Reports</span>
						</button>
						<button
							type="button"
							onclick={() => (activeTab = 'investments')}
							class="px-2.5 py-1.5 rounded flex items-center gap-1.5 {activeTab === 'investments' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}"
						>
							<TrendingUp class="w-3.5 h-3.5" /> <span class="hidden sm:inline">Investments</span>
						</button>
						<button
							type="button"
							onclick={() => (activeTab = 'settings')}
							class="px-2.5 py-1.5 rounded flex items-center gap-1.5 {activeTab === 'settings' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}"
						>
							<Settings class="w-3.5 h-3.5" /> <span class="hidden sm:inline">Settings</span>
						</button>
					</nav>
				</div>

				<div class="flex items-center gap-2 text-xs">
					{#if appStore.syncing}
						<span class="text-slate-400 flex items-center gap-1"><RefreshCw class="w-3 h-3 animate-spin" /> Syncing</span>
					{/if}
					<button
						type="button"
						onclick={cycleTheme}
						title="Theme: {appStore.theme} (click to switch)"
						class="px-2 py-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1"
					>
						{#if appStore.theme === 'dark'}
							<Moon class="w-3.5 h-3.5" />
						{:else if appStore.theme === 'light'}
							<Sun class="w-3.5 h-3.5" />
						{:else}
							<Monitor class="w-3.5 h-3.5" />
						{/if}
						<span class="hidden sm:inline capitalize">{appStore.theme}</span>
					</button>
					<button
						type="button"
						onclick={() => appStore.signOut()}
						title="Lock & Sign out"
						class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white rounded hover:bg-slate-100 dark:hover:bg-slate-800"
					>
						<LogOut class="w-4 h-4" />
					</button>
				</div>
			</div>
		</header>

		<!-- Main Content -->
		<main class="flex-1 max-w-[1400px] w-full mx-auto p-3 md:p-6">
			{#if activeTab === 'expenses'}
				<ExpenseGrid />
			{:else if activeTab === 'reports'}
				<ReportsView />
			{:else if activeTab === 'investments'}
				<InvestmentsView />
			{:else}
				<SettingsView />
			{/if}
		</main>

		<footer class="border-t border-slate-200 dark:border-slate-800 py-2.5 px-3 md:px-6 text-[11px] text-slate-400 flex items-center justify-between max-w-[1400px] w-full mx-auto">
			<span>LogMyChange · Zero-Knowledge Personal Finance</span>
			<span class="tabular-nums font-mono">v{appVersion}</span>
		</footer>
	</div>
{/if}
