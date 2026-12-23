import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { answerSlot } from '../../test/fixtures';
import { ChoiceNotes } from './SlotChoices';

/** Each note's option and the colour it is written in, in the order shown. */
function notesOf(html: string): { text: string; tone: string }[] {
    return Array.from(html.matchAll(/<span lang="ja" class="font-gothic ([^"]*)">([^<]*)<\/span>/g), m => ({ tone: m[1] ?? '', text: m[2] ?? '' }));
}

describe('ChoiceNotes', () => {
    it('lists the right option first, in the correct colour, when it has a note (a form choice)', () => {
        const slot = answerSlot({
            accept: ['読めない'],
            choices: [
                { text: '読まない', note: "Casual negative (ない-form): doesn't read" },
                { text: '読めない', note: "Potential form, negative: can't read" },
                { text: '読まれない', note: "Passive form, negative: isn't read" },
            ],
        });
        expect(notesOf(renderToStaticMarkup(<ChoiceNotes slot={slot} />))).toEqual([
            { text: '読めない', tone: 'text-feedback-correct' },
            { text: '読まない', tone: 'text-primary' },
            { text: '読まれない', tone: 'text-primary' },
        ]);
    });

    it('lists only the wrong options on a choice card whose right one has no note', () => {
        const slot = answerSlot({ accept: ['ので'], choices: [{ text: 'ので' }, { text: 'のに', note: 'attaches as: Verb + のに' }] });
        expect(notesOf(renderToStaticMarkup(<ChoiceNotes slot={slot} />))).toEqual([{ text: 'のに', tone: 'text-primary' }]);
    });
});
