import { Plugin } from "@opencode/plugin"
import fs from "node:fs"
import path from "node:path"

type LanguageSettings = { mode: "prompt" } | { mode: "custom"; language: string }

function unwrap<T = any>(res: any): T {
  return res && typeof res === "object" && "data" in res && res.data !== undefined ? res.data : res
}

function readSettings(dir: string): LanguageSettings | null {
  try {
    const settings = JSON.parse(fs.readFileSync(path.join(dir, ".opencode", ".setup", "settings.json"), "utf8"))
    const value = typeof settings.language === "string" ? settings.language.trim() : ""
    if (!value || value.toLowerCase() === "prompt" || value.toLowerCase() === "auto") return { mode: "prompt" }
    return { mode: "custom", language: value }
  } catch {
    return null
  }
}

function statePath(dir: string): string {
  return path.join(dir, ".as_task", "language.json")
}

function readSavedLanguage(dir: string): string {
  try {
    const data = JSON.parse(fs.readFileSync(statePath(dir), "utf8"))
    return typeof data.language === "string" ? data.language.replace(/\s+/g, " ").trim() : ""
  } catch {
    return ""
  }
}

function writeSavedLanguage(dir: string, language: string): void {
  const target = statePath(dir)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, JSON.stringify({ language, updated_at: new Date().toISOString() }, null, 2) + "\n")
}

function cleanLanguage(value: unknown): string {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, 80)
}

export default Plugin.define({
  id: "oc.language-state",
  async setup(ctx) {
    const dir = ctx.location.directory

    await ctx.tool.transform((editor) => {
      editor.add({
        name: "set_language",
        description: "Save the response language recognized from the current user message or real command arguments into .as_task/language.json (prompt mode only). MANDATORY whenever the current language differs from the saved/injected language or when no language is saved yet — including when the user explicitly asks to answer in another language. Pass the language name, e.g. \"Русский\" or \"English\". In Code Mode call via execute: return await tools.set_language({ language: \"<language name>\" }).",
        input: {
          type: "object",
          properties: {
            language: {
              type: "string",
              description: "Detected language name, e.g. Русский, English",
            },
          },
          required: ["language"],
          additionalProperties: false,
        },
        execute: async (input: any, context: any) => {
          const language = cleanLanguage(input?.language)
          if (!language) return { content: "language is required" }
          try {
            const session: any = unwrap(await ctx.session.get({ sessionID: context?.sessionID }))
            if (session?.parentID) return { content: "Subagent sessions do not update language state." }
          } catch {}
          const settings = readSettings(dir)
          if (!settings) return { content: "Language settings are not configured; language state was not saved." }
          if (settings.mode === "custom") {
            return { content: `Fixed language mode is active (${settings.language}); language state was not changed.` }
          }
          try {
            writeSavedLanguage(dir, language)
            return { content: `Saved response language: ${language}` }
          } catch (error) {
            return { content: `Failed to save language state: ${String(error)}` }
          }
        },
      })
    })

    await ctx.session.hook("context", async (event: any) => {
      try {
        const settings = readSettings(dir)
        if (!settings) return
        let session: any = null
        try {
          session = unwrap(await ctx.session.get({ sessionID: event.sessionID }))
        } catch {}
        if (session?.parentID) return
        if (settings.mode === "custom") {
          event.system.push({
            type: "text",
            text: `Response language (fixed in .opencode/.setup/settings.json): ${settings.language}. Reply in this language.`,
          })
          return
        }
        const saved = readSavedLanguage(dir)
        const language = saved || "English"
        const prefix = saved
          ? `Prompt-mode response language state: "${saved}".`
          : "No saved prompt-mode language state yet; default response language: English."
        event.system.push({
          type: "text",
          text: `${prefix} Use ${language} when the current user message or real command arguments contain no language (for example a prompt-less command like /spec or /plan). Do not treat the English command template itself as a language switch. If the current user message or real command arguments are in a different language than ${language} — including an explicit request like \"answer in English/Russian\" — you MUST call the set_language tool before replying/continuing: in Code Mode call it via the execute tool with code: return await tools.set_language({ language: \"<language name>\" }). Then reply in that language.`,
        })
      } catch (error) {
        console.error("[oc.language-state] context hook failed:", error)
      }
    })
  },
})
