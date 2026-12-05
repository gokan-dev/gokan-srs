<script lang="ts">
  import VocabFrequencyPage from '../../../../../../pages/VocabFrequencyPage.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<VocabFrequencyPage {...data.props} />
