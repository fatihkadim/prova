// Güvenlik: Freya WS proxy — FREYA_API_KEY tarayıcıya gitmez (proje.md 3.1, 18.2). msw kullanılmaz (yerel ws).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { WebSocket, WebSocketServer } from "ws";
import type { IncomingMessage } from "node:http";
import { startWsProxy, type RunningProxy } from "@/server/ws-proxy";

const ORIGIN = "http://localhost:3000";

describe("Freya WS proxy", () => {
  let upstream: WebSocketServer;
  let upstreamPort = 0;
  let proxy: RunningProxy;
  let lastUpgrade: IncomingMessage | null = null;
  const received: string[] = [];

  beforeAll(async () => {
    upstream = new WebSocketServer({ port: 0, host: "127.0.0.1" });
    await new Promise<void>((r) => upstream.on("listening", () => r()));
    upstreamPort = (upstream.address() as { port: number }).port;
    upstream.on("connection", (sock, reqMsg) => {
      lastUpgrade = reqMsg;
      sock.on("message", (data, isBinary) => {
        received.push(isBinary ? `bin:${(data as Buffer).length}` : data.toString());
        if (!isBinary && data.toString().includes('"eof"')) sock.send(JSON.stringify({ type: "result", text: "tamam" }));
        if (!isBinary && data.toString().includes('"config"')) sock.send(JSON.stringify({ type: "partial", text: "Mer" }));
        if (!isBinary && data.toString().includes('"kopar"')) sock.close(1011);
      });
    });
    proxy = await startWsProxy({ port: 0, upstreamUrl: `ws://127.0.0.1:${upstreamPort}/v1/audio/stream`, apiKey: "FREYA-GIZLI", allowedOrigins: [ORIGIN] });
  });
  afterAll(async () => {
    await proxy.close();
    await new Promise<void>((r) => upstream.close(() => r()));
  });

  function connect(origin: string | null = ORIGIN): Promise<{ ws: WebSocket; messages: string[] }> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${proxy.port}`, origin ? { origin } : {});
      const messages: string[] = [];
      ws.on("message", (d) => messages.push(d.toString()));
      ws.on("open", () => resolve({ ws, messages }));
      ws.on("error", reject);
    });
  }
  const waitFor = async (cond: () => boolean, ms = 2000) => {
    const t0 = Date.now();
    while (!cond()) {
      if (Date.now() - t0 > ms) throw new Error("zaman aşımı");
      await new Promise((r) => setTimeout(r, 10));
    }
  };

  it("Freya'ya Authorization başlığıyla bağlanır, URL'de token yok; mesajları iki yönde aktarır", async () => {
    const { ws, messages } = await connect();
    ws.send(JSON.stringify({ type: "config", sample_rate: 16000 }));
    ws.send(Buffer.alloc(6400));
    ws.send(JSON.stringify({ type: "eof" }));
    await waitFor(() => messages.length >= 2);
    expect(lastUpgrade!.headers.authorization).toBe("Bearer FREYA-GIZLI");
    expect(lastUpgrade!.url).not.toContain("token");
    expect(received).toEqual(['{"type":"config","sample_rate":16000}', "bin:6400", '{"type":"eof"}']);
    expect(messages.map((m) => JSON.parse(m).type)).toEqual(["partial", "result"]);
    expect(messages.join("")).not.toContain("FREYA-GIZLI");
    ws.close();
  });

  it("Freya bağlantısı koparsa tarayıcıya error iletilir", async () => {
    const { ws, messages } = await connect();
    ws.send(JSON.stringify({ type: "kopar" }));
    await waitFor(() => messages.some((m) => m.includes('"error"')));
    expect(JSON.parse(messages.find((m) => m.includes('"error"'))!)).toMatchObject({ type: "error" });
    ws.close();
  });

  it("izinsiz kökenden (başka site) ya da Origin'siz bağlantı reddedilir; Freya'ya hiç bağlanılmaz", async () => {
    const before = received.length;
    let upgrades = 0;
    const onConn = () => { upgrades++; };
    upstream.on("connection", onConn);
    await expect(connect("https://kotu-site.example")).rejects.toThrow(/403/);
    // null: Origin başlığı hiç gönderilmez (undefined varsayılan ORIGIN'e düşerdi)
    await expect(connect(null)).rejects.toThrow(/403/);
    upstream.off("connection", onConn);
    expect(upgrades).toBe(0);
    expect(received.length).toBe(before);
  });

  it("izinli köken sondaki eğik çizgiyle de eşleşir; çok büyük mesaj bağlantıyı kapatır", async () => {
    const { ws } = await connect(`${ORIGIN}/`);
    const closed = new Promise<number>((r) => ws.on("close", (code) => r(code)));
    ws.on("error", () => {});
    ws.send(Buffer.alloc(1024 * 1024 + 1));
    expect(await closed).toBe(1009);
  });
});
