import dotenv from 'dotenv';
dotenv.config();

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { version } = require('../package.json');

const RELEASE = version;
const HTTP_PORT = process.env.HTTP_PORT || process.env.PORT || '8080';
const WEBUI_HOST = process.env.WEBUI_HOST || '0.0.0.0';
const PASSWORD_HASH = process.env.PASSWORD_HASH;
const MAX_AGE = parseInt(process.env.MAX_AGE, 10) * 1000 * 60 || 0;
const WG_PATH = process.env.WG_PATH || '/etc/amnezia/amneziawg/';
const WG_DEVICE = process.env.WG_DEVICE || 'eth+';
const WG_HOST = process.env.WG_HOST;
const WG_PORT = process.env.WG_PORT || '8443';
const WG_CONFIG_PORT = process.env.WG_CONFIG_PORT || process.env.WG_PORT || '8443';
const WG_MTU = process.env.WG_MTU || null;
const WG_PERSISTENT_KEEPALIVE = process.env.WG_PERSISTENT_KEEPALIVE || '0';
const WG_DEFAULT_ADDRESS = process.env.WG_DEFAULT_ADDRESS || '10.8.0.x';
// "auto" enables IPv6 in the tunnel only if the container has a usable IPv6 egress.
// "off" forces IPv4-only. Any other value is used as the /64 tunnel prefix.
const WG_IPV6_SUBNET = process.env.WG_IPV6_SUBNET || 'auto';
const WG_IPV6_DEFAULT_SUBNET = 'fddd:2c4:2c4:2c4::/64';
const WG_DEFAULT_DNS = typeof process.env.WG_DEFAULT_DNS === 'string' ? process.env.WG_DEFAULT_DNS : '1.1.1.1';
const WG_ALLOWED_IPS = process.env.WG_ALLOWED_IPS || '0.0.0.0/0, ::/0';
const WG_INTERFACE = process.env.WG_INTERFACE || 'wg0';

const WG_PRE_UP = (process.env.WG_PRE_UP || '').replace(/\n/g, ' ').trim();
const WG_POST_UP = (
  process.env.WG_POST_UP ||
  `
iptables -t nat -A POSTROUTING -s ${WG_DEFAULT_ADDRESS.replace('x', '0')}/24 -o ${WG_DEVICE} -j MASQUERADE;
iptables -A INPUT -p udp -m udp --dport ${WG_PORT} -j ACCEPT;
iptables -A FORWARD -i ${WG_INTERFACE} -j ACCEPT;
iptables -A FORWARD -o ${WG_INTERFACE} -j ACCEPT;
ip6tables -A FORWARD -i ${WG_INTERFACE} -j ACCEPT;
ip6tables -A FORWARD -o ${WG_INTERFACE} -j ACCEPT;
`
)
  .replace(/\n/g, ' ')
  .replaceAll('  ', ' ')
  .trim();
const WG_PRE_DOWN = (process.env.WG_PRE_DOWN || '').replace(/\n/g, ' ').trim();
const WG_POST_DOWN = (
  process.env.WG_POST_DOWN ||
  `
iptables -t nat -D POSTROUTING -s ${WG_DEFAULT_ADDRESS.replace('x', '0')}/24 -o ${WG_DEVICE} -j MASQUERADE;
iptables -D INPUT -p udp -m udp --dport ${WG_PORT} -j ACCEPT;
iptables -D FORWARD -i ${WG_INTERFACE} -j ACCEPT;
iptables -D FORWARD -o ${WG_INTERFACE} -j ACCEPT;
ip6tables -D FORWARD -i ${WG_INTERFACE} -j ACCEPT;
ip6tables -D FORWARD -o ${WG_INTERFACE} -j ACCEPT;
`
)
  .replace(/\n/g, ' ')
  .replaceAll('  ', ' ')
  .trim();

const UI_TRAFFIC_STATS = process.env.UI_TRAFFIC_STATS || 'false';
const UI_CHART_TYPE = process.env.UI_CHART_TYPE || 0;
const WG_ENABLE_ONE_TIME_LINKS = process.env.WG_ENABLE_ONE_TIME_LINKS || 'false';
const UI_ENABLE_SORT_CLIENTS = process.env.UI_ENABLE_SORT_CLIENTS || 'false';
const WG_ENABLE_EXPIRES_TIME = process.env.WG_ENABLE_EXPIRES_TIME || 'false';
const ENABLE_PROMETHEUS_METRICS = process.env.ENABLE_PROMETHEUS_METRICS || 'false';
const PROMETHEUS_METRICS_PASSWORD = process.env.PROMETHEUS_METRICS_PASSWORD;

const DICEBEAR_TYPE = process.env.DICEBEAR_TYPE || false;
const USE_GRAVATAR = process.env.USE_GRAVATAR || false;

const getRandomInt = (min, max) => min + Math.floor(Math.random() * (max + 1 - min));
// Recommended ranges (inclusive): junk sizes 15..150, headers 5..2147483647, init sizes 5..1500.
const getRandomJunkSize = () => getRandomInt(15, 150);
const getRandomHeader = () => getRandomInt(5, 2_147_483_647);
const getRandomInitSize = () => getRandomInt(5, 1500);

