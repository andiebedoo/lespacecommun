// Formulaire de candidature : envoi par Web3Forms à l'adresse du centre.
const form = document.getElementById('form-candidature');
const merci = document.getElementById('form-merci');
const erreur = document.getElementById('form-erreur');

// Les cases à cocher multiples sont regroupées en une seule ligne dans l'email.
// Sans accents : Web3Forms affiche mal les accents dans les noms de champs.
// Libellés clairs dans l'email, pour ne pas confondre avec une demande de consultation.
const LIBELLES = {
  nom: 'Nom du psychologue candidat',
  telephone: 'Telephone du candidat',
  rpps: 'RPPS',
  departement: 'Departement du cabinet',
  ville: 'Ville',
  specialites: 'Specialites',
  presentation: 'Presentation du candidat',
  lien: 'Site ou profil en ligne',
  consentement: 'Accord pour recontact',
};

function regrouper(donnees) {
  const sortie = new FormData();
  [...new Set(donnees.keys())].forEach((cle) => sortie.append(LIBELLES[cle] || cle, donnees.getAll(cle).join(', ')));
  const nom = String(donnees.get('nom') || '').trim();
  if (nom) sortie.set('subject', `CANDIDATURE psychologue : ${nom} souhaite rejoindre L'Espace Commun (pas une demande de consultation)`);
  return sortie;
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (!form.reportValidity()) return;
  merci.hidden = true;
  erreur.hidden = true;
  const bouton = form.querySelector('button[type="submit"]');
  bouton.disabled = true;
  bouton.textContent = 'Envoi en cours…';
  try {
    const rep = await fetch(form.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: regrouper(new FormData(form)),
    });
    const data = await rep.json().catch(() => ({}));
    if (!rep.ok || String(data.success) !== 'true') throw new Error(data.message || rep.status);
    merci.hidden = false;
    form.reset();
  } catch (err) {
    erreur.hidden = false;
  } finally {
    bouton.disabled = false;
    bouton.textContent = 'Envoyer ma candidature';
  }
});
