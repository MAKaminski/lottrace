// /pricing calculator. Client-side only, no network.
export interface CalcInput { lots: number; docs: number; minutes: number; rate: number; share: number }
export const CALC_DEFAULTS: CalcInput = { lots: 100, docs: 3, minutes: 10, rate: 60, share: 0.15 };

export function calc({ lots, docs, minutes, rate, share }: CalcInput) {
	const hand = (lots * 12 * docs * minutes / 60) * rate;
	const price = Math.max(300, lots * 3) * 12;
	const review = (lots * 12 * share * 5 / 60) * rate;
	const keep = hand - price - review;
	const multiple = price > 0 ? hand / price : 0;
	return { hand, price, review, keep, multiple };
}

export const usd = (n: number) => (n < 0 ? '-' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US');
