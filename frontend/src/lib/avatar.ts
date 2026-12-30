/** ชื่อในวงกลมโปรไฟล์: ใช้ชื่อหน้าเต็ม ("ฟ้า ฝึกงาน" -> "ฟ้า") ไม่ตัดกลางสระหรือวรรณยุกต์ */
export function avatarName(name: string): string {
  const first = name.trim().split(/[\s(]+/)[0];
  if (!first) return "—";
  const letters = [...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(first)].map((s) => s.segment);
  return letters.length > 8 ? `${letters.slice(0, 7).join("")}…` : first;
}

/** ขนาดตัวอักษรที่ทำให้ชื่อพอดีวงกลม: สระบน/ล่างและวรรณยุกต์ไม่กินความกว้าง */
export function avatarFont(text: string, diameter: number): number {
  const width = text.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, "").length || 1;
  return Math.round(Math.min(diameter * 0.32, (diameter * 0.78) / (width * 0.62)) * 10) / 10;
}
