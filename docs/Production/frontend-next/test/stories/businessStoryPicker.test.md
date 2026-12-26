# frontend-next/test/stories/businessStoryPicker.test

Checks "Post a story for…" (DECISIONS 2026-12-25, "Stories on profile pictures…", update 2026-12-26): with two
businesses "+" opens the chooser and the file picker waits for the choice; the story is posted with the chosen
`business_id`; Escape closes it without posting and puts focus back on "+"; a refused post (403
`BUSINESS_NOT_LIVE`) shows the server's message.
