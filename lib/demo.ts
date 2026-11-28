// DEMO_REPLAY: internet yokken data/demo/demo.json kayıtlı oturumunu göster (proje.md 13).
// "demo" kimliğinin yedeği storage.loadSession içinde; böylece karne, eğitmen onayı ve API aynı yolu kullanır.
import type { Session } from "@/lib/types";
import { loadSession } from "@/lib/storage";

export async function loadSessionOrDemo(id: string): Promise<Session | null> {
  return loadSession(id);
}
