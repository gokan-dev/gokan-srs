import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { GrammarConjugationIndex, GrammarPoint } from '@gokan/dataset-schema';
import { englishView } from '@gokan/dataset-schema/english';
import { formLabelOfDrill, formName } from './diagnosis';

// A diagnosis calls a form what its lesson calls it (issue #359): the name in its brackets when it
// has one ("Casual negative (ない-form)" is the ない-form), else the name itself, lower-cased inside
// a sentence. Held here against the compiled dataset, so a lesson renamed shows.
const COMPILED = fileURLToPath(new URL('../../../dataset/compiled/', import.meta.url));

const inSentence = (name: string) => /\(([^()]*-form)\)/.exec(name)?.[1] ?? name.replace(/^\p{Lu}/u, c => c.toLowerCase());

describe('the forms a diagnosis names, against the lessons', () => {
    it('names every verb form a lesson teaches as the lesson does', () => {
        const view = englishView(COMPILED);
        // The dataset's own build typed each file; the English view gives back the shape the types describe.
        const conjugations = view.json('grammar/conjugations.json') as GrammarConjugationIndex;
        const points = readdirSync(`${COMPILED}grammar/points`).map(file => view.json(`grammar/points/${file}`) as GrammarPoint);
        const checked: string[] = [];
        for (const [id, entry] of Object.entries(conjugations)) {
            const label = formLabelOfDrill(entry.form);
            const name = points.find(p => p.id === id)?.name;
            if (!label || !name) continue;
            expect({ id, name: formName(label) }).toEqual({ id, name: inSentence(name) });
            checked.push(id);
        }
        // Every verb form the drills teach that the rule table has, from the ない-form to the potential.
        expect(checked.length).toBeGreaterThanOrEqual(15);
    });
});
