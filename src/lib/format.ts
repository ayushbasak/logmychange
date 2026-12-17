export const CURRENCIES: Record<string, { symbol: string; locale: string; label: string }> = {
	INR: { symbol: '₹', locale: 'en-IN', label: 'INR (₹)' },
	USD: { symbol: '$', locale: 'en-US', label: 'USD ($)' },
	EUR: { symbol: '€', locale: 'de-DE', label: 'EUR (€)' },
	GBP: { symbol: '£', locale: 'en-GB', label: 'GBP (£)' }
};

export function formatMoney(amount: number, currencyCode = 'INR'): string {
	const cfg = CURRENCIES[currencyCode] ?? CURRENCIES.INR;
	return new Intl.NumberFormat(cfg.locale, {
		style: 'currency',
		currency: currencyCode,
		maximumFractionDigits: 2
	}).format(amount);
}

export function formatCompactNumber(amount: number, currencyCode = 'INR'): string {
	const cfg = CURRENCIES[currencyCode] ?? CURRENCIES.INR;
	return new Intl.NumberFormat(cfg.locale, {
		maximumFractionDigits: 2
	}).format(amount);
}

export function todayISO(): string {
	return new Date().toISOString().slice(0, 10);
}
