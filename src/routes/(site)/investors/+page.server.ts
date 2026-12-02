import { error } from '@sveltejs/kit';
// /investors renders only when PUBLIC_SHOW_INVESTORS=true; scripts/check-investors.ts guards the build.
export const load = () => {
	if (process.env.PUBLIC_SHOW_INVESTORS !== 'true') error(404, 'Not found');
	return {};
};
