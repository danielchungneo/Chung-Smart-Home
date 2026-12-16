# Bathroom Games — Implementation Specification

## 1. Overview

Expand the existing QR-accessible bathroom web app and The Loo-vre drawing gallery with two asynchronous collaborative games: **The Porcelain Picasso** and **Toilet Telephone**. Visitors play on their phones, contribute one turn to a game, and leave the next turn for another visitor. No simultaneous players or account registration are required.

### Goals
- A turn should typically take 30–90 seconds, without a mandatory timer.
- Make participation easy for first-time guests.
- Preserve unfinished games across visits, including gaps of days or weeks.
- Reveal completed artwork and chains in a browsable archive.
- Reuse the existing canvas, persistence, components, typography and styling where practical.

### Instructions for the Cursor agent
Inspect the existing codebase, routes, QR entry flow, drawing canvas, database, storage, authentication/guest identification, and gallery before implementing. Adapt the proposed architecture to the existing stack; do not introduce a new framework or replace working infrastructure. Preserve the existing standalone doodle and review flows. Treat proposed names and defaults below as configurable. Use the existing migration and testing conventions. Do not expose secrets or perform destructive migrations.

## 2. Game: The Porcelain Picasso

### Concept
A collaborative hidden drawing game inspired by Exquisite Corpse. Three visitors independently draw parts of a single character without seeing each other's full artwork. The final creature is revealed when all three sections have been submitted.

**Tagline:** Three artists. One questionable masterpiece.

### Rules
1. A game consists of exactly three sequential turns: head, torso, legs/feet.
2. The first visitor draws the head. The second draws the torso. The third draws the legs.
3. Each visitor draws only within their assigned section.
4. The second and third visitors may see connection marks at the top of their section, but never the previous completed sections.
5. Artists may draw humans, monsters, animals, robots or anything else that fits their section.
6. Players can undo, redo and clear their own drawing before submission. Submitted turns are immutable to guests.
7. A player contributes at most once to the same game, where identifiable by the existing guest/session mechanism.
8. When all three turns are submitted, combine them into a single vertically stacked image and publish the completed game to the archive, subject to any existing moderation policy.
9. Start a fresh game when the next eligible visitor arrives and no playable game exists.

### Turn flow
| Turn | Task | Visible context | Result |
|---|---|---|---|
| 1 | Draw a head | Blank section; lower connection guides | Head saved; torso unlocked |
| 2 | Draw a torso | Neck connection guides only; lower connection guides | Torso saved; legs unlocked |
| 3 | Draw legs and feet | Waist connection guides only | Full creature assembled and revealed |

### Canvas and composition
- Suggested logical canvas: 600 × 900 units, split into three 600 × 300 sections. Scale responsively to the phone; preserve aspect ratio and logical coordinates.
- Reuse the existing drawing tools (brush, eraser, color picker, undo/redo and clear) as appropriate.
- Use a consistent background and compatible brush settings across sections.
- Suggested MVP: use standardized connection marks at matching horizontal coordinates for the neck and waist; guides are instructional overlays and are not baked into submitted artwork. Encourage strokes to meet the guides at the section edges. Artists may ignore guides for comic effect.
- Optional later enhancement: derive seam hints from a narrow strip of the previous drawing, with the rest masked. Never send the full hidden drawing to the next player's client.
- Export each section in a consistent format and dimension. Composite them without gaps, stretching or duplicated seam guides. Retain original sections for the archive.

### Screen states
- **Landing:** game description, Play button, completed gallery.
- **Turn:** “Draw the head/body/legs,” progress such as “Artist 2 of 3,” connection guides, drawing tools, Submit button.
- **After turns 1–2:** “Your masterpiece is in someone else's hands.” Show progress but not hidden artwork.
- **After turn 3:** reveal the complete creature and its three contributions, with optional anonymous nicknames and dates.
- **Returning participant:** show their pending/completed game status; allow participation in a different game if available.

### Example
- Guest A draws a majestic chicken head.
- Guest B draws a muscular knight's torso.
- Guest C draws roller-skating octopus tentacles.
- The completed character is revealed to everyone in the archive.

## 3. Game: Toilet Telephone

### Concept
An asynchronous drawing-and-guessing telephone game. A phrase becomes a drawing, the drawing becomes a phrase, and the cycle repeats. Visitors can only see the immediately preceding contribution. The comedy comes from seeing how the original idea changes over time.

**Tagline:** Things get lost in the flush.

### Rules
1. Each game has six sequential turns, alternating text and drawing, beginning with text. Six is a proposed configurable MVP default.
2. The first visitor writes a short, drawable prompt.
3. The next visitor draws the prompt without intentionally writing its answer on the canvas.
4. The next visitor sees only that drawing and describes what they think it depicts.
5. Continue alternating until the sixth turn is submitted.
6. Text turns cannot see earlier prompts or drawings. Drawing turns see only the immediately preceding text.
7. Each visitor contributes at most once per game where identifiable. No guest can edit a submitted contribution or skip a turn to reveal hidden content.
8. At completion, reveal the entire chain in chronological order, including the original prompt and final drawing.
9. Archive the completed chain and make a new game available.

