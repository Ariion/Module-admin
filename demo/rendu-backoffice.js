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
      let etatActuel;
      try { etatActuel = JSON.parse(localStorage.getItem('backoffice:etat')) || {}; } catch (err) { etatActuel = {}; }
      if (!Array.isArray(etatActuel.messages)) etatActuel.messages = [];
      etatActuel.messages.push({ id: 'msg' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), nom, email, message, lu: false, dateEnvoi: Date.now() });
      try {
        localStorage.setItem('backoffice:etat', JSON.stringify(etatActuel));
        formulaireContact.reset();
        const confirmation = document.getElementById('contact-confirmation');
        if (confirmation) confirmation.hidden = false;
      } catch (err) { /* stockage indisponible : on laisse le formulaire tel quel */ }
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
    }
    if (pageAffichee.metaTitre) document.title = pageAffichee.metaTitre;
    if (pageAffichee.metaDescription) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) { meta = el('meta', { name: 'description' }); document.head.appendChild(meta); }
      meta.setAttribute('content', pageAffichee.metaDescription);
    }
  }

  // -------------------------------------------------- produits
  const grilleProduits = document.getElementById('grille-produits');
  if (grilleProduits && Array.isArray(state.produits)) {
    const produitsActifs = state.produits.filter((p) => !p.supprime && p.statut === 'actif');
    if (produitsActifs.length) {
      grilleProduits.innerHTML = '';
      produitsActifs.forEach((p) => {
        const corps = [];
        if (p.nouveaute) corps.push(el('span', { class: 'carte__badge' }, 'Nouveau'));
        corps.push(el('h3', {}, p.nom));
        corps.push(el('p', {}, p.descriptionCourte || ''));
        const prix = Number(p.prix) || 0;
        const prixBarre = Number(p.prixBarre) || 0;
        const ligneDePrix = el('p', { class: 'carte__prix' });
        if (prixBarre > prix) ligneDePrix.appendChild(el('span', { class: 'carte__prix-barre' }, prixBarre.toFixed(2) + ' €'));
        ligneDePrix.appendChild(document.createTextNode(prix.toFixed(2) + ' €'));
        corps.push(ligneDePrix);
        grilleProduits.appendChild(el('article', { class: 'carte' },
          el('img', { src: (p.images && p.images[0]) || '', alt: p.nom }),
          el('div', { class: 'carte__corps' }, ...corps)));
      });
    }
  }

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
        const note = Math.max(1, Math.min(5, Number(t.note) || 5));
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
        index.push({ type: 'Produit', titre: p.nom, extrait: p.descriptionCourte || '', href: 'index.html#pains' });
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
})();
