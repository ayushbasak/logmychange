import { supabase } from './supabase';
import {
	decryptPayload,
	deriveWrappingKey,
	encryptPayload,
	generateMasterKey,
	generateRecoveryKey,
	generateSalt,
	unwrapMasterKey,
	wrapMasterKey
} from './crypto';
import type {
	Category,
	Expense,
	ExpensePayload,
	ExpenseTemplate,
	Income,
	IncomePayload,
	Investment,
	InvestmentPayload,
	InvestmentTemplate,
	Tag,
	UserVault
} from './types';

class AppStore {
	userId = $state<string | null>(null);
	userEmail = $state<string | null>(null);
	masterKey = $state<CryptoKey | null>(null);
	vault = $state<UserVault | null>(null);
	currency = $state<string>('INR');
	theme = $state<'system' | 'light' | 'dark'>('system');
	loading = $state<boolean>(false);
	syncing = $state<boolean>(false);
	error = $state<string | null>(null);

	categories = $state<Category[]>([]);
	tags = $state<Tag[]>([]);
	people = $state<string[]>(['Me']);
	symbols = $state<string[]>([]);
	templates = $state<ExpenseTemplate[]>([]);
	investmentTemplates = $state<InvestmentTemplate[]>([]);
	expenses = $state<Expense[]>([]);
	incomes = $state<Income[]>([]);
	investments = $state<Investment[]>([]);

	get isAuthenticated() {
		return Boolean(this.userId);
	}

	get isUnlocked() {
		return Boolean(this.userId && this.masterKey);
	}

	async initSession() {
		this.initTheme();
		this.loading = true;
		try {
			const { data } = await supabase.auth.getSession();
			if (data.session?.user) {
				this.userId = data.session.user.id;
				this.userEmail = data.session.user.email ?? null;
				await this.fetchVault();
			}
		} catch (e) {
			this.error = e instanceof Error ? e.message : 'Failed to initialize session';
		} finally {
			this.loading = false;
		}
	}

	async fetchVault() {
		if (!this.userId) return;
		const { data, error } = await supabase
			.from('user_vault')
			.select('*')
			.eq('user_id', this.userId)
			.maybeSingle();
		if (error) throw error;
		this.vault = data as UserVault | null;
		if (this.vault?.currency) {
			this.currency = this.vault.currency;
		}
		if (this.vault?.split_people && this.vault.split_people.length > 0) {
			this.people = this.vault.split_people;
		}
	}

	async signUp(email: string, password: string): Promise<{ recoveryKey: string; needsEmailConfirm: boolean }> {
		this.error = null;
		const { data, error } = await supabase.auth.signUp({ email, password });
		if (error) throw error;
		if (!data.user) throw new Error('Signup failed');

		const salt = generateSalt();
		const masterKey = await generateMasterKey();
		const recoveryKey = generateRecoveryKey();

		const pwWrappingKey = await deriveWrappingKey(password, salt);
		const recWrappingKey = await deriveWrappingKey(recoveryKey, salt);

		const wrappedPw = await wrapMasterKey(masterKey, pwWrappingKey);
		const wrappedRec = await wrapMasterKey(masterKey, recWrappingKey);

		if (data.session) {
			this.userId = data.user.id;
			this.userEmail = data.user.email ?? null;
			const { error: vaultErr } = await supabase.from('user_vault').insert({
				user_id: data.user.id,
				salt,
				wrapped_master_key_pw: wrappedPw,
				wrapped_master_key_recovery: wrappedRec,
				currency: 'INR'
			});
			if (vaultErr) throw vaultErr;
			this.masterKey = masterKey;
			await this.fetchVault();
			await this.loadAllData();
			return { recoveryKey, needsEmailConfirm: false };
		}

		return { recoveryKey, needsEmailConfirm: true };
	}

