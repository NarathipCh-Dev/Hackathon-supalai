/** คนและแท็บล่าสุดของพอร์ทัล ใช้ร่วมกันทั้งหน้าจอคอมและมือถือ */
export const PORTAL_VIEW_KEY = "c2c-onboarding:portal";

/**
 * จำหน้าล่าสุดไว้ใน sessionStorage: กด F5 แล้วกลับมาที่เดิม
 * แยกตามแท็บเบราว์เซอร์ จึงเปิดหลายแท็บเป็นคนละบทบาทพร้อมกันได้
 */
export function readView<T extends object>(key: string): Partial<T> {
  try {
    return (JSON.parse(sessionStorage.getItem(key) ?? "{}") ?? {}) as Partial<T>;
  } catch {
    return {};
  }
}

export function saveView(key: string, value: object) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // เบราว์เซอร์ปิด storage: ใช้งานได้ตามปกติ แค่ไม่จำหน้าล่าสุด
  }
}

/** เรียกซ้ำเป็นช่วงๆ เฉพาะตอนที่แท็บเปิดดูอยู่ และเรียกทันทีเมื่อกลับมาที่แท็บ */
export function pollWhileVisible(fn: () => void, ms = 5000): () => void {
  const tick = () => {
    if (document.visibilityState === "visible") fn();
  };
  const timer = window.setInterval(tick, ms);
  document.addEventListener("visibilitychange", tick);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", tick);
  };
}
