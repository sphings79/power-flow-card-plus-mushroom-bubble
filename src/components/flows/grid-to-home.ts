import { PowerFlowCardPlusConfig } from "@/power-flow-card-plus-config";
import { showLine } from "@/utils/show-line";
import { html, svg, nothing } from "lit";
import { styleLine } from "@/utils/style-line";
import { type Flows } from "./index";
import { checkShouldShowDots } from "@/utils/check-should-show-dots";

const gridToHomeDot = (config: PowerFlowCardPlusConfig, grid: Flows["grid"], newDur: Flows["newDur"]) => {
  if (!checkShouldShowDots(config) || !grid.state.toHome) return nothing;

  return svg`<circle r="0.01" class="grid" vector-effect="non-scaling-stroke">
      <animateMotion dur="${newDur.gridToHome}s" repeatCount="indefinite" calcMode="paced">
        <mpath xlink:href="#grid" />
      </animateMotion>
    </circle>`;
};

export const flowGridToHome = (config: PowerFlowCardPlusConfig, { grid, newDur }: Flows) => {
  const shouldShow = grid.has && showLine(config, grid.state.fromGrid) && !config.entities.home?.hide;
  if (!shouldShow) return nothing;

  return html`<div class="pfcp-flow-lines">
    <svg xmlns="http://www.w3.org/2000/svg" id="grid-home-flow">
      <path
        class="grid ${styleLine(grid.state.toHome || 0, config)}"
        id="grid"
        d=""
        vector-effect="non-scaling-stroke"
      ></path>
      ${gridToHomeDot(config, grid, newDur)}
    </svg>
  </div>`;
};
