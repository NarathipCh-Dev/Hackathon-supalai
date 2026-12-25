/** ช่องกรอกหลักฐานของแต่ละงาน ใช้ร่วมกันทั้งหน้าต่างปิดงานและหน้าลิงก์ทำเสร็จ */
export function evidenceField(code: string | null | undefined, evidenceType: string | undefined) {
  if (code === "IT_CREATE_ACCOUNT")
    return { key: "companyEmail", type: "email", label: "อีเมลบริษัทที่สร้างให้", placeholder: "เช่น palm.s@company.example", required: true };
  if (evidenceType === "serial")
    return { key: "serial", type: "text", label: "Serial Number / เลขอุปกรณ์", placeholder: "เช่น PF3X-0001", required: true };
  if (evidenceType === "score")
    return { key: "score", type: "number", label: "คะแนนสอบ 0-100", placeholder: "เช่น 85", required: true };
  return {
    key: "note",
    type: "text",
    label: evidenceType && evidenceType !== "none" ? "บันทึก / หลักฐาน" : "บันทึกเพิ่มเติม (ไม่บังคับ)",
    placeholder: "ระบุรายละเอียด...",
    required: Boolean(evidenceType && evidenceType !== "none"),
  };
}

export function buildEvidence(
  field: ReturnType<typeof evidenceField>,
  value: string
): Record<string, unknown> | undefined {
  const text = value.trim();
  if (!text) return undefined;
  return { [field.key]: field.type === "number" ? Number(text) : text };
}
