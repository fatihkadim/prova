export {};
// Bütün bench'leri sırayla çalıştırır. Tek tek: npm run bench:tts | bench:stt | bench:live | bench:roundtrip | bench:cost
const order = ["bench-tts", "bench-postcall-stt", "bench-live-stt", "bench-roundtrip", "bench-cost"];
for (const name of order) {
  console.log(`\n=== ${name} ===`);
  try {
    await import(`./${name}.ts`);
  } catch (e) {
    console.error(`${name} başarısız:`, e);
  }
}
