import type { Metadata } from "next";
import { MobilePortalView } from "@/components/MobilePortalView";

export const metadata: Metadata = {
  title: "Supalai Welcome · พอร์ทัลพนักงานใหม่",
  description: "พอร์ทัลมือถือสำหรับพนักงานใหม่ บมจ. ศุภาลัย (C2C Onboarding)",
};

export default function StandaloneMobilePortalPage() {
  return <MobilePortalView standalone />;
}
