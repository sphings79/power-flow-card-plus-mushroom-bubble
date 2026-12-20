import { beforeAll, describe, expect, test } from "@jest/globals";
import { readFileSync } from "fs";
import { join } from "path";

import { getIndividualObject } from "../src/states/raw/individual/get-individual-object";

type SchemaEntry = { name?: string; default?: unknown; schema?: readonly SchemaEntry[] };

const flattenSchema = (entries: readonly SchemaEntry[]): SchemaEntry[] =>
  entries.flatMap((entry) => (entry.schema ? [entry, ...flattenSchema(entry.schema)] : [entry]));

describe("individual device editor defaults", () => {
  let fields: SchemaEntry[] = [];
  const fieldByName = (name: string) => fields.find((entry) => entry.name === name);

  beforeAll(async () => {
    // Provide a minimal localStorage stub before loading editor schemas that call localize() at import time.
    (globalThis as any).localStorage = {
      getItem: () => "en",
      setItem: () => {},
      removeItem: () => {},
    };
    const { individualSchema } = await import("../src/ui-editor/schema/individual");
    fields = flattenSchema(individualSchema as readonly SchemaEntry[]);
  });

  test("display_zero and color_value do not default to true in the editor schema", () => {
    expect(fieldByName("display_zero")?.default).not.toBe(true);
    expect(fieldByName("color_value")?.default).not.toBe(true);
  });

  test("fields that default to true at runtime keep default: true in the editor schema", () => {
    expect(fieldByName("color_icon")?.default).toBe(true);
    expect(fieldByName("display_zero_state")?.default).toBe(true);
    expect(fieldByName("unit_white_space")?.default).toBe(true);
  });

  test("getIndividualObject hides a 0 W device unless display_zero is true", () => {
    const hass = {
      states: {
        "sensor.ev_power": {
          state: "0",
          attributes: { unit_of_measurement: "kW" },
        },
        "sensor.homelab_power": {
          state: "305",
          attributes: { unit_of_measurement: "W" },
        },
      },
    } as any;

    const omitted = getIndividualObject(hass, { entity: "sensor.ev_power" });
    expect(omitted.displayZero).toBe(false);
    expect(omitted.has).toBe(false);

    const enabled = getIndividualObject(hass, { entity: "sensor.ev_power", display_zero: true });
    expect(enabled.displayZero).toBe(true);
    expect(enabled.has).toBe(true);

    const active = getIndividualObject(hass, { entity: "sensor.homelab_power" });
    expect(active.has).toBe(true);
    expect(active.state).toBe(305);
  });
});

describe("ui-editor individual config-changed forwarding", () => {
  const source = readFileSync(join(__dirname, "../src/ui-editor/ui-editor.ts"), "utf-8");

  test("individual devices editor uses _configChanged rather than ha-form _valueChanged", () => {
    expect(source).toContain("@config-changed=${this._configChanged}");
    expect(source).not.toContain("@config-changed=${this._valueChanged}");
  });
});
