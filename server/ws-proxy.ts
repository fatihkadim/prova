// Freya WS proxy: tarayıcı → ws://localhost:WS_PROXY_PORT → Freya (Authorization başlığıyla).
// FREYA_API_KEY gerçek API anahtarıdır; tarayıcıya ASLA gitmez (proje.md 3.1).
// Yalnızca izinli site kökenlerinden (Origin) gelen bağlantılar kabul edilir: başka bir site, ziyaretçinin
// tarayıcısı üzerinden bu aktarıcıya bağlanıp operatörün Freya anahtarıyla ücretli tanıma yaptıramaz.
import { WebSocketServer, WebSocket, type RawData } from "ws";

export interface ProxyOptions {
  port: number; upstreamUrl: string; apiKey: string; host?: string;
  /** İzinli Origin başlıkları (ör. "http://localhost:3000"). Boş liste: hiçbir bağlantı kabul edilmez. */
  allowedOrigins: string[];
}

/** Tek mesajın üst sınırı (ses parçaları küçüktür) ve Freya açılana kadar bekletilecek en fazla mesaj. */
export const MAX_PAYLOAD = 1024 * 1024;
export const MAX_PENDING = 200;

/** "a, b" biçimindeki listeden izinli kökenleri ayıklar (sondaki "/" atılır). */
export function parseOrigins(list: string | undefined): string[] {
  return (list ?? "").split(",").map((x) => trimSlash(x.trim())).filter(Boolean);
}

const trimSlash = (s: string) => s.replace(/\/+$/, "");

export interface RunningProxy { port: number; close(): Promise<void> }

export function startWsProxy(opts: ProxyOptions): Promise<RunningProxy> {
  return new Promise((resolve, reject) => {
    const allowed = new Set(opts.allowedOrigins.map(trimSlash));
    const wss = new WebSocketServer({
      port: opts.port,
      host: opts.host ?? "127.0.0.1",
      maxPayload: MAX_PAYLOAD,
      // İzinsiz köken 403 (yasak) ile reddedilir; kimlik eksikliği değil, bu siteden bağlantıya izin yok.
      verifyClient: (info: { origin: string }, done: (ok: boolean, code?: number, message?: string) => void) =>
        allowed.has(trimSlash(String(info.origin ?? ""))) ? done(true) : done(false, 403, "Forbidden"),
    });
    wss.on("error", reject);
    wss.on("listening", () => {
      const addr = wss.address();
      const port = typeof addr === "object" && addr ? addr.port : opts.port;
      resolve({
        port,
        close: () =>
          new Promise<void>((res) => {
            for (const c of wss.clients) c.terminate();
            wss.close(() => res());
          }),
      });
    });

    wss.on("connection", (client) => {
      const pending: { data: RawData; isBinary: boolean }[] = [];
      const upstream = new WebSocket(opts.upstreamUrl, { headers: { Authorization: `Bearer ${opts.apiKey}` } });

      const sendError = (message: string) => {
        if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify({ type: "error", message }));
      };

      upstream.on("open", () => {
        for (const m of pending.splice(0)) upstream.send(m.data, { binary: m.isBinary });
      });
      upstream.on("message", (data, isBinary) => {
        if (client.readyState === WebSocket.OPEN) client.send(data, { binary: isBinary });
      });
      upstream.on("error", (e) => sendError(`Freya bağlantı hatası: ${e.message}`));
      upstream.on("close", (code) => {
        if (client.readyState === WebSocket.OPEN) {
          if (code !== 1000) sendError(`Freya bağlantısı kapandı (${code})`);
          client.close();
        }
      });

      client.on("message", (data, isBinary) => {
        if (upstream.readyState === WebSocket.OPEN) upstream.send(data, { binary: isBinary });
        else if (upstream.readyState === WebSocket.CONNECTING) {
          if (pending.length >= MAX_PENDING) {
            sendError("Freya bağlantısı açılmadan çok fazla veri geldi.");
            client.close(1008);
            return;
          }
          pending.push({ data, isBinary });
        }
      });
      // Çok büyük mesaj (maxPayload) ya da bozuk çerçeve bağlantıda hata yayar; dinlenmezse süreç çöker.
      // Bağlantı zaten kapanır; "close" aşağıda Freya bağlantısını da kapatır.
      client.on("error", (e) => console.warn(`[ws-proxy] istemci bağlantı hatası: ${e.message}`));
      client.on("close", () => {
        if (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING) upstream.close();
      });
    });
  });
}

// `tsx server/ws-proxy.ts` ile doğrudan çalıştırılınca:
const isMain = process.argv[1] && /ws-proxy\.ts$/.test(process.argv[1]);
if (isMain) {
  const port = Number(process.env.WS_PROXY_PORT ?? 3001);
  const apiKey = process.env.FREYA_API_KEY ?? "";
  if (!apiKey) console.warn("[ws-proxy] FREYA_API_KEY boş — Freya bağlantıları reddedilecek.");
  const allowedOrigins = parseOrigins(process.env.WS_ALLOWED_ORIGINS ?? "http://localhost:3000,http://127.0.0.1:3000");
  startWsProxy({ port, upstreamUrl: process.env.FREYA_STT_WS_URL ?? "wss://stt.freyavoice.ai/v1/audio/stream", apiKey, allowedOrigins })
    .then((p) => console.log(`[ws-proxy] ws://127.0.0.1:${p.port} → Freya (izinli kökenler: ${allowedOrigins.join(", ") || "yok"})`))
    .catch((e: unknown) => {
      console.error("[ws-proxy] başlatılamadı:", e);
      process.exit(1);
    });
}
