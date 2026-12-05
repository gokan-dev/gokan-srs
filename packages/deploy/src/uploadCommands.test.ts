import { describe, expect, it } from 'vitest';
import { TEXT_CONTENT_TYPE, uploadCommands } from './uploadCommands';

describe('uploadCommands', () => {
    const commands = uploadCommands('/stage', 's3://bucket/dictionary/', 'public, max-age=60');
    const uploadsText = (args: string[]) => args.lastIndexOf('*.txt') > args.lastIndexOf('*') && args[args.lastIndexOf('*.txt') - 1] === '--include';

    it('uploads every .txt with its UTF-8 charset, in a call of its own', () => {
        const text = commands.filter(uploadsText);
        expect(text).toHaveLength(1);
        expect(text[0]).toEqual(['s3', 'cp', '/stage', 's3://bucket/dictionary/', '--recursive', '--exclude', '*', '--include', '*.txt',
            '--content-type', TEXT_CONTENT_TYPE, '--cache-control', 'public, max-age=60', '--only-show-errors']);
        expect(TEXT_CONTENT_TYPE).toBe('text/plain; charset=utf-8');
    });

    it('leaves the .txt files out of the main upload, which types the rest by their extension', () => {
        const rest = commands.filter(args => !uploadsText(args));
        expect(rest).toEqual([['s3', 'cp', '/stage', 's3://bucket/dictionary/', '--recursive', '--exclude', '*.txt', '--cache-control', 'public, max-age=60', '--only-show-errors']]);
        expect(rest[0]).not.toContain('--content-type');
    });
});
