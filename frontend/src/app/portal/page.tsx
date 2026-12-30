import type { Metadata } from "next";
import { PortalPage } from "@/components/PortalPage";

export const metadata: Metadata = {
  title: "Supalai Welcome · พอร์ทัลพนักงานใหม่",
  description: "พอร์ทัลสำหรับพนักงานใหม่ บมจ. ศุภาลัย (C2C Onboarding)",
};

export default function Page() {
  return <PortalPage />;
}
