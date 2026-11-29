// Έλεγχος από άκρη σε άκρη πάνω σε backend που τρέχει (npm run check).
// Τρέχει τη ροή του demo και τους λειτουργικούς ελέγχους της προδιαγραφής.
// ΠΡΟΣΟΧΗ: επαναφέρει τα δεδομένα επίδειξης στην αρχή και στο τέλος.
//   API_URL=http://localhost:3000 npm run check
import crypto from 'node:crypto';
import { config } from '../config.js';
import { totpAt } from '../services/security.js';

const API = (process.env.API_URL || `http://localhost:${config.port}`).replace(/\/$/, '') + '/api';
let failures = 0;

class Agent {
  constructor() {
    this.jar = {};
  }
  async req(method, path, body, headers = {}) {
    const res = await fetch(API + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'unipoint',
        Cookie: Object.entries(this.jar)
          .map(([k, v]) => `${k}=${v}`)
          .join('; '),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [kv] = c.split(';');
      const [k, v] = kv.split('=');
      this.jar[k] = v;
    }
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: res.status, data };
  }
  get = (p) => this.req('GET', p);
  post = (p, b) => this.req('POST', p, b ?? {});
  patch = (p, b) => this.req('PATCH', p, b);
}

function check(name, cond, extra) {
  if (cond) console.log(`  ✓ ${name}`);
  else {
    failures++;
    console.log(`  ✗ ${name}`, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400));
  }
}

const uuid = () => crypto.randomUUID();

async function login(email, secret) {
  const a = new Agent();
  const r = await a.post('/staff/login', { email, password: config.demoPassword });
  if (r.status !== 200) throw new Error(`login ${email}: ${JSON.stringify(r.data)}`);
  if (r.data.mfa === 'enroll') {
    const s = await a.get('/staff/mfa/setup');
    secret = s.data.secret.replace(/\s/g, '');
  }
  if (r.data.mfa !== 'none') {
    const code = totpAt(secret || config.demoTotpSecret, Math.floor(Date.now() / 30000));
    const v = await a.post('/staff/mfa/verify', { code });
    if (v.status !== 200) throw new Error(`mfa ${email}: ${JSON.stringify(v.data)}`);
  }
  return a;
}

