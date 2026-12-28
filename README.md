# opencode-images

A TUI plugin for [OpenCode](https://opencode.ai) V2 that shows every image in a session — the ones you attach and the screenshots/images the agent captures — with **hover previews**, a live sidebar strip and a full-history gallery panel.

- npm: [`opencode-images`](https://www.npmjs.com/package/opencode-images)
- source: [`sayagodev/opencode-images`](https://github.com/sayagodev/opencode-images)
- license: MIT

## Features

- **Sidebar (`sidebar.content`)**: an “Images” section with the total, how many are yours and how many are the agent's, plus the 3 latest thumbnails. It updates live while the agent works. Clicking a thumbnail opens the gallery on that image; clicking the title opens it on the latest one.
- **Gallery (`session.panel`)**: open it with `/imagenes` (or `/images`), from the command palette (`Ctrl+P` → “Open image gallery”), or by clicking the sidebar.
  - Large preview of the selected image.
  - Paged thumbnail grid; **hovering a thumbnail updates the large preview instantly**.
  - Click a thumbnail to pin it; moving the cursor away keeps the pinned image.
  - Keys: `←`/`→`/`h`/`l` previous/next image, `↑`/`↓`/`k`/`j` previous/next row, `PgUp`/`PgDn` page, `g`/`G`/`Home`/`End` first/last, `Enter`/`f` fullscreen, `Esc`/`q` close.
  - If you were following the latest image, new captures from the agent show up automatically; if you pinned an older one, your selection stays put.
- **Full history**: on top of the messages already loaded in the TUI, the gallery reads the session message list so older images in the session show up too. If that read fails, it falls back to what the TUI already has loaded.
- **Bilingual UI (Spanish / English)**:
  - `language` option: `"es"`, `"en"` or `"auto"` (default `"auto"`).
  - `"auto"` checks `LANGUAGE`, `LC_ALL`, `LC_MESSAGES` and `LANG`; otherwise English.
  - `/imagenes` and `/images` work in both languages.
- **Complements native OpenCode image previews**: enabling these official `cli.json` settings is recommended (not required):

  ```json title="~/.config/opencode/cli.json"
  {
    "$schema": "https://opencode.ai/v2/cli.json",
    "session": { "image_preview": true },
    "prompt": { "image_preview": true }
  }
  ```

  - `prompt.image_preview`: thumbnails of attached images above the prompt (click or `<leader>i` for the full preview).
  - `session.image_preview`: thumbnails of your attachments and tool results (agent captures) inside the transcript; click to enlarge. It also keeps image payloads in memory so the gallery can render them.

## Install (npm, recommended)

This is a TUI-only plugin, so it goes in `~/.config/opencode/cli.json` (not `opencode.json`). OpenCode installs the npm package automatically.

```json title="~/.config/opencode/cli.json"
{
  "$schema": "https://opencode.ai/v2/cli.json",
  "session": { "image_preview": true },
  "prompt": { "image_preview": true },
  "plugins": [
    { "package": "opencode-images", "options": { "language": "es" } }
  ]
}
```

Change `"es"` to `"en"` to force English, or use the short form `"plugins": ["opencode-images"]` for automatic language detection. Settings reload live; no restart is needed.

Then open the gallery with `/imagenes`, `/images`, `Ctrl+P` → **Open image gallery**, or by clicking the **Images** section in the sidebar.

## Agent setup

Copy and paste this prompt into your OpenCode agent:

```text
Install and configure the opencode-images TUI plugin for my global OpenCode V2 setup.

1. Read ~/.config/opencode/cli.json (create it with {"$schema":"https://opencode.ai/v2/cli.json"} if missing) and keep every existing setting.
2. In the top-level "plugins" array, add exactly one entry for opencode-images using the object form:
   { "package": "opencode-images", "options": { "language": "en" } }
   Use "es" if I asked for Spanish, or omit "options" for auto-detection. If an opencode-images entry already exists, update it instead of adding a duplicate. Do not add it to opencode.json; this is a TUI-only plugin and belongs in cli.json. Also disable any local folder under ~/.config/opencode/plugins/opencode-images if present so it does not shadow the npm package.
3. In the same cli.json, keep "session.image_preview" and "prompt.image_preview" set to true (merge into existing "session" and "prompt" objects; do not replace them).
4. Validate the JSON and save it. OpenCode hot-reloads cli.json and plugins automatically.
5. Verify the plugin loaded: check ~/.local/share/opencode/log/opencode.log for "Plugin failed" or "plugin operation failed" mentioning opencode-images, or open the TUI command palette and look for "Open image gallery" (or run /plugins). Do not restart the shared OpenCode service unless it is unhealthy.
6. Report the final cli.json and tell me to run /imagenes (alias /images) or click the sidebar Images section. Gallery keys: arrows/h j k l move, Enter or f toggles fullscreen, Esc or q closes.
```

## Requirements

- OpenCode V2 (tested on 2.3.0; plugin API types checked against 2.3.0 and 2.6.7).
- A terminal with Kitty or Sixel image support; otherwise OpenTUI falls back to Unicode blocks.
- No manual `npm install` needed: OpenCode installs the package and provides `@opencode/plugin/tui`, `solid-js`, `@opentui/core` and `@opentui/solid` at runtime.

## Compatibility and updates

- Uses only documented TUI plugin API: `@opencode/plugin/tui` (`Plugin.define`), `context.ui.slot` (`append` only on `sidebar.content` and `session.panel`, never replacing existing content), `context.ui.panel`, `context.ui.toast`, `context.ui.router.current`, `context.keymap.layer`, `context.storage.memory`, `context.data.session.message.list`, `context.client.message.list` and `context.theme`.
- Imports no OpenCode internals and patches no host files; it does not touch global keybinds or existing commands.
- If a future version removes a required capability, `setup` disables itself instead of throwing; render errors stay isolated by OpenCode's `PluginBoundary`.
- The npm package ships precompiled ESM in `dist/` (Solid JSX transform) so it loads on OpenCode 2.3.0, which does not transform JSX inside `node_modules`. The GitHub repo keeps the TypeScript source in `src/` and builds `dist/` on `npm run build` / `npm publish`.
- The package follows semver on npm; newer releases can adopt newer OpenCode plugin APIs without changing your config.

Official references: [Building plugins](https://opencode.ai/docs/build/plugins) · [TUI plugins](https://opencode.ai/docs/build/plugins/cli) · [CLI plugins](https://opencode.ai/docs/cli/plugins) · [CLI settings](https://opencode.ai/docs/cli/config) · [OpenTUI Image](https://opentui.com/docs/components/image).

## Development

```sh
git clone https://github.com/sayagodev/opencode-images.git
cd opencode-images
npm install
npm run build
```

Point a local OpenCode config at the folder (`~/.config/opencode/plugins/opencode-images/` or a `cli.json` entry with its path) after building; `dist/tui.js` is the entrypoint via `package.json#exports`.
