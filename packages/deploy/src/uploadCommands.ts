// The `aws s3 cp` calls that upload one staged batch. `aws s3 cp` picks a file's Content-Type from
// its extension and gives a `.txt` plain `text/plain`, no charset, so a browser opening a list's
// download (the dictionary's, #295) decodes its Japanese as windows-1252. The text files go up in
// their own call that names the charset; the main call leaves them out.

/** The Content-Type every uploaded `.txt` carries. */
export const TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';

/** The arguments of each `aws` call uploading `stageDir` to `destination`, every file with `cacheControl`. */
export function uploadCommands(stageDir: string, destination: string, cacheControl: string): string[][] {
    const upload = (...filters: string[]) => ['s3', 'cp', stageDir, destination, '--recursive', ...filters, '--cache-control', cacheControl, '--only-show-errors'];
    return [
        upload('--exclude', '*.txt'),
        upload('--exclude', '*', '--include', '*.txt', '--content-type', TEXT_CONTENT_TYPE),
    ];
}
