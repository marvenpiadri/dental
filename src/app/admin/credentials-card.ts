export interface CredentialsCard { logoUrl: string; clinic: string; email: string; signIn: string; trial?: string; labels: { title: string; clinic: string; email: string; signIn: string; password: string; trial: string; keep: string } }

/** A 1200x630 PNG for the operator to send to the clinic owner. `labels.keep` is the password text: the real one at approval, otherwise a note. */
export async function credentialsPng(c: CredentialsCard): Promise<Blob> {
  const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 630;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#0b1220'; g.fillRect(0, 0, 1200, 630);
  g.fillStyle = '#22d3ee'; g.fillRect(0, 0, 12, 630);
  const logo = await new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = c.logoUrl; });
  if (logo) g.drawImage(logo, 72, 64, 72, 72);
  g.fillStyle = '#f4f4f5'; g.textBaseline = 'alphabetic';
  g.font = '700 44px system-ui, sans-serif'; g.fillText('Dontalist', 164, 114);
  g.fillStyle = '#9ca3af'; g.font = '500 24px system-ui, sans-serif'; g.fillText(c.labels.title, 164, 146);
  const rows: [string, string][] = [[c.labels.clinic, c.clinic], [c.labels.email, c.email], [c.labels.signIn, c.signIn], [c.labels.password, c.labels.keep]];
  if (c.trial) rows.push([c.labels.trial, c.trial]);
  let y = 205;
  for (const [k, v] of rows) {
    g.fillStyle = '#22d3ee'; g.font = '500 22px system-ui, sans-serif'; g.fillText(k, 72, y);
    g.fillStyle = '#f4f4f5'; let px = 34; g.font = `600 ${px}px system-ui, sans-serif`; while (g.measureText(v).width > 1056 && px > 8) g.font = `600 ${--px}px system-ui, sans-serif`; // a long password shrinks, never truncates
    g.fillText(v, 72, y + 40);
    y += 80;
  }
  return await new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'));
}
