# Shared word list setup

The game is hosted as a static GitHub Pages site, so it cannot directly edit
`ai_words.txt`. Shared additions are stored in a Cloud Firestore collection
named `sharedWords`; the game combines those entries with `ai_words.txt`.

1. Create a Firebase project and a Cloud Firestore database on the Spark plan.
2. Create the database in production mode.
3. In Firestore, open **Rules**, replace the rules with `firestore.rules`, and
   publish them. The rules allow public reads and new valid kana words only;
   updates and deletions are rejected.
4. Copy the Firebase **Project ID** from Project settings.
5. Replace `YOUR_FIREBASE_PROJECT_ID` in `shared-words.js` with that ID.
6. Upload `shared-words.js`, `firestore.rules`, and the updated HTML/JavaScript
   files to GitHub and commit them.

Firestore's Spark plan has daily free quotas. If a quota is exceeded, requests
stop until it resets unless billing is enabled. The app has no delete button,
and Firestore rules reject update and delete requests from clients.
