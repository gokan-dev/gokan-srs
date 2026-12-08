import React from "react";
import { CenteredCard } from "./CenteredCard";
import { SessionEndActions, type GrammarOpened } from "./SessionEndActions";
import { useNow } from "../hooks/useNow";
import { formatMinutes, minutesUntil } from "../utils/time.utils";

interface WaitingScreenProps {
    nextReviewAt: Date;
    onLearnMore: () => void;
    grammarOpened?: GrammarOpened;
}

export const WaitingScreen: React.FC<WaitingScreenProps> = ({
    nextReviewAt,
    onLearnMore,
    grammarOpened,
}) => {
    const minutes = minutesUntil(nextReviewAt, useNow());

    return (
        <CenteredCard>
            <h2 className="type-section mb-3">You’re done for now</h2>

            <p className={`type-support ${grammarOpened ? 'mb-2' : 'mb-6'}`}>
                Your next review will be available in{' '}
                <strong>{formatMinutes(minutes)}</strong>.
            </p>

            <SessionEndActions
                grammarOpened={grammarOpened}
                action={{ label: 'Learn more words', onClick: onLearnMore }}
                note="Recommended daily limit reached"
            />
        </CenteredCard>
    );
};
