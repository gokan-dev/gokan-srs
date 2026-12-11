/**
 * The keigo set the shared reader's tests and both apps' table render tests are held to, written once:
 * each renderer is asserted on the same set the reader is, so a copy that drifted would end that
 * guarantee without failing. Test-only: imported as `@gokan/dataset-schema/testing/keigo`, never
 * from the package's runtime entry. Each app wraps a word in its own `vocabulary` fixture.
 */
import { frequencyRanks, type KeigoKindLink, type KeigoLink, type WithKeigo } from '../keigo';

/** A link to another word, as the dataset compiles it (gokan-dataset docs/SCHEMA.md, section keigo). */
export const keigoLink = (id: string, w: string, r: string, senses: number[] = [0]): KeigoLink => ({ id, senses, w: [w], r: [r] });
/** A link to a keigo form of a word, with its kind. */
export const keigoKindLink = (kind: KeigoKindLink['kind'], id: string, w: string, r: string): KeigoKindLink => ({ ...keigoLink(id, w, r), kind });
/** A word with the fields the keigo reader reads, `fields` over them. */
export const keigoWord = (id: string, w: string, r: string, fields: Partial<WithKeigo> = {}): WithKeigo => ({
    id, writtenForm: { kanji: w, alternatives: [], containedKanji: [] }, reading: { primary: r, alternatives: [] }, ...fields,
});

/** 行く's four humble forms: a cell of another word's column shows three, then "+1 more". */
export const humbleOfIku: KeigoKindLink[] = [
    keigoKindLink('kenjougo', 'mairu', '参る', 'まいる'),
    keigoKindLink('kenjougo', 'ukagau', '伺う', 'うかがう'),
    keigoKindLink('kenjougo', 'sanjiru', '参じる', 'さんじる'),
    keigoKindLink('kenjougo', 'sanjou', '参上', 'さんじょう'),
];

/**
 * いらっしゃる, honorific of いる and 行く (いる's column has no humble form here, so its humble cell is
 * empty), and 行く itself, whose own column lists every form with no "+N more", ranked so the cut cell
 * keeps 参る, 伺う and 参じる.
 */
export const keigoSet = {
    irassharu: keigoWord('irassharu', '居らっしゃる', 'いらっしゃる', {
        usuallyKana: true,
        writtenForm: { kanji: '居らっしゃる', alternatives: [], containedKanji: ['居'] },
        keigo: [{ senses: [0], kind: 'sonkeigo', plain: [
            { ...keigoLink('iru', '居る', 'いる'), u: true },
            { ...keigoLink('iku', '行く', 'いく'), others: humbleOfIku },
        ] }],
    }),
    iku: keigoWord('iku', '行く', 'いく', {
        writtenForm: { kanji: '行く', alternatives: [], containedKanji: ['行'] },
        keigoForms: [{ senses: [0], forms: humbleOfIku }],
    }),
    ranks: frequencyRanks(['iru', 'iku', ...humbleOfIku.map(link => link.id)].map(id => ({ id }))),
};
