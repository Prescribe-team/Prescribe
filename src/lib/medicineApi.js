/**
 * Comprehensive Medicine API & Suggestion Engine
 * Combines a fast in-memory catalog of popular Indian & global medications
 * with the free National Library of Medicine (NIH) RxTerms REST API.
 */

// Helper to deduce form and dosage
export function deduceMedicineMeta(nameStr = '') {
  const s = nameStr.toLowerCase();
  
  if (s.includes('syrup') || s.includes('susp') || s.includes('suspension') || s.includes('liquid') || s.includes('sol') || s.includes('elixir')) {
    return { type: 'Syrup', dosage: '5 ml' };
  }
  if (s.includes('cap') || s.includes('capsule')) {
    return { type: 'Capsule', dosage: '1 Cap' };
  }
  if (s.includes('drop') || s.includes('drops') || s.includes('ophthalmic') || s.includes('nasal') || s.includes('otic')) {
    return { type: 'Drops', dosage: '2 Drops' };
  }
  if (s.includes('ointment') || s.includes('cream') || s.includes('gel') || s.includes('emulgel') || s.includes('lotion')) {
    return { type: 'Ointment', dosage: 'Apply Locally' };
  }
  if (s.includes('inhaler') || s.includes('respules') || s.includes('rotacap') || s.includes('puff')) {
    return { type: 'Inhaler', dosage: '2 Puffs' };
  }
  if (s.includes('inj') || s.includes('injection') || s.includes('vial') || s.includes('ampoule')) {
    return { type: 'Injection', dosage: '1 Inj' };
  }
  if (s.includes('sachet') || s.includes('powder') || s.includes('ors')) {
    return { type: 'Powder', dosage: '1 Sachet' };
  }
  return { type: 'Tablet', dosage: '1 Tab' };
}

