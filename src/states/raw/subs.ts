import { HomeAssistant } from "custom-card-helpers";
import { BatteryUnit, PowerFlowCardPlusConfig, SolarSource } from "@/power-flow-card-plus-config";
import { getEntityStateWatts } from "@/states/utils/get-entity-state-watts";
import { getEntityState } from "@/states/utils/get-entity-state";
import { getFirstEntityName } from "@/states/utils/mutli-entity";
import { doesEntityExist } from "@/states/utils/existence-entity";

/**
 * A detail row below a source or battery: a PV string or a battery pack. Display
 * only; it never takes part in the flow calculation.
 */
export interface SubChild {
  entity?: string;
  name: string;
  icon?: string;
  color?: string;
  /** Power in watts (PV strings). */
  state?: number | null;
  /** State of charge in percent (battery packs). */
  soc?: number | null;
  /** Lowest and highest cell voltage in volts (battery packs). */
  voltageMin?: number | null;
  voltageMax?: number | null;
  /** Difference between highest and lowest cell voltage in millivolts. */
  deltaMv?: number | null;
  /** Charge cycle count (battery packs). */
  cycles?: number | null;
}

export interface SubEntity {
  entity: string;
  /** Detail rows (PV strings or battery packs) that can be expanded below the row. */
  children?: SubChild[];
  name: string;
  icon?: string;
  color?: string;
  /** Power in watts (signed as reported by the entity). */
  state: number;
  /** State of charge in percent, batteries only. */
  soc?: number | null;
  socUnit?: string;
  socDecimals?: number;
  /** Pre-formatted value string. When set, it is shown verbatim instead of formatting `state`. */
  display?: string;
  /** Colour applied to the icon glyph itself, independent of the row accent. */
  iconColor?: string;
  /** Colour applied to the numeric reading itself, independent of the row accent. */
  stateColor?: string;
  /** Period energy in kWh for the item (individual devices, charging sources). */
  energy?: number | null;
  /** A computed row without an entity of its own, such as "Others"; not clickable. */
  summary?: boolean;
  /** Period energy charged into this battery, in kWh. */
  energyCharged?: number | null;
  /** Period energy discharged from this battery, in kWh. */
  energyDischarged?: number | null;
}

const friendlyName = (hass: HomeAssistant, entity: string, fallback?: string): string => {
  const id = getFirstEntityName(entity);
  return fallback ?? hass.states[id]?.attributes?.friendly_name ?? id ?? entity;
};

const attrIcon = (hass: HomeAssistant, entity: string, fallback?: string): string | undefined => {
  if (fallback) return fallback;
  const id = getFirstEntityName(entity);
  return hass.states[id]?.attributes?.icon;
};

/** Reads a voltage entity in volts, converting from millivolts when the entity reports mV. */
export const getVoltage = (hass: HomeAssistant, entity: string | undefined): number | null => {
  const value = getEntityState(hass, entity);
  if (value === null || !entity) return null;
  const unit = hass.states[getFirstEntityName(entity)]?.attributes?.unit_of_measurement ?? "V";
  return unit === "mV" ? value / 1000 : value;
};

/** Difference between the highest and lowest cell voltage in millivolts, when both are known. */
export const cellVoltageDeltaMv = (min: number | null, max: number | null): number | null =>
  min === null || max === null ? null : Math.round((max - min) * 1000 * 10) / 10;

const getStringChildren = (hass: HomeAssistant, source: SolarSource): SubChild[] =>
  (source.strings ?? [])
    .filter((item) => item?.entity && doesEntityExist(hass, item.entity))
    .map((item) => {
      const raw = getEntityStateWatts(hass, item.entity);
      return {
        entity: item.entity,
        name: friendlyName(hass, item.entity, item.name),
        icon: item.icon,
        color: item.color,
        state: item.invert_state ? -raw : raw,
      };
    });

const getPackChildren = (hass: HomeAssistant, battery: BatteryUnit): SubChild[] =>
  (battery.packs ?? []).map((pack, index) => {
    const voltageMin = pack.voltage_min && doesEntityExist(hass, pack.voltage_min) ? getVoltage(hass, pack.voltage_min) : null;
    const voltageMax = pack.voltage_max && doesEntityExist(hass, pack.voltage_max) ? getVoltage(hass, pack.voltage_max) : null;
    return {
      name: pack.name ?? `Pack ${index + 1}`,
      soc: pack.soc && doesEntityExist(hass, pack.soc) ? getEntityState(hass, pack.soc) : null,
      voltageMin,
      voltageMax,
      deltaMv: cellVoltageDeltaMv(voltageMin, voltageMax),
      cycles: pack.cycles && doesEntityExist(hass, pack.cycles) ? getEntityState(hass, pack.cycles) : null,
    };
  });

/** Build the list of docked PV sources for the breakdown below the diagram. */
export const getSolarSubs = (hass: HomeAssistant, config: PowerFlowCardPlusConfig): SubEntity[] => {
  const sources = config.entities.solar?.sources;
  if (!sources?.length) return [];

  return sources
    .filter((source) => source?.entity && doesEntityExist(hass, source.entity))
    .map((source) => {
      const raw = getEntityStateWatts(hass, source.entity);
      const state = source.invert_state ? -raw : raw;
      return {
        entity: source.entity,
        name: friendlyName(hass, source.entity, source.name),
        icon: attrIcon(hass, source.entity, source.icon) ?? "mdi:solar-power",
        color: source.color,
        state,
        children: getStringChildren(hass, source),
      };
    });
};

/** Build the list of docked charging sources (V2L, generator, …) for the breakdown. */
export const getChargerSubs = (hass: HomeAssistant, config: PowerFlowCardPlusConfig): SubEntity[] => {
  const sources = config.entities.charger?.sources;
  if (!sources?.length) return [];

  return sources
    .filter((source) => source?.entity && doesEntityExist(hass, source.entity))
    .map((source) => {
      const raw = getEntityStateWatts(hass, source.entity);
      const state = source.invert_state ? -raw : raw;
      return {
        entity: source.entity,
        name: friendlyName(hass, source.entity, source.name),
        icon: attrIcon(hass, source.entity, source.icon) ?? "mdi:ev-station",
        color: source.color,
        state,
      };
    });
};

/** Build the list of docked batteries for the breakdown below the diagram. */
export const getBatterySubs = (hass: HomeAssistant, config: PowerFlowCardPlusConfig): SubEntity[] => {
  const batteries = config.entities.battery?.batteries;
  if (!batteries?.length) return [];

  return batteries
    .filter((battery) => battery?.entity && doesEntityExist(hass, battery.entity))
    .map((battery) => {
      const raw = getEntityStateWatts(hass, battery.entity);
      const state = battery.invert_state ? -raw : raw;
      const soc = battery.state_of_charge ? getEntityState(hass, battery.state_of_charge) : null;
      return {
        entity: battery.entity,
        name: friendlyName(hass, battery.entity, battery.name),
        icon: attrIcon(hass, battery.entity, battery.icon) ?? "mdi:battery-high",
        color: battery.color,
        state,
        soc,
        socUnit: battery.state_of_charge_unit ?? "%",
        socDecimals: battery.state_of_charge_decimals ?? 0,
        children: getPackChildren(hass, battery),
      };
    });
};
