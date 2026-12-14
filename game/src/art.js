// FUSELINE art: chunky silhouettes that fill their tile, readable shrunk.
// Heroes are teal-family with a class tool; raiders are red-family with a
// round bomb belly and a lit fuse spark. Fuse number is drawn by main.js.

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill, edge) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, x + 3, y + 4, w, h, 10); ctx.fill();
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = edge; ctx.lineWidth = 2.5;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
}

function shadow(ctx, cx, cy, rx) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, rx * 0.32, 0, 0, Math.PI * 2); ctx.fill();
}

function eyes(ctx, cx, cy, gap, angry) {
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx - gap, cy, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + gap, cy, 5.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a120b';
  ctx.beginPath(); ctx.arc(cx - gap + 1.5, cy + 0.5, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + gap + 1.5, cy + 0.5, 2.6, 0, Math.PI * 2); ctx.fill();
  if (angry) {
    ctx.strokeStyle = '#1a120b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - gap - 6, cy - 8); ctx.lineTo(cx - gap + 5, cy - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + gap + 6, cy - 8); ctx.lineTo(cx + gap - 5, cy - 4); ctx.stroke();
  }
}

// Hero: big rounded body, helmet band, one oversized class tool.
export function drawHero(ctx, u, cx, cy, s, t) {
  const bob = Math.sin(t * 3 + u.seed) * 1.6;
  shadow(ctx, cx, cy + s * 0.40, s * 0.34);
  ctx.fillStyle = u.dark;
  rr(ctx, cx - s * 0.30, cy - s * 0.08 + bob, s * 0.60, s * 0.48, s * 0.16); ctx.fill();
  ctx.fillStyle = u.color;
  rr(ctx, cx - s * 0.30, cy - s * 0.34 + bob, s * 0.60, s * 0.52, s * 0.20); ctx.fill();
  ctx.fillStyle = u.dark;
  rr(ctx, cx - s * 0.32, cy - s * 0.40 + bob, s * 0.64, s * 0.16, s * 0.07); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.32 + bob, s * 0.055, 0, Math.PI * 2); ctx.fill();
  eyes(ctx, cx, cy - s * 0.13 + bob, s * 0.13, false);
  ctx.strokeStyle = '#1a120b'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy + s * 0.02 + bob, s * 0.09, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.strokeStyle = u.dark; ctx.lineWidth = s * 0.09;
  if (u.cls === 'rammer') {
    ctx.beginPath(); ctx.moveTo(cx + s * 0.26, cy + s * 0.16 + bob); ctx.lineTo(cx + s * 0.46, cy - s * 0.06 + bob); ctx.stroke();
    ctx.fillStyle = '#d8dde3';
    rr(ctx, cx + s * 0.36, cy - s * 0.30 + bob, s * 0.20, s * 0.30, 4); ctx.fill();
    ctx.strokeStyle = '#5a636e'; ctx.lineWidth = 2.5;
    rr(ctx, cx + s * 0.36, cy - s * 0.30 + bob, s * 0.20, s * 0.30, 4); ctx.stroke();
  } else if (u.cls === 'hooker') {
    ctx.beginPath(); ctx.moveTo(cx + s * 0.26, cy + s * 0.14 + bob); ctx.lineTo(cx + s * 0.44, cy - s * 0.18 + bob); ctx.stroke();
    ctx.strokeStyle = '#d8dde3'; ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.arc(cx + s * 0.44, cy - s * 0.26 + bob, s * 0.13, Math.PI * 0.9, Math.PI * 2.15); ctx.stroke();
  } else if (u.cls === 'rifleman') {
    ctx.strokeStyle = '#4a3220'; ctx.lineWidth = s * 0.10;
    ctx.beginPath(); ctx.moveTo(cx + s * 0.10, cy + s * 0.22 + bob); ctx.lineTo(cx + s * 0.52, cy - s * 0.16 + bob); ctx.stroke();
    ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = s * 0.045;
    ctx.beginPath(); ctx.moveTo(cx + s * 0.34, cy - s * 0.02 + bob); ctx.lineTo(cx + s * 0.58, cy - s * 0.22 + bob); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(cx + s * 0.26, cy + s * 0.16 + bob); ctx.lineTo(cx + s * 0.42, cy - s * 0.10 + bob); ctx.stroke();
    ctx.fillStyle = '#2b2f36';
    ctx.beginPath(); ctx.arc(cx + s * 0.44, cy - s * 0.20 + bob, s * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx + s * 0.44, cy - s * 0.33 + bob);
    ctx.quadraticCurveTo(cx + s * 0.52, cy - s * 0.42 + bob, cx + s * 0.58, cy - s * 0.38 + bob); ctx.stroke();
    spark(ctx, cx + s * 0.59, cy - s * 0.38 + bob, s * 0.07, t);
  }
}

