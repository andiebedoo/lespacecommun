// Prise de rendez-vous en ligne, en 3 étapes : le besoin, le lieu et le moment, les coordonnées.
// La demande est envoyée par Web3Forms à l'adresse du centre, qui rappelle pour fixer le créneau.
// Sans JavaScript, les 3 étapes s'affichent l'une sous l'autre et le formulaire s'envoie normalement.

const { motifs, psys, tarifs } = window.EC;
const form = document.getElementById('form-rdv');
const $ = (id) => document.getElementById(id);
const etapes = [...form.querySelectorAll('[data-etape]')];
const FRAIS = ' + déplacement (15 € Paris, 25 € petite couronne)';

const valeurRadio = (nom) => {
  const r = form.querySelector(`input[name="${nom}"]:checked`);
  return r ? r.value : '';
};
const coche = (selecteur) => {
  const r = form.querySelector(selecteur);
  if (r) r.checked = true;
  return Boolean(r);
};
const choisi = () => form.querySelector('input[name="praticien"]:checked');
const psyChoisi = () => { const r = choisi(); return r && psys[r.dataset.psy]; };

// --- Étapes -------------------------------------------------------------------
let courante = 0;
function allerA(n, defiler = true) {
  courante = n;
  etapes.forEach((f, i) => { f.hidden = i !== n; });
  $('num-etape').textContent = n + 1;
  $('barre').style.width = `${Math.round(((n + 1) / etapes.length) * 100)}%`;
  const titre = etapes[n].querySelector('h2');
  if (!defiler) return;
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (titre) { titre.tabIndex = -1; titre.focus({ preventScroll: true }); }
}
$('progression').hidden = false;
allerA(0, false);

const alerte = $('form-alerte');
function bloquer(message) {
  let p = etapes[courante].querySelector('[data-erreur]');
  if (!p) {
    p = document.createElement('p');
    p.dataset.erreur = '';
    p.setAttribute('role', 'alert');
    p.className = 'mt-6 text-sm';
    p.style.color = 'oklch(57.7% .245 27.325)';
    etapes[courante].querySelector('[data-nav]').before(p);
  }
  p.textContent = message;
  p.hidden = !message;
  return Boolean(message);
}

function erreurEtape(n) {
  if (n === 1) {
    if (!valeurRadio('mode')) return 'Choisissez au cabinet, en visio ou à domicile.';
    if ($('champ-motif').value !== 'urgence' && (!jourChoisi || heureChoisie === null)) return 'Choisissez un jour et un horaire.';
    if (valeurRadio('mode') === 'cabinet' && !valeurRadio('cabinet')) return 'Choisissez un cabinet.';
    if (valeurRadio('mode') === 'domicile' && !form.ville.value.trim()) return 'Indiquez votre ville ou code postal, pour calculer le déplacement.';
  }
  return '';
}
form.querySelectorAll('[data-suite]').forEach((b) => b.addEventListener('click', () => {
  if (bloquer(erreurEtape(courante))) return;
  allerA(courante + 1);
}));
form.querySelectorAll('[data-retour]').forEach((b) => b.addEventListener('click', () => allerA(courante - 1)));

// --- Étape 1 : le besoin -------------------------------------------------------
function majBesoin() {
  const besoin = valeurRadio('besoin');
  $('bloc-liste').hidden = besoin !== 'liste';
  if (besoin && besoin !== 'liste') $('champ-motif').value = besoin;
  majMotif();
}
form.querySelectorAll('input[name="besoin"]').forEach((r) => r.addEventListener('change', majBesoin));
$('champ-motif').addEventListener('change', majMotif);

