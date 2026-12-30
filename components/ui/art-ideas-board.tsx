"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Plus,
  X,
  ImagePlus,
  ArrowLeft,
  Lightbulb,
  Loader2,
  Eye,
  EyeOff,
  Trash2,
  Shield,
  Lock,
  Globe,
  Sparkles,
  Flame,
  ExternalLink,
  Check,
  Users,
} from "lucide-react"
import type { ArtIdea, ArtIdeaIntent, ArtIdeaSeries } from "@/lib/art-ideas"

const MAX_TEXT = 280
const MAX_CONTACT = 80
const TAPES = ["bg-[#f96e03]/70", "bg-amber-200/80", "bg-rose-200/80", "bg-sky-200/80", "bg-lime-200/80"]
const VOTES_STORAGE_KEY = "amart_idea_votes_v1"

const SERIES_OPTIONS: { id: ArtIdeaSeries; label: string }[] = [
  { id: "yoga", label: "Yoga" },
  { id: "shibari", label: "Shibari" },
  { id: "botanica", label: "Botánica" },
  { id: "figura", label: "Figura" },
  { id: "maternidad", label: "Maternidad" },
  { id: "otra", label: "Otra" },
]

const SERIES_LABELS: Record<ArtIdeaSeries, string> = {
  yoga: "Yoga",
  shibari: "Shibari",
  botanica: "Botánica",
  figura: "Figura",
  maternidad: "Maternidad",
  otra: "Otra",
}

const INSPIRATION_CHIPS = [
  "Asana en contraluz",
  "Piel + fruta tropical",
  "Tensión de cuerdas",
  "Claroscuro de espalda",
]

type FilterKey = "all" | ArtIdeaSeries | "done" | "private"

function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

/** Stable pseudo-random from id so SSR and client agree. */
function seeded(id: string, mod: number) {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return Math.abs(h) % mod
}

