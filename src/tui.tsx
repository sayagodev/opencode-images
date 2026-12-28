import { Plugin } from "@opencode/plugin/tui"
import { createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js"
import { useTerminalDimensions } from "@opentui/solid"
import {
  collectSessionImages,
  countOrigins,
  formatClock,
  imageDisplayName,
  shorten,
  type SessionImage,
} from "./collect"
import { fetchSessionHistory } from "./history"
import { messagesFor, resolveLanguage, type Messages } from "./i18n"
import { createImageSource, type MediaReader } from "./image-source"

const PLUGIN_ID = "opencode-images"
const PANEL_NAME = "opencode-images.gallery"
const SIDEBAR_THUMBS = 3
const SIDEBAR_THUMB_WIDTH = 10
const SIDEBAR_THUMB_HEIGHT = 5
const TILE_WIDTH = 10
const TILE_IMAGE_HEIGHT = 5
const TILE_HEIGHT = TILE_IMAGE_HEIGHT + 1
const TILE_GAP = 1
const MAX_PAGE_TILES = 12

type GalleryMemory = { nonce: number; key?: string }
type MemoryUpdate = (mutation: (draft: GalleryMemory) => void) => void

// Extracted history images per session, shared by the sidebar and the panel.
// Ephemeral: cleared when the TUI exits or the plugin reloads.
const historyImages = new Map<string, SessionImage[]>()
const historyInflight = new Map<string, Promise<SessionImage[]>>()

function loadHistoryImages(context: Plugin.Context, sessionID: string): Promise<SessionImage[]> {
  const cached = historyImages.get(sessionID)
  if (cached) return Promise.resolve(cached)
  const pending =
    historyInflight.get(sessionID) ??
    fetchSessionHistory(context.client, sessionID)
      .then((messages) => {
        const images = collectSessionImages(messages)
        historyImages.set(sessionID, images)
        return images
      })
      .finally(() => historyInflight.delete(sessionID))
  historyInflight.set(sessionID, pending)
  return pending
}

function mergeImages(history: SessionImage[] | undefined, live: SessionImage[]): SessionImage[] {
  if (!history || history.length === 0) return live
  const byKey = new Map<string, SessionImage>()
  for (const image of history) byKey.set(image.key, image)
  for (const image of live) byKey.set(image.key, image)
  const merged: SessionImage[] = []
  const seen = new Set<string>()
  for (const image of history) {
    const next = byKey.get(image.key) ?? image
    if (seen.has(next.key)) continue
    seen.add(next.key)
    merged.push(next)
  }
  for (const image of live) {
    if (seen.has(image.key)) continue
    seen.add(image.key)
    merged.push(byKey.get(image.key) ?? image)
  }
  return merged
}

type GalleryPanelInput = {
  readonly name: string
  readonly sessionID: string
  readonly width: number
  readonly presentation: "panel" | "fullscreen"
  readonly focused: boolean
  readonly focus: () => void
  readonly close: () => void
  readonly toggleFullscreen: () => void
}

function notify(context: Plugin.Context, message: string) {
  try {
    context.ui.toast?.show({ message, variant: "warning" })
  } catch {
    // A toast is best-effort; never let it break a command.
  }
}

function openGallery(
  context: Plugin.Context,
  updateMemory: MemoryUpdate,
  messages: Messages,
  key: string | undefined,
): boolean {
  const current = context.ui.panel.current?.()
  const route = context.ui.router.current?.()
  if (route && route.type === "session" && current?.name === PANEL_NAME && current.sessionID === route.sessionID) {
    if (key === undefined) {
      context.ui.panel.close()
      return true
    }
  }
  updateMemory((draft) => {
    draft.nonce += 1
    draft.key = key
  })
  let opened = false
  try {
    opened = context.ui.panel.open(PANEL_NAME, { presentation: "panel" })
  } catch {
    opened = false
  }
  if (!opened) notify(context, messages.toastNoSession)
  return opened
}

function Picture(props: {
  context: Plugin.Context
  messages: Messages
  uri: string
  width: number | "auto" | `${number}%`
  height: number
  fit: "fit" | "cover"
}) {
  const media = createImageSource(props.context.client as unknown as MediaReader, () => props.uri)
  return (
    <Show
      when={!media.failed()}
      fallback={
        <text fg={props.context.theme.text.muted} wrapMode="none" truncate selectable={false}>
          {props.messages.noPreview}
        </text>
      }
    >
      <Show
        when={media.source()}
        fallback={
          <text fg={props.context.theme.text.faint} wrapMode="none" selectable={false}>
            {props.messages.loading}
          </text>
        }
      >
        {(source) => (
          <image
            source={source()}
            fit={props.fit}
            protocol="auto"
            width={props.width}
            height={props.height}
            onError={media.onError}
          />
        )}
      </Show>
    </Show>
  )
}

function SidebarThumb(props: {
  context: Plugin.Context
  messages: Messages
  image: SessionImage
  onOpen: () => void
}) {
  const [hovered, setHovered] = createSignal(false)
  const theme = () => props.context.theme
  return (
    <box
      width={SIDEBAR_THUMB_WIDTH}
      height={SIDEBAR_THUMB_HEIGHT}
      flexShrink={0}
      backgroundColor={hovered() ? theme().background.raised.high : theme().background.raised.base}
      onMouseOver={() => setHovered(true)}
      onMouseOut={() => setHovered(false)}
      onMouseUp={(event) => {
        if (event?.button !== 0) return
        event.stopPropagation?.()
        props.onOpen()
      }}
    >
      <Picture
        context={props.context}
        messages={props.messages}
        uri={props.image.uri}
        width={SIDEBAR_THUMB_WIDTH}
        height={SIDEBAR_THUMB_HEIGHT}
        fit="cover"
      />
    </box>
  )
}

function SidebarImages(props: {
  context: Plugin.Context
  messages: Messages
  sessionID: string
  updateMemory: MemoryUpdate
}) {
  const theme = () => props.context.theme
  const [history, setHistory] = createSignal<SessionImage[] | undefined>(undefined)
  createEffect(
    on(
      () => props.sessionID,
      (sessionID) => {
        let active = true
        setHistory(undefined)
        loadHistoryImages(props.context, sessionID).then(
          (images) => {
            if (active && images.length > 0) setHistory(images)
          },
          () => undefined,
        )
        onCleanup(() => {
          active = false
        })
      },
    ),
  )
  const live = createMemo(() => collectSessionImages(props.context.data.session.message.list(props.sessionID)))
  const images = createMemo(() => mergeImages(history(), live()))
  const stats = createMemo(() => countOrigins(images()))
  const latest = createMemo(() => images().slice(-SIDEBAR_THUMBS))

  return (
    <Show when={stats().total > 0}>
      <box>
        <box
          flexDirection="row"
          gap={1}
          onMouseUp={(event) => {
            if (event?.button !== 0) return
            event.stopPropagation?.()
            openGallery(props.context, props.updateMemory, props.messages, undefined)
          }}
        >
          <text fg={theme().text.base} selectable={false}>
            <b>{props.messages.panelTitle}</b>
            <span style={{ fg: theme().text.muted }}> ({stats().total})</span>
          </text>
          <text fg={theme().text.faint} wrapMode="none" truncate selectable={false} flexGrow={1} minWidth={0}>
            {props.messages.countBreakdown(stats().you, stats().agent)}
          </text>
        </box>
        <box flexDirection="row" flexWrap="wrap" gap={TILE_GAP} paddingTop={0}>
          <For each={latest()}>
            {(image) => (
              <SidebarThumb
                context={props.context}
                messages={props.messages}
                image={image}
                onOpen={() => openGallery(props.context, props.updateMemory, props.messages, image.key)}
              />
            )}
          </For>
        </box>
      </box>
    </Show>
  )
}

function previewTitle(messages: Messages, image: SessionImage | undefined): string {
  if (!image) return ""
  if (image.origin === "agent" && image.tool) return messages.captionAgent(image.tool, image.detail)
  return messages.captionUser(imageDisplayName(image, messages.imageFallback))
}

function previewSubtitle(
  messages: Messages,
  image: SessionImage | undefined,
  index: number,
  total: number,
  hovered: boolean,
): string {
  if (!image) return ""
  const parts: string[] = []
  if (image.origin === "agent" && image.name) parts.push(imageDisplayName(image, messages.imageFallback))
  parts.push(image.mime)
  const clock = formatClock(image.created)
  if (clock) parts.push(clock)
  parts.push(`${index + 1}/${total}`)
  if (hovered) parts.push(messages.previewTag)
  return shorten(parts.join(" · "), 140)
}

function GalleryPanel(props: {
  context: Plugin.Context
  messages: Messages
  panel: GalleryPanelInput
  memory: GalleryMemory
}) {
  const ctx = props.context
  const theme = () => ctx.theme
  const t = () => props.messages
  const dimensions = useTerminalDimensions()
  const [pinnedKey, setPinnedKey] = createSignal<string | undefined>(undefined)
  const [follow, setFollow] = createSignal(true)
  const [hoveredKey, setHoveredKey] = createSignal<string | undefined>(undefined)
  const [history, setHistory] = createSignal<SessionImage[] | undefined>(undefined)

  const liveImages = createMemo(() => collectSessionImages(ctx.data.session.message.list(props.panel.sessionID)))
  const images = createMemo(() => mergeImages(history(), liveImages()))
  const stats = createMemo(() => countOrigins(images()))
  const running = createMemo(() => {
    try {
      return ctx.data.session.status(props.panel.sessionID) === "running"
    } catch {
      return false
    }
  })

  createEffect(
    on(
      () => props.panel.sessionID,
      (sessionID) => {
        let active = true
        setHistory(undefined)
        loadHistoryImages(ctx, sessionID).then(
          (images) => {
            if (active && images.length > 0) setHistory(images)
          },
          () => undefined,
        )
        onCleanup(() => {
          active = false
        })
      },
    ),
  )

  let seenNonce = 0
  createEffect(() => {
    const nonce = props.memory.nonce
    const key = props.memory.key
    if (nonce === seenNonce) return
    seenNonce = nonce
    if (!key) return
    const list = images()
    const index = list.findIndex((image) => image.key === key)
    if (index < 0) return
    setPinnedKey(key)
    setFollow(index === list.length - 1)
    setHoveredKey(undefined)
  })

  const selectedIndex = createMemo(() => {
    const list = images()
    if (list.length === 0) return -1
    if (follow()) return list.length - 1
    const key = pinnedKey()
    const index = key ? list.findIndex((image) => image.key === key) : -1
    return index >= 0 ? index : list.length - 1
  })
  const selected = createMemo(() => images()[selectedIndex()])
  const hoveredIndex = createMemo(() => {
    const key = hoveredKey()
    if (!key) return -1
    return images().findIndex((image) => image.key === key)
  })
  const previewIndex = createMemo(() => {
    const hovered = hoveredIndex()
    return hovered >= 0 ? hovered : selectedIndex()
  })
  const preview = createMemo(() => images()[previewIndex()])

  const docked = () => props.panel.presentation !== "fullscreen"
  const panelWidth = () => Math.max(20, props.panel.width || dimensions().width)
  const usableHeight = () => Math.max(12, dimensions().height - (docked() ? 2 : 1))
  const innerWidth = () => Math.max(16, panelWidth() - 4)
  const previewHeight = () =>
    docked()
      ? Math.max(6, Math.min(20, Math.floor(usableHeight() * 0.4)))
      : Math.max(8, Math.min(usableHeight() - 12, Math.floor(usableHeight() * 0.55)))
  const gridHeight = () => Math.max(TILE_HEIGHT, usableHeight() - 1 - previewHeight() - 2 - 1)
  const columns = () => Math.max(1, Math.floor((innerWidth() + TILE_GAP) / (TILE_WIDTH + TILE_GAP)))
  const visibleRows = () => Math.max(1, Math.floor((gridHeight() + TILE_GAP) / (TILE_HEIGHT + TILE_GAP)))
  const pageSize = () => Math.max(1, Math.min(MAX_PAGE_TILES, columns() * visibleRows()))
  const gridColumns = () => Math.max(1, Math.min(columns(), MAX_PAGE_TILES))

  const lastPageStart = createMemo(() => {
    const list = images()
    const page = pageSize()
    return Math.max(0, Math.floor(Math.max(0, list.length - 1) / page) * page)
  })
  const windowStart = createMemo(() => {
    const list = images()
    const page = pageSize()
    if (list.length === 0) return 0
    const aligned = Math.floor(Math.max(0, selectedIndex()) / page) * page
    return Math.min(lastPageStart(), aligned)
  })
  const tiles = createMemo(() => {
    const start = windowStart()
    return images()
      .slice(start, start + pageSize())
      .map((image, offset) => ({ image, index: start + offset }))
  })
  const rows = createMemo(() => {
    const cols = gridColumns()
    const all = tiles()
    const result: Array<Array<{ image: SessionImage; index: number }>> = []
    for (let index = 0; index < all.length; index += cols) result.push(all.slice(index, index + cols))
    return result
  })

  const moveTo = (index: number) => {
    const list = images()
    if (list.length === 0) return
    const next = Math.max(0, Math.min(list.length - 1, index))
    setPinnedKey(list[next].key)
    setFollow(next === list.length - 1)
    setHoveredKey(undefined)
  }
  const moveBy = (delta: number) => moveTo(selectedIndex() + delta)

  ctx.keymap.layer(() => ({
    commands: [
      {
        id: "opencode-images.gallery.close",
        title: t().keymap.close,
        group: t().galleryGroup,
        bind: "escape,q",
        run: () => props.panel.close(),
      },
      {
        id: "opencode-images.gallery.previous",
        title: t().keymap.previous,
        group: t().galleryGroup,
        bind: "left,h",
        run: () => moveBy(-1),
      },
      {
        id: "opencode-images.gallery.next",
        title: t().keymap.next,
        group: t().galleryGroup,
        bind: "right,l",
        run: () => moveBy(1),
      },
      {
        id: "opencode-images.gallery.up",
        title: t().keymap.up,
        group: t().galleryGroup,
        bind: "up,k",
        run: () => moveBy(-gridColumns()),
      },
      {
        id: "opencode-images.gallery.down",
        title: t().keymap.down,
        group: t().galleryGroup,
        bind: "down,j",
        run: () => moveBy(gridColumns()),
      },
      {
        id: "opencode-images.gallery.page-up",
        title: t().keymap.pageUp,
        group: t().galleryGroup,
        bind: "pageup",
        run: () => moveBy(-pageSize()),
      },
      {
        id: "opencode-images.gallery.page-down",
        title: t().keymap.pageDown,
        group: t().galleryGroup,
        bind: "pagedown",
        run: () => moveBy(pageSize()),
      },
      {
        id: "opencode-images.gallery.first",
        title: t().keymap.first,
        group: t().galleryGroup,
        bind: "home,g",
        run: () => moveTo(0),
      },
      {
        id: "opencode-images.gallery.last",
        title: t().keymap.last,
        group: t().galleryGroup,
        bind: "end,shift+g",
        run: () => moveTo(images().length - 1),
      },
      {
        id: "opencode-images.gallery.fullscreen",
        title: t().keymap.fullscreen,
        group: t().galleryGroup,
        bind: "return,f",
        run: () => props.panel.toggleFullscreen(),
      },
    ],
  }))

  return (
    <box
      width="100%"
      height="100%"
      backgroundColor={docked() ? theme().background.raised.base : theme().background.base}
    >
      <box
        width="100%"
        height="100%"
        flexDirection="column"
        paddingLeft={2}
        paddingRight={2}
        paddingTop={docked() ? 1 : 0}
      >
        <box height={1} flexShrink={0} flexDirection="row" gap={1}>
          <text fg={theme().text.base} selectable={false}>
            <b>{t().panelTitle}</b>
            <span style={{ fg: theme().text.muted }}> {stats().total}</span>
          </text>
          <text fg={theme().text.faint} wrapMode="none" truncate selectable={false} flexGrow={1} minWidth={0}>
            {t().countBreakdown(stats().you, stats().agent)}
          </text>
          <Show when={running()}>
            <text fg={theme().hue.accent[500]} wrapMode="none" flexShrink={0} selectable={false}>
              {t().live}
            </text>
          </Show>
        </box>

        <Show
          when={images().length > 0}
          fallback={
            <box flexGrow={1} minHeight={0} alignItems="center" justifyContent="center" flexDirection="column" gap={1}>
              <text fg={theme().text.muted} selectable={false}>
                {t().emptyTitle}
              </text>
              <text fg={theme().text.faint} wrapMode="word" selectable={false}>
                {t().emptyHint}
              </text>
            </box>
          }
        >
          <box
            width="100%"
            height={previewHeight()}
            flexShrink={0}
            alignItems="center"
            justifyContent="center"
            backgroundColor={theme().background.base}
          >
            <Show when={preview()}>
              {(item) => (
                <Picture
                  context={ctx}
                  messages={t()}
                  uri={item().uri}
                  width="100%"
                  height={previewHeight()}
                  fit="fit"
                />
              )}
            </Show>
          </box>

          <box height={2} flexShrink={0} flexDirection="column" justifyContent="center">
            <text fg={theme().text.base} wrapMode="none" truncate selectable={false}>
              {previewTitle(t(), preview())}
            </text>
            <text fg={theme().text.muted} wrapMode="none" truncate selectable={false}>
              {previewSubtitle(t(), preview(), previewIndex(), images().length, hoveredIndex() >= 0)}
            </text>
          </box>

          <box height={gridHeight()} flexShrink={0} flexDirection="column" gap={TILE_GAP}>
            <For each={rows()}>
              {(row) => (
                <box flexDirection="row" gap={TILE_GAP} height={TILE_HEIGHT} flexShrink={0}>
                  <For each={row}>
                    {(entry) => {
                      const hovered = () => hoveredKey() === entry.image.key
                      const active = () => selected()?.key === entry.image.key
                      return (
                        <box
                          width={TILE_WIDTH}
                          height={TILE_HEIGHT}
                          flexShrink={0}
                          flexDirection="column"
                          backgroundColor={
                            hovered()
                              ? theme().background.raised.max
                              : active()
                                ? theme().background.raised.high
                                : theme().background.raised.base
                          }
                          onMouseOver={() => setHoveredKey(entry.image.key)}
                          onMouseOut={() =>
                            setHoveredKey((current) => (current === entry.image.key ? undefined : current))
                          }
                          onMouseUp={(event) => {
                            if (event?.button !== 0) return
                            event.stopPropagation?.()
                            moveTo(entry.index)
                          }}
                        >
                          <Picture
                            context={ctx}
                            messages={t()}
                            uri={entry.image.uri}
                            width={TILE_WIDTH}
                            height={TILE_IMAGE_HEIGHT}
                            fit="cover"
                          />
                          <text
                            fg={hovered() || active() ? theme().text.base : theme().text.muted}
                            wrapMode="none"
                            truncate
                            selectable={false}
                            height={1}
                          >
                            {t().tileLabel(entry.index, entry.image.origin)}
                          </text>
                        </box>
                      )
                    }}
                  </For>
                </box>
              )}
            </For>
          </box>
        </Show>

        <text fg={theme().text.faint} wrapMode="none" truncate selectable={false} height={1} flexShrink={0}>
          {images().length > 0 ? t().footerIdle : t().footerClose}
        </text>
      </box>
    </box>
  )
}

export default Plugin.define({
  id: PLUGIN_ID,
  setup(context) {
    // Every member below is documented TUI plugin API. If a future OpenCode
    // removes one, the plugin disables itself instead of failing the TUI.
    if (
      typeof context?.ui?.slot !== "function" ||
      typeof context?.ui?.panel?.open !== "function" ||
      typeof context?.keymap?.layer !== "function" ||
      typeof context?.data?.session?.message?.list !== "function"
    ) {
      return
    }

    const messages = messagesFor(resolveLanguage(context.options))
    const [memory, updateMemory] = context.storage.memory<GalleryMemory>("gallery-target", {
      initial: { nonce: 0 },
    })

    context.ui.slot({
      append: "sidebar.content",
      render: (input) => (
        <SidebarImages
          context={context}
          messages={messages}
          sessionID={input.sessionID}
          updateMemory={updateMemory}
        />
      ),
    })

    context.ui.slot({
      append: "session.panel",
      render: (panel) => (
        <Show when={panel.name === PANEL_NAME}>
          <GalleryPanel context={context} messages={messages} panel={panel} memory={memory} />
        </Show>
      ),
    })

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "opencode-images.open",
          title: messages.openGalleryTitle,
          description: messages.openGalleryDescription,
          group: messages.galleryGroup,
          palette: true,
          slash: { name: "imagenes", aliases: ["images"] },
          run: () => {
            const route = context.ui.router.current?.()
            if (!route || route.type !== "session") {
              notify(context, messages.toastNoSession)
              return
            }
            openGallery(context, updateMemory, messages, undefined)
          },
        },
      ],
    }))
  },
})
