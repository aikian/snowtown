// Dynamic SnowTown in-world advertising & activity artwork renderer
// Draws lively scenes using actual SnowTown characters (bunny/bear/cat hats, rosy cheeks, cozy scarves)
// and actual winter park landmarks (snowy pines, glowing igloos, giant snowmen, frozen lake, aurora sky)!

export type AdArtworkTheme =
  | 'igloo'
  | 'snowball_fight'
  | 'snow_draw'
  | 'giant_snowman'
  | 'ice_skating'
  | 'coop_igloo'
  | 'snow_canvas';

// Helper: draw an actual SnowTown cute winter villager!
function drawSnowVillager(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  opts: {
    hatStyle: 'bunny' | 'bear' | 'cat' | 'beanie';
    hatColor: string;
    scarfColor: string;
    coatColor: string;
    pose?: 'wave' | 'throw' | 'push' | 'cheer' | 'draw';
    flip?: boolean;
  }
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(opts.flip ? -scale : scale, scale);

  // Soft snow shadow underneath
  ctx.fillStyle = 'rgba(20, 48, 86, 0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 62, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cozy boots
  ctx.fillStyle = '#5c3d2e';
  ctx.beginPath();
  ctx.ellipse(-13, 55, 11, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(13, 55, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Plump winter coat body
  ctx.fillStyle = opts.coatColor;
  ctx.strokeStyle = 'rgba(24, 52, 88, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-27, 4, 54, 48, 22);
  ctx.fill();
  ctx.stroke();

  // Coat center trim + buttons
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.roundRect(-26, 42, 52, 11, 6);
  ctx.fill();

  // Arms based on dynamic action pose
  ctx.lineCap = 'round';
  ctx.strokeStyle = opts.coatColor;
  ctx.lineWidth = 14;
  if (opts.pose === 'throw') {
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.lineTo(-42, -2);
    ctx.moveTo(22, 16);
    ctx.lineTo(48, -14);
    ctx.stroke();
    // Mittens + snowball in throwing hand
    ctx.fillStyle = opts.hatColor;
    ctx.beginPath();
    ctx.arc(-43, -3, 8, 0, Math.PI * 2);
    ctx.arc(49, -15, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(57, -23, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.pose === 'cheer' || opts.pose === 'wave') {
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.lineTo(-40, -14);
    ctx.moveTo(22, 16);
    ctx.lineTo(42, -16);
    ctx.stroke();
    ctx.fillStyle = opts.hatColor;
    ctx.beginPath();
    ctx.arc(-41, -16, 8, 0, Math.PI * 2);
    ctx.arc(43, -18, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.pose === 'push') {
    ctx.beginPath();
    ctx.moveTo(16, 18);
    ctx.lineTo(46, 12);
    ctx.moveTo(14, 26);
    ctx.lineTo(44, 24);
    ctx.stroke();
    ctx.fillStyle = opts.hatColor;
    ctx.beginPath();
    ctx.arc(47, 12, 8, 0, Math.PI * 2);
    ctx.arc(45, 24, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-22, 18);
    ctx.lineTo(-34, 34);
    ctx.moveTo(22, 18);
    ctx.lineTo(38, 28);
    ctx.stroke();
    ctx.fillStyle = opts.hatColor;
    ctx.beginPath();
    ctx.arc(-35, 35, 8, 0, Math.PI * 2);
    ctx.arc(39, 29, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cozy knitted scarf
  ctx.fillStyle = opts.scarfColor;
  ctx.beginPath();
  ctx.roundRect(-24, -1, 48, 15, 8);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(6, 7, 14, 24, 6);
  ctx.fill();

  // Cute round head
  ctx.fillStyle = '#ffe0c4';
  ctx.beginPath();
  ctx.arc(0, -24, 26, 0, Math.PI * 2);
  ctx.fill();

  // Rosy winter cheeks + sparkling eyes + happy smile
  ctx.fillStyle = 'rgba(255, 130, 148, 0.55)';
  ctx.beginPath();
  ctx.ellipse(-13, -18, 6, 3.8, 0, 0, Math.PI * 2);
  ctx.ellipse(13, -18, 6, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e2c40';
  ctx.beginPath();
  ctx.arc(-9, -24, 3.6, 0, Math.PI * 2);
  ctx.arc(9, -24, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-8, -25.4, 1.3, 0, Math.PI * 2);
  ctx.arc(10, -25.4, 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#6b3e2e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -19, 5.5, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Hat dome
  ctx.fillStyle = opts.hatColor;
  ctx.beginPath();
  ctx.arc(0, -30, 27, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  // Fluffy white hat brim
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-29, -35, 58, 10, 5);
  ctx.fill();

  // Hat ears/pom-pom matching SnowTown's actual 4 hat styles!
  if (opts.hatStyle === 'bunny') {
    ctx.fillStyle = opts.hatColor;
    ctx.beginPath();
    ctx.ellipse(-12, -68, 7.5, 22, -0.18, 0, Math.PI * 2);
    ctx.ellipse(12, -68, 7.5, 22, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd6e2';
    ctx.beginPath();
    ctx.ellipse(-12, -67, 3.8, 14, -0.18, 0, Math.PI * 2);
    ctx.ellipse(12, -67, 3.8, 14, 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.hatStyle === 'bear') {
    ctx.fillStyle = opts.hatColor;
    ctx.beginPath();
    ctx.arc(-18, -54, 10, 0, Math.PI * 2);
    ctx.arc(18, -54, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe2c2';
    ctx.beginPath();
    ctx.arc(-18, -54, 5, 0, Math.PI * 2);
    ctx.arc(18, -54, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (opts.hatStyle === 'cat') {
    ctx.fillStyle = opts.hatColor;
    ctx.beginPath();
    ctx.moveTo(-22, -45);
    ctx.lineTo(-14, -67);
    ctx.lineTo(-4, -50);
    ctx.moveTo(22, -45);
    ctx.lineTo(14, -67);
    ctx.lineTo(4, -50);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -61, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSnowyPine(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#6f4b34';
  ctx.fillRect(-7, 20, 14, 24);
  const tiers = [
    { y: 26, w: 38, h: 36, c: '#2f6e59' },
    { y: 6, w: 32, h: 32, c: '#3c826a' },
    { y: -12, w: 24, h: 28, c: '#4c967c' },
  ];
  for (const t of tiers) {
    ctx.fillStyle = t.c;
    ctx.beginPath();
    ctx.moveTo(0, t.y - t.h);
    ctx.lineTo(-t.w, t.y);
    ctx.lineTo(t.w, t.y);
    ctx.closePath();
    ctx.fill();
    // Snow cap
    ctx.fillStyle = '#f8fcff';
    ctx.beginPath();
    ctx.moveTo(0, t.y - t.h);
    ctx.lineTo(-t.w * 0.56, t.y - t.h * 0.44);
    ctx.lineTo(0, t.y - t.h * 0.34);
    ctx.lineTo(t.w * 0.56, t.y - t.h * 0.44);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawActionSpeedlines(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 4;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.14;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSnowflakesScatter(ctx: CanvasRenderingContext2D, w: number, h: number, count: number) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const x = ((i * 197 + 53) % w);
    const y = ((i * 131 + 29) % (h * 0.78));
    const r = 2.2 + (i % 4) * 1.4;
    ctx.fillStyle = `rgba(255,255,255,${0.32 + (i % 3) * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSnowmanArt(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Soft base shadow
  ctx.fillStyle = 'rgba(20, 48, 86, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 56, 52, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bottom snowball
  const g1 = ctx.createRadialGradient(-14, 6, 6, 0, 20, 48);
  g1.addColorStop(0, '#ffffff');
  g1.addColorStop(0.75, '#edf6ff');
  g1.addColorStop(1, '#c6dff7');
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.arc(0, 20, 44, 0, Math.PI * 2);
  ctx.fill();

  // Top head snowball
  const g2 = ctx.createRadialGradient(-10, -40, 4, 0, -32, 34);
  g2.addColorStop(0, '#ffffff');
  g2.addColorStop(0.75, '#f2f9ff');
  g2.addColorStop(1, '#cbe2f8');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.arc(0, -32, 31, 0, Math.PI * 2);
  ctx.fill();

  // Scarf
  ctx.fillStyle = '#ff6b6b';
  ctx.beginPath();
  ctx.roundRect(-27, -12, 54, 13, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(10, -4, 13, 28, 6);
  ctx.fill();

  // Eyes + carrot nose + smile
  ctx.fillStyle = '#1b2638';
  ctx.beginPath();
  ctx.arc(-10, -37, 3.8, 0, Math.PI * 2);
  ctx.arc(10, -37, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff8a34';
  ctx.beginPath();
  ctx.moveTo(0, -33);
  ctx.lineTo(24, -28);
  ctx.lineTo(0, -25);
  ctx.closePath();
  ctx.fill();

  // Cozy bucket hat + gold crown star
  ctx.fillStyle = '#3b82f6';
  ctx.beginPath();
  ctx.moveTo(-22, -56);
  ctx.lineTo(-16, -84);
  ctx.lineTo(16, -84);
  ctx.lineTo(22, -56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd859';
  ctx.fillRect(-19, -63, 38, 6);

  // Branch arms waving!
  ctx.strokeStyle = '#6f4830';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-36, 4);
  ctx.lineTo(-66, -16);
  ctx.moveTo(-54, -8);
  ctx.lineTo(-62, -26);
  ctx.moveTo(36, 4);
  ctx.lineTo(66, -18);
  ctx.moveTo(54, -9);
  ctx.lineTo(65, -4);
  ctx.stroke();

  ctx.restore();
}

function drawGlowingIglooArt(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Warm lantern glow behind entrance
  const glow = ctx.createRadialGradient(0, 12, 8, 0, 12, 95);
  glow.addColorStop(0, 'rgba(255, 205, 92, 0.55)');
  glow.addColorStop(1, 'rgba(255, 205, 92, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 12, 95, 0, Math.PI * 2);
  ctx.fill();

  // Main snow dome
  const domeG = ctx.createRadialGradient(-24, -36, 12, 0, 0, 92);
  domeG.addColorStop(0, '#ffffff');
  domeG.addColorStop(0.7, '#e4f3ff');
  domeG.addColorStop(1, '#b7d7f5');
  ctx.fillStyle = domeG;
  ctx.beginPath();
  ctx.arc(0, 26, 76, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Crisp brick seam lines
  ctx.strokeStyle = 'rgba(100, 152, 204, 0.42)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 2, 72, 12, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -24, 56, 10, 0, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Cozy arched doorway with warm interior light
  ctx.fillStyle = '#d9edff';
  ctx.beginPath();
  ctx.arc(0, 26, 30, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  const doorG = ctx.createLinearGradient(0, -2, 0, 26);
  doorG.addColorStop(0, '#ffd46b');
  doorG.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = doorG;
  ctx.beginPath();
  ctx.arc(0, 26, 22, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// Render dynamic illustrated scene on a 1024x512 Highway LED Billboard!
export function renderHighwayAdCanvas(
  ctx: CanvasRenderingContext2D,
  spec: {
    badge: string;
    headline: string;
    subline: string;
    cta: string;
    bgFrom: string;
    bgTo: string;
    accent: string;
    textColor: string;
    theme?: AdArtworkTheme;
  }
) {
  // Rich sky gradient
  const grad = ctx.createLinearGradient(0, 0, 1024, 512);
  grad.addColorStop(0, spec.bgFrom);
  grad.addColorStop(1, spec.bgTo);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Rolling snow hills across bottom right scene
  ctx.fillStyle = 'rgba(232, 245, 255, 0.22)';
  ctx.beginPath();
  ctx.ellipse(760, 480, 410, 150, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eef7ff';
  ctx.beginPath();
  ctx.ellipse(790, 510, 390, 128, -0.05, 0, Math.PI * 2);
  ctx.fill();

  drawSnowflakesScatter(ctx, 1024, 512, 28);

  // Dynamic Scene Artwork on the right half (x: 560..1000) matching real SnowTown gameplay!
  const theme = spec.theme || 'igloo';
  if (theme === 'snowball_fight') {
    drawActionSpeedlines(ctx, 790, 250, 110, 240, '#ffe38f');
    drawSnowyPine(ctx, 940, 355, 1.0);
    // Throwing villager on left of scene
    drawSnowVillager(ctx, 645, 342, 1.12, {
      hatStyle: 'beanie',
      hatColor: '#58a4e3',
      scarfColor: '#eb9852',
      coatColor: '#fff5e4',
      pose: 'throw',
    });
    // Glowing flying snowball streak!
    const streak = ctx.createLinearGradient(705, 290, 848, 225);
    streak.addColorStop(0, 'rgba(255,255,255,0)');
    streak.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.strokeStyle = streak;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(710, 292);
    ctx.quadraticCurveTo(780, 232, 845, 235);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(850, 236, 20, 0, Math.PI * 2);
    ctx.fill();
    // Comic splat star burst!
    ctx.fillStyle = '#ffe36e';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(886 + Math.cos(a) * 26, 215 + Math.sin(a) * 22, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Surprised bear-hat friend getting splashed!
    drawSnowVillager(ctx, 905, 345, 1.08, {
      hatStyle: 'bear',
      hatColor: '#f285a7',
      scarfColor: '#4aab7a',
      coatColor: '#ffe5d9',
      pose: 'cheer',
      flip: true,
    });
  } else if (theme === 'snow_draw') {
    drawActionSpeedlines(ctx, 790, 290, 120, 235, '#7ce8ff');
    drawSnowyPine(ctx, 945, 320, 0.95);
    drawSnowyPine(ctx, 625, 325, 0.8);
    // Glowing colorful heart & star drawn directly on the snow canvas!
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ff6b93';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(775, 445);
    ctx.bezierCurveTo(720, 412, 718, 366, 755, 366);
    ctx.bezierCurveTo(770, 366, 775, 378, 775, 384);
    ctx.bezierCurveTo(775, 378, 780, 366, 795, 366);
    ctx.bezierCurveTo(832, 366, 830, 412, 775, 445);
    ctx.stroke();

    ctx.strokeStyle = '#36d39e';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(645, 430);
    ctx.quadraticCurveTo(680, 388, 715, 428);
    ctx.stroke();

    ctx.strokeStyle = '#ffca45';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(872, 418, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawSnowVillager(ctx, 875, 315, 1.1, {
      hatStyle: 'cat',
      hatColor: '#a682e3',
      scarfColor: '#f0b443',
      coatColor: '#dce8f7',
      pose: 'wave',
      flip: true,
    });
    drawSnowVillager(ctx, 675, 325, 1.05, {
      hatStyle: 'bunny',
      hatColor: '#58ba87',
      scarfColor: '#e85d46',
      coatColor: '#fff5e4',
      pose: 'cheer',
    });
  } else {
    // 'igloo' / default dynamic building scene
    drawActionSpeedlines(ctx, 795, 275, 120, 240, '#7ce8ff');
    drawSnowyPine(ctx, 945, 330, 1.05);
    drawGlowingIglooArt(ctx, 805, 375, 1.38);
    // Floating glowing cyan snow-block ghost snapping onto roof!
    ctx.save();
    ctx.translate(805, 242);
    ctx.rotate(-0.08);
    ctx.fillStyle = 'rgba(82, 227, 170, 0.78)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-34, -17, 68, 34, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawSnowVillager(ctx, 675, 355, 1.12, {
      hatStyle: 'bunny',
      hatColor: '#e76f6f',
      scarfColor: '#469ad4',
      coatColor: '#fff5e4',
      pose: 'cheer',
    });
    drawSnowVillager(ctx, 912, 360, 1.02, {
      hatStyle: 'bear',
      hatColor: '#f0b443',
      scarfColor: '#eb6e8a',
      coatColor: '#d8e6de',
      pose: 'wave',
      flip: true,
    });
  }

  // Left-side subtle readability scrim so crisp Korean typography pops effortlessly!
  const scrim = ctx.createLinearGradient(0, 0, 620, 0);
  scrim.addColorStop(0, 'rgba(9, 20, 42, 0.56)');
  scrim.addColorStop(0.78, 'rgba(9, 20, 42, 0.25)');
  scrim.addColorStop(1, 'rgba(9, 20, 42, 0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, 620, 512);

  // Outer LED border
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 988, 476);

  // Badge pill
  ctx.font = 'bold 26px "Outfit", "IBM Plex Sans KR", sans-serif';
  const badgeW = Math.max(200, ctx.measureText(spec.badge).width + 48);
  ctx.fillStyle = spec.accent;
  ctx.beginPath();
  ctx.roundRect(48, 48, badgeW, 50, 25);
  ctx.fill();
  ctx.fillStyle = '#122036';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(spec.badge, 72, 74);

  // Bold game-poster headline
  ctx.fillStyle = spec.textColor;
  ctx.font = 'bold 68px "Outfit", "IBM Plex Sans KR", sans-serif';
  ctx.fillText(spec.headline, 48, 186);

  // Subline (split neatly onto 2 lines if long)
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 32px "Outfit", "IBM Plex Sans KR", sans-serif';
  const parts = spec.subline.split(' · ');
  if (parts.length >= 2) {
    ctx.fillText(parts[0], 48, 266);
    ctx.fillText(parts.slice(1).join(' · '), 48, 312);
  } else {
    ctx.fillText(spec.subline, 48, 276);
  }

  // Vivid CTA chip
  ctx.font = 'bold 30px "Outfit", "IBM Plex Sans KR", sans-serif';
  const ctaW = Math.max(280, ctx.measureText(spec.cta).width + 58);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(48, 376, ctaW, 70, 20);
  ctx.fill();
  ctx.strokeStyle = spec.accent;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = spec.accent;
  ctx.fillText(spec.cta, 77, 412);
}

// Render dynamic illustrated vertical banner (512x768) hanging beneath each Tethered Sky Air Balloon!
export function renderBalloonBannerCanvas(
  ctx: CanvasRenderingContext2D,
  spec: {
    badge: string;
    headline: string;
    subline: string;
    mainColor: string;
    accentColor: string;
    theme: AdArtworkTheme;
  }
) {
  const grad = ctx.createLinearGradient(0, 0, 512, 768);
  grad.addColorStop(0, spec.mainColor);
  grad.addColorStop(1, '#15294c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 768);

  // Inner snowy illustration window
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(26, 26, 460, 716, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Snow horizon in middle illustration stage
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(40, 240, 432, 350, 22);
  ctx.clip();

  const stageG = ctx.createLinearGradient(0, 240, 0, 590);
  stageG.addColorStop(0, '#1e4278');
  stageG.addColorStop(0.65, '#4688c9');
  stageG.addColorStop(1, '#e8f5ff');
  ctx.fillStyle = stageG;
  ctx.fillRect(40, 240, 432, 350);
  drawSnowflakesScatter(ctx, 512, 560, 20);

  ctx.fillStyle = '#f2f9ff';
  ctx.beginPath();
  ctx.ellipse(256, 575, 290, 95, 0, 0, Math.PI * 2);
  ctx.fill();

  if (spec.theme === 'giant_snowman') {
    drawActionSpeedlines(ctx, 256, 415, 70, 190, '#ffe38f');
    drawSnowmanArt(ctx, 295, 455, 1.38);
    drawSnowVillager(ctx, 138, 475, 1.05, {
      hatStyle: 'bunny',
      hatColor: '#e76f6f',
      scarfColor: '#469ad4',
      coatColor: '#fff5e4',
      pose: 'push',
    });
  } else if (spec.theme === 'ice_skating') {
    drawActionSpeedlines(ctx, 256, 420, 70, 190, '#8ce8ff');
    // Ice lake oval
    ctx.fillStyle = '#7ad1f7';
    ctx.beginPath();
    ctx.ellipse(256, 530, 180, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    drawSnowyPine(ctx, 108, 445, 0.82);
    drawSnowyPine(ctx, 405, 445, 0.82);
    drawSnowVillager(ctx, 256, 452, 1.18, {
      hatStyle: 'cat',
      hatColor: '#58a4e3',
      scarfColor: '#eb6e8a',
      coatColor: '#ffffff',
      pose: 'cheer',
    });
  } else if (spec.theme === 'coop_igloo') {
    drawActionSpeedlines(ctx, 256, 420, 70, 190, '#ffd866');
    drawGlowingIglooArt(ctx, 256, 488, 1.48);
    drawSnowVillager(ctx, 118, 490, 0.92, {
      hatStyle: 'bear',
      hatColor: '#f0b443',
      scarfColor: '#4aab7a',
      coatColor: '#ffe5d9',
      pose: 'wave',
    });
    drawSnowVillager(ctx, 394, 490, 0.92, {
      hatStyle: 'bunny',
      hatColor: '#a682e3',
      scarfColor: '#e85d46',
      coatColor: '#dce8f7',
      pose: 'cheer',
      flip: true,
    });
  } else {
    // snow_canvas
    drawActionSpeedlines(ctx, 256, 420, 70, 190, '#ff9ec2');
    ctx.strokeStyle = '#ff6b93';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256, 545);
    ctx.bezierCurveTo(185, 500, 185, 440, 232, 440);
    ctx.bezierCurveTo(250, 440, 256, 454, 256, 462);
    ctx.bezierCurveTo(256, 454, 262, 440, 280, 440);
    ctx.bezierCurveTo(327, 440, 327, 500, 256, 545);
    ctx.stroke();
    drawSnowVillager(ctx, 138, 465, 1.05, {
      hatStyle: 'beanie',
      hatColor: '#36d39e',
      scarfColor: '#ffca45',
      coatColor: '#fff5e4',
      pose: 'wave',
    });
  }
  ctx.restore();

  // Top badge
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = spec.accentColor;
  ctx.beginPath();
  ctx.roundRect(106, 54, 300, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#122036';
  ctx.font = 'bold 26px "Outfit", "IBM Plex Sans KR", sans-serif';
  ctx.fillText(spec.badge, 256, 79);

  // Big vertical poster title
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px "Outfit", "IBM Plex Sans KR", sans-serif';
  ctx.fillText(spec.headline, 256, 172);

  // Bottom callout
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Outfit", "IBM Plex Sans KR", sans-serif';
  ctx.fillText(spec.subline, 256, 650);

  ctx.fillStyle = spec.accentColor;
  ctx.font = 'bold 26px "Outfit", "IBM Plex Sans KR", sans-serif';
  ctx.fillText('SNOWTOWN · 24H', 256, 704);
}

// Render wide glowing LED banner (1024x256) mounted along both sides of the Cruising Sky Blimp!
export function renderSkyBlimpBannerCanvas(
  ctx: CanvasRenderingContext2D,
  spec: { headline: string; subline: string; accent: string }
) {
  const g = ctx.createLinearGradient(0, 0, 1024, 256);
  g.addColorStop(0, '#102854');
  g.addColorStop(0.5, '#1d568f');
  g.addColorStop(1, '#123363');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 256);

  drawSnowflakesScatter(ctx, 1024, 256, 24);

  ctx.strokeStyle = spec.accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 1000, 232);

  drawSnowmanArt(ctx, 118, 146, 0.96);
  drawSnowVillager(ctx, 905, 142, 0.96, {
    hatStyle: 'bunny',
    hatColor: '#ff7a90',
    scarfColor: '#42d9a8',
    coatColor: '#fff5e4',
    pose: 'cheer',
    flip: true,
  });

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = spec.accent;
  ctx.font = 'bold 62px "Outfit", "IBM Plex Sans KR", sans-serif';
  ctx.fillText(spec.headline, 512, 100);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Outfit", "IBM Plex Sans KR", sans-serif';
  ctx.fillText(spec.subline, 512, 178);
}
