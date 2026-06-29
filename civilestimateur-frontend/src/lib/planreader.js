// src/lib/planreader.js
// Lecture automatique de plan (projet entier ou niveau unique).
// Présenté côté utilisateur comme un "calcul automatique" — aucune mention de marque.
import { api } from './api.js'

export const PLAN_ACCEPTS = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp']
export const PLAN_MAX_MB = 8

const PROMPT_PROJET = `Tu es métreur. Analyse ce plan architectural coté (plan de masse / plan de niveau).
Extrais les pièces et leurs dimensions intérieures en mètres. Si une cote manque, estime-la
raisonnablement d'après l'échelle ou les proportions. Hauteur sous plafond par défaut : 3 m.
Compte les portes et fenêtres visibles par pièce.

Réponds STRICTEMENT en JSON valide, sans aucun texte ni balise autour, selon ce schéma :
{
  "titre": "string (titre du projet si lisible, sinon courte description)",
  "ville": "string ou null (uniquement si une ville béninoise est clairement indiquée)",
  "niveaux": [
    {
      "nom": "string (ex: Rez-de-chaussée)",
      "rez": true,
      "dalle": true,
      "pieces": [
        { "nom": "string", "L": number, "l": number, "H": number, "portes": number, "fenetres": number }
      ]
    }
  ]
}`

const PROMPT_NIVEAU = `Tu es métreur. Ce plan correspond à UN SEUL niveau d'un bâtiment.
Extrais uniquement les pièces de ce niveau et leurs dimensions intérieures en mètres.
Si une cote manque, estime-la d'après l'échelle ou les proportions. Hauteur par défaut : 3 m.
Compte les portes et fenêtres visibles par pièce.

Réponds STRICTEMENT en JSON valide, sans aucun texte ni balise autour, selon ce schéma :
{
  "nom": "string (nom du niveau si lisible, sinon \\"Niveau\\")",
  "pieces": [
    { "nom": "string", "L": number, "l": number, "H": number, "portes": number, "fenetres": number }
  ]
}`

const ERRORS = {
  analyse_non_configuree: "Le service de lecture automatique n'est pas configuré sur le serveur (clé manquante).",
  premium_required: "Cette fonction nécessite un accès actif.",
  offline: "La lecture automatique nécessite le service en ligne (VITE_API_URL + serveur démarré).",
  parse: "Le plan n'a pas pu être interprété (cotes ou échelle illisibles).",
}

export function readBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = () => reject(new Error('Lecture du fichier impossible'))
    r.readAsDataURL(file)
  })
}

function parseJSON(text) {
  const clean = (text || '').replace(/```json/gi, '').replace(/```/g, '').trim()
  const start = clean.indexOf('{')
  const end = clean.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error('parse')
  return JSON.parse(clean.slice(start, end + 1))
}

/**
 * Analyse un fichier de plan.
 * @param {File} file
 * @param {'projet'|'niveau'} mode
 * @returns {Promise<{ok:true,data:object}|{ok:false,code?:string,message:string}>}
 */
export async function analyzePlan(file, mode = 'projet') {
  if (!file) return { ok: false, message: 'Aucun fichier sélectionné.' }
  if (!PLAN_ACCEPTS.includes(file.type))
    return { ok: false, code: 'format', message: 'Format non supporté. Utilisez un PDF ou une image (PNG, JPG, WEBP).' }
  if (file.size > PLAN_MAX_MB * 1024 * 1024)
    return { ok: false, code: 'size', message: `Fichier trop lourd (max ${PLAN_MAX_MB} Mo).` }

  let data64
  try {
    data64 = await readBase64(file)
  } catch (e) {
    return { ok: false, message: e.message }
  }

  const media = file.type === 'application/pdf'
    ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: data64 } }
    : { type: 'image', source: { type: 'base64', media_type: file.type, data: data64 } }

  const prompt = mode === 'niveau' ? PROMPT_NIVEAU : PROMPT_PROJET
  const messages = [{ role: 'user', content: [media, { type: 'text', text: prompt }] }]

  let res
  try {
    res = await api.analysePlan(messages)
  } catch (e) {
    return { ok: false, code: 'network', message: `Service injoignable : ${e.message}` }
  }
  if (!res) return { ok: false, code: 'offline', message: ERRORS.offline }
  if (res.error) return { ok: false, code: res.error, message: ERRORS[res.error] || `Erreur : ${res.error}` }

  const text = (res.content || []).map((b) => b.text || '').join('\n')
  let parsed
  try {
    parsed = parseJSON(text)
  } catch {
    return { ok: false, code: 'parse', message: ERRORS.parse }
  }

  if (mode === 'niveau') {
    if (!parsed.pieces || !parsed.pieces.length)
      return { ok: false, code: 'empty', message: "Aucune pièce détectée sur ce plan de niveau." }
  } else if (!parsed.niveaux || !parsed.niveaux.length) {
    return { ok: false, code: 'empty', message: 'Aucune pièce détectée sur ce plan.' }
  }
  return { ok: true, data: parsed }
}

/** Normalise une pièce extraite vers le format interne. */
export function normPiece(p) {
  return {
    nom: p.nom || 'Pièce',
    L: +p.L || 0, l: +p.l || 0, H: +p.H || 3,
    portes: +p.portes || 0, fenetres: +p.fenetres || 0,
  }
}