	async signIn(email: string, password: string): Promise<{ recoveryKey?: string }> {
		this.error = null;
		const { data, error } = await supabase.auth.signInWithPassword({ email, password });
		if (error) throw error;
		if (!data.user) throw new Error('Sign in failed');

		this.userId = data.user.id;
		this.userEmail = data.user.email ?? null;
		await this.fetchVault();

		if (!this.vault) {
			// Vault wasn't created during signup (e.g. email confirmation was required)
			const salt = generateSalt();
			const masterKey = await generateMasterKey();
			const recoveryKey = generateRecoveryKey();

			const pwWrappingKey = await deriveWrappingKey(password, salt);
			const recWrappingKey = await deriveWrappingKey(recoveryKey, salt);

			const wrappedPw = await wrapMasterKey(masterKey, pwWrappingKey);
			const wrappedRec = await wrapMasterKey(masterKey, recWrappingKey);

			const { error: vaultErr } = await supabase.from('user_vault').insert({
				user_id: data.user.id,
				salt,
				wrapped_master_key_pw: wrappedPw,
				wrapped_master_key_recovery: wrappedRec,
				currency: 'INR'
			});
			if (vaultErr) throw vaultErr;
			this.masterKey = masterKey;
			await this.fetchVault();
			await this.loadAllData();
			return { recoveryKey };
		}

		const pwKey = await deriveWrappingKey(password, this.vault.salt);
		this.masterKey = await unwrapMasterKey(this.vault.wrapped_master_key_pw, pwKey);
		await this.loadAllData();
		return {};
	}

	async unlockWithPassword(password: string) {
		if (!this.vault) throw new Error('Vault not found');
		const pwKey = await deriveWrappingKey(password, this.vault.salt);
		this.masterKey = await unwrapMasterKey(this.vault.wrapped_master_key_pw, pwKey);
		await this.loadAllData();
	}

	async unlockAndRewrapWithRecoveryKey(recoveryKey: string, newPassword: string) {
		if (!this.vault || !this.userId) throw new Error('Vault not found');
		const recKey = await deriveWrappingKey(recoveryKey.toUpperCase(), this.vault.salt);
		const masterKey = await unwrapMasterKey(this.vault.wrapped_master_key_recovery, recKey);

		const newPwKey = await deriveWrappingKey(newPassword, this.vault.salt);
		const newWrappedPw = await wrapMasterKey(masterKey, newPwKey);

		const { error } = await supabase
			.from('user_vault')
			.update({ wrapped_master_key_pw: newWrappedPw, updated_at: new Date().toISOString() })
			.eq('user_id', this.userId);
		if (error) throw error;

		this.masterKey = masterKey;
		await this.fetchVault();
		await this.loadAllData();
	}

	async signOut() {
		await supabase.auth.signOut();
		this.userId = null;
		this.userEmail = null;
		this.masterKey = null;
		this.vault = null;
		this.categories = [];
		this.tags = [];
		this.expenses = [];
		this.incomes = [];
		this.investments = [];
	}

	async loadAllData() {
		if (!this.userId || !this.masterKey) return;
		const savedPeople = localStorage.getItem(`lmc_people_${this.userId}`);
		if (savedPeople) {
			try {
				const parsed = JSON.parse(savedPeople);
				if (Array.isArray(parsed) && parsed.length > 0) this.people = parsed;
			} catch {
				this.people = ['Me'];
			}
		}
		const savedSymbols = localStorage.getItem(`lmc_symbols_${this.userId}`);
		if (savedSymbols) {
			try {
				const parsed = JSON.parse(savedSymbols);
				if (Array.isArray(parsed)) this.symbols = parsed;
			} catch {
				this.symbols = [];
			}
		}
		const savedTemplates = localStorage.getItem(`lmc_templates_${this.userId}`);
		if (savedTemplates) {
			try {
				const parsed = JSON.parse(savedTemplates);
				if (Array.isArray(parsed)) this.templates = parsed;
			} catch {
				this.templates = [];
			}
		}
		const savedInvTemplates = localStorage.getItem(`lmc_inv_templates_${this.userId}`);
		if (savedInvTemplates) {
			try {
				const parsed = JSON.parse(savedInvTemplates);
				if (Array.isArray(parsed)) this.investmentTemplates = parsed;
			} catch {
				this.investmentTemplates = [];
			}
		}
		this.syncing = true;
		try {
			const [catRes, tagRes, expRes, incRes, invRes] = await Promise.all([
				supabase.from('categories').select('*').order('name'),
				supabase.from('tags').select('*').order('name'),
				supabase.from('expenses').select('*').is('deleted_at', null).order('date', { ascending: false }),
				supabase.from('incomes').select('*').is('deleted_at', null).order('date', { ascending: false }),
				supabase.from('investments').select('*').is('deleted_at', null).order('date', { ascending: false })
			]);

			if (catRes.error) throw catRes.error;
			if (tagRes.error) throw tagRes.error;
			if (expRes.error) throw expRes.error;
			if (incRes.error) throw incRes.error;
			if (invRes.error) throw invRes.error;

			this.categories = (catRes.data ?? []) as Category[];
			this.tags = (tagRes.data ?? []) as Tag[];

			const mk = this.masterKey;
			this.expenses = await Promise.all(
				(expRes.data ?? []).map(async (row) => {
					const payload = await decryptPayload<ExpensePayload>(row.encrypted_payload, mk);
					return {
						id: row.id,
						user_id: row.user_id,
						date: row.date,
						category_id: row.category_id,
						subcategory_id: row.subcategory_id,
						tag_ids: row.tag_ids ?? [],
						split_done: row.split_done,
						split_count: row.split_count,
						updated_at: row.updated_at,
						...payload
					};
				})
			);

			this.incomes = await Promise.all(
				(incRes.data ?? []).map(async (row) => {
					const payload = await decryptPayload<IncomePayload>(row.encrypted_payload, mk);
					return {
						id: row.id,
						user_id: row.user_id,
						date: row.date,
						updated_at: row.updated_at,
						...payload
					};
				})
			);

			this.investments = await Promise.all(
				(invRes.data ?? []).map(async (row) => {
					const payload = await decryptPayload<InvestmentPayload>(row.encrypted_payload, mk);
					return {
						id: row.id,
						user_id: row.user_id,
						date: row.date,
						asset_type: row.asset_type,
						action: row.action,
						updated_at: row.updated_at,
						...payload
					};
				})
			);
		} finally {
			this.syncing = false;
		}
	}

