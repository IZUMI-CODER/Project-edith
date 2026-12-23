// The button and the lights around it. The lights say what's going on; the words always
// say it too.
import { cx, html, useEffect, useRef } from "../core/ui.js";
import { mix, paint } from "../core/prefs.js";

const LIGHTS = 48;
const CORNER = { round: 1, soft: 0.72, square: 0.38 };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function outline(r, corner) {
  const c = corner * r;
  const a = 170 - r;
  const b = 170 + r;
  return `M170 ${a}H${b - c}A${c} ${c} 0 0 1 ${b} ${a + c}V${b - c}A${c} ${c} 0 0 1 ${b - c} ${b}H${a + c}A${c} ${c} 0 0 1 ${a} ${b - c}V${a + c}A${c} ${c} 0 0 1 ${a + c} ${a}Z`;
}

function build(svg, prefs) {
  const add = (tag, attrs) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.append(node);
    return node;
  };
  svg.replaceChildren();
  const corner = CORNER[prefs.shape];
  const ripples = [0, 1, 2].map(() => add("path", { d: outline(118, corner), fill: "none", "stroke-width": 5, opacity: 0, "vector-effect": "non-scaling-stroke" }));
  const track = add("path", { d: outline(153, corner), fill: "none" });
  const length = track.getTotalLength();
  const at = (x) => track.getPointAtLength((x + length) % length);
  const lights = Array.from({ length: LIGHTS }, (_, i) => {
    const s = (i / LIGHTS) * length;
    const p = at(s);
    if (prefs.lights === "dots") return add("line", { x1: p.x, y1: p.y, x2: p.x + 0.01, y2: p.y, "stroke-width": 10, "stroke-linecap": "round" });
    if (prefs.lights === "line") { const e = at(s + length / LIGHTS + 0.8); return add("line", { x1: p.x, y1: p.y, x2: e.x, y2: e.y, "stroke-width": 9 }); }
    const [q, o] = [at(s + 1), at(s - 1)];
    const h = Math.hypot(q.x - o.x, q.y - o.y) || 1;
    const [nx, ny] = [((q.y - o.y) / h) * 8, (-(q.x - o.x) / h) * 8];
    return add("line", { x1: p.x - nx, y1: p.y - ny, x2: p.x + nx, y2: p.y + ny, "stroke-width": 5, "stroke-linecap": "round" });
  });
  track.remove();
  return { lights, ripples };
}

// How brightly light `i` shines, 0 to 1, `t` seconds into a phase.
function shine(phase, wait, i, t, still) {
  if (phase === "done") return still || Math.min(i, LIGHTS - i) / (LIGHTS / 2) <= t / 0.6 ? 1 : 0;
  if (phase === "unsure") return 1;
  if (phase === "ring") return still || (Math.floor(t * 5) + i) % 2 ? 1 : 0.15;
  if (phase !== "find") return 0;
  if (still) return 1;
  if (wait === "fill") { const q = (t % 2.4) / 1.2; return (q < 1 ? i / LIGHTS < q : i / LIGHTS > q - 1) ? 1 : 0; }
  if (wait === "sparkle") return Math.max(0, Math.sin(t * 4 + i * i * 2.3));
  if (wait === "ripples") return 0.25 + 0.25 * Math.sin(t * 5);
  const head = t * 30;
  const tail = (from) => 1 - (((((from - i) % LIGHTS) + LIGHTS) % LIGHTS) / 15);
  return Math.max(0, tail(head), tail(head + LIGHTS / 2));
}

// phase: ready | find | ring | done | unsure | bad
export function Dial({ prefs, phase, label, onPress }) {
  const svg = useRef(null);
  const drawn = useRef(null);
  useEffect(() => { drawn.current = build(svg.current, prefs); }, [prefs.shape, prefs.lights]);
  useEffect(() => {
    const color = paint(prefs);
    const lit = phase === "done" ? color.ok : color.go;
    const still = calm();
    const began = performance.now();
    let frame = 0;
    const draw = (now) => {
      const t = Math.max(0, now - began) / 1000;
      const { lights, ripples } = drawn.current;
      lights.forEach((light, i) => { light.style.stroke = mix(lit, color.off, Math.min(1, shine(phase, prefs.wait, i, t, still))); });
      const rippling = prefs.wait === "ripples" && !still && (phase === "find" || phase === "ring");
      ripples.forEach((ripple, i) => {
        const q = (t / 1.5 + i / 3) % 1;
        const z = 1 + q * 0.42;
        ripple.style.stroke = lit;
        ripple.setAttribute("opacity", rippling ? 1 - q : 0);
        ripple.setAttribute("transform", `translate(${170 - 170 * z} ${170 - 170 * z}) scale(${z})`);
      });
      // Nothing moves at rest, so nothing uses the battery.
      if (!still && (phase === "find" || phase === "ring" || (phase === "done" && t < 0.7))) frame = requestAnimationFrame(draw);
    };
    draw(began);
    return () => cancelAnimationFrame(frame);
  }, [phase, prefs.wait, prefs.shape, prefs.lights, prefs.color, prefs.bg, prefs.style]);
  const { pattern } = paint(prefs);
  // The pattern spreads out from behind the button, so rings and rays start there.
  return html`<div class="stage">${pattern && html`<div class="pattern" style=${pattern}></div>`}<div class=${cx("dial", `shape-${prefs.shape}`, `style-${prefs.style}`, (phase === "find" || phase === "ring") && "down", phase === "ring" && "shaking")}>
    ${pattern && html`<div class="plate"></div>`}
    <svg viewBox="0 0 340 340" aria-hidden="true" ref=${svg}></svg>
    <button type="button" class="push" onClick=${onPress}>${label}</button>
  </div></div>`;
}
