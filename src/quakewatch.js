// Every minute: a strong, shallow earthquake near Argolida (EMSC) -> a precautionary alert for the coast.
// Not an early warning (that is the phones' own system) and not an official tsunami warning (that comes on 112);
// it tells people at the shore to move away from the sea, as Civil Protection advises after strong shaking.

export const CENTER = [37.60, 22.85];
export const MIN_MAG = 6.0, MAX_DEPTH_KM = 60, MAX_KM = 300;
const DIRS = ["βόρεια", "βορειοανατολικά", "ανατολικά", "νοτιοανατολικά", "νότια", "νοτιοδυτικά", "δυτικά", "βορειοδυτικά"];

export function distanceKm(lat1, lon1, lat2, lon2) {
  const r = (x) => (x * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

function direction(lat, lon) {
  const [la, lo] = CENTER.map((x) => (x * Math.PI) / 180), p2 = (lat * Math.PI) / 180, dl = (lon * Math.PI) / 180 - lo;
  const deg = (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(la) * Math.sin(p2) - Math.sin(la) * Math.cos(p2) * Math.cos(dl)) * 180 / Math.PI + 360) % 360;
  return DIRS[Math.round(deg / 45) % 8];
}

// features: EMSC FDSN GeoJSON features; sent: ids already alerted. Returns articles to store.
export function coastAlerts(features, sent) {
  const out = [];
  for (const f of features || []) {
    const p = f.properties || {};
    const id = `tsunami-${p.unid}`;
    if (!p.unid || sent.has(id) || !(p.mag >= MIN_MAG) || !(p.depth <= MAX_DEPTH_KM)) continue;
    const km = distanceKm(CENTER[0], CENTER[1], p.lat, p.lon);
    if (km > MAX_KM) continue;
    const m = p.mag.toFixed(1).replace(".", ",");
    const time = new Intl.DateTimeFormat("el-GR", { timeZone: "Europe/Athens", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(p.time));
    out.push({ id, unid: p.unid, published: new Date(p.time).toISOString().replace(/\.\d+Z$/, "Z"),
      title: `Ισχυρός σεισμός Μ${m}: όσοι είναι σε ακτή, απομακρυνθείτε από τη θάλασσα`,
      summary: `Σεισμός Μ${m} σε βάθος ${Math.round(p.depth)} χλμ., περίπου ${Math.round(km / 5) * 5} χλμ. ${direction(p.lat, p.lon)} της Αργολίδας (${time}). `
        + "Όποιος βρίσκεται σε παραλία ή λιμάνι να απομακρυνθεί από τη θάλασσα προς ψηλότερο σημείο και να ακολουθεί τις οδηγίες του 112. "
        + "Η ειδοποίηση είναι προληπτική και δεν σημαίνει ότι επιβεβαιώθηκε τσουνάμι." });
  }
  return out;
}
