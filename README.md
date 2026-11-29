# Budget Famille

Application de gestion du budget familial pour iPhone : web app installable (PWA),
sans App Store ni Mac. Elle s'installe depuis Safari et fonctionne hors ligne.

## Fonctionnalités
- **Accueil** : solde restant du mois, boutons **− Dépense** / **+ Rentrée**, jours restants,
  **solde théorique de fin de mois** (solde restant − budgets non encore dépensés ± prélèvements et échéances à venir),
  budgets du mois (Courses, Alimentation, Loisirs, Baby-sitter, Carburant, Abonnements…) : toucher un budget ajoute une dépense dedans.
- **Sous-catégories** : **Alimentation** contient 🍔 Fast food, 🍩 Plaisirs sucrés et 🍽️ Resto ;
  **Transport** contient 🔧 Entretien ; 🛡️ **Assurances** est une catégorie à part entière.
  **Virement** (👤 Perso, ↩️ Remboursement) est proposé à la fois en dépense et en rentrée.
  Elles comptent dans le budget de leur catégorie, avec le détail par sous-catégorie.
  Toute catégorie peut en avoir (Réglages → Catégories).
- **Périodes de paie** : saisissez vos jours de paie (Réglages → Jours de paie, une date ou toute l'année d'un coup).
  Chaque période va du jour de paie à la veille de la suivante ; l'accueil affiche le solde restant depuis la paie,
  le **solde théorique avant la prochaine paie** et le nombre de jours avant la paie. Sans date saisie : mois calendaires.
- **Opérations** : ajout en 2 gestes (montant + catégorie en icône), modification, suppression, recherche, filtre dépenses / rentrées.
- **Répétition** d'une opération :
  - **Mensuel**, avec une **date de fin** facultative (crèche jusqu'en juin, crédit…) ;
  - **Annuel** (abonnement prélevé une fois par an, assurance…) ;
  - **En x fois** : un montant total découpé en 2 à 48 échéances mensuelles, numérotées (2/4…).
- **Budgets** : un budget mensuel par catégorie (alerte à 80 % et en cas de dépassement),
  liste des prélèvements et échéances en cours, objectifs d'épargne.
- **Réglages** : devise, catégories personnalisées (emoji, nom, type), sauvegarde / restauration, export CSV (Excel, Numbers).
- Mode sombre automatique. Les données restent uniquement sur le téléphone.

## Installation sur iPhone
1. Ouvrir **https://emericustotalus.github.io/budget-famille/** dans **Safari**.
2. Toucher **Partager** → **« Sur l'écran d'accueil »** → **Ajouter**.

> Les données sont stockées dans le téléphone. Faites régulièrement **Réglages → Sauvegarder**
> (le fichier peut être enregistré dans Fichiers / iCloud Drive).

## Publication
Le site est publié par GitHub Pages depuis la branche **`gh-pages`**.
Pour publier une mise à jour : `git push origin main` puis `git push origin main:gh-pages`.

## Développement local
```sh
python3 -m http.server 8000   # puis http://localhost:8000
```
Après modification des fichiers, incrémentez `VERSION` dans `sw.js` pour que les téléphones récupèrent la mise à jour.