function timeAgo(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "ahora"
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`
  return new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short" })
}

interface AdminActions {
  onToggleHidden: (idea: ArtIdea) => void
  onLinkArtwork: (idea: ArtIdea) => void
  onDelete: (idea: ArtIdea) => void
  busy: boolean
}

function Polaroid({
  idea,
  index,
  admin,
  voted,
  onVote,
  onSelect,
}: {
  idea: ArtIdea
  index: number
  admin?: AdminActions
  voted: boolean
  onVote: (idea: ArtIdea) => void
  onSelect: (idea: ArtIdea) => void
}) {
  const rot = (seeded(idea.id, 9) - 4) * 0.9
  const tape = TAPES[seeded(idea.id + "t", TAPES.length)]
  const canVote = !idea.hidden && !idea.isPrivate

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 30, rotate: 0, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, rotate: rot, scale: 1 }}
      transition={{ type: "spring", stiffness: 180, damping: 18, delay: Math.min(index, 12) * 0.03 }}
      whileHover={{ rotate: 0, scale: 1.03, zIndex: 10 }}
      onClick={() => onSelect(idea)}
      className={`relative mb-8 break-inside-avoid cursor-zoom-in bg-white p-3 pb-4 shadow-[0_8px_24px_-8px_rgba(30,24,16,0.35)] border border-stone-200/80 ${
        idea.hidden ? "opacity-55 grayscale" : ""
      }`}
    >
      {/* Top badges */}
      <div className="absolute left-2 top-2 z-10 flex flex-wrap gap-1">
        {idea.isPrivate && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#1E1810] px-2 py-0.5 font-mono text-[10px] text-amber-200 shadow-sm">
            <Lock className="h-2.5 w-2.5" /> Privada
          </span>
        )}
        {idea.hidden && (
          <span className="rounded-full bg-[#1E1810] px-2 py-0.5 font-mono text-[10px] text-white shadow-sm">
            Oculta
          </span>
        )}
        {idea.artworkId && (
          <a
            href={`/?obra=${encodeURIComponent(idea.artworkId)}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 rounded-full bg-[#f96e03] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1E1810] shadow-sm hover:bg-[#1E1810] hover:text-white transition-colors"
            title="Ver obra terminada en la galería"
          >
            <Sparkles className="h-2.5 w-2.5" /> Hecha obra #{idea.artworkId}
          </a>
        )}
      </div>

      <span
        aria-hidden
        className={`absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-[-3deg] ${tape} shadow-sm`}
      />

      {idea.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={idea.imageUrl}
          alt={idea.text ? `Idea de ${idea.name}: ${idea.text.slice(0, 60)}` : `Referencia de ${idea.name}`}
          loading="lazy"
          className="w-full aspect-square object-cover bg-stone-100"
        />
      ) : (
        <div className="w-full aspect-square bg-[#FFF8EC] flex items-center justify-center p-5">
          <p className="font-serif text-lg leading-snug text-[#1E1810] text-center whitespace-pre-wrap break-words">
            “{idea.text}”
          </p>
        </div>
      )}

      {idea.imageUrl && idea.text && (
        <p className="mt-3 font-serif text-[15px] leading-snug text-[#1E1810] whitespace-pre-wrap break-words">
          {idea.text}
        </p>
      )}

      {(idea.series || idea.intent === "collaborate") && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {idea.series && (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-[10px] text-[#575250]">
              {SERIES_LABELS[idea.series]}
            </span>
          )}
          {idea.intent === "collaborate" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 font-mono text-[10px] text-[#9a4604]">
              <Users className="h-2.5 w-2.5" /> Quiere crear juntos
            </span>
          )}
        </div>
      )}

      {admin && idea.contact && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-2.5 flex items-center gap-1.5 rounded-md bg-amber-50/90 border border-amber-200/70 px-2 py-1 font-mono text-[10px] text-[#1E1810] break-all"
        >
          <Lock className="h-3 w-3 shrink-0 text-[#f96e03]" />
          <span>{idea.contact}</span>
        </div>
      )}

      <footer className="mt-3 flex items-center justify-between gap-2 text-[11px] font-mono text-[#575250]">
        <div className="min-w-0 truncate">
          <span>— {idea.name}</span>
          <span className="mx-1 text-stone-300">·</span>
          <span className="text-[10px] text-stone-400">{timeAgo(idea.createdAt)}</span>
        </div>
        {canVote && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onVote(idea)
            }}
            aria-label={voted ? "Quitar apoyo" : "Quiero ver esta obra"}
            title={voted ? "Quitar apoyo" : "Quiero ver esta obra"}
            className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-mono transition-all active:scale-90 ${
              voted
                ? "bg-[#f96e03]/15 text-[#c85500] border border-[#f96e03]/40 font-bold"
                : "bg-stone-100/90 text-[#575250] border border-transparent hover:border-stone-300"
            }`}
          >
            <Flame className={`h-3 w-3 ${voted ? "fill-[#f96e03] text-[#f96e03]" : ""}`} />
            <span>{idea.votes || 0}</span>
          </button>
        )}
      </footer>

      {admin && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-3 flex gap-1.5 border-t border-dashed border-stone-200 pt-2"
        >
          <button
            type="button"
            disabled={admin.busy}
            onClick={() => admin.onToggleHidden(idea)}
            className="flex flex-1 items-center justify-center gap-1 rounded-full border border-stone-200 py-1 font-mono text-[10px] hover:border-[#f96e03] disabled:opacity-50"
            title={idea.hidden ? "Mostrar en el muro" : "Ocultar del muro"}
          >
            {idea.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            {idea.hidden ? "Mostrar" : "Ocultar"}
          </button>
          <button
            type="button"
            disabled={admin.busy}
            onClick={() => admin.onLinkArtwork(idea)}
            className="flex flex-1 items-center justify-center gap-1 rounded-full border border-amber-200 bg-amber-50/70 py-1 font-mono text-[10px] text-[#9a4604] hover:border-[#f96e03] disabled:opacity-50"
            title="Marcar como hecha obra y enlazar número"
          >
            <Sparkles className="h-3 w-3" />
            {idea.artworkId ? `#${idea.artworkId}` : "Obra"}
          </button>
          <button
            type="button"
            disabled={admin.busy}
            onClick={() => admin.onDelete(idea)}
            className="flex items-center justify-center rounded-full border border-red-200 px-2 py-1 font-mono text-[10px] text-red-600 hover:bg-red-50 disabled:opacity-50"
            title="Borrar definitivamente"
            aria-label="Borrar"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}
    </motion.article>
  )
}

