<script lang="ts">
	/**
	 * The one place the web says a talk is needed for any prize. It has no flag
	 * on purpose: the rule always holds, so the notice always shows. The words
	 * live in i18n (`missions.talkNotice`); the reminder email shows the same
	 * sentence and talk-notice.test.ts / talk_notice_test.go fail if it goes.
	 */
	import { locale } from '$lib/i18n/index.svelte';

	// Until a talk is done the notice is about the reader, so it weighs more.
	let { missing = false }: { missing?: boolean } = $props();
</script>

<p class="measure text-pretty text-graphite" class:font-medium={missing}>
	{locale.t.portal.missions.talkNotice}
</p>
