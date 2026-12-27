import { describe, expect, it } from 'vitest';
import { causeHeading, diagnoseForm, diagnosedClassOfDrill, diagnosedClassOfWord, looksIchidanByShape } from './diagnosis';
import type { AskedForm, Diagnosis, NoteRun } from './diagnosis';

/** A slot's asked form: the word, the form, and its kana. */
function asks(overrides: Partial<AskedForm> & Pick<AskedForm, 'lemma' | 'lemmaReading' | 'target' | 'targetReading'>): AskedForm {
    return { wordClass: 'godan', looksIchidan: false, accepted: [overrides.target, overrides.targetReading], ...overrides };
}

/** A note as one line, each form written with its underlined ending in brackets (書[かない]). */
function line(diagnosis: Diagnosis | null): string | null {
    if (!diagnosis) return null;
    return diagnosis.note.map((run: NoteRun) => ('text' in run ? run.text : run.ending ? `${run.form.slice(0, run.form.length - run.ending.length)}[${run.ending}]` : run.form)).join('');
}

const KAKANAI = asks({ lemma: '書く', lemmaReading: 'かく', target: '書かない', targetReading: 'かかない' });
const KAKITAI = asks({ lemma: '書く', lemmaReading: 'かく', target: '書きたい', targetReading: 'かきたい', base: { form: '書きます', reading: 'かきます' } });
const IKITAI = asks({ lemma: '行く', lemmaReading: 'いく', wordClass: 'godan-iku', target: '行きたい', targetReading: 'いきたい', base: { form: '行きます', reading: 'いきます' } });
const KAKAZUNI = asks({ lemma: '書く', lemmaReading: 'かく', target: '書かずに', targetReading: 'かかずに', base: { form: '書かない', reading: 'かかない' } });
const MATANAI = asks({ lemma: '待つ', lemmaReading: 'まつ', target: '待たない', targetReading: 'またない' });
const MATASARERU = asks({
    lemma: '待つ', lemmaReading: 'まつ', target: '待たされる', targetReading: 'またされる',
    accepted: ['待たせられる', 'またせられる', '待たされる', 'またされる'],
});
const KAERITAI = asks({ lemma: '帰る', lemmaReading: 'かえる', looksIchidan: true, target: '帰りたい', targetReading: 'かえりたい', base: { form: '帰ります', reading: 'かえります' } });

describe('diagnoseForm', () => {
    it('names another form of the same word: the potential for the ない-form', () => {
        const found = diagnoseForm(KAKANAI, '書けない');
        expect(found?.cause).toBe('form:potential>negative');
        expect(line(found)).toBe('You wrote the potential form (書[ける]). This asks for the ない-form (書[かない]).');
        // With what each form says, when the verb's meaning is known.
        expect(line(diagnoseForm({ ...KAKANAI, gloss: 'write' }, '書けない'))).toBe("You wrote the potential form (書[ける], can write). This asks for the ない-form (書[かない], doesn't write).");
        // In kana too.
        expect(diagnoseForm(KAKANAI, 'かけない')?.cause).toBe('form:potential>negative');
    });

    it('names the passive where the causative-passive is asked, whichever spelling the card shows', () => {
        const found = diagnoseForm(MATASARERU, '待たれる');
        expect(found?.cause).toBe('form:passive>causative-passive');
        expect(line(found)).toBe('You wrote the passive form (待[たれる]). This asks for the causative-passive form (待[たされる]).');
    });

    it('names the wrong sound before the ending, and where the small っ belongs', () => {
        const found = diagnoseForm(MATANAI, 'まったない');
        expect(found?.cause).toBe('sound:つ:た:ない');
        expect(line(found)).toBe('Before ない, つ becomes た: 待[たない]. The small っ is only in the て-form and the た-form (待って, 待った).');
        expect(line(diagnoseForm(KAKANAI, '書きない'))).toBe('Before ない, く becomes か: 書[かない].');
    });

    it('names two forms stacked: the ending takes the place of the base form\'s', () => {
        const found = diagnoseForm(KAKAZUNI, '書かないずに');
        expect(found?.cause).toBe('stack:ずに:ない');
        expect(line(found)).toBe('ずに takes the place of ない, so the two are never together: 書[かない] becomes 書[かずに].');
        // かけないずに is the potential too: the first cause found is named.
        expect(diagnoseForm(KAKAZUNI, 'かけないずに')?.cause).toBe('stack:ずに:ない');
        expect(line(diagnoseForm(IKITAI, '行けたい'))).toBe('たい takes the place of ます: 行[きます] becomes 行[きたい].');
        // かけたい is the same mistake as 行けたい: the potential's け before たい.
        expect(diagnoseForm(KAKITAI, 'かけたい')?.cause).toBe('stack:たい:ます');
    });

    it('names a godan verb that looks ichidan, changed as 食べる is', () => {
        const found = diagnoseForm(KAERITAI, '帰たい');
        expect(found?.cause).toBe('class:looks-ichidan');
        expect(line(found)).toBe('帰る looks like 食べる, but it is a godan verb: 帰[ります], 帰[りたい]. 入る and 走る are the same.');
        expect(diagnoseForm(KAERITAI, 'かえたい')?.cause).toBe('class:looks-ichidan');
    });

    it('never names the class of a verb the dataset does not mark, nor a form that is the verb\'s own', () => {
        expect(diagnoseForm({ ...KAERITAI, looksIchidan: false }, '帰たい')).toBeNull();
        // 帰られる is 帰る's passive: another form, never "changed as 食べる".
        const potential = asks({ lemma: '帰る', lemmaReading: 'かえる', looksIchidan: true, target: '帰れる', targetReading: 'かえれる' });
        expect(diagnoseForm(potential, '帰られる')?.cause).toBe('form:passive>potential');
    });

    it('returns nothing it cannot explain', () => {
        expect(diagnoseForm(KAKANAI, '食べない')).toBeNull();
        expect(diagnoseForm(KAKANAI, 'かかなs')).toBeNull();
        expect(diagnoseForm(KAKANAI, '')).toBeNull();
        // 食べられる is both the potential and the passive: which was meant is a guess.
        const causative = asks({ lemma: '食べる', lemmaReading: 'たべる', wordClass: 'ichidan', target: '食べさせる', targetReading: 'たべさせる' });
        expect(diagnoseForm(causative, '食べられる')).toBeNull();
    });
});

