import { TextButton } from "../ui/TextButton";
import type { PagedPanel } from "./usePagedPanel";

interface ShowMoreProps {
    panel: PagedPanel;
    /** The list's length (after its search). */
    total: number;
    group?: string;
    className?: string;
}

/** A paged panel's "Show 20 more" under a list, nothing once it is all shown. */
export function ShowMore({ panel, total, group, className }: ShowMoreProps) {
    const more = panel.more(total, group);
    if (more === 0) return null;
    return <ShowMoreButton count={Math.min(panel.pageSize, more)} onClick={() => panel.showMore(total, group)} {...(className ? { className } : {})} />;
}

interface ShowMoreButtonProps {
    /** How many rows the click reveals. */
    count: number;
    onClick: () => void;
    className?: string;
}

/** "Show N more", the one label every list writes it with: a paged panel's, or a list revealed whole at once. */
export function ShowMoreButton({ count, onClick, className }: ShowMoreButtonProps) {
    return (
        <TextButton onClick={onClick} {...(className ? { className } : {})}>
            Show {count.toLocaleString('en-US')} more
        </TextButton>
    );
}
