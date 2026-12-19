import { describe, expect, test } from "@jest/globals";
import { cellVoltageDeltaMv, getBatterySubs, getSolarSubs, getVoltage } from "../src/states/raw/subs";

const state = (value: string, attributes: Record<string, unknown> = {}) => ({ state: value, attributes });

const hass = {
  states: {
    "sensor.roof": state("1200", { unit_of_measurement: "W" }),
    "sensor.roof_pv1": state("700", { unit_of_measurement: "W" }),
    "sensor.roof_pv2": state("500", { unit_of_measurement: "W" }),
    "sensor.bat": state("-300", { unit_of_measurement: "W" }),
    "sensor.pack1_soc": state("64"),
    "sensor.pack1_min": state("3.312", { unit_of_measurement: "V" }),
    "sensor.pack1_max": state("3.340", { unit_of_measurement: "V" }),
    "sensor.pack2_min": state("3300", { unit_of_measurement: "mV" }),
    "sensor.pack2_max": state("3330", { unit_of_measurement: "mV" }),
    "sensor.pack1_cycles": state("87"),
    "sensor.huawei_pack_soc": state("55"),
  },
} as any;

describe("cellVoltageDeltaMv", () => {
  test("returns max minus min in millivolts", () => {
    expect(cellVoltageDeltaMv(3.312, 3.34)).toBe(28);
  });

  test("is null unless both values are known", () => {
    expect(cellVoltageDeltaMv(null, 3.34)).toBeNull();
    expect(cellVoltageDeltaMv(3.312, null)).toBeNull();
  });
});

describe("getVoltage", () => {
  test("reads volts as they are", () => {
    expect(getVoltage(hass, "sensor.pack1_min")).toBeCloseTo(3.312);
  });

  test("converts millivolts to volts", () => {
    expect(getVoltage(hass, "sensor.pack2_min")).toBeCloseTo(3.3);
  });
});

describe("getSolarSubs strings", () => {
  test("lists the configured strings as children, skipping unknown entities", () => {
    const config = {
      entities: {
        solar: {
          sources: [
            {
              entity: "sensor.roof",
              strings: [{ entity: "sensor.roof_pv1", name: "PV1" }, { entity: "sensor.roof_pv2" }, { entity: "sensor.missing" }],
            },
          ],
        },
      },
    } as any;
    const [roof] = getSolarSubs(hass, config);
    expect(roof.state).toBe(1200);
    expect(roof.children?.map((c) => [c.name, c.state])).toEqual([
      ["PV1", 700],
      ["sensor.roof_pv2", 500],
    ]);
  });

  test("has no children without strings", () => {
    const config = { entities: { solar: { sources: [{ entity: "sensor.roof" }] } } } as any;
    expect(getSolarSubs(hass, config)[0].children).toEqual([]);
  });
});

describe("getBatterySubs packs", () => {
  const config = {
    entities: {
      battery: {
        batteries: [
          {
            entity: "sensor.bat",
            packs: [
              { soc: "sensor.pack1_soc", voltage_min: "sensor.pack1_min", voltage_max: "sensor.pack1_max", cycles: "sensor.pack1_cycles" },
              { name: "Mixed", voltage_min: "sensor.pack2_min", voltage_max: "sensor.pack2_max" },
              { name: "Huawei", soc: "sensor.huawei_pack_soc" },
            ],
          },
        ],
      },
    },
  } as any;

  test("fills soc, voltages, delta and cycles", () => {
    const [pack] = getBatterySubs(hass, config)[0].children!;
    expect(pack.name).toBe("Pack 1");
    expect(pack.soc).toBe(64);
    expect(pack.voltageMin).toBeCloseTo(3.312);
    expect(pack.voltageMax).toBeCloseTo(3.34);
    expect(pack.deltaMv).toBe(28);
    expect(pack.cycles).toBe(87);
  });

  test("accepts millivolt entities", () => {
    const pack = getBatterySubs(hass, config)[0].children![1];
    expect(pack.deltaMv).toBe(30);
  });

  test("leaves voltages and delta empty when a pack has none", () => {
    const pack = getBatterySubs(hass, config)[0].children![2];
    expect(pack.soc).toBe(55);
    expect(pack.voltageMin).toBeNull();
    expect(pack.deltaMv).toBeNull();
    expect(pack.cycles).toBeNull();
  });
});
