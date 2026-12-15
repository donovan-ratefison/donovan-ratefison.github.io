// Teinte des reliures, commune à l'étagère (books.js, shelf.js, archive.js) et à l'article (post.ejs : signet, couverture du livre ouvert).
// Chargé dans <head> (head.ejs), avant tout autre script : les constantes sont globales.

// Teintes par matiere : cuir, toile teinte (indigo, garance, curcuma, olive, noyer), cartonnage, kraft.
const PALETTES = {
  leather: ['#5c201b', '#6b4025', '#24392c', '#202c3e', '#3b2519'],
  cloth: ['#2c405f', '#8f3b2b', '#b5832c', '#505b34', '#5d3c2b'],
  board: ['#56635a', '#4d5a69', '#6c685c', '#6e463d'],
  kraft: ['#b38e5e', '#a27c4e', '#c19b6a', '#97724a']
};
const palOf = material => PALETTES[material] || PALETTES.board;
const hash = s => {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
};

// Cases du meuble : une par rayon (accueil), ou une par annee (page de rayon). Une serie reste dans la case de son premier tome.
// list : livres du plus ancien au plus recent ({ url, series, date ISO, shelf }). Renvoie { cle: [livres] }.
function bays(list, byYear) {
  const first = {}, out = {};
  for (const p of list) if (p.series) first[p.series] ||= p;
  for (const p of list) (out[byYear ? (first[p.series] || p).date.slice(0, 4) : p.shelf] ||= []).push(p);
  return out;
}

// Groupes d'une case (une serie = un groupe, a la place de son premier tome) et indice de teinte de chaque groupe dans la palette :
// stable, toujours different de celui du voisin de gauche. Renvoie [{ g: [livres], ci }].
function tintGroups(list, pal) {
  const groups = [], seen = {};
  for (const p of list) {
    if (!p.series) groups.push([p]);
    else if (seen[p.series]) seen[p.series].push(p);
    else groups.push(seen[p.series] = [p]);
  }
  let prev = -1;
  return groups.map(g => ({ g, ci: prev = (prev + 1 + hash(g[0].series || g[0].url) % (pal.length - 1)) % pal.length }));
}
