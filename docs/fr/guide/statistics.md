# Statistiques

**Statistiques**, dans le menu principal, compte les tickets que vous pouvez lire : combien sont ouverts, comment ils se répartissent, et comment le travail avance semaine après semaine. Elle commence avec sept graphiques, et devient la vôtre dès que vous en ajoutez, modifiez ou supprimez un. Elle s’affiche pour qui a _Voir les statistiques_ dans au moins un projet.

## Ce qu’elle montre

**Projet**, en haut, choisit entre **Tous mes projets** et un projet ; le choix est gardé dans l’adresse : un lien montre la même chose à qui peut la voir.

| Carte                                  | Ce qu’elle compte                                                                                  |
| -------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Tickets ouverts                        | Les tickets non fermés                                                                             |
| Délai moyen de clôture                 | De la création à la clôture, parmi les tickets fermés ces 30 derniers jours                        |
| Tickets ouverts par statut             | Les statuts de même nom comptent ensemble d’un projet à l’autre                                    |
| Tickets ouverts par priorité           | Du plus urgent au moins urgent                                                                     |
| Tickets ouverts par personne assignée  | Les plus chargés d’abord, **Non assigné** compris                                                  |
| Tickets ouverts par projet             | Seulement pour tous vos projets                                                                    |
| Créés et fermés, 12 dernières semaines | Deux barres par semaine, les semaines commençant le lundi (UTC) ; pointez une semaine pour la lire |

Un graphique montre ses 50 plus grands groupes, et compte le reste ensemble sous **Autres**.

## Vos propres graphiques

**Ajouter un graphique** demande quoi compter et comment le montrer. Le menu d’un graphique (**⋮**) le modifie, le monte ou le descend, ou le supprime. Vos graphiques sont à vous seul : personne d’autre ne les voit, et chacun organise sa propre page. Vous pouvez en garder jusqu’à 30.

| Choix        | Ce qu’il règle                                                                                                                                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projet       | **Celui que montre la page** suit le choix fait en haut de la page ; un projet y épingle le graphique, ce que sa carte indique alors à côté de son titre                                                            |
| Affiché en   | **Barres** (une par groupe), **Un chiffre**, **Une colonne par semaine**, ou **Créés et fermés, par semaine**                                                                                                       |
| Mesure       | **Nombre de tickets**, **Délai moyen de clôture**, ou la **somme** ou la **moyenne** d’une propriété nombre (une durée se lit comme un temps)                                                                       |
| Regroupé par | Statut, priorité, catégorie, personne assignée, projet, ou **Une propriété** : une liste, un choix multiple, une personne ou une case à cocher. Pour une colonne par semaine : la semaine de création ou de clôture |
| Tickets      | Ouverts, fermés, ou les deux                                                                                                                                                                                        |
| Période      | Jusqu’où remonter : selon la date de clôture pour un délai de clôture ou une semaine de clôture, selon la date de création sinon                                                                                    |
| Filtres      | Une priorité, une catégorie, et la personne assignée : tout le monde, vous, ou personne                                                                                                                             |

Un graphique qui suit la page propose les propriétés de l’instance ; épinglé à un projet, il propose aussi les propriétés propres à ce projet. Un ticket qui a plusieurs choix d’un choix multiple compte une fois pour chacun ; les tickets sans valeur comptent sous **Sans valeur**, et ceux qui n’ont pas le nombre mesuré sont laissés hors de sa somme et de sa moyenne.

La première modification fait des sept graphiques par défaut les vôtres, que vous modifiez ensuite comme les autres. **Revenir aux graphiques par défaut** supprime les vôtres définitivement et ramène les sept.

Si vous perdez _Voir les statistiques_ dans le projet auquel un graphique est épinglé, le graphique le dit et ne montre plus rien, jusqu’à ce que vous le supprimiez.

## Ce qui est compté

Seulement les tickets que vous pouvez lire, dans les projets où vous avez _Voir les statistiques_ : deux personnes devant la même page peuvent lire des chiffres différents. Qui ne lit que ses propres tickets ne compte que ceux-là. Les projets archivés sont laissés hors de **Tous mes projets**, et s’affichent encore quand on les choisit.

_Voir les statistiques_ se donne rôle par rôle dans **Paramètres › Rôles et permissions**. Les administrateurs et le rôle Équipe l’ont au départ ; le rôle Demandeur ne l’a pas.
