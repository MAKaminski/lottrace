import { error } from '@sveltejs/kit';
import { AppError, pageError } from '#lib/server/http';
import { answerView } from '#lib/server/services/public';
// MW.answer.receive (view side): no account, the token is the only key. Dead links answer HTTP 410.
export const load = async ({ params, setHeaders }) => {
	try {
		setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
		return { view: await answerView(params.token) };
	} catch (e) {
		if (e instanceof AppError && e.status === 410) error(410, e.message);
		return pageError(e);
	}
};
