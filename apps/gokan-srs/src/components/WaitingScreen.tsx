import React from "react";
import { BackToStudyLink, CenteredCard } from "./CenteredCard";
import { Button } from "./ui/Button";
import { useNow } from "../hooks/useNow";
import { formatMinutes, minutesUntil } from "../utils/time.utils";

interface WaitingScreenProps {
    nextReviewAt: Date;
    onLearnMore: () => void;
    /**
     * Set when grammar has opened and no point is introduced yet (firstStepOf's
     * `grammarUnstarted`): the session that reached the first words offers grammar as
     * its next step, from the screen the learner is already on.
     */
    grammarOpened?: { learned: number; onStart: () => void };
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
            {grammarOpened && (
                <p className="type-support mb-6">
                    <strong>{grammarOpened.learned}</strong> words learned. Grammar is open.
                </p>
            )}

            <div className="flex flex-col gap-3">
                {grammarOpened ? (
                    <>
                        <Button onClick={grammarOpened.onStart} className="w-full">Start grammar</Button>
                        <Button variant="secondary" onClick={onLearnMore} className="w-full">Learn more words</Button>
                    </>
                ) : (
                    <>
                        <Button onClick={onLearnMore} className="w-full">Learn more words</Button>
                        <p className="type-meta">Recommended daily limit reached</p>
                    </>
                )}
                <BackToStudyLink />
            </div>
        </CenteredCard>
    );
};
