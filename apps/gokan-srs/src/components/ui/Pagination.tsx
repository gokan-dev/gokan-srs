import type { MouseEvent } from "react";
import { Button } from "./Button";

interface PaginationProps {
    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
}

/**
 * Previous / "Page n of m" / Next, then, below `md`, "Back to top": a phone's header scrolls away
 * (from `md` it stays in view), so a long list ends with the way back up. Renders nothing for a
 * single page.
 */
export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
    if (totalPages <= 1) return null;
    return (
        <>
            <div className="flex justify-center gap-2 mt-4">
                <Button variant="ghost" disabled={page === 1} onClick={() => onPageChange(Math.max(1, page - 1))}>
                    Previous
                </Button>
                <span className="flex items-center text-sm text-secondary">
                    Page {page} of {totalPages}
                </span>
                <Button variant="ghost" disabled={page === totalPages} onClick={() => onPageChange(Math.min(totalPages, page + 1))}>
                    Next
                </Button>
            </div>
            <div className="flex justify-center mt-2 md:hidden">
                <a href="#top" onClick={backToTop} className="inline-flex items-center min-h-11 px-3 font-sans text-sm text-accent hover:text-accent-hover">
                    Back to top
                </a>
            </div>
        </>
    );
}

/**
 * Scrolls up without following the link: the router would take `#top` as the page's hash, which a
 * detail page reads as its tab.
 */
function backToTop(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    window.scrollTo({ top: 0 });
}
