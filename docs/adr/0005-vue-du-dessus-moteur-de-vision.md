# Vue du dessus calculée par un moteur de vision privé, à partir de vidéos gratuites

ESPN ne fournit aucune position de joueur ni de ballon. Les données de suivi professionnelles (Stats Perform, Hawk-Eye) sont hors de portée d'une app à 0 €. La Vue du dessus est donc calculée à partir de la vidéo, par vision par ordinateur. Il n'existe pas de pipeline open source pour le rugby. On adapte celles du football (SoccerNet Game State Reconstruction, Eagle, BroadTrack) au terrain de rugby :
- détection et suivi des joueurs ;
- séparation des équipes par la couleur du maillot ;
- projection sur le terrain à partir des lignes visibles.

Gemini, avec la clé personnelle, n'intervient que pour écarter les ralentis et gros plans, et pour nommer les phases de jeu. Un modèle multimodal ne donne pas des positions assez précises ni assez stables d'un calcul à l'autre.

Le moteur vit dans un dépôt privé séparé, et le calcul tourne sur Google Colab (carte graphique gratuite). info-rugby, public pour GitHub Pages, ne fait que lire les positions produites. Le moteur est le futur actif qu'on pourrait vendre. Pour la même raison, on n'utilise que des briques sous licence permissive (MIT, Apache, BSD). On évite par exemple YOLO d'Ultralytics, sous licence AGPL.

Pendant la recherche, on n'analyse que des vidéos gratuites, d'abord les résumés longs officiels de l'EPCR. Elles sont téléchargées avec yt-dlp, ce que les conditions de YouTube interdisent. On l'accepte pour une recherche privée, sans redistribution : la vidéo est supprimée après calcul, et seules les positions sont gardées.

La fonction pourrait devenir payante, puis intéresser les systèmes d'arbitrage. Ni l'un ni l'autre n'est possible dans le cadre actuel. Il faudrait :
- des vidéos sous licence ;
- une source de données officielle à la place de l'API ESPN non officielle (ADR 0002) ;
- des comptes, le paiement, un hébergement autre que GitHub Pages ;
- les conditions générales et le RGPD ;
- pour l'arbitrage, un traitement en quasi-direct.

On garde donc dès maintenant les positions brutes (chaque image, l'horodatage, la confiance) plutôt que la seule animation finale, pour ne pas fermer ces portes.
