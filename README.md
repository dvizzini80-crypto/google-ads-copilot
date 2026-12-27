# Google Ads Copilot — Doppia Schermata Anti-Spreco

Web app Next.js + TypeScript utilizzabile da **notebook** (affiancata sinistra/destra ridimensionabile) e **smartphone** (split verticale contemporaneo `55/45` con selettore rapido `55/45`, `70/30`, `35/65`).

## Cosa include

- **Setup Iniziale "Grill-Me"**: 6 domande una alla volta (attività/settore, obiettivo, zona, valore cliente/margine, budget giornaliero, storico conversioni) con **verifica matematica del budget** (CPC medio stimato Italia, clic/giorno, conversioni/mese stimate e alternative pratiche se il budget è inadeguato).
- **Wizard Anti-Spreco in 6 step**: supporta **Search, Performance Max, Shopping, Display e Video** con pulsanti `Copia` rapidi per ogni campo, avvisi automatici sulle trappole di default di Google Ads (Rete Display su Search, Geo `Presenza o interesse`, Partner di ricerca, Espansione URL PMax, app mobile Display/Video), anteprima Google SERP live, contatore caratteri RSA (30/90) ed **export CSV per Google Ads Editor sempre in stato `Paused`**.
- **Audit & Ottimizzazione Campagne Esistenti**: importa o incolla il report CSV *"Termini di ricerca"* (colonne italiane o inglesi), oppure usa l'esempio dimostrativo per ottenere **Action Card Prima → Dopo** e liste pronte di parole chiave negative.
- **AI Senior Copilot con chiave privata personale (100% gratuito)**:
  - Funziona subito a costo zero tramite la **Guida Esperta Locale** integrata.
  - Ogni utente può inserire la **propria chiave gratuita di Google AI Studio** direttamente in **Impostazioni → La tua chiave Gemini API personale**: viene salvata **solo nel browser di quel dispositivo** (non serve reinserirla sul proprio PC/smartphone e nessun altro può vederla o usarla).

## Come pubblicarla online su Netlify (gratuito)

1. Carica questa cartella in un repository GitHub (o importala su [Netlify](https://app.netlify.com/)).
2. Netlify riconosce automaticamente `netlify.toml` (build command: `npm run build`, plugin `@netlify/plugin-nextjs`, Node 22).
3. **Lascia vuota `GEMINI_API_KEY` nelle Environment variables di Netlify** se vuoi condividere il link con altri: così ognuno inserirà in autonomia la propria chiave gratuita dentro **Impostazioni** (la tua resterà privata solo sui tuoi dispositivi).
4. Apri il link Netlify sul tuo PC e sul tuo smartphone, vai su **Impostazioni** e inserisci una sola volta la tua chiave ottenuta gratis su [Google AI Studio](https://aistudio.google.com/apikey).

## Avvio in locale (sviluppo)

```bash
npm install
npm run dev
```

Apri `http://localhost:3000`.
