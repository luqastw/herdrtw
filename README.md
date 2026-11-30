# Herdrtw

A monochrome Herdr layout built around the terminal: a sidebar with your spaces, agents and open terminals, a thin tab bar with a context line, and an optional blurred background image.

![Herdrtw](preview.png)

Install:

```sh
sh scripts/install.sh
herdr-app do layout.switch '{"name":"herdrtw"}'
```

The installer copies the layout, the theme and the `herdrtw` and `goto` mods into `~/.config/herdr-app` (or `$HERDR_APP_HOME`), adds the layout's keys to `keys.json` without replacing any you already use, and checks both mods.

The sidebar's `Shells` list shows the shells that ran a command since the core started. For that, add this line to `~/.zshrc` and run `exec zsh` in the shells already open:

```sh
[ -f ~/.config/herdr-app/mods/herdrtw/shell/used.zsh ] && source ~/.config/herdr-app/mods/herdrtw/shell/used.zsh
```

Commands that mention tokens, passwords or keys are stored as their first word only.

Keys (only while the layout is shown): `ctrl-alt-w` opens the new worktree dialog, `ctrl-alt-b` opens the background image dialog, `cmd-shift-o` (macOS) or `ctrl-alt-o` opens Go to.

**Go to** (`mods/goto`) jumps between your projects and worktrees: grouped by repository, the branch first, git state (`✓` clean, `✎ n` changed, `↑`/`↓` against the remote, `local` without upstream), how long ago you last used each one, and fuzzy search over branch, repo, name and folder. The previous space comes preselected, so `cmd-shift-o` then `Enter` takes you back.

Programs the mod runs: `git`, `gh` (pull request state), `sh`, `cp`, `mkdir`, `rm`. The background dialog also uses `ffmpeg` and a file picker (`zenity` or `kdialog` on Linux, `osascript` on macOS, PowerShell on Windows). Nothing reaches the network except what `git` and `gh` do.

See `RECIPE.md` for the full description. `NOTICE` lists the Apache-2.0 code derived from Herdr's own mods and the CC BY 3.0 icon.

## Screenshots

Ticket view: the layers button in the Spaces header groups worktrees by the story they are linked to in the tracker, web and api side by side, above the regular list.

![Ticket groups](screenshots/ticket-groups.png)

![Plain black](screenshots/black.png)

![Abstract wallpaper](screenshots/wallpaper-abstract.png)

![New worktree dialog](screenshots/new-worktree.png)

![Background dialog](screenshots/background-dialog.png)

![Go to](screenshots/goto.png)