function majMotif() {
  const cle = $('champ-motif').value;
  const motif = motifs[cle];
  // Seuls les psychologues qui accompagnent ce motif sont proposés (tous pour « orientation », « urgence », « autre »).
  const tous = !cle || ['orientation', 'urgence', 'autre'].includes(cle);
  const adaptes = Object.keys(psys).filter((id) => psys[id].slugs.includes(cle));
  Object.keys(psys).forEach((id) => {
    const r = form.querySelector(`input[data-psy="${id}"]`);
    if (!r) return;
    const visible = tous || adaptes.includes(id);
    r.closest('label').style.display = visible ? '' : 'none';
    if (!visible && r.checked) coche('input[name="praticien"][value="Sans préférence"]');
    const badge = form.querySelector(`[data-reco="${id}"]`);
    if (badge) badge.hidden = tous || !adaptes.includes(id);
  });
  const note = $('note-psys');
  note.textContent = tous ? '' : !adaptes.length
    ? 'Aucun psychologue présenté sur le site ne propose encore ce motif, mais d\'autres psychologues du réseau peuvent vous recevoir : laissez « Peu importe », nous vous trouvons quelqu\'un.'
    : `${adaptes.length} psychologue${adaptes.length > 1 ? 's du réseau accompagnent' : ' du réseau accompagne'} ce motif.`;
  note.hidden = tous;

  const lien = $('lien-motif');
  if (cle === 'urgence') {
    lien.innerHTML = 'Nous essayons de vous recevoir <strong>dans la journée si un psychologue est disponible</strong>. En cas de danger, appelez le 15, le 112 ou le 3114, ou rendez-vous aux urgences (<a href="urgences.html" class="underline">contacts d\'urgence</a>).';
    lien.hidden = false;
  } else if (motif && motif.lien) {
    lien.innerHTML = `Pour en savoir plus : <a href="${motif.lien}" class="text-sage underline underline-offset-4" target="_blank">${motif.libelle}</a>`;
    lien.hidden = false;
  } else {
    lien.hidden = true;
  }
  majLieux();
}

// --- Étape 2 : lieu, moment, psychologue ---------------------------------------
function majLieux() {
  const psy = psyChoisi();
  // Bilans psychologiques : premier entretien et restitution possibles en visio, passation en présentiel à Paris 11e ; pour un enfant ou un ado, certains se font aussi à Vitry-sur-Seine.
  const motif = motifs[$('champ-motif').value];
  const surPlace = Boolean(motif && motif.surPlace);
  const jeune = Boolean(motif && motif.enfant) || ['Pour mon enfant', 'Pour mon ado'].includes(valeurRadio('pour qui'));
  let lieuxBilan = surPlace && motif.vitry && jeune ? ['paris', 'vitry'] : ['paris'];
  if (psy && lieuxBilan.some((l) => psy.lieux.includes(l))) lieuxBilan = lieuxBilan.filter((l) => psy.lieux.includes(l));
  const nomsBilan = { paris: 'Paris 11e (133 boulevard Voltaire)', vitry: 'Vitry-sur-Seine (100 avenue Rouget de Lisle)' };
  const proposes = surPlace ? [...lieuxBilan, 'visio'] : psy ? psy.lieux : null;
  // Modes : visio et domicile seulement si le psychologue choisi les propose ; cabinet s'il a au moins un cabinet.
  const aCabinet = !proposes || proposes.some((l) => !['visio', 'domicile'].includes(l));
  const dispo = { cabinet: aCabinet, visio: !proposes || proposes.includes('visio'), domicile: proposes ? proposes.includes('domicile') : Object.values(psys).some((p) => p.lieux.includes('domicile')) };
  // Si le lieu déjà choisi n'est pas proposé par ce psychologue, on le retire et on le dit clairement.
  let retire = '';
  form.querySelectorAll('input[data-mode]').forEach((r) => {
    const ok = dispo[r.dataset.mode];
    r.closest('label').style.display = ok ? '' : 'none';
    r.disabled = !ok;
    if (!ok && r.checked) { r.checked = false; retire = r.closest('label').querySelector('.font-medium').textContent.toLowerCase(); }
  });
  form.querySelectorAll('input[data-lieu]').forEach((r) => {
    const ok = !proposes || proposes.includes(r.dataset.lieu);
    r.closest('label').style.display = ok ? '' : 'none';
    r.disabled = !ok;
    if (!ok && r.checked) { r.checked = false; retire = 'à ' + r.value; }
  });
  // Un seul cabinet possible : il est choisi d'office.
  const libres = [...form.querySelectorAll('input[data-lieu]')].filter((r) => !r.disabled);
  if (libres.length === 1) libres[0].checked = true;
  if (surPlace) retire = '';
  const note = $('note-lieux');
  note.textContent = surPlace ? `Le premier entretien et la restitution peuvent se faire en visio. La passation du bilan se fait obligatoirement en présentiel, à ${lieuxBilan.map((l) => nomsBilan[l]).join(' ou à ')}.` : !psy ? '' : retire
    ? `Attention : ${choisi().value} ne consulte pas ${retire}. ` + (form.querySelector('input[data-lieu]:checked:not(:disabled)')
      ? `Le lieu devient ${form.querySelector('input[data-lieu]:checked').value}, son cabinet. Vous pouvez aussi choisir un autre mode ci-dessus.`
      : 'Choisissez un des lieux proposés ci-dessus.')
    : `Seuls les lieux où ${choisi().value} consulte sont proposés.`;
  note.className = retire ? 'mt-3 rounded-xl border border-clay/40 bg-clay/10 p-3 text-sm font-medium text-foreground' : 'mt-3 text-xs text-muted-foreground';
  note.hidden = !psy && !surPlace;
  if (retire) note.scrollIntoView({ behavior: 'smooth', block: 'center' });
  majMode();
}

