/**
 * Generates and downloads a clean, print-ready A4 Thai blank document form
 * for Supalai PCL (บมจ. ศุภาลัย) C2C Onboarding so new hires can download,
 * fill/print/sign, and upload back via OCR.
 */

export interface BlankFormParams {
  docName: string;
  employeeName: string;
  dueDateLabel?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildTailoredSection(docName: string): {
  formCode: string;
  subtitle: string;
  bodyHtml: string;
} {
  const lower = docName.toLowerCase();

  if (/สัญญาจ้าง|contract/.test(lower)) {
    return {
      formCode: "SPL-HR-ONB-01",
      subtitle: "แบบฟอร์มสัญญาจ้างงานเบื้องต้น (ฉบับพนักงานใหม่ตรวจสอบและลงนาม)",
      bodyHtml: `
        <div class="section">
          <h3>ส่วนที่ 1 : ข้อมูลการจ้างงานและระยะเวลาทดลองงาน</h3>
          <div class="field-row"><span>ชื่อ-นามสกุล (ผู้รับจ้าง):</span><div class="line"></div></div>
          <div class="field-row"><span>เลขประจำตัวประชาชน:</span><div class="line"></div></div>
          <div class="field-row"><span>ตำแหน่งงาน / ฝ่าย:</span><div class="line"></div></div>
          <div class="field-row"><span>วันเริ่มปฏิบัติงาน:</span><div class="line"></div></div>
          <p class="note">
            * ระยะเวลาทดลองงาน 119 วัน นับจากวันเริ่มปฏิบัติงาน โดยมีการประเมินผลตามรอบ 30 / 60 / 90 และ 119 วัน
            ภายใต้ข้อบังคับการทำงานของ บริษัท ศุภาลัย จำกัด (มหาชน)
          </p>
        </div>
        <div class="section">
          <h3>ส่วนที่ 2 : การลงนามยืนยันข้อตกลง</h3>
          <div class="sign-grid">
            <div class="sign-box">
              <div class="sign-line"></div>
              <div>ลงชื่อ พนักงานใหม่ (ผู้รับจ้าง)</div>
              <div class="small">วันที่ ........ / ........ / ............</div>
            </div>
            <div class="sign-box">
              <div class="sign-line"></div>
              <div>ลงชื่อ ผู้แทนฝ่ายทรัพยากรบุคคล (นายจ้าง)</div>
              <div class="small">วันที่ ........ / ........ / ............</div>
            </div>
          </div>
        </div>
      `,
    };
  }

  if (/บัญชี|ธนาคาร|สมุด|bank|payroll/.test(lower)) {
    return {
      formCode: "SPL-HR-ONB-05",
      subtitle: "แบบฟอร์มแจ้งเลขที่บัญชีธนาคารสำหรับรับเงินเดือน (Payroll)",
      bodyHtml: `
        <div class="section">
          <h3>ข้อมูลบัญชีธนาคาร (ชื่อบัญชีต้องตรงกับชื่อพนักงาน)</h3>
          <div class="field-row"><span>ชื่อธนาคาร / สาขา:</span><div class="line"></div></div>
          <div class="field-row"><span>ชื่อบัญชี (ภาษาไทย):</span><div class="line"></div></div>
          <div class="field-row"><span>เลขที่บัญชีออมทรัพย์:</span><div class="line"></div></div>
        </div>
        <div class="section">
          <h3>พื้นที่แนบสำเนาหน้าสมุดบัญชีธนาคาร (พร้อมเซ็นรับรองสำเนาถูกต้อง)</h3>
          <div class="attach-frame">
            วางสำเนาหน้าสมุดบัญชีธนาคารที่นี่<br/>
            <span class="small">ขีดคร่อมและระบุ: "ใช้เพื่อการโอนเงินเดือน บมจ. ศุภาลัย เท่านั้น"</span>
          </div>
        </div>
      `,
    };
  }

  if (/แพทย์|สุขภาพ|medical|health/.test(lower)) {
    return {
      formCode: "SPL-HR-ONB-07",
      subtitle: "แบบฟอร์มส่งตรวจสุขภาพก่อนเริ่มปฏิบัติงาน (สำหรับโรงพยาบาล/คลินิก)",
      bodyHtml: `
        <div class="section">
          <h3>รายการตรวจสุขภาพพื้นฐานก่อนเริ่มงาน</h3>
          <ul class="checklist">
            <li>ตรวจร่างกายทั่วไปโดยแพทย์ (Physical Examination)</li>
            <li>เอกซเรย์ทรวงอก (Chest X-Ray)</li>
            <li>ตรวจความสมบูรณ์ของเม็ดเลือด (CBC) และตรวจปัสสาวะ (UA)</li>
            <li>ใบรับรองแพทย์ระบุผลการตรวจชัดเจน (อายุไม่เกิน 30 วัน)</li>
          </ul>
        </div>
        <div class="section">
          <h3>ความเห็นแพทย์ผู้ตรวจ</h3>
          <div class="field-row"><span>ผลการตรวจ:</span><div class="line"></div></div>
          <div class="field-row"><span>ชื่อสถานพยาบาล / เลขใบประกอบวิชาชีพ:</span><div class="line"></div></div>
          <div class="sign-grid">
            <div class="sign-box">
              <div class="sign-line"></div>
              <div>ลงชื่อ แพทย์ผู้ตรวจ</div>
              <div class="small">วันที่ ........ / ........ / ............</div>
            </div>
            <div class="sign-box">
              <div class="sign-line"></div>
              <div>ประทับตราสถานพยาบาล</div>
              <div class="small">&nbsp;</div>
            </div>
          </div>
        </div>
      `,
    };
  }

  if (/รูปถ่าย|photo/.test(lower)) {
    return {
      formCode: "SPL-HR-ONB-03",
      subtitle: "แบบฟอร์มแนบรูปถ่ายสำหรับจัดทำบัตรพนักงาน (Employee ID Card)",
      bodyHtml: `
        <div class="section">
          <h3>ข้อกำหนดรูปถ่าย</h3>
          <ul class="checklist">
            <li>รูปถ่ายหน้าตรง ไม่สวมหมวกหรือแว่นตาดำ ถ่ายไว้ไม่เกิน 6 เดือน</li>
            <li>พื้นหลังสีขาวหรือสีอ่อนเรียบ ชุดสุภาพเรียบร้อย</li>
            <li>สามารถถ่ายจากมือถือแล้วอัปโหลดผ่านระบบ OCR ได้ทันที</li>
          </ul>
          <div class="attach-frame" style="height: 180px; width: 150px; margin: 16px auto 0;">
            ติดรูปถ่ายหน้าตรง<br/>ขนาด 1 หรือ 2 นิ้ว
          </div>
        </div>
      `,
    };
  }

  return {
    formCode: "SPL-HR-ONB-DOC",
    subtitle: "ใบปะหน้าและแบบฟอร์มรับรองสำเนาถูกต้อง (ตามมาตรฐาน PDPA)",
    bodyHtml: `
      <div class="section">
        <h3>พื้นที่วางสำเนาเอกสาร : ${escapeHtml(docName)}</h3>
        <div class="attach-frame">
          วางสำเนาเอกสาร "${escapeHtml(docName)}" ให้ชัดเจนครบทุกมุม<br/>
          <span class="small">ระบุข้อความขีดคร่อม: "สำเนาถูกต้อง ใช้เพื่อประกอบการเริ่มงานกับ บมจ. ศุภาลัย เท่านั้น"</span>
        </div>
      </div>
      <div class="section">
        <h3>การรับรองความถูกต้องของข้อมูล</h3>
        <div class="field-row"><span>ชื่อ-นามสกุลผู้รับรอง:</span><div class="line"></div></div>
        <div class="field-row"><span>เบอร์โทรศัพท์ติดต่อ:</span><div class="line"></div></div>
        <div class="sign-grid">
          <div class="sign-box">
            <div class="sign-line"></div>
            <div>ลงชื่อ เจ้าของเอกสาร</div>
            <div class="small">วันที่ ........ / ........ / ............</div>
          </div>
          <div class="sign-box">
            <div class="sign-line"></div>
            <div>เจ้าหน้าที่ HR ผู้ตรวจสอบ</div>
            <div class="small">วันที่ ........ / ........ / ............</div>
          </div>
        </div>
      </div>
    `,
  };
}

export function downloadBlankDocumentForm({
  docName,
  employeeName,
  dueDateLabel,
}: BlankFormParams): string {
  const { formCode, subtitle, bodyHtml } = buildTailoredSection(docName);
  const safeDoc = escapeHtml(docName);
  const safeEmp = escapeHtml(employeeName || "................................................");
  const safeDue = dueDateLabel ? escapeHtml(dueDateLabel) : "ก่อนวันเริ่มงาน";

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>แบบฟอร์มเปล่า — ${safeDoc} | บมจ. ศุภาลัย</title>
  <style>
    @page { size: A4; margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      background: #f2f0eb;
      color: #0d213b;
      font-family: "IBM Plex Sans Thai", "Sarabun", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .toolbar {
      max-width: 794px;
      margin: 0 auto 14px;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .print-btn {
      background: #0d2545;
      color: #f0d588;
      border: 1px solid rgba(212, 175, 55, 0.5);
      border-radius: 999px;
      padding: 8px 18px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .sheet {
      max-width: 794px;
      min-height: 1020px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 14px;
      padding: 36px 40px;
      border-top: 6px solid #0d2545;
      box-shadow: 0 14px 40px rgba(13, 37, 69, 0.12);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #d4af37;
      padding-bottom: 16px;
      margin-bottom: 22px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .badge {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: #0d2545;
      color: #f0d588;
      font-weight: 800;
      font-size: 15px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #d4af37;
    }
    .brand h1 { margin: 0; font-size: 18px; color: #0d2545; }
    .brand p { margin: 2px 0 0; font-size: 12px; color: #8c6d23; font-weight: 600; }
    .meta { text-align: right; font-size: 12px; color: #526075; }
    .meta strong { color: #0d2545; }
    .doc-banner {
      background: #f8f6f0;
      border: 1px solid rgba(212, 175, 55, 0.45);
      border-radius: 10px;
      padding: 14px 18px;
      margin-bottom: 22px;
    }
    .doc-banner h2 { margin: 0; font-size: 17px; color: #0d2545; }
    .doc-banner p { margin: 4px 0 0; font-size: 12.5px; color: #637082; }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 22px;
      font-size: 13px;
    }
    .info-box {
      padding: 10px 14px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
    }
    .info-box span { display: block; font-size: 11px; color: #637082; }
    .info-box strong { color: #0d2545; }
    .section { margin-bottom: 24px; }
    .section h3 {
      margin: 0 0 12px;
      font-size: 14px;
      color: #0d2545;
      border-left: 4px solid #d4af37;
      padding-left: 10px;
    }
    .field-row {
      display: flex;
      align-items: flex-end;
      gap: 10px;
      margin-bottom: 12px;
      font-size: 13px;
    }
    .field-row span { white-space: nowrap; font-weight: 600; }
    .line { flex: 1; border-bottom: 1px dotted #64748b; height: 20px; }
    .attach-frame {
      height: 240px;
      border: 2px dashed #cbd5e1;
      border-radius: 12px;
      background: #fafafa;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      color: #64748b;
      font-size: 13px;
      padding: 16px;
    }
    .checklist { margin: 0; padding-left: 20px; font-size: 13px; line-height: 1.8; }
    .note {
      margin: 12px 0 0;
      font-size: 12px;
      color: #526075;
      background: #f8fafc;
      padding: 10px 12px;
      border-radius: 8px;
    }
    .sign-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 32px;
      margin-top: 32px;
    }
    .sign-box { text-align: center; font-size: 12.5px; }
    .sign-line { border-bottom: 1px solid #334155; height: 42px; margin-bottom: 8px; }
    .small { font-size: 11px; color: #64748b; margin-top: 4px; }
    .footer {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      font-size: 11px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none; }
      .sheet { box-shadow: none; border-radius: 0; padding: 0; min-height: auto; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="print-btn" onclick="window.print()">พิมพ์ / บันทึกเป็น PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <div class="badge">SP</div>
        <div>
          <h1>บริษัท ศุภาลัย จำกัด (มหาชน)</h1>
          <p>Supalai C2C Onboarding · เอกสารประกอบการเริ่มงาน</p>
        </div>
      </div>
      <div class="meta">
        <div>รหัสแบบฟอร์ม: <strong>${formCode}</strong></div>
        <div>เอกสารเปล่าสำหรับกรอก/แนบส่ง</div>
      </div>
    </div>

    <div class="doc-banner">
      <h2>${safeDoc}</h2>
      <p>${subtitle}</p>
    </div>

    <div class="info-grid">
      <div class="info-box">
        <span>ชื่อพนักงานใหม่</span>
        <strong>${safeEmp}</strong>
      </div>
      <div class="info-box">
        <span>กำหนดส่งเอกสารภายใน</span>
        <strong>${safeDue}</strong>
      </div>
    </div>

    ${bodyHtml}

    <div class="footer">
      <span>บมจ. ศุภาลัย · ฝ่ายทรัพยากรบุคคล (C2C Onboarding)</span>
      <span>ข้อมูลส่วนบุคคลได้รับความคุ้มครองตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA)</span>
    </div>
  </div>
</body>
</html>`;

  const cleanFileName = `Supalai_Form_${docName
    .replace(/[\\/:*?"<>|()]/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 36)}.html`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = cleanFileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return cleanFileName;
}
