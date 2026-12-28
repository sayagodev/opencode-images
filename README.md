# opencode-images

[Español](#español) · [English](#english)

A TUI plugin for [OpenCode](https://opencode.ai) that shows every image in a session — the ones you attach and the screenshots/images the agent captures — with **hover previews**, a live sidebar strip and a full-history gallery panel.

Un plugin de TUI para [OpenCode](https://opencode.ai) que muestra todas las imágenes de una sesión — las que adjuntas y las capturas que toma el agente — con **vista previa al pasar el cursor**, miniaturas en vivo en la barra lateral y una galería con el historial completo.

---

## Español

### Qué hace

- **Barra lateral (`sidebar.content`)**: sección «Imágenes» con el total, cuántas son tuyas y cuántas del agente, y las 3 miniaturas más recientes. Se actualiza en vivo mientras el agente trabaja. Al hacer clic en una miniatura se abre la galería directamente en esa imagen; al hacer clic en el título se abre en la más reciente.
- **Galería (`session.panel`)**: se abre con `/imagenes` (o `/images`), desde el menú de comandos (`Ctrl+P` → «Abrir galería de imágenes») o haciendo clic en la barra lateral.
  - Vista grande de la imagen seleccionada.
  - Cuadrícula paginada de miniaturas; **pasar el cursor por una miniatura cambia la vista grande al instante**.
  - Clic en una miniatura para fijarla; al salir con el cursor se mantiene la fijada.
  - Teclas: `←`/`→`/`h`/`l` imagen anterior/siguiente, `↑`/`↓`/`k`/`j` fila anterior/siguiente, `PgUp`/`PgDn` página, `g`/`G`/`Home`/`End` primera/última, `Enter`/`f` pantalla completa, `Esc`/`q` cerrar.
  - Si estabas siguiendo la última imagen, las nuevas capturas del agente aparecen solas; si fijaste una anterior, tu selección se respeta.
- **Historial completo**: además de los mensajes ya cargados en la TUI, la galería consulta `message.list` para incluir imágenes antiguas de la sesión.
- **Idiomas (es/en)**: interfaz en español o inglés.
  - Opción `language`: `"es"`, `"en"` o `"auto"` (por defecto `"auto"`).
  - `"auto"` mira las variables de entorno `LANGUAGE`, `LC_ALL`, `LC_MESSAGES` y `LANG`; si no, inglés.
  - El comando `/imagenes` y su alias `/images` funcionan en ambos idiomas.
- **Imágenes nativas de OpenCode**: este plugin complementa dos ajustes oficiales de `cli.json` (recomendados, no obligatorios):

  ```json title="~/.config/opencode/cli.json"
  {
    "$schema": "https://opencode.ai/v2/cli.json",
    "session": { "image_preview": true },
    "prompt": { "image_preview": true }
  }
  ```

  - `prompt.image_preview`: miniaturas de las imágenes adjuntas encima del prompt (clic o `<leader>i` para verlas en grande).
  - `session.image_preview`: miniaturas de tus adjuntos y de los resultados de herramientas (capturas del agente) dentro del historial de la conversación; clic para ampliar. También conserva los datos de imagen en memoria para que la galería pueda mostrarlos.

### Instalación

**Paquete npm (cuando esté publicado):**

```json title="~/.config/opencode/cli.json"
{
  "plugins": [
    { "package": "opencode-images", "options": { "language": "es" } }
  ]
}
```

Para detección automática de idioma usa la forma corta: `"plugins": ["opencode-images"]`. Es un plugin solo de TUI, por eso va en `cli.json` y no en `opencode.json`.

**Copia local (descubrimiento automático):** copia esta carpeta en `~/.config/opencode/plugins/opencode-images/`. OpenCode la descubre sola; no hace falta tocar `package.json`.

```sh
mkdir -p ~/.config/opencode/plugins
cp -r opencode-images ~/.config/opencode/plugins/opencode-images
```

Para forzar el idioma con copia local, añade a `cli.json`:

```json
{
  "plugins": [
    { "package": "./plugins/opencode-images", "options": { "language": "es" } }
  ]
}
```

### Requisitos

- OpenCode V2 (probado con 2.3.0 y tipos de `@opencode/plugin` 2.3.0 y 2.6.7).
- Terminal con soporte de imágenes Kitty/Sixel; si no, OpenTUI usa bloques Unicode como respaldo.
- No requiere `npm install` para la copia local: OpenCode proporciona `@opencode/plugin/tui`, `solid-js`, `@opentui/core` y `@opentui/solid` en tiempo de ejecución.

### Compatibilidad y actualizaciones

- Solo usa API documentada de plugins TUI: `@opencode/plugin/tui` (`Plugin.define`), `context.ui.slot` (solo `append` en `sidebar.content` y `session.panel`, sin reemplazar nada existente), `context.ui.panel`, `context.ui.toast`, `context.ui.router.current`, `context.keymap.layer`, `context.storage.memory`, `context.data.session.message.list`, `context.client.message.list` y `context.theme`.
- No importa módulos internos de OpenCode ni parchea archivos del host; no cambia atajos globales ni comandos existentes.
- Si una versión futura elimina alguna capacidad necesaria, `setup` se desactiva sin lanzar errores; los errores de renderizado quedan aislados por el `PluginBoundary` de OpenCode.
- Si falla la lectura del historial completo, se usa lo que ya está cargado en la TUI.
- Los archivos auxiliares usan extensión `.tsx` para que el cargador de plugins de OpenCode 2.3.0 reescriba sus imports de `solid-js` al runtime del host.

Referencias oficiales: [Building plugins](https://opencode.ai/docs/build/plugins) · [TUI plugins](https://opencode.ai/docs/build/plugins/cli) · [CLI plugins](https://opencode.ai/docs/cli/plugins) · [CLI settings](https://opencode.ai/docs/cli/config) · [OpenTUI Image](https://opentui.com/docs/components/image).

---

## English

### What it does

- **Sidebar (`sidebar.content`)**: an “Images” section with the total, how many are yours and how many are the agent's, plus the 3 latest thumbnails. It updates live while the agent works. Clicking a thumbnail opens the gallery on that image; clicking the title opens it on the latest one.
- **Gallery (`session.panel`)**: open it with `/imagenes` (or `/images`), from the command palette (`Ctrl+P` → “Open image gallery”), or by clicking the sidebar.
  - Large preview of the selected image.
  - Paged thumbnail grid; **hovering a thumbnail updates the large preview instantly**.
  - Click a thumbnail to pin it; moving the cursor away keeps the pinned image.
  - Keys: `←`/`→`/`h`/`l` previous/next image, `↑`/`↓`/`k`/`j` previous/next row, `PgUp`/`PgDn` page, `g`/`G`/`Home`/`End` first/last, `Enter`/`f` fullscreen, `Esc`/`q` close.
  - If you were following the latest image, new captures from the agent show up automatically; if you pinned an older one, your selection stays put.
- **Full history**: on top of the messages already loaded in the TUI, the gallery reads `message.list` so older images in the session show up too.
- **Languages (es/en)**: Spanish or English UI.
  - `language` option: `"es"`, `"en"` or `"auto"` (default `"auto"`).
  - `"auto"` checks `LANGUAGE`, `LC_ALL`, `LC_MESSAGES` and `LANG`; otherwise English.
  - `/imagenes` and its alias `/images` work in both languages.
- **Native OpenCode images**: this plugin complements two official `cli.json` settings (recommended, not required):

  ```json title="~/.config/opencode/cli.json"
  {
    "$schema": "https://opencode.ai/v2/cli.json",
    "session": { "image_preview": true },
    "prompt": { "image_preview": true }
  }
  ```

  - `prompt.image_preview`: thumbnails of attached images above the prompt (click or `<leader>i` for the full preview).
  - `session.image_preview`: thumbnails of your attachments and tool results (agent captures) inside the transcript; click to enlarge. It also keeps image payloads in memory so the gallery can render them.

### Install

**npm package (once published):**

```json title="~/.config/opencode/cli.json"
{
  "plugins": [
    { "package": "opencode-images", "options": { "language": "en" } }
  ]
}
```

For automatic language detection use the short form: `"plugins": ["opencode-images"]`. This is a TUI-only plugin, so it goes in `cli.json`, not `opencode.json`.

**Local copy (automatic discovery):** copy this folder to `~/.config/opencode/plugins/opencode-images/`. OpenCode discovers it automatically; no `package.json` edits needed.

```sh
mkdir -p ~/.config/opencode/plugins
cp -r opencode-images ~/.config/opencode/plugins/opencode-images
```

To pin the language with a local copy, add this to `cli.json`:

```json
{
  "plugins": [
    { "package": "./plugins/opencode-images", "options": { "language": "en" } }
  ]
}
```

### Requirements

- OpenCode V2 (tested on 2.3.0 and against `@opencode/plugin` types 2.3.0 and 2.6.7).
- A terminal with Kitty or Sixel image support; otherwise OpenTUI falls back to Unicode blocks.
- No `npm install` needed for a local copy: OpenCode provides `@opencode/plugin/tui`, `solid-js`, `@opentui/core` and `@opentui/solid` at runtime.

### Compatibility and updates

- Uses only documented TUI plugin API: `@opencode/plugin/tui` (`Plugin.define`), `context.ui.slot` (`append` only on `sidebar.content` and `session.panel`, never replacing existing content), `context.ui.panel`, `context.ui.toast`, `context.ui.router.current`, `context.keymap.layer`, `context.storage.memory`, `context.data.session.message.list`, `context.client.message.list` and `context.theme`.
- Imports no OpenCode internals and patches no host files; it does not touch global keybinds or existing commands.
- If a future version removes a required capability, `setup` disables itself instead of throwing; render errors stay isolated by OpenCode's `PluginBoundary`.
- If the full-history read fails, the plugin falls back to what the TUI already has loaded.
- Helper files use the `.tsx` extension so OpenCode 2.3.0's plugin loader rewrites their `solid-js` imports to the host runtime.

Official references: [Building plugins](https://opencode.ai/docs/build/plugins) · [TUI plugins](https://opencode.ai/docs/build/plugins/cli) · [CLI plugins](https://opencode.ai/docs/cli/plugins) · [CLI settings](https://opencode.ai/docs/cli/config) · [OpenTUI Image](https://opentui.com/docs/components/image).
