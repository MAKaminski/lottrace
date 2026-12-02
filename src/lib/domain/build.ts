// FE.build.view roll-up: build word = worst lot word, evaluated as of the build's delivered_on.
import { disposition } from './rules';
import type { CheckResult, LotFacts, Reading, Word } from './types';

const RANK: Record<Word, number> = { RELEASE: 0, HOLD: 1, REJECT: 2 };
export const GRADE_LINE = 'A grade says how strong the paper is. It does not say the paper is true.';

export function rollUp(delivered_on: string, lots: { lot: LotFacts; readings: Reading[] }[]) {
	const rows = lots.map(({ lot, readings }) => {
		const d = disposition(lot, readings, delivered_on);
		return { lot_id: lot.lot_id, part_no: lot.part_no, word: d.word, reason: d.reason, grade: (d.result?.evidence_grade ?? 'D') as CheckResult['evidence_grade'], result: d.result };
	});
	const worst = rows.reduce<Word>((w, r) => (RANK[r.word] > RANK[w] ? r.word : w), 'RELEASE');
	const notClear = rows.filter((r) => r.word !== 'RELEASE');
	const blocking = rows.filter((r) => r.word === worst && worst !== 'RELEASE');
	const summary = worst === 'RELEASE' ? `All ${rows.length} lots clear` : `${blocking.length} of ${rows.length} lots`;
	return { word: worst, summary, packable: notClear.length === 0, rows };
}
