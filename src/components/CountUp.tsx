"use client";
// Counts a figure up from zero when it first appears: "1,832+" and "₹40.28 Cr" keep their prefix,
// suffix, grouping and decimals. Renders the final value on the server and without JavaScript,
// and stays still for people who ask for reduced motion.
import { useEffect, useRef, useState } from "react";

export default function CountUp({ value, ms = 1100 }: { value: string | number; ms?: number }) {
  const text = typeof value === "number" ? value.toLocaleString("en-IN") : value;
  const m = /^(\D*?)([\d,]*\.?\d+)(.*)$/.exec(text);
  const [shown, setShown] = useState(text);
  const el = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!m || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const [, pre, num, post] = m;
    const target = Number(num.replace(/,/g, ""));
    const decimals = num.includes(".") ? num.split(".")[1].length : 0;
    const grouped = num.includes(",");
    const format = (n: number) => pre + (grouped ? n.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : n.toFixed(decimals)) + post;
    let raf = 0;
    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / ms);
        setShown(format(target * (1 - Math.pow(1 - t, 3)))); // ease-out
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      setShown(format(0));
      raf = requestAnimationFrame(tick);
    };
    // Start when the number scrolls into view
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { threshold: 0.4 });
    if (el.current) io.observe(el.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, ms]);

  return <span ref={el} aria-label={text}><span aria-hidden="true">{shown}</span></span>;
}
