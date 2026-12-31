// Constantes de jeu : aliments, clôtures, bâtiments, métiers, recherche, maladies, événements.
export const N = 56, CELL = 4, PARC = 14; // grille 56×56 cases de 4 m, parcelles de 14 cases
export const ENTRY = { x: 28, z: 55 }; // l'entrée est au sud
export const FOODS = {
  foin: { nm: 'Foin', price: 0.19, keep: 26, season: [1.15, 1.15, 1.1, 1.05, 0.95, 0.85, 0.85, 0.9, 0.95, 1, 1.05, 1.1] },
  feuillage: { nm: 'Feuillage frais', price: 0.45, keep: 3, season: [1.5, 1.5, 1.3, 1, 0.8, 0.75, 0.75, 0.8, 0.9, 1.1, 1.3, 1.5] },
  fruits: { nm: 'Fruits et légumes', price: 1.15, keep: 3, season: [1.2, 1.2, 1.15, 1.05, 0.95, 0.85, 0.8, 0.8, 0.9, 1, 1.1, 1.2] },
  granules: { nm: 'Granulés', price: 0.85, keep: 40, season: Array(12).fill(1) },
  viande: { nm: 'Viande', price: 3.9, keep: 8, season: Array(12).fill(1) },
  poisson: { nm: 'Poisson', price: 3.3, keep: 6, season: [1.1, 1.1, 1, 1, 0.95, 0.95, 1, 1, 1, 1, 1.05, 1.1] },
  bambou: { nm: 'Bambou', price: 1.7, keep: 3, season: [1.3, 1.3, 1.2, 1, 0.9, 0.9, 0.9, 0.9, 1, 1, 1.1, 1.2] },
  insectes: { nm: 'Insectes', price: 11, keep: 5, season: Array(12).fill(1) },
};
export const DIETS = [{ nm: 'Économique', k: 0.78, q: 45 }, { nm: 'Équilibrée', k: 1, q: 80 }, { nm: 'Sur mesure', k: 1.3, q: 100 }];
export const FENCES = {
  bois: { nm: 'Barrière en bois', str: 1, cost: 55, view: 0.95, h: 1.25, d: 'Jolie et bon marché. Seulement pour les espèces paisibles.' },
  grillage: { nm: 'Grillage', str: 2, cost: 95, view: 0.8, h: 2.2, d: 'Polyvalent. Gêne un peu la vue.' },
  electrique: { nm: 'Haut grillage électrifié', str: 3, cost: 170, view: 0.72, h: 3.2, kw: 0.03, d: 'Dissuade les grimpeurs. Inutile en cas de coupure de courant.' },
  vitre: { nm: 'Vitre feuilletée', str: 4, cost: 390, view: 1.2, h: 3, d: 'La meilleure vue et une vraie barrière sonore pour les animaux.' },
  fosse: { nm: 'Mur de roche', str: 5, cost: 330, view: 0.9, h: 1.5, d: 'Retient les plus puissants, avec fossé intérieur.' },
  voliere: { nm: 'Volière à filet', str: 2, cost: 210, view: 0.75, h: 7, aviary: true, d: 'Filet tendu sur tout l’enclos. Obligatoire pour les oiseaux qui volent.' },
};
export const SUBS = {
  herbe: { nm: 'Prairie', cost: 4, layer: 0 }, terre: { nm: 'Terre forestière', cost: 5, layer: 2 }, sable: { nm: 'Sable', cost: 9, layer: 3 },
  gravier: { nm: 'Gravier', cost: 7, layer: 4 }, neige: { nm: 'Glace et neige', cost: 38, layer: 5, kw: 0.02 },
};
export const SHELTERS = [
  { nm: 'Aucun abri', cost: 0, kw: 0, min: -99, max: 99, d: 'Les animaux subissent la météo.' },
  { nm: 'Abri en bois', cost: 6500, kw: 0, cold: 5, hot: 4, d: 'Coupe la pluie et le vent, donne de l’ombre.' },
  { nm: 'Maison chauffée', cost: 32000, kw: 9, heat: true, cold: 6, hot: 4, need: 'chauffage', d: 'Chauffage en hiver. Indispensable aux espèces tropicales.' },
  { nm: 'Bâtiment climatisé', cost: 78000, kw: 22, heat: true, cool: true, cold: 6, hot: 6, need: 'climatisation', d: 'Chaud ou froid sur commande. Indispensable aux espèces polaires en été.' },
];
export const ENRICH = {
  ballon: { nm: 'Ballons et jouets', cost: 350, wear: 7, val: 20, for: ['félin', 'ours', 'petit carnivore', 'primate', 'pachyderme', 'ongulé'] },
  fourrage: { nm: 'Nourriture cachée', cost: 500, wear: 4, val: 30, for: null },
  agres: { nm: 'Agrès et cordages', cost: 4200, wear: 2, val: 34, for: ['primate', 'petit carnivore', 'félin', 'oiseau', 'ours'] },
  odeurs: { nm: 'Pistes odorantes', cost: 280, wear: 10, val: 24, for: ['félin', 'ours', 'petit carnivore', 'pachyderme'] },
  boue: { nm: 'Bain de boue', cost: 2400, wear: 3, val: 30, for: ['pachyderme', 'ongulé', 'rongeur'] },
  cascade: { nm: 'Cascade', cost: 8800, wear: 1, val: 26, for: null, kw: 2 },
  medical: { nm: 'Mur d’entraînement médical', cost: 6500, wear: 1, val: 20, for: ['félin', 'ours', 'primate', 'pachyderme', 'ongulé'], need: 'entrainement', d: 'Les animaux coopèrent aux soins : stress des visites divisé par deux.' },
};
// taille [largeur, profondeur] en cases ; kw : électricité ; w : eau (m³/sem) ; cap : places simultanées
export const BUILDINGS = {
  entree: { nm: 'Entrée principale', cat: 'x', size: [4, 2], cost: 0, kw: 4, up: 260, fixed: true, d: 'Billetterie et tourniquets.' },
  snack: { nm: 'Kiosque à snacks', cat: 'visiteurs', size: [2, 2], cost: 19000, kw: 7, w: 8, up: 210, cap: 10, sells: 'food', price: 7.5, unit: 2.7, power: 50, d: 'Crêpes, frites et sandwiches.' },
  restaurant: { nm: 'Restaurant', cat: 'visiteurs', size: [4, 3], cost: 118000, kw: 26, w: 40, up: 1250, cap: 46, sells: 'food', price: 15.5, unit: 5.6, power: 85, need: 'restauration', d: 'Vrais repas en terrasse. Retient les familles plus longtemps.' },
  boissons: { nm: 'Buvette', cat: 'visiteurs', size: [2, 1], cost: 11500, kw: 4, w: 10, up: 130, cap: 9, sells: 'drink', price: 3.5, unit: 0.7, power: 60, d: 'Boissons fraîches et glaces : jackpot en été.' },
  boutique: { nm: 'Boutique souvenirs', cat: 'visiteurs', size: [3, 2], cost: 42000, kw: 5, up: 340, cap: 18, sells: 'gift', price: 16, unit: 6.8, power: 0, d: 'Peluches et affiches. Vend mieux près de la sortie et après une belle visite.' },
  toilettes: { nm: 'Sanitaires', cat: 'visiteurs', size: [2, 1], cost: 15500, kw: 2, w: 36, up: 120, cap: 9, sells: 'wc', price: 0, unit: 0, d: 'Personne ne vous félicitera d’en avoir. Tout le monde râlera s’il en manque.' },
  jeux: { nm: 'Aire de jeux', cat: 'visiteurs', size: [3, 3], cost: 36000, kw: 0, up: 160, cap: 22, sells: 'play', price: 0, unit: 0, d: 'Les enfants se dépensent pendant que les parents soufflent.' },
  secours: { nm: 'Poste de secours', cat: 'visiteurs', size: [2, 1], cost: 21000, kw: 2, w: 3, up: 260, d: 'Réduit de moitié les conséquences des accidents.' },
  pedago: { nm: 'Pavillon pédagogique', cat: 'visiteurs', size: [3, 2], cost: 64000, kw: 6, up: 420, cap: 26, sells: 'edu', price: 0, unit: 0, need: 'mediation', d: 'Expositions et ateliers. Fait monter l’éducation, critère d’accréditation.' },
  reserve: { nm: 'Réserve alimentaire', cat: 'technique', size: [3, 2], cost: 34000, kw: 9, w: 6, up: 230, store: 9000, d: 'Stockage frais : +9 t de capacité, pertes réduites.' },
  clinique: { nm: 'Clinique vétérinaire', cat: 'technique', size: [3, 3], cost: 96000, kw: 14, w: 14, up: 620, d: 'Indispensable pour diagnostiquer, opérer et soigner efficacement.' },
  quarantaine: { nm: 'Quarantaine', cat: 'technique', size: [3, 2], cost: 58000, kw: 9, w: 9, up: 380, beds: 6, d: 'Six box d’isolement pour nouveaux arrivants et malades contagieux.' },
  repos: { nm: 'Local du personnel', cat: 'technique', size: [2, 2], cost: 26000, kw: 4, w: 6, up: 170, d: 'Vos équipes récupèrent deux fois plus vite.' },
  labo: { nm: 'Centre de recherche', cat: 'technique', size: [3, 2], cost: 88000, kw: 12, w: 4, up: 760, rp: 7, d: 'Produit 7 points de recherche par semaine.' },
  nurserie: { nm: 'Nurserie', cat: 'technique', size: [2, 2], cost: 62000, kw: 12, w: 8, up: 420, need: 'nurserie', d: 'Mortalité infantile divisée par trois.' },
  transfo: { nm: 'Transformateur', cat: 'technique', size: [1, 1], cost: 28000, kw: -90, up: 90, d: '+90 kW de puissance disponible.' },
  solaire: { nm: 'Champ solaire', cat: 'technique', size: [3, 2], cost: 74000, kw: 0, solar: 32, up: 60, need: 'solaire', d: 'Jusqu’à 32 kW gratuits selon l’ensoleillement.' },
  station: { nm: 'Station de filtration', cat: 'technique', size: [2, 2], cost: 69000, kw: 8, up: 240, filt: 0.35, d: 'Recycle 35 % de l’eau et garde les bassins propres.' },
  dechets: { nm: 'Compostage', cat: 'technique', size: [2, 2], cost: 24000, kw: 1, up: 80, d: 'Fumier transformé en revenu, moins d’odeurs.' },
};
export const DECOS = {
  banc: { nm: 'Banc', cost: 320, on: 'path', prop: 'bench', rest: 1 }, poubelle: { nm: 'Poubelle', cost: 180, on: 'path', prop: 'trash', bin: 1 },
  lampe: { nm: 'Lampadaire', cost: 650, on: 'path', prop: 'lamp', kw: 0.15 }, pique: { nm: 'Table de pique-nique', cost: 540, on: 'any', prop: 'picnic', rest: 2 },
  ...Object.fromEntries([['oak', 'Chêne', 900], ['beech', 'Hêtre', 780], ['maple', 'Érable', 820], ['birch', 'Bouleau', 560], ['willow', 'Saule pleureur', 940], ['pine', 'Pin', 620], ['spruce', 'Épicéa', 600], ['fir', 'Sapin', 640], ['datepalm', 'Palmier dattier', 1500], ['coconut', 'Cocotier', 1600], ['banana', 'Bananier', 420], ['bamboo', 'Bambou', 260], ['acacia', 'Acacia', 1100], ['baobab', 'Baobab', 3200], ['cactus', 'Cactus cierge', 520], ['juniper', 'Genévrier', 340], ['tropical', 'Massif tropical', 240], ['shrub', 'Arbuste', 150], ['boulder', 'Rocher', 380]].map(([k, nm, cost]) => [k, { nm, cost, on: 'grass', prop: k, tree: 1, beauty: cost > 500 ? 1 : 0.5 }])),
};
export const PATHS = { pave: { nm: 'Pavés', cost: 240, layer: 8, b: 1 }, gravier: { nm: 'Stabilisé', cost: 90, layer: 4, b: 0.6 }, dalle: { nm: 'Dalles', cost: 180, layer: 9, b: 0.85 }, bois: { nm: 'Platelage bois', cost: 290, layer: 11, b: 1.1 } };
export const ROLES = {
  soigneur: { nm: 'Soigneur', pl: 'Soigneurs', wage: 620, model: 'keeper', d: 'Nourrit, nettoie les enclos et entretient les enrichissements.' },
  veto: { nm: 'Vétérinaire', pl: 'Vétérinaires', wage: 1180, model: 'vet', d: 'Contrôle, diagnostique et soigne. Recapture les fugitifs.' },
  entretien: { nm: 'Agent d’entretien', pl: 'Entretien', wage: 510, model: 'tech', d: 'Vide les poubelles, nettoie allées et sanitaires.' },
  educateur: { nm: 'Animateur nature', pl: 'Animateurs', wage: 590, model: 'ranger', d: 'Anime des rencontres devant les enclos : satisfaction et éducation.' },
  securite: { nm: 'Agent de sécurité', pl: 'Sécurité', wage: 580, model: 'guard', d: 'Limite vandalisme et incidents, intervient lors des évasions.' },
  technicien: { nm: 'Technicien', pl: 'Techniciens', wage: 690, model: 'tech', d: 'Répare clôtures, bâtiments et réseaux.' },
};
export const RESEARCH = {
  chauffage: { nm: 'Maisons chauffées', br: 'Bien-être', cost: 14, d: 'Débloque les maisons chauffées.' },
  entrainement: { nm: 'Entraînement médical', br: 'Bien-être', cost: 26, pre: ['chauffage'], d: 'Débloque le mur d’entraînement : soins volontaires, sans anesthésie.' },
  climatisation: { nm: 'Climat maîtrisé', br: 'Bien-être', cost: 44, pre: ['chauffage'], d: 'Débloque les bâtiments climatisés, pour les espèces polaires.' },
  ethologie: { nm: 'Éthologie appliquée', br: 'Bien-être', cost: 70, pre: ['entrainement'], d: 'Enrichissements 40 % plus efficaces.' },
  parasito: { nm: 'Parasitologie', br: 'Médecine', cost: 18, d: 'Moitié moins de maladies parasitaires.' },
  vaccins: { nm: 'Vaccination', br: 'Médecine', cost: 34, pre: ['parasito'], d: 'La contagion chute de 60 %.' },
  imagerie: { nm: 'Imagerie mobile', br: 'Médecine', cost: 48, pre: ['parasito'], d: 'Diagnostics immédiats, soins deux fois plus rapides.' },
  geriatrie: { nm: 'Gériatrie animale', br: 'Médecine', cost: 72, pre: ['imagerie'], d: 'Les animaux âgés restent en forme plus longtemps.' },
  genotypage: { nm: 'Génotypage', br: 'Conservation', cost: 24, d: 'Révèle les gènes et la consanguinité prévue des couples.' },
  nurserie: { nm: 'Élevage assisté', br: 'Conservation', cost: 40, pre: ['genotypage'], d: 'Débloque la nurserie.' },
  reintro: { nm: 'Réintroduction', br: 'Conservation', cost: 66, pre: ['genotypage'], d: 'Permet de relâcher dans la nature des animaux nés chez vous.' },
  banque: { nm: 'Banque de gamètes', br: 'Conservation', cost: 95, pre: ['nurserie', 'reintro'], d: 'Fertilité +35 %, dépression de consanguinité réduite.' },
  mediation: { nm: 'Médiation scientifique', br: 'Public', cost: 16, d: 'Débloque le pavillon pédagogique.' },
  restauration: { nm: 'Grande restauration', br: 'Public', cost: 28, pre: ['mediation'], d: 'Débloque le restaurant.' },
  abonnement: { nm: 'Carte d’abonnement', br: 'Public', cost: 42, pre: ['mediation'], d: 'Un socle de visiteurs fidèles, même en hiver.' },
  nocturnes: { nm: 'Nocturnes d’été', br: 'Public', cost: 60, pre: ['abonnement'], d: 'De juin à août, +18 % d’entrées et de ventes.' },
  isolation: { nm: 'Isolation thermique', br: 'Écologie', cost: 20, d: 'Chauffage et climatisation 30 % moins gourmands.' },
  solaire: { nm: 'Énergie solaire', br: 'Écologie', cost: 32, pre: ['isolation'], d: 'Débloque les champs solaires.' },
  achats: { nm: 'Achats mutualisés', br: 'Écologie', cost: 38, pre: ['isolation'], d: 'Nourriture 15 % moins chère, pertes réduites.' },
  neutre: { nm: 'Zoo neutre en carbone', br: 'Écologie', cost: 90, pre: ['solaire', 'achats'], d: 'Subvention de 2 400 € par semaine et réputation accrue.' },
};
export const DISEASES = {
  parasites: { nm: 'Parasites intestinaux', sev: 0.5, inf: 0.10, dur: 5, cost: 180, par: 1 },
  respi: { nm: 'Infection respiratoire', sev: 1.0, inf: 0.12, dur: 4, cost: 420, cold: 1 },
  grippe: { nm: 'Grippe aviaire', sev: 2.2, inf: 0.24, dur: 5, cost: 380, only: ['oiseau'], alert: 1 },
  boiterie: { nm: 'Boiterie', sev: 0.6, inf: 0, dur: 6, cost: 520, only: ['ongulé', 'pachyderme'] },
  dent: { nm: 'Abcès dentaire', sev: 0.8, inf: 0, dur: 5, cost: 760, only: ['félin', 'ours', 'primate', 'petit carnivore', 'rongeur'] },
  digest: { nm: 'Coliques', sev: 1.3, inf: 0, dur: 2, cost: 640 },
  tuber: { nm: 'Tuberculose', sev: 1.1, inf: 0.09, dur: 12, cost: 1900, only: ['primate', 'pachyderme', 'ongulé', 'félin'], alert: 1 },
  carapace: { nm: 'Ramollissement de carapace', sev: 0.5, inf: 0, dur: 9, cost: 300, only: ['reptile'] },
};
export const LEVELS = [
  null,
  { nm: 'Parc agréé', d: 'Autorisation d’ouverture.' },
  { nm: 'Membre national', req: { species: 4, welfare: 66, rep: 40, staff: 5, edu: 0 }, d: 'Échanges avec les parcs du pays.' },
  { nm: 'Membre européen', req: { species: 8, welfare: 72, rep: 54, staff: 11, edu: 15, need: ['clinique', 'quarantaine'] }, d: 'Accès aux grands félins, girafes et rhinocéros.' },
  { nm: 'Référence internationale', req: { species: 13, welfare: 77, rep: 66, staff: 18, edu: 35, births: 6, need: ['labo'] }, d: 'Éléphants, gorilles et ours polaires.' },
  { nm: 'Sanctuaire mondial', req: { species: 18, welfare: 82, rep: 78, staff: 26, edu: 55, births: 15, reintro: 3 }, d: 'Le prêt diplomatique de pandas géants.' },
];
export const DIFF = {
  stagiaire: { nm: 'Stagiaire', money: 750000, cost: 0.88, need: 0.8, bad: 0.55, d: 'Budget confortable, animaux tolérants.' },
  directrice: { nm: 'Directrice', money: 520000, cost: 1, need: 1, bad: 1, d: 'L’expérience prévue. Chaque erreur se paie.' },
  legende: { nm: 'Légende', money: 380000, cost: 1.12, need: 1.15, bad: 1.5, d: 'Marges minces, crises fréquentes, public exigeant.' },
  libre: { nm: 'Bac à sable', money: 9000000, cost: 1, need: 0.8, bad: 0.4, free: true, d: 'Budget géant et toutes les espèces, pour créer sans pression.' },
};
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const TMEAN = [4, 5, 9, 12, 16, 20, 23, 22, 18, 13, 8, 5];
export const SEASON_DEMAND = [0.42, 0.55, 0.72, 1.05, 1.18, 1.22, 1.5, 1.55, 1.0, 0.86, 0.5, 0.52];
