import { describe, expect, test } from "@jest/globals";
import { readFileSync } from "fs";
import { join } from "path";

import { allDynamicStyles } from "../src/style/all";

describe("mushroom/bubble circle shape colours", () => {
  const styleSource = readFileSync(join(__dirname, "../src/style.ts"), "utf-8");

  test("no circle --pfcp-shape rule follows an --icon- variable", () => {
    const shapeLines = styleSource.match(/--pfcp-shape:\s*[^;]+;/g) ?? [];
    expect(shapeLines.length).toBeGreaterThan(0);
    const usingIconVar = shapeLines.filter((line) => line.includes("--icon-"));
    expect(usingIconVar).toEqual([]);
  });
});

describe("individual device color_icon and color_value", () => {
  const createStyleHost = () => {
    const vars: Record<string, string> = {};
    return {
      vars,
      host: {
        style: {
          setProperty(name: string, value: string) {
            vars[name] = value;
          },
        },
      } as any,
    };
  };

  const baseArgs = {
    grid: { color: {}, state: {}, secondary: { color: {} } },
    solar: { has: false },
    battery: { has: false, color: {}, state: { fromBattery: 0, toBattery: 0 } },
    nonFossil: {},
    homeSources: {
      grid: { value: 1, color: "blue" },
      solar: { value: 0, color: "orange" },
      battery: { value: 0, color: "pink" },
      gridNonFossil: { value: 0, color: "green" },
    },
    homeLargestSource: "grid",
    entities: {},
    isCardWideEnough: true,
  };

  test("allDynamicStyles keeps circle colour independent when color_icon is false", () => {
    const { host, vars } = createStyleHost();
    allDynamicStyles(host, {
      ...baseArgs,
      individual: [
        {
          has: true,
          field: { entity: "sensor.ev", color: "#123456", color_icon: false, color_value: true },
        } as any,
      ],
    });

    expect(vars["--individual-left-top-color"]).toBe("#123456");
    expect(vars["--icon-individual-left-top-color"]).toBe("var(--primary-text-color)");
    expect(vars["--text-individual-left-top-color"]).toBe("var(--individual-left-top-color)");
  });

  test("list rendering applies iconColor and stateColor for individual devices", () => {
    const cardSource = readFileSync(join(__dirname, "../src/power-flow-card-plus.ts"), "utf-8");
    const subsSource = readFileSync(join(__dirname, "../src/components/subs.ts"), "utf-8");

    expect(cardSource).toContain('iconColor: i.field?.color_icon === false ? "var(--primary-text-color)" : undefined');
    expect(cardSource).toContain('stateColor: i.field?.color_value ? "var(--pfcp-sub-color)" : undefined');
    expect(subsSource).toContain("item.iconColor");
    expect(subsSource).toContain("item.stateColor");
  });
});
