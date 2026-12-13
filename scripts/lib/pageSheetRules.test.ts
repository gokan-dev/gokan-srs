import { describe, expect, it } from 'vitest';
import { leafRules, sharedComponentRestyles } from './pageSheetRules';

describe('leafRules', () => {
    it('keys an innermost rule by its nesting path and declarations, at the line it opens on', () => {
        expect(leafRules('.a {\n    .b { gap: 0; }\n}\n')).toEqual([{ key: '.a .b { gap: 0 }', line: 2, path: ['.a', '.b'], declarations: ['gap: 0'] }]);
    });

    it('keeps a rule of mixin includes only, and skips comments and interpolation', () => {
        expect(leafRules('// .x { a: b }\n.c { @include m; }\n.d-#{$n} { top: 0 }').map(r => r.key)).toEqual(['.c { @include m }', '.d-#{$n} { top: 0 }']);
    });
});

describe('sharedComponentRestyles', () => {
    it('allows a page sheet to place a shared component by its margin', () => {
        expect(sharedComponentRestyles('.tiles { margin-bottom: 1rem; }\n.chip { margin: 0 }')).toEqual([]);
    });

    it('reports a page sheet that restyles a shared class', () => {
        expect(sharedComponentRestyles('.home .tiles { gap: 0; margin: 0 }')).toEqual([{ line: 1, shared: '.tiles', restyled: ['gap: 0'] }]);
    });

    it('reports a modifier and a tile part', () => {
        expect(sharedComponentRestyles('.tiles--wide { gap: 0 }\n.chip--level { color: red }\n.tile-title { font-size: 1rem }').map(r => r.shared)).toEqual(['.tiles--wide', '.chip--level', '.tile-title']);
    });

    it('reports an @include, which may restyle what it is given', () => {
        expect(sharedComponentRestyles('.tile { @include card; }')).toEqual([{ line: 1, shared: '.tile', restyled: ['@include card'] }]);
    });

    it('leaves a page class that only starts like a shared one', () => {
        expect(sharedComponentRestyles('.tiles-heading { gap: 0 }\n.pagers { gap: 0 }')).toEqual([]);
    });
});
