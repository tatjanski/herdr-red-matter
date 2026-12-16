# RED MATTER

A custom Herdr 0.1.21 workspace built from a native layout and one GPUI mod. Its composition and artwork follow the approved [original workspace reference](red-matter-assets/references/01-original-workspace.png): anthracite, compact graphite panels, editorial type, halftone, and textured ink marks.

![RED MATTER Ruby layout in Herdr](screenshots/red-matter-ruby.png)

## Install

Start Herdr once so it creates `~/.config/herdr-app/AGENTS.md`, then run:

```sh
sh scripts/install.sh
herdr-app do layout.switch --name red-matter
```

`HERDR_APP_HOME` is respected. To install into a different initialized home, pass its path to the script. The installer copies only `layouts/red-matter.json` and `mods/red-matter/`, records hashes, and refuses to replace unrelated or subsequently edited files. Re-running it updates its own unmodified files and safely removes obsolete files from earlier RED MATTER versions. It leaves settings, keys, themes, and bundled mods alone. Python 3 is needed only for installation and removal; the layout has no added runtime packages or network calls.

## Use

- Pick a color from the six small swatches in the masthead. Ruby is the default. The selection is saved in Herdr shared state. Theme commands are also available, for example `herdr-app do red-matter.theme-lilac` or `herdr-app do red-matter.theme-spectrum`.
- The three upper panels show Application, Context, and Living Agents. The small ellipsis in each panel cycles its view through available modes, and each panel remembers its choice. Application opens native Files and Changes tabs, a terminal tab, or Herdr's command palette.
- The left sidebar shows illustrated status marks beside each reported agent and live child terminal. Click an agent to focus it, or a child helper to peek. The Living Agents panel shows the same real status data over the artwork. Both views explicitly handle an empty agent list.
- The pause control stops native agent motion and freezes Spectrum Flow. `RM` enables reduced motion. Both settings persist. Agent status remains available through text, tooltips, and distinct dot, stroke, or ring shapes.
- Set **Spectrum cycle** under Settings → Look → RED MATTER to 10, 20, 30, or 60 minutes. The default is 20. Spectrum Flow follows one OKLCH hue at a time; the darker secondary is coordinated with the primary. Out-of-gamut chroma is reduced before conversion to RGB.
- Drag the boundary above the terminal to resize the upper row and the dividers between its cards. Herdr's native sidebar button folds the rail. The Files and Changes buttons in the tab bar open a resizable side panel. Tab, pane, split, zoom, agent, and terminal menus remain native.

## Architecture and data

- [`layouts/red-matter.json`](layouts/red-matter.json) defines the layout tree and neutral surfaces. It deliberately omits root `theme`, `colors`, `font`, `font_size`, and ANSI settings. Terminal content retains the user's existing theme, syntax colors, and font.
- [`mods/red-matter/main.js`](mods/red-matter/main.js) owns the shared color palette, the three configurable panels, sidebar agent presentation, motion controls, and Spectrum Flow. The neutral and signal artwork comes from the supplied transparent masks in [`red-matter-assets/masks/`](red-matter-assets/masks/). [`scripts/build_assets.py`](scripts/build_assets.py) uses Pillow at build time to prerender static themes and 72 Spectrum hue frames as small local PNGs. Pillow is not needed to install or run the layout.
- The bundled `sheet-side`, `sheet-tabs`, and `sheet-pane` mods remain unmodified. Their known layout IDs are present so sidebar folding and Files/Changes actions work.
- The mod reads Herdr's `agents()`, `terminals()` metadata, `spaces()`, layout options, window visibility, and persistent shared values. It does **not** read terminal output or rows. It makes no external network requests or telemetry calls.

## Uninstall

```sh
herdr-app do layout.switch --name main
sh scripts/uninstall.sh
```

Removal checks the install manifest, refuses to delete modified files, and refuses while RED MATTER is the active layout in a reachable Herdr window. It removes only the files it installed and its marker. Herdr's saved selection and layout click state may remain in Herdr's own settings; the script does not change unrelated configuration.

## Validation and limitations

Run `herdr-app check mods/red-matter` after editing the mod, then install and inspect `herdr-app status` and `herdr-app shot /tmp/red-matter.png`. The installed build was checked in Herdr 0.1.21. The restored three-panel layout and illustrated sidebar were visually inspected with three real reported agents; the app reported no errors. Earlier validation covered the static colors, Spectrum Flow, Files panel, and folded sidebar. Child relationships were not available to inspect in the live window.

Herdr mods cannot use HTML/CSS or a freeform canvas. Layered transparent PNGs from the provided art masks and native GPUI elements provide the artwork. Native loops animate real agent marks; Spectrum Flow selects a cached hue frame every 15 seconds rather than regenerating images at runtime. Herdr exposes no documented system reduced-motion preference to mods, so the explicit `RM` control provides that mode. The three upper panels are configurable views inside this mod; Herdr does not let a mod embed arbitrary other mod views inside itself. The original mockup's custom sidebar navigation and illustrative terminal code are not reproduced because native navigation and the user's terminal content take precedence.

See [PLAN.md](PLAN.md) for the implementation stages and capability assessment.
