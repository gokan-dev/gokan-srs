import { Link } from "react-router-dom";
import { Button } from "../../../components/ui/Button";
import { dictionaryLinkEvent, dictionaryPaths } from "../../../utils/dictionaryLinks.utils";
import { HERO_TOP, WELCOME_HEADER_MIN_HEIGHT } from "../../../commons/layout";
import { publicPageHeading } from "../../../utils/seo.utils";
import { RestorePrompt } from "./GoogleLoginButton";
import { ForwardArrow, WelcomeWrap } from "./WelcomeSection";

const NAV_LINK = "text-sm text-secondary transition-colors duration-200 hover:text-primary";

interface WelcomeHeroProps {
    onSelectBeginner: () => void;
    onSelectLearner: () => void;
}

/** The brand (plain text: this is the homepage), and the two links a visitor from search may want instead. */
export function WelcomeHeader() {
    return (
        <WelcomeWrap>
            <header className={`flex items-center justify-between gap-4 ${WELCOME_HEADER_MIN_HEIGHT}`}>
                <div className="flex items-baseline gap-2 font-serif text-[22px] font-semibold text-primary">
                    Gokan <span lang="ja" className="font-mincho text-[15px] font-normal text-tertiary">語感</span>
                </div>
                <nav aria-label="Site" className="flex gap-4 sm:gap-6">
                    {/* A plain <a>: the dictionary is a separate static app on this origin's /dictionary prefix (it 404s under `bun run dev`). */}
                    <a href={dictionaryPaths.home()} className={NAV_LINK} {...dictionaryLinkEvent("welcome-nav")}>Dictionary</a>
                    <Link to="/about" className={NAV_LINK}>About</Link>
                </nav>
            </header>
        </WelcomeWrap>
    );
}

const HEADING = publicPageHeading('/');

/**
 * The way in. The <h1> says what the page is: it is the homepage a crawler renders, and it never
 * has a setup.
 */
export function WelcomeHero({ onSelectBeginner, onSelectLearner }: WelcomeHeroProps) {
    return (
        <WelcomeWrap>
            <div className={`grid grid-cols-1 items-center gap-20 ${HERO_TOP} pb-[72px] sm:pb-[88px] lg:grid-cols-[minmax(0,1fr)_auto] lg:pb-28`}>
                <div className="min-w-0">
                    <h1 className={HEADING.className}>{HEADING.text}</h1>
                    <p className="type-body text-secondary sm:text-lg max-w-[31em] mb-8 sm:mb-10">
                        Gokan finds words made from the kanji you've already studied, then helps you remember them with spaced repetition. It follows the kanji book you're working through, whether that's KKLC, RTK or another one.
                    </p>
                    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                        <Button size="lg" onClick={onSelectLearner} className="group w-full sm:w-auto">
                            I already know some kanji
                            <ForwardArrow />
                        </Button>
                        <Button size="lg" variant="secondary" onClick={onSelectBeginner} className="w-full sm:w-auto">
                            I'm just starting out
                        </Button>
                    </div>
                    <p className="type-support mt-5">
                        It's free, and you don't need an account.{" "}
                        <RestorePrompt />
                    </p>
                </div>

                {/* The name, set as it is written: static decoration, so hidden from assistive tech. */}
                <div aria-hidden="true" className="hidden lg:flex flex-col items-center gap-4 pr-6">
                    <div lang="ja" className="font-mincho text-[148px] leading-none text-primary [writing-mode:vertical-rl]">語感</div>
                    <div className="text-[13px] text-tertiary text-center">
                        <span lang="ja" className="font-gothic">ごかん</span>, a feel for words
                    </div>
                </div>
            </div>
        </WelcomeWrap>
    );
}
