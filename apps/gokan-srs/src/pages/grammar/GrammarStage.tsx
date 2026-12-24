import { useEffect, useRef } from "react";
import type { FormEvent, ReactNode } from "react";
import type { GrammarStage, GrammarStageChapter, UpcomingChapter } from "../../context/quiz/grammarStageSelectors";
import { useResponsive } from "../../context/Responsive/useResponsive";
import { MixedText } from "../../components/MixedText";
import { QuizCardFrame } from "../../components/quiz/QuizCardFrame";
import { ContinueButton } from "../../components/quiz/QuizButtons";
import { CardDivider, CardSection } from "../../components/ui/CardSection";
import { GrammarService } from "../../services/grammar.service";
import { useAsyncData } from "../../hooks/useAsyncData";
import { GrammarReferenceSections } from "./GrammarReferenceCard";

/**
 * The line over a review card, as wide as the card (issue #354): which stage the card is
 * in, the mix of the chapters that hold or one chapter's block, and where it is in that
 * stage. The session counter above stays the whole session's.
 */
export function GrammarStageLine({ stage }: { stage: Extract<GrammarStage, { kind: 'mixed' | 'chapter' }> }) {
    return (
        <div className="w-full max-w-2xl mx-auto mb-3 flex items-baseline justify-between gap-3" data-review-stage>
            <p className="min-w-0 font-sans text-sm">
                {stage.kind === 'mixed' ? (
                    <><span className="type-label">Mixed review</span><span className="type-meta"> · chapters you know well</span></>
                ) : (
                    <><span className="type-meta">Chapter {stage.chapter.number} · </span><span className="type-label"><MixedText text={stage.chapter.title} /></span></>
                )}
            </p>
            <span className="type-meta tabular-nums shrink-0">{stage.position} of {stage.total}</span>
        </div>
    );
}

/**
 * The pause between the stages: the mix is done, and the chapters not settled yet come
 * next, one at a time, each with how many cards it has left. Waits for Continue (Enter
 * too), in the session card's frame: a deliberate pause, not a card the queue grades.
 * A move from one chapter's block to the next is shown only by the stage line.
 */
export function GrammarStageChange({ upcoming, onContinue }: { upcoming: UpcomingChapter[]; onContinue: () => void }) {
    const { submit, button } = useContinueCard(onContinue);
    return (
        <QuizCardFrame onSubmit={submit}>
            <CardSection>
                <p className="type-label mb-1 text-center">Mixed review done</p>
                <h2 className="type-section text-center leading-snug text-balance">Next, one chapter at a time</h2>
                <p className="type-support text-center mt-2 max-w-sm mx-auto">
                    These chapters are still new. Each is reviewed on its own until you know it well, then it joins the mix.
                </p>
            </CardSection>
            <CardSection>
                <ol className="flex flex-col divide-y divide-divider border-y border-divider" data-upcoming-chapters>
                    {upcoming.map(({ chapter, cards }) => (
                        <li key={chapter.id} className="py-3 flex items-baseline justify-between gap-3">
                            <span className="min-w-0">
                                <span className="type-meta block">Chapter {chapter.number}</span>
                                <span className="type-subsection"><MixedText text={chapter.title} /></span>
                            </span>
                            <span className="type-meta tabular-nums shrink-0">{cards === 1 ? '1 card' : `${cards} cards`}</span>
                        </li>
                    ))}
                </ol>
            </CardSection>
            <CardSection>{button}</CardSection>
        </QuizCardFrame>
    );
}

/**
 * A chapter's reference card at the start of its block in a review (issue #361): "New chapter",
 * its title and the card, then Continue (Enter too). Only the title: the chapter's summary opens
 * its first point's lesson. Shown once a session, in the session card's frame.
 */
export function GrammarChapterCard({ chapter, onContinue }: { chapter: GrammarStageChapter; onContinue: () => void }) {
    const { submit, button } = useContinueCard(onContinue);
    const card = useAsyncData('reference-cards', () => GrammarService.loadReferenceCards()).data?.[chapter.id];
    return (
        <QuizCardFrame onSubmit={submit}>
            <div className="mb-10" data-chapter-card>
                <p className="type-meta">New chapter</p>
                <h2 className="font-serif text-2xl text-primary leading-snug mt-1"><MixedText text={chapter.title} /></h2>
            </div>
            {card && <GrammarReferenceSections card={card} heading="h3" ground="surface" />}
            <CardDivider />
            {button}
        </QuizCardFrame>
    );
}

/**
 * A pause card's way on, for both pauses above: its Continue, focused once shown without scrolling
 * (on a phone the focus would otherwise jump the page to the button, past what the card says), and
 * the form's submit, so Enter continues too. Enter's key is shown only off a phone.
 */
function useContinueCard(onContinue: () => void): { submit: (e: FormEvent) => void; button: ReactNode } {
    const { isMobile } = useResponsive();
    const buttonRef = useRef<HTMLButtonElement>(null);
    useEffect(() => { buttonRef.current?.focus({ preventScroll: true }); }, []);
    const submit = (e: FormEvent) => {
        e.preventDefault();
        onContinue();
    };
    return { submit, button: <ContinueButton buttonRef={buttonRef} showEnterKey={!isMobile} /> };
}