	async saveExpense(exp: Omit<Expense, 'id' | 'user_id' | 'updated_at'> & { id?: string }) {
		if (!this.userId || !this.masterKey) return;
		const payload: ExpensePayload = {
			payment: Number(exp.payment) || 0,
			my_exp: Number(exp.my_exp) || 0,
			paid_by: exp.paid_by || 'Me',
			split_people: exp.split_people ?? [],
			notes: exp.notes ?? '',
			location: exp.location ?? ''
		};
		const encrypted_payload = await encryptPayload(payload, this.masterKey);
		const row = {
			...(exp.id ? { id: exp.id } : {}),
			user_id: this.userId,
			date: exp.date,
			category_id: exp.category_id,
			subcategory_id: exp.subcategory_id,
			tag_ids: exp.tag_ids,
			split_done: exp.split_done,
			split_count: exp.split_count,
			encrypted_payload,
			updated_at: new Date().toISOString()
		};

		const { data, error } = await supabase.from('expenses').upsert(row).select().single();
		if (error) throw error;

		const saved: Expense = {
			id: data.id,
			user_id: data.user_id,
			date: data.date,
			category_id: data.category_id,
			subcategory_id: data.subcategory_id,
			tag_ids: data.tag_ids ?? [],
			split_done: data.split_done,
			split_count: data.split_count,
			updated_at: data.updated_at,
			...payload
		};

		const idx = this.expenses.findIndex((e) => e.id === saved.id);
		if (idx >= 0) {
			this.expenses[idx] = saved;
		} else {
			this.expenses = [saved, ...this.expenses];
		}
		this.expenses.sort((a, b) => b.date.localeCompare(a.date));
	}

	async deleteExpense(id: string) {
		const { error } = await supabase
			.from('expenses')
			.update({ deleted_at: new Date().toISOString() })
			.eq('id', id);
		if (error) throw error;
		this.expenses = this.expenses.filter((e) => e.id !== id);
	}

	async saveIncome(inc: Omit<Income, 'id' | 'user_id' | 'updated_at'> & { id?: string }) {
		if (!this.userId || !this.masterKey) return;
		const payload: IncomePayload = {
			amount: Number(inc.amount) || 0,
			source: inc.source || 'Salary',
			notes: inc.notes || ''
		};
		const encrypted_payload = await encryptPayload(payload, this.masterKey);
		const row = {
			...(inc.id ? { id: inc.id } : {}),
			user_id: this.userId,
			date: inc.date,
			encrypted_payload,
			updated_at: new Date().toISOString()
		};
		const { data, error } = await supabase.from('incomes').upsert(row).select().single();
		if (error) throw error;
		const saved: Income = {
			id: data.id,
			user_id: data.user_id,
			date: data.date,
			updated_at: data.updated_at,
			...payload
		};
		const idx = this.incomes.findIndex((i) => i.id === saved.id);
		if (idx >= 0) this.incomes[idx] = saved;
		else this.incomes = [saved, ...this.incomes];
	}