function majMode() {
  const mode = valeurRadio('mode');
  $('bloc-cabinets').hidden = mode !== 'cabinet';
  $('note-domicile').hidden = mode !== 'domicile';
  $('bloc-ville').hidden = mode !== 'domicile';
  majRecap();
}
form.querySelectorAll('input[name="mode"], input[name="cabinet"]').forEach((r) => r.addEventListener('change', majMode));
form.querySelectorAll('input[name="praticien"]').forEach((r) => r.addEventListener('change', () => {
  $('r-psy-court').textContent = choisi().dataset.psy ? choisi().value : 'Peu importe, orientez-moi';
  majLieux();
}));


// --- Calendrier : tous les jours sauf le samedi, de 7 h à 22 h (dernière séance à 21 h) ---
const JOURS_VISIBLES = 7;
const JOURS_MAX = 42;
const HEURES = Array.from({ length: 15 }, (_, i) => 7 + i); // 7 h → 21 h
const ouvert = (jour) => jour.getDay() !== 6;
const majore = (jour, h) => h >= 20 || jour.getDay() === 0; // tarif soir et dimanche
let decalage = 0;
let jourChoisi = null;
let heureChoisie = null;
const aujourdhui = new Date();
aujourdhui.setHours(0, 0, 0, 0);
const ajouterJours = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const memeJour = (a, b) => a && b && a.getTime() === b.getTime();
const fmtJour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtMois = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const fmtCourt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });

function heuresDisponibles(jour) {
  if (!ouvert(jour)) return [];
  if (!memeJour(jour, aujourdhui)) return HEURES;
  const limite = new Date().getHours() + 2; // au moins 2 h de délai
  return HEURES.filter((h) => h >= limite);
}

function dessinerJours() {
  const conteneur = $('jours');
  conteneur.innerHTML = '';
  const debut = ajouterJours(aujourdhui, decalage);
  $('mois').textContent = fmtMois.format(debut);
  for (let i = 0; i < JOURS_VISIBLES; i += 1) {
    const jour = ajouterJours(debut, i);
    const b = document.createElement('button');
    b.type = 'button';
    b.disabled = heuresDisponibles(jour).length === 0;
    b.setAttribute('aria-pressed', memeJour(jour, jourChoisi));
    b.className = 'flex flex-col items-center rounded-xl border border-border py-3 text-sm transition-colors hover:border-sage/40 disabled:cursor-not-allowed disabled:opacity-30 aria-pressed:border-sage aria-pressed:bg-sage aria-pressed:text-sage-foreground';
    b.innerHTML = `<span class="text-[11px] uppercase tracking-wider opacity-70">${fmtCourt.format(jour).replace('.', '')}</span><span class="font-serif text-lg">${jour.getDate()}</span>`;
    b.setAttribute('aria-label', `${fmtJour.format(jour)}${ouvert(jour) ? '' : ' (fermé)'}`);
    b.addEventListener('click', () => { jourChoisi = jour; heureChoisie = null; dessinerJours(); dessinerCreneaux(); majRecap(); });
    conteneur.appendChild(b);
  }
  $('jours-prec').disabled = decalage === 0;
  $('jours-suiv').disabled = decalage + JOURS_VISIBLES >= JOURS_MAX;
}

