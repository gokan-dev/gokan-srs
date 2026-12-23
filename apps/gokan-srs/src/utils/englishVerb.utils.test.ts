import { describe, expect, it } from 'vitest';
import { adverbOf, bareGloss, pastParticiple, pastTense, presentParticiple, thirdPerson } from './englishVerb.utils';

describe('English verb forms', () => {
    it('writes the third person', () => {
        expect(thirdPerson('read')).toBe('reads');
        expect(thirdPerson('go')).toBe('goes');
        expect(thirdPerson('watch')).toBe('watches');
        expect(thirdPerson('study')).toBe('studies');
        expect(thirdPerson('play')).toBe('plays');
        expect(thirdPerson('have')).toBe('has');
        expect(thirdPerson('get up')).toBe('gets up');
    });

    it('writes the past, irregular verbs included', () => {
        expect(pastTense('eat')).toBe('ate');
        expect(pastTense('read')).toBe('read');
        expect(pastTense('wait')).toBe('waited');
        expect(pastTense('stop')).toBe('stopped');
        expect(pastTense('visit')).toBe('visited');
        expect(pastTense('study')).toBe('studied');
        expect(pastTense('praise')).toBe('praised');
    });

    it('writes the past participle', () => {
        expect(pastParticiple('eat')).toBe('eaten');
        expect(pastParticiple('write')).toBe('written');
        expect(pastParticiple('praise')).toBe('praised');
        expect(pastParticiple('take off')).toBe('taken off');
    });

    it('writes the -ing form', () => {
        expect(presentParticiple('eat')).toBe('eating');
        expect(presentParticiple('make')).toBe('making');
        expect(presentParticiple('run')).toBe('running');
        expect(presentParticiple('lie')).toBe('lying');
        expect(presentParticiple('see')).toBe('seeing');
        expect(presentParticiple('open')).toBe('opening');
    });

    it('writes an adjective as an adverb', () => {
        expect(adverbOf('quiet')).toBe('quietly');
        expect(adverbOf('easy')).toBe('easily');
        expect(adverbOf('gentle')).toBe('gently');
        expect(adverbOf('fast')).toBe('fast');
        expect(adverbOf('good')).toBe('well');
        expect(adverbOf('friendly')).toBe('in a friendly way');
    });
});

describe('bareGloss', () => {
    it('drops "to" and what is in brackets', () => {
        expect(bareGloss('to play (a stringed or keyboard instrument)', 'verb')).toBe('play');
        expect(bareGloss('to be born', 'verb')).toBe('be born');
        expect(bareGloss('to be quiet', 'adjective')).toBe('quiet');
        expect(bareGloss('expensive', 'adjective')).toBe('expensive');
        expect(bareGloss('(of a sound)', 'adjective')).toBeNull();
    });
});
