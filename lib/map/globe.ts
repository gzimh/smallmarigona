import { estate } from "./globeZoom";

type Context = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

function randomSequence(seed: number) {
  return () => ((seed = seed * 16807 % 2147483647) / 2147483647);
}

function stops(g: CanvasGradient, colors: string[]) {
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function oval(g: Context, x: number, y: number, rx: number, ry: number, color: Paint) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

function glow(g: Context, x: number, y: number, rx: number, ry: number, color: string) {
  g.save();
  g.translate(x, y);
  g.scale(rx, ry);
  const gradient = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color.slice(0, 7) + "00");
  oval(g, 0, 0, 1, 1, gradient);
  g.restore();
}

/** Out-of-focus lights, a walnut tabletop and the shadow under the foot. */
function room(g: Context, w: number, h: number) {
  const rnd = randomSequence(523);
  g.fillStyle = "#0a141d";
  g.fillRect(-w, -h, 2*w, 2*h);
  glow(g, -280, -300, 1350, 1090, "#527b89");
  glow(g, 700, 80, 950, 950, "#563521bd");
  glow(g, -850, 180, 600, 800, "#17231f");
  for (let i = 0; i < 105; i++) {
    const side = i % 2 ? -1 : 1;
    const x = side * (280 + rnd() * Math.max(700, w - 250));
    const y = 350 - rnd() * 1200;
    const r = 9 + rnd() ** 2 * 48;
    const tone = rnd() > .23 ? "#ffb255" : "#ffebac";
    g.globalAlpha = .24 + rnd() * .7;
    glow(g, x, y, r * 3.5, r * 3.5, tone + "66");
    const light = g.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, tone + "b8");
    light.addColorStop(.66, tone + "a4");
    light.addColorStop(.82, tone + "ac");
    light.addColorStop(1, tone + "00");
    oval(g, x, y, r, r, light);
  }
  g.globalAlpha = 1;
  g.fillStyle = stops(g.createLinearGradient(0, 300, 0, 790), ["#25151000","#352016","#573221","#372019","#150f0e"]);
  g.fillRect(-w, 300, 2*w, h);
  glow(g, 0, 428, 1350, 215, "#ffba6966");
  for (let i = 0; i < 1850; i++) {
    const x = (rnd() - .5) * 2 * w, y = 355 + rnd() * Math.min(900, h - 350);
    glow(g, x, y, 30 + rnd() * 530, .6 + rnd() * 3, i % 3 ? "#140c0914" : "#f7b57810");
  }
  g.fillStyle = stops(g.createLinearGradient(0,530,0,840),["#100c0e00","#100c0e55","#100c0e"]);
  g.fillRect(-w,530,2*w,h);
  glow(g, 0, 582, 665, 100, "#090402f5");
  glow(g, 0, 564, 510, 57, "#080402");
}

function pine(g: Context, x: number, y: number, h: number, rnd: () => number, night: boolean) {
  g.save();
  g.translate(x, y);
  g.scale(h / 100, h / 100);
  g.fillStyle = night ? "#22303c" : "#443735";
  g.fillRect(-2, -60, 4, 61);
  for (let k = 5; k >= 0; k--) {
    const top = -100 + k * 11;
    const width = 8 + 3 * k + rnd() * 4;
    const length = 20 + k * 4;
    for (const snowy of [false, true]) {
      g.fillStyle = snowy ? (night ? "#95b3ce" : "#f3fbff") : (night ? "#123344" : "#275458");
      g.beginPath();
      g.moveTo(0, top);
      for (let j = -5; j <= 5; j++) {
        const f = j / 5;
        g.lineTo(width * f, top + length * (.83 + .14 * Math.abs(f)) - (snowy ? 6 + rnd() * 7 : rnd() * 4));
      }
      g.fill();
    }
  }
  g.restore();
}

