import { memo as _$memo } from "@opentui/solid";
import { createTextNode as _$createTextNode } from "@opentui/solid";
import { insertNode as _$insertNode } from "@opentui/solid";
import { effect as _$effect } from "@opentui/solid";
import { insert as _$insert } from "@opentui/solid";
import { setProp as _$setProp } from "@opentui/solid";
import { createElement as _$createElement } from "@opentui/solid";
import { createComponent as _$createComponent } from "@opentui/solid";
import { Plugin } from "@opencode/plugin/tui";
import { createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js";
import { useTerminalDimensions } from "@opentui/solid";
import { collectSessionImages, countOrigins, formatClock, imageDisplayName, shorten } from "./collect.js";
import { fetchSessionHistory } from "./history.js";
import { messagesFor, resolveLanguage } from "./i18n.js";
import { createImageSource } from "./image-source.js";
const PLUGIN_ID = "opencode-images";
const PANEL_NAME = "opencode-images.gallery";
const SIDEBAR_THUMBS = 3;
const SIDEBAR_THUMB_WIDTH = 10;
const SIDEBAR_THUMB_HEIGHT = 5;
const TILE_WIDTH = 10;
const TILE_IMAGE_HEIGHT = 5;
const TILE_HEIGHT = TILE_IMAGE_HEIGHT + 1;
const TILE_GAP = 1;
const MAX_PAGE_TILES = 12;
// Extracted history images per session, shared by the sidebar and the panel.
// Ephemeral: cleared when the TUI exits or the plugin reloads.
const historyImages = new Map();
const historyInflight = new Map();
function loadHistoryImages(context, sessionID) {
  const cached = historyImages.get(sessionID);
  if (cached) return Promise.resolve(cached);
  const pending = historyInflight.get(sessionID) ?? fetchSessionHistory(context.client, sessionID).then(messages => {
    const images = collectSessionImages(messages);
    historyImages.set(sessionID, images);
    return images;
  }).finally(() => historyInflight.delete(sessionID));
  historyInflight.set(sessionID, pending);
  return pending;
}
function mergeImages(history, live) {
  if (!history || history.length === 0) return live;
  const byKey = new Map();
  for (const image of history) byKey.set(image.key, image);
  for (const image of live) byKey.set(image.key, image);
  const merged = [];
  const seen = new Set();
  for (const image of history) {
    const next = byKey.get(image.key) ?? image;
    if (seen.has(next.key)) continue;
    seen.add(next.key);
    merged.push(next);
  }
  for (const image of live) {
    if (seen.has(image.key)) continue;
    seen.add(image.key);
    merged.push(byKey.get(image.key) ?? image);
  }
  return merged;
}
function notify(context, message) {
  try {
    context.ui.toast?.show({
      message,
      variant: "warning"
    });
  } catch {
    // A toast is best-effort; never let it break a command.
  }
}
function openGallery(context, updateMemory, messages, key) {
  const current = context.ui.panel.current?.();
  const route = context.ui.router.current?.();
  if (route && route.type === "session" && current?.name === PANEL_NAME && current.sessionID === route.sessionID) {
    if (key === undefined) {
      context.ui.panel.close();
      return true;
    }
  }
  updateMemory(draft => {
    draft.nonce += 1;
    draft.key = key;
  });
  let opened = false;
  try {
    opened = context.ui.panel.open(PANEL_NAME, {
      presentation: "panel"
    });
  } catch {
    opened = false;
  }
  if (!opened) notify(context, messages.toastNoSession);
  return opened;
}
function Picture(props) {
  const media = createImageSource(props.context.client, () => props.uri);
  return _$createComponent(Show, {
    get when() {
      return !media.failed();
    },
    get fallback() {
      return (() => {
        var _el$ = _$createElement("text");
        _$setProp(_el$, "wrapMode", "none");
        _$setProp(_el$, "truncate", true);
        _$setProp(_el$, "selectable", false);
        _$insert(_el$, () => props.messages.noPreview);
        _$effect(_$p => _$setProp(_el$, "fg", props.context.theme.text.muted, _$p));
        return _el$;
      })();
    },
    get children() {
      return _$createComponent(Show, {
        get when() {
          return media.source();
        },
        get fallback() {
          return (() => {
            var _el$2 = _$createElement("text");
            _$setProp(_el$2, "wrapMode", "none");
            _$setProp(_el$2, "selectable", false);
            _$insert(_el$2, () => props.messages.loading);
            _$effect(_$p => _$setProp(_el$2, "fg", props.context.theme.text.faint, _$p));
            return _el$2;
          })();
        },
        children: source => (() => {
          var _el$3 = _$createElement("image");
          _$setProp(_el$3, "protocol", "auto");
          _$effect(_p$ => {
            var _v$ = source(),
              _v$2 = props.fit,
              _v$3 = props.width,
              _v$4 = props.height,
              _v$5 = media.onError;
            _v$ !== _p$.e && (_p$.e = _$setProp(_el$3, "source", _v$, _p$.e));
            _v$2 !== _p$.t && (_p$.t = _$setProp(_el$3, "fit", _v$2, _p$.t));
            _v$3 !== _p$.a && (_p$.a = _$setProp(_el$3, "width", _v$3, _p$.a));
            _v$4 !== _p$.o && (_p$.o = _$setProp(_el$3, "height", _v$4, _p$.o));
            _v$5 !== _p$.i && (_p$.i = _$setProp(_el$3, "onError", _v$5, _p$.i));
            return _p$;
          }, {
            e: undefined,
            t: undefined,
            a: undefined,
            o: undefined,
            i: undefined
          });
          return _el$3;
        })()
      });
    }
  });
}
function SidebarThumb(props) {
  const [hovered, setHovered] = createSignal(false);
  const theme = () => props.context.theme;
  return (() => {
    var _el$4 = _$createElement("box");
    _$setProp(_el$4, "width", 10);
    _$setProp(_el$4, "height", 5);
    _$setProp(_el$4, "flexShrink", 0);
    _$setProp(_el$4, "onMouseOver", () => setHovered(true));
    _$setProp(_el$4, "onMouseOut", () => setHovered(false));
    _$setProp(_el$4, "onMouseUp", event => {
      if (event?.button !== 0) return;
      event.stopPropagation?.();
      props.onOpen();
    });
    _$insert(_el$4, _$createComponent(Picture, {
      get context() {
        return props.context;
      },
      get messages() {
        return props.messages;
      },
      get uri() {
        return props.image.uri;
      },
      width: SIDEBAR_THUMB_WIDTH,
      height: SIDEBAR_THUMB_HEIGHT,
      fit: "cover"
    }));
    _$effect(_$p => _$setProp(_el$4, "backgroundColor", hovered() ? theme().background.raised.high : theme().background.raised.base, _$p));
    return _el$4;
  })();
}
function SidebarImages(props) {
  const theme = () => props.context.theme;
  const [history, setHistory] = createSignal(undefined);
  createEffect(on(() => props.sessionID, sessionID => {
    let active = true;
    setHistory(undefined);
    loadHistoryImages(props.context, sessionID).then(images => {
      if (active && images.length > 0) setHistory(images);
    }, () => undefined);
    onCleanup(() => {
      active = false;
    });
  }));
  const live = createMemo(() => collectSessionImages(props.context.data.session.message.list(props.sessionID)));
  const images = createMemo(() => mergeImages(history(), live()));
  const stats = createMemo(() => countOrigins(images()));
  const latest = createMemo(() => images().slice(-SIDEBAR_THUMBS));
  return _$createComponent(Show, {
    get when() {
      return stats().total > 0;
    },
    get children() {
      var _el$5 = _$createElement("box"),
        _el$6 = _$createElement("box"),
        _el$7 = _$createElement("text"),
        _el$8 = _$createElement("b"),
        _el$9 = _$createElement("span"),
        _el$0 = _$createTextNode(` (`),
        _el$1 = _$createTextNode(`)`),
        _el$10 = _$createElement("text"),
        _el$11 = _$createElement("box");
      _$insertNode(_el$5, _el$6);
      _$insertNode(_el$5, _el$11);
      _$insertNode(_el$6, _el$7);
      _$insertNode(_el$6, _el$10);
      _$setProp(_el$6, "flexDirection", "row");
      _$setProp(_el$6, "gap", 1);
      _$setProp(_el$6, "onMouseUp", event => {
        if (event?.button !== 0) return;
        event.stopPropagation?.();
        openGallery(props.context, props.updateMemory, props.messages, undefined);
      });
      _$insertNode(_el$7, _el$8);
      _$insertNode(_el$7, _el$9);
      _$setProp(_el$7, "selectable", false);
      _$insert(_el$8, () => props.messages.panelTitle);
      _$insertNode(_el$9, _el$0);
      _$insertNode(_el$9, _el$1);
      _$insert(_el$9, () => stats().total, _el$1);
      _$setProp(_el$10, "wrapMode", "none");
      _$setProp(_el$10, "truncate", true);
      _$setProp(_el$10, "selectable", false);
      _$setProp(_el$10, "flexGrow", 1);
      _$setProp(_el$10, "minWidth", 0);
      _$insert(_el$10, () => props.messages.countBreakdown(stats().you, stats().agent));
      _$setProp(_el$11, "flexDirection", "row");
      _$setProp(_el$11, "flexWrap", "wrap");
      _$setProp(_el$11, "gap", 1);
      _$setProp(_el$11, "paddingTop", 0);
      _$insert(_el$11, _$createComponent(For, {
        get each() {
          return latest();
        },
        children: image => _$createComponent(SidebarThumb, {
          get context() {
            return props.context;
          },
          get messages() {
            return props.messages;
          },
          image: image,
          onOpen: () => openGallery(props.context, props.updateMemory, props.messages, image.key)
        })
      }));
      _$effect(_p$ => {
        var _v$6 = theme().text.base,
          _v$7 = {
            fg: theme().text.muted
          },
          _v$8 = theme().text.faint;
        _v$6 !== _p$.e && (_p$.e = _$setProp(_el$7, "fg", _v$6, _p$.e));
        _v$7 !== _p$.t && (_p$.t = _$setProp(_el$9, "style", _v$7, _p$.t));
        _v$8 !== _p$.a && (_p$.a = _$setProp(_el$10, "fg", _v$8, _p$.a));
        return _p$;
      }, {
        e: undefined,
        t: undefined,
        a: undefined
      });
      return _el$5;
    }
  });
}
function previewTitle(messages, image) {
  if (!image) return "";
  if (image.origin === "agent" && image.tool) return messages.captionAgent(image.tool, image.detail);
  return messages.captionUser(imageDisplayName(image, messages.imageFallback));
}
function previewSubtitle(messages, image, index, total, hovered) {
  if (!image) return "";
  const parts = [];
  if (image.origin === "agent" && image.name) parts.push(imageDisplayName(image, messages.imageFallback));
  parts.push(image.mime);
  const clock = formatClock(image.created);
  if (clock) parts.push(clock);
  parts.push(`${index + 1}/${total}`);
  if (hovered) parts.push(messages.previewTag);
  return shorten(parts.join(" · "), 140);
}
function GalleryPanel(props) {
  const ctx = props.context;
  const theme = () => ctx.theme;
  const t = () => props.messages;
  const dimensions = useTerminalDimensions();
  const [pinnedKey, setPinnedKey] = createSignal(undefined);
  const [follow, setFollow] = createSignal(true);
  const [hoveredKey, setHoveredKey] = createSignal(undefined);
  const [history, setHistory] = createSignal(undefined);
  const liveImages = createMemo(() => collectSessionImages(ctx.data.session.message.list(props.panel.sessionID)));
  const images = createMemo(() => mergeImages(history(), liveImages()));
  const stats = createMemo(() => countOrigins(images()));
  const running = createMemo(() => {
    try {
      return ctx.data.session.status(props.panel.sessionID) === "running";
    } catch {
      return false;
    }
  });
  createEffect(on(() => props.panel.sessionID, sessionID => {
    let active = true;
    setHistory(undefined);
    loadHistoryImages(ctx, sessionID).then(images => {
      if (active && images.length > 0) setHistory(images);
    }, () => undefined);
    onCleanup(() => {
      active = false;
    });
  }));
  let seenNonce = 0;
  createEffect(() => {
    const nonce = props.memory.nonce;
    const key = props.memory.key;
    if (nonce === seenNonce) return;
    seenNonce = nonce;
    if (!key) return;
    const list = images();
    const index = list.findIndex(image => image.key === key);
    if (index < 0) return;
    setPinnedKey(key);
    setFollow(index === list.length - 1);
    setHoveredKey(undefined);
  });
  const selectedIndex = createMemo(() => {
    const list = images();
    if (list.length === 0) return -1;
    if (follow()) return list.length - 1;
    const key = pinnedKey();
    const index = key ? list.findIndex(image => image.key === key) : -1;
    return index >= 0 ? index : list.length - 1;
  });
  const selected = createMemo(() => images()[selectedIndex()]);
  const hoveredIndex = createMemo(() => {
    const key = hoveredKey();
    if (!key) return -1;
    return images().findIndex(image => image.key === key);
  });
  const previewIndex = createMemo(() => {
    const hovered = hoveredIndex();
    return hovered >= 0 ? hovered : selectedIndex();
  });
  const preview = createMemo(() => images()[previewIndex()]);
  const docked = () => props.panel.presentation !== "fullscreen";
  const panelWidth = () => Math.max(20, props.panel.width || dimensions().width);
  const usableHeight = () => Math.max(12, dimensions().height - (docked() ? 2 : 1));
  const innerWidth = () => Math.max(16, panelWidth() - 4);
  const previewHeight = () => docked() ? Math.max(6, Math.min(20, Math.floor(usableHeight() * 0.4))) : Math.max(8, Math.min(usableHeight() - 12, Math.floor(usableHeight() * 0.55)));
  const gridHeight = () => Math.max(TILE_HEIGHT, usableHeight() - 1 - previewHeight() - 2 - 1);
  const columns = () => Math.max(1, Math.floor((innerWidth() + TILE_GAP) / (TILE_WIDTH + TILE_GAP)));
  const visibleRows = () => Math.max(1, Math.floor((gridHeight() + TILE_GAP) / (TILE_HEIGHT + TILE_GAP)));
  const pageSize = () => Math.max(1, Math.min(MAX_PAGE_TILES, columns() * visibleRows()));
  const gridColumns = () => Math.max(1, Math.min(columns(), MAX_PAGE_TILES));
  const lastPageStart = createMemo(() => {
    const list = images();
    const page = pageSize();
    return Math.max(0, Math.floor(Math.max(0, list.length - 1) / page) * page);
  });
  const windowStart = createMemo(() => {
    const list = images();
    const page = pageSize();
    if (list.length === 0) return 0;
    const aligned = Math.floor(Math.max(0, selectedIndex()) / page) * page;
    return Math.min(lastPageStart(), aligned);
  });
  const tiles = createMemo(() => {
    const start = windowStart();
    return images().slice(start, start + pageSize()).map((image, offset) => ({
      image,
      index: start + offset
    }));
  });
  const rows = createMemo(() => {
    const cols = gridColumns();
    const all = tiles();
    const result = [];
    for (let index = 0; index < all.length; index += cols) result.push(all.slice(index, index + cols));
    return result;
  });
  const moveTo = index => {
    const list = images();
    if (list.length === 0) return;
    const next = Math.max(0, Math.min(list.length - 1, index));
    setPinnedKey(list[next].key);
    setFollow(next === list.length - 1);
    setHoveredKey(undefined);
  };
  const moveBy = delta => moveTo(selectedIndex() + delta);
  ctx.keymap.layer(() => ({
    commands: [{
      id: "opencode-images.gallery.close",
      title: t().keymap.close,
      group: t().galleryGroup,
      bind: "escape,q",
      run: () => props.panel.close()
    }, {
      id: "opencode-images.gallery.previous",
      title: t().keymap.previous,
      group: t().galleryGroup,
      bind: "left,h",
      run: () => moveBy(-1)
    }, {
      id: "opencode-images.gallery.next",
      title: t().keymap.next,
      group: t().galleryGroup,
      bind: "right,l",
      run: () => moveBy(1)
    }, {
      id: "opencode-images.gallery.up",
      title: t().keymap.up,
      group: t().galleryGroup,
      bind: "up,k",
      run: () => moveBy(-gridColumns())
    }, {
      id: "opencode-images.gallery.down",
      title: t().keymap.down,
      group: t().galleryGroup,
      bind: "down,j",
      run: () => moveBy(gridColumns())
    }, {
      id: "opencode-images.gallery.page-up",
      title: t().keymap.pageUp,
      group: t().galleryGroup,
      bind: "pageup",
      run: () => moveBy(-pageSize())
    }, {
      id: "opencode-images.gallery.page-down",
      title: t().keymap.pageDown,
      group: t().galleryGroup,
      bind: "pagedown",
      run: () => moveBy(pageSize())
    }, {
      id: "opencode-images.gallery.first",
      title: t().keymap.first,
      group: t().galleryGroup,
      bind: "home,g",
      run: () => moveTo(0)
    }, {
      id: "opencode-images.gallery.last",
      title: t().keymap.last,
      group: t().galleryGroup,
      bind: "end,shift+g",
      run: () => moveTo(images().length - 1)
    }, {
      id: "opencode-images.gallery.fullscreen",
      title: t().keymap.fullscreen,
      group: t().galleryGroup,
      bind: "return,f",
      run: () => props.panel.toggleFullscreen()
    }]
  }));
  return (() => {
    var _el$12 = _$createElement("box"),
      _el$13 = _$createElement("box"),
      _el$14 = _$createElement("box"),
      _el$15 = _$createElement("text"),
      _el$16 = _$createElement("b"),
      _el$17 = _$createElement("span"),
      _el$18 = _$createTextNode(` `),
      _el$19 = _$createElement("text"),
      _el$26 = _$createElement("text");
    _$insertNode(_el$12, _el$13);
    _$setProp(_el$12, "width", "100%");
    _$setProp(_el$12, "height", "100%");
    _$insertNode(_el$13, _el$14);
    _$insertNode(_el$13, _el$26);
    _$setProp(_el$13, "width", "100%");
    _$setProp(_el$13, "height", "100%");
    _$setProp(_el$13, "flexDirection", "column");
    _$setProp(_el$13, "paddingLeft", 2);
    _$setProp(_el$13, "paddingRight", 2);
    _$insertNode(_el$14, _el$15);
    _$insertNode(_el$14, _el$19);
    _$setProp(_el$14, "height", 1);
    _$setProp(_el$14, "flexShrink", 0);
    _$setProp(_el$14, "flexDirection", "row");
    _$setProp(_el$14, "gap", 1);
    _$insertNode(_el$15, _el$16);
    _$insertNode(_el$15, _el$17);
    _$setProp(_el$15, "selectable", false);
    _$insert(_el$16, () => t().panelTitle);
    _$insertNode(_el$17, _el$18);
    _$insert(_el$17, () => stats().total, null);
    _$setProp(_el$19, "wrapMode", "none");
    _$setProp(_el$19, "truncate", true);
    _$setProp(_el$19, "selectable", false);
    _$setProp(_el$19, "flexGrow", 1);
    _$setProp(_el$19, "minWidth", 0);
    _$insert(_el$19, () => t().countBreakdown(stats().you, stats().agent));
    _$insert(_el$14, _$createComponent(Show, {
      get when() {
        return running();
      },
      get children() {
        var _el$20 = _$createElement("text");
        _$setProp(_el$20, "wrapMode", "none");
        _$setProp(_el$20, "flexShrink", 0);
        _$setProp(_el$20, "selectable", false);
        _$insert(_el$20, () => t().live);
        _$effect(_$p => _$setProp(_el$20, "fg", theme().hue.accent[500], _$p));
        return _el$20;
      }
    }), null);
    _$insert(_el$13, _$createComponent(Show, {
      get when() {
        return images().length > 0;
      },
      get fallback() {
        return (() => {
          var _el$27 = _$createElement("box"),
            _el$28 = _$createElement("text"),
            _el$29 = _$createElement("text");
          _$insertNode(_el$27, _el$28);
          _$insertNode(_el$27, _el$29);
          _$setProp(_el$27, "flexGrow", 1);
          _$setProp(_el$27, "minHeight", 0);
          _$setProp(_el$27, "alignItems", "center");
          _$setProp(_el$27, "justifyContent", "center");
          _$setProp(_el$27, "flexDirection", "column");
          _$setProp(_el$27, "gap", 1);
          _$setProp(_el$28, "selectable", false);
          _$insert(_el$28, () => t().emptyTitle);
          _$setProp(_el$29, "wrapMode", "word");
          _$setProp(_el$29, "selectable", false);
          _$insert(_el$29, () => t().emptyHint);
          _$effect(_p$ => {
            var _v$17 = theme().text.muted,
              _v$18 = theme().text.faint;
            _v$17 !== _p$.e && (_p$.e = _$setProp(_el$28, "fg", _v$17, _p$.e));
            _v$18 !== _p$.t && (_p$.t = _$setProp(_el$29, "fg", _v$18, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$27;
        })();
      },
      get children() {
        return [(() => {
          var _el$21 = _$createElement("box");
          _$setProp(_el$21, "width", "100%");
          _$setProp(_el$21, "flexShrink", 0);
          _$setProp(_el$21, "alignItems", "center");
          _$setProp(_el$21, "justifyContent", "center");
          _$insert(_el$21, _$createComponent(Show, {
            get when() {
              return preview();
            },
            children: item => _$createComponent(Picture, {
              context: ctx,
              get messages() {
                return t();
              },
              get uri() {
                return item().uri;
              },
              width: "100%",
              get height() {
                return previewHeight();
              },
              fit: "fit"
            })
          }));
          _$effect(_p$ => {
            var _v$9 = previewHeight(),
              _v$0 = theme().background.base;
            _v$9 !== _p$.e && (_p$.e = _$setProp(_el$21, "height", _v$9, _p$.e));
            _v$0 !== _p$.t && (_p$.t = _$setProp(_el$21, "backgroundColor", _v$0, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$21;
        })(), (() => {
          var _el$22 = _$createElement("box"),
            _el$23 = _$createElement("text"),
            _el$24 = _$createElement("text");
          _$insertNode(_el$22, _el$23);
          _$insertNode(_el$22, _el$24);
          _$setProp(_el$22, "height", 2);
          _$setProp(_el$22, "flexShrink", 0);
          _$setProp(_el$22, "flexDirection", "column");
          _$setProp(_el$22, "justifyContent", "center");
          _$setProp(_el$23, "wrapMode", "none");
          _$setProp(_el$23, "truncate", true);
          _$setProp(_el$23, "selectable", false);
          _$insert(_el$23, () => previewTitle(t(), preview()));
          _$setProp(_el$24, "wrapMode", "none");
          _$setProp(_el$24, "truncate", true);
          _$setProp(_el$24, "selectable", false);
          _$insert(_el$24, () => previewSubtitle(t(), preview(), previewIndex(), images().length, hoveredIndex() >= 0));
          _$effect(_p$ => {
            var _v$1 = theme().text.base,
              _v$10 = theme().text.muted;
            _v$1 !== _p$.e && (_p$.e = _$setProp(_el$23, "fg", _v$1, _p$.e));
            _v$10 !== _p$.t && (_p$.t = _$setProp(_el$24, "fg", _v$10, _p$.t));
            return _p$;
          }, {
            e: undefined,
            t: undefined
          });
          return _el$22;
        })(), (() => {
          var _el$25 = _$createElement("box");
          _$setProp(_el$25, "flexShrink", 0);
          _$setProp(_el$25, "flexDirection", "column");
          _$setProp(_el$25, "gap", 1);
          _$insert(_el$25, _$createComponent(For, {
            get each() {
              return rows();
            },
            children: row => (() => {
              var _el$30 = _$createElement("box");
              _$setProp(_el$30, "flexDirection", "row");
              _$setProp(_el$30, "gap", 1);
              _$setProp(_el$30, "height", 6);
              _$setProp(_el$30, "flexShrink", 0);
              _$insert(_el$30, _$createComponent(For, {
                each: row,
                children: entry => {
                  const hovered = () => hoveredKey() === entry.image.key;
                  const active = () => selected()?.key === entry.image.key;
                  return (() => {
                    var _el$31 = _$createElement("box"),
                      _el$32 = _$createElement("text");
                    _$insertNode(_el$31, _el$32);
                    _$setProp(_el$31, "width", 10);
                    _$setProp(_el$31, "height", 6);
                    _$setProp(_el$31, "flexShrink", 0);
                    _$setProp(_el$31, "flexDirection", "column");
                    _$setProp(_el$31, "onMouseOver", () => setHoveredKey(entry.image.key));
                    _$setProp(_el$31, "onMouseOut", () => setHoveredKey(current => current === entry.image.key ? undefined : current));
                    _$setProp(_el$31, "onMouseUp", event => {
                      if (event?.button !== 0) return;
                      event.stopPropagation?.();
                      moveTo(entry.index);
                    });
                    _$insert(_el$31, _$createComponent(Picture, {
                      context: ctx,
                      get messages() {
                        return t();
                      },
                      get uri() {
                        return entry.image.uri;
                      },
                      width: TILE_WIDTH,
                      height: TILE_IMAGE_HEIGHT,
                      fit: "cover"
                    }), _el$32);
                    _$setProp(_el$32, "wrapMode", "none");
                    _$setProp(_el$32, "truncate", true);
                    _$setProp(_el$32, "selectable", false);
                    _$setProp(_el$32, "height", 1);
                    _$insert(_el$32, () => t().tileLabel(entry.index, entry.image.origin));
                    _$effect(_p$ => {
                      var _v$19 = hovered() ? theme().background.raised.max : active() ? theme().background.raised.high : theme().background.raised.base,
                        _v$20 = hovered() || active() ? theme().text.base : theme().text.muted;
                      _v$19 !== _p$.e && (_p$.e = _$setProp(_el$31, "backgroundColor", _v$19, _p$.e));
                      _v$20 !== _p$.t && (_p$.t = _$setProp(_el$32, "fg", _v$20, _p$.t));
                      return _p$;
                    }, {
                      e: undefined,
                      t: undefined
                    });
                    return _el$31;
                  })();
                }
              }));
              return _el$30;
            })()
          }));
          _$effect(_$p => _$setProp(_el$25, "height", gridHeight(), _$p));
          return _el$25;
        })()];
      }
    }), _el$26);
    _$setProp(_el$26, "wrapMode", "none");
    _$setProp(_el$26, "truncate", true);
    _$setProp(_el$26, "selectable", false);
    _$setProp(_el$26, "height", 1);
    _$setProp(_el$26, "flexShrink", 0);
    _$insert(_el$26, (() => {
      var _c$ = _$memo(() => images().length > 0);
      return () => _c$() ? t().footerIdle : t().footerClose;
    })());
    _$effect(_p$ => {
      var _v$11 = docked() ? theme().background.raised.base : theme().background.base,
        _v$12 = docked() ? 1 : 0,
        _v$13 = theme().text.base,
        _v$14 = {
          fg: theme().text.muted
        },
        _v$15 = theme().text.faint,
        _v$16 = theme().text.faint;
      _v$11 !== _p$.e && (_p$.e = _$setProp(_el$12, "backgroundColor", _v$11, _p$.e));
      _v$12 !== _p$.t && (_p$.t = _$setProp(_el$13, "paddingTop", _v$12, _p$.t));
      _v$13 !== _p$.a && (_p$.a = _$setProp(_el$15, "fg", _v$13, _p$.a));
      _v$14 !== _p$.o && (_p$.o = _$setProp(_el$17, "style", _v$14, _p$.o));
      _v$15 !== _p$.i && (_p$.i = _$setProp(_el$19, "fg", _v$15, _p$.i));
      _v$16 !== _p$.n && (_p$.n = _$setProp(_el$26, "fg", _v$16, _p$.n));
      return _p$;
    }, {
      e: undefined,
      t: undefined,
      a: undefined,
      o: undefined,
      i: undefined,
      n: undefined
    });
    return _el$12;
  })();
}
export default Plugin.define({
  id: PLUGIN_ID,
  setup(context) {
    // Every member below is documented TUI plugin API. If a future OpenCode
    // removes one, the plugin disables itself instead of failing the TUI.
    if (typeof context?.ui?.slot !== "function" || typeof context?.ui?.panel?.open !== "function" || typeof context?.keymap?.layer !== "function" || typeof context?.data?.session?.message?.list !== "function") {
      return;
    }
    const messages = messagesFor(resolveLanguage(context.options));
    const [memory, updateMemory] = context.storage.memory("gallery-target", {
      initial: {
        nonce: 0
      }
    });
    context.ui.slot({
      append: "sidebar.content",
      render: input => _$createComponent(SidebarImages, {
        context: context,
        messages: messages,
        get sessionID() {
          return input.sessionID;
        },
        updateMemory: updateMemory
      })
    });
    context.ui.slot({
      append: "session.panel",
      render: panel => _$createComponent(Show, {
        get when() {
          return panel.name === PANEL_NAME;
        },
        get children() {
          return _$createComponent(GalleryPanel, {
            context: context,
            messages: messages,
            panel: panel,
            memory: memory
          });
        }
      })
    });
    context.keymap.layer(() => ({
      mode: "global",
      commands: [{
        id: "opencode-images.open",
        title: messages.openGalleryTitle,
        description: messages.openGalleryDescription,
        group: messages.galleryGroup,
        palette: true,
        slash: {
          name: "imagenes",
          aliases: ["images"]
        },
        run: () => {
          const route = context.ui.router.current?.();
          if (!route || route.type !== "session") {
            notify(context, messages.toastNoSession);
            return;
          }
          openGallery(context, updateMemory, messages, undefined);
        }
      }]
    }));
  }
});