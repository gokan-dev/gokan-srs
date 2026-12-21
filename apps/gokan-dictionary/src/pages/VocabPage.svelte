<script lang="ts">
  import type { VocabPageProps as Props } from '../lib/pageProps';
  import { CLOSENESS_LABEL, LOOKALIKES_SHOWN, formsClassOf, keigoLinesOf, keigoTagsSaid, japaneseRuns, shortGloss, frequencyBand, synonymsSearchable, frequencyTop, headwordOf, primaryPitchAccent, secondaryForm, summaryGloss, textbookLessonsLabel, wordFrequencyRank } from '@gokan/dataset-schema';
  import type { KeigoLine, Sentence } from '@gokan/dataset-schema';
  import { valueText, type DefinitionSense } from '@gokan/dataset-schema/text';
  import { pageLocale } from './pageLocale';
  import { langOnChinesePage } from '../lib/documentShell';
  import { meaningsOf, wordTextSummary, type SenseView } from '../lib/senses';
  import { sentenceRuns } from '../lib/furigana';
  import { VISIBLE_SENTENCES } from '../lib/sentenceOrder';
  import { PREVIEW_MEANINGS, PREVIEW_ROWS, type SynonymGroup } from '../lib/synonyms';
  import type { VocabSummary } from '../lib/types';
  import { alsoReadTerms } from '../lib/romaji';
  import { stepHref } from '../lib/kanjiOrders';
  import LinkedText from './LinkedText.svelte';
  import PageLayout from './PageLayout.svelte';
  import PitchAccent from './PitchAccent.svelte';
  import VocabEntryList from './VocabEntryList.svelte';
  import Chip from './Chip.svelte';
  import DetailTabs from './DetailTabs.svelte';
  import ConjugationForms from './ConjugationForms.svelte';
  import KeigoTable from './KeigoTable.svelte';
  import FuriganaToggle from './FuriganaToggle.svelte';
  import HowCommon from './HowCommon.svelte';
  import SectionSearch from './SectionSearch.svelte';
  import SentenceText from './SentenceText.svelte';
  import PlayButton from './PlayButton.svelte';

  let { vocab, orderStep, components, parents, sentences, synonyms, lookalikes, text, translations, withoutPage, romaji, keigo, voice }: Props = $props();

  // A page in another language links its own words only, and its kanji at English's pages, marked (lib/localeLinks.ts).
  const { urls, messages, linkLang, lang } = pageLocale();
  const words = messages.vocab;

  /** From 1024px, a Related list's first rows; the rest under "Show N more". The app's full page shows the same. */
  const RELATED_VISIBLE = 5;
  /** The Dict section's example sentences, as the app's. */
  const DICT_EXAMPLES = 2;
  /** The other words read the same named in the header's line, the rest counted: its romaji page lists them all. */
  const SHARED_ROMAJI_SHOWN = 3;

  const headword = $derived(headwordOf(vocab));
  // The other words "Also read" names, each by a term that tells it apart from this word and the rest (alsoReadTerms).
  const sharedNamed = $derived(romaji?.shared?.others.slice(0, SHARED_ROMAJI_SHOWN) ?? []);
  const sharedTerms = $derived(alsoReadTerms(shortGloss(vocab), sharedNamed.map(other => other.gloss)));
  // The primary reading's pitch accent, drawn over the reading when the dataset has one (always on
  // here); a word learned in kana gets its reading so drawn on a line under the kanji-spelling note.
  const pitch = $derived(primaryPitchAccent(vocab));
  // The step of a kanji order the word comes in at, on its range page: what no other dictionary
  // says, a fact of the header (#327). Kanji order pages are English's, so a page in another locale
  // links English's, marked (linkLang).
  const orderStepHref = $derived(orderStep && stepHref(urls, orderStep.order.id, orderStep.step, orderStep.orderLength));
  // The single most important fact on the page, beside the word: a reader who searched for it
  // wants the meaning immediately, not after scrolling to the Meanings section.
  // On a page in another language (text), its own: the first equivalents, else its first definition's first sense.
  const summary = $derived(text ? wordTextSummary(text) : summaryGloss(vocab.senses));
  // A page in another language lists its own sources' meanings (shown renderings only) before
  // English's, for now. In the template that block touches the next one, so English's page keeps
  // its whitespace (check:parity --expect identical).
  const chineseSenses = $derived(text?.definitions.flatMap(definition => definition.senses) ?? []);
  // A keigo line replaces the register label of the senses it covers ("Humble form of いる", not "humble").
  const meanings = $derived(meaningsOf(vocab.senses, keigoTagsSaid(vocab)));
  // Once atop Meanings when every sense reads the same, else under each sense it covers, by its index (the list renumbers).
  const keigoLines = $derived(keigoLinesOf(vocab, vocab.senses.length));
  const keigoUnlinked = $derived(new Set(keigo?.unlinked));
  const commonCount = $derived(meanings.visible.length + meanings.more.length);
  // English's meanings on a page in another language are marked as English, for a screen reader's voice.
  const englishLang = $derived(text ? 'en' : undefined);
  // A verb's or adjective's, only when the headword fits its class (formsClassOf).
  const wordClass = $derived(formsClassOf(headword, vocab.senses.flatMap(sense => sense.pos)));
  const examples = $derived(sentences.slice(0, DICT_EXAMPLES));
  const shownSentences = $derived(sentences.slice(0, VISIBLE_SENTENCES));
  /**
   * On the full page each sentence shows once: Examples is the first DICT_EXAMPLES of Sentences, so
   * Sentences starts after them there, those rows tab-only (`detail-preview`); a word with no
   * sentence past them keeps them in Sentences, and its Examples is tab-only instead. Either way
   * Sentences is one ordered list in tabs, and the full page has one furigana toggle, Sentences'.
   */
  const examplesTabOnly = $derived(sentences.length <= DICT_EXAMPLES);
  const moreSentences = $derived(sentences.slice(VISIBLE_SENTENCES));
  const unlinked = $derived(new Set(withoutPage?.words));
  const kanjiWithoutPage = $derived(new Set(withoutPage?.kanji));
  const hasKanji = $derived(vocab.writtenForm.containedKanji.length > 0);
  const hasMadeOfOrUsedIn = $derived(components.length > 0 || parents.length > 0);
  const rank = $derived(wordFrequencyRank(vocab));
  const band = $derived(frequencyBand(rank));
  const shownGroups = $derived(synonyms.groups.slice(0, PREVIEW_MEANINGS));
  const moreGroups = $derived(synonyms.groups.slice(PREVIEW_MEANINGS));
  // A section's search only past one page, as the app's (usePagedPanel): when it ships more rows than it shows before "Show N more".
  const searchSentences = $derived(moreSentences.length > 0);
  const searchSynonyms = $derived(synonymsSearchable(synonyms.groups, PREVIEW_MEANINGS));
  const searchRelated = $derived(components.length > RELATED_VISIBLE || parents.length > RELATED_VISIBLE);

  /**
   * The sections, in the app word page's names and order. Below 1024px each is a tab
   * (client/detailTabs.ts); its id is the URL hash the app uses for it, Dict's none.
   */
  const tabs = $derived([
    { id: 'dict', label: messages.detailTabs.dict },
    ...(sentences.length > 0 ? [{ id: 'sentences', label: messages.detailTabs.sentences }] : []),
    ...(synonyms.groups.length > 0 ? [{ id: 'synonyms', label: messages.detailTabs.synonyms }] : []),
    ...(hasKanji ? [{ id: 'kanji', label: messages.detailTabs.kanji }] : []),
    ...(hasMadeOfOrUsedIn ? [{ id: 'related', label: messages.detailTabs.related }] : []),
  ]);

  /**
   * A synonym as a word list row: the meanings the two words share as its gloss (English's, as the
   * app's description), which a search reads, and its label (= Interchangeable) as the row's note,
   * in the page's language, which a search does not.
   */
  const synonymEntries = (group: SynonymGroup): VocabSummary[] => group.words.map(word => ({
    id: word.id,
    word: word.word,
    ...(word.reading ? { reading: word.reading } : {}),
    gloss: word.shared,
    note: [`${CLOSENESS_LABEL[word.closeness].sign} ${words.closeness[word.closeness]}`],
  }));
  // Do not confuse with (#352): each look-alike a word row, its reason line as its note, in the page's language.
  const lookalikeEntries = $derived(lookalikes.map(({ row, reason }): VocabSummary => ({ ...row, note: messages.lookalikes.reason(reason) })));
  const linkedLookalikes = $derived(new Set(lookalikes.filter(lookalike => lookalike.linked).map(lookalike => lookalike.row.id)));
  const lookalikeHref = (entry: VocabSummary) => (linkedLookalikes.has(entry.id) ? urls.vocabPath(entry.id) : undefined);
  // The word's frequent forms (不思議に思う), as text with their counts: the dictionary has no filtered Sentences view.
  const patterns = $derived(vocab.patterns ?? []);
  // Closest synonyms as rows, each its word over the line saying how the two differ, once any pair has one (the app's rows).
  const closestNuanced = $derived(synonyms.closest?.words.some(word => word.nuance !== undefined) ?? false);
  const linkedKanji = $derived(vocab.writtenForm.containedKanji.filter(character => !kanjiWithoutPage.has(character)));

  /**
   * Each source once, by its name in the page's language: a section's credit line on a page in
   * another language. A source the catalog does not name fails the page, never shown as its id
   * (check-build.ts also holds every source in the text files to a name).
   */
  const sourceName = (id: string): string => {
    const name = messages.sources[id];
    if (name === undefined) throw new Error(`[vocab] source "${id}" has no name in the catalog (lib/messages, sources)`);
    return name;
  };
  const sourceNames = (ids: readonly string[]) => [...new Set(ids.map(sourceName))];
  const meaningsCredit = $derived(text ? words.credit([
    ...sourceNames([...text.definitions.map(definition => definition.source.source), ...text.equivalents.flatMap(equivalent => equivalent.sources.map(source => source.source))]),
    ...(meanings.visible.length > 0 ? [words.englishMeaningsSource] : []),
  ]) : null);
  // A block of sentences names the sources of the ones it shows: Tatoeba's, then each translation's.
  const sentencesCreditOf = (list: readonly Sentence[]) => (translations ? words.credit([...new Set([
    words.sentencesSource,
    ...sourceNames(list.flatMap(sentence => {
      const translation = translations[sentence.id];
      return translation && translation.lang !== 'en' ? [translation.source.source] : [];
    })),
  ])]) : null);
  const sentencesCredit = $derived(sentencesCreditOf(sentences));
  // Dict's Examples are Tatoeba's too, shown on their own in a tab below 1024px: they carry their credit.
  const examplesCredit = $derived(sentencesCreditOf(examples));
