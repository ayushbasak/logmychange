<script lang="ts">
	import { appStore } from '$lib/store.svelte';
	import { isSupabaseConfigured, supabase } from '$lib/supabase';
	import { KeyRound, Lock, ShieldCheck, Copy, Check, Table, TrendingUp, Zap, Eye, EyeOff } from 'lucide-svelte';

	let mode = $state<'signin' | 'signup' | 'forgot'>('signin');
	let email = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let showPw = $state(false);
	let recoveryKeyInput = $state('');
	let newPassword = $state('');
	let confirmNewPassword = $state('');
	const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
	let otpSent = $state(false);

	let generatedRecoveryKey = $state<string | null>(null);
	let copied = $state(false);
	let busy = $state(false);
	let err = $state<string | null>(null);
	let info = $state<string | null>(null);

	async function handleSignIn(e: Event) {
		e.preventDefault();
		err = null;
		busy = true;
		try {
			const res = await appStore.signIn(email, password);
			if (res?.recoveryKey) {
				generatedRecoveryKey = res.recoveryKey;
			}
		} catch (e) {
			err = e instanceof Error ? e.message : 'Sign in failed';
		} finally {
			busy = false;
		}
	}

	async function handleSignUp(e: Event) {
		e.preventDefault();
		err = null;
		if (password !== confirmPassword) {
			err = 'Passwords do not match.';
			return;
		}
		busy = true;
		try {
			const res = await appStore.signUp(email, password);
			generatedRecoveryKey = res.recoveryKey;
			if (res.needsEmailConfirm) {
				info = 'Check your email to confirm your account, then sign in.';
			}
		} catch (e) {
			err = e instanceof Error ? e.message : 'Sign up failed';
		} finally {
			busy = false;
		}
	}

	async function handleUnlockPassword(e: Event) {
		e.preventDefault();
		err = null;
		busy = true;
		try {
			await appStore.unlockWithPassword(password);
		} catch {
			err = 'Incorrect password. Try again or use your Recovery Key.';
		} finally {
			busy = false;
		}
	}

	async function handleRecoveryUnlock(e: Event) {
		e.preventDefault();
		err = null;
		if (newPassword !== confirmNewPassword) {
			err = 'Passwords do not match.';
			return;
		}
		busy = true;
		try {
			await appStore.unlockAndRewrapWithRecoveryKey(recoveryKeyInput, newPassword);
		} catch {
			err = 'Invalid Recovery Key.';
		} finally {
			busy = false;
		}
	}

	async function handleSendOtp(e: Event) {
		e.preventDefault();
		err = null;
		busy = true;
		try {
			const { error } = await supabase.auth.signInWithOtp({ email });
			if (error) throw error;
			otpSent = true;
			info = 'Login link / OTP sent to your email. Once signed in, use your Recovery Key to unlock your vault.';
		} catch (e) {
			err = e instanceof Error ? e.message : 'Failed to send OTP';
		} finally {
			busy = false;
		}
	}

	async function copyRecovery() {
		if (!generatedRecoveryKey) return;
		await navigator.clipboard.writeText(generatedRecoveryKey);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}
</script>

