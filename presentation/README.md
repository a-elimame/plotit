# Plotit — Présentation de Soutenance

Présentation **Reveal.js** en 9 diapositives (format 16:9) pour la soutenance du projet universitaire **Plotit** (10 minutes de présentation + 5 minutes de questions).

Toutes les ressources (Reveal.js, captures d'écran, logos, styles) sont embarquées localement pour un fonctionnement **100 % hors ligne**.

## Lancement local

Depuis le dossier `presentation/`, lancez un serveur HTTP statique :

```bash
python3 -m http.server 4173
```

Ouvrez ensuite [http://localhost:4173](http://localhost:4173) dans votre navigateur.

Vous pouvez également ouvrir `presentation/index.html` directement dans un navigateur.

## Raccourcis clavier

- **Diapositive / fragment suivant :** `Flèche droite` ou `Espace`
- **Diapositive / fragment précédent :** `Flèche gauche`
- **Plein écran :** `F`
- **Vue d'ensemble :** `Échap`

## Structure

1. **Introduction** (20 s) — Identité de Plotit et aperçu réel de l'application
2. **Le Problème** (50 s) — Outils mathématiques fragmentés vs espace unifié
3. **Une Application Unifiée** (1 min) — Calculatrice, Graphes, Équations & Calcul, Convertisseur, Chatbot IA
4. **Architecture Technique** (1 min) — Frontend React, moteur TypeScript, backend Express.js + Gemini
5. **Contribution Moteur Mathématique** (2 min) — Grammaire, Lexer, Parseur Earley et pipeline animé `2*x + diff(x^3, x)`
6. **Intégration Moteur** (45 s) — Front-end développé par l'équipe (`Lexer` + `Parseur` + `Grammaire`) relié via `TreeToAST` aux composants réutilisés
7. **Chatbot IA** (1 min) — Flux Express.js + API Gemini et interface réelle
8. **Démonstration en Direct** (2 min 30) — Transition vers l'application Plotit
9. **Conclusion** (35 s) — Synthèse et séance de questions
