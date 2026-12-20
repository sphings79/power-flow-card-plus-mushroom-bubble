import { html, nothing } from "lit";
import { PowerFlowCardPlus } from "@/power-flow-card-plus";
import { PowerFlowCardPlusConfig } from "@/power-flow-card-plus-config";
import { displayEnergy, displayValue } from "@/utils/display-value";
import { SubChild, SubEntity } from "@/states/raw/subs";
import localize from "@/localize/localize";

export interface SubsGroup {
  title?: string;
  /** Used for the accent color / styling hook. */
  kind: "solar" | "battery" | "individual" | "charger";
  items: SubEntity[];
  /** Show the state of charge next to the value (batteries). */
  showSoc?: boolean;
  /** Whether the detail rows (strings / packs) start expanded. */
  expandByDefault?: boolean;
}

const formatNumber = (main: PowerFlowCardPlus, value: number, decimals: number): string =>
  value.toLocaleString(main.hass?.locale?.language, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

type DetailKind = "min" | "max" | "delta" | "cycles";

/** Column layout of one expanded detail list: which value columns exist at all. */
interface ChildLayout {
  kinds: DetailKind[];
  hasMain: boolean;
}

const detailValue = (child: SubChild, kind: DetailKind): number | null | undefined =>
  kind === "min" ? child.voltageMin : kind === "max" ? child.voltageMax : kind === "delta" ? child.deltaMv : child.cycles;

const DETAIL_HEAD: Record<DetailKind, { label: string; titleKey: string }> = {
  min: { label: "min V", titleKey: "card.label.cell_min" },
  max: { label: "max V", titleKey: "card.label.cell_max" },
  delta: { label: "Δ mV", titleKey: "card.label.cell_delta" },
  cycles: { label: "", titleKey: "card.label.cycles" },
};

const childLayout = (children: SubChild[]): ChildLayout => ({
  kinds: (["min", "max", "delta", "cycles"] as DetailKind[]).filter((kind) =>
    children.some((c) => detailValue(c, kind) !== null && detailValue(c, kind) !== undefined)
  ),
  hasMain: children.some((c) => (c.soc !== null && c.soc !== undefined) || (c.state !== null && c.state !== undefined)),
});

/** The value columns are a real grid, so the numbers of all rows sit exactly below each other. */
const childrenGridColumns = (layout: ChildLayout): string =>
  ["minmax(0, 1fr)", ...layout.kinds.map(() => "max-content"), ...(layout.hasMain ? ["max-content"] : [])].join(" ");

/** Column captions above the detail rows. Only worth showing when there are value columns. */
const childHeader = (layout: ChildLayout) =>
  layout.kinds.length
    ? html`<div class="pfcp-sub-child pfcp-sub-child-head" aria-hidden="true">
        <span class="pfcp-sub-child-name"></span>
        ${layout.kinds.map(
          (kind, i) =>
            html`<span class="pfcp-sub-child-detail" style="grid-column: ${i + 2};" title=${localize(DETAIL_HEAD[kind].titleKey)}>
              ${kind === "cycles" ? html`<ha-icon class="pfcp-sub-energy-icon" icon="mdi:autorenew"></ha-icon>` : DETAIL_HEAD[kind].label}
            </span>`
        )}
      </div>`
    : nothing;

/** One detail row below a source or battery: a PV string or a battery pack. */
const childElement = (main: PowerFlowCardPlus, config: PowerFlowCardPlusConfig, child: SubChild, layout: ChildLayout) =>
  html`<div class="pfcp-sub-child" style=${child.color ? `--pfcp-sub-color: ${child.color};` : ""}>
    <span class="pfcp-sub-child-name">${child.name}</span>
    ${layout.kinds.map((kind, i) => {
      const value = detailValue(child, kind);
      if (value === null || value === undefined) return nothing;
      const decimals = kind === "min" || kind === "max" ? 3 : kind === "delta" ? 1 : 0;
      return html`<span class="pfcp-sub-child-detail" style="grid-column: ${i + 2};" title=${localize(DETAIL_HEAD[kind].titleKey)}
        >${formatNumber(main, value, decimals)}</span
      >`;
    })}
    ${child.soc !== null && child.soc !== undefined
      ? html`<span class="pfcp-sub-child-main" style="grid-column: ${layout.kinds.length + 2};">${formatNumber(main, child.soc, 0)} %</span>`
      : nothing}
    ${child.state !== null && child.state !== undefined
      ? html`<span class="pfcp-sub-child-main" style="grid-column: ${layout.kinds.length + 2};"
          >${displayValue(main.hass, config, child.state, { accept_negative: true, watt_threshold: config.watt_threshold })}</span
        >`
      : nothing}
  </div>`;

/**
 * Renders a compact, docked breakdown list below the flow diagram. Used for the
 * individual PV sources, the individual batteries, and the overflow individual
 * devices (beyond the four corner slots). Purely a list — it does not participate
 * in the hard-coded SVG flow geometry, so it never shifts the aggregate nodes.
 */
export const subsElement = (main: PowerFlowCardPlus, config: PowerFlowCardPlusConfig, group: SubsGroup) => {
  if (!group.items.length) return nothing;
  const disableEntityClick = config.clickable_entities === false;

  // Rows without a detail list get an empty placeholder of the chevron's size, so the
  // value columns line up across all rows of the group.
  const groupHasChildren = group.items.some((i: SubEntity) => !i.summary && !!i.children?.length);

  return html`<div class="pfcp-subs pfcp-subs-${group.kind}">
    ${group.title ? html`<div class="pfcp-subs-title">${group.title}</div>` : nothing}
    <div class="pfcp-subs-items">
      ${group.items.map((item: SubEntity) => {
        const hasChildren = !item.summary && !!item.children?.length;
        const key = `${group.kind}:${item.entity}`;
        const expanded = hasChildren && main.isSubExpanded(key, group.expandByDefault === true);
        const row = html`<div
          class="pfcp-sub ${item.summary ? "pfcp-sub-summary" : ""} ${disableEntityClick ? "pointer-events-none" : ""}"
          style=${item.color ? `--pfcp-sub-color: ${item.color};` : ""}
          role=${item.summary ? nothing : "button"}
          tabindex=${item.summary ? nothing : "0"}
          @click=${item.summary ? nothing : (e: MouseEvent) => main.onEntityClick(e, item as any, item.entity)}
          @dblclick=${item.summary ? nothing : (e: MouseEvent) => main.onEntityDoubleClick(e, item as any, item.entity)}
          @keydown=${item.summary
            ? nothing
            : (e: KeyboardEvent) => {
                if (e.key === "Enter") main.openDetails(e as any, item as any, item.entity, "tap");
              }}
        >
          ${item.icon
            ? html`<ha-icon class="pfcp-sub-icon" .icon=${item.icon} style=${item.iconColor ? `color: ${item.iconColor};` : ""}></ha-icon>`
            : nothing}
          <span class="pfcp-sub-name">${item.name}</span>
          <span class="pfcp-sub-values">
            ${item.energyCharged !== null && item.energyCharged !== undefined
              ? html`<span class="pfcp-sub-energy" title=${localize("card.label.charged")}>
                  <ha-icon class="pfcp-sub-energy-icon" icon="mdi:arrow-down"></ha-icon>${displayEnergy(main.hass, config, item.energyCharged)}
                </span>`
              : nothing}
            ${item.energyDischarged !== null && item.energyDischarged !== undefined
              ? html`<span class="pfcp-sub-energy" title=${localize("card.label.discharged")}>
                  <ha-icon class="pfcp-sub-energy-icon" icon="mdi:arrow-up"></ha-icon>${displayEnergy(main.hass, config, item.energyDischarged)}
                </span>`
              : nothing}
            ${item.energy !== null && item.energy !== undefined
              ? html`<span class="pfcp-sub-energy">${displayEnergy(main.hass, config, item.energy)}</span>`
              : nothing}
            ${group.showSoc && item.soc !== null && item.soc !== undefined
              ? html`<span class="pfcp-sub-soc"
                  >${displayValue(main.hass, config, item.soc, {
                    unit: item.socUnit ?? "%",
                    decimals: item.socDecimals ?? 0,
                    accept_negative: true,
                    watt_threshold: config.watt_threshold,
                  })}</span
                >`
              : nothing}
            <span class="pfcp-sub-power" style=${item.stateColor ? `color: ${item.stateColor};` : ""}
              >${item.display ??
              displayValue(main.hass, config, item.state, {
                accept_negative: true,
                watt_threshold: config.watt_threshold,
              })}</span
            >
          </span>
          ${hasChildren
            ? html`<button
                class="pfcp-sub-toggle ${expanded ? "expanded" : ""}"
                aria-expanded=${expanded ? "true" : "false"}
                aria-label=${localize(group.kind === "battery" ? "card.label.toggle_packs" : "card.label.toggle_strings")}
                @click=${(e: MouseEvent) => {
                  e.stopPropagation();
                  main.toggleSubExpanded(key, group.expandByDefault === true);
                }}
                @dblclick=${(e: MouseEvent) => e.stopPropagation()}
                @keydown=${(e: KeyboardEvent) => e.stopPropagation()}
              >
                <ha-icon icon="mdi:chevron-down"></ha-icon>
              </button>`
            : groupHasChildren && !item.summary
              ? html`<span class="pfcp-sub-toggle pfcp-sub-toggle-spacer" aria-hidden="true"></span>`
              : nothing}
        </div>`;
        if (!hasChildren) return row;
        const layout = childLayout(item.children!);
        return html`<div class="pfcp-sub-wrap ${expanded ? "expanded" : ""}" style=${item.color ? `--pfcp-sub-color: ${item.color};` : ""}>
          ${row}
          ${expanded
            ? html`<div class="pfcp-sub-children" style="grid-template-columns: ${childrenGridColumns(layout)};">
                ${childHeader(layout)} ${item.children!.map((child) => childElement(main, config, child, layout))}
              </div>`
            : nothing}
        </div>`;
      })}
    </div>
  </div>`;
};