function landscape(g: Context, night: boolean) {
  const rnd = randomSequence(192);
  const sky = night ? ["#061932", "#1e466a", "#5985a3", "#f0b995"] : ["#478db5", "#88c9e0", "#d4edf4", "#fff0d5"];
  g.fillStyle = stops(g.createLinearGradient(0,-500,0,-170), sky);
  g.fillRect(-1500,-1500,3000,3000);
  if (night) {
    for (let i = 0; i < 180; i++) oval(g, rnd()*1000-500, rnd()*350-500, rnd()+.3, 1, "#ffffff88");
    glow(g, 136, -325, 113, 113, "#fff5c04a");
    const moon = g.createRadialGradient(125,-339,0,136,-325,31);
    moon.addColorStop(0, "#fffef1");
    moon.addColorStop(.9, "#ffefcb");
    moon.addColorStop(1, "#ffe2ae");
    oval(g,136,-325,31,31,moon);
    glow(g,136,-325,44,44,"#fffdf788");
  }
  for (let layer = 0; layer < 3; layer++) {
    g.fillStyle = (night ? ["#7794ae","#496c88","#254962"] : ["#a2c5d6","#87b0c6","#5c899e"])[layer];
    g.beginPath();
    g.moveTo(-1500,0);
    let noise = 0;
    for (let x = -1500; x <= 1500; x += 3) {
      noise = noise * .87 + rnd() * 7 - 3.5;
      const y = -279 + layer * 38 + 25 * Math.sin(x/79 + layer*4) + 13*Math.sin(x/24) + noise;
      g.lineTo(x, y);
    }
    g.lineTo(1500,0);
    g.fill();
  }
  g.fillStyle = stops(g.createLinearGradient(0,-175,0,455), night
    ? ["#607994","#405872","#405b76","#a6c3de"] : ["#f3faff","#aacade","#d6ecf7","#ffffff"]);
  g.fillRect(-1500,-175,3000,1680);
  glow(g, 0, 73, 590, 345, night ? "#0d1d35d9" : "#6988a188");
  for (let i=0; i<830; i++) {
    const x = rnd()*2800 - 1400;
    pine(g, x, -166 + Math.sin(x/85)*11 + rnd()*25, 9 + rnd()*30, rnd, night);
  }
  for (let i = 0; i < 1500; i++) {
    const x = rnd()*1000-500, y = rnd()*570-150;
    oval(g, x,y, rnd()*2+.3, .9, i%2 ? "#ffffff40" : "#28455f1f");
  }
}

/** Side-lit, turned wood with brass trim. The front edge of each band follows the same ellipse. */
function base(g: Context) {
  const wood = ["#1e0e09","#64351e","#ac6740","#704025","#4b2314","#34190e","#693117","#2a130c"];
  const brass = ["#53321e","#c28440","#fff1b4","#b57934","#f4ce80","#855124","#ffdd83","#603515"];
  const rnd = randomSequence(1493);
  function band(top: number, bottom: number, radius: number, colors: string[]) {
    g.fillStyle = stops(g.createLinearGradient(-radius, 0, radius, 0), colors);
    g.beginPath();
    g.ellipse(0, top, radius, 49, 0, 0, Math.PI);
    g.lineTo(-radius, bottom);
    g.ellipse(0, bottom, radius, 49, 0, Math.PI, 0, true);
    g.closePath();
    g.fill();
  }
  oval(g,0,507,414,69,"#211008");
  band(504,533,415,wood);
  band(509,515,416,brass);
  oval(g,0,502,415,49,stops(g.createLinearGradient(0,457,0,551),["#29160d","#a56638","#442012"]));
  band(420,502,390,wood);
  for (let i=0; i<350; i++) {
    const y = 423 + rnd()*77;
    g.strokeStyle = i%2 ? "#ffc88512" : "#0b050418";
    g.lineWidth = .45 + rnd();
    const a = rnd()*Math.PI;
    g.beginPath();
    g.ellipse(0, y, 390, 49, 0, a, Math.min(Math.PI, a + rnd()*1.3));
    g.stroke();
  }
  band(493,496,391,brass);
  band(421,435,392,["#180b08","#502817","#210c04"]);
  band(406,421,405,wood);
  band(409,415,406,brass);
  oval(g,0,405,405,49,stops(g.createLinearGradient(0,356,0,454),["#34170d","#975233","#cd8641","#3a190d"]));
  band(388,398,374,brass);
  oval(g,0,387,374,49,"#30180d");

  const name = "MARIGONA";
  g.textAlign = "center";
  g.font = "bold 32px Georgia, serif";
  for (let i=0; i<name.length; i++) {
    const x = (i - 3.5) * 37;
    g.save();
    g.translate(x, 519 - .00017*x*x);
    g.rotate(-x*.00034);
    g.fillStyle = "#140a06";
    g.fillText(name[i], 0, 2);
    g.fillStyle = stops(g.createLinearGradient(0,-22,0,0), ["#ffefb8","#dca55d","#ffe1a0"]);
    g.fillText(name[i], 0, 0);
    g.restore();
  }
  for (const side of [-1,1]) {
    g.save();
    g.translate(184*side, 501);
    g.rotate(Math.PI/4);
    g.fillStyle = "#dba25e";
    g.fillRect(-4,-4,8,8);
    g.restore();
  }
}

