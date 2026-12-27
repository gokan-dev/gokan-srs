import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { GrammarConjugationIndex, GrammarExample, GrammarPoint, Vocabulary } from '@gokan/dataset-schema';
import { englishView } from '@gokan/dataset-schema/english';
import { CONSTANTS } from '../../commons/constants';
import { formChoiceOf, hostGlossOf, hostVocabIdOf, hostWordOf } from './formChoice';

// What a form choice card's notes say over the real dataset (#358 staging review): a curated
// example's or a mined one's card names its options' meanings when the example links its host word
// (the lemma's own entry) or the conjugation index names it (hostVocabIdOf), else names the forms
// only, as it does where the meaning would mislead (hostWordOf). The curated cards left without a
// meaning are listed by id, so a dataset change that links (or unlinks) a host shows here.
const COMPILED = fileURLToPath(new URL('../../../dataset/compiled/', import.meta.url));
const LIMITS = { min: CONSTANTS.srs.grammar.minChoiceDistractors, max: CONSTANTS.srs.grammar.maxChoiceDistractors };

describe('a form choice card\'s meanings over the compiled dataset', () => {
    it('says what the options mean wherever the example or the conjugation index names its host word', () => {
        const view = englishView(COMPILED);
        // The dataset's own build typed each file; the English view gives back the shape the types describe.
        const conjugations = view.json('grammar/conjugations.json') as GrammarConjugationIndex;
        const points = readdirSync(`${COMPILED}grammar/points`).map(file => view.json(`grammar/points/${file}`) as GrammarPoint);
        const vocab = (id: string) => (existsSync(`${COMPILED}vocab/${id}.json`) ? view.json(`vocab/${id}.json`) as Vocabulary : null);

        const mined = (id: string) => (existsSync(`${COMPILED}grammar/mined/${id}.json`) ? view.json(`grammar/mined/${id}.json`) as GrammarExample[] : []);

        /** Each card's example, counted, its host's meaning looked up as hostGloss does (hostVocabIdOf, hostGlossOf). */
        const count = (examples: { point: GrammarPoint; example: GrammarExample }[]) => {
            let cards = 0;
            let withMeaning = 0;
            const unfound: string[] = [];
            for (const { point, example } of examples) {
                const form = conjugations[point.id]?.form;
                const choice = form ? formChoiceOf(example, form, LIMITS) : null;
                if (!choice || !example.host) continue;
                cards++;
                // Named only by design: hostWordOf's silence is not a missing meaning.
                if (!hostWordOf(example, choice)) continue;
                const word = hostVocabIdOf(example, choice, conjugations);
                const lemma = example.host.lemma;
                const found = !!word && ('gloss' in word || word.vocabIds.some(id => {
                    const entry = vocab(id);
                    return !!entry && hostGlossOf(entry, lemma, choice.kind, example.en) !== null;
                }));
                if (found) withMeaning++;
                else unfound.push(`${point.id} ${example.host.lemma}`);
            }
            return { cards, withMeaning, unfound };
        };
        const inflections = points.filter(p => p.kind === 'inflection');
        const curated = count(inflections.flatMap(point => point.examples.map(example => ({ point, example }))));
        const all = count(inflections.flatMap(point => [...point.examples, ...mined(point.id)].map(example => ({ point, example }))));
        // On 2026-12-23: 83 curated cards, 76 with meanings. Four name forms only by design (hostWordOf),
        // and the three below have a host neither the example nor the conjugation index names as itself
        // (速い is a spelling of 早い, やる and 話す have no drill item). With the mined examples: 1725
        // cards, 1277 with meanings, 239 without one the notes would give. Linking each host's lemma in
        // gokan-dataset would give them one.
        expect(curated.cards).toBeGreaterThan(80);
        expect(curated.withMeaning).toBeGreaterThanOrEqual(curated.cards - 7);
        expect(curated.unfound).toEqual(['n4-020 やる', 'n4-906 話す', 'n5-014 速い']);
        expect(all.cards).toBeGreaterThan(1700);
        // "For most words", as the changelog fragment says: about three cards in four.
        expect(all.withMeaning / all.cards).toBeGreaterThan(0.7);
    });
});
