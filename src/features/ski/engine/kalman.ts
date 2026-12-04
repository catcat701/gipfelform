/**
 * Kalman-Filter mit Rauch-Tung-Striebel-Glättung für GPS-Spuren.
 * Modell: konstante Geschwindigkeit mit zufälliger Beschleunigung, getrennt
 * für Ost- und Nordrichtung. Das Messrauschen kommt aus der GPS-Genauigkeit
 * jedes Punkts – ungenaue Punkte zählen weniger. Ergebnis: ruhige Positionen
 * und eine Geschwindigkeit ohne Ausreißer-Spitzen.
 */

export interface AxisResult {
  pos: Float64Array;
  vel: Float64Array;
}

/**
 * Glättet eine Koordinatenachse.
 * @param t Zeit in Sekunden (aufsteigend)
 * @param z Messung in Metern
 * @param r Messvarianz in m² je Punkt
 * @param q Beschleunigungsrauschen in m²/s³ (größer = folgt schneller)
 */
export function smoothAxis(t: ArrayLike<number>, z: ArrayLike<number>, r: ArrayLike<number>, q: number): AxisResult {
  const n = z.length;
  const pos = new Float64Array(n);
  const vel = new Float64Array(n);
  if (n === 0) return { pos, vel };

  // Vorwärts: gefilterte und vorhergesagte Zustände merken
  const fx0 = new Float64Array(n), fx1 = new Float64Array(n);
  const fP00 = new Float64Array(n), fP01 = new Float64Array(n), fP11 = new Float64Array(n);
  const px0 = new Float64Array(n), px1 = new Float64Array(n);
  const pP00 = new Float64Array(n), pP01 = new Float64Array(n), pP11 = new Float64Array(n);

  let x0 = z[0]!, x1 = 0;
  let P00 = r[0]!, P01 = 0, P11 = 25;
  for (let k = 0; k < n; k++) {
    if (k > 0) {
      const dt = Math.max(0.05, t[k]! - t[k - 1]!);
      // Vorhersage
      x0 = x0 + dt * x1;
      const q00 = (q * dt ** 3) / 3, q01 = (q * dt ** 2) / 2, q11 = q * dt;
      const n00 = P00 + 2 * dt * P01 + dt * dt * P11 + q00;
      const n01 = P01 + dt * P11 + q01;
      const n11 = P11 + q11;
      P00 = n00;
      P01 = n01;
      P11 = n11;
    }
    px0[k] = x0; px1[k] = x1;
    pP00[k] = P00; pP01[k] = P01; pP11[k] = P11;
    // Korrektur
    const s = P00 + r[k]!;
    const k0 = P00 / s, k1 = P01 / s;
    const innov = z[k]! - x0;
    x0 += k0 * innov;
    x1 += k1 * innov;
    const m00 = (1 - k0) * P00;
    const m01 = (1 - k0) * P01;
    const m11 = P11 - k1 * P01;
    P00 = m00; P01 = m01; P11 = m11;
    fx0[k] = x0; fx1[k] = x1;
    fP00[k] = P00; fP01[k] = P01; fP11[k] = P11;
  }

  // Rückwärts (RTS)
  let s0 = fx0[n - 1]!, s1 = fx1[n - 1]!;
  let S00 = fP00[n - 1]!, S01 = fP01[n - 1]!, S11 = fP11[n - 1]!;
  pos[n - 1] = s0;
  vel[n - 1] = s1;
  for (let k = n - 2; k >= 0; k--) {
    const dt = Math.max(0.05, t[k + 1]! - t[k]!);
    // C = Pf_k · Fᵀ · Pp_{k+1}⁻¹
    const a00 = fP00[k]! + dt * fP01[k]!, a01 = fP01[k]!;
    const a10 = fP01[k]! + dt * fP11[k]!, a11 = fP11[k]!;
    const b00 = pP00[k + 1]!, b01 = pP01[k + 1]!, b11 = pP11[k + 1]!;
    const det = b00 * b11 - b01 * b01 || 1e-9;
    const i00 = b11 / det, i01 = -b01 / det, i11 = b00 / det;
    const c00 = a00 * i00 + a01 * i01, c01 = a00 * i01 + a01 * i11;
    const c10 = a10 * i00 + a11 * i01, c11 = a10 * i01 + a11 * i11;
    const d0 = s0 - px0[k + 1]!, d1 = s1 - px1[k + 1]!;
    const ns0 = fx0[k]! + c00 * d0 + c01 * d1;
    const ns1 = fx1[k]! + c10 * d0 + c11 * d1;
    // Kovarianz wird für die nächste Rückwärtsstufe gebraucht
    const e00 = S00 - b00, e01 = S01 - b01, e11 = S11 - b11;
    const t00 = c00 * e00 + c01 * e01, t01 = c00 * e01 + c01 * e11;
    const t10 = c10 * e00 + c11 * e01, t11 = c10 * e01 + c11 * e11;
    S00 = fP00[k]! + t00 * c00 + t01 * c01;
    S01 = fP01[k]! + t00 * c10 + t01 * c11;
    S11 = fP11[k]! + t10 * c10 + t11 * c11;
    s0 = ns0;
    s1 = ns1;
    pos[k] = s0;
    vel[k] = s1;
  }
  return { pos, vel };
}