/** Low, overlapping drifts and a winding stream in the foreground. */
function valley(g: Context, night: boolean) {
  for (const [y, bend] of [[-136, -46], [-102, 54], [14, -78], [138, 39], [225, -25], [305, 45]]) {
    g.fillStyle = stops(g.createLinearGradient(0,y-24,0,y+82),
      night ? ["#accde7","#6d90ab","#486585"] : ["#ffffff","#daeefa","#adcddd"]);
    g.beginPath();
    g.moveTo(-1500, y);
    g.lineTo(-500,y);
    g.bezierCurveTo(-280, y+bend, -120, y-bend*1.5, 85, y+9);
    g.bezierCurveTo(290, y+bend, 370, y-62, 500, y-28);
    g.lineTo(1500, y);
    g.lineTo(1500, 1500);
    g.lineTo(-1500, 1500);
    g.fill();
  }
  const creek = new Path2D("M -1550 -5 C -1320 115 -777 10 -680 92 C -427 125 -505 185 -402 207 S -259 221 -222 269 C -185 317 -36 308 42 340 C 114 370 15 406 -146 439 S -259 645 -109 701");
  g.lineCap = "round";
  for (const [width, color] of [
    [34, night ? "#a9c6df" : "#faffff"], [24, night ? "#345473" : "#719ab2"],
    [19, night ? "#17364f" : "#3e829f"], [13, night ? "#2e5978" : "#75b5ca"],
  ] as const) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke(creek);
  }
  g.lineCap = "butt";
  const rnd = randomSequence(683);
  for (let i = 0; i < 40; i++) {
    const t = rnd();
    const x = -222*(1-t)**3 - 555*t*(1-t)**2 - 108*t*t*(1-t) + 42*t**3;
    const y = 269*(1-t)**3 + 951*t*(1-t)**2 + 924*t*t*(1-t) + 340*t**3;
    oval(g, x, y+rnd()*10-5, rnd()*6+1, .8, "#defaff8a");
  }
  return creek;
}

