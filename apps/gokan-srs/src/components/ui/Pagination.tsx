import { MAIN_CONTENT_ID } from "../nav/headerLayout";
import { Button } from "./Button";
import { TextButton } from "./TextButton";

interface PaginationProps {
    page: number;
    totalPages: number;
    onPageChange: (page: number) => void;
}

/**
 * Previous / "Page n of m" / Next, then, below `md`, "Back to top": a phone's header scrolls away
 * (from `md` it stays in view), so a long list ends with the way back up. It is a button, not a
 * `#top` link: the router would take `#top` as the page's hash, which a detail page reads as its
 * tab. Focus goes up with the page (to the app's `<main>`), so a keyboard or screen-reader user's
 * next Tab starts at the top. Renders nothing for a single page.
 */
function backToTop() {
    window.scrollTo({ top: 0 });
    document.getElementById(MAIN_CONTENT_ID)?.focus({ preventScroll: true });
}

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
                <TextButton onClick={backToTop} className="min-h-11 px-3">
                    Back to top
                </TextButton>
            </div>
        </>
    );
}
