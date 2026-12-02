import { publicSample } from '#lib/server/services/public';
// Public home page: the hero table is the same seed data the live demo shows.
export const load = async () => {
	try {
		return { sample: await publicSample(), sampleError: false };
	} catch (e) {
		console.error('home sample', e);
		return { sample: null, sampleError: true };
	}
};
