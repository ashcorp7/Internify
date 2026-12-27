// Unified data definitions & lazy JSON loaders matching AppData.kt
const roundDec = (x, d = 1) => {
  const p = Math.pow(10, d);
  const r = Math.round(x * p) / p;
  return d === 0 || Number.isInteger(r) ? String(Math.trunc(r)) : String(r);
};

export const YEAR_OPTIONS = [
  { id: "1st MBBS", label: "1st Year MBBS" },
  { id: "2nd MBBS", label: "2nd Year MBBS" },
  { id: "3rd MBBS part 1", label: "3rd Year MBBS" },
  { id: "Final MBBS", label: "Final Year MBBS" },
  { id: "Intern", label: "Intern" },
  { id: "Other", label: "Other" }
];

export const EXAMS = [
  {
    id: "general",
    category: "general",
    name: "General Examination",
    shortName: "General",
    icon: "assets/exam_general.png",
    color: "#0d9488",
    subtitle: "Observations, PICKLE signs, vitals & JVP",
    tags: ["PICKLE", "Vitals", "JVP", "Head-to-Toe"],
    groups: [
      ["Preparation & Consent", "Observation", [
        { t: "Hand hygiene, introduce yourself & take informed consent", d: "Sanitise or wash hands, greet the patient by name, explain the examination briefly in their language, and ask permission.", tip: "Position patient supine at 45° for comfort; stand on the right side of the bed." },
        { t: "Adequate lighting, exposure & chaperone", d: "Use bright natural daylight whenever possible (essential for icterus and pallor). Expose only the needed area while preserving dignity.", tip: "Always arrange a same-sex attendant/chaperone when examining the opposite sex." }
      ]],
      ["General Observations", "Observation", [
        { t: "Consciousness, orientation & GCS", d: "Assess if awake, alert and oriented to time, place and person. Note responsiveness and cooperation.", tip: "Record E/V/M separately if sensorium is altered." },
        { t: "Built, nourishment & anthropometry", d: "Comment on skeletal frame (built: thin/average/heavy) and soft tissue/muscle mass (nourishment). Record height (cm), weight (kg), BMI and MUAC if relevant.", tip: "Asian Indian BMI normal range is 18.5–22.9 kg/m²." },
        { t: "Decubitus, posture & respiratory distress", d: "Note how the patient lies or sits (supine, propped up/orthopnoea, tripod) and look for agitation, accessory muscle use, or pain grimacing.", tip: "Orthopnoea or tripod posture suggests cardiac/respiratory compromise." },
        { t: "Facies, speech, hydration & odour", d: "Observe characteristic facies (e.g. thyrotoxic, cushingoid, masked), tongue/skin turgor for hydration, and breath odour (ketotic, uraemic, hepatic).", tip: "Dry axilla and sunken eyes suggest moderate-to-severe dehydration." }
      ]],
      ["PICKLE Signs", "Observation", [
        { t: "P — Pallor", d: "Retract the lower eyelids gently to inspect the lower palpebral conjunctiva. Also check the tongue, buccal mucosa, palmar creases and nail beds in natural light.", tip: "Disappearance of palmar crease redness roughly correlates with Hb < 7 g/dL." },
        { t: "I — Icterus", d: "Ask the patient to look down while you gently lift the upper eyelid to examine the upper bulbar sclera in daylight. Also check frenulum of tongue, soft palate and palms.", tip: "Clinically visible icterus usually appears when serum bilirubin > 2.5–3 mg/dL." },
        { t: "C — Cyanosis", d: "Differentiate central (warm tongue, lips, oral mucosa) from peripheral (cold fingers, toes, nose tip, earlobes). Warm the hand to see if peripheral cyanosis resolves.", tip: "Needs > 5 g/dL deoxygenated Hb in capillaries; may be absent in severe anaemia." },
        { t: "C / K — Clubbing & Koilonychia", d: "Check Lovibond profile angle (>180°), nail-bed fluctuation test, and Schamroth window sign (obliteration of diamond gap). Inspect nails for flattening (platynychia) or spooning (koilonychia).", tip: "Grades: I fluctuation, II loss of angle, III parrot-beak curving, IV drumstick/HPOA." },
        { t: "L — Lymphadenopathy", d: "Palpate cervical chains from behind with slightly flexed neck (submental, submandibular, pre/post-auricular, anterior/posterior cervical, supraclavicular). Check axillary, epitrochlear and inguinal nodes.", tip: "Always feel left supraclavicular fossa (Virchow's node / Troisier's sign)." },
        { t: "E — Edema (Pedal & Sacral)", d: "Press firmly with the thumb over the medial malleolus or lower third of tibia for 5–10 seconds, then check for pitting. Check the sacrum in bedridden patients.", tip: "Document level (ankle, mid-shin, knee, thigh) and pitting vs non-pitting (e.g. lymphoedema/myxoedema)." }
      ]],
      ["Vitals & JVP", "Demonstration", [
        { t: "Pulse — all 7 features & peripheral pulses", d: "Palpate right radial artery with three fingers: rate (60s), rhythm, volume, character, condition of vessel wall, radio-radial and radio-femoral delay. Feel carotid, brachial, femoral, popliteal, PT and DP bilaterally.", tip: "Compare radial pulse volume with BP; note collapsing, slow-rising or pulsus paradoxus." },
        { t: "Blood pressure (both arms)", d: "Use correctly sized cuff (bladder width ~40%, length ~80% of arm circumference). Measure supine in both arms after 5 min rest; add standing BP at 1 & 3 min if orthostasis suspected.", tip: "Difference > 15–20 mmHg between arms suggests subclavian stenosis or aortic dissection." },
        { t: "Respiratory rate & pattern", d: "Count quietly for a full 60 seconds while pretending to hold the wrist pulse so the patient does not alter breathing. Note depth, rhythm and type.", tip: "Normal adult RR: 12–20/min. Women: thoracoabdominal; men: abdominothoracic." },
        { t: "Temperature & SpO₂", d: "Record axillary or oral temperature (add fever pattern from chart if febrile). Apply pulse oximeter to a warm, unvarnished finger and wait for a steady waveform.", tip: "Normal SpO₂: 95–100% on room air (target 88–92% in known CO₂-retaining COPD)." },
        { t: "Jugular venous pressure (JVP) & HJR", d: "Position patient at 45° with head turned slightly left. Identify internal jugular vein double pulsation between SCM heads; measure vertical height above sternal angle. Perform gentle RUQ pressure for 10s (hepatojugular reflux).", tip: "Normal JVP is ≤ 3–4 cm vertical height above sternal angle (≤ 8–9 cm H₂O)." }
      ]],
      ["Head-to-Toe Survey", "Observation", [
        { t: "Skin, hair & peripheral stigmata", d: "Look for petechiae, purpura, ecchymoses, rashes, spider naevi, palmar erythema, gynaecomastia, xanthomas, pigmentation and scratch marks.", tip: "Match findings early to system clues (e.g. spider naevi + palmar erythema in CLD)." },
        { t: "Oral cavity, thyroid & spine quick check", d: "Inspect dentition, tongue (glossitis, coating), tonsils, and palate. Briefly palpate thyroid for goitre during swallowing and inspect neck/back for scars or deformities.", tip: "Completes a textbook long-case general examination." }
      ]]
    ],
    present: "Patient is conscious, cooperative and oriented to time, place and person, moderately built and nourished, lying comfortably at 45° in no obvious distress. There is no pallor, icterus, cyanosis, clubbing, koilonychia, lymphadenopathy or pedal oedema. Pulse __/min, regular, normal volume, no radio-femoral delay; all peripheral pulses felt. BP __/__ mmHg in the right arm supine. RR __/min, regular. Temperature __°F. SpO₂ __% on room air. JVP not raised. No peripheral stigmata of chronic disease."
  },
  {
    id: "rs",
    category: "systemic",
    name: "Respiratory System",
    shortName: "RS",
    icon: "assets/exam_rs.png",
    color: "#0284c7",
    subtitle: "Chest inspection, expansion, percussion & breath sounds",
    tags: ["Inspection", "Palpation", "Percussion", "Auscultation"],
    groups: [
      ["Observation / Inspection", "Observation", [
        { t: "Upper airway & bedside clues", d: "Look for nasal polyps, deviated septum, pharyngeal congestion, oxygen devices, sputum cup (note colour, volume, odour) and inhalers at the bedside.", tip: "Rusty sputum suggests pneumococcal pneumonia; foul copious sputum suggests bronchiectasis/abscess." },
        { t: "Chest shape, symmetry & deformities", d: "Inspect from the foot end and side for barrel chest (AP > transverse), pectus excavatum/carinatum, kyphoscoliosis, drooping shoulder or flattening.", tip: "Unilateral apical flattening suggests old TB fibrosis or collapse." },
        { t: "Tracheal trail sign & apex impulse", d: "Look for prominent sternomastoid tendon (trail sign) indicating ipsilateral tracheal shift, and note visible cardiac apex impulse.", tip: "Trachea pulls toward collapse/fibrosis and pushes away from effusion/pneumothorax." },
        { t: "Movements, accessory muscles & scars", d: "Watch symmetry of chest wall rise in quiet and deep breathing, intercostal/supraclavicular indrawing, pursed-lip breathing, dilated veins and drain/surgery scars.", tip: "Always examine both anterior, axillary and posterior chest walls." }
      ]],
      ["Palpation", "Palpation", [
        { t: "Confirm trachea & apex beat", d: "Gently place middle finger in suprasternal notch with index and ring fingers on SCM heads; compare space on each side. Localise apex beat in left 5th ICS.", tip: "Warn the patient briefly — tracheal palpation can feel uncomfortable." },
        { t: "Chest expansion (AP & transverse)", d: "Anchor fingers in bilateral intercostal spaces anteriorly and posteriorly with thumbs meeting loosely at midline. Ask for a deep breath and watch thumb separation.", tip: "Normal total expansion is 3–5 cm (or symmetrical ≥ 1.5–2 cm per hemithorax)." },
        { t: "Tactile vocal fremitus (TVF)", d: "Place ulnar border of hand or palm flat symmetrically across upper, middle and lower zones (front, axilla, back) while patient repeats 'ninety-nine'.", tip: "Increased in consolidation; reduced/absent in effusion, pneumothorax, collapse with occluded bronchus." }
      ]],
      ["Percussion", "Percussion", [
        { t: "Zone-by-zone symmetrical percussion", d: "Use middle finger of left hand firmly as pleximeter; strike middle phalanx briskly with flexed right middle finger from the wrist. Compare side-to-side at every level.", tip: "Normal note: resonant. Stony dull: effusion. Dull: consolidation/collapse. Hyperresonant: pneumothorax/emphysema." },
        { t: "Kronig's isthmus, axilla & back", d: "Percuss supraclavicular apices (direct percussion on medial clavicle), anterior ICS, mid-axillary lines (hands behind head) and interscapular/infrascapular back.", tip: "Have patient cross arms forward to move scapulae laterally for posterior percussion." },
        { t: "Upper border of liver dullness", d: "Percuss down right midclavicular line from 2nd ICS to identify transition from resonance to dullness (normally 5th right ICS).", tip: "Obliteration of liver dullness suggests hyperinflation/emphysema or pneumoperitoneum." }
      ]],
      ["Auscultation", "Auscultation", [
        { t: "Breath sounds: intensity & character", d: "Use diaphragm over symmetrical zones while patient takes deep breaths through an open mouth. Listen for vesicular (normal soft, longer insp) vs bronchial (harsh, gap, prolonged exp).", tip: "Normal bronchial sound is heard only over trachea/manubrium." },
        { t: "Added sounds: crepitations, wheeze, rub", d: "Identify fine end-inspiratory crackles (ILD/pulmonary oedema), coarse crackles (secretions/bronchiectasis), polyphonic/monophonic wheeze or leathery pleural rub.", tip: "Ask the patient to cough once to see if coarse crackles clear." },
        { t: "Vocal resonance (VR)", d: "Listen with stethoscope symmetrically across zones while patient repeats 'ninety-nine' clearly.", tip: "Follows the same direction of change as tactile vocal fremitus." }
      ]],
      ["Demonstration / Special Maneuvers", "Demonstration", [
        { t: "Whispering pectoriloquy & egophony", d: "If consolidation is suspected, ask patient to whisper 'one-two-three' (heard crisp/loud = whispering pectoriloquy) or say 'EE' (sounds like nasal 'AA' = egophony above effusion/consolidation).", tip: "High-yield viva sign for lobar consolidation with patent bronchus." },
        { t: "Forced expiratory time (FET)", d: "Ask patient to take a maximal breath and blow out as hard and completely as possible while listening over the trachea. Time the exhalation.", tip: "FET > 6 seconds suggests significant airflow obstruction (e.g. COPD)." },
        { t: "Shifting dullness / coin test (if indicated)", d: "In moderate pleural effusion or tension pneumothorax, mention tidal percussion, shifting dullness or coin test/succussion splash (hydropneumothorax).", tip: "State when you would perform these rather than disturbing an unstable patient." }
      ]]
    ],
    present: "Upper respiratory tract is normal. Chest is bilaterally symmetrical with normal shape, no scars or dilated veins. Trachea is central and apex beat is in the left 5th intercostal space medial to MCL. Chest moves equally on both sides with normal expansion. Tactile vocal fremitus is normal and symmetrical. Percussion note is resonant bilaterally and liver dullness starts at the 5th right ICS. Normal vesicular breath sounds are heard equally in all zones with no added sounds. Vocal resonance is normal."
  },
  {
    id: "cvs",
    category: "systemic",
    name: "Cardiovascular System",
    shortName: "CVS",
    icon: "assets/exam_cvs.png",
    color: "#e11d48",
    subtitle: "Precordium, apex, thrills, murmurs & positioning",
    tags: ["Precordium", "Thrills", "Murmurs", "Maneuvers"],
    groups: [
      ["Observation / Inspection", "Observation", [
        { t: "Precordial shape, symmetry & scars", d: "Inspect tangentially from the right side at 45° for precordial bulge (chronic RVH from childhood), sternotomy/thoracotomy scars, pacemaker pocket or chest wall deformities.", tip: "A midline sternotomy scar may mask valve replacement or CABG." },
        { t: "Apical impulse & other pulsations", d: "Look closely for the outermost, lowermost point of cardiac impulse. Scan left parasternal, epigastric, pulmonary (2nd LICS), aortic (2nd RICS) and suprasternal regions.", tip: "Use tangential light or place a tongue depressor tip to amplify subtle pulsations." },
        { t: "Peripheral signs & neck veins", d: "Note carotid pulsations (Corrigan's sign in AR), engorged neck/chest veins, and peripheral signs of infective endocarditis (Osler nodes, Janeway lesions, splinter haemorrhages).", tip: "Links directly to systemic general exam findings." }
      ]],
      ["Palpation", "Palpation", [
        { t: "Localise apex beat & its character", d: "Use palm flat first, then fingertips to pinpoint exact ICS and distance from MCL. Assess character: tapping (MS), heaving (AS/HTN), hyperdynamic/diffuse (MR/AR).", tip: "Normal: left 5th ICS, ~1 cm medial to midclavicular line, confined to one space." },
        { t: "Left parasternal heave", d: "Place the heel (thenar/ulnar border) of your right hand firmly along the left sternal border (3rd–5th ICS) with wrist straight and fingers lifted.", tip: "Sustained upward lift of your hand indicates RVH or severe left atrial enlargement." },
        { t: "Thrills & palpable heart sounds", d: "Lay palmar surface of fingers over mitral, tricuspid, pulmonary, aortic and Erb's areas to detect palpable murmurs (vibrating thrill = grade ≥4/6). Feel for palpable P2 (PH) or A2.", tip: "A systolic thrill at 2nd RICS suggests aortic stenosis; diastolic thrill at apex suggests MS." }
      ]],
      ["Percussion", "Percussion", [
        { t: "Right & left heart borders", d: "Percuss laterally from right lung toward right sternal edge to find right heart border, and from left axilla medially in 5th ICS toward apex for left heart border.", tip: "Dullness beyond right sternal edge suggests RA enlargement or pericardial effusion." },
        { t: "Left 2nd ICS (pulmonary area)", d: "Percuss 2nd left intercostal space medially to assess dullness in suspected pulmonary hypertension / dilated pulmonary artery.", tip: "Keep gentle pressure — heavy percussion obscures subtle cardiac borders." }
      ]],
      ["Auscultation", "Auscultation", [
        { t: "Four classic valve areas + Erb's point", d: "Listen systematically: Mitral (apex), Tricuspid (left lower sternal border), Pulmonary (2nd LICS), Aortic (2nd RICS) and Erb's (3rd LICS) using diaphragm then bell.", tip: "Always time S1 and S2 by feeling the ipsilateral carotid pulse simultaneously." },
        { t: "S1, S2 & physiological splitting", d: "Assess intensity (loud S1 in MS, loud P2 in PH, soft A2 in AS) and splitting of S2 (wide fixed in ASD, wide variable in RBBB, reversed in LBBB/AS).", tip: "Normal physiological splitting widens subtly on inspiration." },
        { t: "Added sounds & murmurs (full script)", d: "Listen for S3 (volume overload/HF), S4 (stiff LV), ejection click or opening snap. Describe any murmur by: timing, grade (I–VI), pitch, quality, site, radiation, posture & respiration.", tip: "Right-sided murmurs louder on inspiration (Carvallo's sign); left-sided on expiration." },
        { t: "Lung bases for basal crepitations", d: "Sit the patient forward and auscultate bilateral posterior lung bases for fine late-inspiratory crackles suggesting pulmonary congestion / LVF.", tip: "Never finish a CVS exam without checking lung bases and sacral/pedal oedema." }
      ]],
      ["Demonstration / Special Maneuvers", "Demonstration", [
        { t: "Left lateral position + bell (Mitral stenosis)", d: "Roll patient into the left lateral decubitus position and place the bell lightly at the apex after asking them to exhale and hold breath briefly.", tip: "Accentuates the low-pitched mid-diastolic rumbling murmur of mitral stenosis." },
        { t: "Sitting forward in full expiration (Aortic regurgitation)", d: "Ask patient to sit upright, lean forward, exhale completely and hold breath while you press the diaphragm firmly over Erb's point (3rd LICS).", tip: "Brings aortic valve closer to chest wall to hear soft early-diastolic blowing murmur of AR." },
        { t: "Carotid / Dynamic maneuvers", d: "Check radiation of AS murmur to carotids and MR murmur to left axilla. Mention Valsalva/standing (louder in HOCM) and handgrip/squatting (louder in MR/AR/VSD).", tip: "Classic viva differentiator between aortic stenosis and HOCM." }
      ]]
    ],
    present: "On inspection the precordium is normal with no bulge, scars or abnormal pulsations. Apex beat is felt in the left 5th intercostal space, medial to the midclavicular line, and is normal in character. No left parasternal heave, palpable P2 or thrills in any area. Cardiac borders are normal on percussion. S1 and S2 are heard normally in all areas with normal splitting. No added sounds, clicks or murmurs, even in accentuation positions. Bilateral lung bases are clear."
  },
  {
    id: "abdomen",
    category: "systemic",
    name: "Abdominal Examination",
    shortName: "Abdomen",
    icon: "assets/exam_abdomen.png",
    color: "#ea580c",
    subtitle: "9 quadrants, organomegaly, ascites & special signs",
    tags: ["9 Quadrants", "Organs", "Ascites", "Signs"],
    groups: [
      ["Observation / Inspection", "Observation", [
        { t: "Contour, flanks & umbilicus", d: "Inspect at eye level from foot and side with patient flat and hands by side. Note scaphoid, flat or distended abdomen, fullness in flanks, and whether umbilicus is central, inverted, everted or slit-like.", tip: "Remember the 5 Fs of distension: Fat, Fluid, Flatus, Faeces, Foetus." },
        { t: "Respiratory movement & skin changes", d: "Watch symmetrical rise of all quadrants with quiet breathing. Look for surgical scars, sinuses, striae, Cullen's (periumbilical bruising) or Grey-Turner's (flank bruising) signs.", tip: "Guarding/peritonitis causes markedly restricted abdominal wall movement." },
        { t: "Dilated veins & visible peristalsis", d: "Note caput medusae or dilated flank veins (perform milk test for direction of flow: away from umbilicus in portal HTN; upward in IVC obstruction). Watch tangentially for visible gastric/intestinal peristalsis.", tip: "Normal abdominal venous flow is away from umbilicus (above upward, below downward)." },
        { t: "Hernial orifices on cough", d: "Ask patient to turn head aside and cough gently while inspecting inguinal, femoral, umbilical and incisional scar sites for expansile impulse.", tip: "Check both standing and supine if hernia is suspected." }
      ]],
      ["Palpation", "Palpation", [
        { t: "Warm hands, knees flexed & watch face", d: "Ask where pain is first — palpate that quadrant LAST. Bend patient's hips/knees slightly to relax recti and keep your eyes on the patient's face for wincing.", tip: "Kneel or sit so your forearm is level with the anterior abdominal wall." },
        { t: "Superficial palpation (all 9 quadrants)", d: "Use gentle flexing motion of metacarpophalangeal joints across all 9 regions to detect tenderness, local warmth, voluntary guarding or board-like rigidity.", tip: "Ask patient to breathe deeply to distinguish guarding from true rigidity." },
        { t: "Deep palpation for masses", d: "Palpate deeper gently in all 9 regions for any palpable mass: record site, size, shape, surface, margins, consistency, tenderness and mobility with respiration.", tip: "Intra-abdominal vs parietal mass: Carnett's test (head lift tenses rectus)." },
        { t: "Liver, spleen & bimanual kidneys", d: "Liver: start in RIF and edge up with inspiration toward right costal margin. Spleen: start in RIF and move obliquely toward left costal margin. Kidneys: bimanual ballottement in both loins.", tip: "Normal spleen must enlarge ~2–3× before becoming palpable below costal margin." }
      ]],
      ["Percussion", "Percussion", [
        { t: "Liver span in right MCL", d: "Percuss down from resonance in right chest to dullness (upper border, ~5th ICS) and up from tympany in RIF to lower dull edge. Measure distance in centimetres.", tip: "Normal liver span: 8–12 cm in right midclavicular line." },
        { t: "Traube's space & splenic percussion", d: "Percuss Traube's space (left lower anterior chest) for obliteration suggesting splenomegaly, effusion or full stomach. Percuss Castell's point in lowest left ICS during inspiration.", tip: "Tympany shifting to dullness on deep inspiration suggests early splenomegaly." },
        { t: "Bladder dullness & flank dullness", d: "Percuss suprapubic area for distended bladder dome and from midline outward toward both flanks to screen for free peritoneal fluid.", tip: "Flank dullness warrants formal shifting dullness testing." }
      ]],
      ["Auscultation", "Auscultation", [
        { t: "Bowel sounds (listen 1–2 min)", d: "Place diaphragm just right/below umbilicus. Normal soft gurgles every 5–15 seconds. Wait up to 2 minutes before calling bowel sounds absent (ileus/peritonitis).", tip: "High-pitched tinkling/hyperactive sounds point toward mechanical bowel obstruction." },
        { t: "Bruits, venous hum & friction rub", d: "Listen over epigastrium/aorta, renal arteries (above and lateral to umbilicus), iliac arteries, and over liver/spleen for vascular bruits or rough friction rub.", tip: "Continuous periumbilical venous hum (Cruveilhier-Baumgarten) suggests portal HTN." }
      ]],
      ["Demonstration / Special Maneuvers", "Demonstration", [
        { t: "Shifting dullness (moderate ascites)", d: "Percuss midline → left flank until dull. Keep finger planted and ask patient to roll onto right side; wait 15–30 seconds and re-percuss — dullness becomes resonant.", tip: "Requires roughly 500–1000 mL of free ascitic fluid to be positive." },
        { t: "Fluid thrill / wave (tense ascites)", d: "Place one hand flat on a flank and ask assistant/patient to press ulnar edge of hand vertically along midline (to block fat wave). Tap opposite flank sharply and feel transmitted ripple.", tip: "Positive typically in large/tense ascites (>1.5–2 L)." },
        { t: "Murphy's, rebound & appendiceal signs", d: "Murphy's sign: hook fingers under right costal margin and ask for deep breath (arrest + wince = acute cholecystitis). Mention McBurney's tenderness, Rovsing's, psoas, obturator & rebound signs when relevant.", tip: "Always examine external genitalia and offer per rectal (PR) exam to finish a complete exam." }
      ]]
    ],
    present: "On inspection the abdomen is scaphoid, flanks are full/normal, umbilicus is central and inverted, and all quadrants move equally with respiration. No scars, sinuses, dilated veins or visible peristalsis. On palpation the abdomen is soft and non-tender with no guarding, rigidity, organomegaly or palpable mass. Liver span is __ cm in the right MCL, Traube's space is resonant, and there is no shifting dullness or fluid thrill. Normal bowel sounds are heard with no bruits. Hernial orifices are free. I would like to examine external genitalia and offer a per rectal examination."
  },
  {
    id: "cns",
    category: "systemic",
    name: "Nervous System",
    shortName: "CNS",
    icon: "assets/exam_cns.png",
    color: "#7c3aed",
    subtitle: "Higher functions, CNs, motor, sensory & cerebellum",
    tags: ["Cranial Nerves", "Motor", "Sensory", "Cerebellum"],
    groups: [
      ["Observation / Higher Functions", "Observation", [
        { t: "Consciousness (GCS), orientation & memory", d: "Assess arousal, GCS score (E/V/M), orientation to time/place/person, immediate/recent/remote memory and attention (serial 7s or months backwards).", tip: "Always record handedness before interpreting speech/cortical lesions." },
        { t: "Speech, comprehension & higher cortex", d: "Listen for fluency, repetition, naming, comprehension (Broca's vs Wernicke's), dysarthria or dysphonia. Screen apraxia/neglect if stroke suspected.", tip: "Use simple 1-, 2- and 3-step commands to test comprehension accurately." },
        { t: "Posture, wasting, fasciculations & movements", d: "Inspect limbs at rest for attitude (e.g. hemiplegic flexed upper limb), muscle wasting, fasciculations (LMN), tremor, chorea, dystonia or myoclonus.", tip: "Flick a relaxed muscle belly gently if checking for occult fasciculations." }
      ]],
      ["Palpation", "Palpation", [
        { t: "Muscle bulk (bilateral tape measurement)", d: "Measure circumference at fixed bony landmarks bilaterally (e.g. 10 cm above/below olecranon or patella) to confirm true atrophy vs hypertrophy.", tip: "Difference > 1–1.5 cm between comparable sites is usually significant." },
        { t: "Passive tone (resistance to stretch)", d: "Ensure patient is fully relaxed; passively flex/extend wrist, elbow, knee and ankle at varying speeds. Distinguish spasticity (clasp-knife, UMN), rigidity (lead-pipe/cogwheel, extrapyramidal) and hypotonia.", tip: "Compare right and left limbs at every joint." },
        { t: "Skull, spine & peripheral nerve thickening", d: "Palpate cranium/cervical-lumbar spine for deformity or tenderness. In India, always feel ulnar, common peroneal and greater auricular nerves for thickening/tenderness (Hansen's disease).", tip: "High-yield bedside finding in Indian medicine wards!" }
      ]],
      ["Percussion", "Percussion", [
        { t: "Deep tendon reflexes (upper limb)", d: "Strike tendon briskly using relaxed wrist swing with tendon hammer: Biceps (C5–6), Supinator/brachioradialis (C5–6), Triceps (C7–8). Compare side-to-side.", tip: "Use reinforcement (clench teeth) for upper limb or Jendrassik maneuver for lower limb if absent." },
        { t: "Deep tendon reflexes (lower limb) & clonus", d: "Check Knee jerk (L3–4), Ankle jerk (S1–2) and jaw jerk (CN V). Test ankle/patellar clonus by brisk sustained dorsiflexion (≥3 beats sustained = UMN).", tip: "Grade: 0 absent, 1+ present w/ reinforcement, 2+ normal, 3+ brisk, 4+ clonus." }
      ]],
      ["Auscultation", "Auscultation", [
        { t: "Carotid, vertebral & cranial bruits", d: "In stroke, TIA or vascular headache cases, place bell lightly over both carotid bifurcations (angle of jaw) while patient holds breath briefly. Listen over closed eye/temple for AV fistula bruit if indicated.", tip: "A carotid bruit signals atherosclerotic stenosis — confirm via Doppler." }
      ]],
      ["Demonstration / Special Maneuvers", "Demonstration", [
        { t: "Cranial nerves I–XII screening", d: "Check smell (I), acuity/fields/pupils/fundus (II), eye movements (III/IV/VI), facial sensation & mastication (V), facial symmetry (VII), hearing/Rinne-Weber (VIII), gag/palate/uvula (IX/X), trapezius/SCM (XI), tongue deviation (XII).", tip: "Document visual fields by confrontation and check direct + consensual light reflex." },
        { t: "Motor power (MRC grade 0–5)", d: "Test proximal & distal muscle groups against resistance bilaterally across shoulders, elbows, wrists, grip, hips, knees and ankles. Note pronator drift for subtle UMN weakness.", tip: "0 none · 1 flicker · 2 gravity eliminated · 3 vs gravity · 4 vs resistance · 5 normal." },
        { t: "Superficial & plantar (Babinski) reflex", d: "Stroke outer sole firmly from heel to lateral forefoot then curve toward great toe. Normal = flexor. Extensor great toe + fanning = Babinski positive (UMN/pyramidal).", tip: "Also check abdominal reflexes (T7–T12) when spinal cord level is suspected." },
        { t: "Sensory: primary & cortical", d: "Check spinothalamic (pain/pinprick, temperature, light touch) and dorsal column (128 Hz tuning fork vibration, joint position sense at distal joints). Add stereognosis/graphesthesia if parietal lesion suspected.", tip: "Always map glove-and-stocking vs dermatomal vs sensory level." },
        { t: "Cerebellar signs, Romberg & gait", d: "Finger-to-nose, heel-to-shin, rapid alternating movements (dysdiadochokinesia), rebound. Observe normal & tandem gait. Romberg test: stand feet together, eyes open then closed (positive = sensory ataxia).", tip: "Cerebellar ataxia sways even with eyes open; sensory ataxia worsens when eyes close." },
        { t: "Meningeal irritation signs", d: "Neck stiffness (flex chin gently toward chest — avoid if C-spine trauma), Kernig's sign (painful knee extension with hip flexed 90°), Brudzinski's sign (hip/knee flexion on passive neck flexion).", tip: "Mandatory in every fever + headache / altered sensorium case." }
      ]]
    ],
    present: "Patient is conscious, cooperative and oriented (GCS 15/15) with normal speech and memory. Cranial nerves I–XII are intact bilaterally. Muscle bulk, tone and MRC grade 5/5 power are normal in all four limbs. Deep tendon reflexes are 2+ bilaterally, superficial abdominal reflexes present, and plantars are bilaterally flexor. Primary and cortical sensations are intact. No cerebellar signs, Romberg is negative, and gait is normal. No signs of meningeal irritation."
  }
];

