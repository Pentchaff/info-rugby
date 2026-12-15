# Moteur autonome de la Vue du dessus sur un runner GitHub auto-hébergé, chez le propriétaire

Le MVP v1 (`intent.md`) demande que les résumés soient récupérés, analysés puis supprimés sans intervention. YouTube bloque `yt-dlp` depuis les adresses de centres de données (« Sign in to confirm you're not a bot ») : Colab, Kaggle et GitHub Actions ne peuvent pas télécharger de façon fiable. Le téléchargement doit donc partir d'une connexion domestique.

On rattache au dépôt privé `info-rugby-vision` un **runner GitHub auto-hébergé** installé sur l'ordinateur du propriétaire. Un workflow planifié de ce dépôt lit la file des résumés à analyser (`data/videos.json` d'info-rugby), télécharge, découpe, calcule les positions (processeur, ou carte graphique si l'ordinateur en a une), publie la version allégée dans info-rugby, puis supprime la vidéo, même en cas d'échec. Les positions brutes vont dans le dossier Google Drive `vue-du-dessus/`, synchronisé sur l'ordinateur. Coût : 0 €.

Écartés : Colab piloté par le MCP Colab (pas de planification sans navigateur ouvert, adresse bloquée), Kaggle (adresse bloquée, il faudrait y envoyer la vidéo), un serveur avec proxy résidentiel (payant). Colab reste disponible pour des calculs GPU ponctuels.

En contrepartie : rien ne tourne quand l'ordinateur est éteint (les travaux attendent, alerte au-delà de 3 jours) ; le calcul sur processeur prend une à deux heures par résumé ; le runner ne doit jamais être rattaché au dépôt public, où une PR pourrait lui faire exécuter du code. Le dépôt privé détient un jeton à portée fine pour écrire dans info-rugby, ce qui ne contredit pas l'ADR 0001 : la collecte d'info-rugby, elle, reste sans secret.
