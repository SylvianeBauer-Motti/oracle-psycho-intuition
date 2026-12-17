// Adresses e-mail auxquelles Sylviane ne souhaite ni vendre ni ouvrir ses
// inscriptions gratuites (refus déjà exprimé). La liste n’est jamais écrite dans le code : elle vient du secret
// Cloudflare ACHATS_REFUSES (adresses séparées par des virgules ou des espaces).
// Le contrôle a lieu AVANT la création de la page de paiement Stripe : aucun
// paiement, donc ni remboursement ni frais.
function normaliserEmail(email) {
  let [local = '', domaine = ''] = String(email || '').trim().toLowerCase().split('@');
  local = local.split('+')[0];
  if (domaine === 'googlemail.com') domaine = 'gmail.com';
  if (domaine === 'gmail.com') local = local.replace(/\./g, '');
  return domaine ? `${local}@${domaine}` : local;
}

function achatRefuse(email) {
  const liste = String(process.env.ACHATS_REFUSES || '').split(/[\s,;]+/).filter(Boolean).map(normaliserEmail);
  return !!email && liste.includes(normaliserEmail(email));
}

const MESSAGE_ACHAT_REFUSE = 'Cet achat n’est pas disponible.';
const MESSAGE_INSCRIPTION_REFUSEE = 'Cette inscription n’est pas disponible.';
module.exports = { normaliserEmail, achatRefuse, MESSAGE_ACHAT_REFUSE, MESSAGE_INSCRIPTION_REFUSEE };
