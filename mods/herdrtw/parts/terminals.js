import { div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { exec, run, spaces } from "herdr";

const ICONS = "mods/workspace-chrome";
const ROW = 46;
const base = (path) => (path ?? "").replace(/\/+$/, "").split("/").pop();

function repoOf(p) {
  const worktree = (p.cwd ?? "").match(/\/(?:worktrees|workspaces)\/([^/]+)\/[^/]+/);
  if (worktree) return worktree[1];
  if (/^\/(home|Users)\/[^/]+\/?$/.test(p.cwd ?? "")) return "~";
  return base(p.cwd) || p.space;
}

function nameOf(p) {
  const ticket = `${p.branch ?? ""} ${p.cwd ?? ""}`.match(/\b[A-Z]{2,}-\d+\b/)?.[0];
  const repo = repoOf(p);
  const place = ticket ? `${ticket} \u00b7 ${repo.split("-").pop()}` : repo;
  return [p.name || place, p.tabName].filter(Boolean).join(" \u00b7 ");
}

const machineOf = (address) => (address.includes("/") ? address.split("/")[0] : "");

export class Terminals {
  init(cx) {
    this.open = localStorage.getItem("shells.open") !== "0";
    this.runningFolded = localStorage.getItem("running.folded") === "1";
    this.started = JSON.parse(localStorage.getItem("running.since") ?? "{}");
    this.hovered = null;
    this.killing = null;
    this.sessions = new Map();
    this.asked = new Map();
    this.extra = 0;
    this.cx = cx;
  }

  session(machine, now) {
    if (now - (this.asked.get(machine) ?? 0) > 60000) {
      this.asked.set(machine, now);
      this.cx.spawn(async (cx) => {
        const out = await exec("hc", ["server", "status", "--json"], { on: machine || null });
        if (out.code !== 0) return;
        const start = Date.now() - JSON.parse(out.stdout).uptime_ms;
        const known = this.sessions.get(machine);
        if (known !== undefined && Math.abs(known - start) < 2000) return;
        this.sessions.set(machine, start);
        cx.notify();
      });
    }
    return this.sessions.get(machine);
  }

  lastRun(labels, terminal, now) {
    const at = Number(labels.get(terminal)?.["herdrtw.at"]) * 1000;
    const start = this.session(machineOf(terminal), now);
    if (!at || start === undefined || at < start - 1000) return null;
    return { at, cmd: labels.get(terminal)["herdrtw.cmd"] ?? "" };
  }

  entries(all, ps, skip) {
    const live = new Map(all.filter((t) => t.state === "live").map((t) => [t.address, t]));
    const tabs = new Map(spaces().flatMap((s) => s.tabs.map((tab) => [tab.id, { space: s.name, tab }])));
    const paned = ps.filter((p) => p.terminal && tabs.has(p.tab)).map((p) => ({
      ...p,
      space: tabs.get(p.tab).space,
      tabName: tabs.get(p.tab).tab.named ? tabs.get(p.tab).tab.name : null,
    }));
    const seen = new Set(paned.map((p) => p.terminal));
    const parked = [...live.values()]
      .filter((t) => !seen.has(t.address) && !t.parent)
      .map((t) => ({ terminal: t.address, pane: null, cwd: t.cwd, branch: null, name: t.name || null, program: t.program, space: "", tabName: null }));
    return [...paned, ...parked].filter((p) => !skip.has(p.terminal));
  }

  track(running, now) {
    const next = {};
    for (const p of running) {
      const key = p.program?.key ?? "";
      const old = this.started[p.terminal];
      next[p.terminal] = old?.key === key ? old : { key, at: now };
    }
    const json = JSON.stringify(next);
    if (json === JSON.stringify(this.started)) return;
    this.started = next;
    localStorage.setItem("running.since", json);
  }

  rows({ t, all, panes, skip, current, now, duration }) {
    const list = this.entries(all, panes, skip);
    const labels = new Map(all.map((x) => [x.address, x.labels]));
    const running = list.filter((p) => !p.program?.shell);
    const shells = list.filter((p) => p.program?.shell);
    this.track(running, now);
    const rows = [];
    this.extra = 0;
    const add = (p, view) => {
      this.extra += ROW - 34;
      rows.push(this.row(t, p, { ...view, current }));
    };
    if (running.length) {
      rows.push(this.header(t, "term-running", "Running", running.length, !this.runningFolded, (cx) => {
        this.runningFolded = !this.runningFolded;
        localStorage.setItem("running.folded", this.runningFolded ? "1" : "0");
        cx.notify();
      }));
      if (!this.runningFolded) {
        for (const p of running) {
          const last = this.lastRun(labels, p.terminal, now);
          add(p, {
            label: nameOf(p),
            detail: last?.cmd || p.program?.name || p.terminal,
            time: duration(now - (last?.at ?? this.started[p.terminal].at)),
            live: true,
          });
        }
      }
    }
    if (!shells.length) return rows;
    const used = shells.map((p) => ({ p, last: this.lastRun(labels, p.terminal, now) }))
      .filter((x) => x.last)
      .sort((a, b) => b.last.at - a.last.at);
    rows.push(this.header(t, "term-shells", "Shells", used.length, this.open, (cx) => {
      this.open = !this.open;
      localStorage.setItem("shells.open", this.open ? "1" : "0");
      cx.notify();
    }));
    if (!this.open) return rows;
    for (const { p, last } of used) add(p, { label: nameOf(p), detail: last.cmd, time: duration(now - last.at) });
    const unused = shells.length - used.length;
    if (unused) rows.push(h_flex().id("term-unused").h(34).flex_none().px(8).items_center().text_size(12).text_color(t.dim).child(`+ ${unused} unused`));
    return rows;
  }

  header(t, id, label, n, open, toggle) {
    return h_flex()
      .id(id)
      .px(8)
      .pt(8)
      .h(34)
      .flex_none()
      .gap(6)
      .items_center()
      .text_size(12)
      .font_medium()
      .cursor_pointer()
      .on_click((_e, cx) => toggle(cx))
      .child(div().text_color(t.muted).child(label))
      .child(div().text_color(t.dim).child(String(n)))
      .child(div().flex_1())
      .child(svg(`${ICONS}/chevron-${open ? "down" : "right"}.svg`).size(11).flex_none().text_color(t.dim));
  }

  row(t, p, { label, detail, time, live, current }) {
    const id = p.terminal;
    const on = id === current;
    const hot = this.hovered === id;
    const armed = this.killing === id;
    const color = on ? t.accent : t.muted;
    const own = p.pane ? p.program?.icon : null;
    const pic = own && !p.program.tint
      ? image(own).size(16).flex_none()
      : svg(own || `${ICONS}/${p.pane ? "terminal" : "archive"}.svg`).size(16).flex_none().text_color(color);
    return h_flex()
      .id(`term-${id}`)
      .px(8)
      .h(ROW)
      .flex_none()
      .rounded(6)
      .items_center()
      .gap(9)
      .when(on, (el) => el.bg(t.selected))
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_hover((over, cx) => {
        if (over) this.hovered = id;
        if (!over && this.hovered === id) this.hovered = null;
        if (!over && this.killing === id) this.killing = null;
        cx.notify();
      })
      .on_click(() => (p.pane ? run("pane.focus", { pane: p.pane }) : run("terminal.peek", { terminal: id })))
      .child(pic)
      .child(div().id(`term-name-${id}`).flex().flex_col().flex_1().min_w(0).tooltip([detail, p.cwd].filter(Boolean).join("\n"))
        .child(div().truncate().text_color(on ? t.foreground : t.muted).child(label))
        .child(div().truncate().text_size(12).text_color(t.dim).child(detail)))
      .when(!hot && Boolean(time), (el) => el.child(div().flex_none().text_size(12).text_color(t.dim).child(time)))
      .when(hot, (el) => el.child(div()
        .id(`term-kill-${id}`)
        .flex_none()
        .p(2)
        .rounded(6)
        .text_size(11.5)
        .text_color(armed ? t.foreground : t.dim)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .tooltip(armed ? "Click again to end this terminal" : "End terminal")
        .on_click((_e, cx) => {
          cx.stop_propagation();
          if (this.killing === id) run("terminal.kill", { terminal: id });
          this.killing = this.killing === id ? null : id;
          cx.notify();
        })
        .child(armed ? div().font_semibold().child("end?") : svg(`${ICONS}/x.svg`).size(13))))
      .when(!hot, (el) => el.child(div().size(7).mx(3).flex_none().rounded(4).when(Boolean(live), (d) => d.bg(t.foreground))));
  }
}