/*
  All parameters must be the same between Client and Server, except for Jc, Jmin, and Jmax - these may vary.
  Jc — 1 ≤ Jc ≤ 128; recommended range is from 4 to 12 inclusive
  Jmin — Jmax > Jmin < 1280*; recommended value is 8
  Jmax — Jmin < Jmax ≤ 1280*; recommended value is 80
  S1 — S1 ≤ 1132* (1280* - 148 = 1132); S1 + 56 ≠ S2; recommended range is from 15 to 150 inclusive
  S2 — S2 ≤ 1188* (1280* - 92 = 1188); recommended range is from 15 to 150 inclusive
  H1/H2/H3/H4 — must be unique among each other; recommended range is from 5 to 2147483647 inclusive
*/
const JC = process.env.JC || getRandomInt(4, 12);
const JMIN = process.env.JMIN || 8;
const JMAX = process.env.JMAX || 80;

// S1 / S2: S2 must not equal S1 + 56 (see constraints above).
const __envS1 = process.env.S1;
const __envS2 = process.env.S2;
let S1;
let S2;
if (__envS1 && __envS2) {
  S1 = __envS1;
  S2 = __envS2;
} else if (__envS1 && !__envS2) {
  S1 = __envS1;
  let candidate = getRandomJunkSize();
  let attempts = 0;
  while (Number(candidate) === Number(S1) + 56 && attempts < 1000) {
    candidate = getRandomJunkSize();
    attempts += 1;
  }
  S2 = candidate;
} else if (!__envS1 && __envS2) {
  S2 = __envS2;
  let candidate = getRandomJunkSize();
  let attempts = 0;
  while (Number(S2) === Number(candidate) + 56 && attempts < 1000) {
    candidate = getRandomJunkSize();
    attempts += 1;
  }
  S1 = candidate;
} else {
  let s1 = getRandomJunkSize();
  let s2 = getRandomJunkSize();
  let attempts = 0;
  while (s2 === s1 + 56 && attempts < 1000) {
    s2 = getRandomJunkSize();
    attempts += 1;
  }
  S1 = s1;
  S2 = s2;
}

// H1..H4: must be distinct among each other.
const __envH = [process.env.H1, process.env.H2, process.env.H3, process.env.H4];
const __H = [...__envH];
const __usedH = new Set(__H.filter((v) => v !== undefined && v !== null && v !== '').map(String));
for (let i = 0; i < 4; i++) {
  if (__H[i] === undefined || __H[i] === null || __H[i] === '') {
    let candidate = getRandomHeader();
    let attempts = 0;
    while (__usedH.has(String(candidate)) && attempts < 10000) {
      candidate = getRandomHeader();
      attempts += 1;
    }
    __H[i] = candidate;
    __usedH.add(String(candidate));
  }
}
const H1 = __H[0];
const H2 = __H[1];
const H3 = __H[2];
const H4 = __H[3];
/*
  AWG 2.0 parameters:
  S3 — additional init packet junk size (bytes); recommended range is from 15 to 150 inclusive
  S4 — additional response packet junk size (bytes); recommended range is from 15 to 150 inclusive
  I1..I5 — initialization packet sizes (bytes); recommended range is from 5 to 1500 inclusive
*/
// AWG 2.0 fields
const S3 = process.env.S3 || getRandomJunkSize();
const S4 = process.env.S4 || getRandomJunkSize();
const I1 = process.env.I1 || getRandomInitSize();
const I2 = process.env.I2 || getRandomInitSize();
const I3 = process.env.I3 || getRandomInitSize();
const I4 = process.env.I4 || getRandomInitSize();
const I5 = process.env.I5 || getRandomInitSize();

export {
  RELEASE,
  HTTP_PORT,
  WEBUI_HOST,
  PASSWORD_HASH,
  MAX_AGE,
  WG_PATH,
  WG_DEVICE,
  WG_HOST,
  WG_PORT,
  WG_CONFIG_PORT,
  WG_MTU,
  WG_PERSISTENT_KEEPALIVE,
  WG_DEFAULT_ADDRESS,
  WG_IPV6_SUBNET,
  WG_IPV6_DEFAULT_SUBNET,
  WG_DEFAULT_DNS,
  WG_ALLOWED_IPS,
  WG_INTERFACE,
  WG_PRE_UP,
  WG_POST_UP,
  WG_PRE_DOWN,
  WG_POST_DOWN,
  UI_TRAFFIC_STATS,
  UI_CHART_TYPE,
  WG_ENABLE_ONE_TIME_LINKS,
  UI_ENABLE_SORT_CLIENTS,
  WG_ENABLE_EXPIRES_TIME,
  ENABLE_PROMETHEUS_METRICS,
  PROMETHEUS_METRICS_PASSWORD,
  DICEBEAR_TYPE,
  USE_GRAVATAR,
  JC,
  JMIN,
  JMAX,
  S1,
  S2,
  H1,
  H2,
  H3,
  H4,
  S3,
  S4,
  I1,
  I2,
  I3,
  I4,
  I5,
};
