<script lang="ts">
  import VocabCommonPage from '../../../../pages/VocabCommonPage.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<VocabCommonPage {...data.props} />
