import type { MythEntry } from '../types/cleanbreath.ts';

export const MYTH_LIBRARY: MythEntry[] = [
  {
    id: 'myth-jaggery',
    belief: 'Eating jaggery (gur) cleans PM2.5 particles out of your lungs.',
    keywords: ['jaggery', 'gur', 'gud', 'sweet'],
    verdict: 'Myth',
    explanation:
      'Jaggery provides iron and energy, which helps general nutrition, but digested food enters the stomach—it cannot physically scrub microscopic PM2.5 out of lung alveoli.',
    sourceLabel: 'ICMR / Lung Care Foundation India',
    sourceUrl: 'https://www.who.int/health-topics/air-pollution',
  },
  {
    id: 'myth-steam',
    belief: 'Steam inhalation flushes deep air-pollution particles from your lungs.',
    keywords: ['steam', 'bhap', 'inhalation', 'vapor'],
    verdict: 'Partially True',
    explanation:
      'Warm steam can soothe a dry or irritated nose and throat, but it does not remove ultrafine PM2.5 trapped deep in the lower airways. Avoid scalding hot steam around young kids.',
    sourceLabel: 'WHO Respiratory Guidance',
    sourceUrl: 'https://www.who.int/health-topics/air-pollution',
  },
  {
    id: 'myth-plants',
    belief: 'Two or three indoor plants in a bedroom filter out heavy winter smog.',
    keywords: ['plant', 'plants', 'snake plant', 'areca', 'money plant', 'tulsi'],
    verdict: 'Myth',
    explanation:
      'Lab chambers showed plants absorb trace gases slowly, but real-world studies prove you would need dozens of plants per square meter to match even a basic HEPA or DIY box-fan filter.',
    sourceLabel: 'Drexel University Indoor Air Review',
    sourceUrl: 'https://www.epa.gov/indoor-air-quality-iaq',
  },
  {
    id: 'myth-wet-cloth',
    belief: 'Placing a damp cloth strip along leaky window gaps reduces indoor dust & soot.',
    keywords: ['wet cloth', 'damp cloth', 'towel', 'window gap', 'seal'],
    verdict: 'Fact',
    explanation:
      'Sealing obvious cracks around sliding or wooden windows slows polluted outdoor air from drafting straight into sleeping spaces. Rinse the cloth daily so mold never grows.',
    sourceLabel: 'ASHRAE Residential Sealing Notes',
    sourceUrl: 'https://www.ashrae.org/technical-resources',
  },
  {
    id: 'myth-oil-nose',
    belief: 'Putting mustard oil or ghee drops inside nostrils blocks PM2.5.',
    keywords: ['oil', 'mustard', 'ghee', 'nostril', 'nasal', 'drops'],
    verdict: 'Myth',
    explanation:
      'Applying oil inside the nose can trap coarse dust slightly, but carries a real risk of lipoid pneumonia if aspirated into the lungs and does not stop fine PM2.5.',
    sourceLabel: 'Pulmonology Clinical Safety Guidance',
    sourceUrl: 'https://www.lung.org/clean-air',
  },
  {
    id: 'myth-lemon-water',
    belief: 'Drinking warm lemon water or turmeric milk detoxes smog exposure.',
    keywords: ['lemon', 'haldi', 'turmeric', 'detox', 'honey', 'kadha'],
    verdict: 'Partially True',
    explanation:
      'Hydration and antioxidant-rich foods support general immune health, but no drink removes inhaled combustion soot. Source reduction and N95 filtration remain essential.',
    sourceLabel: 'WHO Diet & Environmental Health',
    sourceUrl: 'https://www.who.int/health-topics/air-pollution',
  },
  {
    id: 'myth-morning-jog',
    belief: 'Early morning 6 AM winter walks are the healthiest time for fresh air.',
    keywords: ['morning', 'walk', 'jog', '6 am', 'dawn', 'exercise'],
    verdict: 'Myth',
    explanation:
      'During winter thermal inversions, cold air traps exhaust and biomass smoke near street level at dawn. Midday afternoon hours (usually 1–4 PM) typically have much lower AQI.',
    sourceLabel: 'CPCB India Winter Inversion Bulletin',
    sourceUrl: 'https://cpcb.nic.in/',
  },
  {
    id: 'myth-cloth-mask',
    belief: 'A cotton scarf, dupatta, or cloth mask protects against winter smog PM2.5.',
    keywords: ['cloth', 'scarf', 'dupatta', 'handkerchief', 'rumal'],
    verdict: 'Myth',
    explanation:
      'Cloth weaves block coarse road dust you can see, but microscopic PM2.5 particles (30x thinner than a human hair) pass straight through gaps and fabric pores. Use a fitted N95/FFP2.',
    sourceLabel: 'NIOSH / US EPA Mask Efficacy',
    sourceUrl: 'https://www.epa.gov/wildfire-smoke-course',
  },
  {
    id: 'myth-surgical-mask',
    belief: 'Blue 3-ply surgical masks give the same smog protection as N95 masks.',
    keywords: ['surgical', '3-ply', 'blue mask'],
    verdict: 'Myth',
    explanation:
      'Surgical masks have loose cheek gaps that let 40–60% of polluted air leak around the edges, whereas a properly sealed N95/FFP2 filters ≥94–95% of fine particles.',
    sourceLabel: 'NIOSH Respirator Fit Studies',
    sourceUrl: 'https://www.cdc.gov/niosh/',
  },
  {
    id: 'myth-wash-n95',
    belief: 'Washing an N95 mask with soap and water makes it clean to reuse.',
    keywords: ['wash', 'soap', 'clean mask', 'reuse n95'],
    verdict: 'Myth',
    explanation:
      'Water and soap destroy the electrostatic charge inside N95 filter fibers, dropping filtration efficiency sharply. Instead, air-dry N95s in a paper bag between uses.',
    sourceLabel: 'US CDC Respirator Reuse Guidance',
    sourceUrl: 'https://www.cdc.gov/niosh/',
  },
  {
    id: 'myth-ac-recirc',
    belief: 'Setting a car AC to "recirculate" lowers in-cabin pollution in heavy traffic.',
    keywords: ['car ac', 'recirculate', 'cabin', 'traffic'],
    verdict: 'Fact',
    explanation:
      'Recirculation mode cuts fresh tailpipe exhaust drawn from bumpers ahead of you by 40–70% in dense traffic. Crack a window briefly on open roads so CO2 stays fresh.',
    sourceLabel: 'University of Surrey Traffic Exposure Study',
    sourceUrl: 'https://www.epa.gov/indoor-air-quality-iaq',
  },
  {
    id: 'myth-incense',
    belief: 'Burning agarbatti, dhoop, or camphor purifies indoor air.',
    keywords: ['agarbatti', 'incense', 'dhoop', 'camphor', 'kapoor', 'candle'],
    verdict: 'Myth',
    explanation:
      'Smoke from incense, camphor, and mosquito coils releases heavy indoor PM2.5 and VOCs that can push bedroom pollution higher than outdoor smog.',
    sourceLabel: 'WHO Household Air Pollution Guidelines',
    sourceUrl: 'https://www.who.int/health-topics/air-pollution',
  },
  {
    id: 'myth-ionizer',
    belief: 'Air ionizers and ozone generators are safer than True HEPA purifiers.',
    keywords: ['ionizer', 'ozone', 'negative ion'],
    verdict: 'Myth',
    explanation:
      'Ionizers and ozone generators can emit ground-level ozone—a lung irritant—and create secondary chemical byproducts. Stick to mechanical True HEPA + activated carbon filters.',
    sourceLabel: 'US EPA Ozone & Air Cleaners Guide',
    sourceUrl: 'https://www.epa.gov/indoor-air-quality-iaq',
  },
  {
    id: 'myth-wet-mop',
    belief: 'Wet mopping floors is better than dry broom sweeping during smog days.',
    keywords: ['mop', 'broom', 'sweep', 'jhadu', 'pocha', 'dust'],
    verdict: 'Fact',
    explanation:
      'Dry sweeping kicks settled PM10 and soot right back into breathing height; wet mopping (pocha) traps dust cleanly into water.',
    sourceLabel: 'EPA Indoor Particulate Control',
    sourceUrl: 'https://www.epa.gov/indoor-air-quality-iaq',
  },
  {
    id: 'myth-leaf-burn',
    belief: 'Burning a small pile of dry garden leaves barely affects neighborhood air.',
    keywords: ['leaf', 'leaves', 'burning', 'bonfire', 'garbage fire'],
    verdict: 'Myth',
    explanation:
      'Smoldering damp leaves burn inefficiently and release dense PM2.5, PAHs, and carbon monoxide at breathing height—affecting dozens of nearby homes immediately.',
    sourceLabel: 'CPCB Municipal Solid Waste Rules',
    sourceUrl: 'https://cpcb.nic.in/',
  },
  {
    id: 'myth-tadka-hood',
    belief: 'Covering pans and running the kitchen exhaust cuts indoor cooking PM2.5.',
    keywords: ['tadka', 'frying', 'kitchen', 'exhaust', 'chimney', 'lid'],
    verdict: 'Fact',
    explanation:
      'High-heat cooking generates huge ultrafine aerosol spikes; venting right at the stove and covering pots dramatically limits smoke spreading to bedrooms.',
    sourceLabel: 'Lawrence Berkeley National Lab Cooking Study',
    sourceUrl: 'https://www.epa.gov/indoor-air-quality-iaq',
  },
];

export function findMatchingMyth(query: string): MythEntry | null {
  const q = query.toLowerCase();
  let best: MythEntry | null = null;
  let bestScore = 0;

  for (const entry of MYTH_LIBRARY) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (q.includes(kw)) {
        score += kw.length;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  return bestScore > 0 ? best : null;
}
