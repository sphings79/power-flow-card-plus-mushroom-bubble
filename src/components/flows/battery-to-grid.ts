import { PowerFlowCardPlusConfig } from "@/power-flow-card-plus-config";
import { showLine } from "@/utils/show-line";
import { html, svg, nothing } from "lit";
import { styleLine } from "@/utils/style-line";
import { type Flows } from "./index";
import { checkShouldShowDots } from "@/utils/check-should-show-dots";

const batteryFromGridDot = (config: PowerFlowCardPlusConfig, grid: Flows["grid"], newDur: Flows["newDur"]) => {
  if (!checkShouldShowDots(config) || !grid.state.toBattery) return nothing;

  return svg`<circle r="0.01" class="battery-from-grid" vector-effect="non-scaling-stroke">
      <animateMotion dur="${newDur.batteryGrid}s" repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="paced">
        <mpath xlink:href="#battery-grid" />
      </animateMotion>
    </circle>`;
};

const batteryToGridDot = (config: PowerFlowCardPlusConfig, battery: Flows["battery"], newDur: Flows["newDur"]) => {
  if (!checkShouldShowDots(config) || !battery.state.toGrid) return nothing;

  return svg`
    <circle r="0.01" class="battery-to-grid" vector-effect="non-scaling-stroke">
      <animateMotion dur="${newDur.batteryGrid}s" repeatCount="indefinite" calcMode="paced">
        <mpath xlink:href="#battery-grid" />
      </animateMotion>
    </circle>
  `;
};

type FlowBatteryToGridFlows = Pick<Flows, Exclude<keyof Flows, "solar">>;

export const flowBatteryToGrid = (config: PowerFlowCardPlusConfig, { battery, grid, newDur }: FlowBatteryToGridFlows) => {
  const shouldShow = grid.has && battery.has && showLine(config, Math.max(grid.state.toBattery || 0, battery.state.toGrid || 0));
  if (!shouldShow) return nothing;

  return html`<div class="pfcp-flow-lines">
    <svg xmlns="http://www.w3.org/2000/svg" id="battery-grid-flow">
      <path
        id="battery-grid"
        class="${styleLine(battery.state.toGrid || grid.state.toBattery || 0, config)}"
        d=""
        vector-effect="non-scaling-stroke"
      ></path>
      ${batteryFromGridDot(config, grid, newDur)} ${batteryToGridDot(config, battery, newDur)}
    </svg>
  </div>`;
};
