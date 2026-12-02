<script lang="ts">
	import { page } from '$app/state';
</script>
<div class="c" role="alert">
	<b>{page.status === 404 ? 'Not found' : page.status === 403 ? 'Not allowed' : 'Something went wrong'}</b>
	<p class="mu">{page.error?.message}</p>
	<a class="btn" href="/lots">Back to lots</a>
</div>
