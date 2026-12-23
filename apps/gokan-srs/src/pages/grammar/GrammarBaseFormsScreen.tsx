import type { GrammarBrowseIndex } from "@gokan/dataset-schema";
import { Page } from "../../components/Page";
import { MixedText } from "../../components/MixedText";
import { ListRow } from "../../components/ui/ListRow";
import { useAsyncData } from "../../hooks/useAsyncData";
import { GrammarService } from "../../services/grammar.service";
import { loadBaseForms } from "../../services/grammarBases";
import { drillPath } from "../../utils/navigation.utils";
import { looksIchidanPhrase } from "../../utils/grammarWordClass.utils";
import { GrammarHomeHeader } from "./GrammarHomeHeader";
import { StepPair } from "./GrammarFormation";

/**
 * Route /grammar/bases, the Grammar home's Base forms tab (issue #360): one row per base form (the
 * forms other points are built on), each with a godan verb made into it, drawn as How to form it draws
 * it (StepPair), each opening its drill. No verb count: every drill asks about as many, so it told the
 * rows apart by nothing. A tab rather than a section of Curriculum, which opens scrolled to
 * the learner's chapter, where a section at its top would rarely be seen.
 */
export function GrammarBaseFormsScreen() {
    const stats: GrammarBrowseIndex['stats'] | null = useAsyncData('grammar-browse-index', () => GrammarService.loadBrowseIndex()).data?.stats ?? null;
    const rows = useAsyncData('grammar-base-forms', loadBaseForms);

    return (
        <Page width="wide">
            <GrammarHomeHeader stats={stats} />
            <p className="type-support mb-6 max-w-prose">
                {`The forms other points are built on. Each drill asks one form of common verbs, including ${looksIchidanPhrase()}.`}
            </p>
            {rows.status === 'error' && <p className="type-support">Could not load the base forms.</p>}
            {rows.status === 'loading' && <p className="type-support">Loading the base forms...</p>}
            {rows.data && (
                <div className="grid gap-1 sm:grid-cols-2 border-y border-divider py-2" data-base-forms>
                    {rows.data.map(row => (
                        <ListRow key={row.id} to={drillPath({ kind: 'base', grammarId: row.id })}>
                            <span className="block font-sans text-base text-primary"><MixedText text={row.title} /></span>
                            {row.example && (
                                <span className="block font-mincho text-secondary" lang="ja"><StepPair pair={row.example} size="text-base" /></span>
                            )}
                        </ListRow>
                    ))}
                </div>
            )}
        </Page>
    );
}
