import React from "react";
import { CenteredCard } from "./CenteredCard";
import { SessionEndActions, type GrammarOpened } from "./SessionEndActions";

interface SessionCompleteScreenProps {
    /** Tasks this session committed to and cleared. */
    completed: number;
    /** Distinct words still due that this session's cap left out, picked up by the next one. */
    waiting: number;
    onStartAnother: () => void;
    grammarOpened?: GrammarOpened;
}

/**
 * Shown when a session clears its whole committed workload while the per-session
 * quiz cap (CONSTANTS.srs.sessionQuizCap) still holds reviews back. Starting
 * another session is deliberately an explicit choice: auto-continuing would make
 * the cap invisible and hand the user the same unbounded backlog it exists to break up.
 */
export const SessionCompleteScreen: React.FC<SessionCompleteScreenProps> = ({
    completed,
    waiting,
    onStartAnother,
    grammarOpened,
}) => (
    <CenteredCard>
        <h2 className="type-section mb-3">Session complete</h2>

        <p className="type-support mb-2">
            You cleared <strong>{completed}</strong> card{completed === 1 ? '' : 's'}.
        </p>

        <p className={`type-support ${grammarOpened ? 'mb-2' : 'mb-6'}`}>
            <strong>{waiting}</strong> more word{waiting === 1 ? '' : 's'} {waiting === 1 ? 'is' : 'are'} still due.
            {/* Once grammar opens, Start grammar is the primary button: the line does not point elsewhere. */}
            {!grammarOpened && ' Take a break, or start another session now.'}
        </p>

        <SessionEndActions grammarOpened={grammarOpened} action={{ label: 'Start another session', onClick: onStartAnother }} />
    </CenteredCard>
);
