import * as ca from "./languages/ca.json";
import * as cs from "./languages/cs.json";
import * as en from "./languages/en.json";
import * as de from "./languages/de.json";
import * as dk from "./languages/dk.json";
import * as pt from "./languages/pt-PT.json";
import * as ptBR from "./languages/pt-BR.json";
import * as es from "./languages/es.json";
import * as nl from "./languages/nl.json";
import * as it from "./languages/it.json";
import * as fr from "./languages/fr.json";
import * as ru from "./languages/ru.json";
import * as fi from "./languages/fi.json";
import * as pl from "./languages/pl.json";
import * as sk from "./languages/sk.json";
import * as sv from "./languages/sv.json";
import * as hi from "./languages/hi-IN.json";
import * as ua from "./languages/ua.json";

const languages: Record<string, unknown> = {
  ca,
  cs,
  en,
  de,
  dk,
  pt,
  pt_BR: ptBR,
  es,
  nl,
  it,
  fr,
  ru,
  fi,
  pl,
  sk,
  sv,
  hi,
  ua,
};

const defaultLang = "en";

/** Home Assistant language codes that differ from the names of our language files. */
const LANGUAGE_ALIASES: Record<string, string> = {
  da: "dk",
  uk: "ua",
  pt_br: "pt_BR",
  pt_pt: "pt",
  hi_in: "hi",
};

/** The language Home Assistant reports for the current user; set by the card and the editor. */
let activeLanguage: string | undefined;

/** Maps a Home Assistant language code ("de", "de-AT", "pt-BR", "da", ...) to one of our language files. */
export function resolveLanguage(code?: string | null): string | undefined {
  if (!code) return undefined;
  const normalized = String(code).replace(/['"]+/g, "").trim().replace("-", "_");
  if (!normalized) return undefined;
  const byLowerCase = Object.fromEntries(Object.keys(languages).map((key) => [key.toLowerCase(), key]));
  const lower = normalized.toLowerCase();
  const base = lower.split("_")[0];
  return byLowerCase[lower] ?? LANGUAGE_ALIASES[lower] ?? byLowerCase[base] ?? LANGUAGE_ALIASES[base];
}

/**
 * Follows the language of Home Assistant. Without one (or with a language we have no
 * file for) the texts fall back to English, key by key.
 */
export function setLanguage(code?: string | null): void {
  activeLanguage = resolveLanguage(code);
}

function storedLanguage(): string | undefined {
  try {
    return resolveLanguage(localStorage.getItem("selectedLanguage"));
  } catch {
    return undefined;
  }
}

function currentLanguage(): string {
  return activeLanguage ?? storedLanguage() ?? defaultLang;
}

function getTranslatedString(key: string, lang: string): string | undefined {
  try {
    return key.split(".").reduce((o, i) => (o as Record<string, unknown>)[i], languages[lang]) as string;
  } catch {
    return undefined;
  }
}

export function setupCustomlocalize(key: string) {
  let translated = getTranslatedString(key, currentLanguage());
  if (!translated) translated = getTranslatedString(key, defaultLang);
  return translated ?? key;
}

/** English text of every editor string, to its key. Built once, on first use. */
let englishToKey: Map<string, string> | undefined;

function englishKeys(): Map<string, string> {
  if (englishToKey) return englishToKey;
  englishToKey = new Map();
  const editor = (en as unknown as { editor?: Record<string, unknown> }).editor ?? {};
  Object.entries(editor).forEach(([key, value]) => {
    if (typeof value === "string" && !englishToKey!.has(value)) englishToKey!.set(value, `editor.${key}`);
  });
  return englishToKey;
}

/**
 * Translates a text that was written in English into the current language. The editor
 * schemas are built once when the card loads, before Home Assistant has told us its
 * language, so their texts are English; this maps them back to their keys and looks them
 * up again. Texts without a key are returned unchanged.
 */
export function translateEnglishText(text: string): string {
  const key = englishKeys().get(text);
  return key ? setupCustomlocalize(key) : text;
}

const TEXT_FIELDS = new Set(["label", "title", "header"]);
const translatedSchemas = new WeakMap<object, { language: string; result: unknown }>();

/** Returns a copy of an editor form schema whose labels, titles and option labels follow the current language. */
export function translateSchema<T>(schema: T): T {
  if (!schema || typeof schema !== "object") return schema;
  const language = currentLanguage();
  const cached = translatedSchemas.get(schema as object);
  if (cached && cached.language === language) return cached.result as T;

  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === "object") {
      return Object.fromEntries(
        Object.entries(node as Record<string, unknown>).map(([key, value]) => [
          key,
          TEXT_FIELDS.has(key) && typeof value === "string" ? translateEnglishText(value) : walk(value),
        ])
      );
    }
    return node;
  };

  const result = walk(schema) as T;
  translatedSchemas.set(schema as object, { language, result });
  return result;
}

export default setupCustomlocalize;
