# Open Arabic cover direction

Start the next session by opening [the approved contact sheet](approved.jpg) and [the review history](decisions.json). The numbers under the pictures are article IDs. The first three rows come from round 5 and the last two from round 6. Full-resolution sources live in `../article-review-{round}/proposals/{id}.png`.

## The look the user chose

Imagine everyday Muslim life in Kuala Lumpur around 2079. The user named Blade Runner and Neuromancer for the atmosphere. Make original, photorealistic fine-art street photographs. The most useful reference is round 5, where the user chose 44 of 46. Round 6 had 39 of 50.

- Let a believable human moment carry the article. The son slows down under an umbrella for his father (515). A courier puts down a prayer mat between motorcycles (360). A surgeon concentrates on one life (443). Choose a gesture specific enough that moving the cover to a different article would cost it something.
- Use the city for scale and tension. Think stacked flats, elevated trains, tropical vegetation, patched concrete, tiny food stalls, neon reflected in a visor, and ordinary people going about their day in modest clothes. Let technology show up in the infrastructure. Leave room for real wear, imperfect weather, faces in shadow and unposed movement.
- Work in dense blacks and indigo. Pick one distinctive source of color per scene, such as a vermilion umbrella, amber escalator, fluorescent jade ceiling, or violet billboard. Use soft halation, wet glass, steam, motion blur and natural skin texture when the scene earns them. Keep one subject legible at thumbnail size.
- Vary the camera. Alternate intimate portraits, paired figures in motion, strong overhead patterns, layered reflections and a lone person dwarfed by architecture. Study 359 for a reflected eye, 297 for a single lit office, 385 for a city inverted underfoot and 281 for overhead community life. Some frames can be bright. Avoid repeating a rainy alley or the twin towers across the set.
- Read the actual subject first. For historical or sacred narratives, consider a present-day parallel or a detail grounded in the text. Keep locations that matter, as in 504 at Muzdalifah. Avoid portraying prophets or divine beings, invented Arabic, visible text, brand marks, watermarks, costume sci-fi, fake interfaces, generic stock poses and glossy renders. Check anatomy, religious practice, reflections and small details up close.
- The user explicitly likes the existing covers on 449, 329, 293, 513 and 542. Those five correspond to the original references in order. A shared file alone is a poor reason to replace an image. Protect covers already strong in this style. Prefer generic landscape placeholders, unrelated open books, interchangeable portraits and weak article matches. The user flagged 539 as off topic. A beautiful image still has to fit.

## Next review

The next planned round is **50 new private proposals**. Refresh the published article list from the Open Arabic project using the root AGENTS.md. At the last check 239 articles were published and 78 were outside rounds 4–7. Compare both article IDs and live filenames with the history, inspect earlier rounds 1–3 too, and prioritize the weakest still in use. Keep 404 and 539 separate. The second revisions of 527 and 529 are private in `../article-review-7-rework-2/`. Their separate export is `open-arabic-review-7-rework-2.txt`. For these accounts use places and objects without portraying the Prophet or his companions.

Use the imagegen skill, one original landscape image per article. Open selected approved PNGs and use them as visual references for lighting and composition. Give each scene a distinct action, point of view and palette. A useful starting prompt follows.

> A single edge-to-edge horizontal 1.618:1 fine-art photograph. Use the reference for color, emotional scale and optical realism. Invent a different moment in a humid Malaysian megacity in 2079. Ordinary Muslim life, massive layered architecture, deep pools of shadow, bold silhouettes, cinematic color from real practical lights, imperfect candid movement. [Specific action, setting, lens position, source of light and article connection.] No text, logos, watermarks or overlays.

Adapt `../article-review-7/index.html` for `../article-review-8/`. Use fresh titles and summaries, matching current WebPs, full PNG proposals, ten groups of five, specific editorial notes, and new storage key and export filename for round 8. Check the Explore crop, zoom, phone and desktop layouts, persistence, filters, resume and export. Run yarn validate once after edits. Keep the review offline until the user asks to apply picks.

## State at handoff

The history file records the exported choices and the live filename at the last verification. All seven Round 4 selections are live. Round 5 has 44 applied, round 6 has 39 and round 7 has 40. Round 7 also had four keep decisions and six reworks. Four revised covers (291, 573, 396 and 544) went live from `../article-review-7-rework/`, followed by 527 and 529 from `../article-review-7-rework-2/`. All six reworks are live, bringing round 7 to 46 and the verified total to 136. The second revisions are recorded under `revision2`. In the history, the original choice is retained and the revision field identifies the later decision and source folder.

When asked to apply an export, match article ID, title and original cover against live data first. Use only the requested round’s “Use proposal” entries. Preserve the existing URL format, leave other records and old image files intact, and verify public image bytes and article links afterward. The previous workflow used full-size WebP at quality 92, method 5, with a filename from the first 20 hex characters of the WebP SHA-256 digest. Follow root AGENTS.md for authorization and credential handling.
