// src/components/tabs/TabNiveaux.jsx
import React from 'react'
import { Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react'
import { Card, Input, Label, Button, SectionTitle, Separator } from '../ui/index.jsx'
import { fmtNum } from '../../lib/format.js'
import { metrerProjet, TOITURES } from '../../lib/metre.js'
import LevelPlan from '../LevelPlan.jsx'

const DEF_PIECE = { nom: '', L: '', l: '', H: '', portes: '', fenetres: '' }

export default function TabNiveaux({ levels, setLevels, params, setParams }) {
  const { totaux, parNiveau } = metrerProjet(levels, params)

  const addLevel = () =>
    setLevels([...levels, {
      nom: `Niveau ${levels.length}`, rez: false, dalle: true,
      pieces: [{ ...DEF_PIECE }],
    }])

  const removeLevel = (i) => setLevels(levels.filter((_, idx) => idx !== i))

  const updateLevel = (i, key, val) => {
    const n = [...levels]; n[i] = { ...n[i], [key]: val }; setLevels(n)
  }

  const addPiece = (li) => {
    const n = [...levels]; n[li].pieces = [...n[li].pieces, { ...DEF_PIECE }]; setLevels(n)
  }
  const removePiece = (li, pi) => {
    const n = [...levels]; n[li].pieces = n[li].pieces.filter((_, idx) => idx !== pi); setLevels(n)
  }
  const updatePiece = (li, pi, key, val) => {
    const n = [...levels]
    n[li].pieces[pi] = { ...n[li].pieces[pi], [key]: val }
    setLevels(n)
  }

  const applyLevelPlan = (li, pieces, nom) => {
    if (!pieces || !pieces.length) return
    const n = [...levels]
    n[li] = { ...n[li], pieces, ...(nom ? { nom } : {}) }
    setLevels(n)
  }

  const setP = (k, v) => setParams({ ...params, [k]: v })

  return (
    <div className="grid gap-5">
      {/* ── Paramètres globaux ── */}
      <Card className="p-5">
        <SectionTitle>Paramètres de calcul</SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-[13px]">
          {[
            { k: 'Hetage',     lab: "Hauteur d'étage (m)",        type: 'number' },
            { k: 'semL',       lab: 'Largeur semelle (m)',         type: 'number' },
            { k: 'semH',       lab: 'Hauteur semelle (m)',         type: 'number' },
            { k: 'profFouille',lab: 'Prof. fouille (m)',           type: 'number' },
            { k: 'epDalle',    lab: 'Épaisseur dalle (m)',         type: 'number' },
            { k: 'pertesAgglo',lab: 'Pertes agglos (%)',           type: 'number' },
            { k: 'ratioAcier', lab: 'Ratio acier (kg/m³ BA)',      type: 'number' },
            { k: 'K',          lab: 'Coeff. majoration prix (K)',  type: 'number' },
          ].map(({ k, lab, type }) => (
            <div key={k}>
              <Label>{lab}</Label>
              <Input
                type={type}
                step="0.01"
                value={params[k]}
                onChange={(e) => setP(k, parseFloat(e.target.value) || 0)}
              />
            </div>
          ))}
          <div className="col-span-2 flex items-center gap-2 pt-5">
            <input id="faces2" type="checkbox" checked={!!params.faces2}
              onChange={(e) => setP('faces2', e.target.checked)}
              className="w-4 h-4 accent-indigo" />
            <label htmlFor="faces2" className="text-[13px]">Enduit 2 faces</label>
          </div>
        </div>

        {/* ── Toiture ── */}
        <Separator />
        <div className="grid sm:grid-cols-[1fr_auto] gap-4 items-end">
          <div>
            <Label>Type de toiture / couverture</Label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.entries(TOITURES).map(([key, t]) => {
                const on = (params.toiture || 'bac') === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setP('toiture', key)}
                    className={`text-left rounded-[11px] border-2 px-3 py-2.5 transition-all ${
                      on ? 'border-soleil bg-soleil-soft shadow-soft' : 'border-line bg-card hover:border-soleil/50'
                    }`}
                  >
                    <span className={`block text-[12.5px] font-semibold ${on ? 'text-soleil-deep' : 'text-ink'}`}>{t.lab}</span>
                    <span className="block text-[11px] text-muted mt-0.5">{t.pente} · ×{t.coef}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </Card>

      {/* ── Niveaux ── */}
      {levels.map((lv, li) => {
        const m = parNiveau[li] || {}
        return (
          <Card key={li} className="overflow-hidden">
            {/* En-tête niveau */}
            <div className="flex items-center gap-3 px-5 py-3 bg-muted-bg border-b border-line">
              <Input
                className="font-semibold flex-1 max-w-[260px] bg-transparent border-transparent focus:bg-card focus:border-line"
                value={lv.nom}
                onChange={(e) => updateLevel(li, 'nom', e.target.value)}
              />
              <label className="flex items-center gap-1.5 text-[13px]">
                <input type="checkbox" checked={!!lv.rez}
                  onChange={(e) => updateLevel(li, 'rez', e.target.checked)}
                  className="w-3.5 h-3.5 accent-ink" />
                RDC (fondations)
              </label>
              <label className="flex items-center gap-1.5 text-[13px]">
                <input type="checkbox" checked={!!lv.dalle}
                  onChange={(e) => updateLevel(li, 'dalle', e.target.checked)}
                  className="w-3.5 h-3.5 accent-ink" />
                Dalle
              </label>
              {levels.length > 1 && (
                <button onClick={() => removeLevel(li)} className="text-muted hover:text-laterite ml-auto">
                  <Trash2 size={15} />
                </button>
              )}
            </div>

            {/* Pièces */}
            <div className="p-5 grid gap-3">
              {lv.pieces.map((pc, pi) => (
                <div key={pi} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2 items-end text-[13px]">
                  <div className="col-span-2 sm:col-span-1 lg:col-span-2">
                    <Label>Nom de la pièce</Label>
                    <Input value={pc.nom} placeholder="Ex. : Séjour, Chambre 1…"
                      onChange={(e) => updatePiece(li, pi, 'nom', e.target.value)} />
                  </div>
                  {[
                    { k: 'L', lab: 'Long. (m)',  ph: 'Ex. : 5' },
                    { k: 'l', lab: 'Larg. (m)',  ph: 'Ex. : 4' },
                    { k: 'H', lab: 'Haut. (m)',  ph: 'Ex. : 3' },
                    { k: 'portes',   lab: 'Portes',   ph: '0' },
                    { k: 'fenetres', lab: 'Fenêtres', ph: '0' },
                  ].map(({ k, lab, ph }) => (
                    <div key={k}>
                      <Label>{lab}</Label>
                      <Input type="number" step="0.1" min="0" placeholder={ph}
                        value={pc[k]}
                        onChange={(e) => updatePiece(li, pi, k, e.target.value === '' ? '' : parseFloat(e.target.value) || 0)} />
                    </div>
                  ))}
                  <button onClick={() => removePiece(li, pi)}
                    className="mb-0.5 text-muted hover:text-laterite self-end">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <Button variant="ghost" size="sm" onClick={() => addPiece(li)}>
                <Plus size={14} /> Ajouter une pièce
              </Button>
            </div>

            {/* Import du plan de ce niveau */}
            <LevelPlan
              levelName={lv.nom}
              onApply={(pieces, nom) => applyLevelPlan(li, pieces, nom)}
            />

            {/* Résumé niveau */}
            {Object.keys(m).length > 0 && (
              <div className="px-5 pb-4">
                <Separator />
                <p className="text-[12px] text-muted font-semibold uppercase tracking-wide mb-2">Quantités calculées</p>
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-[12.5px]">
                  {[
                    ['Ldev', 'm lin', 'Développé murs'],
                    ['Ssol', 'm²',    'Surface sol'],
                    ['Smur', 'm²',    'Surface murs nets'],
                    ['agglos', 'u',   'Agglos'],
                    ['acierKg', 'kg', 'Acier HA'],
                    ['cimentSacs', 'sacs', 'Ciment'],
                  ].map(([k, u, lab]) => (
                    <div key={k} className="bg-muted-bg rounded-[8px] px-2.5 py-2">
                      <p className="text-muted text-[11px]">{lab}</p>
                      <p className="font-semibold">{fmtNum(m[k], 1)} {u}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )
      })}

      <Button variant="outline" onClick={addLevel} className="self-start">
        <Plus size={15} /> Ajouter un niveau supérieur
      </Button>

      {/* ── Totaux projet ── */}
      <Card className="p-5">
        <SectionTitle>Totaux projet</SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-[13px]">
          {[
            ['Ldev',       'm',   'Développé linéaire total'],
            ['Ssol',       'm²',  'Surface plancher totale'],
            ['Smur',       'm²',  'Surface maçonnerie nette'],
            ['enduit',     'm²',  'Surface enduit'],
            ['volFouille', 'm³',  'Volume fouille'],
            ['volBA',      'm³',  'Volume béton armé total'],
            ['agglos',     'u',   'Agglos (avec pertes)'],
            ['acierKg',    'kg',  'Acier HA estimé'],
            ['cimentSacs', 'sacs','Ciment estimé'],
            ['surfToiture','m²',  'Surface couverture (toiture)'],
          ].map(([k, u, lab]) => (
            <div key={k} className="border border-line rounded-[9px] px-3 py-2.5 bg-card">
              <p className="text-muted text-[11.5px]">{lab}</p>
              <p className="font-semibold text-[15px] mt-0.5">{fmtNum(totaux[k], 1)} <span className="text-muted text-[11px]">{u}</span></p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
