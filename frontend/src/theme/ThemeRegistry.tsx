"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import {
  CssBaseline,
  ThemeProvider,
  createTheme,
  type PaletteMode,
} from "@mui/material";

interface ColorModeContextValue {
  mode: PaletteMode;
  darkMode: boolean;
  toggleDarkMode: (e?: React.MouseEvent<HTMLElement>) => void;
}

const ColorModeContext = createContext<ColorModeContextValue>({
  mode: "light",
  darkMode: false,
  toggleDarkMode: () => {},
});

export function useColorMode() {
  return useContext(ColorModeContext);
}

export function createSupalaiTheme(mode: PaletteMode) {
  const isDark = mode === "dark";

  return createTheme({
    palette: {
      mode,
      primary: {
        main: isDark ? "#E6C567" : "#604320",
        light: isDark ? "#F5DF99" : "#A97638",
        dark: isDark ? "#C89B3C" : "#362612",
        contrastText: isDark ? "#362612" : "#FFFFFF",
      },
      secondary: {
        main: "#C89B3C",
        light: "#F0D588",
        dark: "#9A7422",
        contrastText: "#362612",
      },
      background: {
        default: isDark ? "#1E150A" : "#F6F1EA",
        paper: isDark ? "#342411" : "rgba(255, 255, 255, 0.68)",
      },
      text: {
        primary: isDark ? "#F5F3EE" : "#473218",
        secondary: isDark ? "#ACA093" : "#746D65",
      },
      divider: isDark
        ? "rgba(212, 175, 55, 0.14)"
        : "rgba(96, 67, 32, 0.08)",
      error: {
        main: isDark ? "#FB7185" : "#E11D48",
      },
      warning: {
        main: isDark ? "#FBBF24" : "#D97706",
      },
      success: {
        main: isDark ? "#F0D588" : "#604320",
      },
    },
    shape: {
      borderRadius: 16,
    },
    typography: {
      fontFamily:
        'var(--font-jakarta), var(--font-thai), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      h1: {
        fontWeight: 600,
        letterSpacing: "-0.03em",
      },
      h2: {
        fontWeight: 600,
        letterSpacing: "-0.025em",
      },
      h3: {
        fontWeight: 600,
        letterSpacing: "-0.015em",
      },
      button: {
        textTransform: "none",
        fontWeight: 600,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: isDark ? "#1E150A" : "#F6F1EA",
            color: isDark ? "#F5F3EE" : "#473218",
            overflowX: "hidden",
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: isDark
            ? {
                backgroundImage: "none",
              }
            : {
                backgroundColor: "rgba(255, 255, 255, 0.66)",
                backgroundImage:
                  "linear-gradient(150deg, rgba(255, 255, 255, 0.84) 0%, rgba(255, 255, 255, 0.52) 100%)",
                backdropFilter: "blur(18px) saturate(145%)",
                WebkitBackdropFilter: "blur(18px) saturate(145%)",
              },
          outlined: isDark
            ? {}
            : {
                borderColor: "rgba(255, 255, 255, 0.88)",
                boxShadow:
                  "0 12px 34px -12px rgba(96, 67, 32, 0.14), 0 2px 10px -2px rgba(96, 67, 32, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 0 0 1px rgba(96, 67, 32, 0.06)",
              },
        },
      },
      MuiButtonBase: {
        styleOverrides: {
          root: {
            fontFamily: "inherit",
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 9999,
            paddingLeft: 18,
            paddingRight: 18,
            transition:
              "transform 180ms cubic-bezier(0.22,1,0.36,1), background-color 200ms ease, border-color 200ms ease, box-shadow 200ms ease",
            "&:active": {
              transform: "scale(0.97)",
            },
          },
          containedPrimary: isDark
            ? {
                background: "linear-gradient(90deg, #E6C567 0%, #C89B3C 100%)",
                color: "#362612",
                "&:hover": {
                  background: "linear-gradient(90deg, #F0D588 0%, #D4AF37 100%)",
                },
              }
            : {
                backgroundColor: "#604320",
                color: "#FFFFFF",
                border: "1px solid rgba(212, 175, 55, 0.28)",
                "&:hover": {
                  backgroundColor: "#875F2D",
                },
              },
          outlined: {
            borderColor: isDark
              ? "rgba(212, 175, 55, 0.22)"
              : "rgba(96, 67, 32, 0.12)",
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 26,
            border: isDark
              ? "1px solid rgba(212, 175, 55, 0.22)"
              : "1px solid rgba(255, 255, 255, 0.9)",
            backgroundColor: isDark ? "#342411" : "rgba(255, 255, 255, 0.88)",
            backdropFilter: isDark ? undefined : "blur(22px) saturate(150%)",
            WebkitBackdropFilter: isDark ? undefined : "blur(22px) saturate(150%)",
            boxShadow: isDark
              ? "0 32px 72px -12px rgba(0, 0, 0, 0.85)"
              : "0 28px 64px -14px rgba(96, 67, 32, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.95)",
          },
        },
      },
      MuiBackdrop: {
        styleOverrides: {
          root: {
            backgroundColor: "rgba(32, 22, 11, 0.48)",
            backdropFilter: "blur(6px)",
          },
          invisible: {
            backgroundColor: "transparent",
            backdropFilter: "none",
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: isDark ? "#281C0D" : "rgba(251, 247, 242, 0.9)",
            backdropFilter: isDark ? undefined : "blur(22px) saturate(145%)",
            WebkitBackdropFilter: isDark ? undefined : "blur(22px) saturate(145%)",
            borderLeft: isDark
              ? "1px solid rgba(212, 175, 55, 0.22)"
              : "1px solid rgba(255, 255, 255, 0.88)",
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 9999,
            fontWeight: 600,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 14,
            "& fieldset": {
              borderColor: isDark
                ? "rgba(212, 175, 55, 0.2)"
                : "rgba(96, 67, 32, 0.14)",
            },
            "&:hover fieldset": {
              borderColor: isDark
                ? "rgba(240, 213, 136, 0.45)"
                : "rgba(96, 67, 32, 0.3)",
            },
          },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: "rgba(48, 34, 16, 0.94)",
            color: "#FFFFFF",
            fontSize: 12,
            fontWeight: 500,
            borderRadius: 12,
            padding: "6px 12px",
            border: "1px solid rgba(240, 213, 136, 0.2)",
            backdropFilter: "blur(12px)",
            boxShadow: "0 12px 30px -6px rgba(0, 0, 0, 0.55)",
          },
        },
      },
    },
  });
}