async function main() {
  console.log(`API: ${API}`);
  const ops = await login('ops@demo.unipoint');
  await ops.post('/ops/demo/reset');

  console.log('\nΔημόσιο API');
  const pub = new Agent();
  const inst = await pub.get('/institutions');
  check('ιδρύματα', inst.status === 200 && inst.data.length === 2, inst.data);
  const place = await pub.get('/places/ekpa-di-elv-a');
  check('σελίδα σημείου (κωδικός χωρίς κεφαλαία)', place.status === 200 && place.data.level === 0, place.data);
  const unknown = await pub.get('/places/NOPE-123');
  check('άγνωστος κωδικός → 404', unknown.status === 404 && unknown.data.error === 'errors.unknownPlace');
  const search = await pub.get('/places?q=' + encodeURIComponent('ανελκυστηρας'));
  check('αναζήτηση χωρίς τόνους', search.data.length >= 3, search.data.map?.((p) => p.code));
  // Τα 3 ανοιχτά των παλιών σημείων του Τμήματος Πληροφορικής δεν φαίνονται πια στον κατάλογο (04).
  const open = await pub.get('/places?status=open');
  check('λίστα ανοιχτών (2)', open.data.length === 2, open.data.map?.((p) => p.code));
  const idx = await pub.get('/index');
  check('Δείκτης με 2 ιδρύματα', idx.data.rows?.length === 2);
  const noHeader = await fetch(API + '/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  check('POST χωρίς κεφαλίδα εφαρμογής → 403 (CSRF)', noHeader.status === 403);

  console.log('\nΡοή αναφοράς');
  const bad = await pub.post('/reports', { placeCode: 'EKPA-DI-ELV-A', kind: 'new', idempotencyKey: uuid() });
  check('χωρίς κατηγορία → 400 errors.noCategory', bad.status === 400 && bad.data.fields?.category === 'errors.noCategory', bad.data);
  const key = uuid();
  const body = { placeCode: 'EKPA-DI-ELV-A', kind: 'new', category: 'elevator', details: ['not_working'], text: 'Δεν έρχεται.', idempotencyKey: key };
  const [r1, r2] = await Promise.all([pub.post('/reports', body), pub.post('/reports', body)]);
  const created = [r1, r2].filter((r) => r.status === 201);
  check('διπλό πάτημα «Αποστολή» → μία αναφορά', created.length === 1 && [r1, r2].some((r) => r.data.duplicate), [r1.data, r2.data]);
  const incidentId = created[0]?.data.incidentId;
  const p2 = await pub.get('/places/EKPA-DI-ELV-A');
  check('το σημείο γίνεται πορτοκαλί (επίπεδο 1)', p2.data.level === 1 && p2.data.you.reported, p2.data);
  const again = await pub.post('/reports', { ...body, kind: 'still_broken', idempotencyKey: uuid() });
  check('η ίδια συσκευή δεν μετρά δύο φορές', again.status === 200 && again.data.duplicate);
  const other = new Agent();
  const conf = await other.post('/reports', { placeCode: 'EKPA-DI-ELV-A', kind: 'still_broken', idempotencyKey: uuid() });
  check('άλλη συσκευή επιβεβαιώνει', conf.status === 201 && conf.data.status === 'confirmed', conf.data);
  const p3 = await pub.get('/places/EKPA-DI-ELV-A');
  check('επίπεδο 2 μετά από 2 άτομα', p3.data.level === 2);
  const hp = await new Agent().post('/reports', { ...body, idempotencyKey: uuid(), hp: 'http://spam' });
  check('honeypot → «υπό έλεγχο»', hp.status === 201 && hp.data.status === 'review');

  console.log('\nΕπιλογές ανά κατηγορία και σημεία του Τμήματος Πληροφορικής (από το main)');
  const noText = await new Agent().post('/reports', { placeCode: 'EKPA-DI-STAIR-MAIN', kind: 'new', category: 'other', text: '   ', idempotencyKey: uuid() });
  check('«Άλλο» χωρίς περιγραφή → 400 errors.descriptionRequired', noText.status === 400 && noText.data.fields?.text === 'errors.descriptionRequired', noText.data);
  const diList = await pub.get('/places?institution=ekpa&building=di');
  const diCodes = (diList.data || []).map((p) => p.code);
  check('ο κατάλογος δείχνει τα 8 νέα σημεία, όχι τα παλιά', diCodes.length === 8 && diCodes.includes('EKPA-DI-AMPH') && !diCodes.includes('EKPA-DI-ELV-B'), diCodes);
  const legacy = await pub.get('/places/EKPA-DI-ELV-B');
  check('ένα παλιό σημείο ανοίγει ακόμη από το QR του', legacy.status === 200 && legacy.data.code === 'EKPA-DI-ELV-B');

  console.log('\nΌριο νέων συμβάντων → challenge');
  const spammer = new Agent();
  const codes = ['EKPA-DI-WC-1', 'EKPA-MED-ELV-1', 'AUEB-MAIN-ELV-2', 'AUEB-MAIN-WC-2'];
  const res = [];
  for (const code of codes) res.push(await spammer.post('/reports', { placeCode: code, kind: 'new', category: 'other', text: 'Δοκιμή ορίου.', idempotencyKey: uuid() }));
  check('3 νέα συμβάντα περνούν', res.slice(0, 3).every((r) => r.status === 201), res.map((r) => r.status));
  check('το 4ο σε 10 λεπτά ζητά challenge (202)', res[3].status === 202 && res[3].data.challenge, res[3].data);
  const skip = await spammer.post('/reports', { placeCode: codes[3], kind: 'new', category: 'other', text: 'Δοκιμή ορίου.', idempotencyKey: uuid(), skipChallenge: true });
  check('«Αποστολή χωρίς έλεγχο» → «υπό έλεγχο»', skip.status === 201 && skip.data.status === 'review', skip.data);

  console.log('\nΣύνοψη και σελίδα ενέργειας');
  const dg = await ops.post('/ops/demo/digest-now');
  check('η σύνοψη στέλνει email', dg.status === 200 && dg.data.emails > 0, dg.data);
  const dg2 = await ops.post('/ops/demo/digest-now');
  check('δεύτερη σύνοψη χωρίς νέα → κανένα email', dg2.data.emails === 0, dg2.data);
  const inbox = await ops.get('/ops/demo/inbox');
  const mail = inbox.data.find((m) => m.kind === 'digest' && m.to_email === 'typa.ekpa@demo.unipoint' && m.text.includes('EKPA-DI-ELV-A'));
  check('email σύνοψης στην ΤΥΠΑ ΕΚΠΑ (ένα για πολλές αναφορές)', Boolean(mail), inbox.data.map?.((m) => m.subject));
  check('θέμα με ίδρυμα και πλήθη', /UniPoint · ΕΚΠΑ.*συμβάν.*αναφορ/.test(mail?.subject ?? ''), mail?.subject);
  const token = /\/a\/([A-Za-z0-9_-]+)/.exec(mail?.text ?? '')?.[1];
  const ga = await pub.get(`/a/${token}`);
  check('GET /a/token δεν αλλάζει κατάσταση', ga.status === 200 && ga.data.incident.officialStatus === 'received', ga.data);
  const pa = await pub.post(`/a/${token}`, {});
  check('POST /a/token: «Το είδαμε»', pa.status === 200 && pa.data.incident.officialStatus === 'seen', pa.data);
  const pa2 = await pub.post(`/a/${token}`, {});
  check('το token δεν ξαναδουλεύει', pa2.status === 409 && pa2.data.error === 'errors.linkUsed');

  console.log('\nΠροσωπικό και RLS');
  const typaEkpa = await login('typa.ekpa@demo.unipoint');
  const list = await typaEkpa.get('/staff/incidents');
  const all = [...list.data.groups.needsResponse, ...list.data.groups.inProgress, ...list.data.groups.closed];
  check('η ΤΥΠΑ ΕΚΠΑ βλέπει μόνο ΕΚΠΑ', all.length > 0 && all.every((i) => i.place.code.startsWith('EKPA')));
  const upd = await typaEkpa.patch(`/staff/incidents/${incidentId}`, { status: 'tech_confirmed', publicNote: 'Χρησιμοποιήστε τον ανελκυστήρα της πτέρυγας Β.' });
  check('ΤΥΠΑ: «Τεχνικά επιβεβαιωμένο»', upd.status === 200 && upd.data.officialStatus === 'tech_confirmed' && upd.data.level === 3, upd.data);
  const pubNote = await pub.get('/places/EKPA-DI-ELV-A');
  check('η σημείωση φαίνεται στη σελίδα σημείου', pubNote.data.incident?.publicNote?.includes('πτέρυγας Β'));
  const typaAueb = await login('typa.aueb@demo.unipoint');
  const cross = await typaAueb.get(`/staff/incidents/${incidentId}`);
  check('η ΤΥΠΑ ΟΠΑ δεν βλέπει συμβάν ΕΚΠΑ (απευθείας API)', cross.status === 404, cross.status);
  const crossPatch = await typaAueb.patch(`/staff/incidents/${incidentId}`, { status: 'resolved' });
  check('η ΤΥΠΑ ΟΠΑ δεν αλλάζει συμβάν ΕΚΠΑ', crossPatch.status === 404, crossPatch.status);
  const mopro = await login('mopro.ekpa@demo.unipoint');
  const mp = await mopro.patch(`/staff/incidents/${incidentId}`, { status: 'resolved' });
  check('η ΜοΠρο δεν κλείνει συμβάν', mp.status === 409);
  const resolved = await typaEkpa.patch(`/staff/incidents/${incidentId}`, { status: 'resolved' });
  check('ΤΥΠΑ: «Αποκαταστάθηκε» → πράσινο', resolved.data.closedAt && (await pub.get('/places/EKPA-DI-ELV-A')).data.level === 0);
  const still = await new Agent().post('/reports', { placeCode: 'EKPA-DI-ELV-A', kind: 'still_broken', idempotencyKey: uuid() });
  check('«Ακόμη δεν λειτουργεί» ξανανοίγει το συμβάν', still.data.status === 'reopened' && still.data.incidentId === incidentId, still.data);
  const unauth = await new Agent().get('/staff/incidents');
  check('πίνακας χωρίς σύνδεση → 401', unauth.status === 401);
  const notOps = await typaEkpa.get('/ops/overview');
  check('ΤΥΠΑ δεν μπαίνει στο /ops → 403', notOps.status === 403);

  console.log('\nQR και ομάδα');
  const qr = await pub.post('/qr-reports', { placeCode: 'EKPA-DI-WC-1', problem: 'unscannable', idempotencyKey: uuid() });
  check('δήλωση χαλασμένου QR', qr.status === 201);
  const queue = await ops.get('/ops/qr');
  check('φτάνει στην ουρά QR της ομάδας', queue.data.some((q) => q.code === 'EKPA-DI-WC-1'), queue.data);
  const review = await ops.get('/ops/review');
  check('ύποπτες αναφορές στον έλεγχο', review.data.length >= 2, review.data.length);
  const approve = await ops.post(`/ops/review/${review.data.find((x) => x.reason === 'rate_limit')?.id}`, { decision: 'approve' });
  check('έγκριση αναφοράς «υπό έλεγχο»', approve.status === 200 && approve.data.outcome, approve.data);
  const svg = await typaEkpa.get('/staff/places/EKPA-DI-ELV-A/qr.svg');
  check('QR SVG για εκτύπωση', typeof svg.data === 'string' && svg.data.includes('<svg') && svg.data.includes('EKPA-DI-ELV-A'));
  const svgOther = await typaAueb.get('/staff/places/EKPA-DI-ELV-A/qr.svg');
  check('QR άλλου ιδρύματος → 404', svgOther.status === 404);

  console.log('\nΑκολουθήστε ένα σημείο');
  const fan = new Agent();
  const f1 = await fan.post('/follows', { placeCode: 'EKPA-DI-ELV-A', channel: 'email', email: 'Fan@Example.gr', mode: 'until_fixed' });
  check('εγγραφή με email → 202 «στείλαμε email»', f1.status === 202 && f1.data.status === 'pending', f1.data);
  const f2 = await fan.post('/follows', { placeCode: 'EKPA-DI-ELV-A', channel: 'email', email: 'fan@example.gr' });
  check('ίδια διεύθυνση ξανά: ίδια απάντηση, χωρίς να φαίνεται αν υπάρχει', f2.status === 202 && f2.data.status === 'pending', f2.data);
  const fBad = await fan.post('/follows', { placeCode: 'EKPA-DI-ELV-A', channel: 'email', email: 'όχι-email' });
  check('λάθος email → 400 errors.badEmail', fBad.status === 400 && fBad.data.fields?.email === 'errors.badEmail', fBad.data);
  const box = await ops.get('/ops/demo/inbox');
  const confirmMails = box.data.filter((m) => m.kind === 'follow_confirm' && m.to_email === 'fan@example.gr');
  check('ένα μόνο email επιβεβαίωσης (όχι δεύτερο μέσα σε 10 λεπτά)', confirmMails.length === 1, confirmMails.length);
  const ftoken = confirmMails[0]?.text.match(/\/f\/([^\s]+)/)?.[1];
  const fview = await new Agent().get(`/follows/${ftoken}`);
  check('η σελίδα διαχείρισης δείχνει μασκαρισμένο email, ανεπιβεβαίωτο', fview.data.confirmed === false && fview.data.email === 'f•••@example.gr', fview.data);
  const fforged = await new Agent().get(`/follows/${ftoken?.slice(0, -2)}xx`);
  check('πλαστός σύνδεσμος → 404', fforged.status === 404);
  const fconf = await new Agent().post(`/follows/${ftoken}/confirm`);
  check('επιβεβαίωση με POST', fconf.data.confirmed === true, fconf.data);
  const oneClick = await fetch(`${API}/follows/${ftoken}/one-click`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'List-Unsubscribe=One-Click',
  });
  check('διακοπή με ένα κλικ (RFC 8058) χωρίς cookies/κεφαλίδες', oneClick.status === 200 && (await oneClick.json()).deleted === true);
  const fgone = await new Agent().get(`/follows/${ftoken}`);
  check('μετά τη διακοπή η εγγραφή έχει σβηστεί', fgone.status === 404 && fgone.data.error === 'errors.followGone', fgone.data);

  await ops.post('/ops/demo/reset');
  console.log(failures ? `\n✗ ${failures} έλεγχοι απέτυχαν` : '\n✓ Όλοι οι έλεγχοι πέρασαν');
  process.exitCode = failures ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
