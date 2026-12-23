import { Link } from "react-router-dom";
import { useQuiz } from "../../context/useQuiz";
import { useAsyncData } from "../../hooks/useAsyncData";
import { GrammarService } from "../../services/grammar.service";
import { baseFormNamesOf, hasBaseDrill, loadRootBase } from "../../services/grammarBases";
import { causeHeading } from "../../services/exercise/diagnosis";
import { baseOfferOf, type BaseOffer } from "../../utils/grammarBase.utils";
import { drillPath } from "../../utils/navigation.utils";
import { MixedText } from "../MixedText";

/** The offer, once its base is known to have a drill: the offer itself, the cause as the card names it, and the base's name. */
interface LoadedOffer {
    offer: BaseOffer;
    heading: string;
    name: string;
}

/**
 * Whether a miss on screen points at one base form, loaded: each recorded point's root base (only
 * the records with the miss's cause), then the rule (baseOfferOf), then the base's drill and name.
 */
async function loadOffer(miss: { grammarId: string; cause: string; expected: string }, records: Parameters<typeof baseOfferOf>[0]): Promise<LoadedOffer | null> {
    const heading = causeHeading(miss.cause);
    if (!heading) return null;
    const ids = [miss.grammarId, ...(records ?? []).filter(r => r.cause === miss.cause).map(r => r.grammarId)];
    const unique = ids.filter((id, i) => ids.indexOf(id) === i);
    const roots = new Map(await Promise.all(unique.map(async id => [id, await loadRootBase(id)] as const)));
    const offer = baseOfferOf(records, miss, id => roots.get(id) ?? null);
    if (!offer || !(await hasBaseDrill(offer.base))) return null;
    const base = await GrammarService.loadGrammarPoint(offer.base).catch(() => null);
    return base ? { offer, heading, name: (await baseFormNamesOf(base)).name } : null;
}

/**
 * Under a diagnosed miss in a review (issue #360): when its cause came up again and again on points
 * built on one base form (BASE_OFFER_MIN misses, this one counted), the cause as the card names it,
 * the forms it happened on, and a link to that base form's drill, where the form is practised on its
 * own. Nothing otherwise, and never on a drill's card: a drill records no mistake, and is already one.
 */
export function BaseDrillOffer({ grammarId, cause, expected }: { grammarId: string; cause: string; expected: string }) {
    const { state } = useQuiz();
    const records = state.progress?.grammarMistakes;
    const loaded = useAsyncData(`base-offer:${grammarId}:${cause}:${expected}:${records?.length ?? 0}`, () => loadOffer({ grammarId, cause, expected }, records)).data;
    if (!loaded) return null;
    const { offer, heading, name } = loaded;
    return (
        <div className="mt-3 pt-3 border-t border-divider" data-base-drill-offer>
            <p className="text-secondary text-sm font-sans">
                {`${offer.count} of your misses had this cause: `}
                <MixedText text={heading.charAt(0).toLowerCase() + heading.slice(1)} unbroken />
                {' ('}
                {offer.expected.map((form, i) => (
                    <span key={form}>{i > 0 && ', '}<span lang="ja" className="font-gothic whitespace-nowrap">{form}</span></span>
                ))}
                {`). They are all built on the ${name}.`}
            </p>
            <Link to={drillPath({ kind: 'base', grammarId: offer.base })} className="inline-flex items-center min-h-11 md:min-h-8 font-sans text-sm text-accent hover:underline">
                <MixedText text={`Drill the ${name}`} />
            </Link>
        </div>
    );
}
