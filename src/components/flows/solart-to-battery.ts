import { PowerFlowCardPlusConfig } from "@/power-flow-card-plus-config";
import { showLine } from "@/utils/show-line";
import { html, svg, nothing } from "lit";
import { styleLine } from "@/utils/style-line";
import { type Flows } from "./index";
import { checkShouldShowDots } from "@/utils/check-should-show-dots";

const solarToBatteryDot = (config: PowerFlowCardPlusConfig, solar: Flows["solar"], newDur: Flows["newDur"]) => {
  if (!checkShouldShowDots(config) || !solar.state.toBattery) return nothing;

  return svg`<circle r="0.01" class="battery-solar" vector-effect="non-scaling-stroke">
      <animateMotion dur="${newDur.solarToBattery}s" repeatCount="indefinite" calcMode="paced">
        <mpath xlink:href="#battery-solar" />
      </animateMotion>
    </circle>`;
};

type FlowSolarToBatteryFlows = Pick<Flows, Exclude<keyof Flows, "grid">>;

export const flowSolarToBattery = (config: PowerFlowCardPlusConfig, { battery, solar, newDur }: FlowSolarToBatteryFlows) => {
  const shouldShow = battery.has && solar.has && showLine(config, solar.state.toBattery || 0);
  if (!shouldShow) return nothing;

  return html`<div class="pfcp-flow-lines">
    <svg xmlns="http://www.w3.org/2000/svg" id="solar-battery-flow">
      <path
        id="battery-solar"
        class="battery-solar ${styleLine(solar.state.toBattery || 0, config)}"
        d=""
        vector-effect="non-scaling-stroke"
      ></path>
      ${solarToBatteryDot(config, solar, newDur)}
    </svg>
  </div>`;
};