// Pre-build both Supalai Prestige MUI 7 themes ONCE at module load for instant 0ms switching!
const LIGHT_THEME = createSupalaiTheme("light");
const DARK_THEME = createSupalaiTheme("dark");

export function ThemeRegistry({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<PaletteMode>("light");
  const modeRef = useRef<PaletteMode>("light");
  const isAnimatingRef = useRef(false);

  const toggleDarkMode = useCallback((e?: React.MouseEvent<HTMLElement>) => {
    if (isAnimatingRef.current) return;
    const current = modeRef.current;
    const nextMode: PaletteMode = current === "dark" ? "light" : "dark";
    const toDark = nextMode === "dark";

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    };

    const root = document.documentElement;

    if (!doc.startViewTransition) {
      root.classList.add("theme-fallback-fade");
      modeRef.current = nextMode;
      setMode(nextMode);
      root.classList.toggle("dark", toDark);
      window.setTimeout(() => root.classList.remove("theme-fallback-fade"), 360);
      return;
    }

    const rect = e?.currentTarget?.getBoundingClientRect();
    const hasPointer = Boolean(e && (e.clientX > 0 || e.clientY > 0));
    const useRectCenter = rect && rect.width <= 64;
    const x = useRectCenter
      ? rect.left + rect.width / 2
      : hasPointer && e
      ? e.clientX
      : rect
      ? rect.left + rect.width / 2
      : window.innerWidth - 180;
    const y = useRectCenter
      ? rect.top + rect.height / 2
      : hasPointer && e
      ? e.clientY
      : rect
      ? rect.top + rect.height / 2
      : 36;

    const maxRadius =
      Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      ) + 8;

    isAnimatingRef.current = true;
    root.classList.remove("vt-to-dark", "vt-to-light");
    root.classList.add("theme-transitioning", toDark ? "vt-to-dark" : "vt-to-light");

    const transition = doc.startViewTransition(() => {
      modeRef.current = nextMode;
      flushSync(() => {
        setMode(nextMode);
        root.classList.toggle("dark", toDark);
      });
    });

    transition.ready
      .then(() => {
        const clipPath = [
          `circle(0px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`,
          `circle(${maxRadius.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`,
        ];

        root.animate(
          {
            clipPath: toDark ? clipPath : [...clipPath].reverse(),
          },
          {
            duration: 720,
            easing: "cubic-bezier(0.65, 0, 0.35, 1)",
            fill: "both",
            pseudoElement: toDark
              ? "::view-transition-new(root)"
              : "::view-transition-old(root)",
          }
        );
      })
      .catch(() => {
        // Fallback if transition skipped
      });

    transition.finished.finally(() => {
      root.classList.remove("theme-transitioning", "vt-to-dark", "vt-to-light");
      isAnimatingRef.current = false;
    });
  }, []);

  const theme = mode === "dark" ? DARK_THEME : LIGHT_THEME;
  const ctxValue = useMemo(
    () => ({ mode, darkMode: mode === "dark", toggleDarkMode }),
    [mode, toggleDarkMode]
  );

  return (
    <AppRouterCacheProvider options={{ key: "mui" }}>
      <ColorModeContext.Provider value={ctxValue}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          {children}
        </ThemeProvider>
      </ColorModeContext.Provider>
    </AppRouterCacheProvider>
  );
}