const SEX_OPTS = [["m", "Male"], ["f", "Female"]];

export const CALC_CATEGORIES = [
  { id: "All", label: "All", color: "#2459e0" },
  { id: "Anthropometry", label: "Body & Growth", color: "#0d9488" },
  { id: "Renal & Labs", label: "Renal & Labs", color: "#7c3aed" },
  { id: "Fluids & Vitals", label: "Fluids & Vitals", color: "#0284c7" },
  { id: "Scores", label: "Clinical Scores", color: "#e11d48" },
  { id: "OBG & Peds", label: "OBG & Peds", color: "#ea580c" }
];

export const CALCS = [
  {
    id: "bmi", name: "Body mass index", category: "Anthropometry", color: "#0d9488",
    short: "kg ÷ m² · Asian cut-offs",
    note: "Asian Indian cut-offs: underweight <18.5, normal 18.5–22.9, overweight 23–24.9, obese ≥25.",
    fields: [{ type: "number", id: "wt", label: "Weight (kg)" }, { type: "number", id: "ht", label: "Height (cm)" }],
    run: (v) => {
      const b = Number(v.wt) / Math.pow(Number(v.ht) / 100, 2);
      const br = Math.round(b * 10) / 10;
      const cat = br < 18.5 ? "Underweight" : br < 23 ? "Normal" : br < 25 ? "Overweight" : "Obese";
      return [`BMI ${roundDec(br)} kg/m²`, cat];
    },
    evalLevel: (v) => {
      const b = Number(v.wt) / Math.pow(Number(v.ht) / 100, 2);
      if (b < 18.5) return { level: "warn", badge: "Underweight" };
      if (b < 23) return { level: "good", badge: "Normal" };
      if (b < 25) return { level: "warn", badge: "Overweight" };
      return { level: "bad", badge: "Obese" };
    }
  },
  {
    id: "bsa", name: "Body surface area", category: "Anthropometry", color: "#0d9488",
    short: "√(ht × wt ÷ 3600) · Mosteller",
    note: "Mosteller formula — commonly used for chemotherapy & drug dosing.",
    fields: [{ type: "number", id: "wt", label: "Weight (kg)" }, { type: "number", id: "ht", label: "Height (cm)" }],
    run: (v) => [`BSA ${roundDec(Math.sqrt(Number(v.ht) * Number(v.wt) / 3600), 2)} m²`, "Adult avg ~1.7 m²"],
    evalLevel: () => ({ level: "info", badge: "Mosteller" })
  },
  {
    id: "egfr", name: "eGFR (CKD-EPI 2021)", category: "Renal & Labs", color: "#7c3aed",
    short: "CKD-EPI · Race-free",
    note: "Adults only. Not valid in acute kidney injury when creatinine is changing rapidly.",
    fields: [
      { type: "number", id: "age", label: "Age (years)" },
      { type: "choice", id: "sex", label: "Sex", options: SEX_OPTS },
      { type: "number", id: "cr", label: "Serum creatinine (mg/dL)" }
    ],
    run: (v) => {
      const f = v.sex === "f";
      const x = Number(v.cr) / (f ? 0.7 : 0.9);
      const g = 142 * Math.pow(Math.min(x, 1), f ? -0.241 : -0.302) * Math.pow(Math.max(x, 1), -1.2) * Math.pow(0.9938, Number(v.age)) * (f ? 1.012 : 1);
      const cat = g >= 90 ? "G1 (Normal)" : g >= 60 ? "G2 (Mildly ↓)" : g >= 45 ? "G3a (Mild-Mod ↓)" : g >= 30 ? "G3b (Mod-Sev ↓)" : g >= 15 ? "G4 (Severe ↓)" : "G5 (Kidney failure)";
      return [`eGFR ${Math.round(g)} mL/min/1.73m²`, `Category ${cat}`];
    },
    evalLevel: (v) => {
      const f = v.sex === "f";
      const x = Number(v.cr) / (f ? 0.7 : 0.9);
      const g = 142 * Math.pow(Math.min(x, 1), f ? -0.241 : -0.302) * Math.pow(Math.max(x, 1), -1.2) * Math.pow(0.9938, Number(v.age)) * (f ? 1.012 : 1);
      if (g >= 60) return { level: "good", badge: g >= 90 ? "G1" : "G2" };
      if (g >= 30) return { level: "warn", badge: g >= 45 ? "G3a" : "G3b" };
      return { level: "bad", badge: g >= 15 ? "G4" : "G5" };
    }
  },
  {
    id: "crcl", name: "Creatinine clearance", category: "Renal & Labs", color: "#7c3aed",
    short: "Cockcroft-Gault formula",
    note: "Often used for antibiotic & anticoagulant renal dose adjustments.",
    fields: [
      { type: "number", id: "age", label: "Age (years)" },
      { type: "choice", id: "sex", label: "Sex", options: SEX_OPTS },
      { type: "number", id: "wt", label: "Weight (kg)" },
      { type: "number", id: "cr", label: "Serum creatinine (mg/dL)" }
    ],
    run: (v) => {
      const crcl = (140 - Number(v.age)) * Number(v.wt) / (72 * Number(v.cr)) * (v.sex === "f" ? 0.85 : 1);
      return [`CrCl ${Math.round(crcl)} mL/min`, crcl >= 60 ? "Usually no renal reduction" : crcl >= 30 ? "Check drug dose adjustment" : "Major dose adjustment / avoid nephrotoxins"];
    },
    evalLevel: (v) => {
      const crcl = (140 - Number(v.age)) * Number(v.wt) / (72 * Number(v.cr)) * (v.sex === "f" ? 0.85 : 1);
      if (crcl >= 60) return { level: "good", badge: "Preserved" };
      if (crcl >= 30) return { level: "warn", badge: "Reduced" };
      return { level: "bad", badge: "Severe ↓" };
    }
  },
  {
    id: "calcium", name: "Corrected calcium", category: "Renal & Labs", color: "#7c3aed",
    short: "Ca + 0.8 × (4 − Alb)",
    note: "Payne formula. Measure ionised calcium directly in critically ill patients.",
    fields: [{ type: "number", id: "ca", label: "Total calcium (mg/dL)" }, { type: "number", id: "alb", label: "Albumin (g/dL)" }],
    run: (v) => {
      const cc = Number(v.ca) + 0.8 * (4 - Number(v.alb));
      const note = cc < 8.5 ? "Hypocalcaemia range" : cc <= 10.5 ? "Normal range (8.5–10.5)" : "Hypercalcaemia range";
      return [`Corrected Ca ${roundDec(cc)} mg/dL`, note];
    },
    evalLevel: (v) => {
      const cc = Number(v.ca) + 0.8 * (4 - Number(v.alb));
      if (cc >= 8.5 && cc <= 10.5) return { level: "good", badge: "Normal" };
      return { level: "warn", badge: cc < 8.5 ? "Low" : "High" };
    }
  },
  {
    id: "sodium", name: "Corrected sodium", category: "Renal & Labs", color: "#7c3aed",
    short: "Na + 1.6 per 100 mg/dL glu",
    note: "Adds 1.6 mmol/L for every 100 mg/dL of glucose above 100 (Katz formula).",
    fields: [{ type: "number", id: "na", label: "Sodium (mmol/L)" }, { type: "number", id: "glu", label: "Glucose (mg/dL)" }],
    run: (v) => {
      const cn = Number(v.na) + 1.6 * Math.max(0, Number(v.glu) - 100) / 100;
      return [`Corrected Na ${roundDec(cn)} mmol/L`, cn < 135 ? "Hyponatraemia" : cn <= 145 ? "Normal (135–145)" : "Hypernatraemia"];
    },
    evalLevel: (v) => {
      const cn = Number(v.na) + 1.6 * Math.max(0, Number(v.glu) - 100) / 100;
      if (cn >= 135 && cn <= 145) return { level: "good", badge: "Normal" };
      if (cn < 125 || cn > 155) return { level: "bad", badge: cn < 125 ? "Severe ↓" : "Severe ↑" };
      return { level: "warn", badge: cn < 135 ? "Low" : "High" };
    }
  },
  {
    id: "aniongap", name: "Anion gap", category: "Renal & Labs", color: "#7c3aed",
    short: "Na − (Cl + HCO₃⁻)",
    note: "Usual normal range ~8–12 mmol/L; verify against your hospital lab.",
    fields: [{ type: "number", id: "na", label: "Sodium (mmol/L)" }, { type: "number", id: "cl", label: "Chloride (mmol/L)" }, { type: "number", id: "hco", label: "Bicarbonate (mmol/L)" }],
    run: (v) => {
      const ag = Number(v.na) - Number(v.cl) - Number(v.hco);
      return [`Anion gap ${roundDec(ag)} mmol/L`, ag > 12 ? "Elevated (consider MUDPILES / GOLDMARK)" : ag < 8 ? "Low (check hypoalbuminaemia)" : "Normal range (8–12)"];
    },
    evalLevel: (v) => {
      const ag = Number(v.na) - Number(v.cl) - Number(v.hco);
      if (ag >= 8 && ag <= 12) return { level: "good", badge: "Normal" };
      if (ag > 16) return { level: "bad", badge: "High AG" };
      return { level: "warn", badge: ag > 12 ? "Elevated" : "Low" };
    }
  },
  {
    id: "map", name: "Mean arterial pressure", category: "Fluids & Vitals", color: "#0284c7",
    short: "(SBP + 2 × DBP) ÷ 3",
    note: "Key organ perfusion target — usually keep MAP ≥ 65 mmHg in sepsis/ICU.",
    fields: [{ type: "number", id: "s", label: "Systolic BP (mmHg)" }, { type: "number", id: "d", label: "Diastolic BP (mmHg)" }],
    run: (v) => {
      const m = Math.round((Number(v.s) + 2 * Number(v.d)) / 3);
      return [`MAP ${m} mmHg`, m < 65 ? "Below organ perfusion target (<65)" : m <= 105 ? "Normal perfusion range" : "Elevated (>105 mmHg)"];
    },
    evalLevel: (v) => {
      const m = (Number(v.s) + 2 * Number(v.d)) / 3;
      if (m < 65) return { level: "bad", badge: "Low" };
      if (m <= 105) return { level: "good", badge: "Normal" };
      return { level: "warn", badge: "High" };
    }
  },
  {
    id: "fluids", name: "Maintenance fluids", category: "Fluids & Vitals", color: "#0284c7",
    short: "Holliday-Segar · 4-2-1 rule",
    note: "Starting estimate only. Not for neonates, renal failure or cardiac failure.",
    fields: [{ type: "number", id: "wt", label: "Weight (kg)" }],
    run: (v) => {
      const w = Number(v.wt);
      const day = w <= 10 ? w * 100 : w <= 20 ? 1000 + (w - 10) * 50 : 1500 + (w - 20) * 20;
      return [`${Math.round(day)} mL / 24 hours`, `${Math.round(day / 24)} mL / hour`];
    },
    evalLevel: () => ({ level: "info", badge: "4-2-1 Rule" })
  },
  {
    id: "drip", name: "IV drip rate", category: "Fluids & Vitals", color: "#0284c7",
    short: "Vol × Drop factor ÷ min",
    note: "Always confirm the drop factor printed on your IV infusion set.",
    fields: [
      { type: "number", id: "vol", label: "Volume (mL)" },
      { type: "number", id: "hr", label: "Over (hours)" },
      { type: "choice", id: "df", label: "Drop factor", options: [["20", "20 drops/mL (macro)"], ["15", "15 drops/mL (macro)"], ["60", "60 drops/mL (microdrip)"]] }
    ],
    run: (v) => {
      const vol = Number(v.vol), hr = Number(v.hr), df = Number(v.df);
      return [`${Math.round(vol * df / (hr * 60))} drops / min`, `${Math.round(vol / hr)} mL / hour`];
    },
    evalLevel: () => ({ level: "info", badge: "Infusion" })
  },
  {
    id: "parkland", name: "Burns fluid (Parkland)", category: "Fluids & Vitals", color: "#0284c7",
    short: "4 mL × kg × %TBSA",
    note: "For 2nd & 3rd degree burns. Time counts from the burn. Titrate to urine output ≥ 0.5 mL/kg/hr.",
    fields: [{ type: "number", id: "wt", label: "Weight (kg)" }, { type: "number", id: "tb", label: "Burnt area (% TBSA)" }],
    run: (v) => {
      const t = 4 * Number(v.wt) * Number(v.tb);
      return [`${Math.round(t)} mL Ringer lactate / 24h`, `${Math.round(t / 2)} mL in first 8 hrs`, `${Math.round(t / 2)} mL in next 16 hrs`];
    },
    evalLevel: (v) => ({ level: Number(v.tb) >= 20 ? "bad" : "warn", badge: Number(v.tb) >= 20 ? "Major burn" : "Resuscitation" })
  },
  {
    id: "gcs", name: "Glasgow coma scale", category: "Scores", color: "#e11d48",
    short: "E (4) + V (5) + M (6)",
    note: "Always record E, V, M separately. For intubated patients, document VT.",
    fields: [
      { type: "choice", id: "e", label: "Eye opening", options: [["4", "4 Spontaneous"], ["3", "3 To speech"], ["2", "2 To pain"], ["1", "1 None"]] },
      { type: "choice", id: "vv", label: "Verbal", options: [["5", "5 Oriented"], ["4", "4 Confused"], ["3", "3 Words"], ["2", "2 Sounds"], ["1", "1 None"]] },
      { type: "choice", id: "m", label: "Motor", options: [["6", "6 Obeys"], ["5", "5 Localises"], ["4", "4 Withdraws"], ["3", "3 Flexion"], ["2", "2 Extension"], ["1", "1 None"]] }
    ],
    run: (v) => {
      const e = Number(v.e), vv = Number(v.vv), m = Number(v.m), t = e + vv + m;
      const sev = t >= 13 ? "Mild" : t >= 9 ? "Moderate" : "Severe (consider airway)";
      return [`GCS ${t} / 15`, `E${e} V${vv} M${m} · ${sev}`];
    },
    evalLevel: (v) => {
      const t = Number(v.e) + Number(v.vv) + Number(v.m);
      if (t >= 13) return { level: "good", badge: "Mild" };
      if (t >= 9) return { level: "warn", badge: "Moderate" };
      return { level: "bad", badge: "Severe" };
    }
  },
  {
    id: "curb", name: "CURB-65", category: "Scores", color: "#e11d48",
    short: "Pneumonia severity (0–5)",
    note: "Severity stratification in community-acquired pneumonia. Combine with clinical judgement.",
    fields: [
      { type: "check", id: "c", label: "New confusion" },
      { type: "check", id: "u", label: "Urea above 42 mg/dL (7 mmol/L)" },
      { type: "check", id: "r", label: "Respiratory rate 30 or more" },
      { type: "check", id: "b", label: "SBP below 90 or DBP 60 or less" },
      { type: "check", id: "a", label: "Age 65 or more" }
    ],
    run: (v) => {
      const s = ["c", "u", "r", "b", "a"].filter((k) => v[k] === "1").length;
      const risk = s <= 1 ? "Low risk (outpatient usually)" : s === 2 ? "Moderate (consider admission)" : "Severe (admit, consider ICU)";
      return [`Score ${s} / 5`, risk];
    },
    evalLevel: (v) => {
      const s = ["c", "u", "r", "b", "a"].filter((k) => v[k] === "1").length;
      if (s <= 1) return { level: "good", badge: "Low risk" };
      if (s === 2) return { level: "warn", badge: "Moderate" };
      return { level: "bad", badge: "Severe" };
    }
  },
  {
    id: "edd", name: "EDD & gestational age", category: "OBG & Peds", color: "#ea580c",
    short: "Naegele's rule · +280 days",
    note: "Assumes a regular 28-day cycle. Always confirm with an early dating ultrasound.",
    fields: [{ type: "date", id: "lmp", label: "First day of last menstrual period" }],
    run: (v) => {
      const lmp = new Date(v.lmp + "T00:00:00");
      const edd = new Date(lmp.getTime() + 280 * 86400000);
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const days = Math.round((today - lmp) / 86400000);
      const eddStr = edd.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      const ga = days >= 0 && days <= 308 ? `Today: ${Math.floor(days / 7)} weeks ${days % 7} days` : "LMP is outside a current pregnancy";
      return [`EDD ${eddStr}`, ga];
    },
    evalLevel: () => ({ level: "info", badge: "Naegele" })
  },
  {
    id: "childwt", name: "Child weight estimate", category: "OBG & Peds", color: "#ea580c",
    short: "APLS age-based formula",
    note: "Use only in emergencies when the child cannot be weighed directly.",
    fields: [{ type: "number", id: "age", label: "Age" }, { type: "choice", id: "unit", label: "Age is in", options: [["y", "Years (1–12)"], ["m", "Months (3–11)"]] }],
    run: (v) => {
      const a = Number(v.age);
      if (v.unit === "m") {
        return a >= 3 && a < 12 ? [`About ${roundDec((a + 9) / 2)} kg`, "Formula: (months + 9) ÷ 2"] : ["Enter 3 to 11 months"];
      }
      if (a >= 1 && a <= 6) return [`About ${roundDec(a * 2 + 8)} kg`, "Formula: (2 × age) + 8"];
      if (a > 6 && a <= 12) return [`About ${roundDec((a * 7 - 5) / 2)} kg`, "Formula: (7 × age − 5) ÷ 2"];
      return ["Enter 1 to 12 years"];
    },
    evalLevel: () => ({ level: "info", badge: "Estimate" })
  }
];

