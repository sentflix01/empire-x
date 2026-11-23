'use client';
/**
 * Renders the AI guide's Markdown replies as React elements (no HTML strings,
 * no dangerouslySetInnerHTML). Supported: ### headings, paragraphs, - and 1.
 * lists, **bold**, *italic* / _italic_, `code`, and [text](/app-path) links.
 * Only app-relative links ("/…", never "//…") become links; anything else is
 * shown as plain text, so a reply can never send the user to another site.
 */
import React from 'react';
import Link from 'next/link';

type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] };

export function isSafeAppHref(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//') && !/[\s<>"'\\]/.test(href) && href.length <= 200;
}

export function parseBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flushParagraph = () => { if (paragraph.length) { blocks.push({ kind: 'paragraph', text: paragraph.join(' ') }); paragraph = []; } };
  const flushList = () => { if (list) { blocks.push({ kind: 'list', ...list }); list = null; } };

  for (const rawLine of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.trimEnd();
    const heading = line.match(/^\s{0,3}#{1,4}\s+(.*)$/);
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (!line.trim()) { flushParagraph(); flushList(); continue; }
    if (heading) { flushParagraph(); flushList(); blocks.push({ kind: 'heading', text: heading[1] }); continue; }
    if (bullet || numbered) {
      flushParagraph();
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) { flushList(); list = { ordered, items: [] }; }
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }
    // A wrapped line continues the previous list item.
    if (list && /^\s{2,}\S/.test(rawLine)) { list.items[list.items.length - 1] += ` ${line.trim()}`; continue; }
    flushList();
    paragraph.push(line.trim());
  }
  flushParagraph();
  flushList();
  return blocks;
}

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|(?<![\w*])\*[^*\s][^*]*\*(?!\w)|(?<![\w_])_[^_\s][^_]*_(?![\w]))/g;

export function renderInline(text: string, onNavigate?: () => void): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(INLINE)) {
    const token = match[0];
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    last = at + token.length;
    if (token.startsWith('**')) {
      out.push(<strong key={key++} className="font-semibold">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`')) {
      out.push(<code key={key++} className="rounded bg-secondary px-1 py-0.5 text-[0.85em]">{token.slice(1, -1)}</code>);
    } else if (token.startsWith('[')) {
      const [, label, href] = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/) ?? [];
      out.push(isSafeAppHref(href ?? '')
        ? <Link key={key++} href={href} onClick={onNavigate} className="font-medium text-primary underline underline-offset-2 hover:no-underline">{label}</Link>
        : <span key={key++}>{label}</span>);
    } else {
      out.push(<em key={key++}>{token.slice(1, -1)}</em>);
    }
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function AssistantMarkdown({ text, onNavigate }: { text: string; onNavigate?: () => void }) {
  return (
    <div className="space-y-2 break-words">
      {parseBlocks(text).map((block, i) => {
        if (block.kind === 'heading') return <p key={i} className="font-semibold text-foreground">{renderInline(block.text, onNavigate)}</p>;
        if (block.kind === 'paragraph') return <p key={i}>{renderInline(block.text, onNavigate)}</p>;
        const ListTag = block.ordered ? 'ol' : 'ul';
        return (
          <ListTag key={i} className={`${block.ordered ? 'list-decimal' : 'list-disc'} space-y-1 pl-5`}>
            {block.items.map((item, j) => <li key={j}>{renderInline(item, onNavigate)}</li>)}
          </ListTag>
        );
      })}
    </div>
  );
}