function dessinerCreneaux() {
  const conteneur = $('creneaux');
  conteneur.innerHTML = '';
  if (!jourChoisi) {
    conteneur.innerHTML = '<p class="col-span-full text-sm text-muted-foreground">Choisissez d\'abord un jour.</p>';
    return;
  }
  heuresDisponibles(jourChoisi).forEach((h) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', h === heureChoisie);
    b.className = 'relative rounded-md py-2 text-sm ring-1 ring-border transition-colors hover:bg-secondary aria-pressed:bg-sage aria-pressed:text-sage-foreground aria-pressed:ring-sage';
    b.innerHTML = `${String(h).padStart(2, '0')}:00${majore(jourChoisi, h) ? '<span class="absolute top-1 right-1 size-1.5 rounded-full bg-clay" title="Tarif soir / dimanche"></span>' : ''}`;
    b.addEventListener('click', () => { heureChoisie = h; dessinerCreneaux(); majRecap(); });
    conteneur.appendChild(b);
  });
}
$('jours-prec').addEventListener('click', () => { decalage = Math.max(0, decalage - JOURS_VISIBLES); dessinerJours(); });
$('jours-suiv').addEventListener('click', () => { decalage += JOURS_VISIBLES; dessinerJours(); });

// --- Récapitulatif et tarif ----------------------------------------------------
function tarifDeBase() {
  const cle = $('champ-motif').value;
  const motif = motifs[cle];
  if (motif && motif.type === 'bilan') return [motif.tarif || tarifs.bilan, 'le bilan', true];
  if (jourChoisi && heureChoisie !== null && majore(jourChoisi, heureChoisie)) return [tarifs.majore, 'soir / dimanche', false];
  if (cle === 'emdr') return [tarifs.emdr, 'la séance', false];
  if (valeurRadio('pour qui') === 'Pour mon enfant') return [tarifs.enfant, 'la séance (40 min)', false];
  return [tarifs.consultation, 'la séance (45 min)', false];
}

function tarif() {
  const [prix, detail, bilan] = tarifDeBase();
  const frais = valeurRadio('mode') === 'domicile' ? FRAIS : '';
  if (!bilan && form.querySelector('input[name="tarif jeunes"]').checked) {
    return `${Math.round(parseInt(prix, 10) * (1 - tarifs.reduction / 100))} € · tarif 18 – 25 ans${frais}`;
  }
  return `${prix} · ${detail}${frais}`;
}

function lieuTexte() {
  const mode = valeurRadio('mode');
  if (mode === 'visio') return 'En visio';
  if (mode === 'domicile') return `À domicile${form.ville.value.trim() ? ` (${form.ville.value.trim()})` : ''}`;
  if (mode === 'cabinet') return valeurRadio('cabinet') || 'Au cabinet';
  return '—';
}

function majRecap() {
  const motif = motifs[$('champ-motif').value];
  $('r-motif').textContent = motif ? `${motif.libelle} · ${valeurRadio('pour qui').toLowerCase()}` : '—';
  $('r-lieu').textContent = lieuTexte();
  $('r-quand').textContent = jourChoisi && heureChoisie !== null ? `${fmtJour.format(jourChoisi)} à ${heureChoisie} h` : '—';
  $('champ-date').value = jourChoisi ? fmtJour.format(jourChoisi) : '';
  $('champ-heure').value = heureChoisie !== null ? `${heureChoisie}:00` : '';
  const r = choisi();
  $('r-psy').textContent = r && r.dataset.psy ? r.value : 'Peu importe, orientez-moi';
  $('r-tarif').textContent = tarif();
  $('r-tarif-note').textContent = tarifDeBase()[2] ? '' : `${tarifs.majore} à partir de 20 h et le dimanche.`;
  $('champ-tarif').value = tarif();
  $('champ-lieu').value = lieuTexte();
}
form.querySelectorAll('input[name="pour qui"]').forEach((r) => r.addEventListener('change', majLieux));
form.addEventListener('change', majRecap);
form.ville.addEventListener('input', majRecap);

// --- Pré-remplissage depuis l'URL : rdv.html?motif=tdah&psy=viva&lieu=visio ----
const params = new URLSearchParams(location.search);
const motifUrl = params.get('motif');
if (motifUrl && motifs[motifUrl]) {
  if (!coche(`input[data-besoin="${CSS.escape(motifUrl)}"]`)) coche('input[data-besoin="liste"]');
  $('champ-motif').value = motifUrl;
}
if (params.get('psy') && coche(`input[data-psy="${CSS.escape(params.get('psy'))}"]`)) {
  $('bloc-psy').open = true;
  $('r-psy-court').textContent = choisi().value;
}
const lieuUrl = params.get('lieu');
if (lieuUrl === 'visio' || lieuUrl === 'domicile') coche(`input[data-mode="${lieuUrl}"]`);
else if (lieuUrl && coche(`input[data-lieu="${CSS.escape(lieuUrl)}"]`)) coche('input[data-mode="cabinet"]');

