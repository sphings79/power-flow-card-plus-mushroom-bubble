import { describe, expect, test } from "@jest/globals";

import { hasInEnergyMode, sortIndividualObjects } from "../src/utils/sort-individual-objects";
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

describe("hasInEnergyMode", () => {
  const oven = { ...device("sensor.oven_power", 0, "Oven"), has: false } as IndividualObject;

  test("an idle device with a period total is shown", () => {
    expect(hasInEnergyMode(oven, () => 2.7)).toBe(true);
    expect(hasInEnergyMode(oven, () => 0.05)).toBe(true);
  });

  test("a total that rounds to 0.0 kWh is hidden, even while drawing power", () => {
    expect(hasInEnergyMode({ ...oven, has: true }, () => 0.04)).toBe(false);
    expect(hasInEnergyMode(oven, () => -0.04)).toBe(false);
  });

  test("an unknown total keeps the live power rule", () => {
    expect(hasInEnergyMode(oven, () => null)).toBe(false);
    expect(hasInEnergyMode({ ...oven, has: true }, () => null)).toBe(true);
  });

  test("display_zero keeps a zero total visible", () => {
    expect(hasInEnergyMode({ ...oven, field: { display_zero: true } } as IndividualObject, () => 0)).toBe(true);
  });

  test("a row without entity stays out", () => {
    expect(hasInEnergyMode({ ...oven, entity: "" } as IndividualObject, () => 5)).toBe(false);
  });
});