</script>

{#snippet senseList(views: SenseView[])}
  <ol class="sense-list" start={views[0].number} lang={englishLang}>
    {#each views as sense (sense.number)}
      <li>
        {#if sense.pos}<p class="sense-pos">{sense.pos}</p>{/if}
        {sense.glosses}{#each sense.labels as label (label)}<span class="sense-label">{label}</span>{/each}{#each keigoLines.bySense.get(sense.index) ?? [] as line, at (at)}{@render keigoLine(line)}{/each}
      </li>
    {/each}
  </ol>
{/snippet}

{#snippet keigoLine(line: KeigoLine)}
  <!-- In the page's language: under an English sense on a page in another language too, its words are the catalog's. -->
  <p class="meta keigo-line" lang={text ? lang : undefined}>{#if line.type === 'form'}<LinkedText parts={words.inKeigo.formOf(line.kind, line.plain.map(plain => ({ word: headwordOf(plain.forms), ...(keigoUnlinked.has(plain.id) ? {} : { href: urls.vocabPath(plain.id) }) })))} />{:else if line.type === 'pair'}{words.inKeigo.saidOf[line.side]}{:else}{words.inKeigo.word(line.kind)}{/if}</p>
{/snippet}

{#snippet localSenseList(senses: DefinitionSense[])}
  <ol class="sense-list">
    {#each senses as sense, index (index)}
      {@const glosses = sense.glosses.map(valueText).join('；')}
      <li>
        {#if sense.appliesToSpellings?.length || sense.appliesToReadings?.length}<p class="sense-applies" lang="ja">{[...(sense.appliesToSpellings ?? []), ...(sense.appliesToReadings ?? [])].join('、')}</p>{/if}
        <span lang={langOnChinesePage(glosses)}>{glosses}</span>{#each sense.tags ?? [] as tag, tagIndex (tagIndex)}<span class="sense-label" lang={langOnChinesePage(tag)}>{tag}</span>{/each}
      </li>
    {/each}
  </ol>
{/snippet}

{#snippet sentenceList(list: Sentence[], tabOnly = 0)}
  <ul class="sentence-list">
    {#each list as sentence, index (sentence.id)}
      {@const translation = translations?.[sentence.id]}
      <li class={index < tabOnly ? 'detail-preview' : undefined}>
        <SentenceText runs={sentenceRuns(sentence, { targetVocabId: vocab.id, unlinked })} audio={sentence.audio} {voice} />
        {#if translations}
          {#if translation}<p class="sentence-en" lang={translation.lang === 'en' ? 'en' : undefined}>{translation.text}</p>{/if}
        {:else if sentence.en[0]}<p class="sentence-en">{sentence.en[0].text}</p>{/if}
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet nuanceLine(nuance: string)}
  <!-- English, each Japanese run its own lang="ja" span (the app's MixedText): a run stays whole on its line. -->
  <span class="nuance-line" lang={englishLang}>{#each japaneseRuns(nuance) as run, index (index)}{#if run.japanese}<span lang="ja">{run.text}</span>{:else}{run.text}{/if}{/each}</span>
{/snippet}

{#snippet synonymGroup(group: SynonymGroup, rows: number | undefined)}
  <div class="synonym-group" data-search-group>
    <h3 class="synonym-group-title">{words.forMeaning(group.number)} · <span lang={englishLang}>{group.glosses}</span></h3>
    <VocabEntryList entries={synonymEntries(group)} visible={rows} more={words.showMore} />
  </div>
{/snippet}

<PageLayout trail={[{ label: messages.chrome.sections.vocab, href: urls.vocabIndexPath() }, { label: headword, jp: true }]} section="vocab" wide {voice}>
  <header class="entry-head">
    <!-- The word, its reading and (on an English page) its romaji on one baseline (issue 278), the line wrapping as a whole. -->
    <div class="entry-line">
      <h1 class="entry-word" lang="ja">{headword}</h1>
      {#if !vocab.usuallyKana}
        <!-- With its pitch accent, the button goes inside, after the first pattern: a second one wraps after it, never pushing it down. Without a clip, no button and no room left for one (pa-b). -->
        {#snippet play()}<PlayButton audio={vocab.audio} {voice} label={messages.chrome.play(headword)} inJapanese />{/snippet}
        <p class="entry-sub" lang="ja">{#if pitch && vocab.audio && voice}<PitchAccent accent={pitch} label={words.pitchAccent(pitch.downsteps)}>{@render play()}</PitchAccent>{:else if pitch}<PitchAccent accent={pitch} label={words.pitchAccent(pitch.downsteps)} />{:else}{vocab.reading.primary}{@render play()}{/if}</p>
      {/if}
      {#if romaji}<p class="entry-sub entry-romaji" lang="ja-Latn">{romaji.reading}</p>{/if}
      <!-- The other readings after the romaji, which is the primary reading's: before it, つま's (端 はし also …, つま hashi). No dot before them: the line's gap separates its items, and a wrapped line would open on it. -->
      {#if !vocab.usuallyKana && vocab.reading.alternatives.length > 0}<p class="entry-sub entry-also"><span class="meta" {lang}>{words.alsoRead} <span lang="ja">{vocab.reading.alternatives.join('、')}</span></span></p>{/if}
    </div>

    {#if vocab.usuallyKana}
      <!-- Learned in kana (ここ): the headword already is the reading, so name the kanji spelling. -->
      <p class="entry-sub">{words.usuallyKana} <span lang="ja">{secondaryForm(vocab)}</span><PlayButton audio={vocab.audio} {voice} label={messages.chrome.play(headword)} /></p>
    {/if}

    {#if vocab.usuallyKana && pitch}<p class="entry-sub entry-pitch"><PitchAccent accent={pitch} label={words.pitchAccent(pitch.downsteps)} /></p>{/if}

    {#if summary}<p class="entry-gloss" lang={text ? langOnChinesePage(summary) : undefined}>{summary}</p>{/if}

    {#if vocab.jlptLevel || vocab.writtenForm.alternatives.length > 0}
      <p class="chips">
        {#if vocab.jlptLevel}<Chip label={messages.jlptLabel(vocab.jlptLevel)} href={urls.vocabJlptPath(vocab.jlptLevel)} />{/if}
        {#if vocab.writtenForm.alternatives.length > 0}
          <span class="meta">{words.alsoWritten} <span lang="ja">{vocab.writtenForm.alternatives.join('、')}</span></span>
        {/if}
      </p>
    {/if}

    <!-- The facts row, as the app's header: how common the word is in words (its band says "common"), and where textbooks teach it. -->
    <dl class="entry-facts">
      <HowCommon label={words.howCommon.label} bars={band.bars} band={words.howCommon.bands[band.name]} reference={words.howCommon.reference(band.ranked && rank ? frequencyTop(rank) : null)} />
      {#if orderStep && orderStepHref}
        <!-- The words in one span: the link is a flex box, where a run after a marked order name would be its own item and lose its leading space. -->
        <div><dt>{words.kanjiOrder.label}</dt><dd><a href={orderStepHref} hreflang={linkLang(orderStepHref)}><span><LinkedText parts={words.kanjiOrder.step(orderStep.order, orderStep.step)} /></span></a></dd></div>
      {/if}
      {#if vocab.textbooks?.length}
        <!-- A textbook's name is English's (Genki L3), marked so on a page in another language. -->
        <div><dt>{words.textbooks}</dt><dd lang={text ? 'en' : undefined}>{textbookLessonsLabel(vocab.textbooks)}</dd></div>
      {/if}
    </dl>

    {#if romaji?.shared}
      <!-- Its romaji is shared (issue 278): the other words, and the page that sets them side by side. -->
      <p class="meta entry-romaji-shared"><LinkedText parts={words.sharedRomaji(
        { text: romaji.shared.romaji, href: urls.romajiPath(romaji.shared.romaji) },
        sharedNamed.map((other, at) => ({ word: other.word, gloss: sharedTerms[at] ?? '', href: urls.vocabPath(other.id) })),
        Math.max(0, romaji.shared.others.length - SHARED_ROMAJI_SHOWN),
      )} /></p>
    {/if}
  </header>

  <!--
    From 1024px the full page: Dict (with Forms), Sentences and Synonyms in the main column, the
    navigation aids (Kanji, Related) aside.
  -->
  <DetailTabs {tabs} label={messages.detailTabs.label} />

  <div class="entry-layout" data-detail-panels>
    <div class="entry-main">
      <div id="dict" class="detail-panel" data-default-panel>
        <section class="section">
          <h2>{words.sections.meanings}</h2>
          {#if text}
            {#if chineseSenses.length > 0}<h3 class="sense-group-label">{messages.meaningGroups.definitions}</h3>{@render localSenseList(chineseSenses)}{/if}
            {#if text.equivalents.length > 0}<h3 class="sense-group-label">{messages.meaningGroups.equivalents}</h3><p class="sense-equivalents">{#each text.equivalents as equivalent, index (index)}{index > 0 ? '、' : ''}<span lang={langOnChinesePage(equivalent.text)}>{equivalent.text}</span>{/each}</p>{/if}
            {#if meanings.visible.length > 0}<h3 class="sense-group-label">{messages.meaningGroups.english}</h3>{/if}
          {/if}{#if keigoLines.atop}{@render keigoLine(keigoLines.atop)}{/if}{#if meanings.visible.length > 0}{@render senseList(meanings.visible)}{/if}
          {#if meanings.more.length > 0}
            <details class="disclosure">
              <summary>{words.showAllMeanings(commonCount)}</summary>
              {@render senseList(meanings.more)}
            </details>
          {/if}
          {#if meanings.rare.length > 0}
            <details class="disclosure">
              <summary>{words.rareMeanings(meanings.rare.length)}</summary>
              {@render senseList(meanings.rare)}
            </details>
          {/if}
          {#if meaningsCredit}<p class="meta source-credit">{meaningsCredit}</p>{/if}
        </section>

        <!-- The set the word belongs to in keigo, the same on every word of it (いる, おる, いらっしゃる), or a family word's pair. -->
        {#if keigo?.table}
          <section id="keigo" class="section">
            <h2>{words.sections.inKeigo}</h2>
            <KeigoTable table={keigo.table} unlinked={keigoUnlinked} />
          </section>
        {/if}

        {#if patterns.length > 0}
          <section class="section">
            <h2>{words.sections.commonPatterns}</h2>
            <ul class="pattern-list">
              {#each patterns as pattern (pattern.text)}
                <li><span lang="ja">{pattern.text}</span> <span class="meta">{messages.count(pattern.sentences, 'sentence')}</span></li>
              {/each}
            </ul>
          </section>
        {/if}

        {#if examples.length > 0}
          <section class="section" class:detail-preview={examplesTabOnly}>
            <div class="section-head">
              <h2>{words.sections.examples}</h2>
              <!-- In its tab only: the full page has Sentences' toggle, one for the page. -->
              <span class="detail-preview"><FuriganaToggle /></span>
            </div>
            {@render sentenceList(examples)}
            {#if examplesCredit}<p class="meta source-credit">{examplesCredit}</p>{/if}
          </section>
        {/if}

        <!-- Under Examples, in Dict (no tab of its own): how the word conjugates beside how it is used. -->
        {#if wordClass}
          <section id="forms" class="section">
            <h2>{words.sections.forms}</h2>
            <ConjugationForms word={headword} reading={vocab.reading.primary} {wordClass} romaji={romaji !== undefined} />
          </section>
        {/if}

        {#if synonyms.closest}
          <section class="section">
            <h2>{words.sections.closestSynonyms}</h2>
            {#if closestNuanced}
              <ul class="nuance-list">
                {#each synonyms.closest.words as word (word.id)}
                  <li><a href={urls.vocabPath(word.id)}><span class="nuance-head"><span aria-hidden="true">{CLOSENESS_LABEL[word.closeness].sign}</span><span class="visually-hidden">{words.closeness[word.closeness]}:</span><span lang="ja">{word.word}</span>{#if word.reading}<span lang="ja" class="nuance-reading">{word.reading}</span>{/if}</span>{#if word.nuance}{@render nuanceLine(word.nuance)}{/if}</a></li>
                {/each}
              </ul>
            {:else}
              <VocabEntryList entries={synonymEntries(synonyms.closest)} />
            {/if}
            <p class="meta">{words.forMeaning(synonyms.closest.number)} · <span lang={englishLang}>{synonyms.closest.glosses}</span></p>
          </section>
        {/if}

        <!-- Right after Closest synonyms, apart from it: a look-alike is about the written form, a synonym about the meaning. -->
        {#if lookalikeEntries.length > 0}
          <section class="section">
            <h2>{messages.lookalikes.title}</h2>
            <VocabEntryList entries={lookalikeEntries} visible={LOOKALIKES_SHOWN} more={messages.lookalikes.showMore} href={lookalikeHref} />
          </section>
        {/if}
      </div>

      {#if sentences.length > 0}
        <section id="sentences" class="section detail-panel" data-section-searchable>
          <div class="section-head">
            <h2>{words.sections.sentences}</h2>
            <FuriganaToggle />
          </div>
          {#if searchSentences}<SectionSearch label={words.search.sentences} placeholder={words.search.placeholders.sentences} />{/if}
          {@render sentenceList(shownSentences, examplesTabOnly ? 0 : examples.length)}
          {#if moreSentences.length > 0}
            <details class="disclosure">
              <summary>{words.showMore(moreSentences.length)}</summary>
              {@render sentenceList(moreSentences)}
            </details>
          {/if}
          {#if sentencesCredit}<p class="meta source-credit">{sentencesCredit}</p>{/if}
        </section>
      {/if}

      {#if synonyms.groups.length > 0}
        <section id="synonyms" class="section detail-panel" data-section-searchable>
          <h2>{words.sections.synonyms}</h2>
          {#if searchSynonyms}<SectionSearch label={words.search.synonyms} placeholder={words.search.placeholders.synonyms} />{/if}
          {#each shownGroups as group (group.number)}{@render synonymGroup(group, PREVIEW_ROWS)}{/each}
          {#if moreGroups.length > 0}
            <details class="disclosure">
              <summary>{words.showMoreMeanings(moreGroups.length)}</summary>
              {#each moreGroups as group (group.number)}{@render synonymGroup(group, undefined)}{/each}
            </details>
          {/if}
          {#if synonyms.left > 0}<p class="meta">{words.synonymsNotListed(synonyms.left)}</p>{/if}
        </section>
      {/if}
    </div>

    {#if hasKanji || hasMadeOfOrUsedIn}
      <aside class="entry-aside">
        {#if hasKanji}
          <section id="kanji" class="section detail-panel">
            <h2>{words.sections.kanji}</h2>
            <ul class="kanji-tiles">
              {#each vocab.writtenForm.containedKanji as character, index (index)}
                <li>{#if kanjiWithoutPage.has(character)}<span lang="ja">{character}</span>{:else}<a href={urls.kanjiPath(character)} hreflang={linkLang(urls.kanjiPath(character))} lang="ja">{character}</a>{/if}</li>
              {/each}
            </ul>
            {#if linkedKanji.length > 0 && linkLang(urls.kanjiPath(linkedKanji[0]))}<p class="meta">{words.kanjiInEnglish}</p>{/if}
          </section>
        {/if}

        {#if hasMadeOfOrUsedIn}
          <section id="related" class="section detail-panel" data-section-searchable>
            <h2>{words.sections.related}</h2>
            {#if searchRelated}<SectionSearch label={words.search.related} placeholder={words.search.placeholders.related} />{/if}
            {#if components.length > 0}
              <div data-search-group>
                <h3 class="related-title">{words.sections.madeOf}</h3>
                <VocabEntryList entries={components} visible={RELATED_VISIBLE} stacked more={words.showMore} />
              </div>
            {/if}
            {#if parents.length > 0}
              <div data-search-group>
                <h3 class="related-title">{words.sections.usedIn}</h3>
                <VocabEntryList entries={parents} visible={RELATED_VISIBLE} stacked more={words.showMore} />
              </div>
            {/if}
          </section>
        {/if}
      </aside>
    {/if}
  </div>
</PageLayout>
