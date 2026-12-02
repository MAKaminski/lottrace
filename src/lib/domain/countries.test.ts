import { expect, it } from 'vitest';
import { countriesIn } from './countries';

it('finds countries named in passages', () => {
	expect(countriesIn('Machined in Hermosillo, Mexico from billet melted in the USA.').sort()).toEqual(['MX', 'US']);
	expect(countriesIn('Boards fabricated and assembled in Taiwan. Laminate sourced from our approved vendor in Kunshan, China.').sort()).toEqual(['CN', 'TW']);
	expect(countriesIn('This material was melted and drawn in Carrollton, Georgia, USA.')).toEqual(['US']);
	expect(countriesIn('Manufactured in Schweinfurt, Germany.')).toEqual(['DE']);
	expect(countriesIn('Our products are generally good.')).toEqual([]);
});
