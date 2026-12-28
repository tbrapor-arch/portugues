# Português

Site personnel pour étudier le portugais européen (B1 et B2). Ce dépôt ne contient que le site. Le cours est dans un dépôt privé.

## Architecture

| Public : `portugues` | Privé : `portugues-private` |
|---|---|
| `index.html`, `style.css`, `polices/` | `sommaire.json` : niveaux, modules, leçons, empreinte et taille de chaque fichier |
| `source.js` : accès au contenu | `vocabulaire/`, `dialogues/`, `regles/`, `entrainement/`, `medias/` |
| `app.js` : écrans | `recherche.json` : index des mots, dialogues et règles |
| `sw.js` : le site s’ouvre sans réseau | `preparer.py` : fabrique tout ce qui précède à partir des imports |

`sommaire.json` est le seul contrat entre les deux. Ajouter une leçon ou un niveau dans le dépôt privé suffit, sans toucher au site.

- **Accès :** jeton GitHub limité à `portugues-private`, Contents en lecture seule, saisi une fois par appareil. Jamais dans le code ni dans une URL.
- **Cache :** chaque fichier lu est gardé sur l’appareil et n’est relu que si son empreinte change. Se déconnecter efface tout.
- **Suivi :** parties terminées, dernier résultat et questions ratées, dans le navigateur (`portugues.suivi`, `portugues.rates`). Rien n’est envoyé.
- **Dossier hors ligne :** `python preparer.py --site ../portugues` copie le site dans `hors-ligne/` du dépôt privé.

Aucun contenu du cours ne doit entrer dans ce dépôt. Police Alegreya, licence OFL (`polices/OFL.txt`).
