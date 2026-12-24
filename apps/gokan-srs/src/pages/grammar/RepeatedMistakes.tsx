import { DetailSection } from "../../components/detail/DetailSection";
import { MixedText } from "../../components/MixedText";
import { resultTextClass } from "../../components/quiz/quizStyles";
import type { GrammarMistakeRecord } from "../../models/grammarMistake.model";
import { causeHeading } from "../../services/exercise/diagnosis";
import { repeatedCauses, timesLabel } from "../../utils/grammarMistakes.utils";
import { formatShortDate } from "../../utils/time.utils";

/**
 * The causes named more than once on this point's cards (issue #359), most frequent first: each the
 * card's rule as its heading, then what was typed for what (the answer in the incorrect colour, the
 * form asked in primary, neither a link), then how often and when last. Nothing until one repeats.
 */
export function RepeatedMistakes({ grammarId, records }: { grammarId: string; records: readonly GrammarMistakeRecord[] | undefined }) {
    const causes = repeatedCauses(records, grammarId).flatMap(repeated => {
        const heading = causeHeading(repeated.cause);
        return heading ? [{ ...repeated, heading }] : [];
    });
    if (causes.length === 0) return null;
    return (
        <DetailSection title="Mistakes that repeat">
            <ul className="space-y-6">
                {causes.map(({ cause, heading, answers, count, last }) => (
                    <li key={cause} className="min-w-0">
                        <p className="min-w-0 font-sans text-base text-primary leading-relaxed"><MixedText text={heading} unbroken /></p>
                        <ul className="mt-1 space-y-0.5">
                            {answers.map(({ answer, expected }) => (
                                <li key={`${answer}\u0000${expected}`} className="font-sans text-sm text-secondary break-words">
                                    <span lang="ja" className={`font-gothic text-base ${resultTextClass('wrong')} break-all`}>{answer}</span>
                                    {' for '}
                                    <span lang="ja" className="font-gothic text-base text-primary">{expected}</span>
                                </li>
                            ))}
                        </ul>
                        <p className="type-meta mt-1 tabular-nums">{timesLabel(count)} · last on {formatShortDate(new Date(last))}</p>
                    </li>
                ))}
            </ul>
        </DetailSection>
    );
}
