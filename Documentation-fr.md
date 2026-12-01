# Bibliothèque Export/import pour Grist

> [!WARNING]
> Cette biblothèque s'adresse aux développeurs d'outils Grist.

## Objet de la bibliothèque
### Le problème
Grist permet de construire des outils avec des tables, des vues, des permissions, des widgets. Lorsque vous fournissez
un tel outil sous la forme d'un modèle Grist, les utilisateurs l'instancient et obtiennent leur propre version de 
l'outil. Cela signifie que plusieurs outils, issus du même modèle, sont désormais indépendants.

Si vous mettez à jour le modèle, les modifications ne sont pas répercutées sur les documents. Les utilisateurs doivent
mettre à jour leur outil eux-mêmes : 

1. exporter les tableaux de l'outil actuel, ainsi que les pièces jointes, 
2. créer une nouvelle instance à partir du modèle mis à jour,
3. importer manuellement les tableaux dans le nouvel outil.

Ce serait déjà une charge importante, s'il ne restait le problème principal : le nouvel outil est différents 
de l'ancien... sinon il ne serait pas nouveau. Certaines colonnes sont apparues, d'autres ont disparu ou bien on été 
renommées ; il existe de nouvelles tables ; on ne doit pas tout reprendre ; etc. C'est à l'utilisateur de comprendre
les changements et de prendre en charge l'ensemble des écarts entre la nouvelle version de l'outil et l'ancienne.

Autant dire que c'est presque impossible.

