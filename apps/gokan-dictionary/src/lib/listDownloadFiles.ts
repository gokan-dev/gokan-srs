// A list page's download (#295) by its file name. Its own module with no import: src/params.ts
// reads it (SvelteKit 3 loads that file under Node itself, see lib/servedLocales.ts), and so does
// vite.config.ts's adapter, which keeps the files out of the server's bundle.

/** A download's name: "gokan-" and the list's id, a plain text file ("gokan-jlpt-n5-vocabulary.txt"). */
const DOWNLOAD_FILE = /^gokan-[a-z0-9]+(?:-[a-z0-9]+)*\.txt$/;

/** The file a list's download is served as, beside its page: "gokan-" and the list's id. */
export function listDownloadFileName(listId: string): string {
    return `gokan-${listId}.txt`;
}

/** Whether a path segment names a list's download (the routes' `listDownload` matcher). */
export function isListDownloadFile(segment: string): boolean {
    return DOWNLOAD_FILE.test(segment);
}

/**
 * Whether a built file (a path, either separator) is a list's download: CloudFront serves every
 * path with a dot from the bucket, so the server's bundle never needs one.
 */
export function isListDownloadPath(file: string): boolean {
    return isListDownloadFile(file.split(/[/\\]/).pop() ?? '');
}
