// src/lib/metre.js
// Moteur de calcul automatique — formules du Guide du métré (Bénin §5–6).
// Déterministe : aucune "IA". Source de vérité partagée avec backend/lib/metre.js.

export const TVA = 0.18
const round2 = (n) => Math.round((n || 0) * 100) / 100

export const ACIER = { 6: 0.222, 8: 0.395, 10: 0.617, 12: 0.888, 14: 1.208, 16: 1.578, 20: 2.466, 25: 3.853 }

// Types de toiture : coefficient = surface réelle de couverture / emprise au sol
// (1 = toit plat ; >1 = pente). code = poste de prix associé dans la base.
export const TOITURES = {
  bac:      { lab: 'Tôle bac aluzinc + charpente bois', coef: 1.15, code: 'toit_bac',      pente: '2 pans, ~30°' },
  tuiles:   { lab: 'Tuiles + charpente bois',           coef: 1.30, code: 'toit_tuiles',   pente: '4 pans, ~35°' },
  shingle:  { lab: 'Bardeaux bitumés (shingle)',        coef: 1.20, code: 'toit_shingle',  pente: '2 pans, ~30°' },
  terrasse: { lab: 'Toit-terrasse (étanchéité)',        coef: 1.00, code: 'toit_terrasse', pente: 'Plat / accessible' },
}

function metrerNiveau(level, p = {}) {
  let Ldev = 0, Smur = 0, Souv = 0, Ssol = 0

  ;(level.pieces || []).forEach((pc) => {
    const L = +pc.L || 0, l = +pc.l || 0, H = +pc.H || p.Hetage || 3
    const np = +pc.portes || 0, nf = +pc.fenetres || 0
    const ldev = 2 * (L + l)
    const ouv = np * (0.9 * 2.1) + nf * (1.2 * 1.2)
    Ldev += ldev
    Ssol += L * l
    Souv += ouv
    Smur += Math.max(0, ldev * H - ouv)
  })

  const pertesAgglo = 1 + (+p.pertesAgglo || 7) / 100
  const agglos      = Math.round(Smur * 12.5 * pertesAgglo)   // agglo 40×20 → 12,5/m²
  const mortierPose = round2(Smur * 0.022)
  const enduit      = round2(Smur * (p.faces2 ? 2 : 1))

  const isRez          = !!level.rez
  const semL           = +p.semL  || 0.40
  const semH           = +p.semH  || 0.20
  const volSemelle     = isRez ? round2(semL * semH * Ldev) : 0
  const volProprete    = isRez ? round2(semL * 0.05 * Ldev) : 0
  const volFouille     = isRez ? round2(semL * (+p.profFouille || 0.60) * Ldev) : 0
  const volChainageBas = isRez ? round2(0.20 * 0.20 * Ldev) : 0
  const volDalle       = level.dalle ? round2(Ssol * (+p.epDalle || 0.15)) : 0
  const volBA          = round2(volSemelle + volChainageBas + volDalle)
  const acierKg        = Math.round((volSemelle + volChainageBas + volDalle) * (+p.ratioAcier || 90))
  const cimentSacs     = Math.round(mortierPose * 7 + volBA * 7 + volProprete * 3 + enduit * 0.12)

  return {
    Ldev: round2(Ldev), Ssol: round2(Ssol), Smur: round2(Smur), Souv: round2(Souv),
    agglos, mortierPose, enduit,
    volFouille, volProprete, volSemelle, volChainageBas, volDalle, volBA,
    acierKg, cimentSacs,
  }
}

export function metrerProjet(levels = [], p = {}) {
  const acc = {
    Ldev: 0, Ssol: 0, Smur: 0, Souv: 0,
    agglos: 0, mortierPose: 0, enduit: 0,
    volFouille: 0, volProprete: 0, volSemelle: 0, volChainageBas: 0,
    volDalle: 0, volBA: 0, acierKg: 0, cimentSacs: 0, surfToiture: 0,
  }
  const parNiveau = levels.map((lv) => {
    const m = metrerNiveau(lv, p)
    Object.keys(acc).forEach((k) => { if (k !== 'surfToiture') acc[k] = round2(acc[k] + m[k]) })
    return m
  })

  // Toiture : emprise = surface au sol du niveau le plus haut × coefficient de pente
  const toitKey = p.toiture && TOITURES[p.toiture] ? p.toiture : 'bac'
  const toit = TOITURES[toitKey]
  const emprise = parNiveau.length ? parNiveau[parNiveau.length - 1].Ssol : 0
  acc.surfToiture = round2(emprise * toit.coef)
  acc.toiture = { key: toitKey, ...toit }

  return { totaux: acc, parNiveau }
}

/** Construit le DQE à partir des totaux et d'une map {code: pu}. */
export function buildDQE(totaux, prixMap = {}, K = 1.30) {
  const px = (k) => prixMap[k] ?? 0
  let lignes = [
    { n: '1.1', des: 'Fouille en rigole pour fondation',        u: 'm3', q: totaux.volFouille,                           code: '6019…1676' },
    { n: '2.1', des: 'Béton de propreté dosé 150 kg/m³',        u: 'm3', q: totaux.volProprete,                          code: '6019…1198' },
    { n: '2.2', des: 'Béton armé semelles+chaînage 350 kg/m³',  u: 'm3', q: round2(totaux.volSemelle + totaux.volChainageBas), code: '6019…1195' },
    { n: '3.1', des: 'Maçonnerie agglos creux 15 (élévation)',   u: 'm2', q: totaux.Smur,                                 code: '6019…2241' },
    { n: '4.1', des: 'Plancher / dalle pleine BA 350 kg/m³',     u: 'm3', q: totaux.volDalle,                             code: '6019…2376' },
    { n: '5.1', des: 'Enduit mortier (faces traitées)',          u: 'm2', q: totaux.enduit,                               code: 'enduit'    },
    { n: '5.2', des: 'Peinture acrylique sur enduit',           u: 'm2', q: totaux.enduit,                               code: '6019…2812' },
    { n: '6.1', des: 'Aciers HA (ferraillage)',                  u: 'kg', q: totaux.acierKg,                              code: 'acierHA'   },
    { n: '7.1', des: `Couverture — ${totaux.toiture?.lab || 'toiture'}`, u: 'm2', q: totaux.surfToiture || 0,           code: totaux.toiture?.code || 'toit_bac' },
  ].filter((l) => l.q > 0)

  lignes = lignes.map((l) => {
    const pu = Math.round(px(l.code) * K)
    return { ...l, pu, montant: Math.round(l.q * pu) }
  })
  const ht = lignes.reduce((s, l) => s + l.montant, 0)
  return { lignes, ht, tva: Math.round(ht * TVA), ttc: Math.round(ht * (1 + TVA)) }
}
