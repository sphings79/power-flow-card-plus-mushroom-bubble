import { describe, expect, test, beforeEach } from "@jest/globals";

import localize, { resolveLanguage, setLanguage, translateEnglishText, translateSchema } from "../src/localize/localize";

describe("language selection", () => {
  beforeEach(() => setLanguage(undefined));

  test("maps Home Assistant codes to language files", () => {
    expect(resolveLanguage("de")).toBe("de");
    expect(resolveLanguage("de-AT")).toBe("de");
    expect(resolveLanguage("pt-BR")).toBe("pt_BR");
    expect(resolveLanguage("da")).toBe("dk");
    expect(resolveLanguage("uk")).toBe("ua");
    expect(resolveLanguage("xx")).toBeUndefined();
    expect(resolveLanguage(undefined)).toBeUndefined();
  });

  test("follows the language of Home Assistant and falls back to English", () => {
    setLanguage("de");
    expect(localize("editor.invert_state")).not.toBe(localize("editor.nonexistent_key"));
    expect(localize("card.label.charged")).toBe("geladen");
    setLanguage("xx");
    expect(localize("card.label.charged")).toBe("charged");
    setLanguage("en");
    expect(localize("card.label.charged")).toBe("charged");
  });

  test("a language that lacks a key falls back to English for that key", () => {
    setLanguage("fr");
    expect(localize("card.label.charged")).toBe("charged");
  });
});

describe("English schema texts", () => {
  beforeEach(() => setLanguage(undefined));

  test("option labels are translated and unknown texts are left alone", () => {
    setLanguage("de");
    expect(translateEnglishText("Above the diagram")).toBe("Über dem Diagramm");
    expect(translateEnglishText("Something custom")).toBe("Something custom");
  });

  test("translateSchema translates labels, titles and options without changing the original", () => {
    const schema = [
      { name: "a", label: "Above the diagram", selector: { select: { options: [{ value: "top", label: "Below the diagram" }] } } },
      { type: "expandable", title: "Yesterday", schema: [{ name: "b", label: "Untranslated text" }] },
    ];
    setLanguage("de");
    const result = translateSchema(schema) as any;
    expect(result[0].label).toBe("Über dem Diagramm");
    expect(result[0].selector.select.options[0].label).toBe("Unter dem Diagramm");
    expect(result[1].title).toBe("Gestern");
    expect(result[1].schema[0].label).toBe("Untranslated text");
    expect(schema[0].label).toBe("Above the diagram");
    // cached per language, rebuilt when the language changes
    expect(translateSchema(schema)).toBe(result);
    setLanguage("en");
    expect((translateSchema(schema) as any)[0].label).toBe("Above the diagram");
  });
});
