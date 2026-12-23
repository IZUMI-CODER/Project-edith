// The button and the lights around it. The lights say what's going on; the words always
// say it too.
import { cx, html, useEffect, useRef } from "../core/ui.js";
import { COLORS, mix, paint } from "../core/prefs.js";

const LIGHTS = 48;
const REST = 5; // seconds from one glint to the next
const CORNER = { round: 1, soft: 0.72, square: 0.38 };

// Bits flying out from the middle: a few on pressing, a crowd when someone answers.
function burst(stage, colors, count, reach) {
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("i");
    bit.className = "bit";
    const size = 7 + Math.random() * 11;
    Object.assign(bit.style, { width: `${size}px`, height: `${i % 3 ? size : size * 0.45}px`, background: colors[i % colors.length], borderRadius: i % 3 === 1 ? "50%" : "2px" });
    stage.append(bit);
    const angle = (i / count) * 2 * Math.PI + Math.random() * 0.5;
    const far = reach * (0.55 + Math.random() * 0.6);
    const [x, y] = [Math.cos(angle) * far, Math.sin(angle) * far];
    bit.animate([
      { transform: "translate(-50%, -50%) scale(.4)", opacity: 1 },
      { transform: `translate(${x}px, ${y}px) rotate(${Math.random() * 500}deg) scale(1)`, opacity: 1, offset: 0.55, easing: "ease-in" },
      { transform: `translate(${x * 1.15}px, ${y + reach * 0.7}px) rotate(${Math.random() * 900}deg) scale(.7)`, opacity: 0 },
    ], { duration: 1100 + Math.random() * 700, easing: "cubic-bezier(.1,.8,.3,1)" }).onfinish = () => bit.remove();
  }
}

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
function shine(phase, wait, i, t, still, loud) {
  // The voice climbs both sides from the bottom, like a sound meter.
  if (phase === "listen") return Math.abs(((i + LIGHTS / 2) % LIGHTS) - LIGHTS / 2) / (LIGHTS / 2) >= 1 - loud ? 1 : 0;
  if (phase === "found") return still || t < 0.12 || t > 0.24 ? 1 : 0;
  // At rest, a glint runs round once in a while.
  if (phase === "ready") { if (still) return 0; const at = (t % REST) * 44 - i; return at > 0 && at < 9 ? (1 - at / 9) * 0.9 : 0; }
  if (phase === "done") return still || Math.min(i, LIGHTS - i) / (LIGHTS / 2) <= t / 0.6 ? 1 : 0;
  if (phase === "unsure") return still ? 1 : 0.55 + 0.45 * Math.sin(t * 3);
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

// phase: ready | listen | find | found | ring | done | unsure | bad
// loud: tells how loud the voice is now, while listening.
export function Dial({ prefs, phase, label, onPress, loud }) {
  const svg = useRef(null);
  const drawn = useRef(null);
  const stage = useRef(null);
  const last = useRef(phase);
  useEffect(() => { drawn.current = build(svg.current, prefs); }, [prefs.shape, prefs.lights]);
  useEffect(() => {
    const color = paint(prefs);
    const lit = phase === "done" ? color.ok : color.go;
    const still = prefs.motion === "calm";
    const began = performance.now();
    let frame = 0;
    let nap = 0;
    let level = 0;
    if (last.current !== phase && !still) {
      const size = stage.current.offsetWidth;
      const colors = [color.cap, lit, COLORS[prefs.second] || color.edge];
      if (phase === "find") { burst(stage.current, colors, 16, size * 0.75); navigator.vibrate?.(30); }
      if (phase === "done") { burst(stage.current, [...colors, "#ffd23f", "#ff5d8f", "#3cc9a0"], 60, size * 0.95); navigator.vibrate?.([40, 60, 40]); }
    }
    last.current = phase;
    // The pattern is always drifting; while an alert is out it races.
    const backdrop = stage.current.querySelector(".pattern")?.getAnimations?.()[0];
    if (backdrop) backdrop.playbackRate = phase === "ring" ? 7 : phase === "find" || phase === "found" ? 4 : 1;
    const draw = (now) => {
      const t = Math.max(0, now - began) / 1000;
      const { lights, ripples } = drawn.current;
      if (phase === "listen") level = Math.max(loud?.() || 0, level * 0.88);
      lights.forEach((light, i) => { light.style.stroke = mix(lit, color.off, Math.min(1, shine(phase, prefs.wait, i, t, still, level))); });
      const rippling = prefs.wait === "ripples" && !still && (phase === "find" || phase === "ring");
      ripples.forEach((ripple, i) => {
        const q = (t / 1.5 + i / 3) % 1;
        const z = 1 + q * 0.42;
        ripple.style.stroke = lit;
        ripple.setAttribute("opacity", rippling ? 1 - q : 0);
        ripple.setAttribute("transform", `translate(${170 - 170 * z} ${170 - 170 * z}) scale(${z})`);
      });
      const again = () => { frame = requestAnimationFrame(draw); };
      if (phase === "listen" || (!still && (["find", "ring", "unsure"].includes(phase) || (["done", "found"].includes(phase) && t < 0.7)))) again();
      // Between glints nothing is drawn, so waiting costs no battery.
      else if (!still && phase === "ready") { if (t % REST < 1.4) again(); else nap = setTimeout(again, (REST - (t % REST)) * 1000); }
    };
    draw(began);
    return () => { cancelAnimationFrame(frame); clearTimeout(nap); };
  }, [phase, prefs.wait, prefs.shape, prefs.lights, prefs.color, prefs.bg, prefs.style, prefs.pattern, prefs.second, prefs.motion]);
  const { pattern } = paint(prefs);
  // The pattern spreads out from behind the button, so rings and rays start there.
  return html`<div class="stage" ref=${stage}>${pattern && html`<div class=${`pattern moves-${prefs.pattern}`} key=${prefs.pattern} style=${pattern}></div>`}<div class=${cx("dial", `shape-${prefs.shape}`, `style-${prefs.style}`, ["find", "found", "ring"].includes(phase) && "down", phase === "listen" && "listening", phase === "ring" && "shaking")}>
    ${pattern && html`<div class="plate"></div>`}
    <svg viewBox="0 0 340 340" aria-hidden="true" ref=${svg}></svg>
    <button type="button" class="push" onClick=${onPress}><span key=${label}>${label}</span></button>
  </div></div>`;
}
