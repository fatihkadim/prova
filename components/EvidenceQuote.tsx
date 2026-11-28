import type { EvidenceItem } from "@/lib/types";
import { mmssFromSec } from "@/lib/labels";

export function EvidenceQuote({ item }: { item: EvidenceItem }) {
  if (item.evidenceFound === false) {
    return (
      <span className="inline-block rounded-lg border-l-4 border-red-300 bg-red-50 px-3 py-1 text-sm text-red-800" title="Bu alıntı transkriptte bulunamadı">
        kanıtsız alıntı — gösterilmiyor
      </span>
    );
  }
  return (
    <span className="inline-block rounded-lg border-l-4 border-petrol bg-cream px-3 py-1 text-sm" data-testid="evidence">
      “{item.quote}”{item.at !== undefined ? ` · ${mmssFromSec(item.at)}` : ""}
    </span>
  );
}