/** A little timber footbridge, with lamps reflected in the ice. */
function bridge(g: Context, night: boolean) {
  g.save();
  g.translate(67,361);
  glow(g,0,8,59,14,"#183247aa");
  g.fillStyle = night ? "#b4c9dc70" : "#fff9edab";
  g.beginPath();
  g.moveTo(-32, -9);
  g.quadraticCurveTo(-88, -11, -135, -43);
  g.quadraticCurveTo(-104, -11, -38, 6);
  g.lineTo(36,6);
  g.quadraticCurveTo(85, 15, 190, -34);
  g.quadraticCurveTo(91, 0, 37,-9);
  g.fill();
  for (const y of [-8, 7]) {
    g.fillStyle = night ? "#442920" : "#865036";
    g.beginPath();
    g.moveTo(-39,y);
    g.quadraticCurveTo(0,y-16,39,y);
    g.lineTo(39,y+6);
    g.quadraticCurveTo(0,y-9,-39,y+6);
    g.fill();
    g.strokeStyle = night ? "#a1c2dc" : "#ffffff";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-39,y);
    g.quadraticCurveTo(0,y-16,39,y);
    g.stroke();
    if (y < 0) {
      g.fillStyle = night ? "#91654a" : "#c89361";
      for (let x=-39; x<39; x+=4) g.fillRect(x,y-7+x*x*.005,3.6,15);
    }
    g.strokeStyle = "#56372b";
    g.lineWidth = 2.3;
    for (let x=-36; x<=36; x+=12) {
      const top = y-19+x*x*.005;
      g.beginPath();
      g.moveTo(x,top);
      g.lineTo(x,top+12);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(-38,y-11);
    g.quadraticCurveTo(0,y-28,38,y-11);
    g.stroke();
    if (night) for (const x of [-36,36]) {
      glow(g,x,y-13,24,24,"#ff903ab3");
      oval(g,x,y-13,2.6,3.5,"#ffe4a2");
    }
  }
  g.restore();
}

/** Leave open meadows between groves. Use the same slope for the trees and the live map. */
function forest(g: Context, mask: HTMLCanvasElement, night: boolean, creek: Path2D) {
  const rnd = randomSequence(792);
  const { width, height } = mask;
  const pixels = mask.getContext("2d")!.getImageData(0,0,width,height).data;
  const cover = (x: number, y: number) => {
    const u = Math.floor((.5 + x / (estate.size*1000)) * width);
    const v = Math.floor((.5 + (y - estate.drop*1000 - x*estate.slope) / (estate.size*estate.depth*1000)) * height);
    return u < 0 || u >= width || v < 0 || v >= height ? 0 : pixels[4*(v*width + u) + 3];
  };
  const trees = [];
  // Tuck small saplings into the two inlets behind the houses.
  for (const [cx,cy] of [[-209,-45],[-180,-55],[-152,-51],[191,48],[222,56],[254,73]]) {
    for (let i = 0; i < 11; i++) {
      const x = cx + (rnd()-.5)*45, y = cy + (rnd()-.5)*26;
      trees.push({x, y, h: 11 + rnd()*14});
    }
  }
  for (let i=0; i<2700; i++) {
    const x = rnd()*960 - 480, y = rnd()*546 - 154;
    const a = cover(x,y);
    if (a > 219 || (y > 307 + x*.15 && x < 154 && x > -350)) continue;
    const grove = Math.sin(x/42+y/24) + Math.cos(x/25-y/33) + Math.sin(x/80-y/68);
    const edge = Math.max(a, cover(x,y+23), cover(x,y-18), cover(x+18,y), cover(x-18,y)) > 8;
    if (!edge && grove < 1.25) continue;
    const h = (14 + rnd()*22 + Math.max(0,grove)*6) * (1 + y / 880);
    trees.push({x,y,h});
  }
  // Continue the forest past the glass so there are no bare corners during the zoom.
  for (let i = 0; i < 800; i++) {
    const x = (i % 2 ? -1 : 1) * (475 + rnd()*615);
    const y = -167 + rnd()*660;
    if (Math.sin(x/58 + y/41) + Math.sin(x/26 - y/46) > .48) {
      trees.push({x,y,h: (17 + rnd()*30) * (1 + y/680)});
    }
  }
  // Hit-test the stream in the same local coordinates as the tree roots.
  g.save();
  g.resetTransform();
  g.lineWidth = 38;
  const dry = trees.filter(({x,y}) => !g.isPointInStroke(creek, x, y));
  g.restore();
  dry.sort((a,b) => a.y - b.y);
  for (const {x,y,h} of dry) {
    glow(g,x-h*.24,y,h*.84,h*.21,night ? "#0b1628a4" : "#28466780");
    pine(g,x,y,h,rnd,night);
    if (night && rnd() < .13) {
      glow(g,x,y-h*.33,12,12,"#ffa138b8");
      oval(g,x,y-h*.33,1.6,1.6,"#fff0af");
    }
  }
}

