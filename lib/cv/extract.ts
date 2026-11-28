// CV dosyasından düz metin: PDF (unpdf), Word .docx (mammoth) ya da düz metin.
// Yalnızca sunucuda çalışır. Dosya diske yazılmaz; metin kişisel veriler maskelenip kısaltılarak döner.
import { maskPII } from "@/lib/privacy/mask";
import { CV_TEXT_MAX } from "./plan";

export class CvReadError extends Error {}

type Kind = "pdf" | "docx" | "txt";

function kindOf(name: string, type: string, head: Uint8Array): Kind | null {
  // İçerik imzası uzantıdan önce gelir: PDF "%PDF", docx bir ZIP ("PK").
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return "pdf";
  const lower = name.toLowerCase();
  if (head[0] === 0x50 && head[1] === 0x4b && (lower.endsWith(".docx") || type.includes("officedocument.wordprocessingml"))) return "docx";
  if (lower.endsWith(".txt") || type.startsWith("text/plain")) return "txt";
  return null;
}

/** Fazla boşlukları ve kontrol karakterlerini temizler; Türkçe harfler olduğu gibi kalır. */
export function normalizeCvText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/[ \t ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractCvText(file: Blob, name: string): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = kindOf(name, file.type, bytes.subarray(0, 4));
  if (!kind) throw new CvReadError("Desteklenmeyen dosya. CV'nizi PDF, Word (.docx) ya da metin (.txt) olarak yükleyin.");
  let raw = "";
  try {
    if (kind === "pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      raw = (await extractText(pdf, { mergePages: true })).text;
    } else if (kind === "docx") {
      const mammoth = await import("mammoth");
      raw = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
    } else {
      raw = new TextDecoder("utf-8").decode(bytes);
    }
  } catch {
    throw new CvReadError("Dosya okunamadı. Bozuk ya da şifreli olabilir; başka bir kopyasını deneyin.");
  }
  const text = normalizeCvText(raw);
  if (text.replace(/\s/g, "").length < 80) {
    throw new CvReadError("CV'de okunabilir yazı bulunamadı. Taranmış (resim) bir PDF olabilir; metin içeren bir PDF ya da Word dosyası yükleyin.");
  }
  return maskPII(text).slice(0, CV_TEXT_MAX);
}
