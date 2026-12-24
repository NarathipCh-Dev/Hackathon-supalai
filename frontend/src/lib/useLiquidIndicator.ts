"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

interface LiquidOptions {
  axis?: "x" | "y";
  /** Leading edge spring stiffness (shoots ahead like liquid front) */
  leadStiffness?: number;
  leadDamping?: number;
  /** Trailing edge spring stiffness (lags behind like a stretchy water tail) */
  trailStiffness?: number;
  trailDamping?: number;
  /** Volume-conserving cross-axis thinning at peak stretch */
  squashFactor?: number;
  /** Re-binds & snaps when container remounts (e.g. drawer/drilldown toggle) */
  rebindKey?: string | boolean | number;
}

/**
 * Zero-re-render 60/120fps 2-spring liquid droplet indicator hook.
 * Leading edge rockets ahead while trailing edge stretches behind like flowing water/mercury,
 * thinning on the cross-axis to preserve droplet volume and settling with a soft liquid wobble.
 */
export function useLiquidIndicator<T extends string>(
  activeKey: T,
  options: LiquidOptions = {}
) {
  const {
    axis = "x",
    leadStiffness = 320,
    leadDamping = 30,
    trailStiffness = 115,
    trailDamping = 19,
    squashFactor = 0.3,
    rebindKey,
  } = options;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLDivElement | null>(null);
  const accentRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<T, HTMLElement>>(new Map());
  const activeKeyRef = useRef<T>(activeKey);
  activeKeyRef.current = activeKey;

  const physicsRef = useRef({
    initialized: false,
    start: 0,
    end: 0,
    vStart: 0,
    vEnd: 0,
    targetStart: 0,
    targetEnd: 0,
    movingForward: true,
    rafId: 0,
    lastTime: 0,
  });

  const setItemRef = useCallback(
    (key: T) => (el: HTMLElement | null) => {
      if (el) itemRefs.current.set(key, el);
      else itemRefs.current.delete(key);
    },
    []
  );

  const applyDom = useCallback(
    (start: number, end: number, targetLen: number) => {
      const ind = indicatorRef.current;
      const minPos = Math.min(start, end);
      const len = Math.max(14, Math.abs(end - start));
      const stretch = Math.max(0, len - targetLen) / Math.max(targetLen, 1);
      // Volume-preserving liquid droplet thinning while stretching across tabs!
      const crossScale = Math.max(0.74, 1 - stretch * squashFactor);

      if (ind) {
        ind.style.opacity = "1";
        if (axis === "x") {
          ind.style.transform = `translate3d(${minPos.toFixed(2)}px, 0, 0) scaleY(${crossScale.toFixed(3)})`;
          ind.style.width = `${len.toFixed(2)}px`;
        } else {
          ind.style.transform = `translate3d(0, ${minPos.toFixed(2)}px, 0) scaleX(${crossScale.toFixed(3)})`;
          ind.style.height = `${len.toFixed(2)}px`;
        }
      }

      const acc = accentRef.current;
      if (acc) {
        acc.style.opacity = "1";
        if (axis === "y") {
          // Elongates like a glowing neon liquid droplet as it flows vertically!
          const accLen = Math.max(20, len * 0.6);
          const accOffset = minPos + (len - accLen) / 2;
          const accWidthScale = Math.max(0.75, 1 - stretch * 0.22);
          acc.style.transform = `translate3d(0, ${accOffset.toFixed(2)}px, 0) scaleX(${accWidthScale.toFixed(3)})`;
          acc.style.height = `${accLen.toFixed(2)}px`;
        }
      }
    },
    [axis, squashFactor]
  );

  const measureKey = useCallback(
    (key: T) => {
      const container = containerRef.current;
      const activeEl = itemRefs.current.get(key);
      if (!container || !activeEl) return null;

      if (axis === "x") {
        const start = activeEl.offsetLeft;
        const end = start + activeEl.offsetWidth;
        return { start, end };
      } else {
        const start = activeEl.offsetTop;
        const end = start + activeEl.offsetHeight;
        return { start, end };
      }
    },
    [axis]
  );

  const animateTo = useCallback(
    (targetStart: number, targetEnd: number, instant = false) => {
      const p = physicsRef.current;
      if (p.rafId) {
        cancelAnimationFrame(p.rafId);
        p.rafId = 0;
      }

      if (instant || !p.initialized) {
        p.initialized = true;
        p.start = targetStart;
        p.end = targetEnd;
        p.vStart = 0;
        p.vEnd = 0;
        p.targetStart = targetStart;
        p.targetEnd = targetEnd;
        applyDom(targetStart, targetEnd, Math.max(1, targetEnd - targetStart));
        return;
      }

      const prevMid = (p.start + p.end) / 2;
      const nextMid = (targetStart + targetEnd) / 2;
      p.movingForward = nextMid >= prevMid;
      p.targetStart = targetStart;
      p.targetEnd = targetEnd;
      p.lastTime = performance.now();

      const step = (now: number) => {
        const dt = Math.min(0.032, Math.max(0.004, (now - p.lastTime) / 1000));
        p.lastTime = now;

        // Leading edge shoots ahead fast; trailing edge drags behind like liquid water!
        const kStart = p.movingForward ? trailStiffness : leadStiffness;
        const cStart = p.movingForward ? trailDamping : leadDamping;
        const kEnd = p.movingForward ? leadStiffness : trailStiffness;
        const cEnd = p.movingForward ? leadDamping : trailDamping;

        const aStart = kStart * (p.targetStart - p.start) - cStart * p.vStart;
        const aEnd = kEnd * (p.targetEnd - p.end) - cEnd * p.vEnd;

        p.vStart += aStart * dt;
        p.vEnd += aEnd * dt;
        p.start += p.vStart * dt;
        p.end += p.vEnd * dt;

        // Soft containment inside track so liquid never clips past container bounds
        const container = containerRef.current;
        if (container) {
          const maxBound =
            axis === "x" ? container.scrollWidth : container.scrollHeight;
          if (p.start < 0) {
            p.start = 0;
            p.vStart *= -0.25;
          }
          if (p.end > maxBound) {
            p.end = maxBound;
            p.vEnd *= -0.25;
          }
        }

        const targetLen = Math.max(1, p.targetEnd - p.targetStart);
        applyDom(p.start, p.end, targetLen);

        const settled =
          Math.abs(p.targetStart - p.start) < 0.25 &&
          Math.abs(p.targetEnd - p.end) < 0.25 &&
          Math.abs(p.vStart) < 0.8 &&
          Math.abs(p.vEnd) < 0.8;

        if (settled) {
          p.start = p.targetStart;
          p.end = p.targetEnd;
          p.vStart = 0;
          p.vEnd = 0;
          p.rafId = 0;
          applyDom(p.start, p.end, targetLen);
        } else {
          p.rafId = requestAnimationFrame(step);
        }
      };

      p.rafId = requestAnimationFrame(step);
    },
    [applyDom, leadDamping, leadStiffness, trailDamping, trailStiffness]
  );

  // Trigger liquid water-flow animation ONLY when activeKey changes!
  useLayoutEffect(() => {
    const m = measureKey(activeKey);
    if (!m) return;
    animateTo(m.start, m.end, !physicsRef.current.initialized);
  }, [activeKey, animateTo, measureKey]);

  // Re-snap ONLY on container remount (rebindKey) or actual resize — NEVER on activeKey change!
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const snapCurrent = () => {
      // Don't interrupt an active liquid flight!
      if (physicsRef.current.rafId) return;
      const m = measureKey(activeKeyRef.current);
      if (m) animateTo(m.start, m.end, true);
    };

    // Initial snap on mount or rebindKey (e.g. sidebar drilldown closed or modal opened)
    const initial = measureKey(activeKeyRef.current);
    if (initial && !physicsRef.current.rafId) {
      animateTo(initial.start, initial.end, true);
    }

    let prevWidth = container.clientWidth;
    let prevHeight = container.clientHeight;
    let resizeRaf = 0;
    const ro = new ResizeObserver(() => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (
          container.clientWidth !== prevWidth ||
          container.clientHeight !== prevHeight
        ) {
          prevWidth = container.clientWidth;
          prevHeight = container.clientHeight;
          snapCurrent();
        }
      });
    });
    ro.observe(container);

    if (typeof document !== "undefined" && document.fonts) {
      document.fonts.ready.then(snapCurrent);
    }

    return () => {
      ro.disconnect();
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
    };
  }, [animateTo, measureKey, rebindKey]);

  // Cleanup RAF on unmount only
  useEffect(() => {
    return () => {
      if (physicsRef.current.rafId) {
        cancelAnimationFrame(physicsRef.current.rafId);
      }
    };
  }, []);

  return { containerRef, indicatorRef, accentRef, setItemRef };
}
