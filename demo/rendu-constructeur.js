/**
 * Relie le Constructeur (page builder façon Elementor, constructeur/index.html) au site public :
 * si une page y a été conçue (constructeur:page en localStorage — même navigateur, pas de serveur
 * central), elle remplace entièrement le contenu de cette page. Une page construite est LA page,
 * pas un mélange avec le reste de la démonstration (articles, produits, backoffice…) : un seul
 * site de test, celui que vous avez construit.
 *
 * Rendu en lecture seule, fidèle à constructeur/app.js : mêmes fonctions de rendu par widget
 * (WIDGETS.*.rendre), mêmes styles communs (appliquerStyleCommun/appliquerLibre), mêmes formes de
 * séparation de section — mais sans rien de propre à l'édition (sélection, glisser-déposer, fil
 * d'ariane, panneau de réglages). Réutilise directement constructeur/style.css (variables de
 * thème --site-couleur-primaire/--page-fond/--page-encre/--site-police et classes .rendu-*) pour
 * que ce qui se voit dans le Constructeur soit exactement ce qui se voit ici.
 *
 * Doit s'exécuter AVANT rendu-backoffice.js et moteur/edit.js : s'il prend la main, le reste de
 * la page est masqué, ces deux scripts n'ont alors plus rien à faire visuellement.
 */
