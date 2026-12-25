# Suivi des cours SRM1

Une page pour suivre ses cours par matière, réviser et se tester. Elle ne se substitue pas au cours.

- Chaque séance se coche : participé, manqué, rattrapé, intégré ou annulé.
- La date de départ, les dates des cours et les coupures se règlent dans la page.
- Aucun compte à créer.
- Questions mélangées, test blanc, cartes mémoire et recherche dans les fiches.

## Où va la progression ?

Elle reste dans le navigateur de chaque personne, sur son appareil. Rien n'est envoyé, et la page ne charge rien depuis un autre site. Effacer les données du navigateur efface aussi la progression.

Pour changer d'appareil ou garder une copie : onglet « Suivi des cours », puis « Retrouver ma progression sur un autre appareil ». On copie un code, puis on le colle sur l'autre appareil.

## Mettre la page en ligne

1. Crée un dépôt **Public** sur GitHub.
2. Dépose à la racine du dépôt tout ce que contient ce dossier.
3. Ouvre **Settings**, puis **Pages**.
4. Sous **Source**, choisis **Deploy from a branch**. Sous **Branch**, choisis `main` et `/ (root)`, puis **Save**.
5. L'adresse s'affiche au même endroit. La mise en ligne peut prendre jusqu'à 10 minutes.

## Le contenu des cours

Le dossier `contenu` a un fichier par matière : fiches, tableaux, quiz et résumés IA, avec leurs références.

`hadith.json`, `droit.json`, `fondements.json`, `sira.json`, `exegese.json`, `spiritualite.json`, `croyance.json`, `histoire.json`

- Retirer une matière : supprime son fichier. Le suivi des séances de cette matière reste, ses fiches et ses quiz disparaissent.
- Mettre à jour une matière : dépose un nouveau fichier du même nom.
- Le modèle est `contenu/exemple.json`, que la page ne lit pas.

Tout fichier déposé dans un dépôt public peut être lu par tout le monde, et l'historique du dépôt le garde même après suppression.

## Modifier les horaires

Ils sont au début de `app.js` : `M` pour les matières, `H` pour le jour, l'heure et la matière, `DEBUT` pour le premier jour, `DEFAUT` pour les coupures et la fin des cours, `DEPLACES` pour les cours déplacés. Si un horaire change en cours d'année, les cases déjà cochées restent liées à l'ancien.

## Polices

Alexandria, Commissioner et Amiri, sous licence SIL Open Font License (voir le dossier `polices`).
