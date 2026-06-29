// src/components/LevelPlan.jsx
// Lecture automatique d'un plan pour UN niveau : remplit les pièces de ce niveau.
import React, { useRef, useState } from 'react'
import { UploadCloud, Loader, Check, X, AlertTriangle, ScanLine, ChevronDown } from 'lucide-react'
import { Button } from './ui/index.jsx'
import { analyzePlan, normPiece, PLAN_MAX_MB } from '../lib/planreader.js'
import PlanHelp from './PlanHelp.jsx'

export default function LevelPlan({ levelName, onApply }) {
  const inputRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [drag, setDrag] = useState(false)

  const reset = () => { setFile(null); setResult(null); setError('') }

  const analyser = async () => {
    if (!file) return
    setBusy(true); setError(''); setResult(null)
    const res = await analyzePlan(file, 'niveau')
    setBusy(false)
    if (!res.ok) { setError(res.message); return }
    setResult(res.data)
  }

  const importer = () => {
    if (!result) return
    onApply((result.pieces || []).map(normPiece), result.nom)
    setOpen(false); reset()
  }

  return (
    <div className="border-t border-line">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2 px-5 py-2.5 text-[12.5px] font-semibold text-lagune-deep hover:bg-lagune-soft/50 transition-colors"
      >
        <ScanLine size={14} />
        Importer le plan de ce niveau
        <ChevronDown size={14} className={`ml-auto transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-5 pb-4 grid gap-3 animate-fade-up">
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); reset(); setFile(e.dataTransfer.files?.[0]) }}
            className={`cursor-pointer rounded-[11px] border-2 border-dashed px-4 py-5 text-center transition-all text-[12.5px]
              ${drag ? 'border-lagune bg-lagune-soft' : 'border-line-strong bg-muted-bg/50 hover:border-lagune'}`}
          >
            <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="sr-only"
              onChange={(e) => { reset(); setFile(e.target.files?.[0]) }} />
            <UploadCloud size={20} className="mx-auto text-lagune mb-1.5" />
            {file ? (
              <span className="font-semibold inline-flex items-center gap-1.5">
                {file.name}
                <button onClick={(e) => { e.stopPropagation(); reset() }} className="text-muted hover:text-laterite"><X size={12} /></button>
              </span>
            ) : (
              <span className="text-muted">Plan de « {levelName} » — PDF/image, max {PLAN_MAX_MB} Mo</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button size="sm" variant="accent" onClick={analyser} disabled={!file || busy}>
              {busy ? <Loader size={13} className="animate-spin" /> : <ScanLine size={13} />}
              {busy ? 'Lecture…' : 'Lire ce plan'}
            </Button>
          </div>

          {error && (
            <div className="grid gap-2.5">
              <div className="rounded-[10px] bg-laterite-soft border border-laterite/25 px-3 py-2 flex gap-2 text-[12px] text-laterite-deep">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" /> <span>{error}</span>
              </div>
              <PlanHelp compact />
            </div>
          )}

          {result && (
            <div className="rounded-[11px] border border-jade/30 bg-jade-soft p-3">
              <p className="text-[12px] font-semibold text-jade-deep mb-2 flex items-center gap-1.5">
                <Check size={14} /> {result.pieces?.length || 0} pièce(s) détectée(s)
              </p>
              <div className="grid sm:grid-cols-2 gap-1.5 max-h-[140px] overflow-auto mb-3">
                {(result.pieces || []).map((p, j) => (
                  <div key={j} className="text-[12px] bg-card border border-line rounded-[7px] px-2 py-1 flex justify-between gap-2">
                    <span className="font-medium truncate">{p.nom}</span>
                    <span className="font-mono text-muted shrink-0">{p.L}×{p.l} m</span>
                  </div>
                ))}
              </div>
              <Button size="sm" variant="jade" onClick={importer}>
                <Check size={13} /> Importer dans ce niveau
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
