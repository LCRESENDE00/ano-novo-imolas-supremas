/* eslint-disable @next/next/no-img-element */
import { ImageIcon } from "lucide-react";

/**
 * Fotos da musa da festa (Andressa Urach). As imagens NÃO vêm embutidas no projeto:
 * o administrador envia, pelo painel, apenas fotos com direito de uso e informa o crédito.
 */
export function MusaGallery({ images, credit, isAdmin }: { images: string[]; credit: string; isAdmin: boolean }) {
  const filled = images.filter(Boolean);
  if (filled.length === 0) {
    return (
      <div className="card flex flex-col items-center justify-center gap-2 border-dashed text-center text-sm text-silver">
        <ImageIcon className="text-gold" />
        <p className="font-display text-lg text-gold-light">Espaço da Musa Suprema</p>
        <p className="max-w-sm text-xs">
          {isAdmin
            ? "Envie aqui fotos da Andressa Urach pelo painel Admin → Site. Use apenas imagens com autorização/licença de uso e informe o crédito."
            : "As fotos oficiais da musa aparecem aqui assim que a organização publicar."}
        </p>
      </div>
    );
  }
  return (
    <figure className="card p-3">
      <div className={`grid gap-3 ${filled.length > 1 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1"}`}>
        {filled.map((src, i) => (
          <img key={i} src={src} alt="Andressa Urach — musa do Ano Novo das Imolas Supremas" className="aspect-[3/4] w-full rounded-xl object-cover ring-1 ring-gold/30" />
        ))}
      </div>
      {credit && <figcaption className="mt-2 text-right text-[11px] text-silver-dark">Foto: {credit}</figcaption>}
    </figure>
  );
}
