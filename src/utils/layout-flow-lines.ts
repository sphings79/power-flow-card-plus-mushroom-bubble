/**
 * Draws the six flow lines between solar, battery, grid and home from the measured
 * positions of their circles.
 *
 * The lines used to be fixed 100x100 drawings stretched by percentages and pixel
 * constants of the card, which only lined up at one card width. Measuring the circles
 * keeps every line attached to them at any width, with any number of columns.
 */

interface Disc {
  x: number;
  y: number;
  r: number;
}

/** Horizontal gap between the lines that leave the same solar or battery circle. */
const FAN_X = 12;
/** Vertical gap between the lines that meet the same grid or home circle. */
const FAN_Y = 10;
/** Corner radius of the bends. */
const BEND = 30;
/** Bends smaller than this look like a glitch, so the line is left out instead. */
const MIN_RUN = 4;

const round = (n: number) => Math.round(n * 10) / 10;

/** Half the chord of a circle at the given distance from its centre line. */
const chord = (r: number, offset: number) => Math.sqrt(Math.max(r * r - offset * offset, 0));

export function layoutFlowLines(root: ShadowRoot | null | undefined): void {
  const flow = root?.querySelector(".pfcp-flow") as HTMLElement | null;
  if (!root || !flow || !flow.offsetWidth) return;
  const fr = flow.getBoundingClientRect();
  // The card can be scaled by a transform (full_size); measured values are in screen
  // pixels while the paths are drawn in the unscaled box.
  const scale = fr.width / flow.offsetWidth || 1;

  const measure = (kind: "solar" | "battery" | "grid" | "home"): Disc | undefined => {
    const el = root.querySelector(`.circle-container.${kind} .circle`) as HTMLElement | null;
    if (!el) return undefined;
    const r = el.getBoundingClientRect();
    if (!r.width) return undefined;
    return {
      x: (r.left + r.width / 2 - fr.left) / scale,
      y: (r.top + r.height / 2 - fr.top) / scale,
      r: r.width / 2 / scale,
    };
  };

  const solar = measure("solar");
  const battery = measure("battery");
  const grid = measure("grid");
  const home = measure("home");

  const set = (id: string, d: string | undefined) => {
    const path = root.querySelector(`#${id}`) as SVGPathElement | null;
    if (!path) return;
    const next = d ?? "";
    if (path.getAttribute("d") === next) return;
    path.setAttribute("d", next);
    // Chromium takes the path length of a "paced" animateMotion when the animation
    // starts. The path is empty at that point, so restart the dots on the new path;
    // otherwise they stop partway along long lines.
    path.ownerSVGElement?.querySelectorAll("animateMotion").forEach((anim) => {
      (anim as SVGAnimationElement).beginElement?.();
    });
  };

  // Where each line meets the grid and home circle. With grid, solar and battery all
  // present the lines fan out over the circle; a lone line sits on the centre line.
  const hasGridSide = !!grid;
  const solarEntry = hasGridSide ? -FAN_Y : battery ? -FAN_Y / 2 : 0;
  const batteryEntry = hasGridSide ? FAN_Y : solar ? FAN_Y / 2 : 0;

  /**
   * Leaves a circle vertically, bends once and runs horizontally into another circle.
   * `from` is the circle the line starts at, `dir` says whether it starts at its bottom
   * (down) or its top (up), `fan` shifts the start sideways, `to`/`entry` say where the
   * line ends on the target circle, `side` which side of it.
   */
  const bend = (from: Disc, dir: "down" | "up", fan: number, to: Disc, entry: number, side: "left" | "right"): string => {
    const sx = from.x + fan;
    const sy = from.y + (dir === "down" ? 1 : -1) * chord(from.r, fan);
    const ey = to.y + entry;
    const ex = to.x + (side === "left" ? -1 : 1) * chord(to.r, entry);
    const dx = Math.abs(ex - sx);
    const dy = dir === "down" ? ey - sy : sy - ey;
    // The line must leave towards the target and have room for the bend.
    if (dy < MIN_RUN || dx < MIN_RUN || (side === "left" ? ex < sx : ex > sx)) return "";
    const r = Math.min(BEND, dx, dy);
    const turn = dir === "down" ? ey - r : ey + r;
    const bendEnd = sx + (side === "left" ? r : -r);
    return `M${round(sx)},${round(sy)} V${round(turn)} Q${round(sx)},${round(ey)} ${round(bendEnd)},${round(ey)} H${round(ex)}`;
  };

  if (grid && home) {
    const gx = grid.x + grid.r;
    const hx = home.x - home.r;
    set("grid", hx - gx < MIN_RUN ? "" : `M${round(gx)},${round(grid.y)} L${round(hx)},${round(home.y)}`);
  }
  if (solar && home) set("solar", bend(solar, "down", FAN_X, home, solarEntry, "left"));
  if (battery && home) set("battery-home", bend(battery, "up", FAN_X, home, batteryEntry, "left"));
  if (solar && grid) set("return", bend(solar, "down", -FAN_X, grid, solarEntry, "right"));
  if (battery && grid) set("battery-grid", bend(battery, "up", -FAN_X, grid, batteryEntry, "right"));
  if (solar && battery) {
    set("battery-solar", `M${round(solar.x)},${round(solar.y + solar.r)} L${round(battery.x)},${round(battery.y - battery.r)}`);
  }
}
