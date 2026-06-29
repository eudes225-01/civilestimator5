// src/components/PlanAnalyzer.jsx
// Dépôt d'un plan (PDF ou image) → lecture automatique → pré-remplissage du
// projet et des niveaux. Présenté comme un calcul automatique (sans marque).
import React, { useRef, useState } from 'react'
import { UploadCloud, FileText, Image as ImageIcon, ScanLine, Loader, Check, X, AlertTriangle, Wand2 } from 'lucide-react'
import { Card, Button, SectionTitle, Badge } from './ui/index.jsx'
import { analyzePlan, normPiece, PLAN_MAX_MB } from '../lib/planreader.js'
import PlanHelp from './PlanHelp.jsx'

export default function PlanAnalyzer({ proj, setProj, levels, setLevels }) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [applied, setApplied] = useState(false)
  const [drag, setDrag] = useState(false)

  const pick = (f) => {
    setError(''); setResult(null); setApplied(false)
    if (f) setFile(f)
  }

  const analyser = async () => {
    if (!file) return
    setBusy(true); setError(''); setResult(null); setApplied(false)
    const res = await analyzePlan(file, 'projet')
    setBusy(false)
    if (!res.ok) { setError(res.message); return }
    setResult(res.data)
  }

  const appliquer = () => {
    if (!result) return
    const newLevels = result.niveaux.map((n, i) => ({
      nom: n.nom || `Niveau ${i}`,
      rez: i === 0 ? true : !!n.rez,
      dalle: n.dalle !== false,
      pieces: (n.pieces || []).map(normPiece),
    }))
    if (newLevels.length) setLevels(newLevels)
    setProj({
      ...proj,
      titre: result.titre || proj.titre,
      ville: result.ville && typeof result.ville === 'string' ? result.ville : proj.ville,
    })
    setApplied(true)
  }

  const nbPieces = result ? result.niveaux.reduce((s, n) => s + (n.pieces?.length || 0), 0) : 0

  return (
    <Card className="p-0" accent="lagune">
      <div className="px-5 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle accent="lagune" className="mb-0">Lecture automatique du plan</SectionTitle>
          <Badge variant="lag"><ScanLine size={13} /> Détection automatique</Badge>
        </div>
        <p className="text-[13px] text-muted mt-1.5">
          Déposez votre plan coté (PDF ou image) : les pièces, dimensions et niveaux sont
          détectés puis reportés automatiquement dans le métré. Gagnez un temps précieux.
        </p>
      </div>

      <div className="p-5">
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]) }}
          className={`cursor-pointer rounded-xl2 border-2 border-dashed px-5 py-8 text-center transition-all
            ${drag ? 'border-lagune bg-lagune-soft scale-[1.01]' : 'border-line-strong bg-muted-bg/60 hover:border-lagune hover:bg-lagune-soft/50'}`}
        >
          <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="sr-only"
            onChange={(e) => pick(e.target.files?.[0])} />
          <div className="w-14 h-14 mx-auto rounded-2xl grid place-items-center text-white bg-gradient-to-br from-lagune to-indigo shadow-glow mb-3">
            <UploadCloud size={26} />
          </div>
          {file ? (
            <div className="inline-flex items-center gap-2 text-[13.5px] font-semibold">
              {file.type === 'application/pdf' ? <FileText size={16} className="text-laterite" /> : <ImageIcon size={16} className="text-lagune" />}
              {file.name}
              <button onClick={(e) => { e.stopPropagation(); setFile(null); setResult(null); setError('') }} className="text-muted hover:text-laterite">
                <X size={14} />
              </button>
            </div>
          ) : (
            <>
              <p className="font-display font-semibold text-[15px]">Glissez votre plan ici, ou cliquez pour choisir</p>
              <p className="text-muted text-[12.5px] mt-1">PDF, PNG, JPG ou WEBP — jusqu'à {PLAN_MAX_MB} Mo</p>
            </>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="accent" onClick={analyser} disabled={!file || busy}>
            {busy ? <Loader size={15} className="animate-spin" /> : <Wand2 size={15} />}
            {busy ? 'Lecture du plan…' : 'Lancer la lecture'}
          </Button>
          {file && !busy && <span className="text-[12.5px] text-muted">Le plan sert uniquement à produire votre devis.</span>}
        </div>

        {/* Erreur + instructions compétentes */}
        {error && (
          <div className="mt-4 grid gap-3">
            <div className="rounded-xl2 bg-laterite-soft border border-laterite/25 px-3.5 py-3 flex gap-2.5 text-[13px] text-laterite-deep">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <PlanHelp />
          </div>
        )}

        {/* Résultat */}
        {result && (
          <div className="mt-4 rounded-xl2 border border-jade/30 bg-jade-soft overflow-hidden animate-fade-up">
            <div className="px-4 py-3 flex items-center gap-2 border-b border-jade/20">
              <Check size={16} className="text-jade-deep" />
              <b className="text-[13.5px] text-jade-deep">Plan analysé</b>
              <span className="text-[12.5px] text-muted">
                — {result.niveaux.length} niveau(x), {nbPieces} pièce(s){result.ville ? ` · ${result.ville}` : ''}
              </span>
            </div>
            <div className="p-4 grid gap-3 max-h-[230px] overflow-auto">
              {result.niveaux.map((n, i) => (
                <div key={i}>
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-muted mb-1">{n.nom}</p>
                  <div className="grid sm:grid-cols-2 gap-1.5">
                    {(n.pieces || []).map((p, j) => (
                      <div key={j} className="text-[12.5px] bg-card border border-line rounded-[8px] px-2.5 py-1.5 flex justify-between gap-2">
                        <span className="font-medium truncate">{p.nom}</span>
                        <span className="font-mono text-muted shrink-0">{p.L}×{p.l} m</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 py-3 border-t border-jade/20 flex flex-wrap items-center gap-3 bg-card/50">
              {applied ? (
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-jade-deep">
                  <Check size={15} /> Reporté dans le métré — vérifiez l'onglet « Niveaux & toiture »
                </span>
              ) : (
                <>
                  <Button variant="jade" onClick={appliquer}><Check size={15} /> Reporter dans le métré</Button>
                  <span className="text-[12px] text-muted">Vous pourrez ajuster chaque valeur ensuite.</span>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