export const YEARS = {
  "1st MBBS": { line: "Normal findings and history basics first.", exams: ["general", "cvs", "rs"], cases: ["breathless", "chestpain", "cough"], calcs: ["bmi", "bsa", "map", "gcs"] },
  "2nd MBBS": { line: "Ward postings: history and systemic examination.", exams: ["general", "cvs", "rs", "abdomen"], cases: ["breathless", "chestpain", "cough", "abdomen"], calcs: ["bmi", "map", "drip", "gcs", "crcl"] },
  "3rd MBBS part 1": { line: "Wider postings, including obstetrics and paediatrics.", exams: ["general", "rs", "cvs", "abdomen"], cases: ["cough", "abdomen", "diarrhoea", "pregnancy"], calcs: ["edd", "childwt", "fluids", "curb", "bmi"] },
  "Final MBBS": { line: "Long cases, short cases and every system.", exams: EXAMS.map((e) => e.id), cases: ["breathless", "chestpain", "cough", "abdomen", "diarrhoea", "pregnancy"], calcs: ["egfr", "aniongap", "calcium", "sodium", "curb", "edd", "fluids"] },
  "Intern": { line: "Duties, logbook and bedside numbers first.", exams: ["general", "cns", "abdomen"], cases: ["breathless", "chestpain", "cough", "abdomen", "diarrhoea", "pregnancy"], calcs: ["fluids", "drip", "parkland", "gcs", "edd", "childwt"] },
  "Other": { line: "All systems, cases and bedside tools.", exams: EXAMS.map((e) => e.id), cases: ["breathless", "chestpain", "cough", "abdomen", "diarrhoea", "pregnancy"], calcs: ["bmi", "map", "egfr", "fluids", "gcs", "edd"] }
};

