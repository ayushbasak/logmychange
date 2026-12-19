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

export type DateFormatMode = 'DD MMM' | 'DD/MM/YY' | 'YYYY-MM-DD';

export function nextDateFormat(current: DateFormatMode): DateFormatMode {
	const order: DateFormatMode[] = ['DD MMM', 'DD/MM/YY', 'YYYY-MM-DD'];
	return order[(order.indexOf(current) + 1) % order.length];
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDateCell(iso: string, mode: DateFormatMode): string {
	if (!iso) return '';
	if (mode === 'YYYY-MM-DD') return iso;
	const [y, m, d] = iso.split('-');
	if (!y || !m || !d) return iso;
	if (mode === 'DD/MM/YY') return `${d}/${m}/${y.slice(2)}`;
	return `${d} ${MONTHS_SHORT[parseInt(m, 10) - 1] ?? m}`;
}

export function startColumnResize(colWidths: number[], idx: number, e: MouseEvent, minPct = 3) {
	e.preventDefault();
	const startX = e.clientX;
	const table = (e.currentTarget as HTMLElement).closest('table');
	const totalPx = table?.getBoundingClientRect().width || 1200;
	const startW = colWidths[idx];
	const nextW = colWidths[idx + 1];
	if (nextW === undefined) return;

	function onMove(ev: MouseEvent) {
		const deltaPct = ((ev.clientX - startX) / totalPx) * 100;
		const clamped = Math.max(minPct - startW, Math.min(nextW - minPct, deltaPct));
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
