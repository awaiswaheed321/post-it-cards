---
name: Our shaadi (wedding planner)
description: Pakistani truck-art paint over a clean working planner. Scope is the wedding planner only; the notes app keeps its own look.
colors:
  ground: "#F3F4F1"
  ink: "#14213D"
  ink-muted: "#5A6275"
  truck-red: "#D7263D"
  truck-red-deep: "#B81E33"
  haldi: "#F6B800"
  tota-green: "#1FA34A"
  done-green-text: "#15803D"
  mor-blue: "#0B6FB8"
  side-bride: "#E0306F"
  side-together: "#F6B800"
  side-groom: "#0F7F8C"
  board: "#FFFFFF"
  hairline: "#DCDFE4"
  control-border: "#C9CDD6"
typography:
  display:
    fontFamily: "Rozha One, Georgia, serif"
    fontSize: "4rem"
    fontWeight: 400
    lineHeight: 0.95
  heading:
    fontFamily: "Rozha One, Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 400
    lineHeight: 1.15
  body:
    fontFamily: "Mukta, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.35
  label:
    fontFamily: "Mukta, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.3
rounded:
  control: "8px"
  checkbox: "5px"
  board: "12px"
spacing:
  gutter: "16px"
  row: "12px"
  section: "24px"
components:
  button-primary:
    backgroundColor: "{colors.truck-red}"
    textColor: "{colors.board}"
    rounded: "{rounded.control}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.truck-red-deep}"
  button-quiet:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "6px 12px"
  field:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  bottom-bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.board}"
  bottom-bar-active:
    textColor: "{colors.haldi}"
---

# Design System: Our shaadi

## Overview

The planner is painted like a decorated Pakistani truck: a red name-board header with the countdown, a jhalar chain fringe beneath it, and white painted boards strung with jhandiyan flags carrying the work. The paint frames the page and never sits under the text: every list, field and figure reads on plain white or the off-white ground. One job per screen behind a navy bottom bar (Tasks, Events, Budget, Guests).

## Colors

### Primary
- **Truck red** `#D7263D`: the header, primary buttons. Text on light grounds uses **truck red deep** `#B81E33` (white-on-red and red-on-ground both clear 4.5:1 only that way).
- **Haldi** `#F6B800`: the countdown numerals, the "you are here" stop, the active bottom-bar item, the board rivets and fringe beads.

### Secondary
- **Side colours**, one per list, used only for the side you're viewing: Bride rani `#E0306F`, Together haldi `#F6B800` (takes navy text), Groom peacock teal `#0F7F8C`.
- **Tota green** `#1FA34A` means done: ticked boxes, the "ho gaya" stamp, "coming" RSVPs. Text in green uses `#15803D`.
- **Mor blue** `#0B6FB8` is for inline add/change links and the focus ring.

### Neutral
- Ground `#F3F4F1` (cool, never cream), ink `#14213D`, muted ink `#5A6275` (≥4.5:1 on white and ground), hairlines `#DCDFE4`, control borders `#C9CDD6`.

### Named Rules
- **Only the active side is painted.** The other side tabs stay white with a grey border.
- **Green is reserved for done.** No side or decoration may use it as a fill.

## Typography

Rozha One is the painted-signboard voice: the countdown number, the "Our shaadi" title, and each screen's heading. Mukta does everything else. No other faces.

### Hierarchy
- Countdown: Rozha One 4rem, haldi on deep red.
- Screen heading: Rozha One 1.75rem, ink, `text-balance`.
- Task and row text: Mukta 16px regular; event names 17px extra-bold.
- Labels and status lines: Mukta 14px bold; meta lines 13–14px muted ink.

## Layout

Phone-first single column, max width 28rem, 16px gutters. Red header band full-bleed, then the jhalar, then the side tabs, then the screen's board. The fixed navy bottom bar carries a 6px bumper-stripe edge and respects the safe-area inset; content pads 8rem at the bottom to clear it.

## Elevation & Depth

Flat paint. Boards carry one soft shadow (`0 8px 20px -10px rgba(20,33,61,.45)`); the header board uses inset painted rules instead of a shadow. The add/edit sheet rises over a navy scrim.

## Shapes

Painted boards: 2px navy outline, 12px corners. Controls: 8px corners. Checkboxes: square with 5px corners. The countdown board has a 3px haldi border with rivet dots on each side.

## Components

### Buttons
Primary is solid truck red with white text; destructive confirms inline ("Delete" then "Delete task"). Quiet buttons are white with a grey border that darkens to navy on hover.

### Cards / Containers
The **Board** (`components/WeddingArt.tsx`): white, navy outline, a 10px band in the active side colour dotted like chunri cloth, the jhandiyan flag string under it, then content. One board per screen; boards never nest. The tally inside budget and guests sits on a ground-coloured inset, not another board.

### Inputs / Fields
`.tk-field`: white, 2px grey border turning navy on focus, red caret, 8px corners.

### Navigation
Navy bottom bar, four drawn line icons with labels; the active item turns haldi with a bar above its icon. The phase line on Tasks is a tab list of five stops on a white plate: solid line up to today, dashed ahead, a red badge counting what's still open in earlier phases.

### Signature components
- **Plaque**: the header name board with the countdown; tapping it opens the next event or the shaadi window.
- **Jhalar**: SVG chain fringe with haldi beads under the header.
- **Ho gaya stamp**: green outlined stamp on done tasks, thumping in only on the task just ticked.
- **Notes ⇄ planner transition**: the planner rises from the bottom edge as the notes settle back; the reverse on close (view transitions, instant under reduced motion).

## Do's and Don'ts
- Do keep text on white or the ground; patterns stay behind boards, never under copy.
- Do draw icons as SVG line art; never emoji or typed glyphs as icons.
- Don't join meta with middle dots; write it as a phrase ("Fri, 12 Mar at 7:00 PM, Royal Palm Marquee").
- Don't add eyebrows or kickers above headings.
