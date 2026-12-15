# Reactions from the reaction button (owner, 17 Nov 2026)

- **Request:** move the emoji row out of the ⋯ menu and the right-click pop-up. Clicking (or hovering) the reaction button pops the emojis up, and the user picks one.
- **Real-stack check:** `reactions-run.mjs` (local stack only), 12/12 checks pass:
  - hovering on a computer opens the row; picking 👏 saves it and it is still there after a reload;
  - the ⋯ menu has no emoji row;
  - clicking a comment's button opens the row and 😂 saves; axe finds no issues;
  - tapping on a phone opens the row; "Remove reaction" removes it;
  - no page errors.
- **Screenshots:** `shots/`.
