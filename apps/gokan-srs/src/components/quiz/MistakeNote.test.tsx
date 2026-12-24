import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { gradeExercise } from '../../services/exercise/grading';
import { askedFormOf } from '../../services/exercise/diagnosis';
import type { GradedExercise } from '../../services/exercise/types';
import { answerSlot } from '../../test/fixtures';
import { MistakeDrillOffer, MistakeNote } from './MistakeNote';

const asks = askedFormOf(
    { lemma: '書く', lemmaReading: 'かく', wordClass: 'godan', looksIchidan: false },
    { written: '書かない', reading: 'かかない', accepted: ['書かない', 'かかない'] },
);
const card: GradedExercise = { kind: 'conjugation', label: 'ない-form', cue: {}, slots: [answerSlot({ accept: ['書かない', 'かかない'], ...(asks ? { asks } : {}) })] };
// On a drill's card: a drill records no mistake, so no base-form drill is offered under it (issue #360).
const exercise = { host: { kind: 'grammar', grammarId: 'n5-906' }, mode: 'drill', slots: card.slots } as const;

describe('MistakeNote (issue 359)', () => {
    it('names the mistake, each form with its changed ending underlined', () => {
        const html = renderToStaticMarkup(<MistakeNote grade={gradeExercise(card, ['書けない'], [0])} />);
        expect(html).toContain('data-diagnosis');
        expect(html).toContain('You wrote the potential form (');
        expect(html).toContain('<span lang="ja" class="font-gothic whitespace-nowrap">書<span class="underline decoration-1 underline-offset-4">ける</span></span>');
    });

    it('draws nothing for a miss it cannot explain', () => {
        expect(renderToStaticMarkup(<MistakeNote grade={gradeExercise(card, ['食べない'], [0])} />)).toBe('');
    });

    it('offers no base-form drill on a drill\'s card', () => {
        expect(renderToStaticMarkup(<MistakeDrillOffer exercise={exercise} grade={gradeExercise(card, ['書けない'], [0])} />)).toBe('');
    });
});
