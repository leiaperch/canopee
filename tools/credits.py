# Produit game/src/credits.json et CREDITS.md à partir de sources.json, animals.json et des modèles de plantes.
import json, os
R = os.path.dirname(os.path.abspath(__file__)); S = json.load(open(f'{R}/sources.json')); A = json.load(open(f'{R}/animals.json'))
SP = {'meerkat2':'Suricate (dressé)','lion':'Lion','lioness':'Lionne','tiger':'Tigre','elephant':'Éléphant','giraffe':'Girafe','zebra':'Zèbre','rhino':'Rhinocéros','hippo':'Hippopotame','gorilla':'Gorille','penguin':'Manchot','flamingo':'Flamant','alligator':'Alligator','tortoise':'Tortue','jaguar':'Jaguar','lemur':'Lémurien','meerkat':'Suricate','panda':'Panda géant','redpanda':'Panda roux','macaw':'Ara','peacock':'Paon','fox':'Renard','tapir':'Tapir','capybara':'Capybara','macaque':'Macaque','polarbear':'Ours polaire'}
L = {'by':'CC BY 4.0','cc0':'CC0'}; out = []; md = ['# Crédits', '', 'Les modèles CC BY ont été modifiés : allégés, redressés, dotés d’un squelette et parfois recolorés.', '', '| Élément | Auteur | Licence | Source |', '|---|---|---|---|']
for k, v in A.items():
    s = S.get(v.get('src'));
    if not s: print('sans source', k, v); continue
    out.append([SP.get(k, k), s['user'], L[s['lic']]]); md.append(f"| {SP.get(k,k)} (« {s['name'].strip()} ») | {s['user']} | {L[s['lic']]} | {s['url']} |")
T = [s for s in S.values() if s.get('plant')]
out.append(['Arbres et plantes', 'evolveduk', 'CC BY 4.0'])
for s in T: md.append(f"| Plante (« {s['name'].strip()} ») | {s['user']} | {L[s['lic']]} | {s['url']} |")
for a in [['Dromadaire, chameau, cerf, chèvre, âne, visiteurs, équipe', 'Microsoft Rocketbox', 'MIT', 'https://github.com/microsoft/Microsoft-Rocketbox'], ['Textures, rochers, mobilier', 'Poly Haven', 'CC0', 'https://polyhaven.com'], ['Moteur 3D three.js', 'three.js authors', 'MIT', 'https://threejs.org'], ['Icônes Lucide', 'Lucide Contributors', 'ISC', 'https://lucide.dev'], ['Polices Fraunces et Figtree', 'leurs auteurs', 'SIL OFL 1.1', 'https://fonts.google.com']]: out.append(a[:3]); md.append(f'| {a[0]} | {a[1]} | {a[2]} | {a[3]} |')
json.dump(out, open(f'{R}/../game/src/credits.json', 'w'), ensure_ascii=False, indent=0); open(f'{R}/../CREDITS.md', 'w').write('\n'.join(md) + '\n'); print(len(out), 'entrées')
