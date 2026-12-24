"use client";

import { useEffect, useState } from "react";

/**
 * Keeps a modal/drawer/popover mounted long enough for its exit animation to play smoothly.
 * Returns { mounted, visible } where:
 * - `mounted`: whether to render in DOM
 * - `visible`: toggles CSS enter/exit state (delayed 1 frame on mount so CSS transitions always fire!)
 */
export function useAnimatedPresence(isOpen: boolean, exitMs = 240) {
  const [mounted, setMounted] = useState(isOpen);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    } else {
      setVisible(false);
      const timer = setTimeout(() => {
        setMounted(false);
      }, exitMs);
      return () => clearTimeout(timer);
    }
  }, [isOpen, exitMs]);

  return { mounted, visible };
}
