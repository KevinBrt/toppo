# Statistiques

**Statistiques**, dans le menu principal, compte les tickets que vous pouvez lire : combien sont ouverts, comment ils se répartissent, et comment le travail avance semaine après semaine. Elle commence avec sept graphiques, et devient la vôtre dès que vous en ajoutez, modifiez ou supprimez un. Elle s’affiche pour qui a _Voir les statistiques_ dans au moins un projet.

## Ce qu’elle montre

**Projet**, en haut, choisit entre **Tous mes projets** et un projet ; le choix est gardé dans l’adresse : un lien montre la même chose à qui peut la voir. Au-delà de cinquante projets, un champ de recherche sous la liste trouve les autres.

| Carte                                  | Ce qu’elle compte                                                                       |
| -------------------------------------- | --------------------------------------------------------------------------------------- |
| Tickets ouverts                        | Les tickets non fermés                                                                  |
| Délai moyen de clôture                 | De la création à la clôture, parmi les tickets fermés ces 30 derniers jours             |
| Tickets ouverts par statut             | Une barre par statut ; les statuts de même nom comptent ensemble d’un projet à l’autre  |
| Tickets ouverts par priorité           | Un anneau : la part de chaque priorité, du plus urgent au moins urgent                  |
| Tickets ouverts par personne assignée  | Les plus chargés d’abord, **Non assigné** compris                                       |
| Tickets ouverts par projet             | Seulement pour tous vos projets                                                         |
| Créés et fermés, 12 dernières semaines | Deux courbes, les semaines commençant le lundi (UTC) ; pointez une semaine pour la lire |

Un graphique montre ses 50 plus grands groupes, et compte le reste ensemble sous **Autres** ; un anneau montre ses cinq plus grands. Pointez une barre, une part ou une semaine pour lire son chiffre.

## Vos propres graphiques

La page ne fait que montrer vos graphiques tant que vous n’avez pas choisi **Personnaliser** : rien ne bouge par accident pendant que vous lisez. **Terminer** revient à la lecture ; chaque changement est enregistré au fur et à mesure.

Pendant la personnalisation, **Ajouter un graphique** pose quelques questions à côté d’un aperçu du graphique, dessiné avec vos propres chiffres à mesure que vous répondez. Le graphique porte le nom que disent ses choix (_Tickets ouverts par priorité_) tant que vous ne lui donnez pas un titre à vous. Le menu d’un graphique (**⋮**) le modifie, le monte ou le descend, ou le supprime ; son en-tête et ses bords [organisent la page](#organiser-la-page). Vos graphiques sont à vous seul : personne d’autre ne les voit, et chacun organise sa propre page. Vous pouvez en garder jusqu’à 30.

| Question                  | Ce qu’elle règle                                                                                                                                                                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Que voulez-vous mesurer ? | **Nombre de tickets**, **Délai de clôture** (la moyenne, de la création à la clôture), **Une propriété chiffrée** (sa somme ou sa moyenne ; une durée se lit comme un temps), proposée là où il y en a une, ou **Créés et fermés** : deux courbes au fil des semaines |
| Comment l’afficher ?      | **Barres**, **Barres horizontales** (pour des noms de toute longueur), un **Anneau** (la part de chaque groupe, pour un nombre de tickets ou une somme), une **Courbe** (au fil des semaines), ou un **Chiffre clé**                                                  |
| Regrouper par             | Statut, priorité, catégorie, personne assignée, projet, **Une propriété** (une liste, un choix multiple, une personne ou une case à cocher), ou la semaine de création ou de clôture. Une courbe suit des semaines et un anneau jamais : choisir l’un règle l’autre   |
| Tickets                   | Ouverts, fermés, ou tous                                                                                                                                                                                                                                              |
| Période                   | Les 7, 30 ou 90 derniers jours, ou toujours : selon la date de clôture pour un délai de clôture ou une semaine de clôture, selon la date de création sinon                                                                                                            |
| Projet                    | **Celui que montre la page** suit le choix fait en haut de la page ; un projet y épingle le graphique, ce que sa carte indique alors à côté de son titre                                                                                                              |
| Filtres                   | Une priorité, une catégorie, et la personne assignée : tout le monde, vous, ou personne                                                                                                                                                                               |

Un graphique qui suit la page propose les propriétés de l’instance ; épinglé à un projet, il propose aussi les propriétés propres à ce projet. Un ticket qui a plusieurs choix d’un choix multiple compte une fois pour chacun ; les tickets sans valeur comptent sous **Sans valeur**, et ceux qui n’ont pas le nombre mesuré sont laissés hors de sa somme et de sa moyenne.

La première modification fait des sept graphiques par défaut les vôtres, que vous modifiez ensuite comme les autres. **Revenir aux graphiques par défaut** supprime les vôtres définitivement et ramène les sept.

Si vous perdez _Voir les statistiques_ dans le projet auquel un graphique est épinglé, le graphique le dit et ne montre plus rien, jusqu’à ce que vous le supprimiez.

## Organiser la page

La page est une grille de douze colonnes sur un grand écran, six sur une tablette et une sur un téléphone. Un graphique prend deux à douze colonnes et deux à douze rangées ; les graphiques se suivent, et un plus petit comble le trou laissé par un plus grand.

Tout cela pendant la personnalisation :

- **Déplacer un graphique** par son en-tête, tout le bandeau où se trouve son titre : il suit le pointeur, un emplacement en pointillés montre où il se poserait, et les autres glissent pour lui faire place. Au clavier, appuyez sur Espace sur la poignée devant le titre, déplacez avec les flèches, puis Espace pour le déposer (Échap le remet à sa place).
- **Redimensionner un graphique** par son bord droit pour sa largeur, son bord bas pour sa hauteur, ou son coin en bas à droite pour les deux : faites-le glisser, le graphique suit le pointeur pendant qu’un emplacement en pointillés montre les colonnes et les rangées qu’il prendrait ; relâché, il s’y pose. Au clavier, les flèches sur le coin changent la largeur (gauche et droite) et la hauteur (haut et bas).

Ce qui ne tient pas dans un graphique défile à l’intérieur. Sur un écran plus étroit, un graphique garde sa hauteur et prend les colonnes disponibles ; sa largeur revient sur un écran plus large.

## Ce qui est compté

Seulement les tickets que vous pouvez lire, dans les projets où vous avez _Voir les statistiques_ : deux personnes devant la même page peuvent lire des chiffres différents. Qui ne lit que ses propres tickets ne compte que ceux-là. Les projets archivés sont laissés hors de **Tous mes projets**, et s’affichent encore quand on les choisit.

_Voir les statistiques_ se donne rôle par rôle dans **Paramètres › Rôles et permissions**. Les administrateurs et le rôle Équipe l’ont au départ ; le rôle Demandeur ne l’a pas.
