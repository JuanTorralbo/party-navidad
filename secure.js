// Certificado propio para servir también por HTTPS dentro de casa. Los navegadores solo dejan usar la
// cámara y los sensores de movimiento en páginas seguras, y el juego de realidad aumentada los necesita.
// Se crea con `openssl` (viene con macOS y Linux) y se guarda en data/; si no hay openssl, devuelve null
// y ese juego funciona igual, pero sin cámara.
const fs = require('fs');
const path = require('path');
const net = require('net');
const { X509Certificate } = require('crypto');
const { execFileSync } = require('child_process');

module.exports = function certificate(dir, hosts) {
  const list = [...new Set((Array.isArray(hosts) ? hosts : [hosts]).filter(Boolean))];
  const primary = list[0] || 'localhost';
  const keyFile = path.join(dir, 'https-key.pem'), certFile = path.join(dir, 'https-cert.pem'), conf = path.join(dir, 'https.cnf');
  const read = () => ({ key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) });
  const matches = (x, host) => (net.isIP(host) ? x.checkIP(host) : x.checkHost(host));
  try { // vale el que haya si cubre el host actual, dura <= 398 días (requisito de iOS) y no está a punto de caducar
    const saved = read(), x = new X509Certificate(saved.cert);
    const span = new Date(x.validTo) - new Date(x.validFrom);
    if (matches(x, primary) && new Date(x.validTo) - Date.now() > 7 * 864e5 && span <= 397 * 864e5) return saved;
  } catch {}
  try {
    fs.mkdirSync(dir, { recursive: true });
    const sans = [...new Set([
      ...list.map(h => (net.isIP(h) ? `IP:${h}` : `DNS:${h}`)),
      'IP:127.0.0.1', 'DNS:localhost',
    ])];
    fs.writeFileSync(conf, `[req]\nprompt=no\ndistinguished_name=dn\nx509_extensions=ext\n[dn]\nCN=Party Navidad\n[ext]\nsubjectAltName=${sans.join(',')}\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n`);
    // 365 días: iPhone / iOS Safari rechaza certificados con más de 398 días de validez.
    // ECDSA P-256 acelera 5–10× el handshake TLS en móviles frente a RSA-2048 (con respaldo RSA si OpenSSL es antiguo).
    try {
      execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '365', '-sha256', '-config', conf, '-keyout', keyFile, '-out', certFile], { stdio: 'ignore', timeout: 20000 });
    } catch {
      execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '365', '-sha256', '-config', conf, '-keyout', keyFile, '-out', certFile], { stdio: 'ignore', timeout: 20000 });
    }
    fs.chmodSync(keyFile, 0o600);
    return read();
  } catch (e) { console.error('Sin HTTPS (el juego de realidad aumentada irá sin cámara):', e.message.split('\n')[0]); return null; } finally { try { fs.unlinkSync(conf); } catch {} }
};
