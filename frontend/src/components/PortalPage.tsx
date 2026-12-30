"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Box, useMediaQuery } from "@mui/material";
import { GlassSidebar } from "@/components/GlassSidebar";
import { MobilePortalView } from "@/components/MobilePortalView";
import { NewHireWebWorkspace } from "@/components/NewHireWebWorkspace";
import type { NewHireTabId } from "@/components/PortalAiBuddy";
import { avatarName } from "@/lib/avatar";
import { buildNewHirePersonas, type DemoPersona, type NewHireSummary } from "@/lib/types";
import { readView, saveView } from "@/lib/viewState";
import { useColorMode } from "@/theme/ThemeRegistry";

const noop = () => {};
// แยกจากหน้าจอมือถือ เพราะจอคอมมีเมนู "พอร์ทัล" เพิ่มมา
const DESKTOP_VIEW_KEY = "c2c-onboarding:portal-web";

/** /portal: จอคอมมีแถบเมนูของพนักงานใหม่ จอมือถือเป็นหน้าแบบแอปเหมือนเดิม */
export function PortalPage() {
  // 900px = จุดที่แถบด้านข้างเริ่มแสดง (ตรงกับ .workspace-shell)
  const isDesktop = useMediaQuery("(min-width: 900px)", { noSsr: true });
  // ปุ่ม "เปิดเต็มจอมือถือ" ใส่ ?view=phone มา ให้เห็นแบบมือถือแม้เปิดบนจอคอม
  const [forcePhone, setForcePhone] = useState(false);
  const [ready, setReady] = useState(false);
  const [hires, setHires] = useState<NewHireSummary[]>([]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setForcePhone(params.get("view") === "phone");
    setReady(true);
    // เปิดจากลิงก์ของคนใดคนหนึ่ง (?emp=) เห็นแค่ของตัวเอง ไม่ต้องโหลดรายชื่อคนอื่น
    if (params.get("emp")?.trim()) return;
    fetch("/api/portal-people", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then(setHires)
      .catch(noop);
  }, []);

  if (!ready) return null;
  return isDesktop && !forcePhone ? <PortalDesktop hires={hires} /> : <MobilePortalView standalone hires={hires} />;
}

function PortalDesktop({ hires }: { hires: NewHireSummary[] }) {
  const { darkMode, toggleDarkMode } = useColorMode();
  const [linkedEmp] = useState(() => new URLSearchParams(window.location.search).get("emp")?.trim() || null);
  const [employeeId, setEmployeeId] = useState(
    () => linkedEmp ?? readView<{ employeeId: string }>(DESKTOP_VIEW_KEY).employeeId ?? "EMP-DEMO-0001"
  );
  const [tab, setTab] = useState<NewHireTabId>(() => readView<{ tab: NewHireTabId }>(DESKTOP_VIEW_KEY).tab ?? "home");
  const [expanded, setExpanded] = useState(() => window.innerWidth >= 1200);
  const [linkedName, setLinkedName] = useState<string | null>(null);

  useEffect(() => saveView(DESKTOP_VIEW_KEY, { employeeId, tab }), [employeeId, tab]);

  useEffect(() => {
    if (!linkedEmp) return;
    fetch(`/api/portal-home?emp=${encodeURIComponent(linkedEmp)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setLinkedName(d?.name ?? null))
      .catch(noop);
  }, [linkedEmp]);

  const persona = useMemo<DemoPersona>(() => {
    const found = buildNewHirePersonas(hires).find((p) => p.employeeId === employeeId);
    if (found) return found;
    const label = linkedName ?? "พนักงานใหม่";
    return {
      email: `newhire:${employeeId}`,
      label,
      roleLabel: "พนักงานใหม่",
      shortCode: avatarName(label),
      accent: "from-amber-400 to-blue-900",
      isNewHire: true,
      employeeId,
    };
  }, [hires, employeeId, linkedName]);

  const selectPersona = useCallback((p: DemoPersona) => {
    if (!p.employeeId) return;
    setEmployeeId(p.employeeId);
    setTab("home");
  }, []);

  return (
    <Box sx={{ position: "relative", minHeight: "100vh", width: "100%" }}>
      <Box aria-hidden className="ambient-aura" />
      <GlassSidebar
        portalOnly
        activeTab="portal"
        onSelectTab={noop}
        newHireTab={tab}
        onSelectNewHireTab={setTab}
        expanded={expanded}
        onToggleExpand={() => setExpanded((v) => !v)}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        currentPersona={persona}
        onSelectPersona={selectPersona}
        newHires={hires}
        onSelectHire={noop}
        hrWaitingCount={0}
        openTaskCount={0}
        notifCount={0}
        avgReadiness={0}
        onOpenSearch={noop}
        onOpenImportModal={noop}
      />
      <Box className={`workspace-shell ${expanded ? "is-expanded" : "is-collapsed"}`}>
        <Box component="main" sx={{ mx: "auto", maxWidth: 1380, px: { xs: 3, lg: 4 }, pt: 3, pb: 12 }}>
          <NewHireWebWorkspace
            key={employeeId}
            employeeId={employeeId}
            employeeLabel={persona.label}
            roleLabel={persona.roleLabel}
            activeTab={tab}
            onSelectTab={setTab}
          />
        </Box>
      </Box>
    </Box>
  );
}
