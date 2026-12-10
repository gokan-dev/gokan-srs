import { Fragment } from "react";
import { KEIGO_KIND_LABEL, headwordOf, type KeigoLine as Line } from "@gokan/dataset-schema";
import { LookupLink } from "./lookup/LookupLink";
import { vocabPath } from "../utils/navigation.utils";

/** The words a pair line names whose side it is said of: the table under it names the other side. */
const PAIR_SIDE: Partial<Record<Line['kind'], string>> = {
    kenjougo: 'Said of your own family or group',
    sonkeigo: 'Said of someone else\'s family or group',
};

/**
 * One keigo line (services/exercise/keigo.ts): "Humble form of いる", each plain word a link to its
 * page with its lookup card, "Honorific form of いる, 行く and 来る", or the kind alone
 * ("Beautified word"). Under a sense, atop a word's meanings, and on the intro card.
 */
export function KeigoLine({ line, className = '' }: { line: Line; className?: string }) {
    const name = KEIGO_KIND_LABEL[line.kind].name;
    return (
        <p className={`type-support ${className}`}>
            {line.type === 'form' ? (
                <>
                    {name} form of{' '}
                    {line.plain.map((word, at) => (
                        <Fragment key={word.id}>
                            {at > 0 && (at === line.plain.length - 1 ? ' and ' : ', ')}
                            <LookupLink to={vocabPath(word.id)} target={{ kind: 'word', vocabId: word.id }} lang="ja" className="font-mincho text-accent hover:underline">
                                {headwordOf(word.forms)}
                            </LookupLink>
                        </Fragment>
                    ))}
                </>
            ) : line.type === 'pair' ? (PAIR_SIDE[line.kind] ?? `${name} word`) : `${name} word`}
        </p>
    );
}