export const AppData = {
  historyDb: null,
  dxModel: null,
  patients: [],
  depts: [],
  settings: ["OPD", "Ward", "Casualty"],
  allTags: [],

  async init() {
    const [hRes, pRes, mRes] = await Promise.all([
      fetch("data/history.json").then((r) => r.json()),
      fetch("data/patients.json").then((r) => r.json()),
      fetch("data/dx_model.json").then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ]);
    this.historyDb = hRes;
    this.patients = pRes.patients || [];
    this.dxModel = mRes;

    const deptOrder = [
      "Medicine", "Respiratory", "Infectious", "GI", "Surgery",
      "Neurology", "Endocrine/Renal", "Paediatrics", "OBG", "ENT/Eye", "Skin", "Psych/Tox"
    ];
    const present = new Set(this.patients.map((x) => x.dept));
    this.depts = deptOrder.filter((d) => present.has(d)).concat([...present].filter((d) => !deptOrder.includes(d)).sort());
    this.settings = ["OPD", "Ward", "Casualty"].filter((s) => this.patients.some((x) => x.setting === s));

    const tagCounts = {};
    this.patients.forEach((p) => (p.tags || []).forEach((t) => { tagCounts[t] = (tagCounts[t] || 0) + 1; }));
    this.allTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((x) => x[0]);
  },

  filterCases(dept = "All", setting = "All", tag = "All", query = "") {
    const q = query.trim().toLowerCase();
    return this.patients.filter((c) => {
      if (dept !== "All" && c.dept !== dept) return false;
      if (setting !== "All" && c.setting !== setting) return false;
      if (tag !== "All" && !(c.tags || []).includes(tag)) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.who.toLowerCase().includes(q) ||
        c.dept.toLowerCase().includes(q) ||
        c.setting.toLowerCase().includes(q) ||
        (c.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  },

  pickRandomCase(pool, practicedIds, excludeId = null) {
    if (!pool.length) return null;
    const fresh = pool.filter((c) => !practicedIds.has(c.id) && c.id !== excludeId);
    if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
    const others = pool.filter((c) => c.id !== excludeId);
    return others.length ? others[Math.floor(Math.random() * others.length)] : pool[Math.floor(Math.random() * pool.length)];
  },

  matchQuestion(c, text) {
    const cleaned = " " + text.toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ";
    let best = [];
    let top = 0;
    const stop = new Set(["have", "been", "with", "your", "that", "this", "from", "what", "when", "does", "they", "them", "some", "more", "about", "there", "before", "after"]);
    c.questions.forEach((q, i) => {
      let score = (q.keywords || []).reduce((acc, w) => {
        const key = w.replace(/\s*\?$/, " ").toLowerCase();
        return acc + (key.trim() && cleaned.includes(" " + key) ? key.trim().length : 0);
      }, 0);
      if (score === 0) {
        const words = [...new Set((q.label + " " + q.ask).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !stop.has(w)))];
        score = words.reduce((acc, w) => acc + (cleaned.includes(" " + w) ? w.length : 0), 0);
      }
      if (score > top) { top = score; best = [i]; }
      else if (score > 0 && score === top) best.push(i);
    });
    return best;
  }
};