$('bloc-liste').hidden = valeurRadio('besoin') !== 'liste';
// Le premier jour ouvert est présélectionné, pour que les horaires s'affichent tout de suite.
for (let i = 0; i < JOURS_MAX && !jourChoisi; i += 1) {
  const jour = ajouterJours(aujourdhui, i);
  if (heuresDisponibles(jour).length) jourChoisi = jour;
}
dessinerJours();
dessinerCreneaux();
majMotif();

// --- Étape 3 : la personne qui consulte ------------------------------------------
const BILANS_PSY = ['bilan-psychologique', 'wisc-v', 'wais-v', 'bilans-projectifs', 'tests-de-personnalite'];
function majPersonne() {
  const qui = valeurRadio('pour qui');
  const couple = qui.startsWith('En couple');
  const parent = qui === 'Pour mon enfant' || qui === 'Pour mon ado';
  $('titre-personne').textContent = parent ? (qui === 'Pour mon ado' ? 'Votre ado' : 'Votre enfant') : couple ? 'Les personnes qui consultent' : 'La personne qui consulte';
  $('label-age').textContent = parent ? 'Son âge' : couple ? 'Les âges de chacun' : 'Votre âge';
  $('champ-age').placeholder = parent ? (qui === 'Pour mon ado' ? 'Ex. : 15' : 'Ex. : 8') : couple ? 'Ex. : 38 et 41' : 'Ex. : 34';
  $('bloc-sexe').hidden = couple;
  $('label-nom').textContent = parent ? 'Prénom et nom du parent' : 'Prénom et nom';

  const cle = $('champ-motif').value;
  let question = parent ? 'Qu\'est-ce qui vous amène à consulter pour lui ou elle ?' : 'Qu\'est-ce qui vous amène ?';
  let exemple = 'Ex. : ce qui est difficile en ce moment, depuis quand, ce que vous attendez de ce rendez-vous…';
  if (BILANS_PSY.includes(cle)) {
    question = 'Pourquoi souhaitez-vous faire ce bilan ?';
    exemple = parent
      ? 'Ex. : difficultés à l\'école, demande de l\'école ou d\'un médecin, question sur un haut potentiel. Un bilan a-t-il déjà été fait ?'
      : 'Ex. : mieux me connaître, demande d\'un médecin, difficultés de concentration, question sur un haut potentiel. Un bilan a-t-il déjà été fait ?';
  } else if (cle.startsWith('bilan-tdah')) {
    question = 'Pourquoi souhaitez-vous faire ce bilan ?';
    exemple = 'Ex. : ce que vous observez au quotidien, à l\'école ou au travail, depuis quand, qui vous l\'a conseillé. Un bilan a-t-il déjà été fait ?';
  } else if (cle === 'bilan-de-competences') {
    question = 'Pourquoi souhaitez-vous faire ce bilan ?';
    exemple = 'Ex. : votre métier actuel, une envie de changement, un projet, une date limite…';
  } else if (cle === 'entreprise') {
    question = 'Quel est le besoin de votre entreprise ?';
    exemple = 'Ex. : la situation, le nombre de personnes concernées, le délai souhaité…';
  }
  $('label-detail').textContent = question;
  $('champ-detail').placeholder = exemple;
}
form.addEventListener('change', majPersonne);
majPersonne();

function manquePersonne() {
  const age = $('champ-age').value.trim();
  if (valeurRadio('pour qui').startsWith('En couple')) return /\d/.test(age) ? '' : 'Indiquez les âges des personnes qui consultent.';
  const n = parseInt(age, 10);
  if (!/^\d{1,3}\s*(ans?)?$/i.test(age) || n > 120) return 'Indiquez l\'âge de la personne qui consulte, en chiffres.';
  if (!valeurRadio('Sexe')) return 'Indiquez le sexe, ou choisissez « Ne souhaite pas préciser ».';
  return '';
}

