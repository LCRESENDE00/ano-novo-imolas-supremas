"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, ChevronLeft, ChevronRight, MessageCircle, Play, Send, Trash2, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { uploadToBucket } from "@/lib/upload-client";
import { LIMITS } from "@/lib/filetype";
import { dateTime } from "@/lib/utils";
import { fetchAll, useLikes } from "@/lib/useLikes";
import { LikeButton } from "@/components/LikeButton";
import { EmptyState, Spinner } from "@/components/ui";
import type { Memory } from "@/lib/memories";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];

type Comment = { id: string; memory_id: string; body: string; author_name: string | null; user_id: string; created_at: string };

export function MemoriesClient({ memories, userId, isAdmin }: { memories: Memory[]; userId: string; isAdmin: boolean }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const likes = useLikes(supabase, "memory_likes", "memory_id", userId);
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");

  useEffect(() => {
    likes.load();
    fetchAll<Comment>((from, to) => supabase.from("memory_comments").select("*").order("created_at").order("id").range(from, to))
      .then(setComments)
      .catch(() => toast.error("Erro ao carregar comentários."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, memories]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((o) => (o === null ? o : Math.min(memories.length - 1, o + 1)));
      if (e.key === "ArrowLeft") setOpen((o) => (o === null ? o : Math.max(0, o - 1)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, memories.length]);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return toast.error("Escolha uma foto ou vídeo.");
    const isVid = VIDEO_TYPES.includes(file.type);
    setUploading(true);
    try {
      const path = await uploadToBucket(supabase, "memories", file, [...IMAGE_TYPES, ...VIDEO_TYPES], isVid ? LIMITS.memoryVideo : LIMITS.memoryImage);
      const res = await fetch("/api/memories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path, caption }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      toast.success("Memória publicada! 📸");
      setFile(null);
      setCaption("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao publicar.");
    } finally {
      setUploading(false);
    }
  }

  async function comment(memoryId: string) {
    const body = newComment.trim();
    if (!body) return;
    const { data, error } = await supabase.from("memory_comments").insert({ memory_id: memoryId, body, user_id: userId }).select().single();
    if (error) return toast.error("Não foi possível comentar.");
    setComments((c) => [...c, data as Comment]);
    setNewComment("");
  }

  async function deleteComment(id: string) {
    const { error } = await supabase.from("memory_comments").delete().eq("id", id);
    if (error) return toast.error("Não foi possível remover.");
    setComments((c) => c.filter((x) => x.id !== id));
  }

  async function deleteMemory(m: Memory) {
    if (!confirm("Excluir esta memória?")) return;
    const { error } = await supabase.from("memories").delete().eq("id", m.id);
    if (error) return toast.error("Não foi possível excluir.");
    await supabase.storage.from("memories").remove([m.media_path]);
    setOpen(null);
    toast.success("Memória excluída.");
    router.refresh();
  }

  const current = open !== null ? memories[open] : null;
  const commentCount = (id: string) => comments.filter((c) => c.memory_id === id).length;

  return (
    <div className="space-y-6">
      <form onSubmit={publish} className="card flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="m-file" className="label">Foto (até 15 MB) ou vídeo (até 50 MB)</label>
          <label htmlFor="m-file" className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-gold/40 bg-night-700 px-4 py-3 text-sm text-silver hover:border-gold">
            <Upload size={18} className="text-gold" /> {file ? <span className="truncate text-neutral-100">{file.name}</span> : "Escolher arquivo"}
          </label>
          <input id="m-file" type="file" className="sr-only" accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(",")} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        <div className="flex-1">
          <label htmlFor="m-cap" className="label">Legenda</label>
          <input id="m-cap" className="input" maxLength={300} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Aquele momento…" />
        </div>
        <button className="btn-gold" disabled={uploading}>{uploading ? <Spinner /> : <Camera size={16} />} Publicar</button>
      </form>

      {memories.length === 0 && <EmptyState>Nenhuma memória ainda. As melhores fotos da virada vão morar aqui ✨</EmptyState>}

      <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
        {memories.map((m, i) => (
          <button key={m.id} onClick={() => setOpen(i)} className="group relative mb-3 block w-full overflow-hidden rounded-xl ring-1 ring-white/10 focus-visible:ring-gold" aria-label={`Abrir memória de ${m.author_name}`}>
            {m.media_type === "image" ? (
              <img src={m.url} alt={m.caption || `Foto de ${m.author_name}`} loading="lazy" className="w-full transition duration-500 group-hover:scale-105" />
            ) : (
              <div className="relative">
                <video src={m.url} muted preload="metadata" className="w-full" />
                <Play className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow" size={36} />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent p-2 text-left text-xs opacity-0 transition group-hover:opacity-100">
              <span className="truncate">{m.author_name}</span>
              <span className="flex items-center gap-2">♥ {likes.count(m.id)} <MessageCircle size={12} /> {commentCount(m.id)}</span>
            </div>
          </button>
        ))}
      </div>

      {current && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/95 lg:flex-row" role="dialog" aria-modal="true" aria-label="Memória em tela cheia">
          <div className="relative flex flex-1 items-center justify-center p-4">
            <button className="absolute right-4 top-4 rounded-full bg-white/10 p-2" onClick={() => setOpen(null)} aria-label="Fechar"><X /></button>
            {open! > 0 && <button className="absolute left-2 rounded-full bg-white/10 p-2" onClick={() => setOpen(open! - 1)} aria-label="Anterior"><ChevronLeft /></button>}
            {open! < memories.length - 1 && <button className="absolute right-2 rounded-full bg-white/10 p-2" onClick={() => setOpen(open! + 1)} aria-label="Próxima"><ChevronRight /></button>}
            {current.media_type === "image" ? (
              <img src={current.url} alt={current.caption || "Memória"} className="max-h-[70vh] max-w-full rounded-lg object-contain lg:max-h-[90vh]" />
            ) : (
              <video src={current.url} controls autoPlay className="max-h-[70vh] max-w-full rounded-lg lg:max-h-[90vh]" />
            )}
          </div>
          <aside className="flex max-h-[40vh] w-full flex-col border-t border-white/10 bg-night-800 lg:max-h-none lg:w-96 lg:border-l lg:border-t-0">
            <div className="space-y-2 border-b border-white/10 p-4">
              <p className="font-semibold text-gold-light">{current.author_name}</p>
              <p className="text-xs text-silver">{dateTime(current.created_at)}</p>
              {current.caption && <p className="text-sm">{current.caption}</p>}
              <div className="flex items-center gap-2">
                <LikeButton liked={likes.liked(current.id)} count={likes.count(current.id)} onToggle={() => likes.toggle(current.id)} />
                {(current.user_id === userId || isAdmin) && (
                  <button className="btn-danger px-3 py-1" onClick={() => deleteMemory(current)}><Trash2 size={14} /> Excluir</button>
                )}
              </div>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {comments.filter((c) => c.memory_id === current.id).map((c) => (
                <div key={c.id} className="text-sm">
                  <span className="font-semibold text-gold-light">{c.author_name}</span> {c.body}
                  {(c.user_id === userId || isAdmin) && (
                    <button className="ml-2 text-xs text-silver-dark hover:text-red-300" onClick={() => deleteComment(c.id)}>remover</button>
                  )}
                </div>
              ))}
            </div>
            <form className="flex gap-2 border-t border-white/10 p-3" onSubmit={(e) => { e.preventDefault(); comment(current.id); }}>
              <input className="input" placeholder="Comentar…" maxLength={500} value={newComment} onChange={(e) => setNewComment(e.target.value)} aria-label="Escrever comentário" />
              <button className="btn-gold px-3" aria-label="Enviar comentário"><Send size={16} /></button>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
