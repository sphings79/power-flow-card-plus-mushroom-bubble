import { PowerFlowCardPlusConfig } from "@/power-flow-card-plus-config";
import { showLine } from "@/utils/show-line";
import { html, svg, nothing } from "lit";
import { styleLine } from "@/utils/style-line";
import { type Flows } from "./index";
import { checkShouldShowDots } from "@/utils/check-should-show-dots";

const batteryToHomeDot = (config: PowerFlowCardPlusConfig, battery: FlowBatteryToHomeFlows["battery"], newDur: FlowBatteryToHomeFlows["newDur"]) => {
  if (!checkShouldShowDots(config) || !battery.state.toHome) return nothing;

  return svg`<circle r="0.01" class="battery-home" vector-effect="non-scaling-stroke">
      <animateMotion dur="${newDur.batteryToHome}s" repeatCount="indefinite" calcMode="paced">
        <mpath xlink:href="#battery-home" />
      </animateMotion>
    </circle>`;
};

type FlowBatteryToHomeFlows = Pick<Flows, Exclude<keyof Flows, "solar">>;

export const flowBatteryToHome = (config: PowerFlowCardPlusConfig, { battery, newDur }: FlowBatteryToHomeFlows) => {
  const shouldShow = battery.has && showLine(config, battery.state.toHome) && !config.entities.home?.hide;
  if (!shouldShow) return nothing;

  return html`<div class="pfcp-flow-lines">
    <svg xmlns="http://www.w3.org/2000/svg" id="battery-home-flow">
      <path
        id="battery-home"
        class="battery-home ${styleLine(battery.state.toHome || 0, config)}"
        d=""
        vector-effect="non-scaling-stroke"
      ></path>
      ${batteryToHomeDot(config, battery, newDur)}
    </svg>
  </div>`;
};
