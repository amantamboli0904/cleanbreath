# CleanBreath

**Turn confusing winter smog & AQI numbers into calm, personalized daily actions, per-person safety guidance, community action, and measurable household impact.**

## Problem Statement Alignment
Winter smog and urban pollution hit every household differently. CleanBreath maps directly to four community impact pillars:
1. **Low-Emission Routines**: Midday low-AQI window scheduling, carpool/metro alternatives, and school/office commute protection.
2. **Indoor Air Hacks**: Live ventilation timing (`Open windows only between 1–3 PM`), wet-cloth sealing, kitchen smoke isolation, and low-cost Corsi-Rosenthal box-fan DIY guides.
3. **Sustainable Alternatives**: Metro/carpool/ev/induction comparisons with honest cost/time tradeoffs plus zero waste/leaf-burning community action & hotspot reporting.
4. **Direct Measurable Impact**: Household Breath Score, personal Exposure Diary with `"Your day in air"` timelines, Cost of Clean Air breakdown, and Plan-vs-Do-Nothing weekly comparisons.

---

## Indian National AQI (CPCB) Conversion & Dual Scale
When a selected city is inside India (`6.5°N–37.5°N, 68.0°E–97.5°E` or country = India), CleanBreath automatically computes and displays the **Indian National AQI (CPCB NAQI)** alongside a one-tap toggle to **US AQI** and displays the **dominant pollutant**, **EU AQI**, **PM2.5, PM10, NO2, SO2, O3, CO**, **data freshness stamp** (`Updated X minutes ago`), and **Confidence** (`High` / `Medium` / `Low`).

### CPCB NAQI Linear Sub-Index Breakpoints (`/src/lib/aqi.ts`)
For each pollutant concentration $C$, the sub-index $I$ is interpolated across official CPCB ranges ($I_{\text{low}}, I_{\text{high}}$ for $C_{\text{low}}, C_{\text{high}}$), and the reported NAQI is $\max(I_{\text{PM2.5}}, I_{\text{PM10}}, I_{\text{NO2}}, I_{\text{SO2}}, I_{\text{O3}}, I_{\text{CO}})$:
- **Good (`0–50`)**: PM2.5 `0–30`, PM10 `0–50`, NO2 `0–40`, SO2 `0–40`, O3 `0–50`, CO `0–1.0 mg/m³`
- **Satisfactory (`51–100`)**: PM2.5 `31–60`, PM10 `51–100`, NO2 `41–80`, SO2 `41–80`, O3 `51–100`, CO `1.1–2.0 mg/m³`
- **Moderate (`101–200`)**: PM2.5 `61–90`, PM10 `101–250`, NO2 `81–180`, SO2 `81–380`, O3 `101–168`, CO `2.1–10.0 mg/m³`
- **Poor (`201–300`)**: PM2.5 `91–120`, PM10 `251–350`, NO2 `181–280`, SO2 `381–800`, O3 `169–208`, CO `10.1–17.0 mg/m³`
- **Very Poor (`301–400`)**: PM2.5 `121–250`, PM10 `351–430`, NO2 `281–400`, SO2 `801–1600`, O3 `209–748`, CO `17.1–34.0 mg/m³`
- **Severe (`401–500`)**: PM2.5 `251–500`, PM10 `431–700`, NO2 `401–600`, SO2 `1601–2400`, O3 `749–1000`, CO `34.1–60.0 mg/m³`

---