// « Autre » : un champ libre s'affiche pour préciser comment le site a été connu.
const source = form.elements['A connu le site par'];
const majSource = () => { $('bloc-source-autre').hidden = source.value !== 'Autre'; };
source.addEventListener('change', majSource);
majSource();

// Contenu de l'email : le motif en toutes lettres, sans les champs techniques en double.
// Les noms des champs restent sans accents : Web3Forms les affiche mal dans l'email (« Ã‚ge »).
function donneesDemande() {
  const fd = new FormData(form);
  const motif = $('champ-motif').selectedOptions[0]?.textContent || '';
  fd.set('subject', `DEMANDE DE RENDEZ-VOUS patient : ${form.nom.value.trim()}${motif ? ` · ${motif}` : ''}`);
  fd.set('motif', motif);
  fd.delete('besoin');
  const precision = $('champ-source-autre').value.trim();
  if (source.value === 'Autre' && precision) fd.set('A connu le site par', `Autre : ${precision}`);
  if (valeurRadio('pour qui').startsWith('En couple')) fd.delete('Sexe');
  if (!$('champ-detail').value.trim()) fd.set('Demande', 'Non précisé');
  return fd;
}

// --- Envoi ---------------------------------------------------------------------
form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  $('form-erreur').hidden = true;
  for (let n = 0; n < etapes.length - 1; n += 1) {
    const message = erreurEtape(n);
    if (message) { allerA(n); bloquer(message); return; }
  }
  let manque = manquePersonne();
  if (manque) { /* message déjà prêt */ } else if (!form.nom.value.trim()) manque = 'Indiquez votre prénom et votre nom.';
  else if (!$('champ-tel').value.trim() && !$('champ-email').value.trim()) manque = 'Indiquez un numéro de téléphone ou un email, pour que nous puissions vous recontacter.';
  else if (!source.value) manque = 'Indiquez comment vous avez connu notre site.';
  else if (!form.checkValidity()) manque = 'Vérifiez votre email ou votre numéro.';
  alerte.textContent = manque;
  alerte.hidden = !manque;
  if (manque) return;

  const bouton = form.querySelector('button[type="submit"]');
  bouton.disabled = true;
  bouton.textContent = 'Envoi en cours…';
  const ctl = new AbortController();
  const minuteur = setTimeout(() => ctl.abort(), 20000);
  try {
    const rep = await fetch(form.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: donneesDemande(),
      signal: ctl.signal,
    });
    const data = await rep.json().catch(() => ({}));
    if (!rep.ok || String(data.success) !== 'true') throw new Error(data.message || rep.status);
    etapes.forEach((f) => { f.hidden = true; });
    $('progression').hidden = true;
    // Délai de rappel annoncé : dans la journée avant 17 h (heure de Paris), sinon demain au plus tard.
    const heureParis = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris' }).formatToParts(new Date()).find((p) => p.type === 'hour').value);
    $('delai-rappel').textContent = heureParis < 17
      ? 'Nous prenons contact avec vous dans la journée pour confirmer votre rendez-vous.'
      : 'Nous prenons contact avec vous demain au plus tard pour confirmer votre rendez-vous.';
    $('form-merci').hidden = false;
    $('form-merci').focus();
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    // Le service d'envoi ne répond pas : on propose d'envoyer la demande, déjà rédigée, par email.
    const lignes = [];
    for (const [cle, val] of donneesDemande()) {
      if (['access_key', 'subject', 'from_name', 'botcheck', 'TYPE DE MESSAGE'].includes(cle) || !String(val).trim()) continue;
      lignes.push(`${cle.charAt(0).toUpperCase() + cle.slice(1)} : ${val}`);
    }
    const texte = lignes.join('\n');
    const dest = form.dataset.email;
    $('erreur-mailto').href = `mailto:${dest}?subject=${encodeURIComponent('Demande de rendez-vous')}&body=${encodeURIComponent(texte)}`;
    $('erreur-copier').onclick = async () => {
      try { await navigator.clipboard.writeText(texte); $('erreur-copier').textContent = 'Copié !'; } catch (e) { /* rien */ }
    };
    $('form-erreur').hidden = false;
    $('form-erreur').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } finally {
    clearTimeout(minuteur);
    bouton.disabled = false;
    bouton.textContent = 'Envoyer ma demande';
  }
});
