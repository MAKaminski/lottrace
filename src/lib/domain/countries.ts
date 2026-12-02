// Bundled country table: ISO-2, names a document may use, and an approximate centroid.
// The map uses a centroid only when a document names a country but no site; no geocoding API.
export interface Country { iso: string; name: string; aliases: string[]; lat: number; lon: number }

const T: [string, string, string, number, number][] = [
	['US', 'United States', 'USA|U.S.A.|U.S.|United States of America|America', 39.8, -98.6],
	['CA', 'Canada', '', 56.1, -106.3], ['MX', 'Mexico', 'México', 23.6, -102.5],
	['BR', 'Brazil', 'Brasil', -14.2, -51.9], ['AR', 'Argentina', '', -38.4, -63.6], ['CL', 'Chile', '', -35.7, -71.5],
	['PE', 'Peru', '', -9.2, -75.0], ['CO', 'Colombia', '', 4.6, -74.3], ['BO', 'Bolivia', '', -16.3, -63.6],
	['GB', 'United Kingdom', 'UK|U.K.|Great Britain|England|Scotland|Wales', 54.0, -2.0], ['IE', 'Ireland', '', 53.4, -8.2],
	['FR', 'France', '', 46.2, 2.2], ['DE', 'Germany', 'Deutschland', 51.2, 10.4], ['IT', 'Italy', 'Italia', 41.9, 12.6],
	['ES', 'Spain', 'España', 40.5, -3.7], ['PT', 'Portugal', '', 39.4, -8.2], ['NL', 'Netherlands', 'Holland', 52.1, 5.3],
	['BE', 'Belgium', '', 50.5, 4.5], ['LU', 'Luxembourg', '', 49.8, 6.1], ['CH', 'Switzerland', '', 46.8, 8.2],
	['AT', 'Austria', '', 47.5, 14.6], ['SE', 'Sweden', '', 60.1, 18.6], ['NO', 'Norway', '', 60.5, 8.5],
	['FI', 'Finland', '', 61.9, 25.7], ['DK', 'Denmark', '', 56.3, 9.5], ['IS', 'Iceland', '', 64.9, -19.0],
	['PL', 'Poland', '', 51.9, 19.1], ['CZ', 'Czech Republic', 'Czechia', 49.8, 15.5], ['SK', 'Slovakia', '', 48.7, 19.7],
	['HU', 'Hungary', '', 47.2, 19.5], ['RO', 'Romania', '', 45.9, 25.0], ['BG', 'Bulgaria', '', 42.7, 25.5],
	['GR', 'Greece', '', 39.1, 21.8], ['SI', 'Slovenia', '', 46.2, 14.9], ['HR', 'Croatia', '', 45.1, 15.2],
	['RS', 'Serbia', '', 44.0, 21.0], ['EE', 'Estonia', '', 58.6, 25.0], ['LV', 'Latvia', '', 56.9, 24.6],
	['LT', 'Lithuania', '', 55.2, 23.9], ['UA', 'Ukraine', '', 48.4, 31.2], ['BY', 'Belarus', '', 53.7, 27.9],
	['RU', 'Russia', 'Russian Federation', 61.5, 105.3], ['TR', 'Turkey', 'Türkiye|Turkiye', 39.0, 35.2],
	['IL', 'Israel', '', 31.0, 34.9], ['SA', 'Saudi Arabia', '', 23.9, 45.1], ['AE', 'United Arab Emirates', 'UAE', 23.4, 53.8],
	['IR', 'Iran', 'Islamic Republic of Iran', 32.4, 53.7], ['IQ', 'Iraq', '', 33.2, 43.7], ['EG', 'Egypt', '', 26.8, 30.8],
	['MA', 'Morocco', '', 31.8, -7.1], ['ZA', 'South Africa', '', -30.6, 22.9], ['NG', 'Nigeria', '', 9.1, 8.7],
	['CD', 'Democratic Republic of the Congo', 'DRC|DR Congo|Congo-Kinshasa', -4.0, 21.8], ['RW', 'Rwanda', '', -1.9, 29.9],
	['MZ', 'Mozambique', '', -18.7, 35.5], ['MG', 'Madagascar', '', -18.8, 46.9], ['ZM', 'Zambia', '', -13.1, 27.8],
	['ZW', 'Zimbabwe', '', -19.0, 29.2], ['KE', 'Kenya', '', -0.0, 37.9], ['ET', 'Ethiopia', '', 9.1, 40.5],
	['IN', 'India', '', 20.6, 79.0], ['PK', 'Pakistan', '', 30.4, 69.3], ['BD', 'Bangladesh', '', 23.7, 90.4],
	['LK', 'Sri Lanka', '', 7.9, 80.8], ['CN', 'China', "People's Republic of China|PRC|P.R. China|P.R.C.", 35.9, 104.2],
	['HK', 'Hong Kong', '', 22.3, 114.2], ['TW', 'Taiwan', 'Republic of China', 23.7, 121.0],
	['JP', 'Japan', '', 36.2, 138.3], ['KR', 'South Korea', 'Republic of Korea|Korea', 35.9, 127.8],
	['KP', 'North Korea', "Democratic People's Republic of Korea|DPRK", 40.3, 127.5], ['MN', 'Mongolia', '', 46.9, 103.8],
	['KZ', 'Kazakhstan', '', 48.0, 66.9], ['UZ', 'Uzbekistan', '', 41.4, 64.6], ['VN', 'Vietnam', 'Viet Nam', 14.1, 108.3],
	['TH', 'Thailand', '', 15.9, 101.0], ['MY', 'Malaysia', '', 4.2, 102.0], ['SG', 'Singapore', '', 1.35, 103.8],
	['ID', 'Indonesia', '', -0.8, 113.9], ['PH', 'Philippines', '', 12.9, 121.8], ['MM', 'Myanmar', 'Burma', 21.9, 95.9],
	['KH', 'Cambodia', '', 12.6, 105.0], ['LA', 'Laos', '', 19.9, 102.5], ['AU', 'Australia', '', -25.3, 133.8],
	['NZ', 'New Zealand', '', -40.9, 174.9]
];

export const COUNTRIES: Country[] = T.map(([iso, name, a, lat, lon]) => ({ iso, name, aliases: a ? a.split('|') : [], lat, lon }));
export const BY_ISO = new Map(COUNTRIES.map((c) => [c.iso, c]));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MATCHERS = COUNTRIES.flatMap((c) =>
	[c.name, ...c.aliases].map((n) => ({ iso: c.iso, re: new RegExp(`(^|[^A-Za-z])${escape(n)}(?![A-Za-z])`, n.length <= 3 ? '' : 'i') }))
);

/** ISO codes of every country named in a passage (rule step, no model). */
export function countriesIn(text: string): string[] {
	const found = new Set<string>();
	for (const m of MATCHERS) if (m.re.test(text)) found.add(m.iso);
	return [...found];
}
