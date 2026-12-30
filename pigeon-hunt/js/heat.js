// „Vruće ili hladno”: svaki lovac cijelo traženje osjeća koliko je blizu pravom golubu. Riječ u uputi, krug oko nišana i sve brži otkucaji
// govore isto; koji je od nekoliko najbližih onaj pravi, mora pogoditi sam (ili viknuti BOO!).
import { HEAT, clamp, lerp } from "./config.js";
export const ICON = ["🥶", "🙂", "🥵", "🔥"], WORD = ["Cold.", "Warm.", "HOT!", "BURNING!"];
// razina od 0 do 3; na granici ima malo otpora pa ne treperi
export const level = (d, was = -1) => { let l = 0; for (let i = 0; i < 3; i++) if (d < HEAT.r[i] + (was > i ? HEAT.hy : 0)) l = i + 1; return l; };
// polumjer kruga oko nišana: stalno se steže kako se bliži
export const size = d => lerp(HEAT.px[1], HEAT.px[0], clamp((d - HEAT.r[2]) / (HEAT.far - HEAT.r[2]), 0, 1));
