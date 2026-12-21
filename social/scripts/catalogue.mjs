// Catalogue des dessins : familles (un seul motif par famille dans un visuel) et liaisons.
import fs from 'fs';
const fam = {
  chopes: 'm000 m085 m302', chope: 'm007', guitare: 'm001 m182', houblon: 'm003 m184 m303 m665',
  platines: 'm004 m185 m552', tente: 'm005 m189', foodtruck: 'm006', caravane: 'm086', dj: 'm009 m519 m191',
  enceinte: 'm010', guirlande: 'm011 m301 m590', vinyle: 'm012', live: 'm014 m186', guitariste: 'm016 m190',
  batteur: 'm017 m187 m553', verre: 'm611', chapiteau: 'm083', chanteur: 'm084', feu: 'm087 m307', micro: 'm089',
  panneau: 'm090', danseur: 'm183', standjazz: 'm297', saxo: 'm298', trompette: 'm300', portee: 'm299 m305 m308 m311',
  jazzlive: 'm304', bouteilles: 'm306', transat: 'm309 m310', rollercouple: 'm586', rollerdanseur: 'm587 m588',
  rollerfille: 'm592', rollersaut: 'm593', rollerparty: 'm589', boombox: 'm591',
};
const themes = {
  roller: 'rollercouple rollerdanseur rollerfille rollersaut rollerparty boombox',
  jazz: 'standjazz saxo trompette portee jazzlive',
  biere: 'chopes chope houblon bouteilles verre',
  musique: 'guitare platines dj enceinte vinyle live guitariste batteur chanteur micro danseur boombox',
  festival: 'tente foodtruck caravane guirlande chapiteau feu panneau transat houblon',
};
const links = {
  coeur: 'm039 m107 m324 m632 m641 m646 m340', etoile: 'm037 m041 m051 m207 m213 m635 m652 m644 m165 m139',
  eclat: 'm624 m627', note: 'm033 m040 m049 m201 m205 m228 m631 m645 m655 m636 m151 m155',
  trait: 'm020 m024 m109 m111 m113 m115 m116 m132 m141 m321 m330 m333 m643 m219 m657 m029 m043 m614 m120 m143',
};
const medium = 'm597 m620 m619 m101 m319';
const size = id => {
  for (const d of ['public/doodles/lib', 'out/lib-all']) {
    const f = `${d}/${id}.svg`;
    if (fs.existsSync(f)) {
      if (d !== 'public/doodles/lib') fs.copyFileSync(f, `public/doodles/lib/${id}.svg`);
      const m = fs.readFileSync(f, 'utf8').match(/width="([\d.]+)" height="([\d.]+)"/);
      return { w: Math.round(+m[1]), h: Math.round(+m[2]) };
    }
  }
  throw new Error(id);
};
const big = Object.entries(fam).flatMap(([f, ids]) => ids.split(' ').map(id => ({ id, fam: f, ...size(id) })));
const small = Object.entries(links).flatMap(([k, ids]) => ids.split(' ').map(id => ({ id, kind: k, ...size(id) })));
const mid = medium.split(' ').map(id => ({ id, kind: 'objet', ...size(id) }));
const used = new Set([...big, ...small, ...mid].map(x => x.id));
for (const f of fs.readdirSync('public/doodles/lib')) if (!used.has(f.slice(0, 4))) fs.renameSync(`public/doodles/lib/${f}`, `out/lib-all/${f}`);
fs.writeFileSync('src/brand/doodle-lib.json', JSON.stringify({ big, mid, small, themes: Object.fromEntries(Object.entries(themes).map(([k, v]) => [k, v.split(' ')])) }, null, 1));
console.log(big.length, mid.length, small.length, fs.readdirSync('public/doodles/lib').length);
