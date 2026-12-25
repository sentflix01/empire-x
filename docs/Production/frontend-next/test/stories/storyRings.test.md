# frontend-next/test/stories/storyRings.test

Checks stories on profile pictures (DECISIONS 2026-12-25, "Stories on profile pictures; a demo button for guests; Showrooms in the bottom bar"): rings on pictures with live stories open them, others stay profile
links; personal and business stories are loaded separately; guests get business stories only and no "+"; "+"
posts a personal story in the Social feed and a business story (`business_id`) in the Business feed, or a personal
one without a business; the `stories` flag off shows no rings or "+" and loads nothing.
