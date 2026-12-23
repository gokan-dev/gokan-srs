import { useNavigate } from "react-router-dom";
import { grammarExampleToSentence, targetRanges, wordsSplitAt } from "@gokan/dataset-schema";
import type { GrammarCardChooseSection, GrammarCardDialogueSection, GrammarCardFormsSection, GrammarCardSection, GrammarCardSoundsSection, GrammarExampleWord, GrammarReferenceCards } from "@gokan/dataset-schema";
import { InteractiveSentence } from "../../components/InteractiveSentence";
import { MixedText } from "../../components/MixedText";
import { Ruby } from "../../components/Ruby";
import { InflectedForm } from "../../components/quiz/InflectedForm";
import { stemChange } from "../../utils/stemEnding.utils";
import { vocabPath } from "../../utils/navigation.utils";

type Heading = 'h3' | 'h4';
/**
 * The background the card sits on, which a sideways scroll's edge covers and its focus ring's
 * offset are drawn in: `surface` inside a session's card (GrammarStage), `background` in the
 * curriculum (GrammarChapterBrowseScreen). It must match: a wrong one draws a band of the wrong
 * colour over the table's ends, which check:layout does not see.
 */
type Ground = 'background' | 'surface';

/**
 * A chapter's reference card (issue #361): its points side by side, one section each, as the
 * dataset writes them. Shown at the start of the chapter's block in a review and on the
 * chapter's page; `heading` is the level its section titles take there, `ground` the background it sits on (see `Ground`). A chapter without a card
 * shows nothing in its place (the caller draws nothing).
 */
export function GrammarReferenceSections({ card, heading, ground }: { card: GrammarReferenceCards[string]; heading: Heading; ground: Ground }) {
    return (
        <div className="space-y-10" data-reference-card>
            {card.sections.map((section, i) => <ReferenceSection key={`${section.type}-${i}`} section={section} heading={heading} ground={ground} id={i} />)}
        </div>
    );
}

function ReferenceSection({ section, heading, ground, id }: { section: GrammarCardSection; heading: Heading; ground: Ground; id: number }) {
    const Title = heading;
    const body = (() => {
        switch (section.type) {
            case 'forms': return <FormsTable section={section} ground={ground} />;
            case 'sounds': return <SoundsRows section={section} />;
            case 'choose': return <ChooseRows section={section} id={id} />;
            case 'dialogue': return <DialogueLines section={section} id={id} />;
        }
    })();
    return (
        <section data-reference-section={section.type}>
            <Title className="type-subsection mb-4"><MixedText text={section.title} /></Title>
            {body}
            {section.note && <p className="type-support leading-relaxed mt-3"><MixedText text={section.note} /></p>}
        </section>
    );
}

