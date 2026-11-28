// Testlerde isteği yapanı taklit eden çerezler: rıza vermiş bir cihaz ve eğitmen.
import { POST as consentPOST } from "@/app/api/consent/route";
import { INSTRUCTOR_COOKIE as SIGNED, signInstructor } from "@/lib/role-auth";

/** Açık rıza verir; dönen cihaz çerezini "prova-cihaz=..." olarak döndürür. */
export async function consentCookie(): Promise<string> {
  const res = await consentPOST(new Request("http://test/api/consent", { method: "POST", body: JSON.stringify({ processing: true, transfer: true }) }));
  const set = res.headers.get("set-cookie");
  if (!set) throw new Error("rıza çerezi gelmedi");
  return set.split(";")[0]!;
}

/** Sunucunun imzaladığı geçerli eğitmen çerezi (giriş yapmış eğitmen). */
export const INSTRUCTOR_COOKIE = `prova-rol=egitmen; prova-ad=Test%20Hoca; ${SIGNED}=${signInstructor("Test Hoca")}`;

/** İmzasız, elle yazılmış eğitmen çerezi: sunucu bunu eğitmen saymamalı. */
export const FORGED_INSTRUCTOR_COOKIE = "prova-rol=egitmen; prova-ad=Sahte%20Hoca";