describe('causeHeading', () => {
    it('says each cause as the card does', () => {
        expect(causeHeading('form:potential>negative')).toBe('The potential form where the ない-form was asked');
        expect(causeHeading('sound:つ:た:ない')).toBe('Before ない, つ becomes た');
        expect(causeHeading('stack:ずに:ない')).toBe('ずに takes the place of ない');
        expect(causeHeading('class:looks-ichidan')).toBe('Verbs like 帰る look like 食べる, but are godan verbs');
    });

    it('is null for a cause this build does not know', () => {
        expect(causeHeading('form:unknown>negative')).toBeNull();
        expect(causeHeading('later:thing')).toBeNull();
        expect(causeHeading('sound:つ')).toBeNull();
    });
});

describe('the classes a diagnosis reads', () => {
    it('reads a drill item\'s class, and none for an adjective', () => {
        expect(diagnosedClassOfDrill('godan', '行く')).toBe('godan-iku');
        expect(diagnosedClassOfDrill('godan', '書く')).toBe('godan');
        expect(diagnosedClassOfDrill('irregular', '来る')).toBe('kuru');
        expect(diagnosedClassOfDrill('irregular', '勉強する')).toBe('suru');
        expect(diagnosedClassOfDrill('i-adjective', '高い')).toBeNull();
    });

    it('reads a word\'s one verb class, and none when it has two or is no verb', () => {
        expect(diagnosedClassOfWord(['godan'], '書く')).toBe('godan');
        expect(diagnosedClassOfWord(['suru-noun', 'suru'], '勉強する')).toBe('suru');
        expect(diagnosedClassOfWord(['godan', 'ichidan'], 'かえる')).toBeNull();
        expect(diagnosedClassOfWord(['i-adj'], '高い')).toBeNull();
    });

    it('reads 問う as the godan verb it is, which inflection.utils calls plain godan', () => {
        const touClass = diagnosedClassOfWord(['godan'], '問う');
        expect(touClass).toBe('godan-tou');
        // Its て-form is 問うて, with no small っ: the wrong-sound line never names 問って.
        const towanai = asks({ lemma: '問う', lemmaReading: 'とう', wordClass: touClass ?? 'godan', target: '問わない', targetReading: 'とわない' });
        expect(line(diagnoseForm(towanai, '問うたない'))).toBe('Before ない, う becomes わ: 問[わない].');
        expect(line(diagnoseForm(towanai, '問ったない'))).toBeNull();
    });

    it('tells a godan verb that looks ichidan by its kana', () => {
        expect(looksIchidanByShape('かえる', 'godan')).toBe(true);
        expect(looksIchidanByShape('とる', 'godan')).toBe(false);
        expect(looksIchidanByShape('たべる', 'ichidan')).toBe(false);
    });
});
