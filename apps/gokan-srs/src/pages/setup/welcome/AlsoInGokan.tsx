import type { ReactNode } from "react";
import { supportedOrdersList } from "@gokan/dataset-schema";
import { commonWordsLink, dictionaryLinkEvent, dictionaryPaths, jlptListLinks, kanjiOrderLinks, type DictionaryListLink } from "../../../utils/dictionaryLinks.utils";
import { SectionHead, WelcomeBand } from "./WelcomeSection";

const LINK = "text-accent hover:text-accent-hover";

function Item({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="min-w-0">
            <h3 className="type-section mb-2">{title}</h3>
            <p className="type-body text-secondary max-w-[30em] m-0">{children}</p>
        </div>
    );
}

/** A link to one of the dictionary's lists: a plain <a>, a full page load a crawler follows too. */
function ListLink({ link }: { link: DictionaryListLink }) {
    return <a href={link.href} aria-label={link.accessibleName} className={LINK} {...dictionaryLinkEvent(link.placement)}>{link.label}</a>;
}

/**
 * The dictionary's lists of what Gokan would teach: each kanji book's words, the JLPT lists and the
 * most common words. A secondary way in for a visitor not ready to set up, and the home page's
 * links to the hubs that lead on to every word.
 */
function DictionaryLists() {
    const common = commonWordsLink();
    return (
        <div className="mt-12 border-t border-divider pt-10 sm:mt-14">
            <h3 className="type-section mb-2">Lists in the dictionary</h3>
            <p className="type-support mb-8 max-w-[34em] text-pretty">What Gokan would teach you, list by list. Open one without setting anything up.</p>
            <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 sm:gap-x-16 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,14rem)]">
                <div className="min-w-0 sm:col-span-2 xl:col-span-1">
                    <h4 className="type-subsection mb-3">Your kanji book's words</h4>
                    {/* Every order the picker offers, in its order, from the shared package. */}
                    <ul className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-2 p-0 sm:grid-cols-2 sm:gap-x-16 xl:gap-x-6">
                        {kanjiOrderLinks().map(link => <li key={link.href}><ListLink link={link} /></li>)}
                    </ul>
                </div>
                <div className="min-w-0">
                    <h4 className="type-subsection mb-3">JLPT lists</h4>
                    <ul className="m-0 grid list-none grid-cols-[2.5rem_auto_auto_auto] items-baseline justify-start gap-x-5 gap-y-2 p-0">
                        {jlptListLinks().map(({ level, links }) => (
                            <li key={level} className="col-span-4 grid grid-cols-subgrid items-baseline">
                                <span className="type-label tabular-nums">N{level}</span>
                                {links.map(link => <ListLink key={link.href} link={link} />)}
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="min-w-0">
                    <h4 className="type-subsection mb-3">Most common words</h4>
                    <p className="type-support m-0 mb-2 text-pretty">The words met most often, in bands from the top 100.</p>
                    <ListLink link={common} />
                </div>
            </div>
        </div>
    );
}

/** What else Gokan does, for a visitor who wants more than vocabulary. */
export function AlsoInGokan() {
    return (
        <WelcomeBand labelledBy="welcome-also" alt>
            <SectionHead id="welcome-also" label="Also in Gokan" title="A few other things it does" />
            <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-x-16 sm:gap-y-10">
                <Item title="Words you run into">
                    Heard a word in a game or on a stream? Search it and add it to your reviews right there.
                </Item>
                <Item title="Grammar">
                    Over 700 grammar points from N5 to N1. You practise them by filling the gap in real sentences, and the words in those sentences count as review too.
                </Item>
                <Item title="A dictionary">
                    Every word, kanji and grammar point has its own page, nearly 36,000 words in all. You don't need to set anything up. <a href={dictionaryPaths.home()} className={LINK} {...dictionaryLinkEvent("welcome-also")}>Browse the dictionary</a>
                </Item>
                {/* Every order the picker offers, named from the shared package, so the list cannot fall behind it. */}
                <Item title="Your kanji book">{supportedOrdersList()}.</Item>
            </div>
            <DictionaryLists />
        </WelcomeBand>
    );
}