/** What a column says, as a heading starts: "let's" is headed "Let's". */
function capitalized(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * One word per row, one form per column, each form's changed ending underlined. Fits a desktop
 * card (the 16px column gap: five columns of 24px cut the widest at 1280px). Scrolls on its
 * own, never the page, if a phone is too narrow for it, with a shadow on the edge that hides
 * columns while it hides some (`scroll-fade`), so a cut-off table never reads as complete.
 */
function FormsTable({ section, ground }: { section: GrammarCardFormsSection; ground: Ground }) {
    return (
        // Focusable, so a keyboard reaches the columns the shadow says are hidden (Safari tabs into no scroll box on its own).
        // The ring stands off the table (an offset in the ground's colour), never touching its first and last glyphs.
        <div
            className={`max-w-full overflow-x-auto scroll-fade rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${ground === 'surface' ? 'scroll-fade-surface focus-visible:ring-offset-surface' : 'focus-visible:ring-offset-background'}`}
            data-scroll-fade
            tabIndex={0}
            role="group"
            aria-label={section.title}
        >
            <table className="text-left" lang="ja">
                <thead>
                    <tr>
                        <th scope="col" className="pb-1 pr-3 md:pr-4 font-sans font-normal"><span className="sr-only" lang="en">Word</span></th>
                        {section.columns.map(column => (
                            <th key={column.point} scope="col" lang="en" className="pb-1 pr-3 md:pr-4 last:pr-0 type-meta font-sans font-normal">{capitalized(column.says)}</th>
                        ))}
                    </tr>
                </thead>
                <tbody className="font-mincho text-base md:text-xl text-primary leading-loose">
                    {section.rows.map(row => (
                        <tr key={row.word}>
                            <th scope="row" className="pr-3 md:pr-4 font-normal text-secondary whitespace-nowrap"><Ruby text={row.word} reading={row.reading} tone="text-tertiary" /></th>
                            {row.forms.map((form, j) => (
                                <td key={j} className="pr-3 md:pr-4 last:pr-0 whitespace-nowrap">
                                    <InflectedForm written={form.written} reading={form.reading} ending={stemChange(row.word, form.written).formEnding} tone="text-tertiary" />
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/**
 * A godan verb's last kana in each of its sounds, the sound beside the form and underlined in it:
 * the kana before the last are the verb's stem, read as the dictionary form reads them.
 */
function SoundsRows({ section }: { section: GrammarCardSoundsSection }) {
    const stem = Array.from(section.word).slice(0, -1).join('');
    const stemReading = Array.from(section.reading).slice(0, -1).join('');
    return (
        <div lang="ja" className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 font-mincho text-xl text-primary leading-loose">
            {section.rows.flatMap(row => [
                <span key={`${row.sound}-sound`} className="font-gothic text-base text-tertiary">{row.sound}</span>,
                <span key={`${row.sound}-forms`} className="flex flex-wrap gap-x-6">
                    {row.forms.map(form => {
                        const chars = Array.from(form.written);
                        const at = Array.from(stem).length;
                        const ownsStem = form.written.startsWith(stem) && chars[at] === row.sound;
                        return (
                            <span key={form.point} className="whitespace-nowrap">
                                {ownsStem ? (
                                    <>
                                        <Ruby text={stem} reading={stemReading} tone="text-tertiary" />
                                        <span className="underline decoration-1 underline-offset-[6px]">{row.sound}</span>
                                        {chars.slice(at + 1).join('')}
                                    </>
                                ) : <Ruby text={form.written} reading={form.reading} tone="text-tertiary" />}
                            </span>
                        );
                    })}
                </span>,
            ])}
        </div>
    );
}

/** A sentence of a card, its words linked to their pages, each place of `target` highlighted. */
function CardSentence({ jp, en, words, target, id, size }: { jp: string; en: string; words: GrammarExampleWord[]; target?: string; id: string; size: 'text-xl' | 'text-lg' }) {
    const navigate = useNavigate();
    const ranges = target ? targetRanges(jp, target) : [];
    const sentence = grammarExampleToSentence({ jp, en, romaji: '', words: wordsSplitAt(words, ranges), patternWordIndices: [] }, id);
    return (
        <div className={`${size} text-primary`}>
            <InteractiveSentence
                sentence={sentence}
                onVocabClick={(vid) => void navigate(vocabPath(vid))}
                showFurigana={true}
                highlightRanges={ranges}
                keyboardLinks
            />
        </div>
    );
}

/** When to use each point: the situation, the sentence with the point highlighted, its English. */
function ChooseRows({ section, id }: { section: GrammarCardChooseSection; id: number }) {
    return (
        <ol className="space-y-5">
            {section.rows.map((row, i) => (
                <li key={`${row.point}-${i}`}>
                    <p className="mb-1 font-sans text-sm text-primary"><MixedText text={row.use} /></p>
                    <CardSentence jp={row.jp} en={row.en} words={row.words} target={row.target} id={`card-${id}-${i}`} size="text-xl" />
                    <p className="type-support">{row.en}</p>
                </li>
            ))}
        </ol>
    );
}

/** A short exchange: each speaker beside their line, its English under it. */
function DialogueLines({ section, id }: { section: GrammarCardDialogueSection; id: number }) {
    return (
        <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3">
            {section.lines.flatMap((line, i) => [
                <span key={`${i}-speaker`} className="type-meta pt-2">{line.speaker}</span>,
                <div key={`${i}-line`} className="min-w-0">
                    <CardSentence jp={line.jp} en={line.en} words={line.words} id={`card-${id}-line-${i}`} size="text-lg" />
                    <p className="type-support">{line.en}</p>
                </div>,
            ])}
        </div>
    );
}
