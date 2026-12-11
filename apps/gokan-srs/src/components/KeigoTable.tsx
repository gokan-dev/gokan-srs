import { Fragment, type ReactNode } from "react";
import { KEIGO_KIND_LABEL, KEIGO_WORDS, headwordOf, type KeigoCell, type KeigoTable as Table, type KeigoTableWord } from "@gokan/dataset-schema";
import { LookupLink } from "./lookup/LookupLink";
import { vocabPath } from "../utils/navigation.utils";

const ROW = 'border-b border-divider last:border-b-0 max-sm:block max-sm:py-3';
const ROW_HEAD = 'py-3 pr-4 align-baseline font-medium text-primary max-sm:block max-sm:p-0';
const CELL = 'py-3 pr-4 align-baseline max-sm:block max-sm:p-0 max-sm:mt-2 max-sm:ml-4';
/** A word of the table: a 44px tap target on a phone, padded rather than set in a 44px line so a cell's words still wrap as text, as the dictionary's. The page's own word is padded too, so a row's spacing does not depend on whether its word is a link. */
const TAP = 'max-sm:min-h-11 max-sm:py-[calc((2.75rem_-_1lh)/2)]';
/** The Plain row's words sit side by side on a phone: each is one short word. */
const PLAIN_CELL = 'py-3 pr-4 align-baseline max-sm:inline-block max-sm:p-0 max-sm:mt-1 max-sm:ml-4';

/** A word of the table: the page's own bold and unlinked, every other a link to its page. */
function TableWord({ word }: { word: KeigoTableWord }) {
    const headword = headwordOf(word.forms);
    if (word.current) return <strong className={`inline-block font-semibold ${TAP}`}>{headword}</strong>;
    return (
        <LookupLink to={vocabPath(word.id)} target={{ kind: 'word', vocabId: word.id }} className={`inline-block text-accent hover:underline ${TAP}`}>
            {headword}
        </LookupLink>
    );
}

/** A cell's words, comma-separated, each wrapping whole, and "+N more" on the plain word's page, which lists them all. */
function CellWords({ cell, morePath }: { cell: KeigoCell; morePath?: string }) {
    return (
        <>
            <span lang="ja" className="font-mincho text-lg text-primary">
                {cell.words.map((word, at) => (
                    <Fragment key={word.id}>{at > 0 && ', '}<TableWord word={word} /></Fragment>
                ))}
            </span>
            {cell.more > 0 && morePath && (
                <LookupLink to={morePath} target={undefined} className={`block font-sans text-sm text-accent hover:underline ${TAP}`}>{KEIGO_WORDS.more(cell.more)}</LookupLink>
            )}
        </>
    );
}

/** `fit`: the label column as wide as its words (a pair's two rows), not half the table, so a label reads with its words. */
function RowHead({ name, use, fit = false }: { name: string; use?: string; fit?: boolean }) {
    return (
        <th scope="row" role="rowheader" className={fit ? `${ROW_HEAD} sm:w-px sm:whitespace-nowrap` : ROW_HEAD}>
            {name}
            {use && <span className="block font-normal text-tertiary whitespace-nowrap">{use}</span>}
        </th>
    );
}

/**
 * The keigo set a word belongs to (services/exercise/keigo.ts), the same on every word of it: one
 * column per plain word, its Plain row, then a row per kind saying when it is used; or a family
 * word's two rows, your own and someone else's. On a phone the table stacks by kind, each plain
 * word's forms indented under the kind and named (the column heads stay for screen readers). The
 * roles are explicit, as the dictionary's: a stacked table is display: block on a phone, which drops
 * a table's implicit roles in Chrome and Safari.
 */
export function KeigoTable({ table }: { table: Table }) {
    let body: ReactNode;
    let head: ReactNode = null;
    if (table.type === 'pair') {
        body = (
            <>
                <tr role="row" className={ROW}><RowHead name={KEIGO_WORDS.own} fit /><td role="cell" className={CELL}><CellWords cell={table.own} /></td></tr>
                <tr role="row" className={ROW}><RowHead name={KEIGO_WORDS.others} fit /><td role="cell" className={CELL}><CellWords cell={table.others} /></td></tr>
            </>
        );
    } else {
        const many = table.columns.length > 1;
        head = (
            <thead role="rowgroup" className="max-sm:sr-only">
                <tr role="row" className="border-b border-divider">
                    <td role="cell" />
                    {table.columns.map(column => (
                        <th key={column.plain.id} scope="col" role="columnheader" lang="ja" className="py-2 pr-4 font-gothic font-medium text-secondary">{headwordOf(column.plain.forms)}</th>
                    ))}
                </tr>
            </thead>
        );
        body = (
            <>
                <tr role="row" className={ROW}>
                    <RowHead name={KEIGO_WORDS.plain} />
                    {table.columns.map(column => (
                        <td key={column.plain.id} role="cell" lang="ja" className={`${PLAIN_CELL} font-mincho text-lg text-primary`}><TableWord word={column.plain} /></td>
                    ))}
                </tr>
                {table.kinds.map(kind => (
                    <tr key={kind} role="row" className={ROW}>
                        <RowHead name={KEIGO_KIND_LABEL[kind].name} use={KEIGO_KIND_LABEL[kind].use} />
                        {table.columns.map(column => {
                            const cell = column.cells[kind];
                            return (
                                <td key={column.plain.id} role="cell" className={CELL}>
                                    {many && <span lang="ja" className="sm:hidden block font-gothic text-sm text-tertiary">{headwordOf(column.plain.forms)}</span>}
                                    {cell ? <CellWords cell={cell} morePath={vocabPath(column.plain.id)} /> : <span className="text-tertiary"><span aria-hidden="true">-</span><span className="sr-only">{KEIGO_WORDS.none}</span></span>}
                                </td>
                            );
                        })}
                    </tr>
                ))}
            </>
        );
    }
    return (
        <table role="table" className="w-full font-sans text-sm text-left border-collapse max-sm:block">
            {head}
            <tbody role="rowgroup" className="max-sm:block">{body}</tbody>
        </table>
    );
}
