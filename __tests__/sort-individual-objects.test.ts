import { describe, expect, test } from "@jest/globals";

import { hasZeroEnergyTotal, sortIndividualObjects } from "../src/utils/sort-individual-objects";
import type { IndividualObject } from "../src/states/raw/individual/get-individual-object";

const device = (entity: string, state: number | null, name = entity): IndividualObject => ({ entity, state, name }) as IndividualObject;

const names = (objs: IndividualObject[]) => objs.map((obj) => obj.name);

describe("sortIndividualObjects", () => {
  const ac = device("sensor.ac_power", 0, "AC");
  const dryer = device("sensor.dryer_power", 0, "Dryer");
  const cylinder = device("sensor.cylinder_power", 1500, "Cylinder");
  const tv = device("sensor.tv_power", 120, "TV");
  const devices = [tv, cylinder, dryer, ac];

  test("value mode ranks by live power", () => {
    expect(names(sortIndividualObjects(devices, "value"))).toEqual(["Cylinder", "TV", "AC", "Dryer"]);
  });

  test("energy mode ranks by period total, idle devices included", () => {
    const energy: Record<string, number> = {
      "sensor.ac_power": 1110,
      "sensor.dryer_power": 700,
      "sensor.cylinder_power": 1850,
      "sensor.tv_power": 263,
    };
    expect(names(sortIndividualObjects(devices, "value", (obj) => energy[obj.entity] ?? null))).toEqual(["Cylinder", "AC", "Dryer", "TV"]);
  });

  test("devices without a period total sink below the ones that have one", () => {
    const energy: Record<string, number> = { "sensor.tv_power": 263 };
    expect(names(sortIndividualObjects(devices, "value", (obj) => energy[obj.entity] ?? null))).toEqual(["TV", "Cylinder", "AC", "Dryer"]);
  });

  test("no totals yet falls back to live power", () => {
    expect(names(sortIndividualObjects(devices, "value", () => null))).toEqual(["Cylinder", "TV", "AC", "Dryer"]);
  });

  test("name modes ignore period totals", () => {
    expect(names(sortIndividualObjects(devices, "name", () => 999))).toEqual(["AC", "Cylinder", "Dryer", "TV"]);
  });
});

describe("hasZeroEnergyTotal", () => {
  const oven = device("sensor.oven_power", 0, "Oven");

  test("hiding zero totals is opt-in: off by default", () => {
    expect(hasZeroEnergyTotal(oven, () => 0)).toBe(false);
    expect(hasZeroEnergyTotal(oven, () => 0, false)).toBe(false);
  });

  test("a confirmed zero total is hidden when opted in", () => {
    expect(hasZeroEnergyTotal(oven, () => 0, true)).toBe(true);
  });

  test("totals that round to 0.0 kWh at one decimal are hidden", () => {
    expect(hasZeroEnergyTotal(oven, () => 0.04, true)).toBe(true);
    expect(hasZeroEnergyTotal(oven, () => -0.04, true)).toBe(true);
  });

  test("totals that display as 0.1 kWh or more stay visible", () => {
    expect(hasZeroEnergyTotal(oven, () => 0.05, true)).toBe(false);
    expect(hasZeroEnergyTotal(oven, () => 0.1, true)).toBe(false);
    expect(hasZeroEnergyTotal(oven, () => 2.7, true)).toBe(false);
  });

  test("an unknown total is not a confirmed zero", () => {
    expect(hasZeroEnergyTotal(oven, () => null, true)).toBe(false);
  });

  test("explicit display_zero keeps a zero total visible", () => {
    const shown = { ...oven, field: { display_zero: true } } as IndividualObject;
    expect(hasZeroEnergyTotal(shown, () => 0, true)).toBe(false);
  });
});
