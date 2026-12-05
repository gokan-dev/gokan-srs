<script lang="ts">
  import KanjiJlptPage from '../../../../../pages/KanjiJlptPage.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<KanjiJlptPage {...data.props} />
