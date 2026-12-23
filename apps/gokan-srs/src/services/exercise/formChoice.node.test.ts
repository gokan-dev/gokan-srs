import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { GrammarConjugationIndex, GrammarPoint, Vocabulary } from '@gokan/dataset-schema';
import { englishView } from '@gokan/dataset-schema/english';
import { CONSTANTS } from '../../commons/constants';
import { formChoiceOf, hostGlossOf, hostWordOf } from './formChoice';

// What a form choice card's notes say over the real dataset (#358 staging review): a curated
// example's card names its options' meanings when the example links its host word (the lemma's own
// entry), else names the forms only, as it does where the meaning would mislead (hostWordOf).
// The cards left without a meaning are listed by id, so a dataset change that links (or unlinks)
// a host shows here.
const COMPILED = fileURLToPath(new URL('../../../dataset/compiled/', import.meta.url));
const LIMITS = { min: CONSTANTS.srs.grammar.minChoiceDistractors, max: CONSTANTS.srs.grammar.maxChoiceDistractors };

describe('a form choice card\'s meanings over the compiled dataset', () => {
    it('says what the options mean wherever the example links its host word', () => {
        const view = englishView(COMPILED);
        // The dataset's own build typed each file; the English view gives back the shape the types describe.
        const conjugations = view.json('grammar/conjugations.json') as GrammarConjugationIndex;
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
                // As hostGloss does: the linked word only.
                const entry = 'gloss' in word || !word.vocabId ? null : vocab(word.vocabId);
                if ('gloss' in word || (entry && hostGlossOf(entry, example.host.lemma, choice.kind))) withMeaning++;
                else unfound.push(`${point.id} ${example.host.lemma}`);
            }
        }
        // 83 cards and 75 with meanings on 2026-12-23: four name forms only by design (hostWordOf), and
        // the four below have a host the example does not link as itself (話せる links 話せる's own
        // entry, 速い is a spelling of 早い). Linking each host's lemma in gokan-dataset would give them one.
        expect(cards).toBeGreaterThan(80);
        expect(withMeaning).toBeGreaterThanOrEqual(cards - 8);
        expect(unfound).toEqual(['n4-020 やる', 'n4-906 話す', 'n4-906 作る', 'n5-014 速い']);
    });
});
