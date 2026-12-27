// English verb forms, for the one-line meanings a form choice card gives each option
// ("can read", "is read", "makes someone read", issue #358). Only what those lines need:
// the third person, the past, the past participle and the -ing form of a gloss's verb.
// A gloss of several words ("get up") inflects its first word and keeps the rest.

/** Past and past participle of the irregular verbs a learner's glosses use. */
const IRREGULAR: Record<string, readonly [string, string]> = {
    arise: ['arose', 'arisen'], be: ['was', 'been'], bear: ['bore', 'borne'], beat: ['beat', 'beaten'],
    become: ['became', 'become'], begin: ['began', 'begun'], bend: ['bent', 'bent'], bet: ['bet', 'bet'],
    bind: ['bound', 'bound'], bite: ['bit', 'bitten'], bleed: ['bled', 'bled'], blow: ['blew', 'blown'],
    break: ['broke', 'broken'], breed: ['bred', 'bred'], bring: ['brought', 'brought'], build: ['built', 'built'],
    burn: ['burned', 'burned'], buy: ['bought', 'bought'], catch: ['caught', 'caught'], choose: ['chose', 'chosen'],
    cling: ['clung', 'clung'], come: ['came', 'come'], cost: ['cost', 'cost'], cut: ['cut', 'cut'],
    deal: ['dealt', 'dealt'], dig: ['dug', 'dug'], do: ['did', 'done'], draw: ['drew', 'drawn'],
    drink: ['drank', 'drunk'], drive: ['drove', 'driven'], eat: ['ate', 'eaten'], fall: ['fell', 'fallen'],
    feed: ['fed', 'fed'], feel: ['felt', 'felt'], fight: ['fought', 'fought'], find: ['found', 'found'],
    fly: ['flew', 'flown'], forget: ['forgot', 'forgotten'], forgive: ['forgave', 'forgiven'], freeze: ['froze', 'frozen'],
    get: ['got', 'gotten'], give: ['gave', 'given'], go: ['went', 'gone'], grow: ['grew', 'grown'],
    hang: ['hung', 'hung'], have: ['had', 'had'], hear: ['heard', 'heard'], hide: ['hid', 'hidden'],
    hit: ['hit', 'hit'], hold: ['held', 'held'], hurt: ['hurt', 'hurt'], keep: ['kept', 'kept'],
    know: ['knew', 'known'], lay: ['laid', 'laid'], lead: ['led', 'led'], leave: ['left', 'left'],
    lend: ['lent', 'lent'], let: ['let', 'let'], lie: ['lay', 'lain'], light: ['lit', 'lit'],
    lose: ['lost', 'lost'], make: ['made', 'made'], mean: ['meant', 'meant'], meet: ['met', 'met'],
    overcome: ['overcame', 'overcome'], pay: ['paid', 'paid'], put: ['put', 'put'], quit: ['quit', 'quit'],
    read: ['read', 'read'], ride: ['rode', 'ridden'], ring: ['rang', 'rung'], rise: ['rose', 'risen'],
    run: ['ran', 'run'], say: ['said', 'said'], see: ['saw', 'seen'], seek: ['sought', 'sought'],
    sell: ['sold', 'sold'], send: ['sent', 'sent'], set: ['set', 'set'], shake: ['shook', 'shaken'],
    shine: ['shone', 'shone'], shoot: ['shot', 'shot'], show: ['showed', 'shown'], shut: ['shut', 'shut'],
    sing: ['sang', 'sung'], sink: ['sank', 'sunk'], sit: ['sat', 'sat'], sleep: ['slept', 'slept'],
    slide: ['slid', 'slid'], speak: ['spoke', 'spoken'], spend: ['spent', 'spent'], spin: ['spun', 'spun'],
    split: ['split', 'split'], spread: ['spread', 'spread'], stand: ['stood', 'stood'], steal: ['stole', 'stolen'],
    stick: ['stuck', 'stuck'], sting: ['stung', 'stung'], strike: ['struck', 'struck'], swear: ['swore', 'sworn'],
    sweep: ['swept', 'swept'], swim: ['swam', 'swum'], swing: ['swung', 'swung'], take: ['took', 'taken'],
    teach: ['taught', 'taught'], tear: ['tore', 'torn'], tell: ['told', 'told'], think: ['thought', 'thought'],
    throw: ['threw', 'thrown'], understand: ['understood', 'understood'], wake: ['woke', 'woken'], wear: ['wore', 'worn'],
    weep: ['wept', 'wept'], win: ['won', 'won'], wind: ['wound', 'wound'], write: ['wrote', 'written'],
};

