// OpenAI Realtime transkripsiyon (WebRTC). Sunucu /api/realtime-token ile kısa ömürlü anahtar üretir.
// Yalnızca METİN çıktısı kullanılır. Olay adları sağlayıcı dokümanına göre doğrulanmalı (Açık kararlar).
import { LiveSTTBase } from "./provider";

interface RealtimeEvent { type: string; delta?: string; transcript?: string; item_id?: string }

export class OpenAIRealtimeSTT extends LiveSTTBase {
  name = "openai-realtime" as const;
  private pc: RTCPeerConnection | null = null;
  private partials = new Map<string, string>();

  async start(stream: MediaStream) {
    const tokenRes = await fetch("/api/realtime-token", { method: "POST", body: "{}" });
    if (!tokenRes.ok) throw new Error("Realtime token alınamadı");
    const { clientSecret } = (await tokenRes.json()) as { clientSecret: string };

    const pc = new RTCPeerConnection();
    this.pc = pc;
    for (const track of stream.getAudioTracks()) pc.addTrack(track, stream);
    const dc = pc.createDataChannel("oai-events");
    dc.onmessage = (e) => this.handle(JSON.parse(String(e.data)) as RealtimeEvent);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        this.emitError(new Error(`Realtime bağlantısı: ${pc.connectionState}`));
      }
    };
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    const sdpRes = await fetch("https://api.openai.com/v1/realtime/calls", {
      method: "POST",
      body: offer.sdp,
      headers: { Authorization: `Bearer ${clientSecret}`, "Content-Type": "application/sdp" },
    });
    if (!sdpRes.ok) throw new Error(`Realtime SDP hatası: ${sdpRes.status}`);
    await pc.setRemoteDescription({ type: "answer", sdp: await sdpRes.text() });
  }

  private handle(ev: RealtimeEvent) {
    switch (ev.type) {
      case "input_audio_buffer.speech_started":
        return this.emitSpeech("speech_start");
      case "input_audio_buffer.speech_stopped":
        return this.emitSpeech("speech_end");
      case "conversation.item.input_audio_transcription.delta": {
        const id = ev.item_id ?? "_";
        const text = (this.partials.get(id) ?? "") + (ev.delta ?? "");
        this.partials.set(id, text);
        return this.emitText("partial", text);
      }
      case "conversation.item.input_audio_transcription.completed":
        this.partials.delete(ev.item_id ?? "_");
        return this.emitText("final", ev.transcript ?? "");
      case "error":
        return this.emitError(new Error("Realtime hata olayı"));
    }
  }

  async stop() {
    this.pc?.getSenders().forEach((s) => s.track?.stop());
    this.pc?.close();
    this.pc = null;
  }
}