### Turn flow
| Turn | Type | Task |
|---|---|---|
| 1 | Text | Write an original prompt |
| 2 | Drawing | Illustrate the original prompt |
| 3 | Text | Describe drawing 2 |
| 4 | Drawing | Illustrate description 3 |
| 5 | Text | Describe drawing 4 |
| 6 | Drawing | Illustrate description 5; reveal chain |

A five- or seven-turn configuration would end with a text interpretation rather than a drawing. Keep the chosen sequence fixed for each game once it begins.

### Text and drawing inputs
- Text: short single-line or multiline input, suggested limit 120 characters; trim whitespace and reject empty submissions.
- Optional starter-prompt suggestions for turn 1 only, such as “A dinosaur at a job interview.”
- Drawings: use the existing mobile canvas, ideally square with consistent logical dimensions (e.g. 600 × 600). Reject empty or fully erased drawings.
- Show previous drawings as read-only images; show preceding text clearly above the canvas for drawing turns.
- No guessing score, winning condition or AI judging is needed. The reveal is the reward.

### Screen states
- **Landing:** description, Play button, completed chains.
- **Prompt:** “Start the telephone chain. Write something ridiculous to draw.”
- **Drawing:** “Draw this without using words.” Display only the previous text and canvas.
- **Guess:** “What do you think this is?” Display only the previous image and a text field.
- **Submitted:** “Your turn is done. The next visitor will take it from here.” Show turn progress.
- **Completed:** display all six contributions as an alternating vertical timeline optimized for mobile. Let visitors revisit completed chains without participating again.

### Example chain
1. Text: “A duck committing tax fraud.”
2. Drawing: A duck at a desk surrounded by paperwork.
3. Text: “A duck doing its math homework.”
4. Drawing: A duck with glasses solving equations.
5. Text: “A bird struggling through engineering school.”
6. Drawing: A bird buried in textbooks and calculators.

## 4. Shared mobile UX

- Keep the QR landing page fast and usable in mobile Safari and Chrome; provide clear game entry points alongside the existing gallery.
- Use a single-column layout, generous touch targets (at least 44 CSS pixels), readable text, and no hover-only controls.
- Fit the canvas within the viewport without horizontal scrolling. Use pointer events for finger/stylus input and pointer capture where appropriate. Disable page scrolling gestures only inside the active drawing surface; preserve normal scrolling elsewhere.
- Preserve drawings through resize and orientation changes using logical coordinates or a canonical backing canvas.
- Place brush controls and Submit within easy thumb reach; account for mobile safe areas and on-screen keyboards.
- Allow optional guest nicknames; default to “Anonymous Artist” or “Anonymous Guest.” No registration wall.
- Show explicit loading, error, retry and submission-success states. Prevent accidental duplicate submissions.
- Keep a local draft when practical, scoped to the specific game and turn. Never automatically submit a draft. Clear it after confirmed submission or when its turn is no longer valid, with a clear explanation to the guest.
- Provide an easy return to the QR landing page and completed gallery. Do not require a guest to wait for the next player.
- Use the existing Home Hub visual identity, with playful bathroom-themed copy.

## 5. Game lifecycle and persistence

### Game states
- `active`: awaiting its next contribution (including a newly created empty game).
- `completed`: all required contributions accepted; no further turns allowed.
- `archived`: optional separate visibility/lifecycle state if the existing application needs it. Otherwise, completed games form the archive automatically.

A turn may additionally have a short-lived reservation, independent of game state.

### Assignment and concurrency
- Resume an eligible active game before creating a new one. Prefer the oldest eligible unreserved game.
- Never assign the same game to a known prior contributor. If no eligible game exists, allow a new game rather than asking a returning guest to impersonate someone else.
- Avoid unbounded game creation: use a configurable active-game cap or existing admin limits. If all games are busy or the cap is reached, offer the gallery and a retry.
- Reserve turns atomically when a visitor starts playing, not merely when they browse the landing page. Suggested lease: five minutes, renewable while actively editing, with a reasonable maximum duration. Abandoned turns become available again without losing submitted contributions.
- Validate reservations, participant eligibility, expected turn index and contribution type on the server. Enforce unique game/turn index and game/participant constraints where applicable.
- Save a contribution and advance the game in a transaction or equivalent atomic operation. Reject stale submissions gracefully. Use idempotency keys to handle network retries.
- On the final submission, mark the game complete and generate its reveal. If image composition runs separately, track processing state and retry failed jobs without duplicating contributions.
- Do not expire unfinished games just because several days have passed. Admins may reset or remove abandoned/problematic games.

