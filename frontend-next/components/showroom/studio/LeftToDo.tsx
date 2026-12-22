import React, { useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/studio';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { itemName } from '@/lib/inlineListItems';
import { useLocalizedSections } from '@/lib/useLocalizedSections';
import type { StudioTodo, TodoPlace } from '@/lib/studioTodo';

export interface LeftToDoData { stops: StudioTodo[]; empty: StudioTodo[]; formData: Record<string, unknown> }

/**
 * "74% filled" as a button (Step 13, part 3): a list of what is left, first what
 * stops publishing, then what is still empty. Each row opens that field.
 */
export default function LeftToDo({ label, dark = false, read, onOpen }: {
  label: string;
  /** Studio's own dark panels. */
  dark?: boolean;
  /** Read when the list opens, so typing in Studio does not work it out each time. */
  read: () => LeftToDoData;
  onOpen: (place: TodoPlace, opener: HTMLElement | null) => void;
}) {
  const { t } = useTranslation();
  const [data, setData] = useState<LeftToDoData | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const picked = useRef(false);
  return (
    <Popover open={data !== null} onOpenChange={(open) => { picked.current = false; setData(open ? read() : null); }}>
      <PopoverTrigger asChild>
        <button ref={trigger} type="button"
          className={`inline-flex min-h-8 items-center gap-1 rounded-full px-1.5 text-xs underline decoration-dotted underline-offset-2 ${dark ? 'text-inverse-foreground/80 hover:text-inverse-foreground' : 'text-muted-foreground hover:text-foreground'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}>
          {label}<span className="sr-only">. {t('studio.left.open')}</span>
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={8} aria-label={t('studio.left.open')} data-testid="left-to-do"
        className="max-h-[min(28rem,var(--radix-popover-content-available-height))] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain p-2 text-sm"
        // The field that was opened keeps the focus.
        onCloseAutoFocus={(e: Event) => { if (picked.current) e.preventDefault(); }}>
        {data && (
          <>
            {data.stops.length + data.empty.length === 0 && <p className="p-1">{t('studio.left.none')}</p>}
            {([['stops', data.stops], ['empty', data.empty]] as const).map(([group, todos]) => todos.length > 0 && (
              <Group key={group} title={t(`studio.left.${group}`, { count: todos.length })} todos={todos} formData={data.formData}
                onPick={(place) => { picked.current = true; setData(null); onOpen(place, trigger.current); }} />
            ))}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Group({ title, todos, formData, onPick }: { title: string; todos: StudioTodo[]; formData: Record<string, unknown>; onPick: (place: TodoPlace) => void }) {
  const { t } = useTranslation();
  const { getSection } = useLocalizedSections();
  return (
    <section className="mb-2 last:mb-0">
      <h4 className="px-1 pb-1 text-xs font-bold">{title}</h4>
      <ul>
        {todos.map((todo) => {
          const sec = getSection(todo.section);
          const field = sec?.fields.find((f) => f.key === todo.field);
          const sub = field?.itemFields?.find((s) => s.key === todo.sub);
          const list = formData[todo.field];
          const entry = todo.index === undefined ? null
            : (Array.isArray(list) && itemName(list[todo.index])) || t('studio.left.entry', { n: todo.index + 1 });
          return (
            <li key={`${todo.kind}-${todo.section}-${todo.field}-${todo.index ?? ''}-${todo.sub ?? ''}`}>
              <button type="button" onClick={() => onPick(todo)}
                className="flex min-h-11 w-full flex-col justify-center rounded-lg px-2 py-1 text-left hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <span className="font-medium">{[entry, sub?.label ?? field?.label ?? todo.field].filter(Boolean).join(': ')}</span>
                <span className="text-xs text-muted-foreground">{sec?.label ?? todo.section}{todo.kind === 'empty' ? '' : ` · ${t(`studio.left.kind.${todo.kind}`)}`}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