(function () {
  'use strict';

  let page;
  try {
    const brut = localStorage.getItem('constructeur:page');
    if (!brut) return;
    page = JSON.parse(brut);
  } catch (e) { return; }
  if (!page || !Array.isArray(page.sections) || !page.sections.length) return;

  let reglages;
  try {
    const brutR = localStorage.getItem('constructeur:reglages-site');
    reglages = brutR ? JSON.parse(brutR) : null;
  } catch (e) { reglages = null; }
  reglages = Object.assign({ couleurPrimaire: '#93003f', couleurTexte: '#1b1d21', couleurFond: '#ffffff', police: 'Inter' }, reglages || {});

  const POLICES_SITE = {
    Inter: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    Georgia: "Georgia, 'Times New Roman', serif",
    'Courier New': "'Courier New', ui-monospace, monospace",
    Verdana: "Verdana, Geneva, sans-serif",
  };
  document.documentElement.style.setProperty('--site-couleur-primaire', reglages.couleurPrimaire);
  document.documentElement.style.setProperty('--page-encre', reglages.couleurTexte);
  document.documentElement.style.setProperty('--page-fond', reglages.couleurFond);
  document.documentElement.style.setProperty('--site-police', POLICES_SITE[reglages.police] || POLICES_SITE.Inter);

  // Une page construite est LA page : tout le reste du corps (démo statique ou pilotée par le
  // backoffice, modales, tiroir panier…) est masqué plutôt que superposé. Style inline plutôt que
  // l'attribut hidden : plusieurs éléments (ex. <header>) ont leur propre règle CSS avec un
  // display explicite, qui l'emporterait sinon sur [hidden] (l'auteur l'emporte toujours sur la
  // feuille de style du navigateur, quelle que soit la spécificité).
  Array.from(document.body.children).forEach((n) => { if (n.tagName !== 'SCRIPT') n.style.display = 'none'; });

  const styleStructure = document.createElement('style');
  styleStructure.textContent = `
    #constructeur-rendu{background:var(--page-fond);color:var(--page-encre);font-family:var(--site-police);min-height:100vh}
    .ce-section{position:relative}
    .ce-section__colonnes{display:flex;gap:16px;flex-wrap:wrap;padding:24px}
    .ce-colonne{position:relative;flex:1 1 0;min-width:120px;min-height:60px;display:flex}
    .ce-colonne__widgets{display:flex;flex-direction:column;gap:14px;padding:14px;min-height:40px;flex:1;width:100%}
    .ce-widget{position:relative}
    @media (max-width:900px){.ce-section__colonnes{padding:16px;gap:12px}}
  `;
  document.head.appendChild(styleStructure);
  if (!document.querySelector('link[href$="constructeur/style.css"]')) {
    const lien = document.createElement('link');
    lien.rel = 'stylesheet';
    lien.href = '../constructeur/style.css';
    document.head.appendChild(lien);
  }

  const conteneur = document.createElement('div');
  conteneur.id = 'constructeur-rendu';
  document.body.insertBefore(conteneur, document.body.firstChild);

  // -------------------------------------------------- utilitaires (copie fidèle du Constructeur)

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

  function alignCss(a) { return a === 'centre' ? 'center' : a === 'droite' ? 'right' : 'left'; }

  // Pas de canevas à largeur simulée ici (contrairement à l'atelier du Constructeur) : le point de
  // rupture actif se lit sur la largeur réelle du visiteur, recalculé au redimensionnement.
  function appareilActuel() {
    const l = window.innerWidth;
    return l <= 480 ? 'mobile' : l <= 768 ? 'tablette' : 'bureau';
  }
  function estParAppareil(v) {
    return v != null && typeof v === 'object' && !Array.isArray(v) && ('bureau' in v || 'tablette' in v || 'mobile' in v);
  }
  function valeurAppareil(champ) {
    if (champ == null) return null;
    if (estParAppareil(champ)) return champ[appareilActuel()] ?? champ.bureau ?? null;
    return champ;
  }

  function videoEmbedUrl(url) {
    if (!url) return null;
    const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
    if (yt) return { type: 'iframe', url: 'https://www.youtube.com/embed/' + yt[1] };
    if (/\.(mp4|webm|ogg)(\?|$)/i.test(url)) return { type: 'video', url };
    if (/^https?:\/\//.test(url)) return { type: 'iframe', url };
    return null;
  }

  const FORMES_SVG = {
    Mountains: 'M0,100 L200,20 L400,80 L600,10 L800,70 L1000,30 L1200,90 L1200,120 L0,120 Z',
    Waves: 'M0,60 C150,120 350,0 500,60 C650,120 850,0 1000,60 C1100,90 1150,70 1200,60 L1200,120 L0,120 Z',
    Zigzag: 'M0,100 L100,40 L200,100 L300,40 L400,100 L500,40 L600,100 L700,40 L800,100 L900,40 L1000,100 L1100,40 L1200,100 L1200,120 L0,120 Z',
    Triangle: 'M0,120 L0,60 L600,110 L1200,60 L1200,120 Z',
    Curve: 'M0,0 C400,120 800,120 1200,0 L1200,120 L0,120 Z',
    Clouds: 'M0,100 Q75,40 150,100 Q225,40 300,100 Q375,40 450,100 Q525,40 600,100 Q675,40 750,100 Q825,40 900,100 Q975,40 1050,100 Q1125,40 1200,100 L1200,120 L0,120 Z',
    Arrow: 'M0,120 L0,90 L550,90 L600,30 L650,90 L1200,90 L1200,120 Z',
    Tilt: 'M0,120 L0,90 L1200,10 L1200,120 Z',
  };
  const FORMES_ALIAS = {
    Mountains: 'Mountains', Drops: 'Clouds', Clouds: 'Clouds', Zigzag: 'Zigzag', Pyramids: 'Mountains',
    Triangle: 'Triangle', 'Triangle Asymmetrical': 'Triangle', Tilt: 'Tilt', 'Tilt Opacity': 'Tilt',
    'Fan Opacity': 'Arrow', Curve: 'Curve', 'Curve Asymmetrical': 'Curve', Waves: 'Waves',
    'Waves Brush': 'Waves', 'Waves Pattern': 'Waves', Arrow: 'Arrow', Split: 'Zigzag', Book: 'Mountains',
  };
  function rendreFormeSeparation(section, cote) {
    const s = section.style;
    if (!s.formeType || s.formeType === 'Aucun') return null;
    if ((s.formeCote || 'haut') !== cote) return null;
    const cle = FORMES_ALIAS[s.formeType];
    if (!cle) return null;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 1200 120');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'forme-separation forme-separation--' + cote);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', FORMES_SVG[cle]);
    path.setAttribute('fill', '#ffffff');
    if (/Opacity/.test(s.formeType)) path.setAttribute('fill-opacity', '0.55');
    svg.appendChild(path);
    return svg;
  }

  // -------------------------------------------------- widgets (copie fidèle de constructeur/app.js,
  // uniquement la fonction rendre() de chacun — defaut()/champs() sont propres à l'édition)

  const WIDGETS = {
    titre: { rendre(w) { return el(w.contenu.balise, { style: { textAlign: alignCss(w.contenu.alignement), margin: 0 }, html: w.contenu.texte }); } },
    texte: { rendre(w) { return el('p', { style: { margin: 0 }, html: w.contenu.html }); } },
    editeur_texte: { rendre(w) { return el('div', { class: 'rendu-editeur-texte', html: w.contenu.html }); } },
    image: { rendre(w) { return el('img', { src: w.contenu.src, alt: w.contenu.alt, style: { width: '100%', display: 'block' } }); } },
    video: {
      rendre(w) {
        const src = videoEmbedUrl(w.contenu.url);
        if (!src) return el('div', { class: 'rendu-video-invalide' }, 'URL vidéo invalide');
        if (src.type === 'iframe') return el('div', { class: 'rendu-video' }, el('iframe', { src: src.url, allowfullscreen: 'true' }));
        return el('div', { class: 'rendu-video' }, el('video', { src: src.url, controls: 'true' }));
      },
    },
    bouton: { rendre(w) { return el('a', { href: w.contenu.lien, class: 'rendu-bouton rendu-bouton--' + w.contenu.style }, w.contenu.texte); } },
    separateur: { rendre(w) { return el('hr', { class: 'rendu-separateur rendu-separateur--' + w.contenu.style }); } },
    espaceur: { rendre(w) { return el('div', { style: { height: w.contenu.hauteur + 'px' } }); } },
    icone: {
      rendre(w) {
        const inner = el('span', { style: { fontSize: w.contenu.taille + 'px', color: w.contenu.couleur, lineHeight: '1' } }, w.contenu.icone);
        if (w.contenu.forme === 'aucun') return inner;
        return el('div', { class: 'rendu-icone-forme rendu-icone-forme--' + w.contenu.forme, style: { width: (w.contenu.taille * 2) + 'px', height: (w.contenu.taille * 2) + 'px', borderColor: w.contenu.couleur } }, inner);
      },
    },
    icone_bloc: {
      rendre(w) {
        return el('div', { class: 'rendu-iconebox' },
          el('span', { class: 'rendu-iconebox__icone' }, w.contenu.icone),
          el('div', {}, el('h4', {}, w.contenu.titre), el('p', {}, w.contenu.texte)));
      },
    },
    image_bloc: {
      rendre(w) {
        return el('div', { class: 'rendu-imagebox' },
          el('img', { src: w.contenu.src, alt: w.contenu.titre }),
          el('h4', {}, w.contenu.titre), el('p', {}, w.contenu.texte));
      },
    },
    liste_icones: {
      rendre(w) {
        return el('div', { class: 'rendu-liste-icones' }, ...w.contenu.items.map((it) => el('div', { class: 'rendu-liste-icones__item' }, el('span', {}, it.icone), el('span', {}, it.texte))));
      },
    },
    galerie_images: {
      rendre(w) { return el('div', { class: 'rendu-galerie' }, ...w.contenu.images.map((src) => el('img', { src }))); },
    },
    carrousel_images: {
      rendre(w) {
        const n = w.contenu.images.length;
        return el('div', { class: 'rendu-carrousel' },
          el('button', { onclick: (e) => { e.stopPropagation(); w.contenu.actif = (w.contenu.actif - 1 + n) % n; rendrePage(); } }, '‹'),
          el('img', { src: w.contenu.images[w.contenu.actif] }),
          el('button', { onclick: (e) => { e.stopPropagation(); w.contenu.actif = (w.contenu.actif + 1) % n; rendrePage(); } }, '›'));
      },
    },
    note: {
      rendre(w) {
        const pleines = Math.round(w.contenu.valeur);
        const etoiles = '★'.repeat(pleines) + '☆'.repeat(Math.max(0, 5 - pleines));
        return el('div', { class: 'rendu-note' }, el('span', { class: 'rendu-note__etoiles' }, etoiles), el('span', { class: 'rendu-note__libelle' }, w.contenu.libelle));
      },
    },
    alerte: {
      rendre(w) { return el('div', { class: 'rendu-alerte rendu-alerte--' + w.contenu.type }, el('strong', {}, w.contenu.titre), el('span', {}, ' — ' + w.contenu.texte)); },
    },
    temoignage: {
      rendre(w) {
        return el('div', { class: 'rendu-temoignage' },
          el('p', { class: 'rendu-temoignage__texte' }, w.contenu.texte),
          el('div', { class: 'rendu-temoignage__auteur' },
            el('img', { src: w.contenu.avatar, alt: w.contenu.auteur }),
            el('span', {}, el('div', { class: 'rendu-temoignage__nom' }, w.contenu.auteur), el('div', { class: 'rendu-temoignage__role' }, w.contenu.role))));
      },
    },
    onglets: {
      rendre(w) {
        const entetes = el('div', { class: 'rendu-onglets__entetes' });
        w.contenu.items.forEach((it, i) => { entetes.appendChild(el('button', { onclick: () => { w.contenu.actif = i; rendrePage(); } }, it.titre)); });
        Array.from(entetes.children).forEach((b, i) => { if (i === w.contenu.actif) b.classList.add('actif'); });
        const corps = el('div', { class: 'rendu-onglets__corps' }, w.contenu.items[w.contenu.actif]?.contenu || '');
        return el('div', {}, entetes, corps);
      },
    },
    accordeon: {
      rendre(w) {
        const conteneur2 = el('div', {});
        w.contenu.items.forEach((it, i) => {
          const ouvert = i === w.contenu.ouvert;
          conteneur2.appendChild(el('div', { class: 'rendu-accordeon__item' },
            el('button', { class: 'rendu-accordeon__entete', onclick: () => { w.contenu.ouvert = ouvert ? -1 : i; rendrePage(); } }, it.titre, el('span', {}, ouvert ? '−' : '+')),
            ouvert ? el('div', { class: 'rendu-accordeon__corps' }, it.contenu) : null));
        });
        return conteneur2;
      },
    },
    compteur: {
      rendre(w) {
        return el('div', { class: 'rendu-compteur' },
          el('div', { class: 'rendu-compteur__valeur' }, w.contenu.valeur + w.contenu.suffixe),
          el('div', { class: 'rendu-compteur__libelle' }, w.contenu.libelle));
      },
    },
    barre_progression: {
      rendre(w) {
        return el('div', {},
          el('div', { class: 'rendu-barre-progression__libelle' }, el('span', {}, w.contenu.libelle), el('span', {}, w.contenu.pourcentage + '%')),
          el('div', { class: 'rendu-barre-progression__piste' }, el('div', { class: 'rendu-barre-progression__remplissage', style: { width: w.contenu.pourcentage + '%' } })));
      },
    },
    reseaux_sociaux: {
      rendre(w) {
        const conteneur2 = el('div', { class: 'rendu-reseaux' });
        w.contenu.liens.forEach((l) => conteneur2.appendChild(el('a', { href: l.url }, l.reseau.slice(0, 2))));
        return conteneur2;
      },
    },
    google_maps: {
      rendre(w) {
        return el('iframe', { class: 'rendu-carte', src: 'https://maps.google.com/maps?q=' + encodeURIComponent(w.contenu.adresse) + '&output=embed', style: { width: '100%', height: w.contenu.hauteur + 'px', border: '0' }, loading: 'lazy' });
      },
    },
    ancre_menu: {
      rendre(w) { return el('div', { id: w.contenu.idAncre }); },
    },
    html: {
      // Volontairement non assaini : comme dans Elementor, et comme dans le Constructeur lui-même,
      // l'auteur de ce code est celui qui construit la page, pas un visiteur du site public.
      rendre(w) { return el('div', { class: 'rendu-html', html: w.contenu.code }); },
    },
    table_matieres: {
      rendre(w) { return el('ol', { class: 'rendu-table-matieres' }, ...w.contenu.items.map((it) => el('li', {}, el('a', { href: '#' + it.ancre }, it.texte)))); },
    },
    barre_recherche: {
      rendre(w) {
        return el('form', { class: 'rendu-recherche', onsubmit: (e) => e.preventDefault() }, el('input', { type: 'search', placeholder: w.contenu.placeholder }), el('button', { type: 'submit' }, '🔍'));
      },
    },
    barre_laterale: {
      rendre(w) {
        return el('div', { class: 'rendu-sidebar' }, el('h4', {}, w.contenu.titre),
          el('ul', {}, el('li', {}, 'Premier article'), el('li', {}, 'Deuxième article'), el('li', {}, 'Troisième article')));
      },
    },
    appel_action: {
      rendre(w) {
        return el('div', { class: 'rendu-cta', style: { backgroundImage: w.contenu.image ? `url('${w.contenu.image}')` : 'none' } },
          el('div', { class: 'rendu-cta__voile' }),
          el('div', { class: 'rendu-cta__corps' },
            el('span', { class: 'rendu-cta__survol' }, w.contenu.survol),
            el('h3', {}, w.contenu.titre),
            el('p', {}, w.contenu.texte),
            el('a', { href: w.contenu.boutonLien, class: 'rendu-bouton rendu-bouton--plein' }, w.contenu.boutonTexte)));
      },
    },
    hotspot_image: {
      rendre(w) {
        return el('div', { class: 'rendu-hotspot' },
          el('img', { src: w.contenu.src, alt: '' }),
          ...w.contenu.points.map((p) => el('span', { class: 'rendu-hotspot__point', style: { left: p.x + '%', top: p.y + '%' }, title: p.texte }, '+')));
      },
    },
    boite_dynamique: {
      rendre(w) {
        return el('div', { class: 'rendu-boite-dynamique' },
          el('span', { class: 'rendu-boite-dynamique__icone' }, w.contenu.icone),
          el('span', { class: 'rendu-boite-dynamique__survol' }, w.contenu.survol),
          el('h4', {}, w.contenu.titre),
          el('p', {}, w.contenu.texte),
          el('a', { href: w.contenu.lien }, w.contenu.lienTexte + ' →'));
      },
    },
  };

  // -------------------------------------------------- style commun (copie fidèle, cf. constructeur/app.js)

  function appliquerStyleCommun(dom, noeud) {
    const s = noeud.style || {};
    if (s.couleur) dom.style.color = s.couleur;
    if (s.typeArrierePlan) {
      if (s.typeArrierePlan === 'couleur' && s.fond) dom.style.backgroundColor = s.fond;
      if (s.typeArrierePlan === 'degrade' && s.degradeCouleur1 && s.degradeCouleur2) {
        dom.style.backgroundImage = `linear-gradient(${s.degradeAngle ?? 135}deg, ${s.degradeCouleur1}, ${s.degradeCouleur2})`;
      }
    } else if (s.fond) {
      dom.style.backgroundColor = s.fond;
    }
    const taille = valeurAppareil(s.taillePolice);
    if (taille) dom.style.fontSize = taille + 'px';
    const alignement = valeurAppareil(s.alignementTexte);
    if (alignement) dom.style.textAlign = alignCss(alignement);
    const a = noeud.avance || {};
    const m = valeurAppareil(a.marge) || {};
    const p = valeurAppareil(a.margeInterne) || {};
    if (m.haut != null) dom.style.marginTop = m.haut + 'px';
    if (m.droite != null) dom.style.marginRight = m.droite + 'px';
    if (m.bas != null) dom.style.marginBottom = m.bas + 'px';
    if (m.gauche != null) dom.style.marginLeft = m.gauche + 'px';
    if (p.haut != null || p.droite != null || p.bas != null || p.gauche != null) {
      dom.style.paddingTop = (p.haut ?? 0) + 'px';
      dom.style.paddingRight = (p.droite ?? 0) + 'px';
      dom.style.paddingBottom = (p.bas ?? 0) + 'px';
      dom.style.paddingLeft = (p.gauche ?? 0) + 'px';
    }
    if (a.classe) a.classe.split(/\s+/).filter(Boolean).forEach((c) => dom.classList.add(c));
  }
  function appliquerLibre(dom, noeud) {
    if (!noeud.libre) return;
    dom.style.position = 'absolute';
    dom.style.left = noeud.libre.x + 'px';
    dom.style.top = noeud.libre.y + 'px';
    dom.style.width = noeud.libre.w + 'px';
    dom.style.height = noeud.libre.h + 'px';
    dom.style.overflow = 'visible';
  }

  // -------------------------------------------------- rendu public (sans rien de propre à l'édition)

  function rendreWidgetPublic(widget) {
    const def = WIDGETS[widget.type];
    if (!def) return document.createComment('widget inconnu : ' + widget.type);
    const div = el('div', { class: 'ce-widget' });
    appliquerStyleCommun(div, widget);
    appliquerLibre(div, widget);
    div.appendChild(def.rendre(widget));
    return div;
  }
  function rendreColonnePublic(colonne) {
    const div = el('div', { class: 'ce-colonne' });
    appliquerStyleCommun(div, colonne);
    appliquerLibre(div, colonne);
    if (!colonne.libre) {
      if (colonne.contenu.largeur) div.style.flex = `0 0 ${colonne.contenu.largeur}%`;
      else div.style.flex = `${colonne.contenu.poids || 1} ${colonne.contenu.poids || 1} 0`;
    }
    if (colonne.contenu.positionContenu && colonne.contenu.positionContenu !== 'defaut') {
      div.style.alignItems = colonne.contenu.positionContenu === 'haut' ? 'flex-start' : colonne.contenu.positionContenu === 'bas' ? 'flex-end' : 'center';
    }
    const widgets = el('div', { class: 'ce-colonne__widgets' });
    colonne.widgets.forEach((item) => widgets.appendChild(item.type === 'section' ? rendreSectionPublic(item) : rendreWidgetPublic(item)));
    div.appendChild(widgets);
    return div;
  }
  function rendreSectionPublic(section) {
    const div = el('div', { class: 'ce-section' });
    appliquerStyleCommun(div, section);
    appliquerLibre(div, section);
    if (section.miseEnPage && section.miseEnPage.largeurContenu === 'encadre') {
      div.style.maxWidth = (section.miseEnPage.largeurValeur || 1140) + 'px';
      div.style.marginLeft = 'auto'; div.style.marginRight = 'auto';
    }
    if (section.style.typeArrierePlan === 'video' && section.style.videoUrl) {
      div.style.overflow = 'hidden';
      div.insertBefore(el('video', { src: section.style.videoUrl, autoplay: 'true', muted: 'true', loop: 'true', playsinline: 'true', class: 'section-video-fond' }), div.firstChild);
    }
    const formeHaut = rendreFormeSeparation(section, 'haut');
    if (formeHaut) div.appendChild(formeHaut);
    const formeBas = rendreFormeSeparation(section, 'bas');
    if (formeBas) div.appendChild(formeBas);
    const colonnes = el('div', { class: 'ce-section__colonnes' });
    if (section.miseEnPage && section.miseEnPage.ecartColonnes === 'aucun') colonnes.style.gap = '0';
    section.colonnes.forEach((c) => colonnes.appendChild(rendreColonnePublic(c)));
    div.appendChild(colonnes);
    return div;
  }

  // Nommée rendrePage() à l'identique du Constructeur : les widgets interactifs copiés ci-dessus
  // (carrousel, onglets, accordéon) appellent cet identifiant tel quel pour se re-rendre eux-mêmes.
  function rendrePage() {
    conteneur.innerHTML = '';
    page.sections.forEach((s) => conteneur.appendChild(rendreSectionPublic(s)));
  }
  rendrePage();

  let redimensionnementEnAttente;
  window.addEventListener('resize', () => {
    clearTimeout(redimensionnementEnAttente);
    redimensionnementEnAttente = setTimeout(rendrePage, 200);
  });
})();
