import { Fragment } from "react";
import { KEIGO_WORDS, headwordOf, keigoListJoin, type KeigoLine as Line } from "@gokan/dataset-schema";
import { LookupLink } from "./lookup/LookupLink";
import { vocabPath } from "../utils/navigation.utils";

/**
 * One keigo line (services/exercise/keigo.ts): "Humble form of いる", each plain word a link to its
 * page with its lookup card, "Honorific form of いる, 行く and 来る", or the kind alone
 * ("Beautified word"). Under a sense, atop a word's meanings, and on the intro card.
 */
export function KeigoLine({ line, className = '' }: { line: Line; className?: string }) {
    // A pair line names whose side it is said of: the table under it names the other side.
    const pairSide = line.kind === 'kenjougo' ? KEIGO_WORDS.saidOfOwn : line.kind === 'sonkeigo' ? KEIGO_WORDS.saidOfOthers : KEIGO_WORDS.word(line.kind);
    return (
        <p className={`type-support ${className}`}>
            {line.type === 'form' ? (
                <>
                    {KEIGO_WORDS.formOf(line.kind)}
                    {line.plain.map((word, at) => (
                        <Fragment key={word.id}>
                            {keigoListJoin(at, line.plain.length)}
                            <LookupLink to={vocabPath(word.id)} target={{ kind: 'word', vocabId: word.id }} lang="ja" className="font-mincho text-accent hover:underline">
                                {headwordOf(word.forms)}
                            </LookupLink>
                        </Fragment>
                    ))}
                </>
            ) : line.type === 'pair' ? pairSide : KEIGO_WORDS.word(line.kind)}
        </p>
    );
}