<div class="min-h-screen grid grid-cols-1 lg:grid-cols-2">
	<!-- Left Half: Dark About Section -->
	<div class="min-h-screen bg-slate-900 text-slate-100 flex items-center justify-center px-6 py-10 lg:px-14">
		<div class="w-full max-w-lg space-y-6">
			<div class="space-y-3">
				<div class="flex items-center gap-3">
					<img src="/logo.jpg" alt="LogMyChange" class="w-10 h-10 rounded-lg object-cover border border-slate-700" />
					<span class="text-xl font-bold tracking-tight text-white">LogMyChange</span>
				</div>
				<div class="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-300">
					<Lock class="w-3 h-3" /> Client-Side AES-256-GCM
				</div>
				<h1 class="text-2xl sm:text-3xl font-bold tracking-tight text-white">
					Spreadsheet-speed personal finance.<br />Zero-knowledge by design.
				</h1>
				<p class="text-sm text-slate-400 leading-relaxed">
					LogMyChange combines the speed of an Excel ledger with end-to-end encryption—so you own your numbers, splits, and investments completely.
				</p>
			</div>

			<div class="grid sm:grid-cols-2 gap-3.5">
				<div class="p-3.5 rounded-lg bg-slate-800/70 border border-slate-700/80 space-y-1">
					<div class="flex items-center gap-2 text-xs font-semibold text-white">
						<ShieldCheck class="w-4 h-4 text-emerald-400" /> Zero-Knowledge Vault
					</div>
					<p class="text-xs text-slate-400 leading-relaxed">
						Amounts, notes, and investments are encrypted in your browser before hitting the database.
					</p>
				</div>
				<div class="p-3.5 rounded-lg bg-slate-800/70 border border-slate-700/80 space-y-1">
					<div class="flex items-center gap-2 text-xs font-semibold text-white">
						<Table class="w-4 h-4 text-slate-300" /> Excel-Style Grid
					</div>
					<p class="text-xs text-slate-400 leading-relaxed">
						Inline cell editing, multi-column filters, and built-in split tracking (PENDING / TRUE / SKIP).
					</p>
				</div>
				<div class="p-3.5 rounded-lg bg-slate-800/70 border border-slate-700/80 space-y-1">
					<div class="flex items-center gap-2 text-xs font-semibold text-white">
						<TrendingUp class="w-4 h-4 text-slate-300" /> Separate Investments
					</div>
					<p class="text-xs text-slate-400 leading-relaxed">
						Log SIPs, Mutual Funds, and Stocks in their own ledger without polluting expense reports.
					</p>
				</div>
				<div class="p-3.5 rounded-lg bg-slate-800/70 border border-slate-700/80 space-y-1">
					<div class="flex items-center gap-2 text-xs font-semibold text-white">
						<Zap class="w-4 h-4 text-amber-400" /> 0ms Local Speed
					</div>
					<p class="text-xs text-slate-400 leading-relaxed">
						Decrypts once in-memory for instant filtering, sorting, and monthly/yearly matrices.
					</p>
				</div>
			</div>

			<div class="lg:hidden pt-2">
				<button
					type="button"
					onclick={() => document.getElementById('auth-section')?.scrollIntoView({ behavior: 'smooth' })}
					class="w-full py-2.5 bg-white text-slate-900 rounded-lg text-sm font-semibold hover:bg-slate-100"
				>
					Sign In ↓
				</button>
			</div>

			<div class="pt-4 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
				<span>LogMyChange · Zero-Knowledge Personal Finance</span>
				<span class="tabular-nums font-mono">v{appVersion}</span>
			</div>
		</div>
	</div>

	<!-- Right Half: Light Auth Section -->
	<div id="auth-section" class="min-h-screen lg:min-h-0 bg-slate-50 dark:bg-slate-950 flex items-center justify-center px-4 py-12">
		<div class="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xs p-6">
		<div class="flex items-center gap-2.5 mb-6">
			<img src="/logo.jpg" alt="LogMyChange" class="w-8 h-8 rounded object-cover" />
			<div>
				<h1 class="text-lg font-semibold text-slate-900 leading-tight">LogMyChange</h1>
				<p class="text-xs text-slate-500">Zero-knowledge personal finance</p>
			</div>
		</div>

		{#if !isSupabaseConfigured}
			<div class="p-4 bg-amber-50 border border-amber-200 rounded text-sm text-amber-900 space-y-2">
				<p class="font-medium">Supabase not configured</p>
				<p class="text-xs leading-relaxed">
					Copy <code class="bg-amber-100 px-1 rounded">.env.example</code> to
					<code class="bg-amber-100 px-1 rounded">.env</code>, add your Supabase URL &amp; Anon Key, and run
					<code class="bg-amber-100 px-1 rounded">supabase/schema.sql</code> in your Supabase SQL Editor.
				</p>
			</div>
		{:else if generatedRecoveryKey}
			<div class="space-y-4">
				<div class="flex items-center gap-2 text-emerald-700">
					<ShieldCheck class="w-5 h-5" />
					<h2 class="font-semibold text-sm">Save Your Recovery Key</h2>
				</div>
				<p class="text-xs text-slate-600 leading-relaxed">
					Your financial data is encrypted with a key only you control. If you forget your password, this
					one-time Recovery Key is the <strong>only</strong> way to unlock your data.
				</p>
				<div class="p-3 bg-slate-100 border border-slate-200 rounded font-mono text-sm text-center tracking-wider select-all">
					{generatedRecoveryKey}
				</div>
				<button
					type="button"
					onclick={copyRecovery}
					class="w-full py-2 px-3 border border-slate-300 rounded text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5"
				>
					{#if copied}
						<Check class="w-3.5 h-3.5 text-emerald-600" /> Copied
					{:else}
						<Copy class="w-3.5 h-3.5" /> Copy Recovery Key
					{/if}
				</button>
				<button
					type="button"
					onclick={() => (generatedRecoveryKey = null)}
					class="w-full py-2 px-3 bg-slate-900 text-white rounded text-xs font-medium hover:bg-slate-800"
				>
					I have saved my Recovery Key
				</button>
			</div>
		{:else if appStore.isAuthenticated && !appStore.isUnlocked}
			<div class="space-y-4">
				<div class="flex items-center justify-between">
					<h2 class="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
						<KeyRound class="w-4 h-4" /> Unlock Vault
					</h2>
					<button
						type="button"
						onclick={() => appStore.signOut()}
						class="text-xs text-slate-500 hover:text-slate-800"
					>
						Sign out
					</button>
				</div>
				<p class="text-xs text-slate-500">Signed in as {appStore.userEmail}</p>

				{#if err}
					<div class="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded">{err}</div>
				{/if}

				{#if mode !== 'forgot'}
					<form onsubmit={handleUnlockPassword} class="space-y-3">
						<div>
							<label class="block text-xs font-medium text-slate-700 mb-1" for="unlock-pw">Password</label>
							<div class="relative">
								<input
									id="unlock-pw"
									type={showPw ? 'text' : 'password'}
									bind:value={password}
									required
									class="w-full px-3 py-2 pr-9 text-sm border border-slate-300 rounded focus:outline-none focus:border-slate-900"
								/>
								<button type="button" onclick={() => (showPw = !showPw)} class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
									{#if showPw}<EyeOff class="w-4 h-4" />{:else}<Eye class="w-4 h-4" />{/if}
								</button>
							</div>
						</div>
						<button
							type="submit"
							disabled={busy}
							class="w-full py-2 bg-slate-900 text-white text-sm font-medium rounded hover:bg-slate-800 disabled:opacity-50"
						>
							{busy ? 'Unlocking...' : 'Unlock'}
						</button>
						<button
							type="button"
							onclick={() => (mode = 'forgot')}
							class="w-full text-xs text-slate-500 hover:text-slate-800"
						>
							Forgot password? Use Recovery Key
						</button>
					</form>
				{:else}
					<form onsubmit={handleRecoveryUnlock} class="space-y-3">
						<div>
							<label class="block text-xs font-medium text-slate-700 mb-1" for="rec-key">Recovery Key</label>
							<input
								id="rec-key"
								type="text"
								bind:value={recoveryKeyInput}
								placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
								required
								class="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded focus:outline-none focus:border-slate-900"
							/>
						</div>
						<div>
							<label class="block text-xs font-medium text-slate-700 mb-1" for="new-pw">New Password</label>
							<div class="relative">
								<input
									id="new-pw"
									type={showPw ? 'text' : 'password'}
									bind:value={newPassword}
									required
									minlength={6}
									class="w-full px-3 py-2 pr-9 text-sm border border-slate-300 rounded focus:outline-none focus:border-slate-900"
								/>
								<button type="button" onclick={() => (showPw = !showPw)} class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
									{#if showPw}<EyeOff class="w-4 h-4" />{:else}<Eye class="w-4 h-4" />{/if}
								</button>
							</div>
						</div>
						<div>
							<label class="block text-xs font-medium text-slate-700 mb-1" for="confirm-new-pw">Re-enter New Password</label>
							<input
								id="confirm-new-pw"
								type={showPw ? 'text' : 'password'}
								bind:value={confirmNewPassword}
								required
								minlength={6}
								class="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-slate-900"
							/>
						</div>
						<button
							type="submit"
							disabled={busy}
							class="w-full py-2 bg-slate-900 text-white text-sm font-medium rounded hover:bg-slate-800 disabled:opacity-50"
						>
							{busy ? 'Recovering...' : 'Unlock & Reset Password'}
						</button>
						<button
							type="button"
							onclick={() => (mode = 'signin')}
							class="w-full text-xs text-slate-500 hover:text-slate-800"
						>
							Back to password unlock
						</button>
					</form>
				{/if}
			</div>
		{:else}
			<div class="flex border-b border-slate-200 mb-4 text-xs font-medium">
				<button
					type="button"
					onclick={() => {
						mode = 'signin';
						err = null;
					}}
					class="pb-2 px-3 border-b-2 {mode === 'signin' ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500'}"
				>
					Sign In
				</button>
				<button
					type="button"
					onclick={() => {
						mode = 'signup';
						err = null;
					}}
					class="pb-2 px-3 border-b-2 {mode === 'signup' ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500'}"
				>
					Create Account
				</button>
				<button
					type="button"
					onclick={() => {
						mode = 'forgot';
						err = null;
					}}
					class="pb-2 px-3 border-b-2 {mode === 'forgot' ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500'}"
				>
					OTP Reset
				</button>
			</div>

			{#if err}
				<div class="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded">{err}</div>
			{/if}
			{#if info}
				<div class="mb-3 p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded">{info}</div>
			{/if}

			{#if mode === 'signin'}
				<form onsubmit={handleSignIn} class="space-y-3">
					<div>
						<label class="block text-xs font-medium text-slate-700 mb-1" for="email">Email</label>
						<input
							id="email"
							type="email"
							bind:value={email}
							required
							class="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-slate-900"
						/>
					</div>
					<div>
						<label class="block text-xs font-medium text-slate-700 mb-1" for="pw">Password</label>
						<div class="relative">
							<input
								id="pw"
								type={showPw ? 'text' : 'password'}
								bind:value={password}
								required
								class="w-full px-3 py-2 pr-9 text-sm border border-slate-300 rounded focus:outline-none focus:border-slate-900"
							/>
							<button type="button" onclick={() => (showPw = !showPw)} class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
								{#if showPw}<EyeOff class="w-4 h-4" />{:else}<Eye class="w-4 h-4" />{/if}
							</button>
						</div>
					</div>
					<button
						type="submit"
						disabled={busy}
						class="w-full py-2 bg-slate-900 text-white text-sm font-medium rounded hover:bg-slate-800 disabled:opacity-50"
					>
						{busy ? 'Signing in...' : 'Sign In'}
					</button>
				</form>
			{:else if mode === 'signup'}
				<form onsubmit={handleSignUp} class="space-y-3">
					<div>
						<label class="block text-xs font-medium text-slate-700 mb-1" for="su-email">Email</label>
						<input
							id="su-email"
							type="email"
							bind:value={email}
							required
							class="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-slate-900"
						/>
					</div>
					<div>
						<label class="block text-xs font-medium text-slate-700 mb-1" for="su-pw">Password (min 6 chars)</label>
						<div class="relative">
							<input
								id="su-pw"
								type={showPw ? 'text' : 'password'}
								bind:value={password}
								required
								minlength={6}
								class="w-full px-3 py-2 pr-9 text-sm border border-slate-300 rounded focus:outline-none focus:border-slate-900"
							/>
							<button type="button" onclick={() => (showPw = !showPw)} class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
								{#if showPw}<EyeOff class="w-4 h-4" />{:else}<Eye class="w-4 h-4" />{/if}
							</button>
						</div>
					</div>
					<div>
						<label class="block text-xs font-medium text-slate-700 mb-1" for="su-pw-confirm">Re-enter Password</label>
						<input
							id="su-pw-confirm"
							type={showPw ? 'text' : 'password'}
							bind:value={confirmPassword}
							required
							minlength={6}
							class="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-slate-900"
						/>
					</div>
					<button
						type="submit"
						disabled={busy}
						class="w-full py-2 bg-slate-900 text-white text-sm font-medium rounded hover:bg-slate-800 disabled:opacity-50"
					>
						{busy ? 'Creating Vault...' : 'Create Encrypted Account'}
					</button>
				</form>
			{:else}
				<form onsubmit={handleSendOtp} class="space-y-3">
					<p class="text-xs text-slate-600">
						We'll send a one-time login link to your email. You'll still need your Recovery Key to decrypt your vault.
					</p>
					<div>
						<label class="block text-xs font-medium text-slate-700 mb-1" for="otp-email">Email</label>
						<input
							id="otp-email"
							type="email"
							bind:value={email}
							required
							class="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-slate-900"
						/>
					</div>
					<button
						type="submit"
						disabled={busy || otpSent}
						class="w-full py-2 bg-slate-900 text-white text-sm font-medium rounded hover:bg-slate-800 disabled:opacity-50"
					>
						{otpSent ? 'OTP Sent' : busy ? 'Sending...' : 'Send Login OTP'}
					</button>
				</form>
			{/if}
		{/if}
		</div>
	</div>
</div>
