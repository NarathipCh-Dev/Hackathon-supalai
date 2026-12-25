export type Tone = { bg: string; fg: string; darkBg: string; darkFg: string };

// โทนพาสเทล ตัวหนังสือเข้มสีเดียวกันให้อ่านง่าย มีไอคอนคู่กันเพื่อไม่ต้องแยกด้วยสีอย่างเดียว
export const GREEN: Tone = { bg: "#E3F1E7", fg: "#2F6B45", darkBg: "rgba(110,190,140,0.18)", darkFg: "#A9DDBB" };
export const AMBER: Tone = { bg: "#FBF0D5", fg: "#80590F", darkBg: "rgba(230,185,90,0.18)", darkFg: "#F0D59A" };
export const ROSE: Tone = { bg: "#FAE4E4", fg: "#9A3B43", darkBg: "rgba(230,120,130,0.18)", darkFg: "#F2B3B8" };
export const GRAY: Tone = { bg: "#ECEDEF", fg: "#5A6472", darkBg: "rgba(255,255,255,0.09)", darkFg: "#B6C0CE" };
export const BLUE: Tone = { bg: "#E2ECF7", fg: "#35597F", darkBg: "rgba(120,170,225,0.18)", darkFg: "#B0CEEC" };
