const MEDIA_REF = /^media:[0-9a-f]{64}$/;

/**
 * Mirrors the URIs OpenCode's own transcript previews accept: inline image
 * payloads and stored `media:<hash>` refs. Emptied payloads are skipped.
 */
export function isSupportedImageUri(uri) {
  if (typeof uri !== "string" || uri.length === 0) return false;
  if (MEDIA_REF.test(uri)) return true;
  return uri.startsWith("data:image/") && !uri.endsWith(",");
}
function text(value) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}
function basename(value) {
  if (!value) return undefined;
  const parts = value.replace(/[\\/]+$/, "").split(/[\\/]/);
  return parts[parts.length - 1] || value;
}
export function shorten(value, limit = 90) {
  const single = value.replace(/\s+/g, " ").trim();
  return single.length > limit ? `${single.slice(0, limit - 1)}…` : single;
}
function summarizeToolInput(tool, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return undefined;
  const record = input;
  if (tool === "read") return basename(text(record.path) ?? text(record.filePath) ?? text(record.file));
  for (const key of ["reason", "description", "title", "window", "target", "url", "query", "path", "file", "command"]) {
    const value = text(record[key]);
    if (value) return shorten(value);
  }
  return undefined;
}
export function imageDisplayName(image, fallback = "image") {
  if (image.name) {
    const base = basename(image.name);
    if (base) return base;
  }
  return image.origin === "user" ? fallback : image.tool ?? fallback;
}

/**
 * Extracts every visible image in session order: user message attachments and
 * image files returned by tool calls (screenshots, image reads, etc.).
 * Reads only the documented `SessionMessageInfo` shape and stays defensive
 * against missing or future fields.
 */
export function collectSessionImages(messages) {
  if (!Array.isArray(messages)) return [];
  const result = [];
  for (const entry of messages) {
    if (!entry || typeof entry !== "object") continue;
    const message = entry;
    const messageID = text(message.id) ?? "message";
    const created = typeof message.time?.created === "number" ? message.time.created : 0;
    if (message.type === "user") {
      const files = Array.isArray(message.files) ? message.files : [];
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        if (!file || typeof file !== "object") continue;
        const mime = text(file.mime) ?? "";
        if (!mime.startsWith("image/")) continue;
        const uri = text(file.uri) ?? (text(file.data) ? `data:${mime};base64,${file.data}` : undefined);
        if (!isSupportedImageUri(uri)) continue;
        result.push({
          key: `${messageID}:user:${index}`,
          uri,
          mime,
          name: text(file.name) ?? text(file.mention?.text) ?? undefined,
          origin: "user",
          created
        });
      }
      continue;
    }
    if (message.type !== "assistant") continue;
    const content = Array.isArray(message.content) ? message.content : [];
    for (let partIndex = 0; partIndex < content.length; partIndex++) {
      const part = content[partIndex];
      if (!part || typeof part !== "object" || part.type !== "tool") continue;
      const state = part.state && typeof part.state === "object" ? part.state : {};
      const items = Array.isArray(state.content) ? state.content : [];
      if (items.length === 0) continue;
      const tool = text(part.name) ?? "tool";
      const detail = summarizeToolInput(tool, state.input);
      const partID = text(part.id) ?? String(partIndex);
      const at = (typeof part.time?.completed === "number" ? part.time.completed : undefined) ?? (typeof part.time?.ran === "number" ? part.time.ran : undefined) ?? (typeof part.time?.created === "number" ? part.time.created : undefined) ?? created;
      for (let index = 0; index < items.length; index++) {
        const item = items[index];
        if (!item || typeof item !== "object" || item.type !== "file") continue;
        const mime = text(item.mime) ?? "";
        if (!mime.startsWith("image/")) continue;
        const uri = item.uri;
        if (!isSupportedImageUri(uri)) continue;
        result.push({
          key: `${messageID}:tool:${partID}:${index}`,
          uri,
          mime,
          name: text(item.name) ?? undefined,
          origin: "agent",
          tool,
          detail,
          created: at
        });
      }
    }
  }
  return result;
}
export function countOrigins(images) {
  let you = 0;
  let agent = 0;
  for (const image of images) {
    if (image.origin === "user") you += 1;else agent += 1;
  }
  return {
    total: images.length,
    you,
    agent
  };
}
export function formatClock(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const date = new Date(ms);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")}`;
}