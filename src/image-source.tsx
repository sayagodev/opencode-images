import { createEffect, createSignal, on, onCleanup } from "solid-js"

/** The subset of the OpenCode client needed to read `media:<hash>` refs. */
export interface MediaReader {
  experimental?: {
    media?: {
      get?: (input: { hash: string }) => Promise<Uint8Array>
    }
  }
}

const MEDIA_REF = /^media:([0-9a-f]{64})$/
const bytes = new Map<string, Uint8Array>()
const inflight = new Map<string, Promise<Uint8Array>>()

export function mediaHash(uri: string): string | undefined {
  return MEDIA_REF.exec(uri)?.[1]
}

function readMedia(client: MediaReader | undefined, hash: string): Promise<Uint8Array> {
  const cached = bytes.get(hash)
  if (cached) return Promise.resolve(cached)
  const get = client?.experimental?.media?.get
  if (typeof get !== "function") return Promise.reject(new Error("media API unavailable"))
  const pending =
    inflight.get(hash) ??
    Promise.resolve()
      .then(() => get({ hash }))
      .then((value) => {
        bytes.set(hash, value)
        return value
      })
      .finally(() => inflight.delete(hash))
  inflight.set(hash, pending)
  return pending
}

/**
 * Resolves both inline `data:` URIs (passed straight to `<image>`) and stored
 * `media:<hash>` refs (read once from the connected server, then cached).
 */
export function createImageSource(client: MediaReader | undefined, uri: () => string) {
  const [data, setData] = createSignal<Uint8Array | undefined>(undefined)
  const [failed, setFailed] = createSignal(false)

  createEffect(
    on(uri, (current) => {
      setFailed(false)
      const hash = mediaHash(current)
      if (!hash) {
        setData(undefined)
        return
      }
      const cached = bytes.get(hash)
      setData(cached)
      if (cached) return
      let active = true
      onCleanup(() => {
        active = false
      })
      readMedia(client, hash).then(
        (value) => {
          if (active) setData(value)
        },
        () => {
          if (active) setFailed(true)
        },
      )
    }),
  )

  return {
    source: (): string | Uint8Array | undefined => {
      const current = uri()
      return mediaHash(current) ? data() : current
    },
    failed,
    onError: () => setFailed(true),
  }
}
