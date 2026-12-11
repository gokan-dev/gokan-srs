import { Fragment } from "react";
import { KEIGO_WORDS, headwordOf, keigoListJoin, type KeigoLine as Line } from "@gokan/dataset-schema";
import { LookupLink } from "./lookup/LookupLink";
import { vocabPath } from "../utils/navigation.utils";

/**
 * One keigo line (services/exercise/keigo.ts): "Humble form of いる", each plain word a link to its
 * page with its lookup card, "Honorific form of いる, 行く and 来る", or the kind alone
 * ("Beautified word"). Under a sense, atop a word's meanings, and on the intro card. On a production
 * card (`linked={false}`) the plain words are text: a lookup card of いる would list the answer.
 */
export function KeigoLine({ line, linked = true, className = '' }: { line: Line; linked?: boolean; className?: string }) {
    return <p className={`type-support ${className}`}><LineText line={line} linked={linked} /></p>;
}

function LineText({ line, linked }: { line: Line; linked: boolean }) {
    switch (line.type) {
        // A pair line names whose side it is said of: the table under it names the other side.
        case 'pair': return KEIGO_WORDS.saidOf[line.side];
        case 'word': return KEIGO_WORDS.word(line.kind);
        case 'form': return (
            <>
                {KEIGO_WORDS.formOf(line.kind)}
                {line.plain.map((word, at) => (
                    <Fragment key={word.id}>
                        {keigoListJoin(at, line.plain.length)}
                        {linked ? (
                            <LookupLink to={vocabPath(word.id)} target={{ kind: 'word', vocabId: word.id }} lang="ja" className="font-gothic text-accent hover:underline whitespace-nowrap">
                                {headwordOf(word.forms)}
                            </LookupLink>
                        ) : (
                            <span lang="ja" className="font-gothic text-primary whitespace-nowrap">{headwordOf(word.forms)}</span>
                        )}
                    </Fragment>
                ))}
            </>
        );
    }
}
