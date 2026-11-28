// Oturum ses kaydı YALNIZCA bu sekmenin belleğinde tutulur: sunucuya kaydedilmez, sayfa yenilenince silinir.
// SessionRunner kaydı burada bırakır, karne sayfası (istemci geçişiyle açıldığı için) buradan okur.

const store = new Map<string, Blob>();

export function keepSessionAudio(sessionId: string, blob: Blob) {
  store.clear(); // aynı anda tek oturumun kaydı tutulur
  if (blob.size > 0) store.set(sessionId, blob);
}

export function getSessionAudio(sessionId: string): Blob | undefined {
  return store.get(sessionId);
}
