export type Language = "es" | "en"

export interface Messages {
  readonly language: Language
  readonly panelTitle: string
  readonly originUser: string
  readonly originAgent: string
  readonly countBreakdown: (you: number, agent: number) => string
  readonly live: string
  readonly emptyTitle: string
  readonly emptyHint: string
  readonly footerIdle: string
  readonly footerClose: string
  readonly tileLabel: (index: number, origin: "user" | "agent") => string
  readonly captionUser: (name: string) => string
  readonly captionAgent: (tool: string, detail?: string) => string
  readonly previewTag: string
  readonly noPreview: string
  readonly loading: string
  readonly imageFallback: string
  readonly openGalleryTitle: string
  readonly openGalleryDescription: string
  readonly galleryGroup: string
  readonly toastNoSession: string
  readonly keymap: {
    readonly close: string
    readonly previous: string
    readonly next: string
    readonly up: string
    readonly down: string
    readonly pageUp: string
    readonly pageDown: string
    readonly first: string
    readonly last: string
    readonly fullscreen: string
  }
}

const es: Messages = {
  language: "es",
  panelTitle: "Imágenes",
  originUser: "Tú",
  originAgent: "Agente",
  countBreakdown: (you, agent) => `tú ${you} · agente ${agent}`,
  live: "● en vivo",
  emptyTitle: "Aún no hay imágenes en esta sesión",
  emptyHint: "Pega o adjunta una imagen en el prompt, o pide al agente que capture una; aparecerán aquí en vivo.",
  footerIdle: "←→↑↓ mover · hover previsualizar · Enter pantalla completa · Esc cerrar",
  footerClose: "Esc cerrar",
  tileLabel: (index, origin) => `#${index + 1} ${origin === "user" ? "Tú" : "Agente"}`,
  captionUser: (name) => `Tú · ${name}`,
  captionAgent: (tool, detail) => `Agente · ${detail ? `${tool} · ${detail}` : tool}`,
  previewTag: "vista previa",
  noPreview: "Sin vista previa",
  loading: "Cargando…",
  imageFallback: "imagen",
  openGalleryTitle: "Abrir galería de imágenes",
  openGalleryDescription: "Ver las imágenes que enviaste y las que tomó el agente en esta sesión",
  galleryGroup: "Imágenes",
  toastNoSession: "Abre una sesión para ver su galería de imágenes",
  keymap: {
    close: "Cerrar la galería de imágenes",
    previous: "Imagen anterior",
    next: "Imagen siguiente",
    up: "Fila anterior de imágenes",
    down: "Fila siguiente de imágenes",
    pageUp: "Página anterior de imágenes",
    pageDown: "Página siguiente de imágenes",
    first: "Primera imagen",
    last: "Última imagen",
    fullscreen: "Alternar pantalla completa de la galería",
  },
}

const en: Messages = {
  language: "en",
  panelTitle: "Images",
  originUser: "You",
  originAgent: "Agent",
  countBreakdown: (you, agent) => `you ${you} · agent ${agent}`,
  live: "● live",
  emptyTitle: "No images in this session yet",
  emptyHint: "Paste or attach an image in the prompt, or ask the agent to capture one; they will show up here live.",
  footerIdle: "←→↑↓ move · hover to preview · Enter fullscreen · Esc close",
  footerClose: "Esc close",
  tileLabel: (index, origin) => `#${index + 1} ${origin === "user" ? "You" : "Agent"}`,
  captionUser: (name) => `You · ${name}`,
  captionAgent: (tool, detail) => `Agent · ${detail ? `${tool} · ${detail}` : tool}`,
  previewTag: "preview",
  noPreview: "No preview",
  loading: "Loading…",
  imageFallback: "image",
  openGalleryTitle: "Open image gallery",
  openGalleryDescription: "See the images you sent and the ones the agent captured in this session",
  galleryGroup: "Images",
  toastNoSession: "Open a session to view its image gallery",
  keymap: {
    close: "Close image gallery",
    previous: "Previous image",
    next: "Next image",
    up: "Previous row of images",
    down: "Next row of images",
    pageUp: "Previous page of images",
    pageDown: "Next page of images",
    first: "First image",
    last: "Last image",
    fullscreen: "Toggle image gallery fullscreen",
  },
}

export function messagesFor(language: Language): Messages {
  return language === "es" ? es : en
}

function normalize(value: string): string {
  return value.trim().toLowerCase().split(/[._@]/)[0]?.split("-")[0] ?? ""
}

/**
 * Resolution order: explicit `options.language` (`es` / `en`, also accepts
 * `es-ES`, `en_US`, …), then the usual POSIX locale environment variables.
 * Falls back to English.
 */
export function resolveLanguage(
  options: Readonly<Record<string, any>> | undefined,
  env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {},
): Language {
  const configured = options?.language
  if (typeof configured === "string") {
    const normalized = normalize(configured)
    if (normalized === "es" || normalized === "en") return normalized
  }
  for (const key of ["LANGUAGE", "LC_ALL", "LC_MESSAGES", "LANG"]) {
    const value = env[key]
    if (!value) continue
    // LANGUAGE may be a colon-separated priority list; the others are single locales.
    for (const part of value.split(":")) {
      const normalized = normalize(part)
      if (normalized === "es" || normalized === "en") return normalized
    }
  }
  return "en"
}
