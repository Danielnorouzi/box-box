# Critique

Use this on screenshots, never on the code. You wrote the code, so you will read your intentions into
it. If a problem is visible in a picture, it is real, whatever the code says.

Open the first-screen shots, then the scroll sheets, then the phone. Make each pass on its own.

## The passes

1. **One second, then five.** Glance and look away. What did you see? There should be one answer: a
   word, an image, an object. "A website" means no focal point. Then five seconds as a stranger: what
   is this, who is it for, what do I do?
2. **Squint.** Text becomes grey bars. The page should reduce to two or three masses with clear size
   differences. Many similar masses means everything is medium.
3. **Cover the logo.** Could this be a competitor or another industry? If swapping the name and noun
   gives an equally valid page, there is no idea. Then scroll: does the idea reach the footer?
4. **Edges.** Follow the left edge of each text block. Two or three positions reused on purpose, or
   six placed one at a time?
5. **Space and frame.** Related close, unrelated far. Equal page margins. Any hole beside a short
   column? Any stretch of nothing over half a screen?
6. **Type.** Decisive jump from body to headline? Over five sizes? An orphan word? A phrase split by a
   line break? Paragraph over 75 characters?
7. **Colour.** Name the proportions. Accent in ten places means nothing.
8. **Pictures.** Count the real ones. Each doing a job? Shared crops and light? Grey box anywhere?
9. **Sameness.** One word per section's layout. The same word twice running is the template showing.
10. **Phone.** Its own composition, or the desktop squeezed? First screen still one clear thing?
11. **Fullness.** Screen by screen: a composed poster, or small text with dead ground beside it?
12. **Substance.** Does every section deliver its full information at a readable size?
13. **Collisions.** Anything lying on a headline or button at any scroll position? Anything off the
    edge of the phone?
14. **Motion.** At full speed then slowed. Does anything pop, flash, or stop dead? Does the first frame
    work alone? Is there one thing to look at while it moves?
15. **The hand.** Hover, press, focus, empty, loading, error. Does each exist? Does it feel immediate?

For glass surfaces add: what is behind it, is the text legible at the worst spot, is there one layer
only, and does it look like the user's widget or like a grey box?

## Scoring

Score like a jury, 1 to 10. **Design 40%, usability 30%, creativity 20%, content 10%.**

| Score | Design | Usability | Creativity | Content |
| --- | --- | --- | --- | --- |
| 9-10 | Every screen holds as a poster | Obvious without scrolling, flawless on phone | A concept not seen applied this way | Every line could only be this subject |
| 8 | Confident, one or two soft spots | Clear, minor friction | Clear idea, one memorable move | Concrete, some generic lines |
| 7 | Clean, clear system, little tension | Works, one real problem | Tasteful known approach | Clear but plain |
| 6 | Tidy but anonymous | Something to hunt for | The category default | Slogans and filler |

Real Sites of the Day land around 7.5 to 8.0. An honest 8.5 is rare. If your first score for your own
work is 9, score it again as the juror who did not build it.

For an Operate screen weight usability 50, design 35, creativity 5, content 10, and ask instead: could
someone finish the job without thinking, is one job per screen, does it feel instant.

## Caps

These override the arithmetic.

| Condition | Cap |
| --- | --- |
| Any FAIL from `look.py` still open | overall 6.0 |
| Eyebrow, mono labels, 01/02/03, decorative gradient, resting glow | overall 6.5 |
| Could belong to anyone (pass 3) | creativity 6 |
| Idea still works for the nearest competitor | creativity 7 |
| Under four real pictures on a Persuade page | design 6.5 |
| Page barely moves, or one identical fade everywhere | design 7 |
| Placeholder content anywhere | content 5 |
| Two or more mostly empty desktop screens | design 6.5 |
| No clear title on the first screen | usability 6 |
| Anything covering a headline at any scroll position | usability 6 |
| A blank band where a reveal failed | usability 5 |
| Unequal margins, or a section huddled to one side | design 6.5 |

## Writing it down

Use this shape so rounds compare:

```
ROUND n
Seen in one second: …
Idea (one sentence): …
Live thing: …
Layouts: hero=… / …=… / …
Scores: design _ · usability _ · creativity _ · content _ → overall _._
Caps applied: …
Top three problems, each with its screenshot and fix:
1. …
```

Name problems as a designer would to a colleague: "the supporting paragraph starts 40px left of the
headline's edge", "the phone hero crops the bottle out of frame". "Could be more polished" is not a
finding.

## What to fix first

Later items cannot rescue earlier ones.

1. **The idea.** If pass 3 fails, change the concept, not the details.
2. **Hierarchy.** One dominant thing per screen. Make the big thing bigger.
3. **Composition.** Edges, section spacing, variety, holes.
4. **Typography.** Scale contrast, line breaks, measure.
5. **Imagery.** Replace weak pictures, unify crops and grade.
6. **Colour.** Proportion and accent discipline.
7. **Detail.** States, focus, small alignments.
8. **Motion.** Last.

When removing something leaves a gap, do not refill it with an ornament. Close the gap, enlarge what
remains, or let a picture or colour field take the space. Chanel's advice applies at the very end:
look in the mirror and take one accessory off.

## Reviewing someone else's UI code

Report as a table so it can be acted on:

| Location | Before | After | Why |
| --- | --- | --- | --- |
| `src/Card.tsx:28` | `transition: all 300ms` | `transition: transform 200ms var(--ease-out)` | Unintended properties animate |

Group by severity, combine repeats, and say what was not checked. Stop after three rounds; if it is
still under 7.5, say so plainly with what remains.
