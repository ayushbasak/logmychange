export type SplitDoneStatus = 'NONE' | 'PENDING' | 'TRUE' | 'SKIP';
export type AssetType = 'MF' | 'SIP' | 'STOCK' | 'FD' | 'OTHER';
export type InvestmentAction = 'BUY' | 'SELL' | 'DIVIDEND';

export interface Category {
	id: string;
	user_id: string;
	name: string;
	parent_id: string | null;
	color: string;
	description?: string;
	monthly_budget?: number | null;
}

export interface Tag {
	id: string;
	user_id: string;
	name: string;
	color: string;
}

export interface ExpensePayload {
	payment: number;
	my_exp: number;
	paid_by: string; // 'Me' or person name
	split_people: string[];
	notes: string;
	location: string;
}

export interface InvestmentTemplate {
	id: string;
	name: string;
	asset_type: AssetType;
	action: InvestmentAction;
	symbol: string;
	total_amount: number;
	units: number | null;
	notes: string;
}

export interface Expense extends ExpensePayload {
	id: string;
	user_id: string;
	date: string; // YYYY-MM-DD
	category_id: string | null;
	subcategory_id: string | null;
	tag_ids: string[];
	split_done: SplitDoneStatus;
	split_count: number;
	updated_at: string;
}

export interface IncomePayload {
	amount: number;
	source: string;
	notes: string;
}

export interface Income extends IncomePayload {
	id: string;
	user_id: string;
	date: string;
	updated_at: string;
}

export interface InvestmentPayload {
	symbol: string;
	total_amount: number;
	units: number | null;
	notes: string;
}

export interface Investment extends InvestmentPayload {
	id: string;
	user_id: string;
	date: string;
	asset_type: AssetType;
	action: InvestmentAction;
	updated_at: string;
}

export interface UserVault {
	user_id: string;
	salt: string;
	wrapped_master_key_pw: string;
	wrapped_master_key_recovery: string;
	currency: string;
	split_people?: string[];
}

export interface ExpenseTemplate {
	id: string;
	name: string;
	payment: number;
	my_exp: number;
	split_people: string[];
	split_done: SplitDoneStatus;
	category_id: string | null;
	subcategory_id: string | null;
	tag_ids: string[];
	notes: string;
	location: string;
}

export interface InvestmentTemplate {
	id: string;
	name: string;
	asset_type: AssetType;
	action: InvestmentAction;
	symbol: string;
	total_amount: number;
	units: number | null;
	notes: string;
}
