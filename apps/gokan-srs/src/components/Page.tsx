import type { ReactNode } from "react";
import { pageFrame } from "../commons/layout";

interface PageProps {
    /** `wide` (1024px) for list/grid pages and detail pages; `narrow` (768px) for a single reading column. */
    width: 'narrow' | 'wide';
    children: ReactNode;
    className?: string;
    /** `data-` attributes on the frame: a state a browser check waits on (a word page's `data-sentences`). */
    data?: Record<`data-${string}`, string>;
}

/** Pulls an element out over the page's padding (`PAGE_INSET`, commons/layout.ts) to its edges. */
export const PAGE_BLEED = '-mx-(--page-inset)';

/** Puts the page's padding back inside a bled element (and its scroll padding), so its content lines up with the page's. */
export const PAGE_BLEED_INSET = 'px-(--page-inset) scroll-px-(--page-inset)';

/**
 * The one page frame: a content width, top padding, and bottom padding that
 * clears the mobile bottom tab bar. Every routed page uses this except the
 * quiz sessions (their own centred layout) and onboarding.
 */
export function Page({ width, children, className = '', data }: PageProps) {
    return (
        <div {...data} className={`${pageFrame(width)} pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-12 ${className}`}>
            {children}
        </div>
    );
}
