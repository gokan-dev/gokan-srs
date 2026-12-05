<script lang="ts">
  import GrammarJlptPage from '../../../../../pages/GrammarJlptPage.svelte';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<GrammarJlptPage {...data.props} />
