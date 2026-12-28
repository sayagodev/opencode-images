// Compiles src/*.tsx into plain ESM in dist/ with Solid's JSX transform.
// OpenCode 2.3.0 does not JSX-transform files inside node_modules, so the
// published package ships compiled output while local plugin directories can
// keep loading src directly.
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const src = path.join(root, "src")
const dist = path.join(root, "dist")

const solidRoot = path.dirname(fileURLToPath(import.meta.resolve("@opentui/solid")))
const { transformSolidSource } = await import(
  pathToFileURL(path.join(solidRoot, "scripts", "solid-transform.js")).href
)

await rm(dist, { recursive: true, force: true })
await mkdir(dist, { recursive: true })

const entries = (await readdir(src)).filter((name) => /\.[jt]sx?$/.test(name)).sort()
for (const name of entries) {
  const file = path.join(src, name)
  const code = await readFile(file, "utf8")
  // No resolvePath: keep `@opentui/solid`, `solid-js` and `@opencode/plugin/tui`
  // as written so the host's runtime plugin support rewrites them per version.
  let output = await transformSolidSource(code, { filename: file, moduleName: "@opentui/solid" })
  output = output.replace(/(from\s+["'])(\.\.?\/[^"']+)(["'])/g, (full, prefix, specifier, suffix) =>
    specifier.endsWith(".js") ? full : `${prefix}${specifier}.js${suffix}`,
  )
  const target = path.join(dist, name.replace(/\.[jt]sx?$/, ".js"))
  await writeFile(target, output)
  console.log(`built ${path.relative(root, target)}`)
}
