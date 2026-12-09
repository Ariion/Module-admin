/**
 * Relie le site public (demo/index.html) au backoffice : quand des données existent dans
 * backoffice:etat (même navigateur que l'admin — tout est en localStorage, il n'y a pas de
 * serveur central ici), le site se rend à partir de ces données plutôt que du contenu statique
 * écrit dans le HTML. Sans backoffice:etat (premier visiteur, autre navigateur), la page reste
 * exactement la démonstration statique d'origine, éditable au clic par moteur/edit.js.
 *
 * Doit s'exécuter AVANT moteur/edit.js : les éléments repris ici perdent leur attribut
 * data-edit (ils sont désormais pilotés par le backoffice, pas par un clic direct sur la page).
 */
(function () {
  'use strict';

  function el(tag, props, ...enfants) {
    const noeud = document.createElement(tag);
    if (props) {
      for (const k in props) {
        if (k === 'class') noeud.className = props[k];
        else if (k === 'html') noeud.innerHTML = props[k];
        else if (props[k] !== undefined && props[k] !== null) noeud.setAttribute(k, props[k]);
      }
    }
    enfants.flat().forEach((c) => {
      if (c == null) return;
      noeud.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(c) : c);
    });
    return noeud;
  }

  function piloteParBackoffice(el) { el.removeAttribute('data-edit'); }

  // Somme de lignes {prixUnitaire, quantite} : panier, sous-total avant frais/réduction, ou total
  // d'une commande déjà enregistrée (ses lignes de réduction/livraison/fidélité ont alors un
  // prixUnitaire négatif ou positif, déjà inclus dans ses lignes).
  function sommeLignes(lignes) { return (lignes || []).reduce((s, l) => s + l.prixUnitaire * l.quantite, 0); }

  // Lecture/écriture de backoffice:etat à chaud, fraîches à chaque appel (pas la variable `state`
  // chargée une fois au début de ce fichier) : nécessaire partout où ce script écrit lui-même dans
  // backoffice:etat (newsletter, avis, panier abandonné, commande, fidélité...), pour ne jamais
  // écraser une donnée ajoutée entre-temps par un autre onglet ou un rechargement du backoffice.
  function lireEtatBackoffice() {
    try { return JSON.parse(localStorage.getItem('backoffice:etat')) || {}; } catch (err) { return {}; }
  }
  function ecrireEtatBackoffice(etat) {
    try { localStorage.setItem('backoffice:etat', JSON.stringify(etat)); return true; } catch (err) { return false; }
  }

  // Formulaire de contact : doit fonctionner même sans aucune donnée backoffice existante
  // (premier visiteur), donc câblé avant tout retour anticipé plus bas. Écrit directement dans
  // backoffice:etat — sans backend, c'est le seul endroit où un message peut atterrir : relu par
  // le backoffice la prochaine fois qu'il est ouvert dans CE navigateur.
  const formulaireContact = document.getElementById('formulaire-contact');
  if (formulaireContact) {
    formulaireContact.addEventListener('submit', (e) => {
      e.preventDefault();
      const nom = formulaireContact.nom.value.trim();
      const email = formulaireContact.email.value.trim();
      const message = formulaireContact.message.value.trim();
      if (!nom || !email || !message) return;
      const etatActuel = lireEtatBackoffice();
      if (!Array.isArray(etatActuel.messages)) etatActuel.messages = [];
      etatActuel.messages.push({ id: 'msg' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), nom, email, message, lu: false, dateEnvoi: Date.now() });
      const confirmation = document.getElementById('contact-confirmation');
      if (!ecrireEtatBackoffice(etatActuel)) {
        if (confirmation) { confirmation.hidden = false; confirmation.className = 'formulaire-contact__confirmation erreur'; confirmation.textContent = '✗ Échec de l’envoi (stockage plein). Réessayez, ou contactez-nous par téléphone.'; }
        return;
      }
      formulaireContact.reset();
      if (confirmation) { confirmation.hidden = false; confirmation.className = 'formulaire-contact__confirmation'; confirmation.textContent = '✓ Message envoyé, merci ! Nous revenons vers vous rapidement.'; }
    });
  }

  // Newsletter : même principe que le formulaire de contact, fonctionne sans backoffice:etat
  // existant. Dédoublonnée par email ; pas d'envoi d'emails réel, juste une liste exportable
  // depuis le backoffice (Marketing → Newsletter).
  const formulaireNewsletter = document.getElementById('formulaire-newsletter');
  if (formulaireNewsletter) {
    formulaireNewsletter.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = formulaireNewsletter.email.value.trim();
      if (!email) return;
      const etatActuel = lireEtatBackoffice();
      if (!Array.isArray(etatActuel.abonnesNewsletter)) etatActuel.abonnesNewsletter = [];
      const dejaInscrit = etatActuel.abonnesNewsletter.some((a) => (a.email || '').toLowerCase() === email.toLowerCase());
      if (!dejaInscrit) etatActuel.abonnesNewsletter.push({ id: 'abo' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), email, date: Date.now() });
      const confirmation = document.getElementById('newsletter-confirmation');
      if (!ecrireEtatBackoffice(etatActuel)) {
        if (confirmation) { confirmation.hidden = false; confirmation.className = 'formulaire-newsletter__confirmation erreur'; confirmation.textContent = '✗ Échec de l’inscription, réessayez.'; }
        return;
      }
      formulaireNewsletter.reset();
      if (confirmation) { confirmation.hidden = false; confirmation.className = 'formulaire-newsletter__confirmation'; confirmation.textContent = '✓ Merci, vous êtes abonné(e) !'; }
    });
  }

  let state;
  try {
    const brut = localStorage.getItem('backoffice:etat');
    if (!brut) return;
    state = JSON.parse(brut);
  } catch (e) { return; }
  if (!state || typeof state !== 'object') return;

  // -------------------------------------------------- langue (traduction basique, une langue secondaire au choix)
  // Même principe que ?page= / ?article= : pas de vrai routage, donc ?lang=<code> porte la langue demandée.
  const langueSecondaire = state.reglages && state.reglages.langueSecondaire;
  const langueDemandee = new URLSearchParams(location.search).get('lang');
  const langActive = (langueSecondaire && langueDemandee === langueSecondaire) ? langueDemandee : null;
  function t(item, champ) {
    if (langActive && item && item.traductions && item.traductions[langActive] && item.traductions[langActive][champ]) {
      return item.traductions[langActive][champ];
    }
    return item ? item[champ] : '';
  }
  function conserverLangue(url) {
    if (!langActive) return url;
    return url + (url.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(langActive);
  }
  const selecteurLangue = document.getElementById('selecteur-langue');
  if (selecteurLangue && langueSecondaire) {
    const params = new URLSearchParams(location.search);
    params.delete('lang');
    const qsPrincipale = params.toString();
    params.set('lang', langueSecondaire);
    const qsSecondaire = params.toString();
    const lienPrincipale = document.getElementById('lien-lang-principale');
    const lienSecondaire = document.getElementById('lien-lang-secondaire');
    lienPrincipale.href = 'index.html' + (qsPrincipale ? '?' + qsPrincipale : '');
    lienSecondaire.href = 'index.html?' + qsSecondaire;
    lienSecondaire.textContent = langueSecondaire.toUpperCase();
    lienPrincipale.classList.toggle('actif', !langActive);
    lienSecondaire.classList.toggle('actif', !!langActive);
    selecteurLangue.hidden = false;
  }

  // -------------------------------------------------- en-tête (nom du site + menu)
  if (state.apparence && state.apparence.header) {
    const header = state.apparence.header;
    const marque = document.getElementById('marque-site');
    if (marque && header.logoTexte) {
      marque.textContent = header.logoTexte;
      piloteParBackoffice(marque);
    }
    const nav = document.getElementById('nav-principale');
    if (nav && Array.isArray(header.menu) && header.menu.length) {
      nav.innerHTML = '';
      header.menu.forEach((lien) => nav.appendChild(el('a', { href: lien.url || '#' }, lien.label || '')));
    }
  }

  // -------------------------------------------------- chiffres clés
  const grilleChiffres = document.getElementById('grille-chiffres');
  if (grilleChiffres && state.apparence && Array.isArray(state.apparence.chiffresCles)) {
    const chiffres = state.apparence.chiffresCles.filter((ch) => ch.valeur && ch.libelle);
    if (chiffres.length) {
      grilleChiffres.innerHTML = '';
      chiffres.forEach((ch) => {
        grilleChiffres.appendChild(el('div', { class: 'chiffre-item' },
          el('div', { class: 'chiffre-item__valeur' }, ch.valeur),
          el('div', { class: 'chiffre-item__libelle' }, ch.libelle)));
      });
      document.getElementById('chiffres-cles-backoffice').style.display = 'block';
    }
  }

  // -------------------------------------------------- page affichée (contenu géré dans Pages)
  // Sans vrai serveur, impossible de router par chemin : la page demandée se passe en
  // ?page=<slug>, comme le génère le lien "↗ Aperçu" du backoffice. Sans paramètre, page d'accueil.
  const slugDemande = new URLSearchParams(location.search).get('page');
  const pageAffichee = Array.isArray(state.pages) && state.pages.find((p) =>
    !p.supprime && p.statut === 'publie' && p.slug === (slugDemande || '/'));
  if (pageAffichee && pageAffichee.contenu && pageAffichee.contenu.trim()) {
    const section = document.getElementById('a-propos-backoffice');
    const titre = document.getElementById('a-propos-titre');
    const contenu = document.getElementById('a-propos-contenu');
    if (section && titre && contenu) {
      titre.textContent = t(pageAffichee, 'titre') || '';
      contenu.innerHTML = t(pageAffichee, 'contenu');
      if (pageAffichee.type === 'vente' && pageAffichee.ctaTexte) {
        contenu.appendChild(el('p', {}, el('a', { class: 'bouton', href: pageAffichee.ctaLien || '#' }, pageAffichee.ctaTexte)));
      }
      section.style.display = 'block';
      // Seulement pour un lien direct vers une page précise (?page=slug) : la page d'accueil
      // (sans paramètre) doit rester en haut, pas sauter par-dessus le hero vers ce contenu.
      if (slugDemande) section.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    if (pageAffichee.metaTitre) document.title = pageAffichee.metaTitre;
    if (pageAffichee.metaDescription) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) { meta = el('meta', { name: 'description' }); document.head.appendChild(meta); }
      meta.setAttribute('content', pageAffichee.metaDescription);
    }
  }

  // -------------------------------------------------- panier & commande (boutique en ligne)
  // Pas de serveur de paiement ici : la commande est écrite directement dans backoffice:etat,
  // au même titre que les commandes créées à la main dans le module Commandes (même forme de
  // données, même statuts). Le règlement se fait par le moyen indiqué dans les instructions
  // (Réglages → Commandes en ligne), ou via un lien externe (Stripe Payment Link, PayPal.me…)
  // si le propriétaire du site en a renseigné un — il n'y a pas de passerelle de paiement intégrée.
  const CLE_PANIER = 'socle:panier';
  function idVisiteur(prefixe) { return prefixe + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function chargerPanier() {
    try { const p = JSON.parse(localStorage.getItem(CLE_PANIER)); return Array.isArray(p) ? p : []; } catch (e) { return []; }
  }
  function sauvegarderPanier(panier) {
    try { localStorage.setItem(CLE_PANIER, JSON.stringify(panier)); } catch (e) { /* stockage indisponible : tant pis */ }
  }

  const grilleProduits = document.getElementById('grille-produits');
  const boutonPanier = document.getElementById('bouton-panier');

  function ajouterAuPanier(produit, quantite, variante) {
    const panier = chargerPanier();
    const existante = panier.find((l) => l.produitId === produit.id && (l.variante || '') === (variante || ''));
    if (existante) existante.quantite += quantite;
    else {
      panier.push({
        produitId: produit.id, nom: produit.nom, variante: variante || '',
        prixUnitaire: Number(produit.prix) || 0, image: (produit.images && produit.images[0]) || '', quantite,
      });
    }
    // Ne jamais dépasser le stock affiché (toutes variantes confondues, faute de stock par
    // déclinaison) : un visiteur ne doit pas pouvoir commander plus que ce qui est disponible.
    if (Number.isFinite(produit.stock)) {
      const quantiteTotalePourCeProduit = panier.filter((l) => l.produitId === produit.id).reduce((s, l) => s + l.quantite, 0);
      if (quantiteTotalePourCeProduit > produit.stock) {
        const ligneCourante = existante || panier[panier.length - 1];
        ligneCourante.quantite = Math.max(0, ligneCourante.quantite - (quantiteTotalePourCeProduit - produit.stock));
        if (ligneCourante.quantite === 0) panier.splice(panier.indexOf(ligneCourante), 1);
      }
    }
    sauvegarderPanier(panier);
    rendreLignesPanier();
    ouvrirPanier();
  }

  // Déclinaisons + quantité + "ajouter au panier" (ou "épuisé") : partagé entre la carte de la
  // grille et la fiche produit détaillée, pour ne pas dupliquer la logique d'achat elle-même.
  function construireElementsAchat(p) {
    const elements = [];
    const selectsDeclinaisons = [];
    // Respecte le choix « Produit simple / avec déclinaisons » du back-office : un produit
    // repassé en « simple » garde parfois d'anciennes déclinaisons en mémoire (non effacées),
    // qui ne doivent plus apparaître sur la fiche publique.
    const avecDeclinaisons = p.avecDeclinaisons ?? (Array.isArray(p.declinaisons) && p.declinaisons.length > 0);
    if (avecDeclinaisons && Array.isArray(p.declinaisons) && p.declinaisons.length) {
      p.declinaisons.forEach((d) => {
        const valeurs = (d.valeurs || '').split(',').map((v) => v.trim()).filter(Boolean);
        if (!valeurs.length) return;
        const select = el('select', {}, ...valeurs.map((v) => el('option', { value: v }, v)));
        selectsDeclinaisons.push({ nom: d.nom, select });
        elements.push(el('div', { class: 'carte__declinaison' }, el('label', {}, d.nom), select));
      });
    }
    const stockSuivi = Number.isFinite(p.stock);
    const enStock = !stockSuivi || p.stock > 0;
    if (enStock) {
      const champQuantite = el('input', Object.assign({ type: 'number', class: 'carte__quantite', value: '1', min: '1' }, stockSuivi ? { max: String(p.stock) } : {}));
      const boutonAjouter = el('button', { type: 'button', class: 'carte__ajouter' }, 'Ajouter au panier');
      boutonAjouter.addEventListener('click', () => {
        let quantite = Math.max(1, parseInt(champQuantite.value, 10) || 1);
        if (stockSuivi) quantite = Math.min(quantite, p.stock);
        const variante = selectsDeclinaisons.map((s) => s.nom + ' : ' + s.select.value).join(', ');
        ajouterAuPanier(p, quantite, variante);
      });
      elements.push(el('div', { class: 'carte__ajout-ligne' }, champQuantite, boutonAjouter));
      if (stockSuivi && p.stock <= 5) elements.push(el('p', { class: 'carte__stock-bas' }, 'Plus que ' + p.stock + ' en stock'));
    } else {
      elements.push(el('p', { class: 'carte__epuise' }, 'Épuisé'));
    }
    return elements;
  }

  // Réutilisée par la grille d'accueil ET par "Vous aimerez aussi" sur la fiche produit : image et
  // titre mènent à la fiche (index.html?produit=<id>), le corps "ajouter au panier" reste local à
  // la carte pour ne pas imbriquer de bouton dans un lien.
  function construireCarteProduit(p) {
    const lien = 'index.html?produit=' + encodeURIComponent(p.id);
    const corps = [];
    if (p.nouveaute) corps.push(el('span', { class: 'carte__badge' }, 'Nouveau'));
    corps.push(el('a', { href: lien, class: 'carte__lien-titre' }, el('h3', {}, p.nom)));
    corps.push(el('p', {}, p.descriptionCourte || ''));
    const prix = Number(p.prix) || 0;
    const prixBarre = Number(p.prixBarre) || 0;
    const ligneDePrix = el('p', { class: 'carte__prix' });
    if (prixBarre > prix) ligneDePrix.appendChild(el('span', { class: 'carte__prix-barre' }, prixBarre.toFixed(2) + ' €'));
    ligneDePrix.appendChild(document.createTextNode(prix.toFixed(2) + ' €'));
    corps.push(ligneDePrix);

    return el('article', { class: 'carte' },
      el('a', { href: lien, class: 'carte__lien-image' }, el('img', { src: (p.images && p.images[0]) || '', alt: p.nom })),
      el('div', { class: 'carte__corps' }, ...corps),
      el('div', { class: 'carte__pied' }, ...construireElementsAchat(p)));
  }
  function genererGrilleProduits() {
    if (!grilleProduits || !Array.isArray(state.produits)) return;
    const produitsActifs = state.produits.filter((p) => !p.supprime && p.statut === 'actif');
    if (!produitsActifs.length) return;
    grilleProduits.innerHTML = '';
    produitsActifs.forEach((p) => grilleProduits.appendChild(construireCarteProduit(p)));
  }
  genererGrilleProduits();

  // -------------------------------------------------- fiche produit détaillée (?produit=<id>)
  const idProduitDemande = new URLSearchParams(location.search).get('produit');
  if (idProduitDemande && Array.isArray(state.produits)) {
    const produit = state.produits.find((p) => p.id === idProduitDemande && !p.supprime && p.statut === 'actif');
    const sectionProduit = document.getElementById('produit-detail-backoffice');
    if (produit && sectionProduit) {
      document.getElementById('produit-detail-titre').textContent = produit.nom;
      document.getElementById('produit-detail-description').innerHTML = produit.descriptionLongue || produit.descriptionCourte || '';

      const images = Array.isArray(produit.images) && produit.images.length ? produit.images : [''];
      const imagePrincipale = document.getElementById('produit-detail-image-principale');
      const miniatures = document.getElementById('produit-detail-miniatures');
      imagePrincipale.src = images[0];
      imagePrincipale.alt = produit.nom;
      miniatures.innerHTML = '';
      if (images.length > 1) {
        images.forEach((src, i) => {
          const miniature = el('img', { src, alt: '', class: i === 0 ? 'actif' : '' });
          miniature.addEventListener('click', () => {
            imagePrincipale.src = src;
            miniatures.querySelectorAll('img').forEach((im) => im.classList.remove('actif'));
            miniature.classList.add('actif');
          });
          miniatures.appendChild(miniature);
        });
      }

      const prix = Number(produit.prix) || 0;
      const prixBarre = Number(produit.prixBarre) || 0;
      const lignePrix = document.getElementById('produit-detail-prix');
      lignePrix.innerHTML = '';
      if (prixBarre > prix) lignePrix.appendChild(el('span', { class: 'carte__prix-barre' }, prixBarre.toFixed(2) + ' €'));
      lignePrix.appendChild(document.createTextNode(prix.toFixed(2) + ' €'));

      const avisApprouves = (produit.avis || []).filter((a) => a.approuve);
      const noteZone = document.getElementById('produit-detail-note');
      if (avisApprouves.length) {
        const moyenne = avisApprouves.reduce((s, a) => s + (Number(a.note) || 0), 0) / avisApprouves.length;
        const arrondie = Math.round(moyenne);
        noteZone.innerHTML = '';
        noteZone.appendChild(document.createTextNode('★'.repeat(arrondie) + '☆'.repeat(5 - arrondie)));
        noteZone.appendChild(el('span', { class: 'nb-avis' }, moyenne.toFixed(1) + ' · ' + avisApprouves.length + ' avis'));
        noteZone.hidden = false;
      }

      const achat = document.getElementById('produit-detail-achat');
      achat.innerHTML = '';
      construireElementsAchat(produit).forEach((elAchat) => achat.appendChild(elAchat));

      const listeAvis = document.getElementById('produit-detail-avis-liste');
      listeAvis.innerHTML = '';
      if (!avisApprouves.length) {
        listeAvis.appendChild(el('p', { class: 'avis-vide' }, 'Aucun avis pour le moment : soyez le premier à donner votre avis !'));
      } else {
        avisApprouves.slice().sort((a, b) => (b.date || 0) - (a.date || 0)).forEach((a) => {
          const note = Math.max(1, Math.min(5, Number.isFinite(Number(a.note)) ? Number(a.note) : 5));
          listeAvis.appendChild(el('div', { class: 'avis-carte' },
            el('div', { class: 'avis-carte__entete' },
              el('span', { class: 'avis-carte__nom' }, a.nom || 'Anonyme'),
              el('span', { class: 'avis-carte__etoiles' }, '★'.repeat(note) + '☆'.repeat(5 - note))),
            el('p', { class: 'avis-carte__texte' }, a.texte),
            el('div', { class: 'avis-carte__date' }, new Date(a.date).toLocaleDateString('fr-FR'))));
        });
      }

      const produitsLies = state.produits.filter((p) => p.id !== produit.id && !p.supprime && p.statut === 'actif' && p.categorieId === produit.categorieId).slice(0, 3);
      const grilleLies = document.getElementById('grille-produits-lies');
      const sectionLies = document.getElementById('produits-lies-section');
      if (produitsLies.length && grilleLies && sectionLies) {
        grilleLies.innerHTML = '';
        produitsLies.forEach((p) => grilleLies.appendChild(construireCarteProduit(p)));
        sectionLies.hidden = false;
      }

      const retourProduit = document.getElementById('produit-detail-retour');
      if (retourProduit) retourProduit.href = conserverLangue('index.html');

      sectionProduit.style.display = 'block';
      sectionProduit.scrollIntoView({ behavior: 'auto', block: 'start' });
      document.title = produit.metaTitre || produit.nom;
      if (produit.metaDescription || produit.descriptionCourte) {
        let meta = document.querySelector('meta[name="description"]');
        if (!meta) { meta = el('meta', { name: 'description' }); document.head.appendChild(meta); }
        meta.setAttribute('content', produit.metaDescription || produit.descriptionCourte);
      }
    }
  }

  // Formulaire "laisser un avis" : écrit dans backoffice:etat comme les messages/commandes (relu
  // fraîchement au moment d'envoyer), en attente de modération (approuve: false) avant publication.
  const formulaireAvis = document.getElementById('formulaire-avis');
  if (formulaireAvis && idProduitDemande) {
    formulaireAvis.addEventListener('submit', (e) => {
      e.preventDefault();
      const nom = formulaireAvis.nom.value.trim();
      const note = Number(formulaireAvis.note.value) || 5;
      const texte = formulaireAvis.texte.value.trim();
      if (!nom || !texte) return;
      const etatActuel = lireEtatBackoffice();
      if (!Array.isArray(etatActuel.produits)) etatActuel.produits = [];
      const produitCible = etatActuel.produits.find((p) => p.id === idProduitDemande);
      const confirmation = document.getElementById('avis-confirmation');
      if (produitCible) {
        if (!Array.isArray(produitCible.avis)) produitCible.avis = [];
        produitCible.avis.push({ id: idVisiteur('avis'), nom, note, texte, date: Date.now(), approuve: false });
        if (!ecrireEtatBackoffice(etatActuel)) {
          if (confirmation) { confirmation.hidden = false; confirmation.className = 'formulaire-contact__confirmation erreur'; confirmation.textContent = '✗ Échec de l’envoi (stockage plein). Réessayez plus tard.'; }
          return;
        }
      }
      formulaireAvis.reset();
      if (confirmation) { confirmation.hidden = false; confirmation.className = 'formulaire-contact__confirmation'; confirmation.textContent = '✓ Merci ! Votre avis sera visible après validation.'; }
    });
  }

  function rendreLignesPanier() {
    const panier = chargerPanier();
    const conteneur = document.getElementById('panier-lignes');
    const messageVide = document.getElementById('panier-message-vide');
    const pied = document.getElementById('panier-pied');
    if (conteneur) {
      conteneur.innerHTML = '';
      panier.forEach((ligne, index) => {
        const moins = el('button', { type: 'button' }, '−');
        const plus = el('button', { type: 'button' }, '+');
        moins.addEventListener('click', () => modifierQuantitePanier(index, -1));
        plus.addEventListener('click', () => modifierQuantitePanier(index, 1));
        const retirer = el('button', { type: 'button', class: 'ligne-panier__retirer' }, '✕');
        retirer.addEventListener('click', () => retirerDuPanier(index));
        conteneur.appendChild(el('div', { class: 'ligne-panier' },
          ligne.image ? el('img', { src: ligne.image, alt: ligne.nom }) : null,
          el('div', { class: 'ligne-panier__corps' },
            el('div', { class: 'ligne-panier__nom' }, ligne.nom),
            ligne.variante ? el('div', { class: 'ligne-panier__variante' }, ligne.variante) : null,
            el('div', { class: 'ligne-panier__controles' }, moins, el('span', {}, String(ligne.quantite)), plus, retirer)),
          el('div', { class: 'ligne-panier__prix' }, (ligne.prixUnitaire * ligne.quantite).toFixed(2) + ' €')));
      });
    }
    const total = sommeLignes(panier);
    const nombreArticles = panier.reduce((s, l) => s + l.quantite, 0);
    if (messageVide) messageVide.hidden = panier.length > 0;
    if (pied) pied.hidden = panier.length === 0;
    const sousTotal = document.getElementById('panier-sous-total-valeur');
    if (sousTotal) sousTotal.textContent = total.toFixed(2) + ' €';
    const badge = document.getElementById('panier-badge');
    if (badge) { badge.hidden = nombreArticles === 0; badge.textContent = String(nombreArticles); }
    return { panier, total };
  }
  function modifierQuantitePanier(index, delta) {
    const panier = chargerPanier();
    if (!panier[index]) return;
    panier[index].quantite = Math.max(1, panier[index].quantite + delta);
    sauvegarderPanier(panier);
    rendreLignesPanier();
  }
  function retirerDuPanier(index) {
    const panier = chargerPanier();
    panier.splice(index, 1);
    sauvegarderPanier(panier);
    rendreLignesPanier();
  }

  const panierTiroir = document.getElementById('panier-tiroir');
  const panierOverlay = document.getElementById('panier-overlay');
  const panierVueListe = document.getElementById('panier-vue-liste');
  const panierVueCheckout = document.getElementById('panier-vue-checkout');

  // Position du panier réglable en back-office (Réglages → Commandes en ligne) : tiroir à
  // droite (défaut), à gauche, ou en page entière pour les boutiques avec beaucoup de lignes.
  if (panierTiroir) {
    const positionPanier = (state.reglages && state.reglages.panierPosition) || 'droite';
    panierTiroir.classList.remove('panier-tiroir--droite', 'panier-tiroir--gauche', 'panier-tiroir--pleine');
    panierTiroir.classList.add('panier-tiroir--' + (['droite', 'gauche', 'pleine'].includes(positionPanier) ? positionPanier : 'droite'));
  }

  function ouvrirPanier() {
    if (!panierTiroir) return;
    panierTiroir.classList.add('ouvert');
    panierOverlay.classList.add('ouvert');
  }
  function fermerPanier() {
    if (!panierTiroir) return;
    panierTiroir.classList.remove('ouvert');
    panierOverlay.classList.remove('ouvert');
  }
  // Code promo : saisi par le visiteur côté checkout, validé contre state.codesPromo (actif +
  // non expiré). La réduction obtenue devient une ligne négative dans la commande à la
  // validation, donc montantCommande() (admin) reste juste sans rien connaître des codes promo.
  let codePromoApplique = null;
  function calculerReduction(total) {
    if (!codePromoApplique) return 0;
    const brute = codePromoApplique.type === 'pourcentage' ? total * (codePromoApplique.valeur / 100) : codePromoApplique.valeur;
    return Math.min(Math.max(brute, 0), total);
  }
  // Livraison : seuil de gratuité calculé sur le sous-total marchandise (hors réduction), comme
  // dans la plupart des boutiques ("livraison offerte dès 25 € d'achat").
  function calculerFraisLivraison(sousTotalMarchandise) {
    const frais = Number(state.reglages && state.reglages.fraisLivraison) || 0;
    if (frais <= 0) return 0;
    const seuil = Number(state.reglages && state.reglages.seuilLivraisonGratuite) || 0;
    if (seuil > 0 && sousTotalMarchandise >= seuil) return 0;
    return frais;
  }
  // Fidélité : repérée par email au blur du champ (voir plus bas), sur les points déjà enregistrés
  // pour ce client au chargement de la page — appliquée seulement si le seuil est déjà atteint.
  let recompenseFideliteDisponible = false;
  function calculerRecompenseFidelite(total) {
    if (!recompenseFideliteDisponible) return 0;
    const valeur = Number(state.reglages && state.reglages.fideliteValeur) || 0;
    return Math.min(Math.max(valeur, 0), total);
  }
  function rendreRecapCommande() {
    const { panier, total } = rendreLignesPanier();
    const recap = document.getElementById('checkout-recap');
    recap.innerHTML = '';
    panier.forEach((l) => {
      recap.appendChild(el('div', { class: 'panier-recap__ligne' },
        el('span', {}, l.quantite + '× ' + l.nom + (l.variante ? ' (' + l.variante + ')' : '')),
        el('span', {}, (l.prixUnitaire * l.quantite).toFixed(2) + ' €')));
    });
    const reduction = calculerReduction(total);
    if (reduction > 0) {
      recap.appendChild(el('div', { class: 'panier-recap__ligne panier-recap__ligne--reduction' },
        el('span', {}, 'Réduction (' + codePromoApplique.code + ')'),
        el('span', {}, '−' + reduction.toFixed(2) + ' €')));
    }
    const recompense = calculerRecompenseFidelite(total);
    if (recompense > 0) {
      recap.appendChild(el('div', { class: 'panier-recap__ligne panier-recap__ligne--reduction' },
        el('span', {}, '🎁 Récompense fidélité'),
        el('span', {}, '−' + recompense.toFixed(2) + ' €')));
    }
    const fraisConfigures = Number(state.reglages && state.reglages.fraisLivraison) || 0;
    const frais = calculerFraisLivraison(total);
    if (fraisConfigures > 0) {
      recap.appendChild(el('div', { class: 'panier-recap__ligne' },
        el('span', {}, 'Livraison'),
        el('span', {}, frais > 0 ? frais.toFixed(2) + ' €' : 'Offerte')));
    }
    const totalFinal = total - reduction - recompense + frais;
    recap.appendChild(el('div', { class: 'panier-recap__total' }, el('span', {}, 'Total'), el('span', {}, totalFinal.toFixed(2) + ' €')));
    return { panier, total: totalFinal };
  }
  function afficherVueCheckout() {
    const panier = chargerPanier();
    if (!panier.length) return;
    panierVueListe.hidden = true;
    panierVueCheckout.hidden = false;
    rendreRecapCommande();

    const instructions = document.getElementById('checkout-instructions');
    instructions.textContent = (state.reglages && state.reglages.instructionsCommande) || 'Paiement à convenir avec le commerçant lors de la confirmation de votre commande.';
    const lienExterne = document.getElementById('checkout-lien-paiement-externe');
    if (state.reglages && state.reglages.lienPaiementEnLigne) {
      lienExterne.href = state.reglages.lienPaiementEnLigne;
      lienExterne.hidden = false;
    } else {
      lienExterne.hidden = true;
    }
  }
  const boutonAppliquerCode = document.getElementById('checkout-appliquer-code');
  if (boutonAppliquerCode) {
    boutonAppliquerCode.addEventListener('click', () => {
      const champCode = document.getElementById('checkout-code-promo');
      const message = document.getElementById('checkout-code-promo-message');
      const saisie = (champCode.value || '').trim().toUpperCase();
      const aujourdHui = new Date().toISOString().slice(0, 10);
      const trouve = saisie && Array.isArray(state.codesPromo) && state.codesPromo.find((p) =>
        p.code.toUpperCase() === saisie && p.actif && (!p.dateExpiration || p.dateExpiration >= aujourdHui));
      if (trouve) {
        codePromoApplique = { code: trouve.code, type: trouve.type, valeur: Number(trouve.valeur) || 0 };
        message.hidden = false;
        message.className = 'panier-code-promo__message succes';
        message.textContent = '✓ Code « ' + trouve.code + ' » appliqué.';
      } else {
        codePromoApplique = null;
        message.hidden = false;
        message.className = 'panier-code-promo__message erreur';
        message.textContent = saisie ? 'Code promo invalide ou expiré.' : 'Saisissez un code promo.';
      }
      rendreRecapCommande();
    });
  }
  function afficherVueListe() {
    panierVueCheckout.hidden = true;
    panierVueListe.hidden = false;
    rendreLignesPanier();
  }

  if (boutonPanier) {
    boutonPanier.hidden = false;
    boutonPanier.addEventListener('click', () => { afficherVueListe(); ouvrirPanier(); });
  }
  const boutonFermerPanier = document.getElementById('panier-fermer');
  if (boutonFermerPanier) boutonFermerPanier.addEventListener('click', fermerPanier);
  const boutonFermerCheckout = document.getElementById('checkout-fermer');
  if (boutonFermerCheckout) boutonFermerCheckout.addEventListener('click', fermerPanier);
  if (panierOverlay) panierOverlay.addEventListener('click', fermerPanier);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panierTiroir && panierTiroir.classList.contains('ouvert')) fermerPanier();
  });
  const boutonCommander = document.getElementById('panier-commander');
  if (boutonCommander) boutonCommander.addEventListener('click', afficherVueCheckout);
  const boutonRetourCheckout = document.getElementById('checkout-retour');
  if (boutonRetourCheckout) boutonRetourCheckout.addEventListener('click', afficherVueListe);

  // Au blur du champ email du checkout : (1) affiche les points de fidélité déjà connus pour ce
  // client et applique la récompense si le seuil est atteint, (2) enregistre/actualise un panier
  // abandonné tant que la commande n'est pas validée (voir Marketing → Paniers abandonnés).
  if (panierVueCheckout && panierVueCheckout.email) {
    panierVueCheckout.email.addEventListener('blur', () => {
      const email = panierVueCheckout.email.value.trim();
      if (!email || !email.includes('@')) return;

      const banniereFidelite = document.getElementById('checkout-fidelite');
      if (banniereFidelite && state.reglages && state.reglages.fideliteActive) {
        // Relit l'état à chaud : une commande passée juste avant (même session, même visiteur)
        // écrit les points gagnés directement dans backoffice:etat sans mettre à jour `state`.
        const etatFrais = lireEtatBackoffice();
        const client = Array.isArray(etatFrais.clients) && etatFrais.clients.find((c) => (c.email || '').toLowerCase() === email.toLowerCase());
        const seuil = Number(state.reglages.fideliteSeuil) || 0;
        const valeur = Number(state.reglages.fideliteValeur) || 0;
        const points = client ? (client.pointsFidelite || 0) : 0;
        if (points >= seuil && seuil > 0) {
          recompenseFideliteDisponible = true;
          banniereFidelite.textContent = '🎁 Vous avez ' + points + ' points de fidélité : -' + valeur.toFixed(2) + ' € appliqués automatiquement à cette commande !';
          banniereFidelite.hidden = false;
        } else if (points > 0) {
          recompenseFideliteDisponible = false;
          banniereFidelite.textContent = '🎁 Vous avez ' + points + ' points de fidélité (encore ' + (seuil - points) + ' avant -' + valeur.toFixed(2) + ' €).';
          banniereFidelite.hidden = false;
        } else {
          recompenseFideliteDisponible = false;
          banniereFidelite.hidden = true;
        }
        rendreRecapCommande();
      }

      const panierActuel = chargerPanier();
      if (panierActuel.length) {
        const etatActuel = lireEtatBackoffice();
        if (!Array.isArray(etatActuel.paniersAbandonnes)) etatActuel.paniersAbandonnes = [];
        const lignesPanier = panierActuel.map((l) => ({ nom: l.nom + (l.variante ? ' (' + l.variante + ')' : ''), prixUnitaire: l.prixUnitaire, quantite: l.quantite }));
        const existant = etatActuel.paniersAbandonnes.find((p) => (p.email || '').toLowerCase() === email.toLowerCase());
        if (existant) { existant.lignes = lignesPanier; existant.date = Date.now(); }
        else etatActuel.paniersAbandonnes.push({ id: idVisiteur('panier'), email, lignes: lignesPanier, date: Date.now() });
        ecrireEtatBackoffice(etatActuel);
      }
    });
  }

  if (panierVueCheckout) {
    panierVueCheckout.addEventListener('submit', (e) => {
      e.preventDefault();
      const panier = chargerPanier();
      if (!panier.length) return;
      const f = panierVueCheckout;
      const prenom = f.prenom.value.trim();
      const nom = f.nom.value.trim();
      const email = f.email.value.trim();
      const telephone = f.telephone.value.trim();
      const rue = f.rue.value.trim();
      const codePostal = f.codePostal.value.trim();
      const ville = f.ville.value.trim();
      const notes = f.notes.value.trim();
      if (!prenom || !nom || !email) return;

      const etatActuel = lireEtatBackoffice();
      if (!Array.isArray(etatActuel.clients)) etatActuel.clients = [];
      if (!Array.isArray(etatActuel.commandes)) etatActuel.commandes = [];
      if (!Array.isArray(etatActuel.produits)) etatActuel.produits = [];

      let client = etatActuel.clients.find((c) => (c.email || '').toLowerCase() === email.toLowerCase());
      if (!client) {
        client = {
          id: idVisiteur('cli'), prenom, nom, email, telephone,
          adresse: { rue, ville, codePostal, pays: 'France' },
          notes: '', dateInscription: new Date().toISOString().slice(0, 10), pointsFidelite: 0,
        };
        etatActuel.clients.push(client);
      } else {
        client.telephone = telephone || client.telephone;
        if (rue) client.adresse = { rue, ville, codePostal, pays: 'France' };
      }

      // Re-vérifie le code promo appliqué (actif, non expiré) au moment de VALIDER la commande,
      // pas seulement au moment du clic sur "Appliquer" : le propriétaire du site a pu le
      // désactiver entre-temps, ou minuit a pu passer sa date d'expiration.
      if (codePromoApplique) {
        const aujourdHui = new Date().toISOString().slice(0, 10);
        const encoreValide = Array.isArray(etatActuel.codesPromo) && etatActuel.codesPromo.some((p) =>
          p.code.toUpperCase() === codePromoApplique.code.toUpperCase() && p.actif && (!p.dateExpiration || p.dateExpiration >= aujourdHui));
        if (!encoreValide) codePromoApplique = null;
      }

      let lignes = panier.map((l) => ({
        produitId: l.produitId,
        nom: l.nom + (l.variante ? ' (' + l.variante + ')' : ''),
        prixUnitaire: l.prixUnitaire,
        quantite: l.quantite,
      }));
      // Dernier filet avant d'enregistrer : le stock a pu changer depuis l'ajout au panier (un
      // autre visiteur a commandé entre-temps, ou le propriétaire du site l'a corrigé) — on ne
      // valide jamais plus que ce qui est réellement disponible à cet instant.
      lignes = lignes.map((l) => {
        const produitActuel = etatActuel.produits.find((p) => p.id === l.produitId);
        if (produitActuel && Number.isFinite(produitActuel.stock)) {
          return Object.assign({}, l, { quantite: Math.min(l.quantite, Math.max(0, produitActuel.stock)) });
        }
        return l;
      }).filter((l) => l.quantite > 0);
      if (!lignes.length) {
        // Tout le panier est devenu indisponible entre-temps (stock épuisé par un autre
        // visiteur, ou corrigé par le propriétaire du site) : prévenir plutôt que de se taire.
        const confirmationVide = document.getElementById('checkout-confirmation');
        if (confirmationVide) {
          confirmationVide.hidden = false;
          confirmationVide.className = 'formulaire-contact__confirmation erreur';
          confirmationVide.textContent = '✗ Désolé, ces articles viennent d’être épuisés. Veuillez ajuster votre panier.';
        }
        return;
      }
      const sousTotal = sommeLignes(lignes);
      const reduction = calculerReduction(sousTotal);
      if (reduction > 0) {
        lignes.push({ produitId: null, nom: 'Réduction (' + codePromoApplique.code + ')', prixUnitaire: -reduction, quantite: 1 });
      }
      const fraisConfiguresCommande = Number(state.reglages && state.reglages.fraisLivraison) || 0;
      if (fraisConfiguresCommande > 0) {
        const frais = calculerFraisLivraison(sousTotal);
        lignes.push({ produitId: null, nom: frais > 0 ? 'Livraison' : 'Livraison (offerte)', prixUnitaire: frais, quantite: 1 });
      }
      // Fidélité : points gagnés sur cette commande + récompense déduite si le seuil était atteint.
      if (state.reglages && state.reglages.fideliteActive) {
        const pointsParEuro = Number(state.reglages.fidelitePointsParEuro) || 0;
        const seuil = Number(state.reglages.fideliteSeuil) || 0;
        if (!Number.isFinite(client.pointsFidelite)) client.pointsFidelite = 0;
        if (recompenseFideliteDisponible && client.pointsFidelite >= seuil) {
          const recompense = calculerRecompenseFidelite(sousTotal);
          if (recompense > 0) lignes.push({ produitId: null, nom: 'Récompense fidélité', prixUnitaire: -recompense, quantite: 1 });
          client.pointsFidelite = Math.max(0, client.pointsFidelite - seuil);
        }
        client.pointsFidelite += Math.floor(sousTotal * pointsParEuro);
      }
      if (!Array.isArray(etatActuel.paniersAbandonnes)) etatActuel.paniersAbandonnes = [];
      etatActuel.paniersAbandonnes = etatActuel.paniersAbandonnes.filter((p) => (p.email || '').toLowerCase() !== email.toLowerCase());
      lignes.forEach((l) => {
        const produit = etatActuel.produits.find((p) => p.id === l.produitId);
        if (produit && Number.isFinite(produit.stock)) produit.stock = Math.max(0, produit.stock - l.quantite);
      });

      // Basé sur le plus grand numéro déjà attribué cette année (pas sur le nombre de commandes) :
      // après une suppression côté back-office, le prochain numéro ne doit jamais en réutiliser un.
      const prefixeNumero = 'CMD-' + new Date().getFullYear() + '-';
      const maxNumero = etatActuel.commandes.reduce((m, c) => {
        if (typeof c.numero === 'string' && c.numero.startsWith(prefixeNumero)) {
          const n = parseInt(c.numero.slice(prefixeNumero.length), 10);
          if (Number.isFinite(n) && n > m) return n;
        }
        return m;
      }, 0);
      const numero = prefixeNumero + String(maxNumero + 1).padStart(4, '0');
      etatActuel.commandes.push({
        id: idVisiteur('cmd'), numero, clientId: client.id, date: new Date().toISOString().slice(0, 10),
        lignes, statut: 'attente-paiement', notesInternes: notes ? 'Notes du client : ' + notes : '', origine: 'boutique-en-ligne',
        codePromoUtilise: codePromoApplique ? codePromoApplique.code : null,
      });

      const confirmation = document.getElementById('checkout-confirmation');
      if (!ecrireEtatBackoffice(etatActuel)) {
        // Le stockage du navigateur est plein ou indisponible : la commande n'a PAS été
        // enregistrée. Ne surtout pas vider le panier ni afficher un succès dans ce cas, pour que
        // le client ne croie pas sa commande passée alors qu'elle s'est perdue silencieusement.
        if (confirmation) {
          confirmation.hidden = false;
          confirmation.className = 'formulaire-contact__confirmation erreur';
          confirmation.textContent = '✗ Impossible d’enregistrer votre commande (stockage de ce navigateur plein). Réessayez, ou contactez-nous directement.';
        }
        return;
      }

      // Reflète la baisse de stock tout de suite dans cette page, sans attendre un rechargement.
      lignes.forEach((l) => {
        const produitLocal = state.produits.find((p) => p.id === l.produitId);
        if (produitLocal && Number.isFinite(produitLocal.stock)) produitLocal.stock = Math.max(0, produitLocal.stock - l.quantite);
      });
      genererGrilleProduits();
      sauvegarderPanier([]);
      codePromoApplique = null;
      recompenseFideliteDisponible = false;
      const messageCode = document.getElementById('checkout-code-promo-message');
      if (messageCode) messageCode.hidden = true;
      const banniereFideliteApres = document.getElementById('checkout-fidelite');
      if (banniereFideliteApres) banniereFideliteApres.hidden = true;

      const boutonValider = f.querySelector('button[type="submit"]');
      f.reset();
      if (boutonValider) boutonValider.disabled = true;
      if (confirmation) {
        confirmation.hidden = false;
        confirmation.className = 'formulaire-contact__confirmation';
        confirmation.textContent = '✓ Commande ' + numero + ' enregistrée ! Vous serez recontacté pour la confirmation et le règlement.';
      }
      setTimeout(() => {
        if (confirmation) confirmation.hidden = true;
        if (boutonValider) boutonValider.disabled = false;
        afficherVueListe();
        fermerPanier();
      }, 3500);
    });
  }

  rendreLignesPanier();

  // -------------------------------------------------- articles (liste + détail d'un article)
  const grilleArticles = document.getElementById('grille-articles');
  if (grilleArticles && Array.isArray(state.articles)) {
    const articlesPublies = state.articles
      .filter((a) => !a.supprime && a.statut === 'publie')
      .sort((a, b) => (b.dateModif || 0) - (a.dateModif || 0))
      .slice(0, 3);
    if (articlesPublies.length) {
      grilleArticles.innerHTML = '';
      articlesPublies.forEach((a) => {
        grilleArticles.appendChild(el('a', { class: 'carte', href: conserverLangue('index.html?article=' + encodeURIComponent(a.id)) },
          el('img', { src: a.imageUrl || '', alt: t(a, 'titre') }),
          el('div', { class: 'carte__corps' }, el('h3', {}, t(a, 'titre')), el('p', {}, t(a, 'extrait') || ''))));
      });
    }
  }

  // Article complet quand ?article=<id> est présent (même principe que ?page= pour les Pages).
  const idArticleDemande = new URLSearchParams(location.search).get('article');
  if (idArticleDemande && Array.isArray(state.articles)) {
    const article = state.articles.find((a) => a.id === idArticleDemande && !a.supprime && a.statut === 'publie');
    if (article) {
      const section = document.getElementById('article-detail-backoffice');
      const titre = document.getElementById('article-detail-titre');
      const meta = document.getElementById('article-detail-meta');
      const image = document.getElementById('article-detail-image');
      const contenu = document.getElementById('article-detail-contenu');
      if (section && titre && contenu) {
        titre.textContent = t(article, 'titre') || '';
        const categorie = Array.isArray(state.categoriesArticles) && state.categoriesArticles.find((c) => c.id === article.categorieId);
        meta.textContent = [article.auteur, article.datePublication, categorie && categorie.nom].filter(Boolean).join(' · ');
        image.src = article.imageUrl || '';
        contenu.innerHTML = t(article, 'contenu') || '';
        section.style.display = 'block';
        section.scrollIntoView({ behavior: 'auto', block: 'start' });
        const retour = document.getElementById('article-detail-retour');
        if (retour) retour.href = conserverLangue('index.html');
      }
      document.title = article.metaTitre || t(article, 'titre') || document.title;
      if (article.metaDescription || article.extrait) {
        let m = document.querySelector('meta[name="description"]');
        if (!m) { m = el('meta', { name: 'description' }); document.head.appendChild(m); }
        m.setAttribute('content', article.metaDescription || article.extrait);
      }
    }
  }

  // -------------------------------------------------- agenda / événements à venir
  const listeAgenda = document.getElementById('liste-agenda');
  if (listeAgenda && Array.isArray(state.evenements)) {
    const aujourdHui = new Date().toISOString().slice(0, 10);
    const aVenir = state.evenements
      .filter((e) => !e.supprime && e.statut === 'publie' && e.dateEvenement >= aujourdHui)
      .sort((a, b) => (a.dateEvenement || '').localeCompare(b.dateEvenement || ''))
      .slice(0, 4);
    if (aVenir.length) {
      listeAgenda.innerHTML = '';
      aVenir.forEach((e) => {
        const date = e.dateEvenement ? new Date(e.dateEvenement + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';
        listeAgenda.appendChild(el('div', { class: 'agenda-item' },
          el('div', { class: 'agenda-item__date' }, date + (e.heure ? ' · ' + e.heure : '')),
          el('div', { class: 'agenda-item__corps' },
            el('h3', {}, e.titre),
            e.lieu ? el('p', { class: 'agenda-item__lieu' }, '📍 ' + e.lieu) : null,
            e.description ? el('p', { class: 'agenda-item__desc' }, e.description) : null)));
      });
      document.getElementById('agenda-backoffice').style.display = 'block';
    }
  }

  // -------------------------------------------------- témoignages
  const grilleTemoignages = document.getElementById('grille-temoignages');
  if (grilleTemoignages && state.apparence && Array.isArray(state.apparence.temoignages)) {
    const temoignages = state.apparence.temoignages.filter((t) => t.nom && t.texte);
    if (temoignages.length) {
      grilleTemoignages.innerHTML = '';
      temoignages.forEach((t) => {
        const note = Math.max(1, Math.min(5, Number.isFinite(Number(t.note)) ? Number(t.note) : 5));
        grilleTemoignages.appendChild(el('div', { class: 'temoignage-carte' },
          el('div', { class: 'temoignage-carte__etoiles' }, '★'.repeat(note) + '☆'.repeat(5 - note)),
          el('p', { class: 'temoignage-carte__texte' }, '« ' + t.texte + ' »'),
          el('div', { class: 'temoignage-carte__nom' }, t.nom),
          t.role ? el('div', { class: 'temoignage-carte__role' }, t.role) : null));
      });
      document.getElementById('temoignages-backoffice').style.display = 'block';
    }
  }

  // -------------------------------------------------- portfolio / réalisations
  const grillePortfolio = document.getElementById('grille-portfolio');
  if (grillePortfolio && Array.isArray(state.portfolio)) {
    const projets = state.portfolio.filter((p) => !p.supprime && p.statut === 'publie' && p.couverture);
    if (projets.length) {
      grillePortfolio.innerHTML = '';
      projets.forEach((p, index) => {
        const vignette = el('button', { class: 'projet-vignette', type: 'button' },
          el('img', { src: p.couverture, alt: p.titre || '' }),
          el('span', { class: 'projet-vignette__legende' }, p.titre || ''));
        vignette.addEventListener('click', () => ouvrirLightbox(projets, index));
        grillePortfolio.appendChild(vignette);
      });
      document.getElementById('portfolio-backoffice').style.display = 'block';
    }
  }

  // -------------------------------------------------- lightbox portfolio
  const lightbox = document.getElementById('lightbox');
  if (lightbox) {
    let projetsLightbox = [];
    let indexLightbox = 0;
    const imageLightbox = document.getElementById('lightbox-image');
    const titreLightbox = document.getElementById('lightbox-titre');
    const descriptionLightbox = document.getElementById('lightbox-description');
    const lienLightbox = document.getElementById('lightbox-lien');

    window.ouvrirLightbox = function (projets, index) {
      projetsLightbox = projets;
      indexLightbox = index;
      afficherProjetLightbox();
      lightbox.classList.add('ouverte');
    };

    function afficherProjetLightbox() {
      const p = projetsLightbox[indexLightbox];
      if (!p) return;
      const images = Array.isArray(p.images) && p.images.length ? p.images : [p.couverture];
      imageLightbox.src = images[0];
      imageLightbox.alt = p.titre || '';
      titreLightbox.textContent = p.titre || '';
      descriptionLightbox.textContent = p.description || '';
      if (p.lien) {
        lienLightbox.href = p.lien;
        lienLightbox.hidden = false;
      } else {
        lienLightbox.hidden = true;
      }
    }

    function fermerLightbox() {
      lightbox.classList.remove('ouverte');
    }

    document.getElementById('lightbox-fermer').addEventListener('click', fermerLightbox);
    document.getElementById('lightbox-precedent').addEventListener('click', () => {
      indexLightbox = (indexLightbox - 1 + projetsLightbox.length) % projetsLightbox.length;
      afficherProjetLightbox();
    });
    document.getElementById('lightbox-suivant').addEventListener('click', () => {
      indexLightbox = (indexLightbox + 1) % projetsLightbox.length;
      afficherProjetLightbox();
    });
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) fermerLightbox(); });
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('ouverte')) return;
      if (e.key === 'Escape') fermerLightbox();
      else if (e.key === 'ArrowLeft') document.getElementById('lightbox-precedent').click();
      else if (e.key === 'ArrowRight') document.getElementById('lightbox-suivant').click();
    });
  }

  // -------------------------------------------------- recherche sur le site
  // Pas de serveur ni d'index : la recherche se fait côté client, sur le contenu déjà chargé
  // en mémoire (pages, articles, produits, portfolio), un peu comme un /recherche/ classique
  // mais sans aller-retour réseau.
  const boutonRecherche = document.getElementById('bouton-recherche');
  const modaleRecherche = document.getElementById('recherche-modale');
  if (boutonRecherche && modaleRecherche) {
    const champRecherche = document.getElementById('recherche-champ');
    const resultatsRecherche = document.getElementById('recherche-resultats');

    function normaliser(texte) {
      return (texte || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    }

    const index = [];
    (state.pages || []).forEach((p) => {
      if (!p.supprime && p.statut === 'publie' && p.slug !== '/') {
        index.push({ type: 'Page', titre: p.titre, extrait: p.metaDescription || '', href: 'index.html?page=' + encodeURIComponent(p.slug) });
      }
    });
    (state.articles || []).forEach((a) => {
      if (!a.supprime && a.statut === 'publie') {
        index.push({ type: 'Article', titre: a.titre, extrait: a.extrait || '', href: 'index.html?article=' + encodeURIComponent(a.id) });
      }
    });
    (state.produits || []).forEach((p) => {
      if (!p.supprime && p.statut === 'actif') {
        index.push({ type: 'Produit', titre: p.nom, extrait: p.descriptionCourte || '', href: 'index.html?produit=' + encodeURIComponent(p.id) });
      }
    });
    (state.portfolio || []).forEach((p) => {
      if (!p.supprime && p.statut === 'publie') {
        index.push({ type: 'Portfolio', titre: p.titre, extrait: p.description || '', href: 'index.html#portfolio-backoffice' });
      }
    });

    boutonRecherche.hidden = false;

    function afficherResultats(requete) {
      const q = normaliser(requete).trim();
      resultatsRecherche.innerHTML = '';
      if (q.length < 2) return;
      const trouves = index.filter((r) => normaliser(r.titre).includes(q) || normaliser(r.extrait).includes(q));
      if (!trouves.length) {
        resultatsRecherche.appendChild(el('p', { class: 'recherche-modale__vide' }, 'Aucun résultat pour « ' + requete + ' ».'));
        return;
      }
      trouves.slice(0, 20).forEach((r) => {
        resultatsRecherche.appendChild(el('a', { class: 'resultat-recherche', href: r.href },
          el('div', { class: 'resultat-recherche__type' }, r.type),
          el('div', { class: 'resultat-recherche__titre' }, r.titre),
          r.extrait ? el('div', { class: 'resultat-recherche__extrait' }, r.extrait) : null));
      });
    }

    function ouvrirRecherche() {
      modaleRecherche.classList.add('ouverte');
      champRecherche.value = '';
      resultatsRecherche.innerHTML = '';
      champRecherche.focus();
    }
    function fermerRecherche() {
      modaleRecherche.classList.remove('ouverte');
    }

    boutonRecherche.addEventListener('click', ouvrirRecherche);
    document.getElementById('recherche-fermer').addEventListener('click', fermerRecherche);
    modaleRecherche.addEventListener('click', (e) => { if (e.target === modaleRecherche) fermerRecherche(); });
    champRecherche.addEventListener('input', () => afficherResultats(champRecherche.value));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modaleRecherche.classList.contains('ouverte')) fermerRecherche();
    });
  }

  // -------------------------------------------------- mon compte (retrouver ses commandes par email)
  // Pas d'authentification réelle (pas de backend) : on retrouve le client par email, comme le fait
  // déjà le checkout pour la fidélité et le panier abandonné.
  const boutonCompte = document.getElementById('bouton-compte');
  const modaleCompte = document.getElementById('compte-modale');
  if (boutonCompte && modaleCompte) {
    const champCompteEmail = document.getElementById('compte-email');
    const formeCompte = document.getElementById('compte-recherche-forme');
    const resultatCompte = document.getElementById('compte-resultat');

    boutonCompte.hidden = false;

    const statutsLisibles = {
      'attente-paiement': 'En attente de paiement',
      'paiement-accepte': 'Paiement accepté',
      'en-preparation': 'En préparation',
      'expediee': 'Expédiée',
      'livree': 'Livrée',
      'annulee': 'Annulée',
    };
    function montantCommande(cmd) { return sommeLignes(cmd.lignes); }

    function afficherCompte(email) {
      resultatCompte.innerHTML = '';
      resultatCompte.hidden = false;

      // Relit localStorage à chaque recherche (plutôt que l'état chargé à l'ouverture de la page) :
      // une commande qui vient d'être passée est écrite directement dans backoffice:etat sans mettre
      // à jour l'objet state en mémoire (voir le gestionnaire submit du checkout plus haut).
      const etatActuel = lireEtatBackoffice();
      const client = (etatActuel.clients || []).find((c) => (c.email || '').toLowerCase() === email.toLowerCase());
      if (!client) {
        resultatCompte.appendChild(el('p', { class: 'compte-vide' }, 'Aucun compte trouvé pour cet email. Vérifiez l’orthographe, ou passez votre première commande !'));
        return;
      }
      try { localStorage.setItem('socle:compte-email', email); } catch (err) { /* stockage indisponible */ }

      const reglages = etatActuel.reglages || {};
      if (reglages.fideliteActive) {
        const points = client.pointsFidelite || 0;
        const seuil = Number(reglages.fideliteSeuil) || 0;
        const valeur = Number(reglages.fideliteValeur) || 0;
        resultatCompte.appendChild(el('div', { class: 'compte-fidelite' },
          el('span', {}, seuil > 0 && points >= seuil
            ? '🎁 Récompense disponible : -' + valeur.toFixed(2) + ' € à votre prochaine commande'
            : 'Points de fidélité' + (seuil > 0 ? ' (' + Math.max(0, seuil - points) + ' avant -' + valeur.toFixed(2) + ' €)' : '')),
          el('strong', {}, String(points))));
      }

      const commandes = (etatActuel.commandes || []).filter((c) => c.clientId === client.id).sort((a, b) => (a.date < b.date ? 1 : -1));
      if (!commandes.length) {
        resultatCompte.appendChild(el('p', { class: 'compte-vide' }, 'Aucune commande pour le moment.'));
        return;
      }
      commandes.forEach((cmd) => {
        const liste = el('ul', {}, ...cmd.lignes.map((l) => el('li', {},
          el('span', {}, l.nom + (l.quantite > 1 ? ' ×' + l.quantite : '')),
          el('span', {}, (l.prixUnitaire * l.quantite).toFixed(2) + ' €'))));
        resultatCompte.appendChild(el('div', { class: 'compte-commande' },
          el('div', { class: 'compte-commande__entete' },
            el('div', {}, el('strong', {}, cmd.numero), ' · ' + new Date(cmd.date).toLocaleDateString('fr-FR')),
            el('span', { class: 'compte-commande__statut' }, statutsLisibles[cmd.statut] || cmd.statut)),
          liste,
          el('div', { class: 'compte-commande__entete' }, el('span', {}, 'Total'), el('strong', {}, montantCommande(cmd).toFixed(2) + ' €'))));
      });
    }

    function ouvrirCompte() {
      modaleCompte.classList.add('ouverte');
      resultatCompte.hidden = true;
      let emailConnu = '';
      try { emailConnu = localStorage.getItem('socle:compte-email') || ''; } catch (err) { /* stockage indisponible */ }
      champCompteEmail.value = emailConnu;
      if (emailConnu) afficherCompte(emailConnu);
      champCompteEmail.focus();
    }
    function fermerCompte() {
      modaleCompte.classList.remove('ouverte');
    }

    boutonCompte.addEventListener('click', ouvrirCompte);
    document.getElementById('compte-fermer').addEventListener('click', fermerCompte);
    modaleCompte.addEventListener('click', (e) => { if (e.target === modaleCompte) fermerCompte(); });
    formeCompte.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = champCompteEmail.value.trim();
      if (email) afficherCompte(email);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modaleCompte.classList.contains('ouverte')) fermerCompte();
    });
  }

  // -------------------------------------------------- contact rapide (appel / WhatsApp flottants)
  if (state.reglages) {
    const boutonAppel = document.getElementById('bouton-appel');
    if (boutonAppel && state.reglages.telephoneContact) {
      boutonAppel.href = 'tel:' + state.reglages.telephoneContact.replace(/[^+\d]/g, '');
      boutonAppel.hidden = false;
    }
    const boutonWhatsapp = document.getElementById('bouton-whatsapp');
    if (boutonWhatsapp && state.reglages.whatsapp) {
      const numero = state.reglages.whatsapp.replace(/\D/g, '');
      boutonWhatsapp.href = 'https://wa.me/' + numero + '?text=' + encodeURIComponent('Bonjour, je vous contacte depuis votre site.');
      boutonWhatsapp.hidden = false;
    }
  }

  // -------------------------------------------------- pied de page
  if (state.apparence && state.apparence.footer) {
    const footer = state.apparence.footer;
    const colonnesConteneur = document.getElementById('pied-colonnes');
    if (colonnesConteneur && Array.isArray(footer.colonnes)) {
      footer.colonnes.forEach((colonne) => {
        if (!colonne.liens || !colonne.liens.length) return;
        colonnesConteneur.appendChild(el('div', { class: 'pied-colonne' },
          el('h4', {}, colonne.titre || ''),
          ...colonne.liens.map((lien) => el('a', { href: lien.url || '#' }, lien.label || ''))));
      });
    }
    const reseauxConteneur = document.getElementById('pied-reseaux');
    if (reseauxConteneur && Array.isArray(footer.reseaux)) {
      footer.reseaux.forEach((r) => {
        if (!r.plateforme) return;
        reseauxConteneur.appendChild(el('a', { href: r.url || '#', target: '_blank', rel: 'noopener' }, r.plateforme));
      });
    }
    const copyright = document.getElementById('pied-copyright');
    if (copyright && footer.copyright) {
      copyright.textContent = footer.copyright;
      piloteParBackoffice(copyright);
    }
  }

  // -------------------------------------------------- pop-up de bienvenue (une fois par visiteur)
  if (state.reglages && state.reglages.popupActif) {
    let dejaVu = false;
    try { dejaVu = localStorage.getItem('socle:popup-vu') === '1'; } catch (e) { /* stockage indisponible : on affiche quand même */ }
    const overlayPopup = document.getElementById('popup-bienvenue-overlay');
    if (!dejaVu && overlayPopup) {
      const titreEl = document.getElementById('popup-bienvenue-titre');
      const messageEl = document.getElementById('popup-bienvenue-message');
      if (titreEl) titreEl.textContent = state.reglages.popupTitre || '';
      if (messageEl) messageEl.textContent = state.reglages.popupMessage || '';
      const zoneCode = document.getElementById('popup-bienvenue-code-zone');
      const aujourdHuiPopup = new Date().toISOString().slice(0, 10);
      const codePromoVedette = state.reglages.popupCodePromo && Array.isArray(state.codesPromo) &&
        state.codesPromo.find((p) => p.code === state.reglages.popupCodePromo && p.actif && (!p.dateExpiration || p.dateExpiration >= aujourdHuiPopup));
      if (codePromoVedette && zoneCode) {
        document.getElementById('popup-bienvenue-code').textContent = codePromoVedette.code;
        zoneCode.hidden = false;
      }
      function fermerPopupBienvenue() {
        overlayPopup.classList.remove('ouvert');
        try { localStorage.setItem('socle:popup-vu', '1'); } catch (e) { /* stockage indisponible : tant pis */ }
      }
      const boutonFermerPopup = document.getElementById('popup-bienvenue-fermer');
      if (boutonFermerPopup) boutonFermerPopup.addEventListener('click', fermerPopupBienvenue);
      overlayPopup.addEventListener('click', (e) => { if (e.target === overlayPopup) fermerPopupBienvenue(); });
      const boutonCopierCode = document.getElementById('popup-bienvenue-copier');
      if (boutonCopierCode && codePromoVedette) {
        boutonCopierCode.addEventListener('click', () => {
          const reussite = () => {
            boutonCopierCode.textContent = 'Copié !';
            setTimeout(() => { boutonCopierCode.textContent = 'Copier le code'; }, 1800);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(codePromoVedette.code).then(reussite).catch(() => {});
          }
        });
      }
      setTimeout(() => overlayPopup.classList.add('ouvert'), 1200);
    }
  }
})();
