# frontend-next/components/SkipLink

## 1. What is this?

**Shared component.** "Skip to main content": the first stop of the Tab key on every page, hidden until it has the keyboard focus.

## 2. Why does it exist?

People who use a keyboard or a screen reader can pass the menus (WCAG 2.4.1). It was written in `app/layout.tsx`, which cannot follow the chosen language.

## 3. What does it do?

Links to `#main-content`, the page's main part (`components/layout/MainContent.tsx`). Its text is `shell.skipToContent`.

## 4. What does it touch?

**Used by:** `app/providers.tsx`, as the first element on the page.

**Source:** `frontend-next/components/SkipLink.tsx`
