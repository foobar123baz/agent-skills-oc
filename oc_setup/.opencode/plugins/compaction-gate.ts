import { Plugin } from "@opencode/plugin"
import fs from "node:fs"
import path from "node:path"
import { execFile } from "node:child_process"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

type Waiter = { pred: (ev: any) => boolean; resolve: (ev: any) => void; timer: any }
type Policy = "ask" | "always" | "never"
type FormAnswer = "yes" | "no" | "cancel"

const MARKER_RE = /^<!--\s*oc-gate:\s*([a-z0-9_-]+)(?:\s+agent=([a-z0-9_-]+))?\s*-->[ \t]*\r?\n?/im

function unwrap<T = any>(res: any): T {
  return res && typeof res === "object" && "data" in res && res.data !== undefined ? res.data : res
}

function parsePolicy(dir: string): Policy {
  try {
    const flowMd = fs.readFileSync(path.join(dir, ".opencode", "FLOW.md"), "utf8")
    let inSection = false
    for (const line of flowMd.split(/\r?\n/)) {
      if (/^##\s+Compaction\s*$/.test(line)) { inSection = true; continue }
      if (inSection && /^##\s/.test(line)) break
      const match = inSection ? line.match(/^\s*policy:\s*([a-zA-Z]+)/) : null
      const value = match?.[1]?.toLowerCase()
      if (value === "ask" || value === "always" || value === "never") return value
    }
  } catch {}
  try {
    const flow = JSON.parse(fs.readFileSync(path.join(dir, ".opencode", ".setup", "flow.json"), "utf8"))
    const value = String(flow?.compaction?.policy || "").toLowerCase()
    if (value === "ask" || value === "always" || value === "never") return value
  } catch {}
  return "ask"
}

type FormStrings = {
  title: string
  fieldTitle: string
  fieldDescriptionTarget: string
  fieldDescriptionNoTarget: string
  noLabel: string
  noDescription: string
  yesLabel: string
  yesDescription: string
}

const DEFAULT_FORM_STRINGS: FormStrings = {
  title: "Compact context before /{{cmd}}?",
  fieldTitle: "Compact the conversation before continuing?",
  fieldDescriptionTarget: "Compaction runs in the current agent (preserving prompt cache), then the session switches to {{target}}.",
  fieldDescriptionNoTarget: "Compaction runs in the current agent, preserving the prompt cache.",
  noLabel: "No — continue without compaction (default)",
  noDescription: "Continue without compacting the context (default)",
  yesLabel: "Yes — compact context",
  yesDescription: "Summarize history and continue with a warm cache",
}

function readFormLanguage(dir: string): string {
  try {
    const settings = JSON.parse(fs.readFileSync(path.join(dir, ".opencode", ".setup", "settings.json"), "utf8"))
    const custom = typeof settings.language === "string" ? settings.language.trim() : ""
    if (custom && !["prompt", "auto"].includes(custom.toLowerCase())) return custom
  } catch {}
  try {
    const state = JSON.parse(fs.readFileSync(path.join(dir, ".as_task", "language.json"), "utf8"))
    const saved = typeof state.language === "string" ? state.language.trim() : ""
    if (saved) return saved
  } catch {}
  return "English"
}

function isEnglish(language: string): boolean {
  const value = language.trim().toLowerCase()
  return value === "en" || value === "english" || value.startsWith("english ")
}

function fillTemplate(template: string, values: Record<string, string>): string {
  let result = template
  for (const [key, value] of Object.entries(values)) {
    result = result.split(`{{${key}}}`).join(value)
  }
  return result
}

function normalizeFormStrings(data: any): FormStrings | null {
  try {
    if (!data || typeof data !== "object") return null
    const result: any = {}
    for (const key of Object.keys(DEFAULT_FORM_STRINGS) as (keyof FormStrings)[]) {
      const value = data[key]
      if (typeof value !== "string" || !value.trim()) return null
      result[key] = value.replace(/\s+/g, " ").trim()
    }
    if (!result.title.includes("{{cmd}}")) return null
    if (!result.fieldDescriptionTarget.includes("{{target}}")) return null
    return result as FormStrings
  } catch {
    return null
  }
}

function parseStringMap(text: string): FormStrings | null {
  try {
    const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim()
    const start = cleaned.indexOf("{")
    const end = cleaned.lastIndexOf("}")
    if (start === -1 || end === -1 || end <= start) return null
    return normalizeFormStrings(JSON.parse(cleaned.slice(start, end + 1)))
  } catch {
    return null
  }
}

function localeCachePath(dir: string): string {
  return path.join(dir, ".opencode", ".setup", "compaction-forms.json")
}

function readLocaleCache(dir: string): Record<string, FormStrings> {
  try {
    const raw = JSON.parse(fs.readFileSync(localeCachePath(dir), "utf8"))
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
    const result: Record<string, FormStrings> = {}
    for (const [key, value] of Object.entries(raw)) {
      const normalized = normalizeFormStrings(value)
      if (normalized) result[key.trim().toLowerCase()] = normalized
    }
    return result
  } catch {
    return {}
  }
}

function writeLocaleCache(dir: string, entries: Record<string, FormStrings>): void {
  try {
    const target = localeCachePath(dir)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, JSON.stringify(entries, null, 2) + "\n")
  } catch (error) {
    console.error("[oc.compaction-gate] failed to persist locale cache:", error)
  }
}

async function apiCli(method: string, apiPath: string, dir: string, body?: any): Promise<any> {
  const args = ["api", method, apiPath, "-H", `x-opencode-directory: ${dir}`]
  if (body !== undefined) args.push("-d", JSON.stringify(body))
  const run = async (bin: string) => {
    const { stdout } = await execFileAsync(bin, args, { timeout: 15000, maxBuffer: 1024 * 1024 })
    const text = String(stdout).trim()
    return text ? JSON.parse(text) : null
  }
  const primary = process.env.OPENCODE_BIN || process.execPath || "opencode"
  try {
    return await run(primary)
  } catch (error) {
    if (primary !== "opencode") return run("opencode")
    throw error
  }
}

export default Plugin.define({
  id: "oc.compaction-gate",
  async setup(ctx) {
    const waiters = new Set<Waiter>()
    const controller = new AbortController()

    void (async () => {
      try {
        for await (const ev of ctx.event.subscribe({
          types: ["session.compaction.ended", "session.compaction.failed", "form.replied", "form.cancelled"],
          signal: controller.signal,
        })) {
          for (const waiter of [...waiters]) {
            if (waiter.pred(ev)) {
              clearTimeout(waiter.timer)
              waiters.delete(waiter)
              waiter.resolve(ev)
            }
          }
        }
      } catch (error) {
        if (!controller.signal.aborted) console.error("[oc.compaction-gate] event stream error:", error)
      }
    })()

    const waitEvent = (pred: (ev: any) => boolean, ms: number) => {
      let waiter: Waiter
      const promise = new Promise<any>((resolve) => {
        waiter = {
          pred,
          resolve,
          timer: setTimeout(() => { waiters.delete(waiter); resolve(null) }, ms),
        }
        waiters.add(waiter)
      })
      return { promise, cancel: () => { if (waiter) { clearTimeout(waiter.timer); waiters.delete(waiter) } } }
    }

    const projectDir = ctx.location.directory
    const formStringsCache = new Map<string, FormStrings>()
    const formStringsInflight = new Map<string, Promise<FormStrings>>()
    let localeCacheLoaded = false

    function loadLocaleCache(): void {
      if (localeCacheLoaded) return
      localeCacheLoaded = true
      for (const [key, value] of Object.entries(readLocaleCache(projectDir))) {
        if (!formStringsCache.has(key)) formStringsCache.set(key, value)
      }
    }

    function cacheLanguageKey(language: string): string {
      return language.trim().toLowerCase()
    }

    function saveLocaleEntry(key: string, strings: FormStrings): void {
      formStringsCache.set(key, strings)
      const entries = readLocaleCache(projectDir)
      entries[key] = strings
      writeLocaleCache(projectDir, entries)
    }

    async function localizeFormStrings(sessionID: string, language: string): Promise<FormStrings> {
      if (!language || isEnglish(language)) return DEFAULT_FORM_STRINGS
      const cacheKey = cacheLanguageKey(language)
      loadLocaleCache()
      const cached = formStringsCache.get(cacheKey)
      if (cached) return cached
      const pending = formStringsInflight.get(cacheKey)
      if (pending) return pending
      const task = (async () => {
        const generate = (ctx as any).experimental?.generate?.text || (ctx as any).generate?.text
        if (typeof generate !== "function") return DEFAULT_FORM_STRINGS
        try {
          const session: any = unwrap(await ctx.session.get({ sessionID }))
          const model = session?.model ? { providerID: session.model.providerID, id: session.model.id } : null
          if (!model?.providerID || !model?.id) return DEFAULT_FORM_STRINGS
          const prompt = `Translate the values of this JSON object into ${language} for an OpenCode TUI form. Keep the keys exactly as they are, keep the placeholders {{cmd}} and {{target}} exactly as they are, and return ONLY a valid JSON object with the same keys and translated string values. Do not explain anything.\n\n${JSON.stringify(DEFAULT_FORM_STRINGS)}`
          const response: any = await Promise.race([
            generate({ model, prompt }),
            new Promise((_, reject) => setTimeout(() => reject(new Error("translation timeout")), 8000)),
          ])
          const translated = parseStringMap(String(response?.text || ""))
          if (!translated) return DEFAULT_FORM_STRINGS
          saveLocaleEntry(cacheKey, translated)
          return translated
        } catch (error) {
          console.error("[oc.compaction-gate] form localization failed, using English:", error)
          return DEFAULT_FORM_STRINGS
        }
      })()
      formStringsInflight.set(cacheKey, task)
      try {
        return await task
      } finally {
        formStringsInflight.delete(cacheKey)
      }
    }

    async function askCompact(
      sessionID: string,
      dir: string,
      cmd: string,
      target: string | undefined,
      language: string,
    ): Promise<FormAnswer> {
      const strings = await localizeFormStrings(sessionID, language)
      const title = fillTemplate(strings.title, { cmd })
      const fieldTitle = strings.fieldTitle
      const fieldDescription = target
        ? fillTemplate(strings.fieldDescriptionTarget, { target })
        : strings.fieldDescriptionNoTarget
      const payload = {
        title,
        fields: [{
          key: "compact",
          type: "string",
          title: fieldTitle,
          description: fieldDescription,
          required: true,
          custom: false,
          default: "no",
          options: [
            {
              value: "no",
              label: strings.noLabel,
              description: strings.noDescription,
            },
            {
              value: "yes",
              label: strings.yesLabel,
              description: strings.yesDescription,
            },
          ],
        }],
      }

      let formID = ""
      try {
        const created = await apiCli("POST", `/api/session/${sessionID}/form`, dir, payload)
        formID = String(created?.data?.id || created?.id || "")
      } catch (error) {
        console.error("[oc.compaction-gate] failed to create form:", error)
        return "no"
      }
      if (!formID) return "no"

      const waiter = waitEvent((ev) => {
        const data = (ev as any).data
        return ((ev as any).type === "form.replied" || (ev as any).type === "form.cancelled")
          && data?.sessionID === sessionID && data?.id === formID
      }, 600000)
      try {
        const ev: any = await waiter.promise
        if (!ev) {
          try { await apiCli("DELETE", `/api/session/${sessionID}/form/${formID}`, dir) } catch {}
          return "cancel"
        }
        if (ev.type === "form.cancelled") return "cancel"
        return String(ev.data?.answer?.compact || "").toLowerCase() === "yes" ? "yes" : "no"
      } finally {
        waiter.cancel()
      }
    }

    async function compactNow(sessionID: string) {
      const waiter = waitEvent((ev) => {
        const type = (ev as any).type
        return (type === "session.compaction.ended" || type === "session.compaction.failed")
          && (ev as any).data?.sessionID === sessionID
      }, 300000)
      try {
        await ctx.session.compact({ sessionID })
        const ev: any = await waiter.promise
        if (!ev || ev.type === "session.compaction.failed") {
          console.error("[oc.compaction-gate] compaction did not complete cleanly for", sessionID)
        }
      } catch (error) {
        console.error("[oc.compaction-gate] compaction failed for", sessionID, error)
      } finally {
        waiter.cancel()
      }
    }

    async function switchTarget(sessionID: string, target: string) {
      try {
        const session: any = unwrap(await ctx.session.get({ sessionID }))
        const info: any = unwrap(await ctx.agent.get({ agentID: target }))
        const model = info?.model
        const current = session?.model
        const modelDiff = model && (!current
          || current.id !== model.id
          || current.providerID !== model.providerID
          || (current.variant || undefined) !== (model.variant || undefined))
        if (session?.agent !== target) await ctx.session.switchAgent({ sessionID, agent: target })
        if (modelDiff) await ctx.session.switchModel({ sessionID, model })
      } catch (error) {
        console.error("[oc.compaction-gate] failed to switch agent to", target, error)
      }
    }

    await ctx.session.hook("context", (event: any) => {
      try {
        const language = readFormLanguage(projectDir)
        if (!language || isEnglish(language)) return
        const cacheKey = cacheLanguageKey(language)
        loadLocaleCache()
        if (formStringsCache.has(cacheKey) || formStringsInflight.has(cacheKey)) return
        void (async () => {
          try {
            const session: any = unwrap(await ctx.session.get({ sessionID: event.sessionID }))
            if (session?.parentID) return
            await localizeFormStrings(event.sessionID, language)
          } catch (error) {
            console.error("[oc.compaction-gate] locale prewarm failed:", error)
          }
        })()
      } catch (error) {
        console.error("[oc.compaction-gate] locale prewarm check failed:", error)
      }
    })

    await ctx.session.hook("prompt", async (event: any) => {
      const text: string = event.prompt?.text || ""
      const marker = text.match(MARKER_RE)
      if (!marker) return
      const cmd = marker[1]
      const target = marker[2]
      const sessionID: string = event.sessionID
      const dir = ctx.location.directory
      event.prompt.text = text.replace(MARKER_RE, "")

      if (/^\s*SETUP_STATUS:\s*not_configured\b/.test(event.prompt.text)) return

      try {
        const session: any = unwrap(await ctx.session.get({ sessionID }))
        const sessionDir = session?.location?.directory || dir
        const msgs: any[] = unwrap(await ctx.session.context({ sessionID })) || []
        let lastCompaction = 0
        let lastConversation = 0
        let hasHistory = false
        for (const msg of msgs) {
          const created = Number(msg?.time?.created || 0)
          const completed = Number(msg?.time?.completed || created)
          if (msg?.type === "compaction" && msg?.status === "completed") lastCompaction = Math.max(lastCompaction, created)
          if (msg?.type === "user" || msg?.type === "assistant") {
            hasHistory = true
            lastConversation = Math.max(lastConversation, completed)
          }
        }
        const justManuallyCompacted = lastCompaction > 0 && lastCompaction > lastConversation
        const policy = parsePolicy(dir)
        let shouldCompact = false
        if (!justManuallyCompacted && hasHistory) {
          if (policy === "always") shouldCompact = true
          else if (policy === "ask") {
            const answer = await askCompact(sessionID, sessionDir, cmd, target, readFormLanguage(dir))
            if (answer === "cancel") throw new Error("Compaction prompt cancelled")
            shouldCompact = answer === "yes"
          }
        }
        if (shouldCompact) await compactNow(sessionID)
        if (target) await switchTarget(sessionID, target)
      } catch (error) {
        console.error("[oc.compaction-gate] gate failed:", error)
        throw error
      }
    })

    return () => controller.abort()
  },
})
