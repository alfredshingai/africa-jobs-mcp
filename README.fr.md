# africa-jobs-mcp

**Un serveur MCP qui permet à un agent IA de trouver des emplois tech en Afrique.** Gratuit, open source, zéro dépendance.

C'est un index quotidien des pages d'offres que les employeurs africains publient eux-mêmes — fintechs à Lagos et Nairobi, banques au Caire et à Johannesburg, start-ups à Accra, Dakar et Kigali — reconstruit à partir des plateformes Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Recruitee et Workday, et exposé comme cinq outils que tout client MCP peut appeler : Claude Desktop, Cursor, Zed, Continue, ou un agent que vous avez écrit.

```
Vous :  Trouve des postes de backend senior à Lagos ou Nairobi qui mentionnent Python, hybride ou remote.
Agent : search_jobs({ role: "software-engineering", level: "senior", country: "NG,KE",
                      workplace: "remote,hybrid", must_have: ["python"] })
        → 12 offres, un employeur par ligne, chacune avec le lien de l'employeur.
```

- **Index actuel :** voir [`data/llms.txt`](data/llms.txt) — réécrit à chaque reconstruction avec les comptes par pays et par métier.
- **Périmètre honnête :** ce sont *les emplois de la tech en Afrique*, pas « tous les emplois d'Afrique ». Voir [Ce qui est indexé](#ce-qui-est-indexé-et-ce-qui-ne-lest-pas) et [METHODOLOGY.md](METHODOLOGY.md).
- **Vie privée :** rien sur la personne n'est stocké ni envoyé nulle part. Le serveur n'a ni compte, ni télémétrie, ni accès réseau au moment des requêtes.

## Démarrage rapide

Node.js 20 ou plus. Pas de `npm install` : il n'y a aucune dépendance.

### Dans un client MCP (stdio)

```json
{
  "mcpServers": {
    "africa-jobs": { "command": "npx", "args": ["-y", "github:alfredshingai/africa-jobs-mcp"] }
  }
}
```

Ou depuis un clone :

```json
{ "mcpServers": { "africa-jobs": { "command": "node", "args": ["/chemin/vers/africa-jobs-mcp/scripts/mcp-stdio.mjs"] } } }
```

### En HTTP (Streamable HTTP)

```bash
git clone https://github.com/alfredshingai/africa-jobs-mcp
cd africa-jobs-mcp
node scripts/serve-http.mjs --port 8787
# POST http://127.0.0.1:8787/mcp   (JSON-RPC 2.0 ; répond en JSON ou en un événement SSE)
# GET  http://127.0.0.1:8787/       (infos serveur)      GET /health
```

Le serveur écoute sur `127.0.0.1` par défaut. Pour l'exposer publiquement, placez-le derrière un proxy inverse avec authentification et passez `--host 0.0.0.0` ; voir [SECURITY.md](SECURITY.md).

### Utiliser les données sans MCP

`data/jobs.json` (un enregistrement par offre) et `data/descriptions.json` (texte des offres) sont de simples fichiers JSON commités chaque jour dans ce dépôt. Prenez-les. Licence : [CC BY-SA 4.0](LICENSE-DATA).

## Les outils

| Outil | Ce qu'il fait |
|---|---|
| `search_jobs` | Filtre par pays, région, ville, mode de travail, famille de métier, seniorité, type de contrat, entreprise, compétences (`must_have`, `nice_to_have`), salaire minimum, ancienneté. Résultats compacts, classés, répartis entre employeurs, pagination par curseur. Quand rien ne correspond, il nomme le filtre à relâcher. |
| `get_jobs` | Fiche complète et texte de jusqu'à 25 offres par identifiant. |
| `match_jobs` | Classe les offres selon les compétences que la personne propose — des compétences seulement, jamais un CV. |
| `similar_jobs` | Offres du même métier qu'une offre, dans le même pays ou à distance. |
| `list_filters` | Ce que l'index contient et ce que les filtres acceptent : pays, villes, métiers, entreprises, compétences, avec leurs comptes. À appeler en premier pour découvrir les valeurs valides. |

Chaque résultat porte `url` — la page de l'employeur. Aucune candidature n'est déposée à la place de la personne ; confirmez les détails là-bas avant de postuler.

