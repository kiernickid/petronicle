/**
 * Plain-language explanations of common vaccines and lab tests. They are general information written
 * for owners, and never say what a result means for one pet.
 *
 * Checked against AAHA and AAFP vaccination guidelines (leptospirosis became a core dog vaccine in 2024),
 * the Merck Veterinary Manual, eClinPath, the American Heartworm Society and IDEXX's test guides.
 */

export type VaccineInfo = { what: string; why: string; who: string };

const VACCINE_INFO: Record<string, VaccineInfo> = {
  Rabies: {
    what: "Protects against rabies, a virus that attacks the brain and spreads through bites.",
    why: "It's almost always fatal once signs appear, and people can catch it.",
    who: "Recommended for all dogs and cats, and often required by law.",
  },
  DHPP: {
    what: "One shot against four viruses: distemper, hepatitis, parvo and parainfluenza. Some clinics call it DAPP or DA2PP.",
    why: "Distemper and parvo spread easily between dogs and can be fatal, especially for puppies.",
    who: "Recommended for all dogs.",
  },
  FVRCP: {
    what: "One shot against three viruses: feline herpesvirus, calicivirus and panleukopenia.",
    why: "The first two cause flu-like illness. Panleukopenia is severe and often fatal for kittens.",
    who: "Recommended for all cats.",
  },
  Leptospirosis: {
    what: "Protects against bacteria spread by the urine of wildlife and other animals, often through puddles or wet soil.",
    why: "It can damage the kidneys and liver, and people can catch it.",
    who: "Recommended for all dogs since 2024. Before that, it depended on where a dog lived.",
  },
  Lyme: {
    what: "Protects against Lyme disease, which is spread by ticks.",
    why: "It can cause fever and sore joints and, less often, serious kidney disease.",
    who: "Depends on whether there are ticks that carry it where your dog lives or travels.",
  },
  Bordetella: {
    what: "Protects against one of the main causes of kennel cough.",
    why: "It spreads quickly where animals share space, so boarding, daycare and grooming businesses often ask for it.",
    who: "Depends on how much time your pet spends around other animals.",
  },
  Influenza: {
    what: "Protects against dog flu, a virus that causes coughing and fever.",
    why: "It spreads easily between dogs in close contact.",
    who: "Depends on lifestyle. It's mostly suggested for dogs who board, go to daycare or visit dog parks.",
  },
  FeLV: {
    what: "Protects against feline leukemia virus, which cats pass to each other through close contact.",
    why: "It weakens the immune system and can lead to anemia and cancer.",
    who: "Recommended for all kittens, and for adult cats at risk, such as those who go outside.",
  },
};

export function explainVaccine(category: string): VaccineInfo | null {
  return VACCINE_INFO[category] ?? null;
}

export const LAB_GROUPS = {
  kidneys: { title: "Kidneys", about: "How well the kidneys clear waste from the blood." },
  liver: { title: "Liver", about: "Enzymes and pigments that rise when the liver or bile ducts are under strain." },
  red: { title: "Red blood cells and platelets", about: "The cells that carry oxygen and stop bleeding." },
  white: { title: "White blood cells", about: "The cells that fight infection and respond to allergies." },
  salts: { title: "Salts and minerals", about: "What muscles, nerves and fluid balance depend on." },
  proteins: { title: "Blood sugar, fat and protein", about: "Fuel in the blood, and the proteins made by the liver and immune system." },
  glands: { title: "Thyroid and pancreas", about: "Glands that control metabolism and digestion." },
  parasites: { title: "Parasites and infections", about: "Checks for worms, and for diseases spread by mosquitoes, ticks and other animals." },
  other: { title: "Other tests", about: "" },
} as const;
export type LabGroup = keyof typeof LAB_GROUPS;

export type LabInfo = {
  group: LabGroup;
  match: RegExp;
  /** A few words shown beside the test's name. */
  short: string;
  /** The full name, for tests usually printed as an abbreviation. */
  full?: string;
  what: string;
  high?: string;
  low?: string;
  positive?: string;
  negative?: string;
};

const RARELY_LOW = "A low result is rarely a concern.";
const NO_SIGN = "Negative means no sign of it was found in this sample.";
const EXPOSED =
  "Positive means your pet has been exposed at some point. It doesn't show whether they're sick now, so vets look at symptoms and other tests too.";
const FOUND = "Positive means signs of it were found. Vets usually treat it and then test again.";

