import { PowerFlowCardPlusConfig } from "@/power-flow-card-plus-config";
import { showLine } from "@/utils/show-line";
import { html, svg, nothing } from "lit";
import { styleLine } from "@/utils/style-line";
import { type Flows } from "./index";
import { checkShouldShowDots } from "@/utils/check-should-show-dots";

const solarToGridDot = (config: PowerFlowCardPlusConfig, solar: Flows["solar"], newDur: Flows["newDur"]) => {
  if (!checkShouldShowDots(config) || !solar.state.toGrid || !solar.has) return nothing;

  return svg`<circle r="0.01" class="return" vector-effect="non-scaling-stroke">
      <animateMotion dur="${newDur.solarToGrid}s" repeatCount="indefinite" calcMode="paced">
        <mpath xlink:href="#return" />
      </animateMotion>
    </circle>`;
};

export const flowSolarToGrid = (config: PowerFlowCardPlusConfig, { grid, solar, newDur }: Flows) => {
  const shouldShow = grid.hasReturnToGrid && solar.has && showLine(config, solar.state.toGrid || 0);
  if (!shouldShow) return nothing;

  return html`<div class="pfcp-flow-lines">
    <svg xmlns="http://www.w3.org/2000/svg" id="solar-grid-flow">
      <path
        id="return"
        class="return ${styleLine(solar.state.toGrid || 0, config)}"
        d=""
        vector-effect="non-scaling-stroke"
      ></path>
      ${solarToGridDot(config, solar, newDur)}
    </svg>
  </div>`;
};