	async deleteIncome(id: string) {
		const { error } = await supabase
			.from('incomes')
			.update({ deleted_at: new Date().toISOString() })
			.eq('id', id);
		if (error) throw error;
		this.incomes = this.incomes.filter((i) => i.id !== id);
	}

	async saveInvestment(inv: Omit<Investment, 'id' | 'user_id' | 'updated_at'> & { id?: string }) {
		if (!this.userId || !this.masterKey) return;
		const payload: InvestmentPayload = {
			symbol: inv.symbol || '',
			total_amount: Number(inv.total_amount) || 0,
			units: inv.units !== null && inv.units !== undefined ? Number(inv.units) : null,
			notes: inv.notes || ''
		};
		const encrypted_payload = await encryptPayload(payload, this.masterKey);
		const row = {
			...(inv.id ? { id: inv.id } : {}),
			user_id: this.userId,
			date: inv.date,
			asset_type: inv.asset_type,
			action: inv.action,
			encrypted_payload,
			updated_at: new Date().toISOString()
		};
		const { data, error } = await supabase.from('investments').upsert(row).select().single();
		if (error) throw error;
		const saved: Investment = {
			id: data.id,
			user_id: data.user_id,
			date: data.date,
			asset_type: data.asset_type,
			action: data.action,
			updated_at: data.updated_at,
			...payload
		};
		const idx = this.investments.findIndex((i) => i.id === saved.id);
		if (idx >= 0) this.investments[idx] = saved;
		else this.investments = [saved, ...this.investments];
	}

	async deleteInvestment(id: string) {
		const { error } = await supabase
			.from('investments')
			.update({ deleted_at: new Date().toISOString() })
			.eq('id', id);
		if (error) throw error;
		this.investments = this.investments.filter((i) => i.id !== id);
	}

	async createCategory(name: string, parent_id: string | null = null, color = '#334155', description = '') {
		if (!this.userId) return;
		const { data, error } = await supabase
			.from('categories')
			.insert({ user_id: this.userId, name: name.trim(), parent_id, color, description: description.trim() })
			.select()
			.single();
		if (error) throw error;
		this.categories = [...this.categories, data as Category];
	}

	async updateCategory(id: string, name: string, description = '') {
		const { data, error } = await supabase
			.from('categories')
			.update({ name: name.trim(), description: description.trim() })
			.eq('id', id)
			.select()
			.single();
		if (error) throw error;
		this.categories = this.categories.map((c) => (c.id === id ? (data as Category) : c));
	}

	async updateCategoryColor(id: string, color: string) {
		this.categories = this.categories.map((c) => (c.id === id ? { ...c, color } : c));
		await supabase.from('categories').update({ color }).eq('id', id);
	}

	async updateCategoryBudget(id: string, monthly_budget: number | null) {
		this.categories = this.categories.map((c) => (c.id === id ? { ...c, monthly_budget } : c));
		await supabase.from('categories').update({ monthly_budget }).eq('id', id);
	}

	async deleteCategory(id: string) {
		const { error } = await supabase.from('categories').delete().eq('id', id);
		if (error) throw error;
		this.categories = this.categories.filter((c) => c.id !== id && c.parent_id !== id);
	}

	async createTag(name: string, color = '#475569') {
		if (!this.userId) return;
		const { data, error } = await supabase
			.from('tags')
			.insert({ user_id: this.userId, name: name.trim(), color })
			.select()
			.single();
		if (error) throw error;
		this.tags = [...this.tags, data as Tag];
	}

	async deleteTag(id: string) {
		const { error } = await supabase.from('tags').delete().eq('id', id);
		if (error) throw error;
		this.tags = this.tags.filter((t) => t.id !== id);
	}

	async addPerson(name: string) {
		const trimmed = name.trim();
		if (!trimmed || this.people.includes(trimmed) || !this.userId) return;
		const next = [...this.people, trimmed];
		this.people = next;
		await supabase
			.from('user_vault')
			.update({ split_people: next, updated_at: new Date().toISOString() })
			.eq('user_id', this.userId);
	}

	async removePerson(name: string) {
		if (name === 'Me' || !this.userId) return;
		const next = this.people.filter((p) => p !== name);
		this.people = next;
		await supabase
			.from('user_vault')
			.update({ split_people: next, updated_at: new Date().toISOString() })
			.eq('user_id', this.userId);
	}

