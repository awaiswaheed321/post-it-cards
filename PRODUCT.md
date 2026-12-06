# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two people, a couple getting married, both signed in on their own phones. They are the only users (an email allowlist). The planner's audience is the couple first; family (parents, siblings) see it over their shoulder when the couple show them progress.

## Product Purpose

Post-it Cards is a private, end-to-end encrypted notes app for two. The wedding planner lives inside it and runs their Pakistani shaadi: what to do and when, who pays for what, who is invited, and when each event is. Success is that nothing is forgotten and both of them always see the same live plan.

## Positioning

A shaadi planner built for exactly one couple and their families, not a wedding marketplace. It knows the desi event sequence (Dholki, Mayun, Mehndi, Nikkah, Baraat, Walima), splits responsibility the way families do (bride's side, groom's side, together), and nothing in it is readable by anyone else, including the server.

## Operating Context

- Phones, mostly. Four real usage scenes, all confirmed:
  - quick ticks: open for 30 seconds, tick a task or add a note, close;
  - planning sessions together: going through lists, budget and guests in depth;
  - showing family what's done and what's left;
  - day-of reference during events week: what's next, what to bring.
- Both people edit at once; changes sync live.
- Target date: second half of March 2027, likely the first weekend after Eid ul-Fitr. Not fixed yet.

## Capabilities and Constraints

- Three sides: Bride, Together, Groom. This split must stay.
- Checklist grouped by timeline phase: 6–12 months, 3–5 months, 1–2 months, 1 week, wedding day. Must stay.
- Countdown to the shaadi or the next event. Must stay.
- Events with date, time, venue, host side, and (new) a food menu per event.
- Budget per side (estimate vs paid) and guests per side (heads, RSVP).
- Every task gets free-text notes (new).
- Everything is encrypted client-side; data model changes must stay backward compatible with existing encrypted docs.
- Stack is fixed: Next.js static export, React, Tailwind, Firebase. The redesign covers the planner only; the main notes app keeps its own look.

## Brand Commitments

- The parent app is "Post-it Cards", a playful candy-coloured notes app. The planner is reached from it but does not have to share its look.
- Language mixes English with everyday Urdu wedding words (shaadi, Nikkah, Baraat, Walima, Dholki, Mayun, Mehndi, haq mehr). Keep those words.

## Evidence on Hand

- The starter checklist came from five Shadiyana Instagram checklist screenshots (not committed), plus research items.
- No photos, logos or illustrations of the couple exist in the repo. Don't invent any.

## Product Principles

1. One glance tells you what's next: the next event and the open tasks for now.
2. Each screen does one job; don't stack everything on one page.
3. It should feel like their shaadi, rooted in desi wedding culture, not a generic planner.
4. Quick to use one-handed on a phone; deeper views for planning sessions.
5. Private by design: nothing readable outside the couple's devices.
