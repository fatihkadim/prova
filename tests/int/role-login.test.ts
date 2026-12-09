// Eğitmen girişi: şifre değişince eski çerezler geçersiz, yanlış şifre sınırı istemci başına, gövde boyutu sınırlı.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/role/route";
import { INSTRUCTOR_COOKIE, signInstructor, verifyInstructor } from "@/lib/role-auth";
import { resetRateLimitsForTests } from "@/lib/rate-limit";
import { setEnv } from "../msw";

let restore: () => void = () => {};
beforeEach(() => {
  resetRateLimitsForTests();
  restore = setEnv({ INSTRUCTOR_PASSWORD: "dogru-sifre" });
});
afterEach(() => restore());

function login(password: string, ip: string) {
  return POST(
    new Request("http://localhost/api/role", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify({ role: "egitmen", name: "Hoca", password }),
    }),
  );
}

describe("eğitmen çerezi", () => {
  it("şifre değişince daha önce verilmiş çerez geçersiz olur", () => {
    const cookie = `${INSTRUCTOR_COOKIE}=${signInstructor("Hoca")}`;
    expect(verifyInstructor(cookie)).toBe("Hoca");
    const back = setEnv({ INSTRUCTOR_PASSWORD: "yeni-sifre" });
    try {
      expect(verifyInstructor(cookie)).toBeNull();
    } finally {
      back();
    }
    expect(verifyInstructor(cookie)).toBe("Hoca");
  });
});

describe("yanlış şifre sınırı", () => {
  it("bir istemcinin yanlış denemeleri başka istemcileri kilitlemez", async () => {
    for (let i = 0; i < 10; i++) expect((await login("yanlis", "203.0.113.1")).status).toBe(401);
    expect((await login("yanlis", "203.0.113.1")).status).toBe(429);
    expect((await login("dogru-sifre", "203.0.113.1")).status).toBe(429);

    expect((await login("yanlis", "198.51.100.7")).status).toBe(401);
    const ok = await login("dogru-sifre", "198.51.100.7");
    expect(ok.status).toBe(200);
    expect(ok.headers.get("set-cookie")).toContain(INSTRUCTOR_COOKIE);
  });
});

describe("gövde boyutu", () => {
  it("çok büyük istek 413 ile reddedilir", async () => {
    const res = await POST(
      new Request("http://localhost/api/role", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role: "egitmen", name: "Hoca", password: "x".repeat(10_000) }),
      }),
    );
    expect(res.status).toBe(413);
  });
});
