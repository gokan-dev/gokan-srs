import { BackToStudyLink } from "./CenteredCard";
import { Button } from "./ui/Button";

/**
 * Set when grammar has opened and no point is introduced yet (firstStepOf's `grammarUnstarted`):
 * the vocabulary session that reached the first words offers grammar as its next step.
 */
export interface GrammarOpened {
    learned: number;
    onStart: () => void;
}

interface SessionEndActionsProps {
    grammarOpened?: GrammarOpened;
    /** The screen's own way on (Learn more words, Start another session): primary unless grammar just opened. */
    action: { label: string; onClick: () => void };
    /** Under the action when it is primary. */
    note?: string;
}

/**
 * The buttons that end a vocabulary session, on every screen that ends one (WaitingScreen,
 * SessionCompleteScreen): once grammar opens, "N words learned. Grammar is open." and
 * "Start grammar" first, the screen's own action second (issue #279), so whichever way the
 * session ends, the moment the first words open grammar offers it.
 */
export function SessionEndActions({ grammarOpened, action, note }: SessionEndActionsProps) {
    return (
        <>
            {grammarOpened && (
                <p className="type-support mb-6">
                    <strong>{grammarOpened.learned}</strong> words learned. Grammar is open.
                </p>
            )}
            <div className="flex flex-col gap-3">
                {grammarOpened ? (
                    <>
                        <Button onClick={grammarOpened.onStart} className="w-full">Start grammar</Button>
                        <Button variant="secondary" onClick={action.onClick} className="w-full">{action.label}</Button>
                    </>
                ) : (
                    <>
                        <Button onClick={action.onClick} className="w-full">{action.label}</Button>
                        {note && <p className="type-meta">{note}</p>}
                    </>
                )}
                <BackToStudyLink />
            </div>
        </>
    );
}
