import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { fromColumns } from '@gokan/dataset-schema';
import type { GrammarConjugationIndex, GrammarPoint, Vocabulary } from '@gokan/dataset-schema';
import { englishView } from '@gokan/dataset-schema/english';
import { searchEntries } from '../../../scripts/searchEntries';
import { CONSTANTS } from '../../commons/constants';
import { wordIdOfLemma } from '../../utils/search.utils';
import { formChoiceOf, hostGlossOf, hostWordOf } from './formChoice';

// What a form choice card's notes say over the real dataset (#358 staging review): every curated
// example's card names its options' meanings, unless its host word is one the app cannot find
// (the list below, by id) or the meaning would mislead (hostWordOf: names only, by design).
const COMPILED = fileURLToPath(new URL('../../../dataset/compiled/', import.meta.url));
const LIMITS = { min: CONSTANTS.srs.grammar.minChoiceDistractors, max: CONSTANTS.srs.grammar.maxChoiceDistractors };

describe('a form choice card\'s meanings over the compiled dataset', () => {
    it('says what every option means, but where the host word cannot be found', () => {
        const view = englishView(COMPILED);
        // The dataset's own build typed each file; the English view gives back the shape the types describe.
        const conjugations = view.json('grammar/conjugations.json') as GrammarConjugationIndex;
        const rows = fromColumns(searchEntries(COMPILED).w);
        const points = readdirSync(`${COMPILED}grammar/points`).map(file => view.json(`grammar/points/${file}`) as GrammarPoint);
        const vocab = (id: string) => (existsSync(`${COMPILED}vocab/${id}.json`) ? view.json(`vocab/${id}.json`) as Vocabulary : null);

        let cards = 0;
        let withMeaning = 0;
        const unfound: string[] = [];
        for (const point of points.filter(p => p.kind === 'inflection')) {
            const form = conjugations[point.id]?.form;
            if (!form) continue;
            for (const example of point.examples) {
                const choice = formChoiceOf(example, form, LIMITS);
                if (!choice || !example.host) continue;
                cards++;
                const word = hostWordOf(example, choice);
                if (!word) continue;
                // As hostGloss does: the linked word, else the word the lemma names.
                const lemma = example.host.lemma;
                const glossOf = (id: string | null) => {
                    const entry = id ? vocab(id) : null;
                    return entry ? hostGlossOf(entry, lemma, choice.kind) : null;
                };
                if ('gloss' in word || glossOf(word.vocabId) || glossOf(wordIdOfLemma(rows, word.lemma))) withMeaning++;
                else unfound.push(`${point.id} ${example.host.lemma}`);
            }
        }
        // 83 cards and 78 with meanings on 2026-12-23: the other five name forms only, four by design (hostWordOf).
        expect(cards).toBeGreaterThan(80);
        expect(withMeaning).toBeGreaterThanOrEqual(cards - 5);
        // 速い is a spelling of 早い, with no row of its own in the word index.
        expect(unfound).toEqual(['n5-014 速い']);
    });
});
