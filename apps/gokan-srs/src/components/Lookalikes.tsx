import { useMemo, useState, type ReactNode } from "react";
import { kanjiLookalikeReason, wordLookalikeReason, type Kanji, type Vocabulary } from "@gokan/dataset-schema";
import { useQuiz } from "../context/useQuiz";
import { useAsyncData } from "../hooks/useAsyncData";
import { listedSynonymsOf } from "../services/exercise/wordRelation";
import { VocabularyService } from "../services/vocabulary.service";
import { vocabLearningStatus } from "../utils/learningStatus.utils";
import { firstFew, lookalikeReasonText } from "../utils/lookalike.utils";
import { vocabPath } from "../utils/navigation.utils";
import { DetailSection } from "./detail/DetailSection";
import { KanjiSummary } from "./KanjiSummary";
import { MixedText } from "./MixedText";
import { ShowMoreButton } from "./search/ShowMore";
import { SecondaryForm } from "./SecondaryForm";
import { StatusDot } from "./StatusDot";
import { ListRow } from "./ui/ListRow";

/**
 * "Do not confuse with" on a kanji's and a word's page (issue #338): the dataset's look-alikes,
 * in its order (by `mixup`), each with why it is listed. Visual, apart from the Synonyms card.
 */

const TITLE = 'Do not confuse with';

/** The first few, the rest behind one "Show N more". */
function useFirstFew<T>(items: readonly T[]) {
    const [all, setAll] = useState(false);
    const { shown, count, hidden } = firstFew(items.length, all);
    return {
        shown: items.slice(0, shown),
        count,
        more: hidden > 0 ? <ShowMoreButton count={hidden} onClick={() => setAll(true)} className="mt-3" /> : null,
    };
}

function Reason({ text }: { text: string }) {
    return <p className="type-meta"><MixedText text={text} unbroken /></p>;
}

/** A kanji's look-alikes: each a tile ("Known" under it when the learner knows it), its meaning and why. Nothing when it has none. */
export function KanjiLookalikes({ kanji }: { kanji: Kanji }) {
    const { state } = useQuiz();
    const known = state.progress?.kanjiKnowledge.kanjiSet;
    const { shown, count, more } = useFirstFew(kanji.lookalikes ?? []);
    // Only the shown kanji's files: each names its meaning, and the reading and radical the two share.
    const key = shown.map(entry => entry.character).join('');
    const load = useAsyncData(key || null, async () => {
        const found = await Promise.all(shown.map(entry => VocabularyService.loadKanji(entry.character)));
        return new Map(found.flatMap(other => (other ? [[other.character, other] as const] : [])));
    }, { keepPrevious: true });
    const others = load.data;
    if (shown.length === 0) return null;
    return (
        <DetailSection title={TITLE} {...(count !== undefined ? { count } : {})}>
            <ul className="flex flex-col gap-4" data-lookalikes>
                {shown.map(entry => {
                    const other = others?.get(entry.character);
                    return (
                        <li key={entry.character}>
                            {/* No readings and no Not known line: the reason says what the two share. */}
                            <KanjiSummary
                                glyph={entry.character}
                                kanji={other ?? (load.status === 'loading' ? 'loading' : null)}
                                known={undefined}
                                readings={false}
                                {...(known?.has(entry.character) ? { caption: 'Known' } : {})}
                            >
                                <Reason text={lookalikeReasonText(kanjiLookalikeReason(kanji, entry, other))} />
                            </KanjiSummary>
                        </li>
                    );
                })}
            </ul>
            {more}
        </DetailSection>
    );
}

/** A word's look-alikes: each a row with its reading, meaning and why, and its status when the learner studies it. Nothing when it has none. */
export function WordLookalikes({ vocab }: { vocab: Vocabulary }) {
    const { state } = useQuiz();
    const { shown, count, more } = useFirstFew(vocab.lookalikes ?? []);
    const synonymIds = useMemo(() => new Set(listedSynonymsOf(vocab).map(synonym => synonym.vocabId)), [vocab]);
    const ids = shown.map(entry => entry.id);
    const others = useAsyncData(ids.join(',') || null, () => VocabularyService.loadVocabs(ids), { keepPrevious: true }).data;
    const byId = new Map((others ?? []).map(other => [other.id, other]));
    if (shown.length === 0) return null;
    const statusOf = (id: string): ReactNode => {
        const progress = state.progress?.learningQueue.find(p => p.vocabId === id);
        // An unstudied word shows nothing, not Learn: the section is about telling the words apart.
        return progress?.introductionAt ? <StatusDot status={vocabLearningStatus(progress, state.settings ?? undefined)} /> : undefined;
    };
    return (
        <DetailSection title={TITLE} {...(count !== undefined ? { count } : {})}>
            <div className="flex flex-col -mx-3" data-lookalikes>
                {shown.map(entry => {
                    const other = byId.get(entry.id);
                    // The first sense, comma-joined, like every other word row (Related, a kanji's Words).
                    const gloss = other?.senses[0]?.glosses.join(', ');
                    return (
                        <ListRow key={entry.id} to={vocabPath(entry.id)} lookup={{ kind: 'word', vocabId: entry.id }} trailing={statusOf(entry.id)}>
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 min-w-0">
                                {/* `w`, not headwordOf: a word learned in kana is never paired (LOOKALIKES.md, D14), so `w` is always the form to show. */}
                                <span lang="ja" className="jp-headword shrink-0">{entry.w}</span>
                                <SecondaryForm vocab={other} pending={entry.r} />
                            </div>
                            {gloss && <div className="type-support truncate">{gloss}</div>}
                            <Reason text={lookalikeReasonText(wordLookalikeReason(entry, synonymIds))} />
                        </ListRow>
                    );
                })}
            </div>
            {more}
        </DetailSection>
    );
}