// Order matters: the first match wins, so specific names come before general ones.
const LABS: LabInfo[] = [
  // Urine
  { group: "kidneys", match: /specific gravity|\busg\b/i, short: "Urine concentration", what: "Shows how concentrated the urine is, which tells vets how well the kidneys hold on to water." },
  { group: "kidneys", match: /\bupc\b|urine protein|protein.*urine/i, short: "Protein in urine", full: "Urine protein to creatinine ratio", what: "Shows how much protein is leaking into the urine.", high: "A high result can come from the kidneys leaking protein, or from an infection or inflammation." },

  // Kidneys
  { group: "kidneys", match: /\bb\/c ratio|bun.{0,3}creat.*ratio/i, short: "Compares two kidney tests", full: "BUN to creatinine ratio", what: "Compares BUN with creatinine. It can help vets tell dehydration from other causes when either one is high." },
  { group: "kidneys", match: /\bbun\b|\burea\b/i, short: "Waste cleared by the kidneys", full: "Blood urea nitrogen", what: "A waste product from protein that the kidneys filter out of the blood.", high: "A high result can come from dehydration, a high-protein meal or kidney trouble.", low: "A low result can come from a low-protein diet, drinking a lot or, less often, a liver problem." },
  { group: "kidneys", match: /creatinine|\bcrea\b/i, short: "Waste cleared by the kidneys", what: "A waste product from muscle that the kidneys filter out. Muscular animals naturally run higher.", high: "A high result can come from dehydration or from the kidneys filtering less.", low: "A low result often just reflects having less muscle." },
  { group: "kidneys", match: /\bsdma\b/i, short: "Early kidney marker", full: "Symmetric dimethylarginine", what: "A waste product the kidneys filter out. It can rise earlier than creatinine when the kidneys slow down.", high: "A high result can be an early sign of reduced kidney function. Vets often repeat it and check the urine.", low: RARELY_LOW },

  // Liver (before phosphorus, which "alkaline phosphatase" resembles)
  { group: "liver", match: /\balt\b|\bsgpt\b|alanine/i, short: "Liver enzyme", full: "Alanine aminotransferase", what: "An enzyme inside liver cells. It leaks into the blood when those cells are irritated or damaged.", high: "A high result can point to liver irritation, from causes such as medicines, toxins or infection.", low: RARELY_LOW },
  { group: "liver", match: /\bast\b|\bsgot\b|aspartate/i, short: "Liver and muscle enzyme", full: "Aspartate aminotransferase", what: "An enzyme found in both liver and muscle.", high: "A high result can come from the liver, or from muscle after an injury or hard exercise.", low: RARELY_LOW },
  { group: "liver", match: /\balk?p\b|alk(aline)?\.?\s*phos/i, short: "Liver and bone enzyme", full: "Alkaline phosphatase", what: "An enzyme made by the liver, bile ducts and bone.", high: "A high result has many causes, including steroid medicines, bile flow problems and normal bone growth in young animals.", low: RARELY_LOW },
  { group: "liver", match: /\bggt\b|glutamyl/i, short: "Bile duct enzyme", full: "Gamma-glutamyl transferase", what: "An enzyme linked to the bile ducts, which drain the liver.", high: "A high result can point to a problem with bile flow.", low: RARELY_LOW },
  { group: "liver", match: /(?<!in)direct bilirubin|(?<!un)conjugated bilirubin/i, short: "Pigment the liver has processed", what: "The part of bilirubin, a yellow pigment from old red blood cells, that the liver has already processed.", high: "A high result can point to a problem with the liver or bile flow.", low: RARELY_LOW },
  { group: "liver", match: /indirect bilirubin|unconjugated bilirubin/i, short: "Pigment waiting for the liver", what: "The part of bilirubin, a yellow pigment from old red blood cells, that the liver hasn't processed yet.", high: "A high result can mean red blood cells are breaking down faster than usual.", low: RARELY_LOW },
  { group: "liver", match: /bilirubin|\btbil\b/i, short: "Pigment the liver clears", what: "A yellow pigment left when old red blood cells break down. The liver clears it.", high: "A high result can mean liver or bile trouble, or red blood cells breaking down too fast.", low: RARELY_LOW },

  // Salts and minerals
  { group: "salts", match: /\bna\s*[/:]\s*k\b|sodium.*potassium/i, short: "Compares sodium and potassium", full: "Sodium to potassium ratio", what: "Compares sodium with potassium. It's one clue vets use to check the adrenal glands.", low: "A low result can point to an adrenal gland problem, though other illnesses can lower it too." },
  { group: "salts", match: /sodium|\bna\b/i, short: "Water balance", what: "A salt that controls the body's water balance.", high: "A high result usually means water loss, as with dehydration.", low: "A low result can follow vomiting, diarrhea or a hormone problem." },
  { group: "salts", match: /potassium/i, short: "Heart and muscle function", what: "A mineral the heart and muscles need to work.", high: "A high result can come from kidney, urinary or adrenal problems, or from how the sample was handled.", low: "A low result can follow vomiting, diarrhea or not eating." },
  { group: "salts", match: /chloride/i, short: "Fluid and acid balance", what: "A salt that helps balance fluids and acidity.", high: "A high result can follow diarrhea or dehydration.", low: "A low result can follow vomiting." },
  { group: "salts", match: /calcium/i, short: "Bones, nerves and muscles", what: "A mineral used by bones, nerves and muscles.", high: "A high result has several possible causes, and vets usually repeat the test first.", low: "A low result often goes with low albumin, the protein that carries calcium." },
  { group: "kidneys", match: /phosph|\bphos\b/i, short: "Mineral the kidneys balance", what: "A mineral kept in balance by the kidneys and bones.", high: "A high result can go with reduced kidney function. It's naturally higher in puppies and kittens.", low: "A low result has several possible causes, including diet and hormones." },

  // Sugar, fat and protein
  { group: "proteins", match: /glucose/i, short: "Blood sugar", what: "The sugar in the blood that cells use for energy.", high: "A high result can come from stress, especially in cats, or from diabetes.", low: "A low result can come from a delay in testing the sample, or from illness." },
  { group: "proteins", match: /cholesterol/i, short: "Blood fat", what: "A fat used to build cells and hormones.", high: "A high result can follow a recent meal, or go with a hormone problem such as low thyroid.", low: "A low result can go with liver or gut problems." },
  { group: "proteins", match: /triglycer/i, short: "Blood fat", what: "Fat carried in the blood for energy.", high: "A high result is common after a recent meal, so vets may repeat it after fasting.", low: RARELY_LOW },
  { group: "proteins", match: /\ba\/g\b|\balb(umin)?.{0,3}glob.*ratio/i, short: "Compares two blood proteins", full: "Albumin to globulin ratio", what: "Compares albumin with globulin. It helps vets see which one is behind a change in total protein." },
  { group: "proteins", match: /albumin|\balb\b/i, short: "Main blood protein", full: "Albumin", what: "The main protein in blood. The liver makes it, and it keeps fluid inside the blood vessels.", high: "A high result usually means dehydration.", low: "A low result can mean protein is being lost through the kidneys or gut, or that the liver is making less." },
  { group: "proteins", match: /(?<!hemo)globulin|\bglob\b/i, short: "Immune system proteins", what: "A group of proteins that includes antibodies.", high: "A high result can mean the immune system is active, as with infection or inflammation.", low: "A low result can come from losing blood or protein." },
  { group: "proteins", match: /total protein|^tp$/i, short: "Albumin and globulin together", what: "All the protein in the blood, which is mostly albumin and globulin.", high: "A high result can come from dehydration or inflammation.", low: "A low result can mean protein is being lost or not made." },

  // Red cells and platelets
  { group: "red", match: /retic.*(hgb|hemoglobin)|\bchr\b/i, short: "Iron in new red blood cells", full: "Reticulocyte hemoglobin", what: "The amount of hemoglobin in the newest red blood cells. It shows whether the body has enough iron ready to make them.", high: "A high result is rarely a concern.", low: "A low result can be an early sign that less iron is available, from causes such as inflammation or slow blood loss." },
  { group: "red", match: /retic/i, short: "New red blood cells", what: "Young red blood cells. They show how fast the body is making new ones.", high: "A high result means more are being made, often to replace lost cells.", low: "A low result matters mainly when a pet is anemic." },
  { group: "red", match: /\bmchc\b/i, short: "How packed red cells are", full: "Mean corpuscular hemoglobin concentration", what: "How concentrated the hemoglobin is inside red blood cells.", high: "A high result is often caused by the sample itself.", low: "A low result can go with low iron or many new red cells." },
  { group: "red", match: /\bmch\b/i, short: "Hemoglobin per red cell", full: "Mean corpuscular hemoglobin", what: "The average amount of hemoglobin, the protein that carries oxygen, in each red blood cell.", low: "A low result can go with low iron." },
  { group: "red", match: /\bmcv\b/i, short: "Red cell size", full: "Mean corpuscular volume", what: "The average size of red blood cells.", high: "A high result can mean many new red cells, which are larger.", low: "A low result can go with low iron, and is normal in a few breeds." },
  { group: "red", match: /\brdw\b/i, short: "Variation in red cell size", full: "Red cell distribution width", what: "How much red blood cells vary in size.", high: "A high result can mean many new red cells are being made.", low: RARELY_LOW },
  { group: "red", match: /hematocrit|\bhct\b|\bpcv\b|packed cell/i, short: "Share of blood that is red cells", full: "Hematocrit", what: "The share of the blood made up of red blood cells.", high: "A high result usually means dehydration or excitement.", low: "A low result means anemia, which has many causes." },
  { group: "red", match: /hemoglobin|\bhgb\b|\bhb\b/i, short: "Carries oxygen", full: "Hemoglobin", what: "The protein in red blood cells that carries oxygen.", high: "A high result usually means dehydration or excitement.", low: "A low result means anemia, which has many causes." },
  { group: "red", match: /\brbc\b|red blood cell/i, short: "Red blood cell count", full: "Red blood cells", what: "The number of red blood cells, which carry oxygen around the body.", high: "A high result usually means dehydration or excitement.", low: "A low result means anemia, which has many causes." },
  { group: "red", match: /platelet|\bplt\b/i, short: "Clotting cells", what: "Tiny cells that help blood clot.", high: "A high result is often temporary, from inflammation or stress.", low: "A low result can raise the risk of bleeding. Clumping in the sample is a common false cause, so vets often check again." },

  // White cells
  { group: "white", match: /neutrophil/i, short: "First responders to infection", what: "The most common white blood cell, and usually the first to respond to infection.", high: "A high result can come from infection, inflammation or stress.", low: "A low result can come from a severe infection, some medicines or a bone marrow problem." },
  { group: "white", match: /lymphocyte/i, short: "Make antibodies", what: "White blood cells that make antibodies and remember past infections.", high: "A high result can come from excitement or an active immune system.", low: "A low result is common with stress or steroid medicines." },
  { group: "white", match: /monocyte/i, short: "Clear up damaged cells", what: "White blood cells that clear up germs and damaged tissue.", high: "A high result can go with inflammation or stress.", low: RARELY_LOW },
  { group: "white", match: /eosinophil/i, short: "Respond to allergies and parasites", what: "White blood cells that respond to allergies and parasites.", high: "A high result often goes with allergies or parasites.", low: "A low result is common with stress or steroid medicines." },
  { group: "white", match: /basophil/i, short: "Rare allergy cells", what: "Rare white blood cells involved in allergic reactions.", high: "A high result can go with allergies or parasites.", low: RARELY_LOW },
  { group: "white", match: /\bwbc\b|white blood cell|leukocyte/i, short: "White blood cell count", full: "White blood cells", what: "The total number of white blood cells, which fight infection.", high: "A high result can come from infection, inflammation or stress.", low: "A low result can come from some infections, medicines or a bone marrow problem." },

  // Thyroid and pancreas
  { group: "glands", match: /\bt4\b|thyrox/i, short: "Thyroid hormone", full: "Thyroxine", what: "A hormone from the thyroid gland that sets the pace of the body.", high: "A high result in a cat usually points to an overactive thyroid.", low: "A low result in a dog can point to an underactive thyroid, though other illnesses lower it too." },
  { group: "glands", match: /lipase|\b[cfs]?pli?\b/i, short: "Pancreas enzyme", what: "An enzyme from the pancreas that digests fat.", high: "A high result can mean the pancreas is inflamed.", low: RARELY_LOW },
  { group: "glands", match: /amylase/i, short: "Digestive enzyme", what: "An enzyme that digests starch, made mostly by the pancreas.", high: "A high result can go with pancreas, kidney or gut problems.", low: RARELY_LOW },

  // Parasites and infections
  { group: "parasites", match: /heartworm|dirofilaria/i, short: "Spread by mosquitoes", what: "Checks for heartworms, which grow in the heart and lungs and are spread by mosquito bites.", positive: "Positive means adult heartworms may be present. Vets confirm it with another test before treating.", negative: "Negative means no sign of adult heartworms. New infections can take about six months to show up, which is one reason to test every year." },
  { group: "parasites", match: /lyme|borrelia/i, short: "Spread by ticks", what: "Checks the blood for signs of Lyme disease, a bacterial infection spread by ticks.", positive: EXPOSED, negative: NO_SIGN },
  { group: "parasites", match: /ehrlichia/i, short: "Spread by ticks", what: "Checks the blood for signs of ehrlichia, tick-borne bacteria that infect blood cells.", positive: EXPOSED, negative: NO_SIGN },
  { group: "parasites", match: /anaplasma/i, short: "Spread by ticks", what: "Checks the blood for signs of anaplasma, tick-borne bacteria that infect blood cells.", positive: EXPOSED, negative: NO_SIGN },
  { group: "parasites", match: /\bfiv\b|immunodeficiency/i, short: "Cat immune virus", full: "Feline immunodeficiency virus", what: "Checks for a virus that weakens a cat's immune system and spreads mainly through bites.", positive: "Positive means antibodies were found. Vets usually confirm it with a second test, and many cats with FIV live long lives.", negative: NO_SIGN },
  { group: "parasites", match: /\bfelv\b|feline leuk/i, short: "Cat leukemia virus", full: "Feline leukemia virus", what: "Checks for a virus that cats pass to each other through close contact.", positive: "Positive means signs of the virus were found. Vets usually confirm it with a second test.", negative: NO_SIGN },
  { group: "parasites", match: /\bova\b|o&p|fecal (float|exam)/i, short: "Stool check for worm eggs", what: "A microscope check of the stool for worm eggs and other parasites.", positive: FOUND, negative: "None were seen in this sample." },
  { group: "parasites", match: /roundworm|toxocara|ascarid/i, short: "Gut worm", what: "Checks the stool for roundworms. Puppies and kittens often catch them from their mother, and people can catch them too.", positive: FOUND, negative: NO_SIGN },
  { group: "parasites", match: /hookworm|ancylostoma/i, short: "Gut worm", what: "Checks the stool for hookworms, which feed on blood in the gut. People can catch them from contaminated soil.", positive: FOUND, negative: NO_SIGN },
  { group: "parasites", match: /whipworm|trichuris/i, short: "Gut worm", what: "Checks the stool for whipworms, which live in the large intestine. Their eggs can survive in soil for years.", positive: FOUND, negative: NO_SIGN },
  { group: "parasites", match: /taenii?d|taenia/i, short: "Caught from prey", what: "Checks the stool for a tapeworm caught by eating rabbits, rodents or other prey.", positive: FOUND, negative: NO_SIGN },
  { group: "parasites", match: /tapeworm|dipylidium/i, short: "Caught from fleas", what: "Checks the stool for the common tapeworm, which pets catch by swallowing an infected flea.", positive: "Positive means signs of it were found. Vets usually treat both the worm and the fleas.", negative: NO_SIGN },
  { group: "parasites", match: /cystoisospora|isospora|coccidia/i, short: "Tiny gut parasite", what: "Checks the stool for coccidia, single-celled gut parasites that mostly bother puppies and kittens.", positive: "Positive means signs of it were found. Vets usually treat it if there are symptoms, such as diarrhea.", negative: NO_SIGN },
  { group: "parasites", match: /giardia/i, short: "Tiny gut parasite", what: "Checks the stool for giardia, a single-celled gut parasite often caught from dirty water.", positive: "Positive means signs of it were found. Vets usually treat it if there are symptoms, such as diarrhea.", negative: NO_SIGN },
];

/** Finds the explanation for a test, or null when it isn't one we know. */
export function explainLab(title: string): LabInfo | null {
  const found = LABS.find((l) => l.match.test(title)) ?? null;
  // "Urine glucose" and "ALT/AST ratio" share a name with a blood test but mean something else.
  if (found && /urin(e|ary|alysis)/i.test(title) && !/specific gravity|usg|protein|upc/i.test(title)) return null;
  if (found && /ratio/i.test(title) && !/^Compares|urine/i.test(found.short)) return null;
  return found;
}

/** The sentence that fits this result, when the entry has one. */
export function explainResult(info: LabInfo, result: string | undefined, state: "below" | "inside" | "above" | null): string | null {
  if (state === "above") return info.high ?? null;
  if (state === "below") return info.low ?? null;
  if (state === "inside") return null;
  if (/\bnegative\b|\bnot (detected|seen|found)\b|\b(no|none)\b/i.test(result ?? "")) return info.negative ?? null;
  if (/\bpositive\b|\bdetected\b/i.test(result ?? "")) return info.positive ?? null;
  return null;
}