export function spark(ctx, x, y, r, t) {
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + t * 7;
    const len = r * (0.7 + 0.5 * Math.abs(Math.sin(t * 11 + i * 2.1)));
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(x, y, r * 0.32, 0, Math.PI * 2); ctx.fill();
}

// Raider: red body wrapped around a black bomb belly, fuse on top.
export function drawRaider(ctx, u, cx, cy, s, t) {
  const wob = Math.sin(t * 5 + u.seed) * 0.05;
  shadow(ctx, cx, cy + s * 0.40, s * 0.36);
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(wob); ctx.translate(-cx, -cy);
  ctx.fillStyle = u.dark;
  rr(ctx, cx - s * 0.32, cy - s * 0.06, s * 0.64, s * 0.48, s * 0.16); ctx.fill();
  ctx.fillStyle = u.color;
  rr(ctx, cx - s * 0.32, cy - s * 0.36, s * 0.64, s * 0.54, s * 0.20); ctx.fill();
  // bomb belly
  ctx.fillStyle = '#22252c';
  ctx.beginPath(); ctx.arc(cx, cy + s * 0.14, s * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#454b57'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy + s * 0.14, s * 0.24, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(cx - s * 0.09, cy + s * 0.05, s * 0.07, s * 0.045, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.font = `900 ${Math.round(s * 0.26)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(u.fuse), cx, cy + s * 0.15);
  eyes(ctx, cx, cy - s * 0.18, s * 0.14, true);
  // fuse cord + spark, shorter as fuse burns down
  const lift = s * (0.10 + u.fuse * 0.035);
  ctx.strokeStyle = '#ffb02e'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.10, cy - s * 0.34);
  ctx.quadraticCurveTo(cx + s * 0.30, cy - s * 0.34 - lift, cx + s * 0.38, cy - s * 0.30 - lift);
  ctx.stroke();
  spark(ctx, cx + s * 0.39, cy - s * 0.30 - lift, s * 0.09, t + u.seed);
  if (u.cls === 'brute') {
    ctx.fillStyle = '#d8dde3';
    for (const dx of [-0.30, 0.30]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * dx, cy - s * 0.30);
      ctx.lineTo(cx + s * (dx + Math.sign(dx) * 0.14), cy - s * 0.46);
      ctx.lineTo(cx + s * (dx + Math.sign(dx) * 0.05), cy - s * 0.22);
      ctx.closePath(); ctx.fill();
    }
  } else if (u.cls === 'spitter') {
    ctx.fillStyle = '#2f6b22';
    ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.34, s * 0.16, s * 0.07, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#ffe9b0';
    rr(ctx, cx - s * 0.20, cy - s * 0.44, s * 0.40, s * 0.09, 4); ctx.fill();
  }
  ctx.restore();
}

export function drawTerrain(ctx, code, x, y, s) {
  if (code === '#') {
    ctx.fillStyle = '#4c4238';
    rr(ctx, x + 3, y + 3, s - 6, s - 6, 8); ctx.fill();
    ctx.fillStyle = '#66584a';
    rr(ctx, x + 3, y + 3, s - 6, s * 0.42, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + s * 0.5, y + 5); ctx.lineTo(x + s * 0.5, y + s - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 5, y + s * 0.55); ctx.lineTo(x + s - 5, y + s * 0.55); ctx.stroke();
  } else if (code === 'C') {
    ctx.fillStyle = '#9a6a35';
    rr(ctx, x + 8, y + 12, s - 16, s - 20, 5); ctx.fill();
    ctx.strokeStyle = '#5f3f1c'; ctx.lineWidth = 3;
    rr(ctx, x + 8, y + 12, s - 16, s - 20, 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 8, y + 12); ctx.lineTo(x + s - 8, y + s - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + s - 8, y + 12); ctx.lineTo(x + 8, y + s - 8); ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `900 ${Math.round(s * 0.20)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('-20%', x + s / 2, y + s * 0.52);
  } else if (code === 'B') {
    const cx = x + s / 2, cy = y + s / 2;
    shadow(ctx, cx, cy + s * 0.34, s * 0.30);
    ctx.fillStyle = '#b3372a';
    rr(ctx, cx - s * 0.27, cy - s * 0.34, s * 0.54, s * 0.70, s * 0.12); ctx.fill();
    ctx.fillStyle = '#d94f3d';
    rr(ctx, cx - s * 0.27, cy - s * 0.34, s * 0.54, s * 0.20, s * 0.10); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = `900 ${Math.round(s * 0.30)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', cx, cy + s * 0.08);
    ctx.strokeStyle = '#5f1a12'; ctx.lineWidth = 3;
    rr(ctx, cx - s * 0.27, cy - s * 0.34, s * 0.54, s * 0.70, s * 0.12); ctx.stroke();
  }
}
