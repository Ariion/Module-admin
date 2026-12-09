(function () {
  'use strict';

  // -------------------------------------------------- utilitaires DOM (même idiome que constructeur/app.js)

  function el(tag, props, ...enfants) {
    const noeud = document.createElement(tag);
    if (props) {
      for (const k in props) {
        if (k === 'class') noeud.className = props[k];
        else if (k === 'html') noeud.innerHTML = props[k];
        else if (k.startsWith('on') && typeof props[k] === 'function') noeud.addEventListener(k.slice(2), props[k]);
        else if (k === 'style' && typeof props[k] === 'object') Object.assign(noeud.style, props[k]);
        else if (props[k] !== undefined && props[k] !== null) noeud.setAttribute(k, props[k]);
      }
    }
    enfants.flat().forEach((c) => {
      if (c == null) return;
      noeud.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(c) : c);
    });
    return noeud;
  }

  function uid() { return 'id' + Math.random().toString(36).slice(2, 10); }

  function champTexte(label, valeur, onChange, type) {
    const input = el('input', { type: type || 'text', value: valeur ?? '' });
    input.addEventListener('input', () => onChange(input.value));
    return el('div', { class: 'champ' }, el('label', {}, label), input);
  }
  function champNombre(label, valeur, onChange) {
    const input = el('input', { type: 'number', value: valeur ?? 0 });
    input.addEventListener('input', () => onChange(Number(input.value)));
    return el('div', { class: 'champ' }, el('label', {}, label), input);
  }
  function champTextarea(label, valeur, onChange, longue) {
    const input = el('textarea', { class: longue ? 'textarea-longue' : '' }, valeur ?? '');
    input.addEventListener('input', () => onChange(input.value));
    return el('div', { class: 'champ' }, el('label', {}, label), input);
  }

  // Éditeur riche minimal (contentEditable + document.execCommand), façon TinyMCE/Gutenberg simplifié pour Pages/Articles/Produits.
  const COMMANDES_EDITEUR = [
    { commande: 'bold', icone: 'B', titre: 'Gras', style: 'font-weight:700' },
    { commande: 'italic', icone: 'I', titre: 'Italique', style: 'font-style:italic' },
    { commande: 'underline', icone: 'U', titre: 'Souligné', style: 'text-decoration:underline' },
    { separateur: true },
    { commande: 'formatBlock', valeur: 'h2', icone: 'H2', titre: 'Titre' },
    { commande: 'formatBlock', valeur: 'p', icone: '¶', titre: 'Paragraphe' },
    { separateur: true },
    { commande: 'insertUnorderedList', icone: '• •', titre: 'Liste à puces' },
    { commande: 'insertOrderedList', icone: '1.', titre: 'Liste numérotée' },
    { commande: 'formatBlock', valeur: 'blockquote', icone: '❝', titre: 'Citation' },
    { separateur: true },
    { commande: 'createLink', icone: '🔗', titre: 'Insérer un lien', demandeUrl: true },
    { commande: 'unlink', icone: '🔗✕', titre: 'Retirer le lien' },
  ];
  function champRiche(label, valeurHtml, onChange) {
    const zone = el('div', { class: 'editeur-riche__zone', contenteditable: 'true', html: valeurHtml ?? '' });
    const barre = el('div', { class: 'editeur-riche__barre' });
    COMMANDES_EDITEUR.forEach((cfg) => {
      if (cfg.separateur) { barre.appendChild(el('span', { class: 'editeur-riche__separateur' })); return; }
      const bouton = el('button', { type: 'button', title: cfg.titre, style: cfg.style || {} }, cfg.icone);
      bouton.addEventListener('mousedown', (e) => e.preventDefault());
      bouton.addEventListener('click', () => {
        zone.focus();
        if (cfg.demandeUrl) {
          const url = window.prompt('Adresse du lien :', 'https://');
          if (!url) return;
          document.execCommand(cfg.commande, false, url);
          // Un lien direct vers une data: URI (ex. un PDF copié depuis Médias) n'ouvre rien au clic :
          // les navigateurs bloquent la navigation vers une data: URI sans l'attribut download.
          if (url.startsWith('data:')) {
            zone.querySelectorAll('a[href]').forEach((a) => { if (a.href === url || a.getAttribute('href') === url) a.setAttribute('download', ''); });
          }
        } else {
          document.execCommand(cfg.commande, false, cfg.valeur || null);
        }
        onChange(zone.innerHTML);
      });
      barre.appendChild(bouton);
    });
    zone.addEventListener('input', () => onChange(zone.innerHTML));
    return el('div', { class: 'champ' }, el('label', {}, label), el('div', { class: 'editeur-riche' }, barre, zone));
  }
  function champSelect(label, options, valeur, onChange) {
    const select = el('select', {});
    options.forEach((o) => {
      const lib = typeof o === 'object' ? o.label : o;
      const val = typeof o === 'object' ? o.valeur : o;
      select.appendChild(el('option', { value: val, selected: val === valeur ? 'selected' : undefined }, lib));
    });
    select.addEventListener('change', () => onChange(select.value));
    return el('div', { class: 'champ' }, el('label', {}, label), select);
  }
  function champToggle(label, valeur, onChange) {
    const sw = el('div', { class: 'champ-toggle__switch' + (valeur ? ' actif' : '') });
    sw.addEventListener('click', () => onChange(!valeur));
    return el('div', { class: 'champ-toggle' }, el('span', {}, label), sw);
  }
  function champAide(texte) { return el('div', { class: 'champ-aide-texte' }, texte); }
  function champRadioGroup(label, options, valeur, onChange) {
    const nomGroupe = 'radio-' + uid();
    const groupe = el('div', { class: 'champ champ-radio-groupe' }, el('label', {}, label));
    options.forEach((o) => {
      const input = el('input', { type: 'radio', name: nomGroupe, checked: o.valeur === valeur ? 'checked' : undefined });
      input.addEventListener('change', () => { if (input.checked) onChange(o.valeur); });
      groupe.appendChild(el('label', { class: 'option-radio' }, input, o.label));
    });
    return groupe;
  }

  function slugify(texte) {
    return (texte || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'sans-titre';
  }

  // Bloc Référencement (SEO) partagé par Pages, Articles et Produits : aperçu Google en direct + compteurs de caractères.
  function rendreOngletSEO(panneau, { titre, url, metaTitre, metaDescription, onMetaTitre, onMetaDescription }) {
    const apercuTitre = el('div', { class: 'apercu-google__titre' }, metaTitre || titre || '(Sans titre)');
    const apercuUrl = el('div', { class: 'apercu-google__url' }, url);
    const apercuDesc = el('div', { class: 'apercu-google__description' }, metaDescription || 'Aucune description renseignée.');
    panneau.appendChild(el('div', { class: 'apercu-google' },
      el('div', { class: 'apercu-google__libelle' }, 'Aperçu dans les résultats de recherche'),
      apercuTitre, apercuUrl, apercuDesc));

    const MAX_TITRE = 70, MAX_DESC = 160;
    const champMetaTitre = el('input', { type: 'text', value: metaTitre ?? '' });
    const compteurTitre = el('span', { class: 'compteur-champ' }, (metaTitre || '').length + ' / ' + MAX_TITRE);
    champMetaTitre.addEventListener('input', () => {
      onMetaTitre(champMetaTitre.value);
      compteurTitre.textContent = champMetaTitre.value.length + ' / ' + MAX_TITRE;
      compteurTitre.classList.toggle('depasse', champMetaTitre.value.length > MAX_TITRE);
      apercuTitre.textContent = champMetaTitre.value || titre || '(Sans titre)';
    });
    panneau.appendChild(el('div', { class: 'champ' }, el('label', {}, 'Méta-titre'), champMetaTitre, compteurTitre));

    const champMetaDesc = el('textarea', {}, metaDescription ?? '');
    const compteurDesc = el('span', { class: 'compteur-champ' }, (metaDescription || '').length + ' / ' + MAX_DESC);
    champMetaDesc.addEventListener('input', () => {
      onMetaDescription(champMetaDesc.value);
      compteurDesc.textContent = champMetaDesc.value.length + ' / ' + MAX_DESC;
      compteurDesc.classList.toggle('depasse', champMetaDesc.value.length > MAX_DESC);
      apercuDesc.textContent = champMetaDesc.value || 'Aucune description renseignée.';
    });
    panneau.appendChild(el('div', { class: 'champ' }, el('label', {}, 'Méta-description'), champMetaDesc, compteurDesc));
    panneau.appendChild(champAide('Affichés dans les résultats des moteurs de recherche.'));
  }
  // Traduction basique (une langue secondaire au choix, façon aardesign.fr en FR/EN) : un champ vide
  // dans la traduction retombe automatiquement sur le contenu en langue principale côté site public.
  const LANGUES_DISPONIBLES = { en: 'Anglais', es: 'Espagnol', de: 'Allemand', it: 'Italien' };
  function rendreOngletTraduction(panneau, item, champs, maj) {
    const code = state.reglages.langueSecondaire;
    if (!code) { panneau.appendChild(champAide('Aucune langue secondaire activée. Rendez-vous dans Réglages → Langues pour en choisir une.')); return; }
    if (!item.traductions) item.traductions = {};
    if (!item.traductions[code]) item.traductions[code] = {};
    const trad = item.traductions[code];
    const libelleLangue = LANGUES_DISPONIBLES[code] || code;
    panneau.appendChild(champAide('Champs laissés vides : le site affiche automatiquement le contenu en langue principale à la place.'));
    if (champs.includes('titre')) panneau.appendChild(champTexte('Titre (' + libelleLangue + ')', trad.titre, (v) => { trad.titre = v; maj(); }));
    if (champs.includes('extrait')) panneau.appendChild(champTexte('Résumé / extrait (' + libelleLangue + ')', trad.extrait, (v) => { trad.extrait = v; maj(); }));
    if (champs.includes('contenu')) panneau.appendChild(champRiche('Contenu (' + libelleLangue + ')', trad.contenu, (v) => { trad.contenu = v; maj(); }));
  }
  function selectBrut(options, valeur, onChange) {
    const select = el('select', {});
    options.forEach((o) => {
      const lib = typeof o === 'object' ? o.label : o;
      const val = typeof o === 'object' ? o.valeur : o;
      select.appendChild(el('option', { value: val, selected: val === valeur ? 'selected' : undefined }, lib));
    });
    select.addEventListener('change', () => onChange(select.value));
    return select;
  }

  // -------------------------------------------------- persistance (même esprit que constructeur/app.js)

  const PERSISTANCE_CLE = 'backoffice:etat';
  let sauvegardeEnAttente = null;
  let sauvegardeMinuteur = null;

  function chargerEtatSauvegarde() {
    try {
      const brut = localStorage.getItem(PERSISTANCE_CLE);
      return brut ? JSON.parse(brut) : null;
    } catch (e) { return null; }
  }

  function marquerModifie() {
    const indicateur = document.getElementById('etat-sauvegarde');
    indicateur.textContent = 'Enregistrement…';
    indicateur.className = 'etat-sauvegarde en-attente';
    clearTimeout(sauvegardeEnAttente);
    sauvegardeEnAttente = setTimeout(flusherSauvegarde, 350);
  }

  function flusherSauvegarde() {
    clearTimeout(sauvegardeEnAttente);
    const indicateur = document.getElementById('etat-sauvegarde');
    try {
      localStorage.setItem(PERSISTANCE_CLE, JSON.stringify(state));
    } catch (e) {
      // Le stockage du navigateur est plein (souvent après plusieurs médias/PDF) ou indisponible :
      // ne JAMAIS afficher "Enregistré" dans ce cas, le dernier changement n'a pas été sauvegardé.
      if (indicateur) { indicateur.textContent = '⚠ Non enregistré (stockage plein ?)'; indicateur.className = 'etat-sauvegarde erreur'; }
      toast('✗ Échec de l’enregistrement : stockage plein. Exportez vos données (Réglages) et supprimez des médias.');
      return;
    }
    if (indicateur) { indicateur.textContent = 'Enregistré'; indicateur.className = 'etat-sauvegarde ok'; }
  }

  function toast(msg) {
    const existant = document.getElementById('toast');
    if (existant) existant.remove();
    const t = el('div', { id: 'toast', class: 'toast' }, msg);
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('visible'));
    setTimeout(() => { t.classList.remove('visible'); setTimeout(() => t.remove(), 300); }, 1600);
  }

  // -------------------------------------------------- données de départ

  function etatInitial() {
    const idPageAccueil = uid();
    const idPageVente = uid();
    const idCatPagePrincipales = uid();
    const idCatPageInfos = uid();
    const idCatArticleNews = uid();
    const idCatArticleConseils = uid();
    const idCatProduitBois = uid();
    const idCatProduitCuir = uid();
    const idProduitPain = uid();
    const idProduitCroissant = uid();
    const idClientSophie = uid();
    const idClientMarc = uid();
    const idClientJulie = uid();
    const idClientThomas = uid();

    return {
      reglages: {
        nomSite: 'Le Fournil de Claire',
        description: 'Boulangerie artisanale, pain au levain et viennoiseries maison.',
        langueSecondaire: null,
        instructionsCommande: 'Retrait gratuit en boutique, ou livraison à domicile en option.',
        lienPaiementEnLigne: '',
        fraisLivraison: 3.9,
        seuilLivraisonGratuite: 25,
        panierPosition: 'droite',
        telephoneContact: '+33558123456',
        whatsapp: '33612345678',
        domaine: '',
        fideliteActive: true,
        fidelitePointsParEuro: 1,
        fideliteSeuil: 100,
        fideliteValeur: 10,
        popupActif: true,
        popupTitre: 'Bienvenue au Fournil de Claire !',
        popupMessage: '-10% sur votre première commande avec le code ci-dessous.',
        popupCodePromo: 'BIENVENUE10',
      },
      pages: [
        {
          id: idPageAccueil, titre: 'Accueil', slug: '/', type: 'standard', statut: 'publie',
          contenu: 'Bienvenue sur notre site. Cette page est gérée depuis le back-office.',
          metaTitre: 'Le Fournil de Claire — Boulangerie artisanale', metaDescription: 'Pain au levain, viennoiseries et pâtisseries faites main, tous les jours.',
          ctaTexte: '', ctaLien: '', categorieId: idCatPagePrincipales, supprime: false, dateSuppression: null, dateModif: Date.now() - 86400000,
          traductions: { en: { titre: 'Home', contenu: 'Welcome to our site. This page is managed from the back-office.' } },
        },
        {
          id: idPageVente, titre: 'Offre de lancement', slug: '/offre-lancement', type: 'vente', statut: 'publie',
          contenu: 'Profitez de -20% sur votre première commande en ligne.',
          metaTitre: 'Offre de lancement — Le Fournil de Claire', metaDescription: "Profitez d'une remise de bienvenue sur votre première commande.",
          ctaTexte: 'J’en profite', ctaLien: '/boutique', categorieId: idCatPagePrincipales, supprime: false, dateSuppression: null, dateModif: Date.now() - 3600000,
          traductions: {},
        },
      ],
      categoriesPages: [
        { id: idCatPagePrincipales, nom: 'Pages principales' },
        { id: idCatPageInfos, nom: 'Informations' },
      ],
      categoriesArticles: [
        { id: idCatArticleNews, nom: 'Actualités' },
        { id: idCatArticleConseils, nom: 'Conseils' },
      ],
      articles: [
        {
          id: uid(), titre: 'Nouvelle fournée de pains spéciaux', categorieId: idCatArticleNews, auteur: 'Claire',
          contenu: 'Dès ce samedi, retrouvez nos nouveaux pains aux graines et au levain naturel.',
          extrait: 'Trois nouvelles recettes arrivent en boutique ce week-end.',
          imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&q=80',
          statut: 'publie', datePublication: '2026-11-20', supprime: false, dateSuppression: null, dateModif: Date.now() - 172800000,
          traductions: { en: { titre: 'New batch of special breads', extrait: 'Three new recipes arrive in store this weekend.', contenu: 'Starting this Saturday, discover our new seeded and naturally leavened breads.' } },
        },
        {
          id: uid(), titre: 'Comment bien conserver son pain', categorieId: idCatArticleConseils, auteur: 'Claire',
          contenu: 'Quelques astuces simples pour garder votre pain frais plus longtemps.',
          extrait: 'Nos conseils pour profiter de votre pain plusieurs jours.',
          imageUrl: 'https://images.unsplash.com/photo-1549931319-a545319b2e58?w=600&q=80',
          statut: 'brouillon', datePublication: '', supprime: false, dateSuppression: null, dateModif: Date.now() - 7200000,
          traductions: {},
        },
      ],
      categoriesProduits: [
        { id: idCatProduitBois, nom: 'Pains' },
        { id: idCatProduitCuir, nom: 'Viennoiseries' },
      ],
      codesPromo: [
        { id: uid(), code: 'BIENVENUE10', type: 'pourcentage', valeur: 10, actif: true, dateExpiration: '', description: 'Remise de bienvenue pour les nouveaux clients, à partager sur les réseaux sociaux.' },
      ],
      abonnesNewsletter: [
        { id: uid(), email: 'nathalie.bakery-fan@email.fr', date: Date.now() - 12 * 86400000 },
      ],
      paniersAbandonnes: [],
      produits: [
        {
          id: idProduitPain, nom: 'Pain de campagne', sku: 'PAIN-CAMP-500', prix: 4.2, prixBarre: '',
          descriptionCourte: 'Levain naturel, 24h de fermentation.', descriptionLongue: 'Notre pain de campagne est pétri à la main et cuit au feu de bois, pour une croûte croustillante et une mie alvéolée.',
          images: ['https://images.unsplash.com/photo-1549931319-a545319b2e58?w=400&q=80', 'https://images.unsplash.com/photo-1588195538326-c5b1e9f80a1b?w=800&q=80'],
          stock: 24, statut: 'actif', categorieId: idCatProduitBois,
          avecDeclinaisons: true, declinaisons: [{ id: uid(), nom: 'Poids', valeurs: '500g, 1kg' }],
          avis: [
            { id: uid(), nom: 'Marie D.', note: 5, texte: 'Un vrai goût de levain, comme chez ma grand-mère. Je recommande !', date: Date.now() - 5 * 86400000, approuve: true },
            { id: uid(), nom: 'Julien R.', note: 4, texte: 'Très bon pain, un peu dense à mon goût mais excellent.', date: Date.now() - 2 * 86400000, approuve: true },
          ],
          supprime: false, dateSuppression: null, dateModif: Date.now() - 50000,
        },
        {
          id: uid(), nom: 'Baguette tradition', sku: 'PAIN-BAG-TRAD', prix: 1.3, prixBarre: '',
          descriptionCourte: 'Croustillante dehors, alvéolée dedans.', descriptionLongue: 'Notre baguette tradition est façonnée à la main et cuite plusieurs fois par jour, pour être toujours proposée bien fraîche.',
          images: ['https://images.unsplash.com/photo-1608198093002-ad4e005484ec?w=800&q=80'],
          stock: 60, statut: 'actif', categorieId: idCatProduitBois,
          avecDeclinaisons: false, declinaisons: [], avis: [],
          supprime: false, dateSuppression: null, dateModif: Date.now() - 40000,
        },
        {
          id: uid(), nom: 'Pain aux céréales', sku: 'PAIN-CER-500', prix: 4.8, prixBarre: '',
          descriptionCourte: 'Graines de tournesol, lin et sésame.', descriptionLongue: 'Un pain complet, riche en graines, pour un petit-déjeuner ou des tartines salées pleines de caractère.',
          images: ['https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=801&q=80'],
          stock: 18, statut: 'actif', categorieId: idCatProduitBois,
          avecDeclinaisons: false, declinaisons: [],
          avis: [{ id: uid(), nom: 'Sophie L.', note: 5, texte: 'Mon préféré, parfait avec du fromage.', date: Date.now() - 86400000, approuve: true }],
          supprime: false, dateSuppression: null, dateModif: Date.now() - 30000,
        },
        {
          id: idProduitCroissant, nom: 'Croissant pur beurre', sku: 'VIEN-CROIS', prix: 1.3, prixBarre: '',
          descriptionCourte: 'Croustillant et feuilleté, pur beurre AOP.', descriptionLongue: 'Préparé chaque matin selon une recette traditionnelle, notre croissant pur beurre est feuilleté à la main.',
          images: ['https://images.unsplash.com/photo-1586444248902-2f64eddc13df?w=400&q=80'],
          stock: 40, statut: 'actif', categorieId: idCatProduitCuir,
          avecDeclinaisons: false, declinaisons: [],
          avis: [{ id: uid(), nom: 'Thomas G.', note: 5, texte: "Les meilleurs croissants du quartier, sans hésiter.", date: Date.now() - 3 * 86400000, approuve: true },
            { id: uid(), nom: 'Visiteur', note: 3, texte: 'Bons mais un peu chers.', date: Date.now() - 3600000, approuve: false }],
          supprime: false, dateSuppression: null, dateModif: Date.now() - 20000,
        },
      ],
      clients: [
        {
          id: idClientSophie, prenom: 'Sophie', nom: 'Lambert', email: 'sophie.lambert@email.fr', telephone: '06 12 34 56 78',
          adresse: { rue: '12 rue des Lilas', ville: 'Lyon', codePostal: '69000', pays: 'France' },
          notes: 'Cliente fidèle, commande tous les samedis.', dateInscription: '2026-08-02', pointsFidelite: 82,
        },
        {
          id: idClientMarc, prenom: 'Marc', nom: 'Perrin', email: 'marc.perrin@email.fr', telephone: '06 98 76 54 32',
          adresse: { rue: '5 avenue Victor Hugo', ville: 'Lyon', codePostal: '69006', pays: 'France' },
          notes: '', dateInscription: '2026-09-15', pointsFidelite: 24,
        },
        {
          id: idClientJulie, prenom: 'Julie', nom: 'Moreau', email: 'julie.moreau@email.fr', telephone: '07 11 22 33 44',
          adresse: { rue: '8 rue de la République', ville: 'Villeurbanne', codePostal: '69100', pays: 'France' },
          notes: 'Allergique aux fruits à coque — à signaler en cuisine.', dateInscription: '2026-10-05', pointsFidelite: 4,
        },
        {
          id: idClientThomas, prenom: 'Thomas', nom: 'Girard', email: 'thomas.girard@email.fr', telephone: '06 55 44 33 22',
          adresse: { rue: '3 place Bellecour', ville: 'Lyon', codePostal: '69002', pays: 'France' },
          notes: '', dateInscription: '2026-11-01', pointsFidelite: 15,
        },
      ],
      commandes: [
        {
          id: uid(), numero: 'CMD-2026-0001', clientId: idClientSophie, date: '2026-11-18',
          lignes: [{ produitId: idProduitPain, nom: 'Pain de campagne', prixUnitaire: 4.2, quantite: 2 }, { produitId: idProduitCroissant, nom: 'Croissant pur beurre', prixUnitaire: 1.3, quantite: 4 }],
          statut: 'livree', notesInternes: '',
        },
        {
          id: uid(), numero: 'CMD-2026-0002', clientId: idClientMarc, date: '2026-11-20',
          lignes: [{ produitId: idProduitCroissant, nom: 'Croissant pur beurre', prixUnitaire: 1.3, quantite: 6 }],
          statut: 'expediee', notesInternes: '',
        },
        {
          id: uid(), numero: 'CMD-2026-0003', clientId: idClientJulie, date: '2026-11-22',
          lignes: [{ produitId: idProduitPain, nom: 'Pain de campagne', prixUnitaire: 4.2, quantite: 1 }],
          statut: 'en-preparation', notesInternes: 'Sans fruits à coque, cf. fiche client.',
        },
        {
          id: uid(), numero: 'CMD-2026-0004', clientId: idClientSophie, date: '2026-11-24',
          lignes: [{ produitId: idProduitPain, nom: 'Pain de campagne', prixUnitaire: 4.2, quantite: 3 }, { produitId: idProduitCroissant, nom: 'Croissant pur beurre', prixUnitaire: 1.3, quantite: 2 }],
          statut: 'paiement-accepte', notesInternes: '',
        },
        {
          id: uid(), numero: 'CMD-2026-0005', clientId: idClientThomas, date: '2026-11-25',
          lignes: [{ produitId: idProduitCroissant, nom: 'Croissant pur beurre', prixUnitaire: 1.3, quantite: 12 }],
          statut: 'attente-paiement', notesInternes: 'Commande pour un petit-déjeuner d’équipe.',
        },
        {
          id: uid(), numero: 'CMD-2026-0006', clientId: idClientMarc, date: '2026-11-10',
          lignes: [{ produitId: idProduitPain, nom: 'Pain de campagne', prixUnitaire: 4.2, quantite: 2 }],
          statut: 'annulee', notesInternes: 'Client annulé avant préparation.',
        },
      ],
      apparence: {
        theme: 'clair',
        header: {
          logoTexte: 'Le Fournil de Claire', logoUrl: '/',
          menu: [
            { id: uid(), label: 'Accueil', url: '/' },
            { id: uid(), label: 'Nos pains', url: '/#pains' },
            { id: uid(), label: 'Contact', url: '/#contact' },
          ],
        },
        footer: {
          colonnes: [
            { id: uid(), titre: 'La boutique', liens: [{ id: uid(), label: 'Nos pains', url: '/#pains' }, { id: uid(), label: 'Nos viennoiseries', url: '/#viennoiseries' }] },
            { id: uid(), titre: 'Informations', liens: [{ id: uid(), label: 'Contact', url: '/#contact' }, { id: uid(), label: 'Horaires', url: '/#horaires' }] },
          ],
          copyright: '© 2026 Le Fournil de Claire — fait à la main, tous les jours.',
          reseaux: [{ id: uid(), plateforme: 'Instagram', url: 'https://instagram.com' }, { id: uid(), plateforme: 'Facebook', url: 'https://facebook.com' }],
        },
        temoignages: [
          { id: uid(), nom: 'Marie D.', role: 'Cliente fidèle', texte: 'Le meilleur pain au levain du quartier, et l’accueil est toujours chaleureux.', note: 5 },
          { id: uid(), nom: 'Julien R.', role: 'Client', texte: 'Les croissants sont incroyables, je ne vais plus ailleurs depuis des mois.', note: 5 },
        ],
        chiffresCles: [
          { id: uid(), valeur: '15 ans', libelle: 'de savoir-faire artisanal' },
          { id: uid(), valeur: '100%', libelle: 'farines locales et levain naturel' },
          { id: uid(), valeur: '6j/7', libelle: 'ouvert du mardi au dimanche' },
        ],
      },
      evenements: [
        {
          id: uid(), titre: 'Marché de Noël artisanal', dateEvenement: new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10), heure: '09:00',
          lieu: 'Place du village', description: 'Vente de pains spéciaux, viennoiseries et chocolats chauds.', statut: 'publie',
          supprime: false, dateSuppression: null, dateModif: Date.now() - 100000,
        },
        {
          id: uid(), titre: 'Atelier pain en famille', dateEvenement: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10), heure: '14:00',
          lieu: 'Le Fournil de Claire', description: 'Venez pétrir et cuire votre propre pain, parent et enfant.', statut: 'publie',
          supprime: false, dateSuppression: null, dateModif: Date.now() - 50000,
        },
      ],
      portfolio: [
        {
          id: uid(), titre: 'Relooking de la devanture', couverture: 'https://images.unsplash.com/photo-1517433670267-08bbd4be890f?w=800&q=80',
          images: ['https://images.unsplash.com/photo-1517433670267-08bbd4be890f?w=1200&q=80'],
          description: 'Rénovation complète de la façade et de la devanture en bois, pour une ambiance plus chaleureuse et authentique.',
          lien: '', statut: 'publie', supprime: false, dateSuppression: null, dateModif: Date.now() - 400000,
        },
        {
          id: uid(), titre: 'Nouvelle identité visuelle', couverture: 'https://images.unsplash.com/photo-1600456899121-68eda5705257?w=800&q=80',
          images: ['https://images.unsplash.com/photo-1600456899121-68eda5705257?w=1200&q=80'],
          description: 'Logo, emballages et supports de communication repensés pour mieux refléter le savoir-faire artisanal de la boulangerie.',
          lien: '', statut: 'publie', supprime: false, dateSuppression: null, dateModif: Date.now() - 200000,
        },
      ],
      medias: [],
      messages: [
        { id: uid(), nom: 'Léa Morel', email: 'lea.morel@email.fr', message: "Bonjour, proposez-vous des pains sans gluten ? Merci d'avance pour votre réponse.", lu: false, dateEnvoi: Date.now() - 7200000 },
        { id: uid(), nom: 'Hugo Fabre', email: 'hugo.fabre@email.fr', message: 'Serait-il possible de réserver une grosse commande de viennoiseries pour un anniversaire samedi prochain ?', lu: true, dateEnvoi: Date.now() - 172800000 },
      ],
    };
  }

  const state = Object.assign({ vue: 'tableau-de-bord', edition: null }, etatInitial());
  const sauvegarde = chargerEtatSauvegarde();
  if (sauvegarde) Object.assign(state, sauvegarde, { vue: 'tableau-de-bord', edition: null });

  // -------------------------------------------------- navigation / rendu général

  function allerA(vue, edition) {
    state.vue = vue;
    state.edition = edition || null;
    rafraichirContenu();
    document.querySelectorAll('.nav-laterale__item').forEach((b) => b.classList.toggle('actif', b.dataset.vue === vue));
    document.getElementById('contenu').scrollTop = 0;
    document.querySelector('.admin').classList.remove('nav-ouverte');
    mettreAJourLienVoirSite();
  }

  // Pas de vrai serveur ici : une page autre que l'accueil se prévisualise via ?page=<slug>,
  // que demo/rendu-backoffice.js sait lire (le routage par chemin n'existe pas sur un hébergement statique).
  function lienApercuPage(page) {
    if (!page) return '/demo/index.html';
    return page.slug === '/' ? '/demo/index.html' : '/demo/index.html?page=' + encodeURIComponent(page.slug);
  }

  function mettreAJourLienVoirSite() {
    const lien = document.getElementById('lien-voir-site');
    if (state.vue === 'pages-edition' && state.edition) {
      lien.href = lienApercuPage(state.pages.find((p) => p.id === state.edition.id));
    } else {
      lien.href = '/demo/index.html';
    }
  }

  // Badge sur "Commandes" : nombre de commandes payées/en préparation restant à traiter (façon PrestaShop/WooCommerce).
  function mettreAJourBadgeCommandes() {
    const badge = document.getElementById('badge-nav-commandes');
    if (!badge) return;
    const n = state.commandes.filter((cmd) => cmd.statut === 'paiement-accepte' || cmd.statut === 'en-preparation').length;
    badge.textContent = String(n);
    badge.hidden = n === 0;
  }

  // Badge sur "Messages" : nombre de messages non lus reçus via le formulaire de contact du site public.
  function mettreAJourBadgeMessages() {
    const badge = document.getElementById('badge-nav-messages');
    if (!badge) return;
    const n = state.messages.filter((m) => !m.lu).length;
    badge.textContent = String(n);
    badge.hidden = n === 0;
  }
  function mettreAJourBadgePaniers() {
    const badge = document.getElementById('badge-nav-paniers');
    if (!badge) return;
    const n = state.paniersAbandonnes.length;
    badge.textContent = String(n);
    badge.hidden = n === 0;
  }

  function rafraichirContenu() {
    const conteneur = document.getElementById('contenu');
    conteneur.innerHTML = '';
    const rendus = {
      'tableau-de-bord': rendreTableauDeBord,
      pages: rendreListePages,
      'pages-edition': rendreEditionPage,
      articles: rendreListeArticles,
      'articles-edition': rendreEditionArticle,
      evenements: rendreListeEvenements,
      'evenements-edition': rendreEditionEvenement,
      portfolio: rendreListePortfolio,
      'portfolio-edition': rendreEditionProjet,
      medias: rendreMedias,
      produits: rendreListeProduits,
      'produits-edition': rendreEditionProduit,
      promotions: rendreListePromotions,
      'promotions-edition': rendreEditionCodePromo,
      commandes: rendreListeCommandes,
      'commandes-edition': rendreEditionCommande,
      clients: rendreListeClients,
      'clients-edition': rendreEditionClient,
      messages: rendreListeMessages,
      'messages-edition': rendreEditionMessage,
      newsletter: rendreListeNewsletter,
      'paniers-abandonnes': rendreListePaniersAbandonnes,
      apparence: rendreApparence,
      reglages: rendreReglages,
    };
    (rendus[state.vue] || rendreTableauDeBord)(conteneur);
    document.getElementById('nom-site-barre').textContent = state.reglages.nomSite;
    mettreAJourBadgeCommandes();
    mettreAJourBadgeMessages();
    mettreAJourBadgePaniers();
  }

  function formaterDate(ts) {
    if (!ts) return '—';
    return new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  // -------------------------------------------------- tableau de bord

  function rendreTableauDeBord(c) {
    c.appendChild(el('div', { class: 'entete-vue' }, el('h1', {}, 'Tableau de bord')));
    c.appendChild(el('div', { class: 'grille-stats' },
      carteStat(state.commandes.filter((cmd) => cmd.statut !== 'annulee').reduce((s, cmd) => s + montantCommande(cmd), 0).toFixed(2) + ' €', 'Chiffre d’affaires'),
      carteStat(state.commandes.length, 'Commandes'),
      carteStat(state.clients.length, 'Clients'),
      carteStat(state.produits.reduce((s, p) => s + (p.stock || 0), 0), 'Unités en stock'),
      carteStat(state.pages.filter((p) => !p.supprime).length, 'Pages'),
      carteStat(state.articles.filter((a) => !a.supprime).length, 'Articles'),
      carteStat(state.evenements.filter((e) => !e.supprime).length, 'Événements'),
      carteStat(state.produits.filter((p) => !p.supprime).length, 'Produits'),
      carteStat((state.abonnesNewsletter || []).length, 'Abonnés newsletter')));

    // "À traiter" façon WordPress "En un coup d'œil" : ce qui demande une action, pas juste des
    // chiffres à regarder — messages non lus, avis en attente de modération, paniers abandonnés.
    const nbMessagesNonLus = state.messages.filter((m) => !m.lu).length;
    const nbAvisEnAttente = state.produits.reduce((s, p) => s + (p.avis || []).filter((a) => !a.approuve).length, 0);
    const nbPaniersAbandonnes = (state.paniersAbandonnes || []).length;
    // Tout vit uniquement dans ce navigateur (pas de serveur) : un vidage du cache ou un
    // changement d'appareil perd tout sans sauvegarde JSON récente. Rappel au-delà de 14 jours
    // (ou si aucune sauvegarde n'a jamais été faite).
    let sauvegardeAncienneJours = null;
    try {
      const derniere = localStorage.getItem('backoffice:derniere-sauvegarde');
      sauvegardeAncienneJours = derniere ? Math.floor((Date.now() - Number(derniere)) / 86400000) : Infinity;
    } catch (e) { /* stockage indisponible : pas de rappel possible */ }
    const sauvegardeDueRappel = sauvegardeAncienneJours !== null && sauvegardeAncienneJours >= 14;
    if (nbMessagesNonLus || nbAvisEnAttente || nbPaniersAbandonnes || sauvegardeDueRappel) {
      const aTraiter = el('div', { class: 'carte' }, el('h2', {}, '📋 À traiter'));
      const liste = el('ul', { class: 'liste-recents' });
      if (nbMessagesNonLus) liste.appendChild(el('li', {},
        el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('messages'); } }, nbMessagesNonLus + ' message' + (nbMessagesNonLus > 1 ? 's' : '') + ' non lu' + (nbMessagesNonLus > 1 ? 's' : '')),
        el('span', { class: 'type' }, 'Messages')));
      if (nbAvisEnAttente) liste.appendChild(el('li', {},
        el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('produits'); } }, nbAvisEnAttente + ' avis client' + (nbAvisEnAttente > 1 ? 's' : '') + ' en attente de modération'),
        el('span', { class: 'type' }, 'Produits')));
      if (nbPaniersAbandonnes) liste.appendChild(el('li', {},
        el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('paniers-abandonnes'); } }, nbPaniersAbandonnes + ' panier' + (nbPaniersAbandonnes > 1 ? 's' : '') + ' abandonné' + (nbPaniersAbandonnes > 1 ? 's' : '')),
        el('span', { class: 'type' }, 'Marketing')));
      if (sauvegardeDueRappel) liste.appendChild(el('li', {},
        el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('reglages'); } },
          sauvegardeAncienneJours === Infinity ? 'Aucune sauvegarde JSON n’a encore été faite' : 'Dernière sauvegarde JSON il y a ' + sauvegardeAncienneJours + ' jours'),
        el('span', { class: 'type' }, 'Données')));
      aTraiter.appendChild(liste);
      c.appendChild(aTraiter);
    }

    const recents = [
      ...state.pages.filter((p) => !p.supprime).map((p) => ({ titre: p.titre, type: 'Page', date: p.dateModif, vue: 'pages-edition', id: p.id })),
      ...state.articles.filter((a) => !a.supprime).map((a) => ({ titre: a.titre, type: 'Article', date: a.dateModif, vue: 'articles-edition', id: a.id })),
      ...state.produits.filter((p) => !p.supprime).map((p) => ({ titre: p.nom, type: 'Produit', date: p.dateModif, vue: 'produits-edition', id: p.id })),
    ].sort((a, b) => (b.date || 0) - (a.date || 0)).slice(0, 6);

    const liste = el('ul', { class: 'liste-recents' });
    recents.forEach((r) => {
      liste.appendChild(el('li', {},
        el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA(r.vue, { id: r.id }); } }, r.titre),
        el('span', { class: 'type' }, r.type + ' · ' + formaterDate(r.date))));
    });

    const grille = el('div', { class: 'grille-widgets-tdb' });
    grille.appendChild(el('div', { class: 'carte' }, el('h2', {}, 'Derniers éléments modifiés'), liste));
    grille.appendChild(rendreWidgetBrouillonRapide());
    c.appendChild(grille);
  }

  // Widget "Brouillon rapide" façon WordPress : crée directement un article en brouillon sans quitter le tableau de bord.
  function rendreWidgetBrouillonRapide() {
    const champTitre = el('input', { type: 'text', placeholder: 'Titre' });
    const champContenu = el('textarea', { placeholder: "Qu'avez-vous en tête ?" });
    const enregistrer = () => {
      if (!champTitre.value.trim() && !champContenu.value.trim()) return;
      const article = {
        id: uid(), titre: champTitre.value.trim() || 'Sans titre',
        categorieId: state.categoriesArticles[0] ? state.categoriesArticles[0].id : null,
        auteur: '', contenu: champContenu.value, extrait: '', imageUrl: '', statut: 'brouillon', datePublication: '',
        metaTitre: '', metaDescription: '', supprime: false, dateSuppression: null, dateModif: Date.now(),
      };
      state.articles.push(article);
      marquerModifie();
      champTitre.value = '';
      champContenu.value = '';
      toast('✓ Brouillon enregistré');
      rafraichirContenu();
    };
    const bouton = el('button', { class: 'bouton-principal', onclick: enregistrer }, 'Enregistrer le brouillon');
    return el('div', { class: 'carte' },
      el('h2', {}, 'Brouillon rapide'),
      el('div', { class: 'champ' }, el('label', {}, 'Titre'), champTitre),
      el('div', { class: 'champ' }, el('label', {}, 'Contenu'), champContenu),
      bouton);
  }
  function carteStat(valeur, libelle) {
    return el('div', { class: 'carte-stat' }, el('div', { class: 'carte-stat__valeur' }, String(valeur)), el('div', { class: 'carte-stat__libelle' }, libelle));
  }

  // -------------------------------------------------- liste générique (pages/articles/produits)

  function rendreBarreOutils(c, { recherche, onRecherche, filtres }) {
    const barre = el('div', { class: 'barre-outils' });
    const champRecherche = el('input', { type: 'search', placeholder: 'Rechercher…', value: recherche || '' });
    champRecherche.addEventListener('input', () => onRecherche(champRecherche.value));
    barre.appendChild(champRecherche);
    if (filtres) filtres.forEach((f) => barre.appendChild(f));
    barre.appendChild(el('div', { class: 'barre-outils__spacer' }));
    c.appendChild(barre);
  }

  // -------------------------------------------------- sélection en masse (listes Pages/Articles/Produits, comme PrestaShop)

  function caseSelectionEntete(selection, ids) {
    const cb = el('input', { type: 'checkbox' });
    cb.checked = ids.length > 0 && ids.every((id) => selection.has(id));
    cb.addEventListener('change', () => { ids.forEach((id) => { if (cb.checked) selection.add(id); else selection.delete(id); }); rafraichirContenu(); });
    return el('th', { class: 'case-selection' }, cb);
  }
  function caseSelectionLigne(selection, id) {
    const cb = el('input', { type: 'checkbox' });
    cb.checked = selection.has(id);
    cb.addEventListener('change', () => { if (cb.checked) selection.add(id); else selection.delete(id); rafraichirContenu(); });
    return el('td', { class: 'case-selection' }, cb);
  }
  function rendreBarreSelection(c, selection, options) {
    if (!selection.size) return;
    const n = selection.size;
    const actions = options.actions || [{
      label: '🗑 Supprimer la sélection', classe: 'bouton-danger-plein',
      confirmation: 'Supprimer ' + n + ' élément(s) ? Cette action est irréversible.',
      onClick: options.onSupprimer,
    }];
    const boutons = actions.map((a) => el('button', { class: a.classe || 'bouton-secondaire', onclick: () => {
      if (a.confirmation && !window.confirm(a.confirmation)) return;
      a.onClick(Array.from(selection));
      selection.clear();
      marquerModifie();
      rafraichirContenu();
    } }, a.label));
    c.appendChild(el('div', { class: 'barre-selection' },
      el('span', {}, n + ' ' + (n > 1 ? (options.pluriel || 'éléments sélectionnés') : 'élément sélectionné')),
      el('div', { class: 'barre-selection__actions' }, ...boutons)));
  }

  // -------------------------------------------------- corbeille (soft-delete) : Pages/Articles/Produits, comme WordPress
  let vueCorbeille = { pages: false, articles: false, produits: false, evenements: false, portfolio: false };
  function rendreFiltreCorbeille(c, cle, nbActifs, nbCorbeille) {
    // Bascule entre "Tous" et "Corbeille" avec une sélection active : les deux vues attachent des
    // actions différentes (mettre à la corbeille vs. restaurer/supprimer définitivement) aux mêmes
    // id sélectionnés. Sans vider la sélection ici, "Supprimer définitivement" pourrait s'appliquer
    // à des éléments sélectionnés dans l'autre vue, qui n'ont jamais été mis à la corbeille.
    c.appendChild(el('div', { class: 'filtre-corbeille' },
      el('button', { class: vueCorbeille[cle] ? '' : 'actif', onclick: () => { vueCorbeille[cle] = false; selectionStock[cle].clear(); rafraichirContenu(); } }, 'Tous (' + nbActifs + ')'),
      el('button', { class: vueCorbeille[cle] ? 'actif' : '', onclick: () => { vueCorbeille[cle] = true; selectionStock[cle].clear(); rafraichirContenu(); } }, '🗑 Corbeille (' + nbCorbeille + ')')));
  }

  // -------------------------------------------------- PAGES

  let rechercheStock = { pages: '', articles: '', produits: '', commandes: '', clients: '', evenements: '', messages: '', portfolio: '', promotions: '' };
  let selectionStock = { pages: new Set(), articles: new Set(), produits: new Set(), evenements: new Set(), portfolio: new Set() };

  function rendreListePages(c) {
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, 'Pages'),
      el('button', { class: 'bouton-principal', onclick: () => creerPage() }, '+ Ajouter une page')));

    const filtreCategorie = el('select', {},
      el('option', { value: '' }, 'Toutes les catégories'),
      ...state.categoriesPages.map((cat) => el('option', { value: cat.id }, cat.nom)));
    filtreCategorie.addEventListener('change', () => { filtreCategoriePage = filtreCategorie.value; rafraichirContenu(); });
    filtreCategorie.value = filtreCategoriePage || '';

    const enCorbeille = vueCorbeille.pages;
    rendreFiltreCorbeille(c, 'pages', state.pages.filter((p) => !p.supprime).length, state.pages.filter((p) => p.supprime).length);
    rendreBarreOutils(c, { recherche: rechercheStock.pages, onRecherche: (v) => { rechercheStock.pages = v; rafraichirContenu(); }, filtres: [filtreCategorie] });

    const q = rechercheStock.pages.toLowerCase();
    const items = state.pages.filter((p) => !!p.supprime === enCorbeille && (!q || p.titre.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q)) && (!filtreCategoriePage || p.categorieId === filtreCategoriePage));

    rendreBarreSelection(c, selectionStock.pages, enCorbeille ? {
      pluriel: 'pages sélectionnées',
      actions: [
        { label: '↩ Restaurer', onClick: (ids) => { state.pages.forEach((p) => { if (ids.includes(p.id)) { p.supprime = false; p.dateSuppression = null; } }); } },
        { label: '🗑 Supprimer définitivement', classe: 'bouton-danger-plein', confirmation: 'Supprimer définitivement cette sélection ? Cette action est irréversible.', onClick: (ids) => { state.pages = state.pages.filter((p) => !ids.includes(p.id)); } },
      ],
    } : {
      pluriel: 'pages sélectionnées',
      actions: [{ label: '🗑 Mettre à la corbeille', classe: 'bouton-danger-plein', onClick: (ids) => { state.pages.forEach((p) => { if (ids.includes(p.id)) { p.supprime = true; p.dateSuppression = Date.now(); } }); } }],
    });

    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, enCorbeille ? 'La corbeille est vide.' : 'Aucune page pour le moment.')); c.appendChild(tableCarte); return; }

    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, caseSelectionEntete(selectionStock.pages, items.map((p) => p.id)), el('th', {}, 'Titre'), el('th', {}, 'Catégorie'), el('th', {}, 'Type'), el('th', {}, 'URL'), el('th', {}, 'Statut'), el('th', {}, 'Modifiée'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((p) => {
      const cat = state.categoriesPages.find((cc) => cc.id === p.categorieId);
      corps.appendChild(el('tr', {},
        caseSelectionLigne(selectionStock.pages, p.id),
        el('td', {}, enCorbeille ? p.titre : el('a', { class: 'titre-lien', href: '#', onclick: (e) => { e.preventDefault(); allerA('pages-edition', { id: p.id }); } }, p.titre)),
        el('td', {}, cat ? cat.nom : '—'),
        el('td', {}, p.type === 'vente' ? el('span', { class: 'badge type-vente' }, 'Page de vente') : 'Standard'),
        el('td', {}, p.slug),
        el('td', {}, el('span', { class: 'badge ' + p.statut }, p.statut === 'publie' ? 'Publiée' : 'Brouillon')),
        el('td', {}, formaterDate(p.dateModif)),
        el('td', {}, enCorbeille ? el('div', { class: 'actions-ligne' },
          el('button', { onclick: () => restaurerPage(p.id) }, 'Restaurer'),
          el('button', { class: 'suppr', onclick: () => supprimerPageDefinitivement(p.id) }, 'Supprimer définitivement')
        ) : el('div', { class: 'actions-ligne' },
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('pages-edition', { id: p.id }); } }, 'Modifier'),
          el('button', { class: 'suppr', onclick: () => supprimerPage(p.id) }, 'Supprimer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  let filtreCategoriePage = '';

  function creerPage() {
    // Le slug doit rester unique (il sert d'adresse publique, ?page=<slug>) : deux pages créées
    // sans être renommées entre-temps ne doivent pas se retrouver sur la même adresse.
    let slug = '/nouvelle-page';
    let compteur = 2;
    while (state.pages.some((p) => p.slug === slug)) { slug = '/nouvelle-page-' + compteur; compteur += 1; }
    const page = { id: uid(), titre: 'Nouvelle page', slug, type: 'standard', statut: 'brouillon', contenu: '', metaTitre: '', metaDescription: '', ctaTexte: '', ctaLien: '', categorieId: state.categoriesPages[0] ? state.categoriesPages[0].id : null, supprime: false, dateSuppression: null, dateModif: Date.now(), traductions: {} };
    state.pages.push(page);
    marquerModifie();
    allerA('pages-edition', { id: page.id });
  }
  function supprimerPage(id) {
    if (!window.confirm('Mettre cette page à la corbeille ?')) return;
    const page = state.pages.find((p) => p.id === id);
    if (page) { page.supprime = true; page.dateSuppression = Date.now(); }
    marquerModifie();
    rafraichirContenu();
  }
  function restaurerPage(id) {
    const page = state.pages.find((p) => p.id === id);
    if (page) { page.supprime = false; page.dateSuppression = null; }
    marquerModifie();
    rafraichirContenu();
  }
  function supprimerPageDefinitivement(id) {
    if (!window.confirm('Supprimer définitivement cette page ? Cette action est irréversible.')) return;
    state.pages = state.pages.filter((p) => p.id !== id);
    marquerModifie();
    rafraichirContenu();
  }

  let ongletEditionActif = 'contenu';
  let apercuEnDirectVisible = false;

  function rendreEditionPage(c) {
    const page = state.pages.find((p) => p.id === state.edition.id);
    if (!page) { allerA('pages'); return; }
    const maj = () => { page.dateModif = Date.now(); marquerModifie(); };

    c.appendChild(el('div', { class: 'fil-ariane' }, el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('pages'); } }, 'Pages'), ' / ' + page.titre));
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, page.titre || 'Sans titre'),
      el('div', {},
        el('button', { class: 'bouton-secondaire', style: { marginRight: '8px' }, onclick: () => { apercuEnDirectVisible = !apercuEnDirectVisible; rafraichirContenu(); } }, (apercuEnDirectVisible ? '✕ Fermer' : '👁 Aperçu en direct')),
        el('a', { class: 'bouton-secondaire', href: lienApercuPage(page), target: '_blank', rel: 'noopener', style: { marginRight: '8px' } }, '↗ Nouvel onglet'),
        el('button', { class: 'bouton-principal', onclick: () => {
          flusherSauvegarde();
          toast('✓ Page enregistrée');
          const ifr = document.getElementById('apercu-direct-iframe');
          if (ifr) ifr.src = ifr.src;
        } }, 'Enregistrer'))));

    if (apercuEnDirectVisible) {
      c.appendChild(el('div', { class: 'apercu-direct' },
        el('div', { class: 'apercu-direct__barre' },
          el('span', {}, '👁 Aperçu en direct — ' + lienApercuPage(page)),
          el('button', { class: 'bouton-secondaire', onclick: () => { const ifr = document.getElementById('apercu-direct-iframe'); if (ifr) ifr.src = ifr.src; } }, '⟳ Actualiser')),
        el('iframe', { id: 'apercu-direct-iframe', src: lienApercuPage(page), title: 'Aperçu en direct du site' })));
    }

    const mise = el('div', { class: 'mise-en-page-edition' });
    const onglets = ['contenu', 'seo'];
    if (state.reglages.langueSecondaire) onglets.push('traduction');
    const libellesOnglets = { contenu: 'Contenu', seo: 'Référencement (SEO)', traduction: 'Traduction' };
    const ongletsDiv = el('div', { class: 'onglets-form' });
    onglets.forEach((o) => ongletsDiv.appendChild(el('button', { class: ongletEditionActif === o ? 'actif' : '', onclick: () => { ongletEditionActif = o; rafraichirContenu(); } }, libellesOnglets[o])));

    const panneau = el('div', { class: 'panneau-form' });
    if (ongletEditionActif === 'contenu') {
      panneau.appendChild(champTexte('Titre', page.titre, (v) => { page.titre = v; maj(); }));
      panneau.appendChild(champTexte('URL (slug)', page.slug, (v) => { page.slug = v; maj(); }));
      panneau.appendChild(champRiche('Contenu', page.contenu, (v) => { page.contenu = v; maj(); }));
      if (page.type === 'vente') {
        panneau.appendChild(el('div', { class: 'champ-inline' },
          champTexte("Texte du bouton d'appel à l'action", page.ctaTexte, (v) => { page.ctaTexte = v; maj(); }),
          champTexte("Lien de l'appel à l'action", page.ctaLien, (v) => { page.ctaLien = v; maj(); })));
      }
    } else if (ongletEditionActif === 'seo') {
      rendreOngletSEO(panneau, {
        titre: page.titre, url: page.slug, metaTitre: page.metaTitre, metaDescription: page.metaDescription,
        onMetaTitre: (v) => { page.metaTitre = v; maj(); }, onMetaDescription: (v) => { page.metaDescription = v; maj(); },
      });
    } else {
      rendreOngletTraduction(panneau, page, ['titre', 'contenu'], maj);
    }
    mise.appendChild(el('div', {}, ongletsDiv, panneau));

    const lateral = el('div', {});
    const widgetPublication = el('div', { class: 'widget-lateral' },
      el('h3', {}, 'Publication'),
      champSelect('Statut', [{ valeur: 'brouillon', label: 'Brouillon' }, { valeur: 'publie', label: 'Publiée' }], page.statut, (v) => { page.statut = v; maj(); rafraichirContenu(); }),
      champSelect('Type de page', [{ valeur: 'standard', label: 'Standard' }, { valeur: 'vente', label: 'Page de vente' }], page.type, (v) => { page.type = v; maj(); rafraichirContenu(); }));
    lateral.appendChild(widgetPublication);

    const widgetCat = el('div', { class: 'widget-lateral' }, el('h3', {}, 'Catégorie'));
    widgetCat.appendChild(champSelect('', state.categoriesPages.map((cat) => ({ valeur: cat.id, label: cat.nom })), page.categorieId, (v) => { page.categorieId = v; maj(); }));
    widgetCat.appendChild(gestionCategoriesWidget(state.categoriesPages, (nom) => {
      const cat = { id: uid(), nom };
      state.categoriesPages.push(cat);
      page.categorieId = cat.id;
      maj();
      rafraichirContenu();
    }));
    lateral.appendChild(widgetCat);
    mise.appendChild(lateral);
    c.appendChild(mise);
  }

  // -------------------------------------------------- ARTICLES

  function rendreListeArticles(c) {
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, 'Articles'),
      el('button', { class: 'bouton-principal', onclick: () => creerArticle() }, '+ Ajouter un article')));

    const filtreCategorie = el('select', {},
      el('option', { value: '' }, 'Toutes les catégories'),
      ...state.categoriesArticles.map((cat) => el('option', { value: cat.id }, cat.nom)));
    filtreCategorie.addEventListener('change', () => { filtreCategorieArticle = filtreCategorie.value; rafraichirContenu(); });
    filtreCategorie.value = filtreCategorieArticle || '';

    const enCorbeille = vueCorbeille.articles;
    rendreFiltreCorbeille(c, 'articles', state.articles.filter((a) => !a.supprime).length, state.articles.filter((a) => a.supprime).length);
    rendreBarreOutils(c, { recherche: rechercheStock.articles, onRecherche: (v) => { rechercheStock.articles = v; rafraichirContenu(); }, filtres: [filtreCategorie] });

    const q = rechercheStock.articles.toLowerCase();
    const items = state.articles.filter((a) => !!a.supprime === enCorbeille && (!q || a.titre.toLowerCase().includes(q)) && (!filtreCategorieArticle || a.categorieId === filtreCategorieArticle));

    rendreBarreSelection(c, selectionStock.articles, enCorbeille ? {
      pluriel: 'articles sélectionnés',
      actions: [
        { label: '↩ Restaurer', onClick: (ids) => { state.articles.forEach((a) => { if (ids.includes(a.id)) { a.supprime = false; a.dateSuppression = null; } }); } },
        { label: '🗑 Supprimer définitivement', classe: 'bouton-danger-plein', confirmation: 'Supprimer définitivement cette sélection ? Cette action est irréversible.', onClick: (ids) => { state.articles = state.articles.filter((a) => !ids.includes(a.id)); } },
      ],
    } : {
      pluriel: 'articles sélectionnés',
      actions: [{ label: '🗑 Mettre à la corbeille', classe: 'bouton-danger-plein', onClick: (ids) => { state.articles.forEach((a) => { if (ids.includes(a.id)) { a.supprime = true; a.dateSuppression = Date.now(); } }); } }],
    });

    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, enCorbeille ? 'La corbeille est vide.' : 'Aucun article pour le moment.')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, caseSelectionEntete(selectionStock.articles, items.map((a) => a.id)), el('th', {}, 'Titre'), el('th', {}, 'Catégorie'), el('th', {}, 'Auteur'), el('th', {}, 'Statut'), el('th', {}, 'Modifié'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((a) => {
      const cat = state.categoriesArticles.find((cc) => cc.id === a.categorieId);
      corps.appendChild(el('tr', {},
        caseSelectionLigne(selectionStock.articles, a.id),
        el('td', {}, enCorbeille ? a.titre : el('a', { class: 'titre-lien', href: '#', onclick: (e) => { e.preventDefault(); allerA('articles-edition', { id: a.id }); } }, a.titre)),
        el('td', {}, cat ? cat.nom : '—'),
        el('td', {}, a.auteur || '—'),
        el('td', {}, el('span', { class: 'badge ' + a.statut }, a.statut === 'publie' ? 'Publié' : 'Brouillon')),
        el('td', {}, formaterDate(a.dateModif)),
        el('td', {}, enCorbeille ? el('div', { class: 'actions-ligne' },
          el('button', { onclick: () => restaurerArticle(a.id) }, 'Restaurer'),
          el('button', { class: 'suppr', onclick: () => supprimerArticleDefinitivement(a.id) }, 'Supprimer définitivement')
        ) : el('div', { class: 'actions-ligne' },
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('articles-edition', { id: a.id }); } }, 'Modifier'),
          el('button', { class: 'suppr', onclick: () => supprimerArticle(a.id) }, 'Supprimer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }
  let filtreCategorieArticle = '';

  function creerArticle() {
    const article = { id: uid(), titre: 'Nouvel article', categorieId: state.categoriesArticles[0] ? state.categoriesArticles[0].id : null, auteur: '', contenu: '', extrait: '', imageUrl: '', statut: 'brouillon', datePublication: '', metaTitre: '', metaDescription: '', supprime: false, dateSuppression: null, dateModif: Date.now(), traductions: {} };
    state.articles.push(article);
    marquerModifie();
    allerA('articles-edition', { id: article.id });
  }
  function supprimerArticle(id) {
    if (!window.confirm('Mettre cet article à la corbeille ?')) return;
    const article = state.articles.find((a) => a.id === id);
    if (article) { article.supprime = true; article.dateSuppression = Date.now(); }
    marquerModifie();
    rafraichirContenu();
  }
  function restaurerArticle(id) {
    const article = state.articles.find((a) => a.id === id);
    if (article) { article.supprime = false; article.dateSuppression = null; }
    marquerModifie();
    rafraichirContenu();
  }
  function supprimerArticleDefinitivement(id) {
    if (!window.confirm('Supprimer définitivement cet article ? Cette action est irréversible.')) return;
    state.articles = state.articles.filter((a) => a.id !== id);
    marquerModifie();
    rafraichirContenu();
  }

  let ongletArticleActif = 'contenu';

  function rendreEditionArticle(c) {
    const article = state.articles.find((a) => a.id === state.edition.id);
    if (!article) { allerA('articles'); return; }
    const maj = () => { article.dateModif = Date.now(); marquerModifie(); };

    c.appendChild(el('div', { class: 'fil-ariane' }, el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('articles'); } }, 'Articles'), ' / ' + article.titre));
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, article.titre || 'Sans titre'),
      el('button', { class: 'bouton-principal', onclick: () => { flusherSauvegarde(); toast('✓ Article enregistré'); } }, 'Enregistrer')));

    const mise = el('div', { class: 'mise-en-page-edition' });
    const onglets = ['contenu', 'seo'];
    if (state.reglages.langueSecondaire) onglets.push('traduction');
    const libellesOnglets = { contenu: 'Contenu', seo: 'Référencement (SEO)', traduction: 'Traduction' };
    const ongletsDiv = el('div', { class: 'onglets-form' });
    onglets.forEach((o) => ongletsDiv.appendChild(el('button', { class: ongletArticleActif === o ? 'actif' : '', onclick: () => { ongletArticleActif = o; rafraichirContenu(); } }, libellesOnglets[o])));

    const panneau = el('div', { class: 'panneau-form' });
    if (ongletArticleActif === 'contenu') {
      panneau.appendChild(champTexte('Titre', article.titre, (v) => { article.titre = v; maj(); }));
      panneau.appendChild(champTexte('Résumé / extrait', article.extrait, (v) => { article.extrait = v; maj(); }));
      panneau.appendChild(champRiche('Contenu', article.contenu, (v) => { article.contenu = v; maj(); }));
      panneau.appendChild(champImageAvecBibliotheque("Adresse de l'image à la une", article.imageUrl, (v) => { article.imageUrl = v; maj(); }));
    } else if (ongletArticleActif === 'seo') {
      rendreOngletSEO(panneau, {
        titre: article.titre, url: '/articles/' + slugify(article.titre), metaTitre: article.metaTitre, metaDescription: article.metaDescription,
        onMetaTitre: (v) => { article.metaTitre = v; maj(); }, onMetaDescription: (v) => { article.metaDescription = v; maj(); },
      });
    } else {
      rendreOngletTraduction(panneau, article, ['titre', 'extrait', 'contenu'], maj);
    }
    mise.appendChild(el('div', {}, ongletsDiv, panneau));

    const lateral = el('div', {});
    lateral.appendChild(el('div', { class: 'widget-lateral' },
      el('h3', {}, 'Publication'),
      champSelect('Statut', [{ valeur: 'brouillon', label: 'Brouillon' }, { valeur: 'publie', label: 'Publié' }], article.statut, (v) => { article.statut = v; maj(); rafraichirContenu(); }),
      champTexte('Date de publication', article.datePublication, (v) => { article.datePublication = v; maj(); }, 'date'),
      champTexte('Auteur', article.auteur, (v) => { article.auteur = v; maj(); })));

    const widgetCat = el('div', { class: 'widget-lateral' }, el('h3', {}, 'Catégorie'));
    widgetCat.appendChild(champSelect('', state.categoriesArticles.map((cat) => ({ valeur: cat.id, label: cat.nom })), article.categorieId, (v) => { article.categorieId = v; maj(); }));
    widgetCat.appendChild(gestionCategoriesWidget(state.categoriesArticles, (nom) => {
      const cat = { id: uid(), nom };
      state.categoriesArticles.push(cat);
      article.categorieId = cat.id;
      maj();
      rafraichirContenu();
    }));
    lateral.appendChild(widgetCat);
    mise.appendChild(lateral);
    c.appendChild(mise);
  }

  function gestionCategoriesWidget(liste, onAjouter) {
    const conteneur = el('div', {});
    const champ = el('input', { type: 'text', placeholder: 'Nouvelle catégorie…' });
    const bouton = el('button', { class: 'bouton-secondaire' }, 'Ajouter');
    const ajouter = () => { if (champ.value.trim()) { onAjouter(champ.value.trim()); champ.value = ''; } };
    bouton.addEventListener('click', ajouter);
    champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } });
    conteneur.appendChild(el('div', { class: 'ajout-categorie', style: { marginTop: '10px' } }, champ, bouton));
    return conteneur;
  }

  // -------------------------------------------------- ÉVÉNEMENTS

  function rendreListeEvenements(c) {
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, 'Événements'),
      el('button', { class: 'bouton-principal', onclick: () => creerEvenement() }, '+ Ajouter un événement')));

    const enCorbeille = vueCorbeille.evenements;
    rendreFiltreCorbeille(c, 'evenements', state.evenements.filter((e) => !e.supprime).length, state.evenements.filter((e) => e.supprime).length);
    rendreBarreOutils(c, { recherche: rechercheStock.evenements, onRecherche: (v) => { rechercheStock.evenements = v; rafraichirContenu(); } });

    const q = rechercheStock.evenements.toLowerCase();
    const items = state.evenements
      .filter((e) => !!e.supprime === enCorbeille && (!q || e.titre.toLowerCase().includes(q) || (e.lieu || '').toLowerCase().includes(q)))
      .sort((a, b) => (a.dateEvenement || '').localeCompare(b.dateEvenement || ''));

    rendreBarreSelection(c, selectionStock.evenements, enCorbeille ? {
      pluriel: 'événements sélectionnés',
      actions: [
        { label: '↩ Restaurer', onClick: (ids) => { state.evenements.forEach((e) => { if (ids.includes(e.id)) { e.supprime = false; e.dateSuppression = null; } }); } },
        { label: '🗑 Supprimer définitivement', classe: 'bouton-danger-plein', confirmation: 'Supprimer définitivement cette sélection ? Cette action est irréversible.', onClick: (ids) => { state.evenements = state.evenements.filter((e) => !ids.includes(e.id)); } },
      ],
    } : {
      pluriel: 'événements sélectionnés',
      actions: [{ label: '🗑 Mettre à la corbeille', classe: 'bouton-danger-plein', onClick: (ids) => { state.evenements.forEach((e) => { if (ids.includes(e.id)) { e.supprime = true; e.dateSuppression = Date.now(); } }); } }],
    });

    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, enCorbeille ? 'La corbeille est vide.' : 'Aucun événement pour le moment.')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, caseSelectionEntete(selectionStock.evenements, items.map((e) => e.id)), el('th', {}, 'Titre'), el('th', {}, 'Date'), el('th', {}, 'Lieu'), el('th', {}, 'Statut'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((e) => {
      corps.appendChild(el('tr', {},
        caseSelectionLigne(selectionStock.evenements, e.id),
        el('td', {}, enCorbeille ? e.titre : el('a', { class: 'titre-lien', href: '#', onclick: (ev) => { ev.preventDefault(); allerA('evenements-edition', { id: e.id }); } }, e.titre)),
        el('td', {}, formaterDateCourte(e.dateEvenement) + (e.heure ? ' · ' + e.heure : '')),
        el('td', {}, e.lieu || '—'),
        el('td', {}, el('span', { class: 'badge ' + e.statut }, e.statut === 'publie' ? 'Publié' : 'Brouillon')),
        el('td', {}, enCorbeille ? el('div', { class: 'actions-ligne' },
          el('button', { onclick: () => restaurerEvenement(e.id) }, 'Restaurer'),
          el('button', { class: 'suppr', onclick: () => supprimerEvenementDefinitivement(e.id) }, 'Supprimer définitivement')
        ) : el('div', { class: 'actions-ligne' },
          el('a', { href: '#', onclick: (ev) => { ev.preventDefault(); allerA('evenements-edition', { id: e.id }); } }, 'Modifier'),
          el('button', { class: 'suppr', onclick: () => supprimerEvenement(e.id) }, 'Supprimer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  function formaterDateCourte(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function creerEvenement() {
    const evenement = { id: uid(), titre: 'Nouvel événement', dateEvenement: new Date().toISOString().slice(0, 10), heure: '', lieu: '', description: '', statut: 'brouillon', supprime: false, dateSuppression: null, dateModif: Date.now() };
    state.evenements.push(evenement);
    marquerModifie();
    allerA('evenements-edition', { id: evenement.id });
  }
  function supprimerEvenement(id) {
    if (!window.confirm('Mettre cet événement à la corbeille ?')) return;
    const evenement = state.evenements.find((e) => e.id === id);
    if (evenement) { evenement.supprime = true; evenement.dateSuppression = Date.now(); }
    marquerModifie();
    rafraichirContenu();
  }
  function restaurerEvenement(id) {
    const evenement = state.evenements.find((e) => e.id === id);
    if (evenement) { evenement.supprime = false; evenement.dateSuppression = null; }
    marquerModifie();
    rafraichirContenu();
  }
  function supprimerEvenementDefinitivement(id) {
    if (!window.confirm('Supprimer définitivement cet événement ? Cette action est irréversible.')) return;
    state.evenements = state.evenements.filter((e) => e.id !== id);
    marquerModifie();
    rafraichirContenu();
  }

  function rendreEditionEvenement(c) {
    const evenement = state.evenements.find((e) => e.id === state.edition.id);
    if (!evenement) { allerA('evenements'); return; }
    const maj = () => { evenement.dateModif = Date.now(); marquerModifie(); };

    c.appendChild(el('div', { class: 'fil-ariane' }, el('a', { href: '#', onclick: (ev) => { ev.preventDefault(); allerA('evenements'); } }, 'Événements'), ' / ' + evenement.titre));
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, evenement.titre || 'Sans titre'),
      el('button', { class: 'bouton-principal', onclick: () => { flusherSauvegarde(); toast('✓ Événement enregistré'); } }, 'Enregistrer')));

    const mise = el('div', { class: 'mise-en-page-edition' });
    const panneau = el('div', { class: 'panneau-form' },
      champTexte('Titre', evenement.titre, (v) => { evenement.titre = v; maj(); }),
      el('div', { class: 'champ-inline' },
        champTexte('Date', evenement.dateEvenement, (v) => { evenement.dateEvenement = v; maj(); }, 'date'),
        champTexte('Heure (optionnel)', evenement.heure, (v) => { evenement.heure = v; maj(); }, 'time')),
      champTexte('Lieu', evenement.lieu, (v) => { evenement.lieu = v; maj(); }),
      champTextarea('Description', evenement.description, (v) => { evenement.description = v; maj(); }, true));
    mise.appendChild(el('div', {}, el('div', { class: 'onglets-form' }, el('button', { class: 'actif' }, 'Détail')), panneau));

    const lateral = el('div', {},
      el('div', { class: 'widget-lateral' },
        el('h3', {}, 'Publication'),
        champSelect('Statut', [{ valeur: 'brouillon', label: 'Brouillon' }, { valeur: 'publie', label: 'Publié' }], evenement.statut, (v) => { evenement.statut = v; maj(); rafraichirContenu(); })));
    mise.appendChild(lateral);
    c.appendChild(mise);
  }

  // -------------------------------------------------- PORTFOLIO (réalisations, projets — galerie avec lightbox sur le site public)

  function rendreListePortfolio(c) {
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, 'Portfolio'),
      el('button', { class: 'bouton-principal', onclick: () => creerProjet() }, '+ Ajouter un projet')));

    const enCorbeille = vueCorbeille.portfolio;
    rendreFiltreCorbeille(c, 'portfolio', state.portfolio.filter((p) => !p.supprime).length, state.portfolio.filter((p) => p.supprime).length);
    rendreBarreOutils(c, { recherche: rechercheStock.portfolio, onRecherche: (v) => { rechercheStock.portfolio = v; rafraichirContenu(); } });

    const q = rechercheStock.portfolio.toLowerCase();
    const items = state.portfolio.filter((p) => !!p.supprime === enCorbeille && (!q || p.titre.toLowerCase().includes(q)));

    rendreBarreSelection(c, selectionStock.portfolio, enCorbeille ? {
      pluriel: 'projets sélectionnés',
      actions: [
        { label: '↩ Restaurer', onClick: (ids) => { state.portfolio.forEach((p) => { if (ids.includes(p.id)) { p.supprime = false; p.dateSuppression = null; } }); } },
        { label: '🗑 Supprimer définitivement', classe: 'bouton-danger-plein', confirmation: 'Supprimer définitivement cette sélection ? Cette action est irréversible.', onClick: (ids) => { state.portfolio = state.portfolio.filter((p) => !ids.includes(p.id)); } },
      ],
    } : {
      pluriel: 'projets sélectionnés',
      actions: [{ label: '🗑 Mettre à la corbeille', classe: 'bouton-danger-plein', onClick: (ids) => { state.portfolio.forEach((p) => { if (ids.includes(p.id)) { p.supprime = true; p.dateSuppression = Date.now(); } }); } }],
    });

    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, enCorbeille ? 'La corbeille est vide.' : 'Aucun projet pour le moment.')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, caseSelectionEntete(selectionStock.portfolio, items.map((p) => p.id)), el('th', {}, ''), el('th', {}, 'Titre'), el('th', {}, 'Images'), el('th', {}, 'Statut'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((p) => {
      corps.appendChild(el('tr', {},
        caseSelectionLigne(selectionStock.portfolio, p.id),
        el('td', {}, p.couverture ? el('img', { class: 'vignette-produit', src: p.couverture, alt: '' }) : el('div', { class: 'vignette-produit' })),
        el('td', {}, enCorbeille ? p.titre : el('a', { class: 'titre-lien', href: '#', onclick: (e) => { e.preventDefault(); allerA('portfolio-edition', { id: p.id }); } }, p.titre)),
        el('td', {}, String(p.images.length)),
        el('td', {}, el('span', { class: 'badge ' + p.statut }, p.statut === 'publie' ? 'Publié' : 'Brouillon')),
        el('td', {}, enCorbeille ? el('div', { class: 'actions-ligne' },
          el('button', { onclick: () => restaurerProjet(p.id) }, 'Restaurer'),
          el('button', { class: 'suppr', onclick: () => supprimerProjetDefinitivement(p.id) }, 'Supprimer définitivement')
        ) : el('div', { class: 'actions-ligne' },
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('portfolio-edition', { id: p.id }); } }, 'Modifier'),
          el('button', { class: 'suppr', onclick: () => supprimerProjet(p.id) }, 'Supprimer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  function creerProjet() {
    const projet = { id: uid(), titre: 'Nouveau projet', couverture: '', images: [], description: '', lien: '', statut: 'brouillon', supprime: false, dateSuppression: null, dateModif: Date.now() };
    state.portfolio.push(projet);
    marquerModifie();
    allerA('portfolio-edition', { id: projet.id });
  }
  function supprimerProjet(id) {
    if (!window.confirm('Mettre ce projet à la corbeille ?')) return;
    const projet = state.portfolio.find((p) => p.id === id);
    if (projet) { projet.supprime = true; projet.dateSuppression = Date.now(); }
    marquerModifie();
    rafraichirContenu();
  }
  function restaurerProjet(id) {
    const projet = state.portfolio.find((p) => p.id === id);
    if (projet) { projet.supprime = false; projet.dateSuppression = null; }
    marquerModifie();
    rafraichirContenu();
  }
  function supprimerProjetDefinitivement(id) {
    if (!window.confirm('Supprimer définitivement ce projet ? Cette action est irréversible.')) return;
    state.portfolio = state.portfolio.filter((p) => p.id !== id);
    marquerModifie();
    rafraichirContenu();
  }

  function rendreEditionProjet(c) {
    const projet = state.portfolio.find((p) => p.id === state.edition.id);
    if (!projet) { allerA('portfolio'); return; }
    const maj = () => { projet.dateModif = Date.now(); marquerModifie(); };

    c.appendChild(el('div', { class: 'fil-ariane' }, el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('portfolio'); } }, 'Portfolio'), ' / ' + projet.titre));
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, projet.titre || 'Sans titre'),
      el('button', { class: 'bouton-principal', onclick: () => { flusherSauvegarde(); toast('✓ Projet enregistré'); } }, 'Enregistrer')));

    const mise = el('div', { class: 'mise-en-page-edition' });
    const panneau = el('div', { class: 'panneau-form' },
      champTexte('Titre', projet.titre, (v) => { projet.titre = v; maj(); }),
      champImageAvecBibliotheque('Image de couverture', projet.couverture, (v) => { projet.couverture = v; maj(); }),
      el('div', { class: 'champ' }, el('label', {}, 'Galerie du projet'), rendreBlocImages(projet.images, maj)),
      champTextarea('Description', projet.description, (v) => { projet.description = v; maj(); }, true),
      champTexte('Lien externe (optionnel)', projet.lien, (v) => { projet.lien = v; maj(); }));
    mise.appendChild(el('div', {}, el('div', { class: 'onglets-form' }, el('button', { class: 'actif' }, 'Détail')), panneau));

    const lateral = el('div', {},
      el('div', { class: 'widget-lateral' },
        el('h3', {}, 'Publication'),
        champSelect('Statut', [{ valeur: 'brouillon', label: 'Brouillon' }, { valeur: 'publie', label: 'Publié' }], projet.statut, (v) => { projet.statut = v; maj(); rafraichirContenu(); })));
    mise.appendChild(lateral);
    c.appendChild(mise);
  }

  // -------------------------------------------------- MÉDIAS

  const TAILLE_MAX_MEDIA = 1.5 * 1024 * 1024; // 1,5 Mo par fichier : tout est stocké en base64 dans le même localStorage que le reste des données.

  function formaterTaille(octets) {
    if (octets < 1024) return octets + ' o';
    if (octets < 1024 * 1024) return (octets / 1024).toFixed(0) + ' Ko';
    return (octets / (1024 * 1024)).toFixed(1) + ' Mo';
  }

  function rendreMedias(c) {
    c.appendChild(el('div', { class: 'entete-vue' }, el('h1', {}, 'Médias')));

    const champFichier = el('input', { type: 'file', accept: 'image/*,application/pdf', multiple: true, style: { display: 'none' } });
    champFichier.addEventListener('change', () => {
      Array.from(champFichier.files).forEach((fichier) => {
        if (fichier.size > TAILLE_MAX_MEDIA) { toast('✗ « ' + fichier.name + ' » dépasse 1,5 Mo, ignoré'); return; }
        const lecteur = new FileReader();
        lecteur.onload = () => {
          state.medias.push({ id: uid(), nom: fichier.name, taille: fichier.size, dataUrl: lecteur.result, dateAjout: Date.now() });
          marquerModifie();
          rafraichirContenu();
        };
        lecteur.readAsDataURL(fichier);
      });
      champFichier.value = '';
    });
    const boutonAjouter = el('button', { class: 'bouton-principal', onclick: () => champFichier.click() }, '+ Ajouter des médias');
    c.appendChild(el('div', { class: 'barre-outils' }, boutonAjouter, champFichier));
    c.appendChild(champAide('Images et PDF stockés directement dans ce navigateur (comme le reste des données du backoffice). 1,5 Mo max par fichier. Un PDF se colle comme lien (ex. via « Insérer un lien » dans l’éditeur, ou un lien du menu/pied de page) pour créer un document téléchargeable.'));

    if (!state.medias.length) {
      c.appendChild(el('div', { class: 'vide-liste' }, 'Aucun média pour le moment. Ajoutez votre première image ou PDF.'));
      return;
    }

    const grille = el('div', { class: 'grille-medias' });
    state.medias.slice().sort((a, b) => b.dateAjout - a.dateAjout).forEach((m) => {
      const boutonCopier = el('button', { class: 'bouton-secondaire', onclick: async () => {
        try { await navigator.clipboard.writeText(m.dataUrl); toast('✓ Adresse copiée'); }
        catch (e) { toast('✗ Copie impossible sur ce navigateur'); }
      } }, '📋 Copier l’URL');
      const boutonSupprimer = el('button', { class: 'bouton-secondaire bouton-danger', onclick: () => {
        if (!window.confirm('Supprimer ce média ?')) return;
        state.medias = state.medias.filter((mm) => mm.id !== m.id);
        marquerModifie();
        rafraichirContenu();
      } }, 'Supprimer');
      grille.appendChild(el('div', { class: 'carte-media' },
        estImageMedia(m) ? el('img', { src: m.dataUrl, alt: m.nom }) : el('div', { class: 'carte-media__fichier' }, '📄 PDF'),
        el('div', { class: 'carte-media__info' },
          el('div', { class: 'carte-media__nom', title: m.nom }, m.nom),
          el('div', { class: 'carte-media__taille' }, formaterTaille(m.taille))),
        el('div', { class: 'carte-media__actions' }, boutonCopier, boutonSupprimer)));
    });
    c.appendChild(grille);
  }

  // Sélecteur de média en modale : réutilisé partout où un champ image peut piocher dans la bibliothèque plutôt que coller une URL à la main.
  function estImageMedia(m) { return m.dataUrl.startsWith('data:image'); }

  function ouvrirSelecteurMedia(onChoisir) {
    const imagesDisponibles = state.medias.filter(estImageMedia);
    if (!imagesDisponibles.length) { toast('Aucune image — ajoutez-en depuis « Médias »'); return; }
    const fermer = () => fond.remove();
    const grille = el('div', { class: 'grille-medias' });
    imagesDisponibles.slice().sort((a, b) => b.dateAjout - a.dateAjout).forEach((m) => {
      grille.appendChild(el('div', { class: 'carte-media carte-media--selectionnable', onclick: () => { onChoisir(m.dataUrl); fermer(); } },
        el('img', { src: m.dataUrl, alt: m.nom }),
        el('div', { class: 'carte-media__info' }, el('div', { class: 'carte-media__nom', title: m.nom }, m.nom))));
    });
    const modale = el('div', { class: 'modale' },
      el('div', { class: 'modale__entete' }, el('h2', {}, 'Choisir un média'), el('button', { class: 'modale__fermer', onclick: fermer }, '✕')),
      el('div', { class: 'modale__corps' }, grille));
    const fond = el('div', { class: 'modale-fond' }, modale);
    fond.addEventListener('click', (e) => { if (e.target === fond) fermer(); });
    document.body.appendChild(fond);
  }

  // Champ URL d'image avec bouton vers la bibliothèque de médias ; met à jour l'input en DOM directement (pas de rafraichirContenu) pour ne pas perdre le focus pendant la saisie.
  function champImageAvecBibliotheque(label, valeur, onChange) {
    const input = el('input', { type: 'url', placeholder: 'Adresse de l’image (URL)', value: valeur ?? '' });
    input.addEventListener('input', () => onChange(input.value));
    const boutonBibliotheque = el('button', { type: 'button', class: 'bouton-secondaire', onclick: () => ouvrirSelecteurMedia((dataUrl) => { input.value = dataUrl; onChange(dataUrl); }) }, '📁 Bibliothèque');
    return el('div', { class: 'champ' }, el('label', {}, label), el('div', { class: 'champ-avec-bouton' }, input, boutonBibliotheque));
  }

  // -------------------------------------------------- PRODUITS

  function rendreListeProduits(c) {
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, 'Produits'),
      el('button', { class: 'bouton-principal', onclick: () => creerProduit() }, '+ Ajouter un produit')));

    const enCorbeille = vueCorbeille.produits;
    rendreFiltreCorbeille(c, 'produits', state.produits.filter((p) => !p.supprime).length, state.produits.filter((p) => p.supprime).length);
    rendreBarreOutils(c, { recherche: rechercheStock.produits, onRecherche: (v) => { rechercheStock.produits = v; rafraichirContenu(); } });

    const q = rechercheStock.produits.toLowerCase();
    const items = state.produits.filter((p) => !!p.supprime === enCorbeille && (!q || p.nom.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)));

    rendreBarreSelection(c, selectionStock.produits, enCorbeille ? {
      pluriel: 'produits sélectionnés',
      actions: [
        { label: '↩ Restaurer', onClick: (ids) => { state.produits.forEach((p) => { if (ids.includes(p.id)) { p.supprime = false; p.dateSuppression = null; } }); } },
        { label: '🗑 Supprimer définitivement', classe: 'bouton-danger-plein', confirmation: 'Supprimer définitivement cette sélection ? Cette action est irréversible.', onClick: (ids) => { state.produits = state.produits.filter((p) => !ids.includes(p.id)); } },
      ],
    } : {
      pluriel: 'produits sélectionnés',
      actions: [{ label: '🗑 Mettre à la corbeille', classe: 'bouton-danger-plein', onClick: (ids) => { state.produits.forEach((p) => { if (ids.includes(p.id)) { p.supprime = true; p.dateSuppression = Date.now(); } }); } }],
    });

    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, enCorbeille ? 'La corbeille est vide.' : 'Aucun produit pour le moment.')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, caseSelectionEntete(selectionStock.produits, items.map((p) => p.id)), el('th', {}, ''), el('th', {}, 'Nom'), el('th', {}, 'Référence'), el('th', {}, 'Prix'), el('th', {}, 'Stock'), el('th', {}, 'Statut'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((p) => {
      corps.appendChild(el('tr', {},
        caseSelectionLigne(selectionStock.produits, p.id),
        el('td', {}, p.images[0] ? el('img', { class: 'vignette-produit', src: p.images[0], alt: '' }) : el('div', { class: 'vignette-produit' })),
        el('td', {}, enCorbeille ? p.nom : el('a', { class: 'titre-lien', href: '#', onclick: (e) => { e.preventDefault(); allerA('produits-edition', { id: p.id }); } }, p.nom), p.nouveaute ? el('span', { class: 'badge badge-nouveaute' }, 'Nouveau') : null),
        el('td', {}, p.sku),
        el('td', {}, Number(p.prix).toFixed(2) + ' €'),
        el('td', {}, String(p.stock)),
        el('td', {}, el('span', { class: 'badge ' + (p.statut === 'actif' ? 'publie' : 'inactif') }, p.statut === 'actif' ? 'Actif' : 'Inactif')),
        el('td', {}, enCorbeille ? el('div', { class: 'actions-ligne' },
          el('button', { onclick: () => restaurerProduit(p.id) }, 'Restaurer'),
          el('button', { class: 'suppr', onclick: () => supprimerProduitDefinitivement(p.id) }, 'Supprimer définitivement')
        ) : el('div', { class: 'actions-ligne' },
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('produits-edition', { id: p.id }); } }, 'Modifier'),
          el('button', { class: 'suppr', onclick: () => supprimerProduit(p.id) }, 'Supprimer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  function creerProduit() {
    const produit = { id: uid(), nom: 'Nouveau produit', sku: '', prix: 0, prixBarre: '', descriptionCourte: '', descriptionLongue: '', images: [], stock: 0, statut: 'inactif', categorieId: state.categoriesProduits[0] ? state.categoriesProduits[0].id : null, nouveaute: false, avecDeclinaisons: false, declinaisons: [], avis: [], metaTitre: '', metaDescription: '', supprime: false, dateSuppression: null, dateModif: Date.now() };
    state.produits.push(produit);
    marquerModifie();
    allerA('produits-edition', { id: produit.id });
  }
  function supprimerProduit(id) {
    if (!window.confirm('Mettre ce produit à la corbeille ?')) return;
    const produit = state.produits.find((p) => p.id === id);
    if (produit) { produit.supprime = true; produit.dateSuppression = Date.now(); }
    marquerModifie();
    rafraichirContenu();
  }
  function restaurerProduit(id) {
    const produit = state.produits.find((p) => p.id === id);
    if (produit) { produit.supprime = false; produit.dateSuppression = null; }
    marquerModifie();
    rafraichirContenu();
  }
  function supprimerProduitDefinitivement(id) {
    if (!window.confirm('Supprimer définitivement ce produit ? Cette action est irréversible.')) return;
    state.produits = state.produits.filter((p) => p.id !== id);
    marquerModifie();
    rafraichirContenu();
  }

  let ongletProduitActif = 'essentiel';

  function rendreEditionProduit(c) {
    const produit = state.produits.find((p) => p.id === state.edition.id);
    if (!produit) { allerA('produits'); return; }
    const maj = () => { produit.dateModif = Date.now(); marquerModifie(); };

    c.appendChild(el('div', { class: 'fil-ariane' }, el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('produits'); } }, 'Produits'), ' / ' + produit.nom));
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, produit.nom || 'Sans titre'),
      el('button', { class: 'bouton-principal', onclick: () => { flusherSauvegarde(); toast('✓ Produit enregistré'); } }, 'Enregistrer')));

    const mise = el('div', { class: 'mise-en-page-edition' });
    const onglets = ['essentiel', 'declinaisons', 'prix', 'avis', 'seo'];
    const libellesOnglets = { essentiel: 'Essentiel', declinaisons: 'Déclinaisons', prix: 'Prix', avis: 'Avis clients', seo: 'Référencement (SEO)' };
    const ongletsDiv = el('div', { class: 'onglets-form' });
    onglets.forEach((o) => ongletsDiv.appendChild(el('button', { class: ongletProduitActif === o ? 'actif' : '', onclick: () => { ongletProduitActif = o; rafraichirContenu(); } }, libellesOnglets[o])));

    const panneau = el('div', { class: 'panneau-form' });
    if (ongletProduitActif === 'essentiel') {
      panneau.appendChild(champTexte('Nom du produit', produit.nom, (v) => { produit.nom = v; maj(); }));
      panneau.appendChild(el('div', { class: 'champ-inline' },
        champTexte('Référence (SKU)', produit.sku, (v) => { produit.sku = v; maj(); }),
        champNombre('Stock', produit.stock, (v) => { produit.stock = v; maj(); })));
      panneau.appendChild(champTextarea('Description courte', produit.descriptionCourte, (v) => { produit.descriptionCourte = v; maj(); }));
      panneau.appendChild(champRiche('Description longue', produit.descriptionLongue, (v) => { produit.descriptionLongue = v; maj(); }));
      panneau.appendChild(el('div', { class: 'champ' }, el('label', {}, 'Images'), rendreBlocImages(produit.images, maj)));
      panneau.appendChild(champToggle('Marquer comme nouveauté', produit.nouveaute, (v) => { produit.nouveaute = v; maj(); rafraichirContenu(); }));
    } else if (ongletProduitActif === 'declinaisons') {
      const avecDeclinaisons = produit.avecDeclinaisons ?? produit.declinaisons.length > 0;
      panneau.appendChild(champRadioGroup('Type de produit', [
        { valeur: false, label: 'Produit simple' },
        { valeur: true, label: 'Produit avec déclinaisons (ex. tailles, couleurs…)' },
      ], avecDeclinaisons, (v) => { produit.avecDeclinaisons = v; maj(); rafraichirContenu(); }));
      if (avecDeclinaisons) {
        panneau.appendChild(el('div', { class: 'champ' }, el('label', {}, 'Déclinaisons'), rendreBlocDeclinaisons(produit, maj)));
      }
    } else if (ongletProduitActif === 'prix') {
      const infoPrix = el('div', { class: 'info-prix-final' });
      const majApercuPrix = () => {
        const prix = Number(produit.prix) || 0;
        const prixBarre = Number(produit.prixBarre) || 0;
        infoPrix.textContent = '';
        infoPrix.appendChild(document.createTextNode('Prix de vente final : '));
        infoPrix.appendChild(el('strong', {}, prix.toFixed(2) + ' €'));
        if (prixBarre > prix) infoPrix.appendChild(el('span', { class: 'prix-barre-info' }, ' au lieu de ' + prixBarre.toFixed(2) + ' €'));
      };
      panneau.appendChild(el('div', { class: 'champ-inline' },
        champNombre('Prix (€)', produit.prix, (v) => { produit.prix = v; maj(); majApercuPrix(); }),
        champNombre('Prix barré (€, optionnel)', produit.prixBarre, (v) => { produit.prixBarre = v; maj(); majApercuPrix(); })));
      majApercuPrix();
      panneau.appendChild(infoPrix);
    } else if (ongletProduitActif === 'avis') {
      rendreOngletAvisProduit(panneau, produit, maj);
    } else {
      rendreOngletSEO(panneau, {
        titre: produit.nom, url: '/produits/' + slugify(produit.nom), metaTitre: produit.metaTitre, metaDescription: produit.metaDescription,
        onMetaTitre: (v) => { produit.metaTitre = v; maj(); }, onMetaDescription: (v) => { produit.metaDescription = v; maj(); },
      });
    }

    mise.appendChild(el('div', {}, ongletsDiv, panneau));

    const lateral = el('div', {});
    lateral.appendChild(el('div', { class: 'widget-lateral' },
      el('h3', {}, 'Publication'),
      champSelect('Statut', [{ valeur: 'actif', label: 'Actif' }, { valeur: 'inactif', label: 'Inactif' }], produit.statut, (v) => { produit.statut = v; maj(); rafraichirContenu(); })));
    const widgetCat = el('div', { class: 'widget-lateral' }, el('h3', {}, 'Catégorie'));
    widgetCat.appendChild(champSelect('', state.categoriesProduits.map((cat) => ({ valeur: cat.id, label: cat.nom })), produit.categorieId, (v) => { produit.categorieId = v; maj(); }));
    widgetCat.appendChild(gestionCategoriesWidget(state.categoriesProduits, (nom) => {
      const cat = { id: uid(), nom };
      state.categoriesProduits.push(cat);
      produit.categorieId = cat.id;
      maj();
      rafraichirContenu();
    }));
    lateral.appendChild(widgetCat);
    mise.appendChild(lateral);
    c.appendChild(mise);
  }

  // Avis clients : déposés depuis la fiche produit du site public, en attente de modération avant
  // d'être affichés publiquement (comme un commentaire de blog classique).
  function rendreOngletAvisProduit(panneau, produit, maj) {
    if (!Array.isArray(produit.avis)) produit.avis = [];
    const enAttente = produit.avis.filter((a) => !a.approuve);
    const approuves = produit.avis.filter((a) => a.approuve);

    function ligneAvis(avis, actions) {
      const note = Math.max(1, Math.min(5, Number.isFinite(Number(avis.note)) ? Number(avis.note) : 5));
      return el('div', { class: 'widget-lateral', style: { marginBottom: '10px' } },
        el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
          el('strong', {}, avis.nom || 'Anonyme'),
          el('span', { style: { color: 'var(--accent)' } }, '★'.repeat(note) + '☆'.repeat(5 - note))),
        el('p', { style: { margin: '6px 0', color: 'var(--texte-discret)' } }, avis.texte),
        el('div', { class: 'champ-aide-texte' }, formaterDate(avis.date)),
        el('div', { class: 'actions-ligne', style: { marginTop: '8px' } }, ...actions));
    }

    if (!produit.avis.length) {
      panneau.appendChild(champAide('Aucun avis pour ce produit pour le moment. Les visiteurs peuvent en laisser un depuis sa fiche sur le site public.'));
      return;
    }
    if (enAttente.length) {
      panneau.appendChild(el('h3', { style: { fontSize: '.95rem', margin: '0 0 10px' } }, 'En attente de modération (' + enAttente.length + ')'));
      enAttente.forEach((avis) => {
        panneau.appendChild(ligneAvis(avis, [
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); avis.approuve = true; maj(); rafraichirContenu(); } }, '✓ Publier'),
          el('button', { class: 'suppr', onclick: () => { produit.avis = produit.avis.filter((a) => a.id !== avis.id); maj(); rafraichirContenu(); } }, 'Supprimer'),
        ]));
      });
    }
    if (approuves.length) {
      panneau.appendChild(el('h3', { style: { fontSize: '.95rem', margin: '18px 0 10px' } }, 'Publiés sur le site (' + approuves.length + ')'));
      approuves.forEach((avis) => {
        panneau.appendChild(ligneAvis(avis, [
          el('button', { class: 'suppr', onclick: () => { produit.avis = produit.avis.filter((a) => a.id !== avis.id); maj(); rafraichirContenu(); } }, 'Retirer'),
        ]));
      });
    }
  }

  // Bloc "galerie d'images" générique : réutilisé par les Produits et le Portfolio (ajout par URL ou depuis la bibliothèque de médias).
  function rendreBlocImages(liste, maj) {
    const conteneur = el('div', {});
    const grille = el('div', { class: 'bloc-images-produit' });
    liste.forEach((src, i) => {
      grille.appendChild(el('div', { class: 'image-item' },
        el('img', { src, alt: '' }),
        el('button', { onclick: () => { liste.splice(i, 1); maj(); rafraichirContenu(); } }, '✕')));
    });
    conteneur.appendChild(grille);
    const champUrl = el('input', { type: 'url', placeholder: "Adresse de l'image (URL)" });
    const ajouter = () => { if (champUrl.value.trim()) { liste.push(champUrl.value.trim()); maj(); rafraichirContenu(); } };
    const bouton = el('button', { class: 'bouton-secondaire' }, 'Ajouter');
    bouton.addEventListener('click', ajouter);
    champUrl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } });
    const boutonBibliotheque = el('button', { class: 'bouton-secondaire', onclick: () => ouvrirSelecteurMedia((dataUrl) => { liste.push(dataUrl); maj(); rafraichirContenu(); }) }, '📁 Bibliothèque');
    conteneur.appendChild(el('div', { class: 'ajout-categorie' }, champUrl, bouton, boutonBibliotheque));
    return conteneur;
  }

  function rendreBlocDeclinaisons(produit, maj) {
    const conteneur = el('div', {});
    produit.declinaisons.forEach((d, i) => {
      const carte = el('div', { class: 'declinaison-carte' });
      const nomInput = el('input', { type: 'text', placeholder: "Nom de l'option (ex. Taille)", value: d.nom });
      nomInput.addEventListener('input', () => { d.nom = nomInput.value; maj(); });
      const retirer = el('button', { class: 'retirer' }, '✕');
      retirer.addEventListener('click', () => { produit.declinaisons.splice(i, 1); maj(); rafraichirContenu(); });
      carte.appendChild(el('div', { class: 'declinaison-carte__entete' }, nomInput, retirer));
      const valeursInput = el('input', { type: 'text', placeholder: 'Valeurs séparées par une virgule (ex. S, M, L)', value: d.valeurs });
      valeursInput.addEventListener('input', () => { d.valeurs = valeursInput.value; maj(); });
      carte.appendChild(el('div', { class: 'champ' }, valeursInput));
      conteneur.appendChild(carte);
    });
    const ajouter = el('button', { class: 'lien-ajouter' }, '+ Ajouter une déclinaison');
    ajouter.addEventListener('click', () => { produit.declinaisons.push({ id: uid(), nom: '', valeurs: '' }); maj(); rafraichirContenu(); });
    conteneur.appendChild(ajouter);
    return conteneur;
  }

  // -------------------------------------------------- CODES PROMO
  // Appliqués par le visiteur lui-même au moment de commander (site public) : la réduction est
  // ajoutée à la commande comme une ligne négative, donc le total affiché partout dans Commandes
  // (montantCommande) reste juste sans rien connaître des codes promo.

  function rendreListePromotions(c) {
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, 'Codes promo'),
      el('button', { class: 'bouton-principal', onclick: () => creerCodePromo() }, '+ Ajouter un code promo')));
    c.appendChild(el('p', { class: 'champ-aide-texte', style: { marginTop: '-8px', marginBottom: '16px' } },
      'Un visiteur peut saisir un code actif au moment de commander, sur le site public. La réduction apparaît alors comme une ligne dans la commande.'));

    rendreBarreOutils(c, { recherche: rechercheStock.promotions, onRecherche: (v) => { rechercheStock.promotions = v; rafraichirContenu(); } });

    const q = rechercheStock.promotions.toLowerCase();
    const items = state.codesPromo.filter((p) => !q || p.code.toLowerCase().includes(q));

    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, 'Aucun code promo pour le moment.')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Code'), el('th', {}, 'Réduction'), el('th', {}, 'Statut'), el('th', {}, 'Expire le'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((p) => {
      corps.appendChild(el('tr', {},
        el('td', {}, el('a', { class: 'titre-lien', href: '#', onclick: (e) => { e.preventDefault(); allerA('promotions-edition', { id: p.id }); } }, p.code)),
        el('td', {}, p.type === 'pourcentage' ? (Number(p.valeur) || 0) + ' %' : (Number(p.valeur) || 0).toFixed(2) + ' €'),
        el('td', {}, el('span', { class: 'badge ' + (p.actif ? 'publie' : 'brouillon') }, p.actif ? 'Actif' : 'Inactif')),
        el('td', {}, p.dateExpiration ? formaterDateCourte(p.dateExpiration) : '—'),
        el('td', {}, el('div', { class: 'actions-ligne' },
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('promotions-edition', { id: p.id }); } }, 'Modifier'),
          el('button', { class: 'suppr', onclick: () => supprimerCodePromo(p.id) }, 'Supprimer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  function creerCodePromo() {
    const code = { id: uid(), code: 'PROMO' + Math.floor(10 + Math.random() * 90), type: 'pourcentage', valeur: 10, actif: true, dateExpiration: '', description: '' };
    state.codesPromo.push(code);
    marquerModifie();
    allerA('promotions-edition', { id: code.id });
  }
  function supprimerCodePromo(id) {
    if (!window.confirm('Supprimer ce code promo ?')) return;
    state.codesPromo = state.codesPromo.filter((p) => p.id !== id);
    marquerModifie();
    rafraichirContenu();
  }

  function rendreEditionCodePromo(c) {
    const promo = state.codesPromo.find((p) => p.id === state.edition.id);
    if (!promo) { allerA('promotions'); return; }
    const maj = () => marquerModifie();

    c.appendChild(el('div', { class: 'fil-ariane' }, el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('promotions'); } }, 'Codes promo'), ' / ' + promo.code));
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, promo.code || 'Sans code'),
      el('button', { class: 'bouton-principal', onclick: () => { flusherSauvegarde(); toast('✓ Code promo enregistré'); } }, 'Enregistrer')));

    const mise = el('div', { class: 'mise-en-page-edition' });
    const panneau = el('div', { class: 'panneau-form' });
    panneau.appendChild(champTexte('Code (saisi par le client, insensible à la casse)', promo.code, (v) => { promo.code = v.toUpperCase().replace(/\s+/g, ''); maj(); rafraichirContenu(); }));
    panneau.appendChild(el('div', { class: 'champ-inline' },
      champSelect('Type de réduction', [{ valeur: 'pourcentage', label: 'Pourcentage' }, { valeur: 'montant', label: 'Montant fixe' }], promo.type, (v) => { promo.type = v; maj(); rafraichirContenu(); }),
      champNombre(promo.type === 'pourcentage' ? 'Valeur (%)' : 'Valeur (€)', promo.valeur, (v) => { promo.valeur = v; maj(); })));
    panneau.appendChild(champTexte("Date d'expiration (optionnel)", promo.dateExpiration, (v) => { promo.dateExpiration = v; maj(); }, 'date'));
    panneau.appendChild(champTextarea('Note interne (non visible du client)', promo.description, (v) => { promo.description = v; maj(); }));
    mise.appendChild(el('div', {}, panneau));

    const lateral = el('div', {});
    lateral.appendChild(el('div', { class: 'widget-lateral' }, el('h3', {}, 'Disponibilité'),
      champToggle('Code actif (utilisable par les clients)', promo.actif, (v) => { promo.actif = v; maj(); rafraichirContenu(); })));
    mise.appendChild(lateral);
    c.appendChild(mise);
  }

  // -------------------------------------------------- COMMANDES

  const STATUTS_COMMANDE = [
    { valeur: 'attente-paiement', label: 'En attente de paiement' },
    { valeur: 'paiement-accepte', label: 'Paiement accepté' },
    { valeur: 'en-preparation', label: 'En préparation' },
    { valeur: 'expediee', label: 'Expédiée' },
    { valeur: 'livree', label: 'Livrée' },
    { valeur: 'annulee', label: 'Annulée' },
  ];
  function libelleStatutCommande(v) { const s = STATUTS_COMMANDE.find((s) => s.valeur === v); return s ? s.label : v; }
  function montantCommande(cmd) { return cmd.lignes.reduce((s, l) => s + l.prixUnitaire * l.quantite, 0); }
  function commandesDuClient(clientId) { return state.commandes.filter((cmd) => cmd.clientId === clientId); }
  function totalDepenseClient(clientId) { return commandesDuClient(clientId).reduce((s, cmd) => s + montantCommande(cmd), 0); }
  function nomClient(client) { return client ? (client.prenom + ' ' + client.nom).trim() : 'Client supprimé'; }

  function rendreListeCommandes(c) {
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, 'Commandes'),
      el('button', { class: 'bouton-principal', onclick: () => creerCommande() }, '+ Ajouter une commande')));

    rendreBarreOutils(c, { recherche: rechercheStock.commandes, onRecherche: (v) => { rechercheStock.commandes = v; rafraichirContenu(); } });

    const q = rechercheStock.commandes.toLowerCase();
    const items = state.commandes.filter((cmd) => {
      if (!q) return true;
      const client = state.clients.find((cl) => cl.id === cmd.clientId);
      return cmd.numero.toLowerCase().includes(q) || (client && nomClient(client).toLowerCase().includes(q));
    }).sort((a, b) => new Date(b.date) - new Date(a.date));

    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, 'Aucune commande pour le moment.')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Numéro'), el('th', {}, 'Client'), el('th', {}, 'Date'), el('th', {}, 'Montant'), el('th', {}, 'Statut'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((cmd) => {
      const client = state.clients.find((cl) => cl.id === cmd.clientId);
      corps.appendChild(el('tr', {},
        el('td', {}, el('a', { class: 'titre-lien', href: '#', onclick: (e) => { e.preventDefault(); allerA('commandes-edition', { id: cmd.id }); } }, cmd.numero),
          cmd.origine === 'boutique-en-ligne' ? el('span', { class: 'badge-origine-ligne', title: 'Commande passée depuis le site public' }, ' 🌐 En ligne') : null),
        el('td', {}, client ? el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('clients-edition', { id: client.id }); } }, nomClient(client)) : 'Client supprimé'),
        el('td', {}, formaterDate(new Date(cmd.date).getTime())),
        el('td', {}, montantCommande(cmd).toFixed(2) + ' €'),
        el('td', {}, el('span', { class: 'badge ' + cmd.statut }, libelleStatutCommande(cmd.statut))),
        el('td', {}, el('div', { class: 'actions-ligne' },
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('commandes-edition', { id: cmd.id }); } }, 'Modifier'),
          el('button', { class: 'suppr', onclick: () => supprimerCommande(cmd.id) }, 'Supprimer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  // Basé sur le plus grand numéro déjà attribué cette année (pas sur le nombre de commandes) :
  // après une suppression, le compte baisse mais le prochain numéro ne doit jamais réutiliser
  // celui d'une commande existante.
  function prochainNumeroCommande(commandes) {
    const prefixe = 'CMD-' + new Date().getFullYear() + '-';
    const max = commandes.reduce((m, c) => {
      if (typeof c.numero === 'string' && c.numero.startsWith(prefixe)) {
        const n = parseInt(c.numero.slice(prefixe.length), 10);
        if (Number.isFinite(n) && n > m) return n;
      }
      return m;
    }, 0);
    return prefixe + String(max + 1).padStart(4, '0');
  }

  function creerCommande() {
    const numero = prochainNumeroCommande(state.commandes);
    const commande = { id: uid(), numero, clientId: state.clients[0] ? state.clients[0].id : null, date: new Date().toISOString().slice(0, 10), lignes: [], statut: 'attente-paiement', notesInternes: '' };
    state.commandes.push(commande);
    marquerModifie();
    allerA('commandes-edition', { id: commande.id });
  }
  function supprimerCommande(id) {
    if (!window.confirm('Supprimer cette commande ?')) return;
    state.commandes = state.commandes.filter((cmd) => cmd.id !== id);
    marquerModifie();
    rafraichirContenu();
  }

  function rendreEditionCommande(c) {
    const commande = state.commandes.find((cmd) => cmd.id === state.edition.id);
    if (!commande) { allerA('commandes'); return; }
    const maj = () => marquerModifie();
    const client = state.clients.find((cl) => cl.id === commande.clientId);

    c.appendChild(el('div', { class: 'fil-ariane' }, el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('commandes'); } }, 'Commandes'), ' / ' + commande.numero));
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, commande.numero),
      el('button', { class: 'bouton-principal', onclick: () => { flusherSauvegarde(); toast('✓ Commande enregistrée'); } }, 'Enregistrer')));

    const mise = el('div', { class: 'mise-en-page-edition' });
    const panneau = el('div', { class: 'panneau-form' });
    panneau.appendChild(el('div', { class: 'champ' }, el('label', {}, 'Articles commandés'), rendreLignesCommande(commande, maj)));
    panneau.appendChild(champTextarea('Notes internes', commande.notesInternes, (v) => { commande.notesInternes = v; maj(); }, true));
    mise.appendChild(el('div', {}, el('div', { class: 'onglets-form' }, el('button', { class: 'actif' }, 'Détail de la commande')), panneau));

    const lateral = el('div', {});
    lateral.appendChild(el('div', { class: 'widget-lateral' },
      el('h3', {}, 'Statut de la commande'),
      champSelect('', STATUTS_COMMANDE, commande.statut, (v) => { commande.statut = v; maj(); rafraichirContenu(); })));

    const widgetClient = el('div', { class: 'widget-lateral' }, el('h3', {}, 'Client'));
    const optionsClients = state.clients.map((cl) => ({ valeur: cl.id, label: nomClient(cl) }));
    // Le client lié à cette commande a pu être supprimé depuis : sans cette option, le <select>
    // afficherait silencieusement le premier client de la liste comme sélectionné.
    if (!optionsClients.some((o) => o.valeur === commande.clientId)) {
      optionsClients.unshift({ valeur: commande.clientId, label: '⚠ Client supprimé' });
    }
    widgetClient.appendChild(champSelect('', optionsClients, commande.clientId, (v) => { commande.clientId = v; maj(); rafraichirContenu(); }));
    if (client) {
      widgetClient.appendChild(el('div', { class: 'champ-aide-texte' }, client.email));
      widgetClient.appendChild(el('a', { href: '#', style: { fontSize: '.84rem' }, onclick: (e) => { e.preventDefault(); allerA('clients-edition', { id: client.id }); } }, 'Voir la fiche client →'));
    }
    lateral.appendChild(widgetClient);

    lateral.appendChild(el('div', { class: 'widget-lateral' }, el('h3', {}, 'Informations'),
      champTexte('Date de la commande', commande.date, (v) => { commande.date = v; maj(); }, 'date')));

    mise.appendChild(lateral);
    c.appendChild(mise);
  }

  function rendreLignesCommande(cmd, maj) {
    const conteneur = el('div', {});
    const tableCarte = el('div', { class: 'table-carte' });
    if (!cmd.lignes.length) {
      tableCarte.appendChild(el('div', { class: 'vide-liste' }, 'Aucun article dans cette commande.'));
    } else {
      const table = el('table', { class: 'table-liste' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Produit'), el('th', {}, 'Prix unitaire'), el('th', {}, 'Quantité'), el('th', {}, 'Sous-total'), el('th', {}, ''))));
      const corps = el('tbody', {});
      cmd.lignes.forEach((ligne, i) => {
        // Une ligne sans produitId (ex. une réduction de code promo appliquée depuis le site
        // public) n'est pas un produit du catalogue : son nom s'affiche tel quel, pas de sélecteur.
        let celluleProduit;
        if (!ligne.produitId) {
          celluleProduit = el('span', {}, ligne.nom);
        } else {
          const optionsProduits = state.produits.map((p) => ({ valeur: p.id, label: p.nom }));
          // Le produit de cette ligne a pu être supprimé définitivement depuis la commande : sans
          // cette option, le <select> afficherait silencieusement le premier produit du catalogue
          // comme sélectionné, laissant croire que la commande portait sur un autre article.
          if (!optionsProduits.some((o) => o.valeur === ligne.produitId)) {
            optionsProduits.unshift({ valeur: ligne.produitId, label: '⚠ ' + (ligne.nom || 'Produit supprimé') });
          }
          celluleProduit = selectBrut(optionsProduits, ligne.produitId, (v) => {
            const p = state.produits.find((pp) => pp.id === v);
            ligne.produitId = v;
            if (p) { ligne.nom = p.nom; ligne.prixUnitaire = p.prix; }
            maj(); rafraichirContenu();
          });
        }
        const qte = el('input', { type: 'number', value: ligne.quantite, min: '1' });
        qte.addEventListener('input', () => { ligne.quantite = Math.max(1, Number(qte.value) || 1); maj(); rafraichirContenu(); });
        const retirer = el('button', { class: 'suppr' }, 'Retirer');
        retirer.addEventListener('click', () => { cmd.lignes.splice(i, 1); maj(); rafraichirContenu(); });
        corps.appendChild(el('tr', {},
          el('td', {}, celluleProduit),
          el('td', {}, Number(ligne.prixUnitaire).toFixed(2) + ' €'),
          el('td', {}, qte),
          el('td', {}, (ligne.prixUnitaire * ligne.quantite).toFixed(2) + ' €'),
          el('td', {}, retirer)));
      });
      table.appendChild(corps);
      tableCarte.appendChild(table);
    }
    conteneur.appendChild(tableCarte);
    const ajouter = el('button', { class: 'lien-ajouter', style: { marginTop: '10px' } }, '+ Ajouter une ligne');
    ajouter.addEventListener('click', () => {
      const premier = state.produits[0];
      if (!premier) return;
      cmd.lignes.push({ produitId: premier.id, nom: premier.nom, prixUnitaire: premier.prix, quantite: 1 });
      maj(); rafraichirContenu();
    });
    conteneur.appendChild(ajouter);
    conteneur.appendChild(el('div', { class: 'total-commande' }, 'Total : ' + montantCommande(cmd).toFixed(2) + ' €'));
    return conteneur;
  }

  // -------------------------------------------------- CLIENTS

  function rendreListeClients(c) {
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, 'Clients'),
      el('button', { class: 'bouton-principal', onclick: () => creerClient() }, '+ Ajouter un client')));

    rendreBarreOutils(c, { recherche: rechercheStock.clients, onRecherche: (v) => { rechercheStock.clients = v; rafraichirContenu(); } });

    const q = rechercheStock.clients.toLowerCase();
    const items = state.clients.filter((cl) => !q || nomClient(cl).toLowerCase().includes(q) || cl.email.toLowerCase().includes(q));

    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, 'Aucun client pour le moment.')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Nom'), el('th', {}, 'Email'), el('th', {}, 'Commandes'), el('th', {}, 'Total dépensé'), el('th', {}, '🎁 Points'), el('th', {}, 'Inscrit le'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((cl) => {
      corps.appendChild(el('tr', {},
        el('td', {}, el('a', { class: 'titre-lien', href: '#', onclick: (e) => { e.preventDefault(); allerA('clients-edition', { id: cl.id }); } }, nomClient(cl))),
        el('td', {}, cl.email),
        el('td', {}, String(commandesDuClient(cl.id).length)),
        el('td', {}, totalDepenseClient(cl.id).toFixed(2) + ' €'),
        el('td', {}, String(cl.pointsFidelite || 0)),
        el('td', {}, formaterDate(new Date(cl.dateInscription).getTime())),
        el('td', {}, el('div', { class: 'actions-ligne' },
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('clients-edition', { id: cl.id }); } }, 'Modifier'),
          el('button', { class: 'suppr', onclick: () => supprimerClient(cl.id) }, 'Supprimer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  function creerClient() {
    const client = { id: uid(), prenom: '', nom: 'Nouveau client', email: '', telephone: '', adresse: { rue: '', ville: '', codePostal: '', pays: 'France' }, notes: '', dateInscription: new Date().toISOString().slice(0, 10), pointsFidelite: 0 };
    state.clients.push(client);
    marquerModifie();
    allerA('clients-edition', { id: client.id });
  }
  function supprimerClient(id) {
    if (!window.confirm('Supprimer ce client ? Les commandes déjà passées resteront enregistrées.')) return;
    state.clients = state.clients.filter((cl) => cl.id !== id);
    marquerModifie();
    rafraichirContenu();
  }

  function rendreEditionClient(c) {
    const client = state.clients.find((cl) => cl.id === state.edition.id);
    if (!client) { allerA('clients'); return; }
    const maj = () => marquerModifie();

    c.appendChild(el('div', { class: 'fil-ariane' }, el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('clients'); } }, 'Clients'), ' / ' + nomClient(client)));
    c.appendChild(el('div', { class: 'entete-vue' },
      el('h1', {}, nomClient(client) || 'Sans nom'),
      el('button', { class: 'bouton-principal', onclick: () => { flusherSauvegarde(); toast('✓ Client enregistré'); } }, 'Enregistrer')));

    const mise = el('div', { class: 'mise-en-page-edition' });
    const panneau = el('div', { class: 'panneau-form' });
    panneau.appendChild(el('div', { class: 'champ-inline' },
      champTexte('Prénom', client.prenom, (v) => { client.prenom = v; maj(); }),
      champTexte('Nom', client.nom, (v) => { client.nom = v; maj(); })));
    panneau.appendChild(el('div', { class: 'champ-inline' },
      champTexte('Email', client.email, (v) => { client.email = v; maj(); }),
      champTexte('Téléphone', client.telephone, (v) => { client.telephone = v; maj(); })));
    panneau.appendChild(champTexte('Adresse', client.adresse.rue, (v) => { client.adresse.rue = v; maj(); }));
    panneau.appendChild(el('div', { class: 'champ-inline' },
      champTexte('Ville', client.adresse.ville, (v) => { client.adresse.ville = v; maj(); }),
      champTexte('Code postal', client.adresse.codePostal, (v) => { client.adresse.codePostal = v; maj(); })));
    panneau.appendChild(champTexte('Pays', client.adresse.pays, (v) => { client.adresse.pays = v; maj(); }));
    panneau.appendChild(champTextarea('Notes internes', client.notes, (v) => { client.notes = v; maj(); }, true));
    mise.appendChild(el('div', {}, el('div', { class: 'onglets-form' }, el('button', { class: 'actif' }, 'Informations client')), panneau));

    const lateral = el('div', {});
    lateral.appendChild(el('div', { class: 'widget-lateral' }, el('h3', {}, 'Client depuis'),
      champTexte("Date d'inscription", client.dateInscription, (v) => { client.dateInscription = v; maj(); }, 'date')));

    const seuil = Number(state.reglages.fideliteSeuil) || 100;
    lateral.appendChild(el('div', { class: 'widget-lateral' }, el('h3', {}, '🎁 Programme de fidélité'),
      champNombre('Points actuels', client.pointsFidelite || 0, (v) => { client.pointsFidelite = v; maj(); }),
      champAide((client.pointsFidelite || 0) >= seuil
        ? 'A déjà assez de points pour une récompense (' + seuil + ' pts = -' + Number(state.reglages.fideliteValeur || 0).toFixed(2) + ' €), appliquée automatiquement à sa prochaine commande en ligne.'
        : 'Encore ' + Math.max(0, seuil - (client.pointsFidelite || 0)) + ' points avant une récompense de -' + Number(state.reglages.fideliteValeur || 0).toFixed(2) + ' €.')));

    const historique = commandesDuClient(client.id).sort((a, b) => new Date(b.date) - new Date(a.date));
    const widgetHisto = el('div', { class: 'widget-lateral' }, el('h3', {}, 'Historique des commandes'));
    if (!historique.length) {
      widgetHisto.appendChild(el('div', { class: 'champ-aide-texte' }, 'Aucune commande pour ce client.'));
    } else {
      const liste = el('ul', { class: 'liste-recents' });
      historique.forEach((cmd) => {
        liste.appendChild(el('li', {},
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('commandes-edition', { id: cmd.id }); } }, cmd.numero),
          el('span', { class: 'type' }, formaterDate(new Date(cmd.date).getTime()) + ' · ' + montantCommande(cmd).toFixed(2) + ' € · ' + libelleStatutCommande(cmd.statut))));
      });
      widgetHisto.appendChild(liste);
    }
    lateral.appendChild(widgetHisto);
    mise.appendChild(lateral);
    c.appendChild(mise);
  }

  // -------------------------------------------------- MESSAGES (formulaire de contact du site public)

  function rendreListeMessages(c) {
    c.appendChild(el('div', { class: 'entete-vue' }, el('h1', {}, 'Messages')));

    rendreBarreOutils(c, { recherche: rechercheStock.messages, onRecherche: (v) => { rechercheStock.messages = v; rafraichirContenu(); } });

    const q = rechercheStock.messages.toLowerCase();
    const items = state.messages
      .filter((m) => !q || m.nom.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || m.message.toLowerCase().includes(q))
      .sort((a, b) => (b.dateEnvoi || 0) - (a.dateEnvoi || 0));

    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, 'Aucun message pour le moment.')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, el('th', {}, ''), el('th', {}, 'Nom'), el('th', {}, 'Email'), el('th', {}, 'Message'), el('th', {}, 'Reçu'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((m) => {
      corps.appendChild(el('tr', { style: m.lu ? {} : { fontWeight: '600' } },
        el('td', {}, m.lu ? '' : el('span', { class: 'badge attente-paiement' }, 'Nouveau')),
        el('td', {}, el('a', { class: 'titre-lien', href: '#', onclick: (e) => { e.preventDefault(); allerA('messages-edition', { id: m.id }); } }, m.nom)),
        el('td', {}, m.email),
        el('td', {}, (m.message || '').slice(0, 60) + (m.message && m.message.length > 60 ? '…' : '')),
        el('td', {}, formaterDate(m.dateEnvoi)),
        el('td', {}, el('div', { class: 'actions-ligne' },
          el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('messages-edition', { id: m.id }); } }, 'Voir'),
          el('button', { class: 'suppr', onclick: () => supprimerMessage(m.id) }, 'Supprimer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  function supprimerMessage(id) {
    if (!window.confirm('Supprimer définitivement ce message ?')) return;
    state.messages = state.messages.filter((m) => m.id !== id);
    marquerModifie();
    rafraichirContenu();
  }

  function rendreEditionMessage(c) {
    const message = state.messages.find((m) => m.id === state.edition.id);
    if (!message) { allerA('messages'); return; }
    if (!message.lu) { message.lu = true; marquerModifie(); }

    c.appendChild(el('div', { class: 'fil-ariane' }, el('a', { href: '#', onclick: (e) => { e.preventDefault(); allerA('messages'); } }, 'Messages'), ' / ' + message.nom));
    c.appendChild(el('div', { class: 'entete-vue' }, el('h1', {}, message.nom)));

    const mise = el('div', { class: 'mise-en-page-edition' });
    const panneau = el('div', { class: 'panneau-form' },
      el('div', { class: 'champ' }, el('label', {}, 'Message'), el('p', { style: { whiteSpace: 'pre-wrap', lineHeight: '1.6' } }, message.message)));
    mise.appendChild(el('div', {}, el('div', { class: 'onglets-form' }, el('button', { class: 'actif' }, 'Détail')), panneau));

    const lateral = el('div', {},
      el('div', { class: 'widget-lateral' },
        el('h3', {}, 'Expéditeur'),
        el('div', { class: 'champ-aide-texte' }, message.email),
        el('div', { class: 'champ-aide-texte' }, formaterDate(message.dateEnvoi)),
        el('a', { class: 'bouton-secondaire', href: 'mailto:' + message.email, style: { display: 'block', marginTop: '10px', textAlign: 'center' } }, '✉️ Répondre par email')),
      el('div', { class: 'widget-lateral' },
        champToggle('Marquer comme lu', message.lu, (v) => { message.lu = v; marquerModifie(); rafraichirContenu(); })));
    mise.appendChild(lateral);
    c.appendChild(mise);
  }

  // -------------------------------------------------- NEWSLETTER (inscription depuis le pied de page du site public)

  function rendreListeNewsletter(c) {
    c.appendChild(el('div', { class: 'entete-vue' }, el('h1', {}, 'Newsletter'),
      el('button', {
        class: 'bouton-secondaire',
        onclick: () => {
          const lignes = ['email,date'].concat(state.abonnesNewsletter.map((a) => a.email + ',' + new Date(a.date).toISOString().slice(0, 10)));
          telechargerFichierTexte(lignes.join('\n'), 'newsletter-' + slugify(state.reglages.nomSite) + '.csv', 'text/csv');
        },
      }, '⬇ Exporter en CSV')));
    c.appendChild(champAide('Formulaire d’inscription visible dans le pied de page du site public. Liste exportable pour l’envoyer vers votre outil d’emailing habituel (Brevo, Mailchimp…) — l’envoi d’emails lui-même n’est pas géré ici.'));

    const items = state.abonnesNewsletter.slice().sort((a, b) => (b.date || 0) - (a.date || 0));
    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, 'Aucun abonné pour le moment.')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Email'), el('th', {}, 'Inscrit le'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((a) => {
      corps.appendChild(el('tr', {},
        el('td', {}, a.email),
        el('td', {}, formaterDate(a.date)),
        el('td', {}, el('button', { class: 'suppr', onclick: () => { if (!window.confirm('Désinscrire ' + a.email + ' ?')) return; state.abonnesNewsletter = state.abonnesNewsletter.filter((x) => x.id !== a.id); marquerModifie(); rafraichirContenu(); } }, 'Désinscrire'))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  // -------------------------------------------------- PANIERS ABANDONNÉS
  // Enregistrés depuis le site public dès qu'un visiteur renseigne son email au moment de
  // commander sans finaliser (voir rendu-backoffice.js) : pas d'email de relance automatique sans
  // serveur, mais de quoi recontacter la personne soi-même pendant qu'elle est encore chaude.

  function rendreListePaniersAbandonnes(c) {
    c.appendChild(el('div', { class: 'entete-vue' }, el('h1', {}, 'Paniers abandonnés')));
    c.appendChild(champAide('Dès qu’un visiteur renseigne son email dans le tunnel de commande sans aller jusqu’au bout, son panier apparaît ici — contactez-le pendant qu’il est encore intéressé. Un panier disparaît automatiquement de cette liste s’il finalise sa commande.'));

    const items = state.paniersAbandonnes.slice().sort((a, b) => (b.date || 0) - (a.date || 0));
    const tableCarte = el('div', { class: 'table-carte' });
    if (!items.length) { tableCarte.appendChild(el('div', { class: 'vide-liste' }, 'Aucun panier abandonné pour le moment — tant mieux !')); c.appendChild(tableCarte); return; }
    const table = el('table', { class: 'table-liste' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Email'), el('th', {}, 'Panier'), el('th', {}, 'Montant'), el('th', {}, 'Laissé le'), el('th', {}, 'Actions'))));
    const corps = el('tbody', {});
    items.forEach((p) => {
      const montant = (p.lignes || []).reduce((s, l) => s + l.prixUnitaire * l.quantite, 0);
      const resume = (p.lignes || []).map((l) => l.quantite + '× ' + l.nom).join(', ');
      corps.appendChild(el('tr', {},
        el('td', {}, p.email),
        el('td', {}, resume),
        el('td', {}, montant.toFixed(2) + ' €'),
        el('td', {}, formaterDate(p.date)),
        el('td', {}, el('div', { class: 'actions-ligne' },
          el('a', { class: 'bouton-secondaire', href: 'mailto:' + p.email }, '✉️ Contacter'),
          el('button', { class: 'suppr', onclick: () => { state.paniersAbandonnes = state.paniersAbandonnes.filter((x) => x.id !== p.id); marquerModifie(); rafraichirContenu(); } }, 'Retirer')))));
    });
    table.appendChild(corps);
    tableCarte.appendChild(table);
    c.appendChild(tableCarte);
  }

  // -------------------------------------------------- APPARENCE (header / footer / menus)

  function rendreApparence(c) {
    c.appendChild(el('div', { class: 'entete-vue' }, el('h1', {}, 'Apparence'),
      el('button', { class: 'bouton-principal', onclick: () => { flusherSauvegarde(); toast('✓ Apparence enregistrée'); } }, 'Enregistrer')));

    const header = state.apparence.header;
    const footer = state.apparence.footer;
    const maj = () => marquerModifie();

    const carteTheme = el('div', { class: 'carte' }, el('h2', {}, 'Thème'),
      champAide('Choisissez l’apparence par défaut du site. Un visiteur qui bascule lui-même le thème (icône 🌙/☀️ dans l’en-tête) garde son choix, quel que soit ce réglage.'));
    carteTheme.appendChild(champSelect('Apparence du site', [
      { label: 'Clair', valeur: 'clair' },
      { label: 'Sombre', valeur: 'sombre' },
      { label: 'Automatique (selon l’appareil du visiteur)', valeur: 'auto' },
    ], state.apparence.theme || 'clair', (v) => { state.apparence.theme = v; maj(); }));
    c.appendChild(carteTheme);

    const carteHeader = el('div', { class: 'carte' }, el('h2', {}, 'En-tête du site'));
    carteHeader.appendChild(el('div', { class: 'champ-inline' },
      champTexte('Texte du logo', header.logoTexte, (v) => { header.logoTexte = v; maj(); }),
      champTexte('Lien du logo', header.logoUrl, (v) => { header.logoUrl = v; maj(); })));
    carteHeader.appendChild(el('div', { class: 'champ' }, el('label', {}, 'Menu de navigation'), rendreListeLiensReordonnable(header.menu, maj)));
    c.appendChild(carteHeader);

    const carteFooter = el('div', { class: 'carte' }, el('h2', {}, 'Pied de page'));
    const colonnesConteneur = el('div', {});
    footer.colonnes.forEach((colonne, i) => {
      const carteColonne = el('div', { class: 'colonne-footer-carte' });
      const titreInput = el('input', { type: 'text', placeholder: 'Titre de la colonne', value: colonne.titre });
      titreInput.addEventListener('input', () => { colonne.titre = titreInput.value; maj(); });
      const retirerColonne = el('button', { class: 'retirer' }, '✕');
      retirerColonne.addEventListener('click', () => { footer.colonnes.splice(i, 1); maj(); rafraichirContenu(); });
      carteColonne.appendChild(el('div', { class: 'colonne-footer-carte__entete' }, titreInput, retirerColonne));
      carteColonne.appendChild(rendreListeLiensReordonnable(colonne.liens, maj));
      colonnesConteneur.appendChild(carteColonne);
    });
    const ajouterColonne = el('button', { class: 'lien-ajouter' }, '+ Ajouter une colonne');
    ajouterColonne.addEventListener('click', () => { footer.colonnes.push({ id: uid(), titre: 'Nouvelle colonne', liens: [] }); maj(); rafraichirContenu(); });
    carteFooter.appendChild(el('div', { class: 'champ' }, el('label', {}, 'Colonnes de liens'), colonnesConteneur, ajouterColonne));
    carteFooter.appendChild(champTexte('Texte de copyright', footer.copyright, (v) => { footer.copyright = v; maj(); }));
    carteFooter.appendChild(el('div', { class: 'champ' }, el('label', {}, 'Réseaux sociaux'), rendreListeReseaux(footer.reseaux, maj)));
    c.appendChild(carteFooter);

    const temoignages = state.apparence.temoignages;
    const carteTemoignages = el('div', { class: 'carte' }, el('h2', {}, 'Témoignages clients'));
    carteTemoignages.appendChild(rendreListeTemoignages(temoignages, maj));
    const ajouterTemoignage = el('button', { class: 'lien-ajouter' }, '+ Ajouter un témoignage');
    ajouterTemoignage.addEventListener('click', () => { temoignages.push({ id: uid(), nom: '', role: '', texte: '', note: 5 }); maj(); rafraichirContenu(); });
    carteTemoignages.appendChild(ajouterTemoignage);
    c.appendChild(carteTemoignages);

    const chiffresCles = state.apparence.chiffresCles;
    const carteChiffres = el('div', { class: 'carte' }, el('h2', {}, 'Chiffres clés'), champAide('Affichés en bandeau de statistiques sur le site public (ex. "15 ans d’expérience").'));
    carteChiffres.appendChild(rendreListeChiffresCles(chiffresCles, maj));
    const ajouterChiffre = el('button', { class: 'lien-ajouter' }, '+ Ajouter un chiffre');
    ajouterChiffre.addEventListener('click', () => { chiffresCles.push({ id: uid(), valeur: '', libelle: '' }); maj(); rafraichirContenu(); });
    carteChiffres.appendChild(ajouterChiffre);
    c.appendChild(carteChiffres);
  }

  function rendreListeChiffresCles(liste, maj) {
    return rendreListeReordonnable(liste, maj, (ch) => {
      const valeurInput = el('input', { type: 'text', placeholder: 'Valeur (ex. 15 ans)', value: ch.valeur, style: { flex: '1' } });
      valeurInput.addEventListener('input', () => { ch.valeur = valeurInput.value; maj(); });
      const libelleInput = el('input', { type: 'text', placeholder: 'Libellé (ex. d’expérience)', value: ch.libelle, style: { flex: '2' } });
      libelleInput.addEventListener('input', () => { ch.libelle = libelleInput.value; maj(); });
      return [valeurInput, libelleInput];
    });
  }

  function rendreListeTemoignages(liste, maj) {
    return rendreListeReordonnable(liste, maj, (t) => {
      const nomInput = el('input', { type: 'text', placeholder: 'Nom', value: t.nom, style: { flex: '1' } });
      nomInput.addEventListener('input', () => { t.nom = nomInput.value; maj(); });
      const roleInput = el('input', { type: 'text', placeholder: 'Rôle / entreprise', value: t.role, style: { flex: '1' } });
      roleInput.addEventListener('input', () => { t.role = roleInput.value; maj(); });
      const texteInput = el('textarea', { placeholder: 'Témoignage', style: { minHeight: '60px' } }, t.texte ?? '');
      texteInput.addEventListener('input', () => { t.texte = texteInput.value; maj(); });
      const noteInput = el('input', { type: 'number', min: '1', max: '5', value: t.note ?? 5, style: { width: '60px' } });
      noteInput.addEventListener('input', () => { t.note = Math.max(1, Math.min(5, Number(noteInput.value) || 1)); maj(); });
      return [el('div', { class: 'temoignage-champs' },
        el('div', { style: { display: 'flex', gap: '10px', marginBottom: '6px' } }, nomInput, roleInput),
        texteInput,
        el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' } }, el('label', { style: { fontSize: '.8rem', color: 'var(--texte-discret)' } }, 'Note (1 à 5) :'), noteInput))];
    });
  }

  // Glisser-déposer natif (HTML5 drag & drop) pour réordonner, comme WordPress/PrestaShop : la poignée ⠿ déclenche le
  // drag, chaque ligne sert de zone de dépôt — plus fiable que de rendre toute la ligne draggable (conflit avec la
  // sélection de texte dans les champs).
  function rendreListeReordonnable(liste, maj, construireLigne) {
    const conteneur = el('div', {});
    let indexGlisse = null;
    liste.forEach((item, i) => {
      const poignee = el('span', { class: 'poignee-glisser', draggable: 'true', title: 'Glisser pour réordonner' }, '⠿');
      const retirer = el('button', { class: 'retirer' }, '✕');
      retirer.addEventListener('click', () => { liste.splice(i, 1); maj(); rafraichirContenu(); });
      const ligne = el('div', { class: 'liste-repetee__item' }, poignee, ...construireLigne(item, maj), retirer);

      poignee.addEventListener('dragstart', (e) => { indexGlisse = i; e.dataTransfer.effectAllowed = 'move'; ligne.classList.add('en-glissement'); });
      poignee.addEventListener('dragend', () => { ligne.classList.remove('en-glissement'); indexGlisse = null; });
      ligne.addEventListener('dragover', (e) => { if (indexGlisse !== null) { e.preventDefault(); ligne.classList.add('survol-glisser'); } });
      ligne.addEventListener('dragleave', () => ligne.classList.remove('survol-glisser'));
      ligne.addEventListener('drop', (e) => {
        e.preventDefault();
        ligne.classList.remove('survol-glisser');
        if (indexGlisse === null || indexGlisse === i) return;
        const [deplace] = liste.splice(indexGlisse, 1);
        liste.splice(i, 0, deplace);
        maj();
        rafraichirContenu();
      });
      conteneur.appendChild(ligne);
    });
    return conteneur;
  }

  function rendreListeLiensReordonnable(liste, maj) {
    const conteneur = rendreListeReordonnable(liste, maj, (lien) => {
      const labelInput = el('input', { type: 'text', placeholder: 'Libellé', value: lien.label });
      labelInput.addEventListener('input', () => { lien.label = labelInput.value; maj(); });
      const urlInput = el('input', { type: 'text', placeholder: 'URL', value: lien.url });
      urlInput.addEventListener('input', () => { lien.url = urlInput.value; maj(); });
      return [labelInput, urlInput];
    });
    const ajouter = el('button', { class: 'lien-ajouter' }, '+ Ajouter un lien');
    ajouter.addEventListener('click', () => { liste.push({ id: uid(), label: 'Nouveau lien', url: '#' }); maj(); rafraichirContenu(); });
    conteneur.appendChild(ajouter);
    return conteneur;
  }

  function rendreListeReseaux(liste, maj) {
    const conteneur = rendreListeReordonnable(liste, maj, (r) => {
      const plateformeInput = el('input', { type: 'text', placeholder: 'Plateforme (ex. Instagram)', value: r.plateforme });
      plateformeInput.addEventListener('input', () => { r.plateforme = plateformeInput.value; maj(); });
      const urlInput = el('input', { type: 'text', placeholder: 'URL', value: r.url });
      urlInput.addEventListener('input', () => { r.url = urlInput.value; maj(); });
      return [plateformeInput, urlInput];
    });
    const ajouter = el('button', { class: 'lien-ajouter' }, '+ Ajouter un réseau social');
    ajouter.addEventListener('click', () => { liste.push({ id: uid(), plateforme: '', url: '' }); maj(); rafraichirContenu(); });
    conteneur.appendChild(ajouter);
    return conteneur;
  }

  // -------------------------------------------------- RÉGLAGES

  function rendreReglages(c) {
    c.appendChild(el('div', { class: 'entete-vue' }, el('h1', {}, 'Réglages'),
      el('button', { class: 'bouton-principal', onclick: () => { flusherSauvegarde(); toast('✓ Réglages enregistrés'); } }, 'Enregistrer')));
    const maj = () => { marquerModifie(); document.getElementById('nom-site-barre').textContent = state.reglages.nomSite; };
    c.appendChild(el('div', { class: 'carte' }, el('h2', {}, 'Identité du site'),
      champTexte('Nom du site', state.reglages.nomSite, (v) => { state.reglages.nomSite = v; maj(); }),
      champTextarea('Description / slogan', state.reglages.description, (v) => { state.reglages.description = v; maj(); }),
      champAide("La charte graphique (couleurs, police) du contenu publié se règle dans le Constructeur, onglet « Réglages du site ».")));

    c.appendChild(el('div', { class: 'carte' }, el('h2', {}, 'Référencement (SEO) & mise en ligne'),
      champAide('Sans adresse réelle pas de visite, et sans visite pas de commande : une fois votre site hébergé sur son vrai domaine, indiquez-le ici pour générer un plan du site (sitemap.xml) et un robots.txt corrects, à déposer à la racine de votre hébergement — ce module étant 100% statique, il ne peut pas les publier lui-même automatiquement.'),
      champTexte('Adresse du site une fois en ligne (ex. https://lefournildeclaire.fr)', state.reglages.domaine, (v) => { state.reglages.domaine = v; maj(); }),
      (() => {
        const boutonSitemap = el('button', { class: 'bouton-secondaire', style: { marginRight: '8px' }, onclick: () => telechargerFichierTexte(genererSitemapXML(), 'sitemap.xml', 'application/xml') }, '⬇ Télécharger sitemap.xml');
        const boutonRobots = el('button', { class: 'bouton-secondaire', onclick: () => telechargerFichierTexte(genererRobotsTxt(), 'robots.txt', 'text/plain') }, '⬇ Télécharger robots.txt');
        return el('div', { class: 'champ' }, boutonSitemap, boutonRobots);
      })()));

    c.appendChild(el('div', { class: 'carte' }, el('h2', {}, 'Contact rapide'),
      champAide('Affiche des boutons flottants d’appel et WhatsApp sur toutes les pages du site public — le moyen le plus rapide pour un visiteur mobile de vous contacter directement.'),
      champTexte('Téléphone (pour l’appel en un clic)', state.reglages.telephoneContact, (v) => { state.reglages.telephoneContact = v; maj(); }),
      champTexte('Numéro WhatsApp (optionnel, format international sans espaces, ex. 33612345678)', state.reglages.whatsapp, (v) => { state.reglages.whatsapp = v; maj(); })));

    c.appendChild(el('div', { class: 'carte' }, el('h2', {}, 'Commandes en ligne'),
      champAide('Le site public permet déjà à vos visiteurs d’ajouter des produits au panier et de passer commande (Nos pains → 🛒 Ajouter au panier). Il n’y a pas de passerelle de paiement intégrée : les commandes arrivent dans Commandes avec le statut « Attente de paiement », et le règlement se fait par le moyen que vous indiquez ci-dessous.'),
      champTextarea('Instructions affichées au client au moment de commander', state.reglages.instructionsCommande, (v) => { state.reglages.instructionsCommande = v; maj(); }),
      champTexte('Lien de paiement en ligne (optionnel — Stripe Payment Link, PayPal.me…)', state.reglages.lienPaiementEnLigne, (v) => { state.reglages.lienPaiementEnLigne = v; maj(); }),
      champAide('S’il est renseigné, un bouton « Payer en ligne ↗ » apparaît au client lors de la validation de sa commande.'),
      el('div', { class: 'champ-inline' },
        champNombre('Frais de livraison (€, 0 = pas de frais de livraison proposés)', state.reglages.fraisLivraison, (v) => { state.reglages.fraisLivraison = v; maj(); }),
        champNombre('Livraison gratuite à partir de (€)', state.reglages.seuilLivraisonGratuite, (v) => { state.reglages.seuilLivraisonGratuite = v; maj(); })),
      champAide('Si des frais sont renseignés, ils s’ajoutent au total de la commande au-dessous du seuil de gratuité — sinon la livraison apparaît offerte.'),
      champSelect('Position du panier', [
        { label: 'Tiroir à droite (par défaut)', valeur: 'droite' },
        { label: 'Tiroir à gauche', valeur: 'gauche' },
        { label: 'Page entière', valeur: 'pleine' },
      ], state.reglages.panierPosition || 'droite', (v) => { state.reglages.panierPosition = v; maj(); })));

    c.appendChild(el('div', { class: 'carte' }, el('h2', {}, 'Langues'),
      champSelect('Langue secondaire', [
        { label: 'Aucune (site en une seule langue)', valeur: '' },
        ...Object.keys(LANGUES_DISPONIBLES).map((code) => ({ label: LANGUES_DISPONIBLES[code], valeur: code })),
      ], state.reglages.langueSecondaire || '', (v) => { state.reglages.langueSecondaire = v || null; maj(); rafraichirContenu(); }),
      champAide('Une fois activée, un onglet « Traduction » apparaît sur chaque page et article, et un sélecteur de langue s’affiche sur le site public (comme aardesign.fr en FR/EN).')));

    c.appendChild(el('div', { class: 'carte' }, el('h2', {}, '🎁 Programme de fidélité'),
      champToggle('Activer le programme de fidélité', state.reglages.fideliteActive, (v) => { state.reglages.fideliteActive = v; maj(); rafraichirContenu(); }),
      state.reglages.fideliteActive ? el('div', {},
        el('div', { class: 'champ-inline' },
          champNombre('Points gagnés par euro dépensé', state.reglages.fidelitePointsParEuro, (v) => { state.reglages.fidelitePointsParEuro = v; maj(); }),
          champNombre('Points nécessaires pour une récompense', state.reglages.fideliteSeuil, (v) => { state.reglages.fideliteSeuil = v; maj(); })),
        champNombre('Valeur de la récompense (€)', state.reglages.fideliteValeur, (v) => { state.reglages.fideliteValeur = v; maj(); }),
        champAide('À chaque commande en ligne, le client gagne des points. Une fois le seuil atteint, la récompense s’applique automatiquement à sa commande suivante (repérée par son email) et le seuil est déduit de son solde.')) : null));

    c.appendChild(el('div', { class: 'carte' }, el('h2', {}, '💬 Pop-up de bienvenue'),
      champToggle('Afficher un pop-up aux nouveaux visiteurs', state.reglages.popupActif, (v) => { state.reglages.popupActif = v; maj(); rafraichirContenu(); }),
      state.reglages.popupActif ? el('div', {},
        champTexte('Titre', state.reglages.popupTitre, (v) => { state.reglages.popupTitre = v; maj(); }),
        champTextarea('Message', state.reglages.popupMessage, (v) => { state.reglages.popupMessage = v; maj(); }),
        champSelect('Code promo à mettre en avant (optionnel)', [
          { label: 'Aucun', valeur: '' },
          ...state.codesPromo.filter((p) => p.actif && (!p.dateExpiration || p.dateExpiration >= new Date().toISOString().slice(0, 10))).map((p) => ({ label: p.code, valeur: p.code })),
        ], state.reglages.popupCodePromo || '', (v) => { state.reglages.popupCodePromo = v; maj(); }),
        champAide('Affiché une seule fois par visiteur (son navigateur retient qu’il l’a déjà vu).')) : null));

    c.appendChild(rendreCarteSauvegardeDonnees());
  }

  // Export/import JSON de toutes les données du backoffice : tout vit en localStorage, donc une vraie sauvegarde/restauration évite une perte de données irréversible.
  function telechargerFichierTexte(contenu, nomFichier, type) {
    const blob = new Blob([contenu], { type });
    const url = URL.createObjectURL(blob);
    const lien = el('a', { href: url, download: nomFichier });
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    URL.revokeObjectURL(url);
    toast('✓ ' + nomFichier + ' téléchargé');
  }
  function echapperXML(texte) { return (texte || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function genererSitemapXML() {
    const domaine = (state.reglages.domaine || '').trim().replace(/\/+$/, '');
    const base = domaine || 'https://votre-domaine.fr';
    const aujourdHui = new Date().toISOString().slice(0, 10);
    const urls = [{ loc: base + '/', lastmod: aujourdHui }];
    state.pages.filter((p) => !p.supprime && p.statut === 'publie' && p.slug !== '/').forEach((p) => {
      urls.push({ loc: base + '/?page=' + encodeURIComponent(p.slug), lastmod: new Date(p.dateModif || Date.now()).toISOString().slice(0, 10) });
    });
    state.articles.filter((a) => !a.supprime && a.statut === 'publie').forEach((a) => {
      urls.push({ loc: base + '/?article=' + encodeURIComponent(a.id), lastmod: new Date(a.dateModif || Date.now()).toISOString().slice(0, 10) });
    });
    state.produits.filter((p) => !p.supprime && p.statut === 'actif').forEach((p) => {
      urls.push({ loc: base + '/?produit=' + encodeURIComponent(p.id), lastmod: new Date(p.dateModif || Date.now()).toISOString().slice(0, 10) });
    });
    const lignes = urls.map((u) => '  <url>\n    <loc>' + echapperXML(u.loc) + '</loc>\n    <lastmod>' + u.lastmod + '</lastmod>\n  </url>').join('\n');
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + lignes + '\n</urlset>\n';
  }
  function genererRobotsTxt() {
    const domaine = (state.reglages.domaine || '').trim().replace(/\/+$/, '') || 'https://votre-domaine.fr';
    return 'User-agent: *\nAllow: /\n\nSitemap: ' + domaine + '/sitemap.xml\n';
  }

  function rendreCarteSauvegardeDonnees() {
    const boutonExporter = el('button', { class: 'bouton-secondaire', onclick: () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const lien = el('a', { href: url, download: 'backoffice-' + slugify(state.reglages.nomSite) + '-' + new Date().toISOString().slice(0, 10) + '.json' });
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      URL.revokeObjectURL(url);
      try { localStorage.setItem('backoffice:derniere-sauvegarde', String(Date.now())); } catch (e) { /* tant pis, juste le rappel qui sera imprécis */ }
      toast('✓ Export téléchargé');
      rafraichirContenu();
    } }, '⬇ Exporter les données (JSON)');

    const champFichier = el('input', { type: 'file', accept: 'application/json', style: { display: 'none' } });
    champFichier.addEventListener('change', () => {
      const fichier = champFichier.files[0];
      if (!fichier) return;
      const lecteur = new FileReader();
      lecteur.onload = () => {
        let donnees;
        try { donnees = JSON.parse(lecteur.result); } catch (e) { toast('✗ Fichier invalide'); return; }
        if (!window.confirm('Importer ce fichier remplacera toutes les données actuelles (pages, articles, produits, commandes, clients…). Continuer ?')) return;
        // Repart d'un état par défaut avant d'appliquer les données importées : un export plus
        // ancien, dépourvu d'une clé ajoutée depuis (medias, messages, codesPromo...), ne doit pas
        // laisser cette clé à son ancienne valeur dans `state` — l'import doit vraiment tout remplacer.
        Object.assign(state, etatInitial(), donnees);
        marquerModifie();
        flusherSauvegarde();
        toast('✓ Données importées');
        allerA('tableau-de-bord');
      };
      lecteur.readAsText(fichier);
      champFichier.value = '';
    });
    const boutonImporter = el('button', { class: 'bouton-secondaire', onclick: () => champFichier.click() }, '⬆ Importer des données');

    let texteDerniereSauvegarde = 'Aucune sauvegarde JSON n’a encore été faite.';
    try {
      const derniere = localStorage.getItem('backoffice:derniere-sauvegarde');
      if (derniere) texteDerniereSauvegarde = 'Dernière sauvegarde : ' + formaterDate(Number(derniere)) + '.';
    } catch (e) { /* stockage indisponible */ }

    return el('div', { class: 'carte' }, el('h2', {}, 'Sauvegarde des données'),
      el('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } }, boutonExporter, boutonImporter, champFichier),
      champAide('Toutes les données de ce backoffice sont stockées uniquement dans ce navigateur. Exportez régulièrement une copie de sauvegarde. ' + texteDerniereSauvegarde));
  }

  // -------------------------------------------------- amorçage

  document.querySelectorAll('.nav-laterale__item').forEach((b) => {
    b.addEventListener('click', () => allerA(b.dataset.vue));
  });
  document.getElementById('bouton-bascule-nav').addEventListener('click', () => document.querySelector('.admin').classList.toggle('nav-ouverte'));
  document.getElementById('bouton-enregistrer').addEventListener('click', () => { flusherSauvegarde(); toast('✓ Enregistré'); });

  const menuCreerListe = document.getElementById('menu-creer-liste');
  document.getElementById('bouton-creer').addEventListener('click', (e) => { e.stopPropagation(); menuCreerListe.hidden = !menuCreerListe.hidden; });
  menuCreerListe.querySelectorAll('[data-creer]').forEach((b) => {
    b.addEventListener('click', () => {
      menuCreerListe.hidden = true;
      if (b.dataset.creer === 'page') creerPage();
      else if (b.dataset.creer === 'article') creerArticle();
      else if (b.dataset.creer === 'evenement') creerEvenement();
      else if (b.dataset.creer === 'projet') creerProjet();
      else if (b.dataset.creer === 'produit') creerProduit();
      else if (b.dataset.creer === 'codepromo') creerCodePromo();
    });
  });
  document.addEventListener('click', () => { menuCreerListe.hidden = true; });

  allerA('tableau-de-bord');
  document.getElementById('nom-site-barre').textContent = state.reglages.nomSite;
})();
