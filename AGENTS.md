<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Project Design & Workflow Rules

## 1. UI Design: STRICT BAN ON DOTS & STROKES (Default Policy)
- **NO DOTS**: Never use decorative dots, status indicator dots, pulsing/blinking dots (`animate-pulse`), separator dots, or bullet dots on UI elements, badges, cards, navigation items, headers, or buttons unless the user **explicitly** requests them ("only when I want").
- **NO STROKES / ACCENT LINES / BORDERS**:
  - Never add decorative accent strokes, 1px/2px top/bottom border lines, divider lines, or container outline borders/strokes unless explicitly requested by the user.
  - Containers, cards, buttons, and floating capsules (such as the top navigation bar) must be defined cleanly by **background fill** (theme accent tints, tonal contrast, frosted blur surfaces), NOT by strokes or outlines.
- **Default Principle**: Always default to 100% clean, borderless, seamless surfaces with zero dots and zero strokes.

## 2. Git & Version Control Policy
- **NO AUTO COMMIT / NO AUTO PUSH**: Never run `git commit` or `git push` automatically. Always leave all code modifications in the local working tree for the user to review and commit manually.

