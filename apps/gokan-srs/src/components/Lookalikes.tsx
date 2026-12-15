import { useMemo, useState, type ReactNode } from "react";
import { summaryGloss, type Kanji, type Vocabulary } from "@gokan/dataset-schema";
import { useQuiz } from "../context/useQuiz";
import { useAsyncData } from "../hooks/useAsyncData";
import { listedSynonymsOf } from "../services/exercise/wordRelation";
import { VocabularyService } from "../services/vocabulary.service";
import { vocabLearningStatus } from "../utils/learningStatus.utils";
import { kanjiLookalikeReason, wordLookalikeReason } from "../utils/lookalike.utils";
import { kanjiPath, vocabPath } from "../utils/navigation.utils";
import { DetailSection } from "./detail/DetailSection";
import { KanjiTile } from "./KanjiTile";
import { MixedText } from "./MixedText";
import { StatusDot } from "./StatusDot";
import { ListRow } from "./ui/ListRow";
import { TextButton } from "./ui/TextButton";

/**
 * "Do not confuse with" on a kanji's and a word's page (issue #338): the dataset's look-alikes,
 * in its order (by `mixup`), each with why it is listed. Visual, apart from the Synonyms card.
 */

/** Shown before "Show N more": a list runs to 23, and the first few are the likeliest mix-ups. */
export const LOOKALIKES_SHOWN = 3;

const TITLE = 'Do not confuse with';

/** The first few, the rest behind one "Show N more"; the count beside the title when some are hidden. */
function useFirstFew<T>(items: readonly T[]) {
    const [all, setAll] = useState(false);
    const hidden = all ? 0 : Math.max(0, items.length - LOOKALIKES_SHOWN);
    return {
        shown: hidden > 0 ? items.slice(0, LOOKALIKES_SHOWN) : items,
        count: items.length > LOOKALIKES_SHOWN ? items.length : undefined,
        more: hidden > 0 ? <TextButton onClick={() => setAll(true)} className="mt-3">Show {hidden.toLocaleString('en-US')} more</TextButton> : null,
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
    const others = useAsyncData(key || null, async () => {
        const found = await Promise.all(shown.map(entry => VocabularyService.loadKanji(entry.character)));
        return new Map(found.flatMap(other => (other ? [[other.character, other] as const] : [])));
    }, { keepPrevious: true }).data;
    if (shown.length === 0) return null;
    return (
        <DetailSection title={TITLE} {...(count !== undefined ? { count } : {})}>
            <ul className="flex flex-col gap-4" data-lookalikes>
                {shown.map(entry => {
                    const other = others?.get(entry.character);
                    return (
                        <li key={entry.character} className="flex items-start gap-4 min-w-0">
                            <span className="shrink-0">
                                <KanjiTile glyph={entry.character} to={kanjiPath(entry.character)} {...(known?.has(entry.character) ? { caption: 'Known' } : {})} />
                            </span>
                            <div className="min-w-0 flex-1">
                                {other && <p className="type-body">{other.meanings.join(', ')}</p>}
                                <Reason text={kanjiLookalikeReason(kanji, entry, other)} />
                            </div>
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
    const glossOf = new Map((others ?? []).map(other => [other.id, summaryGloss(other.senses)]));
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
                    const gloss = glossOf.get(entry.id);
                    return (
                        <ListRow key={entry.id} to={vocabPath(entry.id)} lookup={{ kind: 'word', vocabId: entry.id }} trailing={statusOf(entry.id)}>
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 min-w-0">
                                <span lang="ja" className="font-mincho text-lg text-primary shrink-0">{entry.w}</span>
                                <span lang="ja" className="font-gothic text-sm text-secondary truncate">{entry.r}</span>
                            </div>
                            {gloss && <div className="type-support truncate">{gloss}</div>}
                            <Reason text={wordLookalikeReason(entry, synonymIds)} />
                        </ListRow>
                    );
                })}
            </div>
            {more}
        </DetailSection>
    );
}
