# Bugs fixed while moving to Solid

These bugs were in the JavaScript version too. They came up while its code was moved to Solid 2 and TypeScript.
File names are the old ones, before the move.

## Wrong or missing data

**Saved notes never came back.** `loadNotes()` in `ui/notes-tab.js` wrote to `window.NOTES`, but the tab shows the
module's own `NOTES`. Notes were saved in the browser and the tab was empty after opening the log again. Adding a new
note then overwrote the saved ones, and notes from one log stayed in the list when you opened the next. They load now, in `fight/notes.ts`.

**Clones never carried their owner's weapon.** `render/summons.js` called `String()` on the object from `weaponAt()`,
so the weapon was always "[object". It now uses the main hand weapon.

**Following an NPC showed "undefined".** The Selected box in the Live tab printed the specialisation, which only players
have. NPCs now show just their team.

**Skills of one log ended up in the next.** When a second log was opened while `loadSkills()` in `fight/skills.js` was
still loading for the first, both wrote to the same list. The Live tab could then say "1150 of 794 skills loaded". The
first load now stops, and the count covers only skills in the open log.

**A file the browser could not read did nothing.** `addToEvening()` in `logs/evening.js` did not catch the error, for
example when a log was moved after it was picked. The start screen or a message now names the file, and the other files
still open.

## Controls that showed the wrong state

**"Misses" and "Dodges & blocks" looked off in the Layers menu.** Both are on by default, but their checkboxes in
`html/layers-menu.html` had no `checked`. The checkboxes now read the setting itself.

**The Panel button looked on while the panel was a bubble.** This happened on a phone at the first visit.

**Controls that should be hidden were visible.** `display` in the CSS overrides the `hidden` attribute. This showed the
skill feed's filter with no player selected, and the previous and next fight buttons with only one log open. Components
now leave such elements out of the page.

## Layout

- The "View" buttons in the Layers menu were cut off. They wrap now.
- The numbers in the stats bar ran into each other in windows narrower than about 1350 px. Skill hits and projectiles
  are left out there, and a long commander name is shortened.
- The close button covered the end of the word "Legend".