/** One vowel, then one consonant that doubles before -ed and -ing (stop, plan, chat); visit and open do not. */
const DOUBLES = /^[^aeiou]*[aeiou][bdgklmnprt]$/;

/** Applies `change` to a phrase's first word: "get up" becomes "gets up". */
function onHead(phrase: string, change: (verb: string) => string): string {
    const [head, ...rest] = phrase.split(' ');
    return [change(head), ...rest].join(' ');
}

function regularPast(verb: string): string {
    if (verb.endsWith('e')) return `${verb}d`;
    if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ied`;
    if (DOUBLES.test(verb)) return `${verb}${verb.slice(-1)}ed`;
    return `${verb}ed`;
}

/** "reads", "goes", "studies": the third person present. */
export function thirdPerson(phrase: string): string {
    return onHead(phrase, verb => {
        if (verb === 'have') return 'has';
        if (verb === 'be') return 'is';
        if (/(s|x|z|ch|sh|o)$/.test(verb)) return `${verb}es`;
        if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies`;
        return `${verb}s`;
    });
}

/** "read", "ate", "studied": the simple past. */
export function pastTense(phrase: string): string {
    return onHead(phrase, verb => IRREGULAR[verb]?.[0] ?? regularPast(verb));
}

/** "read", "eaten", "studied": the past participle, as in "is eaten". */
export function pastParticiple(phrase: string): string {
    return onHead(phrase, verb => IRREGULAR[verb]?.[1] ?? regularPast(verb));
}

/** "reading", "making", "stopping": the -ing form. */
export function presentParticiple(phrase: string): string {
    return onHead(phrase, verb => {
        if (verb.endsWith('ie')) return `${verb.slice(0, -2)}ying`;
        if (verb.endsWith('e') && !/(ee|ye|oe)$/.test(verb) && verb !== 'be') return `${verb.slice(0, -1)}ing`;
        if (DOUBLES.test(verb)) return `${verb}${verb.slice(-1)}ing`;
        return `${verb}ing`;
    });
}

/** Adjectives whose adverb is the same word, or a different one. */
const ADVERB: Record<string, string> = {
    good: 'well', fast: 'fast', hard: 'hard', early: 'early', late: 'late', high: 'high', low: 'low',
    long: 'long', near: 'near', straight: 'straight', loud: 'loudly', daily: 'daily',
};

/** "quietly", "easily", "gently": how an adjective reads before a verb. Its first word only, as with verbs. */
export function adverbOf(phrase: string): string {
    const [head, ...rest] = phrase.split(' ');
    if (rest.length > 0) return `in a ${phrase} way`;
    if (ADVERB[head]) return ADVERB[head];
    // Friendly, lovely: an adjective already in -ly has no adverb of its own.
    if (head.endsWith('ly')) return `in a ${head} way`;
    if (/[^aeiou]y$/.test(head)) return `${head.slice(0, -1)}ily`;
    if (/[^aeiou]le$/.test(head)) return `${head.slice(0, -1)}y`;
    if (head.endsWith('ic')) return `${head}ally`;
    return `${head}ly`;
}

/**
 * The verb or adjective a gloss names, bare: a verb's "to play (a stringed instrument)" is
 * "play", an adjective's "to be quiet" is "quiet" (a verb's "to be born" keeps its "be").
 * Null when nothing is left.
 */
export function bareGloss(gloss: string, of: 'verb' | 'adjective'): string | null {
    const bare = gloss
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(of === 'adjective' ? /^(to )?be /i : /^to /i, '')
        .trim();
    return bare.length > 0 ? bare : null;
}
