// Generates the key pair for push notifications. Run once:  node dev/vapid-keys.mjs
// PUBLIC key  -> wrangler.jsonc "VAPID_PUBLIC_KEY"
// PRIVATE key -> GitHub -> Settings -> Secrets -> Actions -> new secret VAPID_PRIVATE_KEY (never commit it)
import { generateKeyPairSync } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const pub = publicKey.export({ format: "jwk" });
const priv = privateKey.export({ format: "jwk" });
const b64u = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const raw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, "base64url"), Buffer.from(pub.y, "base64url")]);
console.log("VAPID_PUBLIC_KEY  =", b64u(raw));
console.log("VAPID_PRIVATE_KEY =", priv.d);