	addSymbol(name: string) {
		const trimmed = name.trim();
		if (!trimmed || this.symbols.includes(trimmed) || !this.userId) return;
		this.symbols = [...this.symbols, trimmed];
		localStorage.setItem(`lmc_symbols_${this.userId}`, JSON.stringify(this.symbols));
	}

	removeSymbol(name: string) {
		if (!this.userId) return;
		this.symbols = this.symbols.filter((s) => s !== name);
		localStorage.setItem(`lmc_symbols_${this.userId}`, JSON.stringify(this.symbols));
	}

	addTemplate(tpl: Omit<ExpenseTemplate, 'id'>) {
		if (!this.userId) return;
		const next: ExpenseTemplate = { ...tpl, id: crypto.randomUUID() };
		this.templates = [...this.templates, next];
		localStorage.setItem(`lmc_templates_${this.userId}`, JSON.stringify(this.templates));
	}

	removeTemplate(id: string) {
		if (!this.userId) return;
		this.templates = this.templates.filter((t) => t.id !== id);
		localStorage.setItem(`lmc_templates_${this.userId}`, JSON.stringify(this.templates));
	}

	addInvestmentTemplate(tpl: Omit<InvestmentTemplate, 'id'>) {
		if (!this.userId) return;
		const next: InvestmentTemplate = { ...tpl, id: crypto.randomUUID() };
		this.investmentTemplates = [...this.investmentTemplates, next];
		localStorage.setItem(`lmc_inv_templates_${this.userId}`, JSON.stringify(this.investmentTemplates));
	}

	removeInvestmentTemplate(id: string) {
		if (!this.userId) return;
		this.investmentTemplates = this.investmentTemplates.filter((t) => t.id !== id);
		localStorage.setItem(`lmc_inv_templates_${this.userId}`, JSON.stringify(this.investmentTemplates));
	}

	initTheme() {
		if (typeof window === 'undefined') return;
		const saved = localStorage.getItem('lmc_theme') as 'system' | 'light' | 'dark' | null;
		this.setTheme(saved ?? 'system');
		window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
			if (this.theme === 'system') this.applyTheme('system');
		});
	}

	setTheme(next: 'system' | 'light' | 'dark') {
		this.theme = next;
		if (typeof window !== 'undefined') {
			localStorage.setItem('lmc_theme', next);
			this.applyTheme(next);
		}
	}

	private applyTheme(mode: 'system' | 'light' | 'dark') {
		const isDark =
			mode === 'dark' ||
			(mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
		document.documentElement.classList.toggle('dark', isDark);
	}

	async updateCurrency(currency: string) {
		if (!this.userId) return;
		const { error } = await supabase
			.from('user_vault')
			.update({ currency, updated_at: new Date().toISOString() })
			.eq('user_id', this.userId);
		if (error) throw error;
		this.currency = currency;
	}

	async deleteAccount() {
		if (!this.userId) return;
		const { error } = await supabase.rpc('delete_my_account');
		if (error) throw error;
		localStorage.removeItem(`lmc_symbols_${this.userId}`);
		localStorage.removeItem(`lmc_templates_${this.userId}`);
		localStorage.removeItem(`lmc_inv_templates_${this.userId}`);
		await this.signOut();
	}

	async changePassword(currentPassword: string, newPassword: string) {
		if (!this.userId || !this.userEmail || !this.vault || !this.masterKey) {
			throw new Error('Vault is not unlocked');
		}
		// 1. Verify current password & refresh session
		const { error: authErr } = await supabase.auth.signInWithPassword({
			email: this.userEmail,
			password: currentPassword
		});
		if (authErr) throw new Error('Current password is incorrect');

		// 2. Re-wrap Master Key with new password first
		const newPwKey = await deriveWrappingKey(newPassword, this.vault.salt);
		const newWrappedPw = await wrapMasterKey(this.masterKey, newPwKey);
		const { error: vaultErr } = await supabase
			.from('user_vault')
			.update({ wrapped_master_key_pw: newWrappedPw, updated_at: new Date().toISOString() })
			.eq('user_id', this.userId);
		if (vaultErr) throw vaultErr;

		// 3. Update Supabase Auth password
		const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
		if (updateErr) throw updateErr;

		await this.fetchVault();
	}
}

export const appStore = new AppStore();
