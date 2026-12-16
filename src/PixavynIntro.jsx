import { useEffect, useRef, useState } from "react";
const logo = "/pixavyn-logo.webp";
import "./PixavynIntro.css";

const NS = "http://www.w3.org/2000/svg";
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

export default function PixavynIntro({ onComplete }) {
  const [out, setOut] = useState(false);
  const arc = useRef(null), spark = useRef(null), mark = useRef(null);
  const word = useRef(null), wordRect = useRef(null), stars = useRef(null);
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    setOut(true);
    setTimeout(() => onComplete && onComplete(), 800);
  };

  useEffect(() => {
    const arcEl = arc.current, st = stars.current;
    const L = arcEl.getTotalLength();
    arcEl.style.strokeDasharray = L;
    st.innerHTML = "";
    for (let i = 0; i < 70; i++) {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", Math.random() * 1536);
      c.setAttribute("cy", Math.random() * 1024);
      c.setAttribute("r", (Math.random() * 1.6 + 0.5).toFixed(2));
      c.setAttribute("fill", "#cfe8ff");
      c._p = Math.random() * 6.28;
      c._s = 0.0006 + Math.random() * 0.0014;
      st.appendChild(c);
    }
    let raf, t0 = performance.now();
    const frame = (now) => {
      const t = now - t0;
      const sa = seg(t, 300, 2300), p = ease(sa);
      const pt = arcEl.getPointAtLength(L * p);
      arcEl.style.strokeDashoffset = L * (1 - p);
      arcEl.setAttribute("opacity", sa > 0 ? (t < 3200 ? 1 : Math.max(0.35, 1 - (t - 3200) / 1500)) : 0);
      const burst = seg(t, 2300, 3000);
      const tw = 1 + Math.sin(t / 60) * 0.15;
      spark.current.setAttribute("transform",
        `translate(${pt.x},${pt.y}) scale(${sa < 1 ? tw : (1 + burst * 2.2) * (1 - burst)})`);
      spark.current.setAttribute("opacity", sa > 0 && burst < 1 ? 1 : 0);
      const m = ease(seg(t, 1200, 2800));
      mark.current.setAttribute("opacity", m);
      mark.current.style.filter = `blur(${(1 - m) * 14}px) brightness(${1 + (1 - m) * 0.8})`;
      const w = ease(seg(t, 2500, 3500));
      word.current.setAttribute("opacity", w);
      wordRect.current.setAttribute("x", 768 - w * 768);
      wordRect.current.setAttribute("width", w * 1536);
      const so = seg(t, 0, 600);
      for (const c of st.childNodes)
        c.setAttribute("opacity", (so * (0.25 + 0.6 * Math.abs(Math.sin(c._p + t * c._s)))).toFixed(3));
      if (t > 4300) finish();
      else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line
  }, []);

  return (
    <div className={`pxi-root${out ? " pxi-out" : ""}`} onClick={finish} title="Click to skip">
      <svg className="pxi-svg" viewBox="0 0 1536 1024" preserveAspectRatio="xMidYMid meet">
        <defs>
          <image id="pxi-logo" width="1536" height="1024" href={logo} />
          <radialGradient id="pxi-fade"><stop offset=".7" stopColor="#fff" /><stop offset="1" stopColor="#000" /></radialGradient>
          <mask id="pxi-m"><rect width="1536" height="1024" fill="url(#pxi-fade)" /></mask>
          <clipPath id="pxi-cMark"><rect width="1536" height="750" /></clipPath>
          <clipPath id="pxi-cWord"><rect ref={wordRect} x="768" y="750" width="0" height="274" /></clipPath>
          <linearGradient id="pxi-trail" gradientUnits="userSpaceOnUse" x1="208" y1="0" x2="1328" y2="0">
            <stop offset="0" stopColor="#7fe9ff" /><stop offset=".5" stopColor="#fff" /><stop offset="1" stopColor="#ff9ad5" />
          </linearGradient>
          <filter id="pxi-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="7" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <radialGradient id="pxi-orb">
            <stop offset="0" stopColor="#fff" /><stop offset=".25" stopColor="#bff4ff" /><stop offset="1" stopColor="#4fd8ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g ref={stars} />
        <g mask="url(#pxi-m)">
          <use ref={mark} href="#pxi-logo" clipPath="url(#pxi-cMark)" opacity="0" />
          <use ref={word} href="#pxi-logo" clipPath="url(#pxi-cWord)" opacity="0" />
        </g>
        <path ref={arc} d="M208 610 A560 540 0 0 1 1328 610" fill="none" stroke="url(#pxi-trail)"
          strokeWidth="5" strokeLinecap="round" filter="url(#pxi-glow)" opacity="0" />
        <g ref={spark} opacity="0">
          <circle r="46" fill="url(#pxi-orb)" />
          <path d="M0-34V34M-34 0H34" stroke="#fff" strokeWidth="2" opacity=".8" />
        </g>
      </svg>
    </div>
  );
}
