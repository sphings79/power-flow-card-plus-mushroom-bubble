import { PowerFlowCardPlusConfig } from "@/power-flow-card-plus-config";
import { showLine } from "@/utils/show-line";
import { html, svg, nothing } from "lit";
import { styleLine } from "@/utils/style-line";
import { type Flows } from "./index";
import { checkShouldShowDots } from "@/utils/check-should-show-dots";

const solarToHomeDot = (config: PowerFlowCardPlusConfig, solar: Flows["solar"], newDur: Flows["newDur"]) => {
  if (!checkShouldShowDots(config) || !solar.state.toHome) return nothing;

  return svg`<circle r="0.01" class="solar" vector-effect="non-scaling-stroke">
      <animateMotion dur="${newDur.solarToHome}s" repeatCount="indefinite" calcMode="paced">
        <mpath xlink:href="#solar" />
      </animateMotion>
    </circle>`;
};

export const flowSolarToHome = (config: PowerFlowCardPlusConfig, { solar, newDur }: Flows) => {
  const shouldShow = solar.has && showLine(config, solar.state.toHome || 0) && !config.entities.home?.hide;
  if (!shouldShow) return nothing;

  return html`<div class="pfcp-flow-lines">
    <svg xmlns="http://www.w3.org/2000/svg" id="solar-home-flow">
      <path
        id="solar"
        class="solar ${styleLine(solar.state.toHome || 0, config)}"
        d=""
        vector-effect="non-scaling-stroke"
      ></path>
      ${solarToHomeDot(config, solar, newDur)}
    </svg>
  </div>`;
};
