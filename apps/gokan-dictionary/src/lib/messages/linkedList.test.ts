import { describe, expect, it } from 'vitest';
import { en } from './en';
import type { Messages } from './index';
import { linkedList } from './linkedList';
import { zhHans } from './zh-hans';

describe('linkedList', () => {
    const links = [{ label: 'A', href: '/a/' }, { label: 'B', href: '/b/' }, { label: 'C', href: '/c/' }];
    /** The list as read, each link in brackets. */
    const read = (count: number, separators: { between: string; last: string }) =>
        linkedList(links.slice(0, count), separators).map(part => (typeof part === 'string' ? part : `[${part.text}](${part.href ?? ''})`)).join('');

    it('joins links as English does', () => {
        const english = { between: ', ', last: ' and ' };
        expect([0, 1, 2, 3].map(count => read(count, english))).toEqual(['', '[A](/a/)', '[A](/a/) and [B](/b/)', '[A](/a/), [B](/b/) and [C](/c/)']);
    });

    it('joins links as Chinese does', () => {
        const chinese = { between: '、', last: '和' };
        expect([0, 1, 2, 3].map(count => read(count, chinese))).toEqual(['', '[A](/a/)', '[A](/a/)和[B](/b/)', '[A](/a/)、[B](/b/)和[C](/c/)']);
    });

    it("is how each catalog names a list's earlier lists", () => {
        const prose = (messages: Messages) => messages.frequencyLists.earlier(links).map(part => (typeof part === 'string' ? part : part.text)).join('');
        expect(prose(en)).toBe(' The ones ranked before them are on A, B and C.');
        expect(prose(zhHans)).toBe('排在它们之前的词在A、B和C。');
    });
});
