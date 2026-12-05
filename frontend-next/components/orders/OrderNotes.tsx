'use client';
/**
 * OrderNotes — what the client wrote with a request (a quote's details, a job
 * application's note and link: Professional Services audit F-002, F-005), for
 * the owner. Plain text; a "Link: https://…" line (the server accepts only
 * https) becomes a link that opens in a new tab without passing the page.
 */
import React from 'react';

export default function OrderNotes({ notes }: { notes: string }) {
  const lines = notes.split('\n');
  return (
    <div className="mt-1 text-xs text-muted-foreground whitespace-pre-line break-words" data-testid="order-notes">
      {lines.map((line, i) => {
        const m = /^Link: (https:\/\/\S+)$/.exec(line);
        return (
          <React.Fragment key={i}>
            {m ? <>Link: <a href={m[1]} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-primary underline break-all">{m[1]}</a></> : line}
            {i < lines.length - 1 ? '\n' : null}
          </React.Fragment>
        );
      })}
    </div>
  );
}