### Ce qu'un agent doit savoir

- La fenêtre par défaut est de 90 jours. `posted_within_days`, `include_older` pour la changer.
- `location_scope` : `"default"` inclut aussi les postes « remote worldwide » des entreprises tech africaines (à confirmer avec l'employeur) ; `"africa"` ne garde que les offres situées en Afrique ; `"all"` ajoute les offres de région EMEA.
- Les entrées « vivier de talents » et « opportunités futures » sont exclues sauf `include_open_applications: true`.
- Seule une minorité des offres africaines publient un salaire ; `min_salary` ne peut correspondre qu'à celles-là, et `missing_data` dit combien ne le peuvent pas.
- Les salaires ne sont jamais convertis d'une devise à l'autre. La période n'est déduite que quand le montant est sans ambiguïté, et alors signalée `period_inferred`.
- `index.data_age_days` indique l'ancienneté de l'instantané.

## Ce qui est indexé et ce qui ne l'est pas

**Dedans :** tous les rôles des entreprises tech africaines (éditeurs de logiciels, fintechs, start-ups, services IT), les rôles techniques des banques, opérateurs télécoms, assureurs et ONG présents en Afrique, et les offres situées en Afrique des entreprises mondiales qui recrutent ici.

**Dehors :** tout ce qui est derrière un identifiant, un CAPTCHA ou un paywall ; les agrégateurs qui recopient les offres d'autres entreprises ; tout ce que robots.txt interdit. Aucun compte n'est jamais créé et aucune protection n'est jamais contournée — voir [METHODOLOGY.md](METHODOLOGY.md) pour ce que dit le robots.txt de chaque plateforme et comment le crawler est limité en cadence.

La difficulté est de savoir *où* chaque employeur publie ses offres. 64 employeurs sont listés aujourd'hui ; la liste grandit à raison d'une demande de fusion à la fois — en ajouter un tient en deux lignes.

## Ajoutez votre entreprise en deux lignes

Ouvrez [`sources/companies.json`](sources/companies.json) et ajoutez :

```json
{ "slug": "exemple", "name": "Exemple", "website": "https://exemple.com", "hq": "SN", "type": "tech_company",
  "boards": [ { "ats": "greenhouse", "board": "exemple" } ] }
```

Vous ne savez pas quelle plateforme utilise votre entreprise ? `node scripts/discover.mjs https://votre-entreprise.com` la trouve et la vérifie. Puis `npm run check-sources`, et ouvrez une demande de fusion. Détails dans [CONTRIBUTING.md](CONTRIBUTING.md) (en anglais).

## Développement

```bash
npm test              # 51 tests hors ligne (les adaptateurs lisent des réponses enregistrées)
npm run check-sources # valide sources/companies.json sans toucher au réseau
npm run crawl         # reconstruit data/ depuis chaque page d'entreprise (poli : plusieurs minutes)
npm run crawl -- --dry-run --only moniepoint
```

Tout est en modules ES simples sur la bibliothèque standard de Node. Pas de framework, pas d'étape de construction, pas de dépendance à l'exécution.

## Feuille de route

- **Maintenant (v0.1) :** serveur stdio local et HTTP auto-hébergé ; 64 employeurs ; reconstruction quotidienne dans GitHub Actions.
- **Ensuite :** un point d'accès hébergé pour éviter toute installation ; plus d'employeurs et de pays ; plus de plateformes (BambooHR, Pinpoint, Freshteam) ; un outil `subscribe` pour les alertes.
- **Plus tard :** l'aide à la candidature — uniquement avec la confirmation explicite de la personne pour chaque candidature, et seulement sur les plateformes qui l'autorisent.

L'aide la plus utile concerne la liste d'employeurs : une demande de fusion par entreprise, n'importe quel pays d'Afrique, n'importe quelle plateforme déjà prise en charge. Voir [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Code : [MIT](LICENSE). Données : [CC BY-SA 4.0](LICENSE-DATA). Le texte des offres reste la propriété de l'employeur qui l'a écrit ; tout employeur peut demander à être retiré à tout moment.

[Pacte des contributeurs](CODE_OF_CONDUCT.md) · [Politique de sécurité](SECURITY.md) · [Méthodologie](METHODOLOGY.md) (en anglais) · [English](README.md)
