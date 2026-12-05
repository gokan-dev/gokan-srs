import { describe, expect, it } from 'vitest';
import { isListDownloadFile, isListDownloadPath, listDownloadFileName } from './listDownloadFiles';

describe('listDownloadFiles', () => {
    it('names a list\'s file after its id, and reads the name back', () => {
        expect(listDownloadFileName('jlpt-n5-vocabulary')).toBe('gokan-jlpt-n5-vocabulary.txt');
        expect(isListDownloadFile(listDownloadFileName('kanji-in-context-1-100-vocabulary'))).toBe(true);
    });

    it('never matches a page number, a range or another file', () => {
        for (const segment of ['2', '1-100', 'gokan-.txt', 'gokan-n5.json', 'robots.txt', 'gokan-N5.txt', 'gokan-n5.txt/']) {
            expect(isListDownloadFile(segment)).toBe(false);
        }
    });

    it('finds a download among built files by its last segment', () => {
        expect(isListDownloadPath('prerendered/dictionary/vocab/jlpt-n5/gokan-jlpt-n5-vocabulary.txt')).toBe(true);
        expect(isListDownloadPath('prerendered\\dictionary\\kanji\\orders\\kklc\\gokan-kklc-vocabulary.txt')).toBe(true);
        expect(isListDownloadPath('prerendered/dictionary/data/search-core.json')).toBe(false);
        expect(isListDownloadPath('prerendered/dictionary/vocab/jlpt-n5/index.html')).toBe(false);
    });
});