function glass(g: Context) {
  const edge = g.createRadialGradient(0,0,0,0,0,500);
  for (const [t, c] of [
    [0,"#d0f6ff00"],[.74,"#d0f6ff00"],[.91,"#b8deff21"],[.96,"#07335053"],
    [.978,"#90cbe067"],[.99,"#ebffffb5"],[.996,"#44749266"],[1,"#e4ffffd9"],
  ] as const) edge.addColorStop(t, c);
  oval(g,0,0,500,500,edge);
  // Reflections follow the curvature of the glass, strongest at grazing angles.
  for (const [a, b, r, width, opacity] of [
    [3.23,4.86,490,6,.9],[3.58,4.58,462,13,.42],[3.77,4.33,439,38,.25],
    [4.83,6.07,489,4,.83],[5.25,6.3,471,20,.23],[.05,1.12,484,8,.55],
    [2.2,3.2,479,11,.38],
  ]) {
    const grad = g.createLinearGradient(r*Math.cos(a), r*Math.sin(a), r*Math.cos(b), r*Math.sin(b));
    grad.addColorStop(0,"#ffffff00");
    grad.addColorStop(.47,`rgba(245,253,255,${opacity})`);
    grad.addColorStop(1,"#ffffff00");
    g.strokeStyle = grad;
    g.lineWidth = width;
    g.beginPath();
    g.arc(0,0,r,a,b);
    g.stroke();
  }
  g.save();
  g.translate(-277,-326);
  g.rotate(-.73);
  glow(g,0,0,186,55,"#fffdf0a8");
  oval(g,-10,0,75,13,"#ffffff68");
  g.restore();
  glow(g,435,-125,67,139,"#ffda916a");
  glow(g,-395,195,59,85,"#b3eaff55");
}

/** A still surround with a transparent opening for the running WebGL map and its traffic. */
export function drawShell(g: Context, w: number, h: number) {
  room(g,w,h);
  base(g);
  g.save();
  g.beginPath();
  g.arc(0,0,500,0,Math.PI*2);
  g.clip();
  g.beginPath();
  g.moveTo(-500,-500);
  g.lineTo(500,-500);
  g.lineTo(500,347);
  g.quadraticCurveTo(0,505,-500,347);
  g.clip();
  g.clearRect(-500,-500,1000,1000);
  glass(g);
  g.restore();
}

/** The terrain extends beyond the rim so the viewer can travel through it. */
export function drawTerrain(g: Context, night: boolean, mask: HTMLCanvasElement | null) {
  landscape(g,night);
  const creek = valley(g,night);
  g.globalCompositeOperation = "destination-out";
  if (mask) {
    const size = estate.size * 1000;
    g.save();
    g.transform(1,estate.slope,0,estate.depth,0,estate.drop*1000);
    g.drawImage(mask,-size/2,-size/2,size,size);
    g.restore();
  } else {
    g.save();
    g.translate(0,80);
    g.scale(1,.68);
    const fallback = g.createRadialGradient(0,0,325,0,0,480);
    fallback.addColorStop(0,"white");
    fallback.addColorStop(1,"#ffffff00");
    oval(g,0,0,480,480,fallback);
    g.restore();
  }
  g.globalCompositeOperation = "source-over";
  if (mask) {
    // Two scoops of snow taper into the open lots between rows of houses.
    const bank = night ? "#7799b9e8" : "#e5f4ffe8";
    glow(g,-164,-46,92,26,bank);
    glow(g,169,55,42,24,bank);
    forest(g,mask,night,creek);
  }
  const rnd = randomSequence(25);
  for (const [x,y,h] of [[-388,319,120],[-325,343,151],[-266,356,92],[-232,376,67],[395,294,112],[433,252,137]]) {
    glow(g,x,y,65,10,"#25436085");
    pine(g,x,y,h,rnd,night);
  }
  bridge(g,night);
}
