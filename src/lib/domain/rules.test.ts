import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { check } from './rules';

const dir = 'skills/lottrace-origin-check/examples';
const inputs = readdirSync(dir).filter((f) => f.endsWith('.json') && !f.endsWith('.expected.json'));

describe('rule parity with check_lot.py (the reference)', () => {
	it('has examples', () => expect(inputs.length).toBeGreaterThanOrEqual(4));
	for (const f of inputs) {
		it(f, () => {
			const input = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
			const expected = JSON.parse(readFileSync(`${dir}/${f.replace('.json', '.expected.json')}`, 'utf8'));
			expect(check(input.lot, input.readings)).toEqual(expected);
		});
	}
});