export default function ArtIdeasBoard({
  initialIdeas,
  isAdmin = false,
}: {
  initialIdeas: ArtIdea[]
  isAdmin?: boolean
}) {
  const [ideas, setIdeas] = useState<ArtIdea[]>(initialIdeas)
  const [selected, setSelected] = useState<ArtIdea | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterKey>("all")
  const [votedIds, setVotedIds] = useState<Set<string>>(() => new Set())
  const [toast, setToast] = useState<string | null>(null)

  // Compose modal state
  const [open, setOpen] = useState(false)
  const [isPrivate, setIsPrivate] = useState(false)
  const [intent, setIntent] = useState<ArtIdeaIntent>("collaborate")
  const [series, setSeries] = useState<ArtIdeaSeries | "">("")
  const [name, setName] = useState("")
  const [contact, setContact] = useState("")
  const [text, setText] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setIdeas(shuffleArray(initialIdeas))
  }, [initialIdeas])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(VOTES_STORAGE_KEY)
      if (raw) setVotedIds(new Set(JSON.parse(raw)))
    } catch {}
  }, [])

  // Properly create and revoke ObjectURL to prevent memory leaks
  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  // Escape key closes active modal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (selected) setSelected(null)
      else if (open && !sending) setOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [selected, open, sending])

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr))
    }, 4500)
  }

  const openCompose = (startPrivate = false) => {
    setIsPrivate(startPrivate)
    setError("")
    setOpen(true)
  }

  const resetForm = () => {
    setText("")
    setFile(null)
    setSeries("")
    setContact("")
    setError("")
  }

  async function toggleVote(idea: ArtIdea) {
    const already = votedIds.has(idea.id)
    const delta: 1 | -1 = already ? -1 : 1

    const nextVotes = new Set(votedIds)
    if (already) nextVotes.delete(idea.id)
    else nextVotes.add(idea.id)
    setVotedIds(nextVotes)
    try {
      localStorage.setItem(VOTES_STORAGE_KEY, JSON.stringify([...nextVotes]))
    } catch {}

    // Optimistic update
    const applyCount = (count: number) => {
      setIdeas((prev) => prev.map((i) => (i.id === idea.id ? { ...i, votes: count } : i)))
      setSelected((prev) => (prev && prev.id === idea.id ? { ...prev, votes: count } : prev))
    }
    applyCount(Math.max(0, (idea.votes || 0) + delta))

    try {
      const res = await fetch("/api/art-ideas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "vote", id: idea.id, delta }),
      })
      const data = await res.json()
      if (data.success && data.idea) {
        applyCount(data.idea.votes || 0)
      }
    } catch {}
  }

  async function toggleHidden(idea: ArtIdea) {
    setBusyId(idea.id)
    try {
      const res = await fetch("/api/art-ideas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: idea.id, hidden: !idea.hidden }),
      })
      const data = await res.json()
      if (data.success) setIdeas((prev) => prev.map((i) => (i.id === idea.id ? data.idea : i)))
      else alert(data.error || "No se pudo actualizar")
    } finally {
      setBusyId(null)
    }
  }

  async function linkArtwork(idea: ArtIdea) {
    const next = window.prompt(
      "Número o ID de la obra terminada (ej. 150). Déjalo vacío para quitar la etiqueta:",
      idea.artworkId || ""
    )
    if (next === null) return
    setBusyId(idea.id)
    try {
      const res = await fetch("/api/art-ideas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: idea.id, artworkId: next.trim() }),
      })
      const data = await res.json()
      if (data.success) {
        setIdeas((prev) => prev.map((i) => (i.id === idea.id ? data.idea : i)))
        setSelected((prev) => (prev && prev.id === idea.id ? data.idea : prev))
      } else {
        alert(data.error || "No se pudo actualizar")
      }
    } finally {
      setBusyId(null)
    }
  }

  async function remove(idea: ArtIdea) {
    if (!confirm(`¿Borrar definitivamente la idea de ${idea.name}?`)) return
    setBusyId(idea.id)
    try {
      const res = await fetch(`/api/art-ideas?id=${encodeURIComponent(idea.id)}`, { method: "DELETE" })
      const data = await res.json()
      if (data.success) {
        setIdeas((prev) => prev.filter((i) => i.id !== idea.id))
        if (selected?.id === idea.id) setSelected(null)
      } else {
        alert(data.error || "No se pudo borrar")
      }
    } finally {
      setBusyId(null)
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!file && text.trim().length < 3) {
      return setError("Escribe al menos 3 caracteres o sube una foto/referencia.")
    }
    setSending(true)
    setError("")
    const fd = new FormData(e.currentTarget)
    fd.set("isPrivate", isPrivate ? "true" : "false")
    fd.set("intent", intent)
    fd.set("series", series)
    if (file) fd.set("image", file)

    try {
      const res = await fetch("/api/art-ideas", { method: "POST", body: fd })
      const data = await res.json()
      if (!data.success) throw new Error(data.error || "Error")

      if (data.idea) {
        setIdeas((prev) => [data.idea, ...prev])
      }
      const wasPrivate = isPrivate
      resetForm()
      setOpen(false)
      showToast(
        wasPrivate
          ? "Enviado en privado a Andrés. Solo él podrá verlo."
          : "Tu polaroid quedó pegada en el muro."
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar.")
    } finally {
      setSending(false)
    }
  }

  const doneCount = useMemo(() => ideas.filter((i) => Boolean(i.artworkId)).length, [ideas])
  const privateCount = useMemo(() => ideas.filter((i) => Boolean(i.isPrivate)).length, [ideas])

  const filteredIdeas = useMemo(() => {
    if (filter === "all") return ideas
    if (filter === "done") return ideas.filter((i) => Boolean(i.artworkId))
    if (filter === "private") return ideas.filter((i) => Boolean(i.isPrivate))
    return ideas.filter((i) => i.series === filter)
  }, [ideas, filter])

  return (
    <main
      className="min-h-screen text-[#1E1810]"
      style={{
        backgroundColor: "#F5EFE4",
        backgroundImage: "radial-gradient(rgba(30,24,16,0.08) 1px, transparent 1px)",
        backgroundSize: "18px 18px",
      }}
    >
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#F5EFE4]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <a
              href="/"
              aria-label="Volver a la galería"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono bg-white/90 hover:bg-white border border-stone-200/90 shadow-sm transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#f96e03]" />
              <span className="hidden sm:inline">Galería</span>
            </a>
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#f96e03]">Muro abierto</p>
              <h1 className="text-lg sm:text-2xl font-serif font-bold tracking-tight leading-tight truncate">
                Art Ideas
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <span className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1E1810] text-white font-mono text-[10px]">
                <Shield className="w-3 h-3 text-[#f96e03]" /> Moderando
              </span>
            )}
            <button
              type="button"
              onClick={() => openCompose(true)}
              title="Enviar idea solo para Andrés (no aparece en el muro)"
              className="flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-mono bg-white/90 text-[#1E1810] border border-stone-300/90 hover:border-[#f96e03] shadow-sm active:scale-95 transition-all"
            >
              <Lock className="w-3.5 h-3.5 text-[#f96e03]" />
              <span className="hidden sm:inline">En privado</span>
            </button>
            <button
              type="button"
              onClick={() => openCompose(false)}
              className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-full text-xs font-mono font-bold bg-[#1E1810] text-white hover:bg-[#f96e03] hover:text-[#1E1810] shadow-sm active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" />
              Hagamos arte
            </button>
          </div>
        </div>
      </header>

      {/* Intro */}
      <section className="mx-auto max-w-6xl px-4 pt-8 pb-3">
        <p className="max-w-2xl font-serif text-[#575250] text-base sm:text-lg leading-relaxed">
          No es un buzón de pedidos, es una invitación a crear. Pega tu polaroid con una foto, un concepto o una pose,
          y hagamos arte juntos.
        </p>
      </section>

      {/* Board */}
      <section className="mx-auto max-w-6xl px-4 pt-5 pb-24">
        {filteredIdeas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Lightbulb className="w-10 h-10 text-[#f96e03] mb-3" />
            <p className="font-serif text-xl">
              {ideas.length === 0 ? "El muro está vacío." : "Aún no hay polaroids en esta categoría."}
            </p>
            <p className="font-mono text-xs text-[#575250] mt-1">
              {ideas.length === 0
                ? "Sé la primera persona en proponer una obra."
                : "Prueba otra serie o pega la primera polaroid aquí."}
            </p>
            {filter !== "all" && (
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="mt-4 rounded-full border border-stone-300 bg-white px-4 py-1.5 font-mono text-xs hover:border-[#f96e03]"
              >
                Ver todas
              </button>
            )}
          </div>
        ) : (
          <div className="columns-2 sm:columns-3 lg:columns-4 gap-5 sm:gap-7">
            {filteredIdeas.map((idea, i) => (
              <Polaroid
                key={idea.id}
                idea={idea}
                index={i}
                voted={votedIds.has(idea.id)}
                onVote={toggleVote}
                onSelect={setSelected}
                admin={
                  isAdmin
                    ? {
                        onToggleHidden: toggleHidden,
                        onLinkArtwork: linkArtwork,
                        onDelete: remove,
                        busy: busyId === idea.id,
                      }
                    : undefined
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* Zoomed Polaroid modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1810]/65 backdrop-blur-sm p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ scale: 0.85, rotate: -2, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 240, damping: 22 }}
              className="relative w-full max-w-lg bg-white p-4 sm:p-5 pb-6 shadow-2xl border border-stone-200 max-h-[90vh] overflow-y-auto"
            >
              <span
                aria-hidden
                className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-[-3deg] bg-[#f96e03]/70 shadow-sm"
              />
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Cerrar"
                className="absolute right-2 top-2 z-10 p-1.5 rounded-full bg-white/90 text-[#575250] hover:bg-stone-100 shadow-sm"
              >
                <X className="w-4 h-4" />
              </button>

              {selected.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selected.imageUrl}
                  alt={`Idea de ${selected.name}`}
                  className="w-full max-h-[60vh] object-contain bg-stone-100"
                />
              ) : (
                <div className="w-full min-h-[220px] bg-[#FFF8EC] flex items-center justify-center p-6">
                  <p className="font-serif text-xl sm:text-2xl leading-snug text-[#1E1810] text-center whitespace-pre-wrap break-words">
                    “{selected.text}”
                  </p>
                </div>
              )}

              {selected.imageUrl && selected.text && (
                <p className="mt-4 font-serif text-base sm:text-lg leading-snug text-[#1E1810] whitespace-pre-wrap break-words">
                  {selected.text}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {selected.artworkId && (
                  <a
                    href={`/?obra=${encodeURIComponent(selected.artworkId)}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#f96e03] px-3 py-1 font-mono text-xs font-bold text-[#1E1810] hover:bg-[#1E1810] hover:text-white transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Ver obra terminada #{selected.artworkId}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {selected.series && (
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 font-mono text-[11px] text-[#575250]">
                    {SERIES_LABELS[selected.series]}
                  </span>
                )}
                {selected.intent === "collaborate" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 font-mono text-[11px] text-[#9a4604]">
                    <Users className="h-3 w-3" /> Quiere crear juntos
                  </span>
                )}
                {selected.isPrivate && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1E1810] px-2.5 py-1 font-mono text-[11px] text-amber-200">
                    <Lock className="h-3 w-3" /> Privada
                  </span>
                )}
              </div>

              {isAdmin && selected.contact && (
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 font-mono text-xs text-[#1E1810] break-all">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#f96e03]" />
                  <span>Contacto privado: {selected.contact}</span>
                </div>
              )}

              <footer className="mt-4 flex items-center justify-between text-xs font-mono text-[#575250] border-t border-stone-100 pt-3">
                <span>
                  — {selected.name} · {timeAgo(selected.createdAt)}
                </span>
                {!selected.hidden && !selected.isPrivate && (
                  <button
                    type="button"
                    onClick={() => toggleVote(selected)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs transition-all active:scale-95 ${
                      votedIds.has(selected.id)
                        ? "bg-[#f96e03]/15 text-[#c85500] border border-[#f96e03]/40 font-bold"
                        : "bg-stone-100 text-[#575250] hover:bg-stone-200"
                    }`}
                  >
                    <Flame
                      className={`h-3.5 w-3.5 ${votedIds.has(selected.id) ? "fill-[#f96e03] text-[#f96e03]" : ""}`}
                    />
                    <span>{selected.votes || 0}</span>
                  </button>
                )}
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Compose modal */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1E1810]/55 backdrop-blur-sm p-0 sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !sending && setOpen(false)}
          >
            <motion.form
              onSubmit={submit}
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, rotate: -1, opacity: 0 }}
              animate={{ y: 0, rotate: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="relative w-full sm:max-w-md bg-white p-4 sm:p-5 pb-5 shadow-2xl border border-stone-200 rounded-t-2xl sm:rounded-none max-h-[92vh] overflow-y-auto"
            >
              <span
                aria-hidden
                className="absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-[-3deg] bg-[#f96e03]/70"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar"
                className="absolute right-2.5 top-2.5 p-1.5 rounded-full text-[#575250] hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Public vs Private toggle */}
              <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-full bg-stone-100 p-1">
                <button
                  type="button"
                  onClick={() => setIsPrivate(false)}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 font-mono text-[11px] transition-all ${
                    !isPrivate ? "bg-white text-[#1E1810] font-bold shadow-sm" : "text-[#575250]"
                  }`}
                >
                  <Globe className="h-3.5 w-3.5 text-[#f96e03]" />
                  En el muro
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrivate(true)}
                  className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 font-mono text-[11px] transition-all ${
                    isPrivate ? "bg-[#1E1810] text-amber-200 font-bold shadow-sm" : "text-[#575250]"
                  }`}
                >
                  <Lock className="h-3.5 w-3.5 text-[#f96e03]" />
                  Solo para Andrés
                </button>
              </div>
              {isPrivate && (
                <p className="mt-1.5 text-center font-mono text-[10px] text-[#575250]">
                  Envío privado: no aparecerá en el muro, solo lo verá Andrés.
                </p>
              )}

              {/* Photo area */}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-3 w-full h-44 bg-[#FFF8EC] border border-dashed border-stone-300 flex flex-col items-center justify-center overflow-hidden hover:border-[#f96e03] transition-colors"
              >
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="Vista previa" className="w-full h-full object-cover" />
                ) : (
                  <>
                    <ImagePlus className="w-7 h-7 text-[#f96e03]" />
                    <span className="mt-1.5 font-mono text-xs text-[#575250]">Foto o referencia (opcional)</span>
                    <span className="mt-0.5 font-mono text-[10px] text-stone-400">
                      Puedes subir solo imagen sin escribir texto
                    </span>
                  </>
                )}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              {file && (
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="mt-1 font-mono text-[11px] text-[#575250] underline"
                >
                  Quitar imagen
                </button>
              )}

              {/* Inspiration chips */}
              {!text && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {INSPIRATION_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setText(chip)}
                      className="rounded-full bg-[#FFF8EC] border border-stone-200 px-2.5 py-0.5 font-mono text-[10px] text-[#575250] hover:border-[#f96e03] hover:text-[#1E1810] transition-colors"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              )}

              <textarea
                name="text"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, MAX_TEXT))}
                placeholder="Cuéntame la idea, el concepto o la pose que te imaginas…"
                rows={3}
                className="mt-2.5 w-full resize-none bg-transparent font-serif text-[16px] leading-snug outline-none placeholder:text-stone-400"
              />

              {/* Series chips */}
              <div className="mt-1">
                <p className="font-mono text-[10px] uppercase tracking-wider text-stone-400 mb-1.5">
                  Serie (opcional)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SERIES_OPTIONS.map((opt) => {
                    const active = series === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSeries(active ? "" : opt.id)}
                        className={`rounded-full px-2.5 py-1 font-mono text-[10px] transition-all ${
                          active
                            ? "bg-[#1E1810] text-white font-bold"
                            : "bg-stone-100 text-[#575250] hover:bg-stone-200"
                        }`}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Intent toggle */}
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setIntent("collaborate")}
                  className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 px-2 font-mono text-[11px] transition-all ${
                    intent === "collaborate"
                      ? "border-[#f96e03] bg-amber-50/80 text-[#9a4604] font-bold"
                      : "border-stone-200 text-[#575250] hover:border-stone-300"
                  }`}
                >
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span>Crearla juntos</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIntent("idea")}
                  className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 px-2 font-mono text-[11px] transition-all ${
                    intent === "idea"
                      ? "border-[#1E1810] bg-stone-100 text-[#1E1810] font-bold"
                      : "border-stone-200 text-[#575250] hover:border-stone-300"
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                  <span>Solo dejo la idea</span>
                </button>
              </div>

              {/* Name + Private contact */}
              <div className="mt-3 space-y-2 border-t border-stone-200 pt-2.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#575250]">—</span>
                  <input
                    name="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={40}
                    placeholder="Tu nombre o apodo (opcional)"
                    className="flex-1 bg-transparent font-mono text-xs outline-none placeholder:text-stone-400"
                  />
                  <span className="font-mono text-[10px] text-stone-400">
                    {text.length}/{MAX_TEXT}
                  </span>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-stone-50 border border-stone-200/80 px-2.5 py-1.5">
                  <Lock className="h-3 w-3 shrink-0 text-[#f96e03]" />
                  <input
                    name="contact"
                    value={contact}
                    onChange={(e) => setContact(e.target.value.slice(0, MAX_CONTACT))}
                    maxLength={MAX_CONTACT}
                    placeholder="@instagram o WhatsApp (opcional, privado)"
                    className="flex-1 bg-transparent font-mono text-xs outline-none placeholder:text-stone-400"
                  />
                </div>
                <p className="font-mono text-[10px] text-stone-400">
                  Tu contacto nunca se publica; solo lo ve Andrés para coordinar si creamos juntos.
                </p>
              </div>

              {/* Honeypot */}
              <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

              {error && <p className="mt-2 font-mono text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={sending}
                className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-full text-xs font-mono font-bold bg-[#1E1810] text-white hover:bg-[#f96e03] hover:text-[#1E1810] disabled:opacity-60 transition-all"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPrivate ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                {isPrivate ? "Enviar en privado" : "Pegar en el muro"}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2 rounded-full bg-[#1E1810] px-4 py-2.5 font-mono text-xs text-white shadow-xl border border-stone-700"
          >
            <Check className="h-3.5 w-3.5 text-[#f96e03]" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
