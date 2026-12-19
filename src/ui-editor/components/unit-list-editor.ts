import { HomeAssistant, fireEvent } from "custom-card-helpers";
import { CSSResultGroup, LitElement, TemplateResult, css, html, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import localize from "@/localize/localize";

/** The kinds of aggregated unit lists the card supports. */
export type UnitListKind = "battery" | "solar" | "charger";

/**
 * Shape shared by `battery.batteries`, `solar.sources` and `charger.sources`.
 * Only `entity` is required; everything else is optional per unit.
 */
export interface UnitLike {
  entity?: string;
  name?: string;
  icon?: string;
  color?: string;
  invert_state?: boolean;
  state_of_charge?: string;
  state_of_charge_unit?: string;
  state_of_charge_decimals?: number;
  discharge_color_max?: number;
  color_max?: number;
  energy_entity?: string;
  energy_charged_entity?: string;
  energy_discharged_entity?: string;
  energy_from_state?: boolean;
  /** PV strings (solar sources) or battery packs (batteries). */
  strings?: UnitLike[];
  packs?: UnitLike[];
  soc?: string;
  voltage_min?: string;
  voltage_max?: string;
  cycles?: string;
}

/** Which key holds the detail rows of a unit, per list kind. */
const CHILD_KEY: Partial<Record<UnitListKind, "strings" | "packs">> = { solar: "strings", battery: "packs" };

const SENSOR_DOMAINS = ["sensor", "input_number", "number"];

/** Form schema for one PV string or one battery pack. */
const childSchema = (kind: UnitListKind): any[] =>
  kind === "solar"
    ? [
        { name: "entity", label: localize("editor.entity"), selector: { entity: { domain: SENSOR_DOMAINS } } },
        {
          name: "",
          type: "grid",
          column_min_width: "200px",
          schema: [
            { name: "name", label: localize("editor.name"), selector: { text: {} } },
            { name: "icon", label: localize("editor.icon"), selector: { icon: {} } },
            { name: "color", label: localize("editor.color"), selector: { text: {} } },
            { name: "invert_state", label: localize("editor.invert_state"), selector: { boolean: {} } },
          ],
        },
      ]
    : [
        { name: "name", label: localize("editor.name"), selector: { text: {} } },
        { name: "soc", label: localize("editor.state_of_charge"), selector: { entity: { domain: SENSOR_DOMAINS } } },
        { name: "voltage_min", label: localize("editor.voltage_min"), selector: { entity: { domain: SENSOR_DOMAINS } } },
        { name: "voltage_max", label: localize("editor.voltage_max"), selector: { entity: { domain: SENSOR_DOMAINS } } },
        { name: "cycles", label: localize("editor.cycles_entity"), selector: { entity: { domain: SENSOR_DOMAINS } } },
      ];

const DEFAULT_ICON: Record<UnitListKind, string> = {
  battery: "mdi:battery-high",
  solar: "mdi:solar-power",
  charger: "mdi:ev-station",
};

/**
 * Form schema for a single unit. Batteries get the extra state-of-charge fields;
 * the rest is identical across kinds.
 */
const unitSchema = (kind: UnitListKind) => {
  const base: any[] = [
    {
      name: "entity",
      label: localize("editor.entity"),
      selector: { entity: { domain: ["sensor", "input_number", "number"] } },
    },
    {
      name: "",
      type: "grid",
      column_min_width: "200px",
      schema: [
        { name: "name", label: localize("editor.name"), selector: { text: {} } },
        { name: "icon", label: localize("editor.icon"), selector: { icon: {} } },
        { name: "color", label: localize("editor.color"), selector: { text: {} } },
        { name: "invert_state", label: localize("editor.invert_state"), selector: { boolean: {} } },
      ],
    },
  ];

  const energy =
    kind === "battery"
      ? [
          {
            name: "energy_charged_entity",
            label: localize("editor.energy_charged_entity"),
            selector: { entity: {} },
          },
          {
            name: "energy_discharged_entity",
            label: localize("editor.energy_discharged_entity"),
            selector: { entity: {} },
          },
        ]
      : [
          {
            name: "energy_entity",
            label: localize("editor.energy_entity"),
            selector: { entity: {} },
          },
        ];

  const energyBlock = {
    title: localize("editor.energy"),
    name: "",
    type: "expandable",
    schema: [
      ...energy,
      {
        name: "energy_from_state",
        label: localize("editor.energy_from_state"),
        selector: { boolean: {} },
      },
    ],
  };

  if (kind === "solar") {
    return [
      ...base,
      {
        name: "color_max",
        label: localize("editor.color_max"),
        selector: { number: { mode: "box", min: 0, max: 1000000, step: 10 } },
      },
      energyBlock,
    ];
  }

  if (kind !== "battery") return [...base, energyBlock];

  return [
    ...base,
    {
      name: "state_of_charge",
      label: localize("editor.state_of_charge"),
      selector: { entity: { domain: ["sensor", "input_number", "number"] } },
    },
    {
      name: "",
      type: "grid",
      column_min_width: "200px",
      schema: [
        { name: "state_of_charge_unit", label: localize("editor.unit"), selector: { text: {} } },
        {
          name: "state_of_charge_decimals",
          label: localize("editor.decimals"),
          selector: { number: { mode: "box", min: 0, max: 4, step: 1 } },
        },
      ],
    },
    {
      name: "discharge_color_max",
      label: localize("editor.discharge_color_max"),
      selector: { number: { mode: "box", min: 0, max: 1000000, step: 10 } },
    },
    energyBlock,
  ];
};

/**
 * Editor for a list of aggregated units (batteries, PV sources, charging sources).
 *
 * The card has supported these lists in YAML for a while, but the UI editor had no
 * fields for them, so they could only be set by hand. This component renders one
 * expandable form per unit plus add/remove controls, and emits the whole list back
 * via a `units-changed` event.
 */
@customElement("pfcp-mb-unit-list-editor")
export class UnitListEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public units: UnitLike[] = [];

  @property() public kind: UnitListKind = "battery";

  private get _units(): UnitLike[] {
    return Array.isArray(this.units) ? this.units : [];
  }

  private _label(unit: UnitLike, index: number): string {
    if (unit.name) return unit.name;
    if (unit.entity) {
      return this.hass?.states?.[unit.entity]?.attributes?.friendly_name ?? unit.entity;
    }
    return `${localize(`editor.${this.kind}`)} ${index + 1}`;
  }

  protected render(): TemplateResult {
    const units = this._units;

    return html`
      <div class="pfcp-unit-list">
        ${units.length === 0
          ? html`<div class="pfcp-unit-empty">${localize("editor.no_units")}</div>`
          : units.map(
              (unit, index) => html`
                <ha-expansion-panel outlined>
                  <div slot="header" class="pfcp-unit-header">
                    <ha-icon .icon=${unit.icon || DEFAULT_ICON[this.kind]}></ha-icon>
                    <span class="pfcp-unit-title">${this._label(unit, index)}</span>
                  </div>
                  <div class="pfcp-unit-body">
                    <ha-form
                      .hass=${this.hass}
                      .data=${unit}
                      .schema=${unitSchema(this.kind)}
                      .computeLabel=${this._computeLabel}
                      .index=${index}
                      @value-changed=${(ev: CustomEvent) => this._unitChanged(ev, index)}
                    ></ha-form>
                    ${this._renderChildren(unit, index)}
                    <div class="pfcp-unit-actions">
                      <ha-icon-button .label=${localize("editor.move_up")} .disabled=${index === 0} @click=${() => this._move(index, -1)}>
                        <ha-icon icon="mdi:arrow-up"></ha-icon>
                      </ha-icon-button>
                      <ha-icon-button
                        .label=${localize("editor.move_down")}
                        .disabled=${index === units.length - 1}
                        @click=${() => this._move(index, 1)}
                      >
                        <ha-icon icon="mdi:arrow-down"></ha-icon>
                      </ha-icon-button>
                      <ha-icon-button class="pfcp-unit-remove" .label=${localize("editor.remove")} @click=${() => this._remove(index)}>
                        <ha-icon icon="mdi:delete"></ha-icon>
                      </ha-icon-button>
                    </div>
                  </div>
                </ha-expansion-panel>
              `
            )}
        <mwc-button outlined .label=${localize("editor.add")} @click=${this._add}>
          <ha-icon slot="icon" icon="mdi:plus"></ha-icon>
        </mwc-button>
      </div>
    `;
  }

  private _renderChildren(unit: UnitLike, index: number): TemplateResult | typeof nothing {
    const key = CHILD_KEY[this.kind];
    if (!key) return nothing;
    const children = Array.isArray(unit[key]) ? (unit[key] as UnitLike[]) : [];
    const noun = localize(this.kind === "solar" ? "editor.string" : "editor.pack");

    return html`
      <div class="pfcp-child-section">
        <div class="pfcp-child-title">${localize(`editor.${key}`)}</div>
        ${children.map(
          (child, childIndex) => html`
            <div class="pfcp-child">
              <div class="pfcp-child-header">
                <span>${child.name || `${noun} ${childIndex + 1}`}</span>
                <ha-icon-button
                  class="pfcp-unit-remove"
                  .label=${localize("editor.remove")}
                  @click=${() => this._removeChild(index, key, childIndex)}
                >
                  <ha-icon icon="mdi:delete"></ha-icon>
                </ha-icon-button>
              </div>
              <ha-form
                .hass=${this.hass}
                .data=${child}
                .schema=${childSchema(this.kind)}
                .computeLabel=${this._computeChildLabel}
                @value-changed=${(ev: CustomEvent) => this._childChanged(ev, index, key, childIndex)}
              ></ha-form>
            </div>
          `
        )}
        <mwc-button outlined .label=${localize("editor.add")} @click=${() => this._addChild(index, key)}>
          <ha-icon slot="icon" icon="mdi:plus"></ha-icon>
        </mwc-button>
      </div>
    `;
  }

  /** Replaces the detail rows of one unit and emits the whole list; an empty list is dropped. */
  private _setChildren(index: number, key: "strings" | "packs", children: UnitLike[]): void {
    const units = [...this._units];
    const next: UnitLike = { ...units[index] };
    if (children.length) next[key] = children;
    else delete next[key];
    units[index] = next;
    this._emit(units);
  }

  private _childrenOf(index: number, key: "strings" | "packs"): UnitLike[] {
    const list = this._units[index]?.[key];
    return Array.isArray(list) ? [...(list as UnitLike[])] : [];
  }

  private _addChild(index: number, key: "strings" | "packs"): void {
    this._setChildren(index, key, [...this._childrenOf(index, key), {}]);
  }

  private _removeChild(index: number, key: "strings" | "packs", childIndex: number): void {
    const children = this._childrenOf(index, key);
    children.splice(childIndex, 1);
    this._setChildren(index, key, children);
  }

  private _childChanged(ev: CustomEvent, index: number, key: "strings" | "packs", childIndex: number): void {
    ev.stopPropagation();
    const value = ev.detail?.value;
    if (!value) return;
    const cleaned: UnitLike = {};
    Object.entries(value).forEach(([k, val]) => {
      if (val !== "" && val !== undefined && val !== null) cleaned[k] = val;
    });
    const children = this._childrenOf(index, key);
    children[childIndex] = cleaned;
    this._setChildren(index, key, children);
  }

  /** The detail-row schemas carry their own (localized) labels; the shared lookup is the fallback. */
  private _computeChildLabel = (schema: any) => schema?.label || this._computeLabel(schema);

  private _computeLabel = (schema: any) =>
    this.hass?.localize?.(`ui.panel.lovelace.editor.card.generic.${schema?.name}`) || localize(`editor.${schema?.name}`) || schema?.name;

  private _emit(units: UnitLike[]): void {
    fireEvent(this, "units-changed" as any, { units } as any);
  }

  private _unitChanged(ev: CustomEvent, index: number): void {
    ev.stopPropagation();
    const value = ev.detail?.value;
    if (!value) return;

    // Drop keys the user cleared so they do not linger as empty strings in YAML.
    const cleaned: UnitLike = {};
    Object.entries(value).forEach(([key, val]) => {
      if (val !== "" && val !== undefined && val !== null) cleaned[key] = val;
    });

    // The unit form has no fields for the detail rows, so carry them over.
    const childKey = CHILD_KEY[this.kind];
    const previous = this._units[index];
    if (childKey && previous?.[childKey] !== undefined) cleaned[childKey] = previous[childKey] as any;

    const units = [...this._units];
    units[index] = cleaned;
    this._emit(units);
  }

  private _add(): void {
    this._emit([...this._units, {}]);
  }

  private _remove(index: number): void {
    const units = [...this._units];
    units.splice(index, 1);
    this._emit(units);
  }

  private _move(index: number, delta: number): void {
    const target = index + delta;
    const units = [...this._units];
    if (target < 0 || target >= units.length) return;
    [units[index], units[target]] = [units[target], units[index]];
    this._emit(units);
  }

  static get styles(): CSSResultGroup {
    return css`
      .pfcp-unit-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        width: 100%;
      }
      .pfcp-unit-empty {
        color: var(--secondary-text-color);
        font-size: 0.9em;
        padding: 4px 0;
      }
      .pfcp-unit-header {
        display: flex;
        align-items: center;
        gap: 8px;
        overflow: hidden;
      }
      .pfcp-unit-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pfcp-unit-body {
        padding: 0 8px 8px;
      }
      .pfcp-unit-actions {
        display: flex;
        justify-content: flex-end;
        gap: 4px;
        padding-top: 4px;
      }
      .pfcp-child-section {
        margin-top: 12px;
        padding-top: 8px;
        border-top: 1px dashed var(--divider-color, rgba(127, 127, 127, 0.3));
      }
      .pfcp-child-title {
        font-weight: 500;
        margin-bottom: 6px;
      }
      .pfcp-child {
        margin-bottom: 8px;
        padding: 4px 8px;
        border-left: 2px solid var(--divider-color, rgba(127, 127, 127, 0.4));
      }
      .pfcp-child-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 0.9em;
        color: var(--secondary-text-color);
      }
      .pfcp-unit-remove {
        color: var(--error-color, #db4437);
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "pfcp-mb-unit-list-editor": UnitListEditor;
  }
}
