import type { IndividualObject } from "@/states/raw/individual/get-individual-object";

/**
 * How individual devices are ordered.
 * - `value` (the historical behaviour of `sort_individual_devices: true`): highest
 *   value first — live power, or period energy when `energyOf` is passed
 * - `name` / `name_desc`: alphabetically by display name, ascending or descending
 */
export type IndividualSortMode = "value" | "name" | "name_desc";

const label = (obj: IndividualObject): string => String(obj.name ?? obj.entity ?? "");

/**
 * Period totals are displayed with one decimal (`displayEnergy`), so anything
 * below half of that last digit renders as "0 kWh" and only takes up space.
 */
export const ZERO_ENERGY_THRESHOLD_KWH = 0.05;

/**
 * True when a device's period total is known and rounds to zero on screen and
 * the user opted in to hiding those devices (`hide_zero_energy_individual_devices`).
 * Off by default: hiding is an option, not the behaviour everyone gets. An
 * unknown total (`null` — statistics not loaded yet, or no `energy_entity`
 * configured) is not a confirmed zero and keeps the device visible, as does an
 * explicit `display_zero: true`.
 */
export const hasZeroEnergyTotal = (obj: IndividualObject, energyOf: (obj: IndividualObject) => number | null, hideZeroEnergy = false): boolean => {
  if (!hideZeroEnergy || obj.field?.display_zero) return false;
  const energy = energyOf(obj);
  return energy !== null && Math.abs(energy) < ZERO_ENERGY_THRESHOLD_KWH;
};

/**
 * Orders individual devices. In energy mode the caller passes `energyOf`, the
 * period total per device, and `value` ranks by that instead of live power:
 * the biggest consumers of the period come first, even when idle right now.
 * Devices without a total sink below the ones that have one; ties (and the
 * no-totals-yet case) fall back to live power, then entity id, then config order.
 */
export const sortIndividualObjects = (
  individualObjs: IndividualObject[],
  mode: IndividualSortMode = "value",
  energyOf?: (obj: IndividualObject) => number | null
): IndividualObject[] => {
  const byName = mode === "name" || mode === "name_desc";

  return individualObjs
    .map((obj, index) => ({ obj, index }))
    .sort((a, b) => {
      if (byName) {
        const diff = label(a.obj).localeCompare(label(b.obj), undefined, { sensitivity: "base", numeric: true });
        if (diff !== 0) return mode === "name_desc" ? -diff : diff;
        return a.index - b.index;
      }

      if (energyOf) {
        const energyA = energyOf(a.obj);
        const energyB = energyOf(b.obj);
        if (energyA !== energyB) return energyB === null ? -1 : energyA === null ? 1 : energyB - energyA;
      }

      const stateDiff = (b.obj.state || 0) - (a.obj.state || 0);
      if (stateDiff !== 0) return stateDiff;

      const entityDiff = a.obj.entity.localeCompare(b.obj.entity);
      if (entityDiff !== 0) return entityDiff;

      return a.index - b.index;
    })
    .map(({ obj }) => obj);
};
