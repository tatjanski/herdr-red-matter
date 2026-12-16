import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, checking, layout, layoutOptions, nextCommand, props, run, setShared, shared, spaces, terminals, window } from "herdr";

const BASE = Object.freeze({ anthracite: "#1A1B1D", card: "#202124", line: "#353639", mid: "#87898C", paper: "#E6E5E2", quiet: "#B0B1B2" });
const THEMES = Object.freeze([
  { id: "ruby", name: "Ruby", primary: "#B80D40", secondary: "#7A0D2F" },
  { id: "red", name: "Red", primary: "#E32636", secondary: "#851C26" },
  { id: "green", name: "Neon Green", primary: "#A5FF00", secondary: "#537D19" },
  { id: "blue", name: "Electric Blue", primary: "#2443F2", secondary: "#18267F" },
  { id: "lilac", name: "Lilac", primary: "#C6A0F6", secondary: "#7951A8" },
  { id: "spectrum", name: "Spectrum Flow", primary: null, secondary: null },
]);
const FRAMES = 72;
const MINUTE = 60000;
const SPECTRUM_MINUTES = [1, 1.5, 2, 3];
const SPECTRUM_TICK = 1250;
const THEME_FADE = 1100;

function oklch(L, chroma, hue) {
  const h = hue * Math.PI / 180;
  for (let C = chroma; C >= 0; C -= 0.004) {
    const a = C * Math.cos(h), b = C * Math.sin(h);
    const l = Math.pow(L + 0.3963377774*a + 0.2158037573*b, 3);
    const m = Math.pow(L - 0.1055613458*a - 0.0638541728*b, 3);
    const s = Math.pow(L - 0.0894841775*a - 1.291485548*b, 3);
    const rgb = [
      4.0767416621*l - 3.3077115913*m + 0.2309699292*s,
      -1.2684380046*l + 2.6097574011*m - 0.3413193965*s,
      -0.0041960863*l - 0.7034186147*m + 1.707614701*s,
    ];
    if (rgb.every(x => x >= 0 && x <= 1)) {
      const encode = x => x <= 0.0031308 ? 12.92*x : 1.055*Math.pow(x, 1/2.4)-0.055;
      return "#" + rgb.map(x => Math.round(encode(x)*255).toString(16).padStart(2,"0")).join("").toUpperCase();
    }
  }
  return "#B9B9B9";
}
function palette() {
  const id = shared("red-matter.theme") ?? "ruby";
  const chosen = THEMES.find(t => t.id === id) ?? THEMES[0];
  const previous = shared("red-matter.previous_theme") ?? id;
  const fade = shared("red-matter.transition_open") === false ? 0 : 1;
  if (chosen.id !== "spectrum") return { ...BASE, ...chosen, frame: 0, nextFrame: 0, mix: 0, previous, fade };
  const selectedMinutes = Number(layoutOptions().cycle_duration ?? "1.5");
  const duration = (SPECTRUM_MINUTES.includes(selectedMinutes) ? selectedMinutes : 1.5) * MINUTE;
  const epoch = Number(shared("red-matter.spectrum_epoch") ?? Date.now());
  const now = shared("red-matter.paused") ? Number(shared("red-matter.pause_at") ?? Date.now()) : Date.now();
  const fraction = ((((now-epoch)%duration)+duration)%duration)/duration;
  const hue = fraction*360;
  const position = fraction*FRAMES, frame = Math.floor(position)%FRAMES;
  return { ...BASE, ...chosen, primary: oklch(0.74,0.16,hue), secondary: oklch(0.47,0.13,hue), frame, nextFrame: (frame+1)%FRAMES, mix: position-Math.floor(position), previous, fade };
}
function spriteFor(id, frame, name) {
  const dir = id === "spectrum" ? `spectrum/${String(frame).padStart(2,"0")}` : id;
  return `mods/red-matter/assets/${dir}/${name}.png`;
}
function sprite(p, name) { return spriteFor(p.id, p.frame, name); }
function neutral(name) { return `mods/red-matter/assets/${name}-neutral.png`; }
function moving() { return !shared("red-matter.paused") && !shared("red-matter.reduced"); }
function setTheme(id, cx) {
  const current = shared("red-matter.theme") ?? "ruby";
  if (current === id) return;
  if (id === "spectrum" && shared("red-matter.spectrum_epoch") == null)
    setShared("red-matter.spectrum_epoch", shared("red-matter.paused") ? Number(shared("red-matter.pause_at") ?? Date.now()) : Date.now());
  setShared("red-matter.previous_theme", current);
  setShared("red-matter.transition_open", false);
  setShared("red-matter.theme", id);
  if (cx && moving()) {
    cx.timer.after(50, () => {
      if (shared("red-matter.theme") === id) setShared("red-matter.transition_open", true);
    });
    cx.timer.after(THEME_FADE + 120, () => {
      if (shared("red-matter.theme") === id) setShared("red-matter.previous_theme", id);
    });
  } else {
    setShared("red-matter.transition_open", true);
    setShared("red-matter.previous_theme", id);
  }
}
function togglePause() {
  if (shared("red-matter.paused")) {
    const stopped = Number(shared("red-matter.pause_at") ?? Date.now());
    const epoch = Number(shared("red-matter.spectrum_epoch") ?? stopped);
    setShared("red-matter.spectrum_epoch", epoch + Date.now() - stopped);
    setShared("red-matter.paused", false);
  } else {
    setShared("red-matter.pause_at", Date.now());
    setShared("red-matter.paused", true);
  }
}
function labelOf(a) {
  return String(a.pane_name || a.title || a.name || a.template || a.program?.name || a.address).replace(/\s+/g," ").trim().slice(0,32);
}
function visibleAgents() {
  const roots = agents(), all = terminals(), listed = new Set(roots.map(a => a.address));
  const seen = new Set(), result = [];
  const visit = (a, parent = null) => {
    if (seen.has(a.address)) return;
    seen.add(a.address);
    result.push({ agent: a, parent });
    for (const k of all) {
      if (k.parent !== a.address || k.state !== "live" || !["working","blocked","idle","done","error"].includes(k.status)) continue;
      const status = k.status === "error" ? "blocked" : k.status === "done" && !listed.has(k.address) ? "idle" : k.status;
      const child = listed.has(k.address) ? roots.find(x => x.address === k.address) : { ...k, status, _peek: true, focused: false };
      if (child) visit(child, a.address);
    }
  };
  roots.forEach(a => visit(a));
  return result;
}
export default class RedMatter extends View {
  init(_p, cx) {
    if (props()?.part === "masthead" && !checking()) {
      cx.timer.every(SPECTRUM_TICK, () => {
        if (shared("red-matter.theme") === "spectrum" && !shared("red-matter.paused") && window()?.visible)
          setShared("red-matter.tick", Math.floor(Date.now()/SPECTRUM_TICK));
      });
      cx.spawn(async (cx) => {
        for (;;) {
          const command = await nextCommand();
          if (command.startsWith("theme-")) {
            const id = command.slice(6);
            if (THEMES.some(t => t.id === id)) setTheme(id, cx);
          } else if (command === "pause") togglePause();
          else if (command === "reduced") setShared("red-matter.reduced", !shared("red-matter.reduced"));
          cx.notify();
        }
      });
    }
  }
  masthead(p) {
    const selected = shared("red-matter.theme") ?? "ruby";
    const paused = Boolean(shared("red-matter.paused")), reduced = Boolean(shared("red-matter.reduced"));
    return h_flex().size_full().px(18).items_center().gap(17).bg(p.anthracite)
      .child(div().flex_none().font_family("Geist").text_size(25).font_weight(650).text_color(p.paper).child("MAQUI"))
      .child(div().w(1).h(32).bg(p.line))
      .child(v_flex().gap(4).min_w(0)
        .child(div().text_size(10).font_family("Geist Mono").font_weight(600).text_color(p.paper).child("A PERSONAL AGENT WORKSPACE"))
        .child(div().truncate().text_size(10).font_family("Geist Mono").text_color(p.mid).child("FOCUSED ENGINEERING / LIVING DESIGN")))
      .child(div().flex_1())
      .child(h_flex().gap(5).items_center().children(THEMES.map(t =>
        div().id(`theme-${t.id}`).size(14).rounded(7).flex_none().bg(t.primary ?? p.primary)
          .border(1).border_color(selected === t.id ? p.paper : "#4E5054")
          .cursor_pointer().tooltip(t.name).accessibility_label(`Theme ${t.name}`).on_click((_e,cx) => setTheme(t.id,cx)))))
      .child(div().id("motion-pause").w(48).h(25).flex().items_center().justify_center().rounded(3).border(1).border_color("#484A4D")
        .text_size(10).font_family("Geist Mono").text_color(paused ? p.paper : p.mid).cursor_pointer()
        .tooltip(paused ? "Resume motion and Spectrum Flow" : "Pause motion and Spectrum Flow")
        .accessibility_label(paused ? "Resume motion" : "Pause motion")
        .hover(el => el.bg("#2C2E31")).on_click(togglePause).child(paused ? "PLAY" : "PAUSE"))
      .child(div().id("reduced-motion").w(30).h(25).flex().items_center().justify_center().rounded(3).border(1).border_color("#484A4D")
        .text_size(10).font_family("Geist Mono").font_weight(700).text_color(reduced ? p.paper : p.mid)
        .cursor_pointer().tooltip("Reduced motion").accessibility_label("Reduced motion")
        .hover(el => el.bg("#2C2E31")).on_click(() => setShared("red-matter.reduced", !reduced)).child("RM"));
  }
  apps(p) {
    const actions = [
      ["files", "FILES", "Open Files", () => run("tab.new", { name: "Files", mod: "files" })],
      ["changes", "CHANGES", "Open Changes", () => run("tab.new", { name: "Changes", mod: "changes" })],
      ["terminal", "TERMINAL", "Open terminal tab", () => run("terminal.open", { place: "tab" })],
      ["palette", "COMMANDS", "Open command palette", () => run("app.palette")],
    ];
    return v_flex().flex_1().min_h(0).p(13).gap(7)
      .children(actions.map(([id,label,title,action], i) =>
        h_flex().id(`app-${id}`).h(31).px(10).gap(14).items_center().rounded(4).bg("#252629")
          .cursor_pointer().tooltip(title).accessibility_label(title).hover(el => el.bg("#303135")).on_click(action)
          .child(this.accentNumber(p,String(i+1).padStart(2,"0")))
          .child(div().flex_1().text_size(11).font_family("Geist Mono").font_weight(600).text_color(p.paper).child(label))
          .child(div().text_size(14).text_color(p.quiet).child("↗"))));
  }
  workspace(p) {
    const space = spaces().find(s => s.active), list = agents();
    return v_flex().flex_1().min_h(0).px(15).pt(14).gap(8)
      .child(div().text_size(10).font_family("Geist Mono").text_color(p.mid).child("CURRENT SPACE"))
      .child(div().text_size(17).font_family("Geist Mono").font_weight(650).text_color(p.paper).truncate().child(space?.name ?? "No space selected"))
      .child(div().text_size(10).font_family("Geist Mono").text_color(p.quiet).child(space?.branch ? `BRANCH / ${space.branch}` : "READY FOR WORK"))
      .child(div().flex_1())
      .child(h_flex().h(28).gap(14).items_center().border_t(1).border_color(p.line)
        .child(div().text_size(10).font_family("Geist Mono").text_color(p.paper).child(`${list.length} AGENTS`))
        .child(div().text_size(10).font_family("Geist Mono").text_color(p.mid).child(`${list.filter(a => a.status === "blocked").length} BLOCKED`)));
  }
  agentList(p) {
    const list = visibleAgents();
    return v_flex().flex_1().min_h(0).px(14).pb(7).overflow_y_scrollbar()
      .when(!list.length, el => el.child(div().pt(25).px(8).text_size(12).font_family("Geist").text_color(p.mid).child("No agents have reported status.")))
      .children(list.map(({agent:a,parent}) => h_flex().id(`agent-list-${a.address}`).h(27).px(7).gap(8).items_center().rounded(5)
        .cursor_pointer().tooltip(`${labelOf(a)} / ${a.status}${parent ? ` / child of ${parent}` : ""}`)
        .hover(el => el.bg("#2C2E31")).on_click(() => run(a._peek ? "terminal.peek" : "agent.focus", { terminal: a.address }))
        .child(div().size(5).rounded(3).bg(a.status === "idle" ? p.mid : p.primary))
        .child(div().flex_1().truncate().text_size(12).font_family("Geist").text_color(p.paper).child(labelOf(a)))
        .child(div().text_size(10).font_family("Geist Mono").text_color(p.mid).child(a.status))));
  }
  mark(a, p, parent) {
    const status = a.status;
    const path = status === "idle" ? neutral("idle") : status === "working" ? neutral("working") : sprite(p, status === "blocked" ? "focus" : "attention");
    const width = status === "idle" ? 70 : status === "blocked" ? 59 : 85;
    return h_flex().id(`agent-art-${a.address}`).h(29).px(5).gap(6).items_center().rounded(4)
      .cursor_pointer().tooltip(`${labelOf(a)} / ${status}${parent ? ` / child of ${parent}` : ""}`)
      .accessibility_label(`${labelOf(a)}, ${status}`).hover(el => el.bg("#2E3034"))
      .on_click(() => run(a._peek ? "terminal.peek" : "agent.focus", { terminal: a.address }))
      .child(image(path).w(width).h(23).flex_none()
        .when(status === "working" && moving(), el => el.relative().left(0).loop("left", { from: 0, to: 5, period: 8000 })))
      .when(a.focused, el => el.child(image(sprite(p,"focus")).w(25).h(16).flex_none()))
      .child(div().max_w(130).truncate().text_size(11).font_family("Geist").text_color(p.paper).child(labelOf(a)))
      .child(div().text_size(10).font_family("Geist").text_color(p.mid).child(status));
  }
  art(p) {
    const entries = visibleAgents(), related = entries.some(e => e.parent);
    return v_flex().flex_1().min_h(0).relative().overflow_hidden()
      .child(image(neutral("agent")).absolute().left(0).top(0).w_full().h_full().opacity(0.74))
      .child(image(sprite(p,"agent")).absolute().left(5).top(0).w_full().h_full().opacity(entries.length ? 0.8 : 0.62))
      .when(related, el => el.child(image(neutral("halftone")).absolute().right(3).top(3).w(90).h(39).opacity(0.55)))
      .when(entries.length > 0, el => el.child(v_flex().absolute().left(11).bottom(5).w(260).max_h(88)
        .overflow_y_scrollbar().children(entries.map(({agent,parent}) => this.mark(agent,p,parent)))));
  }
  signal(p, name, width, height, opacity = 1) {
    const fade = moving() ? p.fade : 1;
    return div().relative().w(width).h(height).flex_none()
      .child(image(spriteFor(p.previous, p.frame, name)).absolute().inset_0().size_full().opacity(opacity))
      .child(div().id(`signal-${name}`).absolute().inset_0().size_full().opacity(fade)
        .transition("opacity", { duration: THEME_FADE, easing: "ease-in-out" })
        .child(image(sprite(p, name)).absolute().inset_0().size_full().opacity(opacity))
        .when(p.id === "spectrum", el => el.child(image(spriteFor("spectrum", p.nextFrame, name)).absolute().inset_0().size_full()
          .opacity(p.mix * opacity).transition("opacity", { duration: SPECTRUM_TICK, easing: "linear" }))));
  }
  accent(p, width, height) {
    const previous = THEMES.find(t => t.id === p.previous)?.primary ?? p.primary;
    return div().relative().w(width).h(height).flex_none()
      .child(div().absolute().inset_0().size_full().bg(previous))
      .child(div().id("accent-fade").absolute().inset_0().size_full().bg(p.primary)
        .opacity(moving() ? p.fade : 1).transition("opacity", { duration: THEME_FADE, easing: "ease-in-out" }));
  }
  accentNumber(p, value) {
    const previous = THEMES.find(t => t.id === p.previous)?.primary ?? p.primary;
    return div().relative().w(17).h(15).flex_none().font_family("Geist Mono").text_size(11)
      .child(div().absolute().inset_0().text_color(previous).child(value))
      .child(div().id(`number-${value}`).absolute().inset_0().text_color(p.primary).child(value)
        .opacity(moving() ? p.fade : 1).transition("opacity", { duration: THEME_FADE, easing: "ease-in-out" }));
  }
  placeholder(p) {
    return div().flex_1().min_h(0).relative().overflow_hidden()
      .child(image(neutral("halftone")).absolute().right(11).top(7).w(116).h(49).opacity(0.18))
      .child(image(neutral("agent")).absolute().left(16).bottom(10).w(260).h(68).opacity(0.12))
      .child(div().absolute().right(35).bottom(28).child(this.signal(p,"focus",94,40,0.22))
        .when(moving(), el => el.loop("opacity", { from: 0.70, to: 1, period: 4400 })));
  }
  panel(p) {
    const slot = ["a","b","c"].includes(props()?.slot) ? props().slot : "a";
    const label = { a: "APPLICATION", b: "CONTEXT", c: "" }[slot];
    const body = slot === "a" ? this.apps(p) : slot === "b" ? this.workspace(p) : this.placeholder(p);
    return v_flex().size_full().relative().overflow_hidden().rounded(9).bg(p.card).border(1).border_color(p.line)
      .child(svg("mods/red-matter/grain.svg").absolute().inset_0().size_full().text_color(p.paper).opacity(0.06))
      .child(h_flex().h(36).px(14).items_center().gap(8).flex_none()
        .child(this.accent(p,15,2).opacity(0.8))
        .child(div().text_size(10).font_family("Geist Mono").text_color(p.paper).child(`0${"abc".indexOf(slot)+1}${label ? ` / ${label}` : " /"}`))
        .child(div().flex_1()))
      .child(body);
  }
  sideAgents(p) {
    const entries = visibleAgents();
    const narrow = (layout()?.children?.find(node => node.id === "sidebar")?.size?.px ?? 242) < 160;
    const glyph = status => status === "idle" ? neutral("idle") : status === "working" ? neutral("working") : sprite(p, status === "blocked" ? "focus" : "attention");
    return v_flex().size_full().min_h(0).bg(p.anthracite).border_t(1).border_color("#303236")
      .child(h_flex().h(30).flex_none().px(narrow ? 7 : 14).items_center().gap(7)
        .child(this.accent(p,13,2).opacity(0.75))
        .when(!narrow, el => el.child(div().text_size(11).font_family("Geist Mono").font_weight(600).text_color(p.paper).child("AGENTS")))
        .child(div().flex_1())
        .child(div().text_size(10).font_family("Geist Mono").text_color(p.mid).child(String(entries.length))))
      .child(v_flex().flex_1().min_h(0).px(narrow ? 3 : 8).overflow_y_scrollbar()
        .when(!entries.length && !narrow, el => el.child(div().px(7).pt(7).text_size(11).font_family("Geist").line_height("17px").text_color(p.mid).child("Agents appear here when they report status.")))
        .children(entries.map(({agent:a,parent}) =>
          h_flex().id(`side-agent-${a.address}`).h(34).px(5).gap(7).items_center().rounded(5)
            .when(a.focused, el => el.bg("#292B2E"))
            .cursor_pointer().tooltip(`${labelOf(a)} / ${a.status}${parent ? ` / child of ${parent}` : ""}`)
            .accessibility_label(`${labelOf(a)}, ${a.status}`)
            .hover(el => el.bg("#303236"))
            .on_click(() => run(a._peek ? "terminal.peek" : "agent.focus", { terminal: a.address }))
            .child(image(glyph(a.status)).w(narrow ? 25 : 36).h(18).flex_none()
              .when(a.status === "working" && moving(), el => el.loop("opacity", { from: 0.62, to: 1, period: 3800 })))
            .when(!narrow, el => el
              .child(div().flex_1().min_w(0).truncate().text_size(11).font_family("Geist").font_weight(a.focused ? 650 : 450).text_color(p.paper).child(labelOf(a)))
              .child(div().text_size(9).font_family("Geist Mono").text_color(a.status === "blocked" ? p.primary : p.mid).child(a.status === "blocked" ? "!" : a.status === "working" ? "●" : "○"))))));
  }
  sideArt(p) {
    const narrow = (layout()?.children?.find(node => node.id === "sidebar")?.size?.px ?? 242) < 160;
    return div().size_full().relative().overflow_hidden().bg(p.anthracite)
      .child(image(neutral("sidebar")).absolute().left(narrow ? -46 : 0).bottom(0)
        .w(narrow ? 150 : 236).h(narrow ? 212 : 333).opacity(0.58))
      .child(div().absolute().left(narrow ? -46 : 0).bottom(0)
        .when(moving(), el => el.loop("opacity", { from: 0.78, to: 1, period: 5200 }))
        .child(this.signal(p,"sidebar",narrow ? 150 : 236,narrow ? 212 : 333,0.8)))
      .when(!narrow, el => el.child(div().absolute().left(13).bottom(9).text_size(9).font_family("Geist Mono").text_color(p.paper).child("MAQUI / SIGNAL STUDY")));
  }
  terminalTitle(p) {
    return h_flex().size_full().px(18).gap(11).items_center().bg(p.anthracite)
      .child(this.accent(p,27,2))
      .child(div().text_size(10).font_family("Geist Mono").font_weight(600).text_color(p.paper).child("TERMINAL / ACTIVE WORK"))
      .child(div().flex_1().h(1).bg(p.line))
      .child(div().text_size(9).font_family("Geist Mono").text_color(p.mid).child("NATIVE SPLITS + AGENT ACCESS"));
  }
  bottom(p) {
    const list = agents();
    return h_flex().size_full().px(17).gap(10).items_center().bg(p.anthracite).font_family("Geist Mono").text_size(9).text_color(p.mid)
      .child(this.accent(p,4,4).rounded(2))
      .child(div().child("MAQUI / HERDR"))
      .child(div().flex_1())
      .child(div().child(`${list.filter(a => a.status === "working").length} WORKING`))
      .child(div().child(`${list.filter(a => a.status === "blocked").length} BLOCKED`))
      .child(div().child(`MOTION ${moving() ? "ON" : "OFF"}`));
  }
  render() {
    const p = palette();
    if (props()?.part === "masthead") return this.masthead(p);
    if (props()?.part === "panel") return this.panel(p);
    if (props()?.part === "side-art") return this.sideArt(p);
    if (props()?.part === "side-agents") return this.sideAgents(p);
    if (props()?.part === "terminal-title") return this.terminalTitle(p);
    if (props()?.part === "bottom") return this.bottom(p);
    return div().size_full().bg(p.anthracite);
  }
}