### Anonymous identity limitation
Reuse existing guest identity if present; otherwise use a server-issued random guest token persisted in a first-party cookie or equivalent. Anonymous browser identity is best-effort: another device, private browsing, or clearing storage can bypass the one-turn rule. Do not fingerprint devices or require personal details just to enforce it.

## 6. Suggested data model

Adapt naming and types to the existing database and storage infrastructure.

### `games`
| Field | Purpose |
|---|---|
| `id` | Unique game identifier |
| `type` | `porcelain_picasso` or `toilet_telephone` |
| `status` | Lifecycle status |
| `current_turn` | Next expected turn index |
| `total_turns` | 3 or configured telephone length |
| `created_at`, `updated_at`, `completed_at` | Timestamps |
| `composite_asset_key` | Optional completed Picasso image |
| `reveal_status` | Optional processing/ready/failed status |
| `visibility` | Published/hidden/pending, aligned with existing moderation |

### `game_turns`
| Field | Purpose |
|---|---|
| `id`, `game_id` | Contribution ID and parent game |
| `turn_index` | Sequential index, unique per game |
| `participant_id` | Anonymous guest identifier; internal only |
| `display_name` | Optional public nickname |
| `contribution_type` | `text` or `drawing` |
| `section` | Optional Picasso head/torso/legs |
| `text_content` | Text contribution, if applicable |
| `drawing_asset_key` | Drawing reference, if applicable |
| `created_at` | Submission timestamp |
| `idempotency_key` | Duplicate-request prevention |

### `turn_reservations` (or equivalent existing mechanism)
Store game ID, turn index, participant ID, reservation token, expiration and renewal information. Enforce at most one active reservation per game/turn with an atomic claim operation.

## 7. Security, moderation and access

- Preserve the existing QR/token access boundaries; do not assume the URL itself authenticates a specific guest.
- Enforce turn visibility on the server, including direct asset access. Do not deliver full hidden chains to the browser and simply hide them using CSS.
- Use private storage or authorized asset delivery for unrevealed contributions; expose only the current authorized context and completed published reveals.
- Validate text lengths, image format, dimensions and upload size; sanitize/escape text and nicknames. Avoid unsafe SVG uploads or sanitize them using the application's existing safe approach.
- Use existing rate limits or reasonable guest submission limits. Provide admin ability to hide/delete/reset offensive or broken games, including removing associated public assets as appropriate.
- Never expose internal guest tokens or identifiers in public gallery responses.

## 8. Suggested feature boundaries

Use the existing routing and API conventions rather than assuming these are literal paths:
- Game landing and selection
- Start/claim turn
- Fetch authorized current-turn context
- Renew or release reservation
- Submit contribution
- Fetch completed reveal and archive listing
- Admin moderation/reset

Shared components: game card, progress indicator, drawing canvas adapter, guest nickname input, submission confirmation, gallery entry, error and retry states. Game-specific components: Picasso section editor and composite reveal; Telephone prompt/guess editor and timeline reveal.

## 9. MVP implementation order

1. Inspect current app and document integration decisions.
2. Implement shared data model, guest identity, turn assignment and server-side validation.
3. Implement Picasso using the existing canvas and composite reveal.
4. Implement Telephone using shared turn logic, text input and canvas.
5. Add completed game gallery entries and navigation without disrupting existing doodles or reviews.
6. Add moderation, concurrency handling and mobile QA.

Do not add leaderboards, timers, AI-generated artwork, notifications or mandatory logins for the MVP. These are optional future enhancements, not requirements.

## 10. Acceptance criteria

- A guest can scan the existing QR code, find either game and submit a turn entirely on a phone.
- Picasso completes after three valid contributions; the final composite contains all three sections in order with no unintended gaps or instructional overlays.
- Telephone completes after six valid contributions; its types alternate correctly and the full timeline is revealed in order.
- Guests cannot fetch hidden turns or hidden assets via direct requests.
- Known repeat participants cannot contribute twice to the same game, but can play another game.
- Two guests attempting the same turn cannot both advance it; retries do not create duplicate contributions.
- An abandoned reservation expires; another guest can continue the game. Unfinished games remain available across days or weeks.
- Empty drawings/text are rejected; failed submissions can be retried without losing the draft while the turn remains valid.
- Completed games appear in the archive and respect moderation settings.
- Mobile drawing, scrolling, orientation changes, keyboard behavior and touch controls work on iOS Safari and Android Chrome.
- Existing standalone drawing gallery, reviews and QR entry flow continue to function.

## 11. Future enhancements (optional)

- Guest voting and favorite completed creations.
- Generated creature names and gallery exhibit numbers.
- Different Picasso themes and section templates.
- Configurable Telephone chain length and prompt categories.
- A “Your game is ready” link for returning contributors, without requiring notification permissions.

