# RED MATTER implementation plan

## Installed environment and source of truth

- Herdr app: `0.1.21` on macOS. Its generated guide and type files live in `~/.config/herdr-app/` after first launch. The approved visual source is `red-matter-assets/references/01-original-workspace.png`.
- The app renders native GPUI elements from JavaScript mods and JSON layout trees. It does not expose HTML, CSS, DOM, WebView, or a freeform canvas to mods. It provides local images, native opacity/position loops, tooltips, layout resizing, layout options, persistent shared state, agent facts, and parent links in terminal facts. GPUI image loading does not tint transparent PNG masks, so the final layout uses small pre-rendered color variants.
- The shipped `sheet-side`, `sheet-tabs`, and `sheet-pane` mods provide native space, tab, agent, and split navigation. RED MATTER will reference them without editing them.

## Composition

1. Make one personal `red-matter.json` layout. Keep a traditional left sidebar, a native tab bar, a restrained editorial masthead, a top row with compact Apps and Agents panels, and a large active-tab terminal below. Preserve pane headers, splits, zoom, drag, context menus, and the shipped navigation mods.
2. Set only layout geometry and neutral backgrounds. Do not set `theme`, `colors`, terminal font, terminal metrics, terminal opacity, or terminal ANSI colors. The user's existing terminal look therefore remains in force.
3. Use one custom `red-matter` mod with `props.part` for the masthead, two panels, and integrated sidebar art. One source module holds the reusable palette and presentation rules. The two panels keep their selected content mode separately and persist those choices.

## Visual system

4. Build Ruby first. Use anthracite and dark graphite fields, subtle borders, off-white editorial type, and the supplied transparent textured ink masks. The sidebar composition sits directly in the sidebar negative space. Decorative layers stay above or beside the terminal; no graphic overlays terminal text.
5. Add Red, Neon Green, Electric Blue, Lilac, and Spectrum Flow to one palette module. A compact six-choice selector changes a persisted shared choice. Static colors use the requested hex values exactly.
6. Spectrum Flow advances primary and coordinated darker secondary through OKLCH hue at a configurable 20-minute default period. Reduce chroma when an RGB hue is out of gamut. Choose from 72 build-time cached accent sprites at a modest interval; native loops handle agent motion between data updates.

## Agent field

7. Read only `agents()` and terminal metadata from `terminals()`. Use reported `idle`, `working`, `blocked`, and `done` states. Derive parent-child connections only from actual `parent` addresses. Never inspect terminal rows or output.
8. Give each agent a clickable mark with its real name and status. Idle is a small neutral dot; working has a grey dry-brush mark; blocked gets a signal ring; done settles into a fixed textured stroke; focused gains a defined ring. Tooltips and a compact mark label provide identity. Clicks call `agent.focus` or peek a live helper where appropriate.
9. Keep animations native and sparse. Provide Pause motion and Reduced motion toggles, persist them, and always provide text/status shapes independent of the accent hue.

## Integration and verification

10. Add install and uninstall scripts that copy only RED MATTER files, refuse conflicting destinations, verify their own manifest before removal, and leave unrelated settings untouched. Installation will not silently switch the user's active layout; it will explain the native switch command.
11. Run `herdr-app check` after custom-mod changes, then install into the app home for live verification. Use `herdr-app status` and actual `herdr-app shot` captures. Inspect Ruby and the other static colors, Spectrum Flow, an empty agent field, and any real agents available. Correct visual or runtime errors. Record any unverified state explicitly.
12. Document installation, configuration, architecture, access to data, accessibility controls, limitations, and uninstall behavior in README.

## Assumptions and limitations

- A mod cannot embed another mod's rendered view. The two top cards will offer configurable native workspace and action views; their actions can open existing Files/Changes panels or native commands. They are genuine mod blocks, not arbitrary third-party mod slots.
- GPUI does not expose a path canvas here. Layered transparent PNG masks provide the supplied textured graphics. Live status marks are built from real agent data.
- No documented system reduced-motion preference is exposed to mods. The explicit Reduced motion control will provide the accessible alternative.
- Spectrum color interpolation needs periodic JavaScript updates, which redraw the mod. A 15-second update interval selects adjacent cached frames during the 20-minute cycle without frame-by-frame script rendering or runtime raster generation.
- The installed app has no user spaces or agents yet, so live-agent validation depends on real agents becoming available. No mock activity will be shown in the production visualization.
