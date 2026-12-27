/**
 * A link to a drill drawn by hand (issue #360, rc.23): two copies of DrillButton's text link had drifted
 * from it (no padding) and dropped the space in "Drill the て-form". A `<Link` whose `to` is a drillPath
 * goes through components/DrillLink.tsx; a ListRow to a drill (the Base forms tab) is a row, not this.
 * The opening tag is matched across an arrow function's `=>` (a prop such as `onClick={() => x}`
 * before `to`), whose `>` would otherwise end it. A path held in a variable (`to={to}`) is not seen.
 */
const HAND_DRILL_LINK = /<Link\b(?:[^>]|=>)*?\bto=\{\s*drillPath\(/g;

/** The 1-based lines of a source's hand-drawn links to a drill. */
export function handDrillLinkLines(text: string): number[] {
    return [...text.matchAll(HAND_DRILL_LINK)].map(m => text.slice(0, m.index).split('\n').length);
}
