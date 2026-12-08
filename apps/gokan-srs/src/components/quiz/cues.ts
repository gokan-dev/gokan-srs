/**
 * The instructions a sentence or situation card shows above its question (`SentenceCue`,
 * `SituationCue`, the cues typed `ExerciseCue`): one short line each, a fixed set. The other
 * prompts' instruction lines are not held here yet. Gokan teaches by what is on screen (a solved
 * example, a field drawn on what it changes, feedback that shows the change), never by a tutorial (issue #279,
 * docs/DESIGN_SYSTEM.md), so a card's cue says what to do in a few words, and a new one is a
 * deliberate change here, held by its test, not a paragraph that creeps into a card.
 */
export const EXERCISE_CUES = [
    'Translate into Japanese',
    'Choose what fits the sentence',
    'Choose what fits the situation best',
    'No quizzable words in this example. Study it instead.',
] as const;

export type ExerciseCue = typeof EXERCISE_CUES[number];