### La solution proposée
La bibliothèque [exm_imp.js](https://jferard.github.io/grist/export-import/exp_imp.js) permet d'effectuer les tâches 
suivantes :
1. exporter les données de manière brute, en incluant les pièces jointes, dans une archive unique ;
2. importer ces données, *en les adaptant à la volée*, dans le nouveau document.

L'archive n'est jamais modifiée, mais les tables peuvent être modifiées (changement de nom, modification des colonnes, 
etc.) avant d'être intégrées dans le nouveau document. La bibliothèque fournit des fonctions simples pour effectuer
les opérations les plus courantes.

## Démarrage rapide
Créez un document Grist vierge.

### La table `_Meta`
Remplacez la `Table1` par une table `_Meta` (respectez bien la casse) avec les deux colonnes suivantes :
* `TemplateId` (l'identifiant de l'outil)
* `Version` : la version de l'outil.

Et une ligne de données :

| TemplateId | Version |
| ---------- | ------- |
| Test       | 1.0     |

### Le custom widget builder
Ajoutez une vue associée à la table, avec un widget custom et sélectionnez le Custom widget builder. Accordez-lui 
tous les droits sur le document.

Ouvrez la configuration du widget et remplacez le HTML par :

```html
<html>
<head>
  <script src="https://docs.getgrist.com/grist-plugin-api.js"></script>
  <script src="https://jferard.github.io/grist/export-import/exp_imp.js"></script>
</head>
<body>
  <button id="export">Export</button>
  <input id="import" type="file">
</body>
</html>
```

et le JavasScript par :

```javascript
expimp.register({});
```

### Utilisation
Vous verrez un bouton "Export" et un bouton de sélection d'un fichier dans le widget.

Cliquez sur l'export : une archive `export_YYYY-MM-DDThh_mm_ss.sssZ.zip` devrait apparaître dans vos téléchargements. 
Elle ne contient qu'un dossier `table` dans lequel se trouve la table
`_Meta.json`.

Cliquez sur le sélecteur de fichier et sélectionnez l'archive précédemment crée. Il ne se passe rien, car :

> [!IMPORTANT]
> La table `_Meta` du document cible n'est jamais modifiée à l'import. Cette table est enregistrée dans l'archive pour
> identifier l'orgine (outil et version) de l'archive, mais n'est pas écrite.

## Plus de tables
### Un cas simple
Ajoutez une table `Table1` :

| A (nombre)| B (texte) |
| ---------- | --------- |
|          1 | foo     |

Si vous exportez, puis importez à nouveau, vous constaterez que la table contient maintenant deux lignes identiques :

| A (nombre)| B (texte) |
| ---------- | --------- |
|          1 | foo     |
|          1 | foo     |

### Quelques précisions
Lorsqu'on procède à un export puis un import, on l'a vu, les lignes sont dupliquées. Quelques points 
d'attention :

* (1) La table `_Meta` n'est pas modifiée : elle ne contient toujours qu'une ligne. La table `_Meta` de l'archive
  sert uniquement à récupérer de l'information sur la version de l'archive.
* (2) Les tables de totalisation sont ignorées. Leur présence dans l'archive sert uniquement à titre d'information, par 
  ex. pour prendre des décisions au moment de l'import.
* (3) Les pièces jointes sont copiées : deux lignes, l'ancienne et la nouvelle, avec la "même" pièce jointe  
  stockent en réalité deux copies indépendantes du document.
* (4) Les références sont copiées : deux lignes, l'ancienne et la nouvelle, avec une référence vers une autre
  table, visent respectivement l'ancienne et la nouvelle ligne de la table cible.

Il est peut-être nécessaire d'illustrer ces deux derniers points.

#### Point (4)
Commencez par distinguer les deux lignes de la `Table1` :

| A (nombre)| B (texte) |
| ---------- | --------- |
|          1 | foo     |
|        *2* | *bar*     |

Ajoutez une `Table2` avec une PJ et une référence vers la nouvelle ligne de `Table1` :

| C (PJ)| D (ref. vers Table1.B)|
| -------- | -----------------------|
| ma vidéo | bar |

À nouveau, faites un export puis un import. `Table1` :

| A (nombre)| B (texte) |
| ---------- | --------- |
|          1 | foo     |
|          1 | foo     |
|          2 | bar     |
|          2 | bar     |

`Table2` :

| C (PJ)| D (ref. vers Table1.B)|
| -------- | -----------------------|
| ma vidéo | bar |
| ma vidéo | bar |

Modifiez un des `bar` en `baz` dans `Table1` :

| A (nombre)| B (texte) |
| ---------- | :-------- |
|          1 | foo     |
|          1 | foo     |
|          2 | bar     |
|        *3* | *baz*   |

Seule une ligne de la `Table2` sera modifiée :

| C (PJ)| D (ref. vers Table1.B)|
| -------- | -----------------------|
| ma vidéo | bar |
| ma vidéo | *baz* |

#### Point (3)
Si vous téléchargez les PJ, vous verrez que le fichier "ma vidéo" a été dupliqué.

## Un premier changement de version
Si la bibliothèque se contentait de faire de l'export et de l'import, l'intérêt serait limité. Voici un premier 
exemple d'import dans un document différent.

Commencez par faire un export : vous obtenez une archive.

Réalisez une copie du document, mais uniquement la structure. Dans la copie, complétez ainsi la table `_Meta` :

| TemplateId | Version |
| ---------- | ------- |
| Test       | 1.1     |

Modifiez ensuite la `Table1` : renommez-là en `Table0` et changez le nom de la colonne `B` en colonne `C`. Un import 
de l'archive ne va pas planter, mais les lignes de `Table1` (archive) ne seront pas insérée dans la `Table0` 
(nouveau document). Pour obtenir l'effet souhaité, il faut "préparer" l'archive :

```javascript
async function prepareArchive(archive, meta, output) {
    // test si c'est bien la bonne archive
    if (archive.TemplateId !== meta.TemplateId) {
        output.err(`Impossible d'importer un outil de type ${archive.TemplateId}`);
        throw Error(`Wrong archive ${archive.TemplateId}`);
    }
    
    switch (archive.Version) {
        case "1.1": // it's the same version
            break;
        case "1.0": // it's the old version
            archive.renameTable("Table1", "Table0");
            archive.renameRows({"B": "C"});
            break;
        default:
          output.err(`Version inconnue v${archive.Version}`);
          throw Error(`Uknown version ${archive.Version}`);
    }
}

expimp.register({
    prepareArchive => prepareArchive
});
```

## La liste des commandes pour modifier l'archive

## Modifier l'apparence du widget
### Ajouter une sortie

### Les autres paramètres
