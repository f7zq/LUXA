// The mailer script: talks SMTP to a local stand-in server, so the protocol, the encoding and the per-item results are proven
// without touching the real provider. The real send is a separate, manual step.
import net from 'node:net';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { checker } from '../../shared/checker.mjs';
const t = checker(), ok = (c, m) => t.ok(m, c);

const SCRIPT = new URL('../scripts/send-email.mjs', import.meta.url).pathname;

/** A tiny SMTP server: accepts two recipients, refuses one on demand, records every message it gets. */
function fakeSmtp({ refuse = [] } = {}) {
  const got = [];
  const srv = net.createServer((sock) => {
    let buf = '';
    let inData = false, data = '', rcpt = [], auth = 0;
    sock.on('error', () => {});
    sock.write('220 fake ESMTP\r\n');
    sock.on('data', (d) => {
      buf += d.toString();
      let idx;
      while ((idx = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        if (inData) {
          if (line === '.') { inData = false; got.push({ rcpt: rcpt.slice(), data }); data = ''; sock.write('250 2.0.0 queued\r\n'); }
          else data += line + '\r\n';
          continue;
        }
        const up = line.toUpperCase();
        if (up.startsWith('EHLO') || up.startsWith('HELO')) sock.write('250-fake\r\n250 AUTH LOGIN\r\n');
        else if (up === 'AUTH LOGIN') { auth = 1; sock.write('334 VXNlcm5hbWU6\r\n'); }
        else if (auth === 1) { auth = 2; sock.write('334 UGFzc3dvcmQ6\r\n'); }
        else if (auth === 2) { auth = 0; sock.write('235 2.7.0 accepted\r\n'); }
        else if (up.startsWith('MAIL FROM')) { rcpt = []; sock.write('250 2.1.0 ok\r\n'); }
        else if (up.startsWith('RCPT TO')) {
          const addr = /<([^>]+)>/.exec(line)?.[1] ?? '';
          if (refuse.includes(addr)) sock.write('550 5.1.1 no such user\r\n');
          else { rcpt.push(addr); sock.write('250 2.1.5 ok\r\n'); }
        }
        else if (up === 'DATA') { inData = true; sock.write('354 go ahead\r\n'); }
        else if (up === 'RSET') sock.write('250 2.0.0 reset\r\n');
        else if (up === 'QUIT') { sock.write('221 bye\r\n'); sock.end(); }
        else sock.write('250 ok\r\n');
      }
    });
  });
  return new Promise((res) => srv.listen(0, '127.0.0.1', () => res({ srv, port: srv.address().port, got })));
}

const queue = (items) => { const p = '/tmp/mailer-' + Math.random().toString(36).slice(2) + '.json'; fs.writeFileSync(p, JSON.stringify({ items })); return p; };
/** Async on purpose: the stand-in server lives in this process, so the test must not block the event loop while the script runs. */
const run = (args, env) => new Promise((res) => {
  const p = spawn('node', [SCRIPT, ...args], { env: { ...process.env, ...env } });
  let stdout = '', stderr = '';
  p.stdout.on('data', (d) => { stdout += d; });
  p.stderr.on('data', (d) => { stderr += d; });
  p.on('close', (status) => res({ status, stdout, stderr }));
});
const decode = (b64) => Buffer.from(b64.replace(/\s+/g, ''), 'base64').toString('utf8');

const { srv, port, got } = await fakeSmtp({ refuse: ['bad@x.test'] });
const env = { SMTP_HOST: '127.0.0.1', SMTP_PORT: String(port), SMTP_MODE: 'none', SMTP_FROM: 'no-reply@luxa.test', BREVO_USER: 'u@x.test', BREVO_KEY: 'k' };

// two good reports and one bad address: the good ones go, the bad one is reported, the run carries on
const q = queue([
  { id: 1, to: 'a@x.test', subject: 'ملخص أسبوعك في LUXA', body: 'دروس خلصتها: 3' },
  { id: 2, to: 'bad@x.test', subject: 'ملخص أسبوعك في LUXA', body: 'دروس خلصتها: 1' },
  { id: 3, to: 'b@x.test', subject: 'ملخص أسبوعك في LUXA', body: 'دروس خلصتها: 7' },
]);
const r = await run(['--in', q], env);
const lines = r.stdout.trim().split('\n').map((l) => JSON.parse(l));
ok(r.status === 0, 'the mailer exits clean when it has sent what it could', r.stderr);
ok(lines.filter((l) => l.ok === true).length === 2, 'the two reachable addresses are sent');
ok(lines.find((l) => l.id === 2)?.ok === false, 'the refused address is reported as failed');
ok(String(lines.find((l) => l.id === 2)?.error).includes('550'), 'the failure carries the server answer');
ok(lines.at(-1).summary === true && lines.at(-1).sent === 2 && lines.at(-1).failed === 1, 'the summary counts sent and failed');
ok(got.length === 2, 'the server received exactly the two messages');
const m = got[0];
ok(m.rcpt[0] === 'a@x.test', 'each message goes to its own recipient');
ok(/^Subject: =\?UTF-8\?B\?/m.test(m.data), 'the Arabic subject is encoded, not raw bytes');
const bodyB64 = m.data.split('\r\n\r\n')[1] ?? '';
ok(decode(bodyB64).includes('دروس خلصتها: 3'), 'the body arrives intact');
ok(/^From: LUXA <no-reply@luxa\.test>$/m.test(m.data), 'the sender comes from the environment');

// dry run touches no connection at all
const before = got.length;
const r2 = await run(['--in', q, '--dry-run'], env);
const l2 = r2.stdout.trim().split('\n').map((l) => JSON.parse(l));
ok(r2.status === 0 && l2.filter((l) => l.dry && !l.summary).length === 3, 'a dry run reports all three without sending');
ok(got.length === before, 'a dry run opens no connection');

// a missing credential stops before any connection, with a clear message
const r3 = await run(['--in', q], { ...env, BREVO_KEY: '' });
ok(r3.status === 2 && /missing credentials/.test(r3.stderr), 'no credentials means no run and a clear message');

// an empty queue is not an error
const empty = await run(['--in', queue([])], env);
ok(empty.status === 0 && JSON.parse(empty.stdout.trim()).total === 0, 'an empty queue ends quietly');

srv.close();
process.exit(t.done('mailer'));