// Curated high-frequency clinic medications (Indian Brands + Common Generics)
export const POPULAR_MEDICINES = [
  // Analgesics / Antipyretics
  { name: 'DOLO 650MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'paracetamol fever pain headache' },
  { name: 'DOLO 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'paracetamol fever pain' },
  { name: 'DOLO-250 SUSPENSION (SYRUP)', type: 'Syrup', dosage: '5 ml', tags: 'paracetamol pediatric fever' },
  { name: 'DOLO-120 SUSPENSION (SYRUP)', type: 'Syrup', dosage: '5 ml', tags: 'paracetamol infant fever' },
  { name: 'CALPOL 650MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'paracetamol fever' },
  { name: 'CALPOL 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'paracetamol fever' },
  { name: 'CALPOL 250MG/5ML SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'paracetamol pediatric fever syrup' },
  { name: 'CALPOL 120MG/5ML SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'paracetamol pediatric fever syrup' },
  { name: 'PARACETAMOL 650MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'fever pain' },
  { name: 'PARACETAMOL 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'fever pain' },
  { name: 'PARACETAMOL 125MG/5ML SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'fever syrup' },
  { name: 'COMBIFLAM TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'ibuprofen paracetamol body pain' },
  { name: 'COMBIFLAM PLUS TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'caffeine paracetamol headache' },
  { name: 'COMBIFLAM SUSPENSION (SYRUP)', type: 'Syrup', dosage: '5 ml', tags: 'ibuprofen paracetamol fever syrup' },
  { name: 'IBUGESIC PLUS SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'ibuprofen paracetamol fever syrup' },
  { name: 'IBUPROFEN 400MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'brufen pain swelling' },
  { name: 'ZERODOL-P TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'aceclofenac paracetamol joint pain' },
  { name: 'ZERODOL-SP TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'aceclofenac serratiopeptidase paracetamol swelling pain' },
  { name: 'ZERODOL-TH TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'thiocolchicoside muscle relaxant' },
  { name: 'HIFENAC-P TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'aceclofenac paracetamol pain' },
  { name: 'MEFTAL-SPAS TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'mefenamic acid dicyclomine stomach pain period cramps' },
  { name: 'MEFTAL 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'mefenamic acid fever pain' },
  { name: 'MEFTAL-P SUSPENSION (SYRUP)', type: 'Syrup', dosage: '5 ml', tags: 'mefenamic acid pediatric fever' },
  { name: 'VOVERAN 50MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'diclofenac pain' },
  { name: 'VOVERAN-SR 75MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'diclofenac joint arthritis' },
  { name: 'VOVERAN EMULGEL 30GM', type: 'Ointment', dosage: 'Apply Locally', tags: 'diclofenac gel pain' },
  { name: 'VOVERAN 1ML INJECTION', type: 'Injection', dosage: '1 Inj IM', tags: 'diclofenac injection pain' },
  { name: 'TRAMADOL 50MG CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'severe pain' },
  { name: 'ULTRACET TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'tramadol paracetamol' },

  // Antibiotics
  { name: 'AMOXICILLIN 500MG CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'amox antibiotic bacterial infection' },
  { name: 'AMOXICILLIN 250MG CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'amox pediatric' },
  { name: 'AMOXICILLIN 125MG/5ML DRY SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'amox pediatric syrup' },
  { name: 'AUGMENTIN 625 DUO TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'amoxicillin clavulanate antibiotic throat chest' },
  { name: 'AUGMENTIN 375MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'amoxicillin clavulanate' },
  { name: 'AUGMENTIN DDS DRY SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'amoxicillin clav dry syrup' },
  { name: 'CLAVAM 625MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'amoxicillin clavulanate' },
  { name: 'CLAVAM 375MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'amoxicillin clavulanate' },
  { name: 'CLAVAM DRY SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'amoxicillin clav dry syrup pediatric' },
  { name: 'MOXIKIND-CV 625 TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'amoxicillin clav' },
  { name: 'AZITHROMYCIN 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'azithral azee throat infection 3 days' },
  { name: 'AZITHROMYCIN 250MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'azithral pediatric' },
  { name: 'AZITHRAL 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'azithromycin throat chest' },
  { name: 'AZITHRAL 200MG/5ML SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'azithromycin pediatric syrup' },
  { name: 'AZEE 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'azithromycin' },
  { name: 'CEFIXIME 200MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'taxim zifi typhoid uri' },
  { name: 'CEFIXIME 100MG/5ML DRY SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'taxim zifi pediatric syrup' },
  { name: 'TAXIM-O 200MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cefixime antibiotic' },
  { name: 'TAXIM-O 50MG/5ML DRY SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'cefixime pediatric syrup' },
  { name: 'ZIFI 200MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cefixime antibiotic' },
  { name: 'ZIFI 100MG/5ML DRY SYRUP', type: 'Syrup', dosage: '5 ml', tags: 'cefixime syrup' },
  { name: 'MAHACEF 200MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cefixime' },
  { name: 'MONOCEF-O 200MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cefpodoxime antibiotic' },
  { name: 'DOXCEF 200MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cefpodoxime' },
  { name: 'GUDCEF 200MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cefpodoxime' },
  { name: 'CIPLOX 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'ciprofloxacin uti gut infection' },
  { name: 'CIPLOX EYE/EAR DROPS 10ML', type: 'Drops', dosage: '2 Drops', tags: 'ciprofloxacin eye ear infection' },
  { name: 'O2 TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'ofloxacin ornidazole loose motions diarrhea' },
  { name: 'ZENFLOX-OZ TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'ofloxacin ornidazole diarrhea' },
  { name: 'OFLOMAC 200MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'ofloxacin' },
  { name: 'METROGYL 400MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'metronidazole amoebiasis stomach' },
  { name: 'NORFLOX-TZ TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'norfloxacin tinidazole dysentery' },
  { name: 'DOXYCYCLINE 100MG CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'doxy-1 acne chest infection' },

  // Antacids / Gastrointestinal / Anti-emetic
  { name: 'PAN 40MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'pantoprazole acidity gas heartburn empty stomach' },
  { name: 'PAN-D CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'pantoprazole domperidone acidity nausea vomiting' },
  { name: 'PANTOCID 40MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'pantoprazole acidity' },
  { name: 'PANTOCID-DSR CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'pantoprazole domperidone sr' },
  { name: 'PANTOPRAZOLE 40MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'acidity gas gerd' },
  { name: 'RAZO 20MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'rabeprazole acidity' },
  { name: 'RAZO-D CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'rabeprazole domperidone' },
  { name: 'RABEPRAZOLE 20MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'acidity' },
  { name: 'OMEZ 20MG CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'omeprazole acidity' },
  { name: 'OMEZ-D CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'omeprazole domperidone' },
  { name: 'NEXPRO 40MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'esomeprazole acidity' },
  { name: 'NEXPRO-RD 40 CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'esomeprazole domperidone' },
  { name: 'DIGENE GEL ANTACID SYRUP 200ML', type: 'Syrup', dosage: '10 ml', tags: 'acidity heartburn syrup liquid' },
  { name: 'GELUSIL ANTACID SYRUP 200ML', type: 'Syrup', dosage: '10 ml', tags: 'acidity gas syrup' },
  { name: 'GELUSIL MPS CHEWABLE TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'acidity chewable' },
  { name: 'MUCAINE GEL ORAL SUSPENSION', type: 'Syrup', dosage: '10 ml', tags: 'oxethazaine antacid ulcer pain' },
  { name: 'SUCRAL-O SYRUP 200ML', type: 'Syrup', dosage: '10 ml', tags: 'sucralfate oxethazaine stomach ulcer' },
  { name: 'ONDEM 4MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'ondansetron vomiting nausea' },
  { name: 'ONDEM-MD 4MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'ondansetron mouth dissolving' },
  { name: 'ONDEM SYRUP (2MG/5ML)', type: 'Syrup', dosage: '5 ml', tags: 'ondansetron pediatric vomiting syrup' },
  { name: 'EMESET 4MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'ondansetron vomiting' },
  { name: 'DOMSTAL 10MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'domperidone nausea digestion' },
  { name: 'DOMSTAL BABY DROPS 30ML', type: 'Drops', dosage: '5 Drops', tags: 'domperidone infant vomiting' },
  { name: 'DOMSTAL SUSPENSION (SYRUP)', type: 'Syrup', dosage: '5 ml', tags: 'domperidone pediatric syrup' },
  { name: 'CYCLOPAM TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'dicyclomine paracetamol stomach cramp' },
  { name: 'CYCLOPAM SUSPENSION (SYRUP)', type: 'Syrup', dosage: '5 ml', tags: 'pediatric colic pain' },
  { name: 'COLIMEX DROPS 15ML', type: 'Drops', dosage: '5 Drops', tags: 'infant colic pain' },
  { name: 'DUPHALAC SYRUP 150ML', type: 'Syrup', dosage: '15 ml', tags: 'lactulose constipation stool softener' },
  { name: 'CREMAFFIN PLUS SYRUP 225ML', type: 'Syrup', dosage: '15 ml', tags: 'liquid paraffin constipation' },
  { name: 'DULCOFLEX 5MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'bisacodyl constipation' },
  { name: 'ECONORM 250MG SACHET', type: 'Powder', dosage: '1 Sachet', tags: 'saccharomyces boulardii probiotic loose motions' },
  { name: 'DAROLAC CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'probiotic diarrhea' },
  { name: 'VIZYLAC CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'b-complex lactic acid bacillus' },
  { name: 'SPORLAC-DS TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'lactobacillus probiotic' },
  { name: 'ELECTRAL ORS POWDER SACHET', type: 'Powder', dosage: '1 Sachet', tags: 'oral rehydration salts dehydration' },
  { name: 'WALYTE ORS SACHET', type: 'Powder', dosage: '1 Sachet', tags: 'ors electrolytes' },

  // Cough / Cold / Allergy / Respiratory
  { name: 'CETIRIZINE 10MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cetzine allergy cold runny nose itching' },
  { name: 'CETZINE 10MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cetirizine allergy' },
  { name: 'CETZINE SYRUP 60ML', type: 'Syrup', dosage: '5 ml', tags: 'cetirizine pediatric allergy syrup' },
  { name: 'LEVOCETIRIZINE 5MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'levocet allergy sneezes' },
  { name: 'LEVOCET 5MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'levocetirizine' },
  { name: 'LEVOCET SYRUP 60ML', type: 'Syrup', dosage: '5 ml', tags: 'levocetirizine pediatric syrup' },
  { name: 'MONTAIR-LC TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'montelukast levocetirizine asthma allergy cough' },
  { name: 'MONTEK-LC TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'montelukast levocetirizine' },
  { name: 'MONTAIR-LC KID SYRUP 60ML', type: 'Syrup', dosage: '5 ml', tags: 'montelukast pediatric syrup' },
  { name: 'ALLEGRA 120MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'fexofenadine non-drowsy allergy' },
  { name: 'ALLEGRA 180MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'fexofenadine skin allergy hives' },
  { name: 'ALLEGRA SUSPENSION (SYRUP)', type: 'Syrup', dosage: '5 ml', tags: 'fexofenadine pediatric syrup' },
  { name: 'CHESTON COLD TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cetirizine phenylephrine paracetamol cold fever' },
  { name: 'SINAREST TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cold headache runny nose' },
  { name: 'WIKORYL TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cold congestion' },
  { name: 'SOLVIN COLD TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'cold fever' },
  { name: 'ASCORIL-D COUGH SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'dry cough syrup dextromethorphan' },
  { name: 'ASCORIL-LS COUGH SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'wet cough syrup mucus levosalbutamol ambroxol' },
  { name: 'GRILINCTUS COUGH SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'dry cough syrup' },
  { name: 'GRILINCTUS-BM SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'wet cough syrup terbutaline' },
  { name: 'GRILINCTUS-DX SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'cough syrup' },
  { name: 'BENADRYL COUGH SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'cough cold syrup' },
  { name: 'BENADRYL DR SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'dry cough syrup' },
  { name: 'ALEX COUGH SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'cough syrup' },
  { name: 'ZEDEX COUGH SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'cough syrup' },
  { name: 'CHERICOF SYRUP 100ML', type: 'Syrup', dosage: '5 ml', tags: 'pediatric cough syrup' },
  { name: 'ASTHALIN INHALER (100MCG)', type: 'Inhaler', dosage: '2 Puffs', tags: 'salbutamol asthma wheezing breathlessness' },
  { name: 'ASTHALIN SYRUP (2MG/5ML)', type: 'Syrup', dosage: '5 ml', tags: 'salbutamol pediatric asthma syrup' },
  { name: 'ASTHALIN RESPULES 2.5MG', type: 'Inhaler', dosage: '1 Respule', tags: 'nebulization salbutamol' },
  { name: 'BUDECORT 200 INHALER', type: 'Inhaler', dosage: '2 Puffs', tags: 'budesonide inhaler asthma' },
  { name: 'BUDECORT 0.5MG RESPULES', type: 'Inhaler', dosage: '1 Respule', tags: 'budesonide nebulizer' },
  { name: 'FORACORT 200 INHALER', type: 'Inhaler', dosage: '2 Puffs', tags: 'formoterol budesonide asthma copd' },
  { name: 'FORACORT 400 INHALER', type: 'Inhaler', dosage: '2 Puffs', tags: 'asthma copd' },
  { name: 'DUOLIN RESPULES 2.5ML', type: 'Inhaler', dosage: '1 Respule', tags: 'ipratropium levosalbutamol nebulizer' },
  { name: 'OTRIVIN ADULT NASAL DROPS 10ML', type: 'Drops', dosage: '2 Drops', tags: 'xylometazoline blocked nose nasal spray' },
  { name: 'OTRIVIN PAEDIATRIC NASAL DROPS', type: 'Drops', dosage: '2 Drops', tags: 'pediatric blocked nose' },
  { name: 'NASIVION ADULT NASAL DROPS', type: 'Drops', dosage: '2 Drops', tags: 'oxymetazoline blocked nose' },
  { name: 'NASIVION BABY SALINE DROPS', type: 'Drops', dosage: '2 Drops', tags: 'infant saline nasal drops' },

  // Vitamins / Minerals / Supplements
  { name: 'UPRISE-D3 60K CAPSULE', type: 'Capsule', dosage: '1 Cap Weekly', tags: 'vitamin d3 cholecalciferol bone weakness' },
  { name: 'CALCIROL 60K SACHET', type: 'Powder', dosage: '1 Sachet Weekly', tags: 'vitamin d3 powder with milk' },
  { name: 'D-RISE 60K CAPSULE', type: 'Capsule', dosage: '1 Cap Weekly', tags: 'vitamin d3' },
  { name: 'SHELCAL 500 TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'calcium vitamin d3 bone joint' },
  { name: 'SHELCAL-HD TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'calcium high dose' },
  { name: 'SHELCAL SYRUP 200ML', type: 'Syrup', dosage: '5 ml', tags: 'calcium pediatric syrup' },
  { name: 'CIPCAL 500 TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'calcium vitamin d3' },
  { name: 'BECOSULES CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'vitamin b complex vitamin c mouth ulcers energy' },
  { name: 'BECOSULES Z CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'b complex zinc' },
  { name: 'NEUROBION FORTE TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'vitamin b12 b1 b6 nerve health tingling' },
  { name: 'NEUROBION FORTE RF INJECTION', type: 'Injection', dosage: '1 Inj IM', tags: 'vitamin b12 injection' },
  { name: 'ZINCOVIT TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'multivitamin multimineral zinc immunity' },
  { name: 'ZINCOVIT SYRUP 200ML', type: 'Syrup', dosage: '5 ml', tags: 'pediatric multivitamin syrup' },
  { name: 'ZINCOVIT BABY DROPS 15ML', type: 'Drops', dosage: '1 ml', tags: 'infant vitamins' },
  { name: 'SUPRADYN DAILY TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'multivitamin minerals' },
  { name: 'DEXORANGE SYRUP 200ML', type: 'Syrup', dosage: '10 ml', tags: 'iron folic acid b12 anemia hemoglobin' },
  { name: 'DEXORANGE CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'iron supplement' },
  { name: 'OROFER-XT TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'ferrous ascorbate folic acid iron' },
  { name: 'LIMCEE 500MG CHEWABLE TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'vitamin c ascorbic acid immunity' },
  { name: 'CELIN 500MG CHEWABLE TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'vitamin c chewable' },
  { name: 'EVION 400MG CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'vitamin e skin hair antioxidant' },
  { name: 'EVION 600MG CAPSULE', type: 'Capsule', dosage: '1 Cap', tags: 'vitamin e' },
  { name: 'FOLVITE 5MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'folic acid pregnancy anemia' },

  // Diabetes & Blood Pressure
  { name: 'GLYCOMET 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'metformin diabetes sugar' },
  { name: 'GLYCOMET-SR 500MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'metformin sustained release' },
  { name: 'GLYCOMET-GP 1 TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'metformin glimepiride sugar' },
  { name: 'GLYCOMET-GP 2 TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'metformin glimepiride' },
  { name: 'TELMA 40MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'telmisartan blood pressure hypertension bp' },
  { name: 'TELMA 20MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'telmisartan bp' },
  { name: 'TELMA-H TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'telmisartan hydrochlorothiazide bp' },
  { name: 'TELMA-AM TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'telmisartan amlodipine bp' },
  { name: 'AMLONG 5MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'amlodipine blood pressure' },
  { name: 'AMLONG 2.5MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'amlodipine bp' },
  { name: 'ATORVA 10MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'atorvastatin cholesterol heart' },
  { name: 'ATORVA 20MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'atorvastatin cholesterol' },
  { name: 'ROSUVAS 10MG TABLET', type: 'Tablet', dosage: '1 Tab', tags: 'rosuvastatin cholesterol' },

  // Topicals / Ointments / Eye & Ear Drops
  { name: 'BETADINE 10% OINTMENT 20GM', type: 'Ointment', dosage: 'Apply Locally', tags: 'povidone iodine antiseptic wound cut burn' },
  { name: 'BETADINE GARGLE 2% 100ML', type: 'Syrup', dosage: 'Gargle Twice Daily', tags: 'sore throat mouth wash' },
  { name: 'SOFRAMYCIN SKIN CREAM 30GM', type: 'Ointment', dosage: 'Apply Locally', tags: 'framycetin antibiotic wound cream' },
  { name: 'CANDID-B CREAM 20GM', type: 'Ointment', dosage: 'Apply Locally', tags: 'clotrimazole beclomethasone fungal itching ringworm' },
  { name: 'CANDID MOUTH PAINT 15ML', type: 'Drops', dosage: 'Apply on tongue', tags: 'oral thrush fungal' },
  { name: 'QUADRIDERM RF CREAM 10GM', type: 'Ointment', dosage: 'Apply Locally', tags: 'eczema dermatitis fungal bacterial' },
  { name: 'VOLINI PAIN RELIEF GEL 30GM', type: 'Ointment', dosage: 'Apply Locally', tags: 'back pain neck pain sprain' },
  { name: 'OMNIGEL 30GM', type: 'Ointment', dosage: 'Apply Locally', tags: 'diclofenac pain relief gel' },
  { name: 'MOXICIP EYE DROPS 5ML', type: 'Drops', dosage: '2 Drops', tags: 'moxifloxacin conjunctivitis red eye' },
  { name: 'REFRESH TEARS EYE DROPS 10ML', type: 'Drops', dosage: '2 Drops', tags: 'carboxymethylcellulose dry eyes lubricate' },
  { name: 'WAXOLVE EAR DROPS 10ML', type: 'Drops', dosage: '3 Drops', tags: 'ear wax remover blocked ear' },
  { name: 'TETANUS TOXOID (TT) 0.5ML INJ', type: 'Injection', dosage: '1 Inj IM', tags: 'tetanus vaccine injury cut' }
];

// In-memory cache of saved custom medicines
let customMedicinesCache = [];
const normalizeMedicineName = (name) => String(name || '').trim().replace(/\s+/g, ' ').toUpperCase();
const dedupeMedicines = (items) => [...new Map(
  (Array.isArray(items) ? items : [])
    .filter((item) => item?.name && normalizeMedicineName(item.name).length > 1)
    .map((item) => [normalizeMedicineName(item.name), { ...item, name: normalizeMedicineName(item.name) }])
).values()];

// Load from localStorage immediately for synchronous zero-latency access
try {
  if (typeof window !== 'undefined') {
    const local = localStorage.getItem('customMedicines');
    if (local) {
      customMedicinesCache = dedupeMedicines(JSON.parse(local));
    }
  }
} catch (e) {}

// Fetch permanently saved medicines from JSON / API
export async function loadCustomMedicines() {
  try {
    const res = await fetch('/api/medicines');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        customMedicinesCache = dedupeMedicines(data);
        try {
          localStorage.setItem('customMedicines', JSON.stringify(customMedicinesCache));
        } catch (e) {}
        return data;
      }
    }
  } catch (err) {
    // Fallback to static JSON file
    try {
      const staticRes = await fetch('/custom-medicines.json');
      if (staticRes.ok) {
        const data = await staticRes.json();
        if (Array.isArray(data)) {
          customMedicinesCache = dedupeMedicines(data);
          try {
            localStorage.setItem('customMedicines', JSON.stringify(customMedicinesCache));
          } catch (e) {}
          return data;
        }
      }
    } catch (e) {}
  }
  return customMedicinesCache;
}

// Automatically initiate load in background
if (typeof window !== 'undefined') {
  loadCustomMedicines();
}

/**
 * Saves a medicine to custom-medicines.json and local cache
 */
export async function saveCustomMedicine(med) {
  if (!med || !med.name || typeof med.name !== 'string') return;
  const normName = normalizeMedicineName(med.name);
  if (normName.length < 2) return;

  const newEntry = {
    name: normName,
    type: med.type || 'Tablet',
    dosage: med.dosage || '',
    source: 'Saved Medicine',
    updatedAt: new Date().toISOString()
  };

  // Update in-memory cache
  const idx = customMedicinesCache.findIndex((m) => normalizeMedicineName(m.name) === normName);
  if (idx >= 0) {
    customMedicinesCache[idx] = { ...customMedicinesCache[idx], ...newEntry };
  } else {
    customMedicinesCache.unshift(newEntry);
  }

  // Update localStorage
  try {
    localStorage.setItem('customMedicines', JSON.stringify(customMedicinesCache));
  } catch (e) {}

  // Send to backend API to write to custom-medicines.json (and Netlify Blobs)
  try {
    fetch('/api/medicines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newEntry)
    }).catch(() => {});
  } catch (e) {}

  return newEntry;
}

/**
 * Bulk save multiple medicines (e.g. when prescription is printed)
 */
export async function saveMedicinesList(medicinesList = []) {
  if (!Array.isArray(medicinesList)) return;
  const namedEntries = medicinesList
    .filter((m) => m && m.name && normalizeMedicineName(m.name).length > 1)
    .map((m) => ({
      name: normalizeMedicineName(m.name),
      type: m.type || 'Tablet',
      dosage: m.dosage || '',
      source: 'Saved Medicine',
      updatedAt: new Date().toISOString()
    }));
  const valid = dedupeMedicines(namedEntries);

  if (valid.length === 0) return;

  valid.forEach((entry) => {
    const idx = customMedicinesCache.findIndex((m) => normalizeMedicineName(m.name) === entry.name);
    if (idx >= 0) {
      customMedicinesCache[idx] = { ...customMedicinesCache[idx], ...entry };
    } else {
      customMedicinesCache.unshift(entry);
    }
  });

  try {
    customMedicinesCache = dedupeMedicines(customMedicinesCache);
    localStorage.setItem('customMedicines', JSON.stringify(customMedicinesCache));
    fetch('/api/medicines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(valid)
    }).catch(() => {});
  } catch (e) {}
}

/**
 * Searches saved medicines first (priority), then local catalog (0ms), then queries the NIH RxTerms API.
 * Combines, dedupes, and returns formatted suggestions.
 */
export async function searchMedicines(query = '') {
  const q = query.trim();
  const qLower = q.toLowerCase();

  // 1. Saved Medicines (Doctor's personalized permanent catalog) - HIGHEST PRIORITY
  const savedMatches = customMedicinesCache.filter((m) => {
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(qLower) ||
      (m.type && m.type.toLowerCase().startsWith(qLower))
    );
  }).map((m) => ({ ...m, source: 'Saved Medicine', isSaved: true }));

  if (!q) {
    // Return saved medicines first, followed by popular medicines
    const uniqueSavedMatches = [...new Map(
      savedMatches.map((item) => [normalizeMedicineName(item.name), item])
    ).values()];
    const combined = [...uniqueSavedMatches.slice(0, 8)];
    const existingNames = new Set(combined.map((m) => normalizeMedicineName(m.name)));
    POPULAR_MEDICINES.slice(0, 15).forEach((item) => {
      const key = normalizeMedicineName(item.name);
      if (!existingNames.has(key)) {
        existingNames.add(key);
        combined.push(item);
      }
    });
    return combined.slice(0, 15);
  }

  // 2. Local Popular Medicines Search (Instant)
  const localMatches = POPULAR_MEDICINES.filter((m) => {
    return (
      m.name.toLowerCase().includes(qLower) ||
      (m.tags && m.tags.includes(qLower)) ||
      m.type.toLowerCase().startsWith(qLower)
    );
  });

  // Combine Saved + Local Matches (Saved takes precedence)
  const existingNames = new Set();
  const initialCombined = [];

  savedMatches.forEach((m) => {
    const key = normalizeMedicineName(m.name);
    if (!existingNames.has(key)) {
      existingNames.add(key);
      initialCombined.push(m);
    }
  });

  localMatches.forEach((m) => {
    const key = normalizeMedicineName(m.name);
    if (!existingNames.has(key)) {
      existingNames.add(key);
      initialCombined.push(m);
    }
  });

  // If query is short (< 2 characters), saved + local is plenty
  if (q.length < 2) {
    return initialCombined.slice(0, 12);
  }

  // 3. Query Free NIH Clinical Tables RxTerms API for broader database coverage
  try {
    const url = `https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search?terms=${encodeURIComponent(q)}&ef=STRENGTHS_AND_FORMS&maxList=12`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500); // 2.5s max timeout

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      const [, names = [], extras = {}] = data;
      const strengthsMap = extras?.STRENGTHS_AND_FORMS || [];

      const apiMatches = [];

      names.forEach((rawName, idx) => {
        // Strip "(Oral Pill)", "(Oral Liquid)", etc.
        const cleanBase = rawName.replace(/\s*\([^)]*\)/g, '').trim().toUpperCase();
        const strengths = strengthsMap[idx] || [];

        if (strengths.length > 0) {
          // Add up to 2 popular strengths
          strengths.slice(0, 2).forEach((str) => {
            const formatted = `${cleanBase} ${str.toUpperCase()}`;
            const meta = deduceMedicineMeta(`${rawName} ${str}`);
            apiMatches.push({
              name: formatted,
              type: meta.type,
              dosage: meta.dosage,
              source: 'NIH Database'
            });
          });
        } else {
          const meta = deduceMedicineMeta(rawName);
          apiMatches.push({
            name: cleanBase,
            type: meta.type,
            dosage: meta.dosage,
            source: 'NIH Database'
          });
        }
      });

      // Deduplicate against saved + local matches
      const combined = [...initialCombined];

      apiMatches.forEach((item) => {
        const key = normalizeMedicineName(item.name);
        if (!existingNames.has(key)) {
          existingNames.add(key);
          combined.push(item);
        }
      });

      return combined.slice(0, 18);
    }
  } catch (err) {
    console.debug('NIH API search skipped/failed, using local matches', err);
  }

  return initialCombined.slice(0, 15);
}