## Key Features Added
1. **City Search, Save & Compare**: 300 ms debounced Open-Meteo Geocoding search, GPS location detection, up to 5 saved/starred cities, 3-city side-by-side comparison bar chart with ratio sentence, and 3 cleanest nearby cities for travel recovery.
2. **Smog Passport (Per-Person Profiles)**: Household member profiles (`ageBand`, health sensitivities, daily routine) with transparent stay-in limits, home status chips (`Okay outside` / `Short outings only` / `Stay in`), and per-person vs. merged family AI Daily Plans.
3. **Exposure Diary & Plan-vs-Do-Nothing Week**: Quick-tap log of places, mask type, and purifier status; stacked `"Your day in air"` exposure timeline; counterfactual `"what would have changed"`; Cost of Clean Air table (equity-sorted); and a side-by-side 7-day comparison.
4. **School & RWA Clean Air Report Card**: One-click notice generator with outdoor games yes/no, assembly & mask advice, English/Hindi/Marathi notice tabs, Copy, WhatsApp share, and `@media print` printable view.
5. **Burning Hotspot Reporting & Civic Draft**: Interactive Leaflet + OpenStreetMap map with clustered circular markers, rate-limited & PII-scrubbed (`server/store.ts`) reporting, and ready-to-send complaint draft (`Copy` / `WhatsApp` / `Email`) with honest helpline & tracking disclaimers.
6. **WhatsApp-First Sharing & Low-Literacy Simple Mode**: Canvas-generated Daily Air Card PNG, `wa.me` morning forward, and Simple View with large icons, 3-word labels, and EN/HI/MR speech synthesis read-aloud.
7. **Myth or Fact Library**: 16 science-checked winter smog claims (`Fact` / `Partially True` / `Myth`) integrated into Home & Masks and verified first inside `Ask CleanBreath`, returning `"Not Sure"` when a claim isn't backed by evidence.
8. **Database Migration Ready (`/supabase/`)**: Full Postgres schema with Row-Level Security (`/supabase/schema.sql`) and seed data (`/supabase/seed.sql`) prepared alongside local Express persistence (`data/store.json`).

---

## Responsible AI, Guardrails & Limitations
- **Strict Grounding & Schema Enforcement**: All AI calls run server-side (`/server/gemini.ts`) using versioned prompts under `/prompts/v1/`, Gemini JSON schema mode (`responseMimeType: "application/json"`), and strict Zod validation (`DailyPlanSchema`, `ExposureInsightsSchema`, `SchoolNoticeSchema`, `ComplaintMessageSchema`, `MythAnswerSchema`, `DailyCardTextSchema`, `ChatReplySchema`). Invalid outputs retry once and fall back cleanly to deterministic rule engines.
- **No Medical Diagnosis**: CleanBreath explicitly refuses medical diagnosis or medication changes and alerts users to consult a clinician when respiratory symptoms are mentioned.
- **Honest Confidence & Data Limitations**: Every AQI reading, daily tip, and exposure estimate carries a **Confidence** level (`High`/`Medium`/`Low`) and expandable **"Why this?"** drawer clarifying that Open-Meteo provides 4–11 km regional atmospheric model grids rather than a hyper-local street sensor.
- **Civic & Privacy Safety**: Burning hotspot descriptions scrub emails and phone numbers automatically and enforce per-IP rate limiting (`5 reports / 10 minutes`). CleanBreath generates complaint drafts for citizens and clearly states it cannot promise or track municipal enforcement.

---

## Data Sources & Exposure Assumptions (`/src/lib/exposure.ts`, `/src/lib/impact.ts`)
- **Live Data**: [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api), Open-Meteo Weather API, and Open-Meteo Geocoding API (15-minute `localStorage` cache + offline fallback).
- **Indoor/Outdoor Ratios**: Closed windows indoor ≈ `0.50×` outdoor PM2.5; HEPA or DIY MERV-13 purifier ≈ `0.25×`; outdoors = `1.0×`; roadside commute = `1.15×`; well-fitted N95/FFP2 = `0.20×` (`~80%` inhalation cut); surgical mask = `0.65×`.

---

## Setup & Verification Commands

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Run unit tests** (CPCB NAQI, Smog Passport, Exposure Diary, Myth Library, Mocked City Search & API fallback, Zod schemas):
   ```bash
   npm test
   ```
3. **Run development server** (Express + Vite on port 3000):
   ```bash
   npm run dev
   ```
4. **Type-check & build for production**:
   ```bash
   npm run lint
   npm run build
   npm start
   ```

