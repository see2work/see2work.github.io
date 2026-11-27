import * as T from "../../vendor/three/three.module.js";
import { mergeGeometries } from "../../vendor/three/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "../../vendor/three/RoundedBoxGeometry.js";
// All geometry is original and authored here; deterministic, editable, no external models.
const materials = new Map(),
  geometries = new Map();
const palette = {
  enamel: "#CC8262",
  ink: "#232B48",
  paper: "#FFFEFA",
  metal: "#7C8799",
  lens: "#294560",
  strap: "#716550",
  warm: "#E5AF58",
};
function material(color, roughness = 0.42, metalness = 0) {
  const key = `${color}-${roughness}-${metalness}`;
  if (!materials.has(key))
    materials.set(
      key,
      new T.MeshStandardMaterial({ color, roughness, metalness }),
    );
  return materials.get(key);
}
function boxGeometry(w, h, d, r = 0.045) {
  const k = [w, h, d, r].join("/");
  if (!geometries.has(k))
    geometries.set(
      k,
      new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 3, h / 3, d / 3)),
    );
  return geometries.get(k);
}
export function box(parent, w, h, d, color, x = 0, y = 0, z = 0, r = 0.045) {
  const m = new T.Mesh(boxGeometry(w, h, d, r), material(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cyl(parent, r, h, color, x = 0, y = 0, z = 0, rz = 0) {
  const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 16), material(color));
  m.position.set(x, y, z);
  m.rotation.z = rz;
  m.castShadow = true;
  parent.add(m);
  return m;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function line(parent, points, color, r = 0.012) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const m = new T.Mesh(
    new T.TubeGeometry(curve, 16, r, 5, false),
    material(color),
  );
  parent.add(m);
  return m;
}
function limb(parent, a, b, r = 0.054) {
  const d = new T.Vector3().subVectors(b, a),
    m = new T.Mesh(
      boxGeometry(r * 2, d.length(), r * 2, 0.014),
      material(palette.enamel),
    );
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  parent.add(m);
  return m;
}
function smooth(a, b, t) {
  t = T.MathUtils.clamp((t - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
export function makeCharacter(station, index) {
  const root = new T.Group(),
    bodyRig = group(root),
    tools = group(bodyRig, 0, 0.5, 0.42),
    accessories = [];
  const c = station.color;
  // A warm, stepped Clawd-inspired body: broad face, tiny vertical eyes and four short feet.
  // The guides are original domain characters, not representations of benchmark models.
  root.rotation.y = 0;
  const torso = box(
    bodyRig,
    0.78,
    0.64,
    0.44,
    palette.enamel,
    0,
    0.67,
    0,
    0.045,
  );
  box(bodyRig, 0.065, 0.19, 0.35, palette.enamel, -0.407, 0.51, 0, 0.018);
  box(bodyRig, 0.065, 0.19, 0.35, palette.enamel, 0.407, 0.51, 0, 0.018);
  const shoe = {
    media: "#323B40",
    health: "#E8E8DF",
    software: "#374447",
    architecture: "#6C5A47",
    business: "#28344A",
    law: "#34313C",
    education: "#6E5848",
    science: "#5B614E",
    product: "#344842",
  }[station.key];
  const feet = [];
  for (const x of [-0.29, -0.16, 0.16, 0.29]) {
    const foot = group(root);
    feet.push(foot);
    box(foot, 0.105, 0.19, 0.2, palette.enamel, x, 0.255, 0.04, 0.016);
    box(foot, 0.12, 0.075, 0.23, shoe, x, 0.14, 0.07, 0.018);
  }
  const face = group(bodyRig, 0, 0.79, 0.225);
  const eyes = [
    box(face, 0.052, 0.108, 0.025, palette.ink, -0.14, 0, 0, 0.006),
    box(face, 0.052, 0.108, 0.025, palette.ink, 0.14, 0, 0, 0.006),
  ];
  const cloth = {
    media: "#3C484D",
    health: "#FCFBF3",
    software: "#3E6969",
    architecture: "#DCCAA7",
    business: "#2F405B",
    law: "#37313C",
    education: "#D3B482",
    science: "#687660",
    product: "#376B65",
  }[station.key];
  const wardrobe = group(bodyRig);
  const frontZ = 0.245;
  box(wardrobe, 0.79, 0.29, 0.455, cloth, 0, 0.475, 0, 0.025);
  const collar = (color) => {
    const left = box(
      wardrobe,
      0.17,
      0.125,
      0.024,
      color,
      -0.115,
      0.635,
      frontZ,
      0.008,
    );
    left.rotation.z = 0.38;
    const right = box(
      wardrobe,
      0.17,
      0.125,
      0.024,
      color,
      0.115,
      0.635,
      frontZ,
      0.008,
    );
    right.rotation.z = -0.38;
  };
  const button = (x, y, color = palette.ink) => {
    const b = cyl(wardrobe, 0.012, 0.018, color, x, y, frontZ + 0.025);
    b.rotation.x = Math.PI / 2;
    return b;
  };
  const glasses = () => {
    for (const x of [-0.13, 0.13]) {
      const rim = new T.Mesh(
        new T.TorusGeometry(0.075, 0.009, 5, 24),
        material("#493B33"),
      );
      rim.position.set(x, 0.79, 0.252);
      wardrobe.add(rim);
    }
    box(wardrobe, 0.11, 0.015, 0.015, "#493B33", 0, 0.79, 0.25, 0.005);
  };
  const hat = (color, brim = 0.9) => {
    box(wardrobe, brim, 0.045, 0.53, color, 0, 1.01, 0.04, 0.02);
    box(wardrobe, 0.55, 0.13, 0.39, color, -0.015, 1.085, -0.015, 0.035);
  };
  const cuffColor = station.key === "health" ? palette.paper : cloth;
  for (const side of [-1, 1]) {
    const sleeve = box(
      wardrobe,
      0.15,
      0.21,
      0.22,
      cuffColor,
      side * 0.39,
      0.59,
      0.06,
      0.035,
    );
    sleeve.rotation.z = side * 0.16;
  }
  switch (station.key) {
    case "media":
      hat("#364047", 0.86);
      box(wardrobe, 0.34, 0.025, 0.28, "#364047", 0.24, 1.016, 0.22, 0.012);
      for (const x of [-0.23, 0.23]) {
        box(wardrobe, 0.16, 0.13, 0.025, "#58645E", x, 0.46, frontZ, 0.012);
        box(
          wardrobe,
          0.17,
          0.025,
          0.032,
          "#88937C",
          x,
          0.51,
          frontZ + 0.01,
          0.005,
        );
      }
      line(
        wardrobe,
        [
          [-0.39, 0.9, 0.01],
          [-0.45, 0.72, 0.04],
          [-0.46, 0.61, 0.19],
          [-0.29, 0.62, 0.3],
        ],
        palette.ink,
        0.017,
      );
      box(wardrobe, 0.08, 0.16, 0.16, palette.ink, -0.43, 0.8, 0.01, 0.028);
      break;
    case "health":
      box(wardrobe, 0.15, 0.25, 0.025, "#6D9E94", 0, 0.52, frontZ, 0.009);
      collar(palette.paper);
      for (const x of [-0.24, 0.24]) {
        box(
          wardrobe,
          0.16,
          0.115,
          0.028,
          "#E4E4DC",
          x,
          0.425,
          frontZ + 0.012,
          0.007,
        );
        box(
          wardrobe,
          0.16,
          0.018,
          0.032,
          palette.paper,
          x,
          0.485,
          frontZ + 0.02,
          0.004,
        );
      }
      for (const y of [0.54, 0.47, 0.4]) button(0.075, y, "#777F81");
      line(
        wardrobe,
        [
          [-0.16, 0.645, 0.28],
          [-0.2, 0.5, 0.29],
          [-0.1, 0.42, 0.29],
          [0.07, 0.44, 0.29],
          [0.13, 0.56, 0.29],
          [0.1, 0.65, 0.28],
        ],
        "#364D58",
        0.014,
      );
      const bell = cyl(wardrobe, 0.039, 0.02, palette.metal, 0.09, 0.44, 0.315);
      bell.rotation.x = Math.PI / 2;
      box(wardrobe, 0.018, 0.07, 0.02, "#3554A1", -0.25, 0.5, 0.29, 0.004);
      break;
    case "software":
      box(wardrobe, 0.86, 0.49, 0.46, "#345959", 0, 0.77, -0.055, 0.085); // hood stays behind the warm face
      torso.position.z = 0.025;
      face.position.z = 0.252;
      box(wardrobe, 0.26, 0.1, 0.025, "#315655", 0, 0.405, frontZ + 0.02, 0.02);
      line(
        wardrobe,
        [
          [-0.075, 0.64, 0.28],
          [-0.075, 0.5, 0.29],
        ],
        "#D2DED3",
        0.01,
      );
      line(
        wardrobe,
        [
          [0.075, 0.64, 0.28],
          [0.075, 0.53, 0.29],
        ],
        "#D2DED3",
        0.01,
      );
      line(
        wardrobe,
        [
          [-0.43, 0.77, -0.015],
          [-0.42, 1.04, -0.015],
          [0, 1.095, -0.015],
          [0.42, 1.04, -0.015],
          [0.43, 0.77, -0.015],
        ],
        "#26373E",
        0.025,
      );
      for (const x of [-0.45, 0.45])
        box(wardrobe, 0.08, 0.18, 0.21, "#26373E", x, 0.79, -0.005, 0.03);
      break;
    case "architecture":
      const helmet = new T.Mesh(
        new T.SphereGeometry(0.38, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        material("#E9D29A"),
      );
      helmet.scale.set(1, 0.45, 0.67);
      helmet.position.y = 1.005;
      wardrobe.add(helmet);
      box(wardrobe, 0.86, 0.035, 0.54, "#D2B770", 0, 1.005, 0.045, 0.018);
      box(wardrobe, 0.045, 0.14, 0.42, "#E9D29A", 0, 1.065, -0.01, 0.015);
      collar("#E6D7B8");
      box(
        wardrobe,
        0.08,
        0.23,
        0.025,
        "#F5E7B0",
        -0.25,
        0.48,
        frontZ + 0.01,
        0.005,
      );
      box(
        wardrobe,
        0.08,
        0.23,
        0.025,
        "#F5E7B0",
        0.25,
        0.48,
        frontZ + 0.01,
        0.005,
      );
      glasses();
      break;
    case "business":
      box(
        wardrobe,
        0.24,
        0.3,
        0.025,
        palette.paper,
        0,
        0.495,
        frontZ + 0.01,
        0.009,
      );
      collar("#DBD9D0");
      const tie = box(
        wardrobe,
        0.07,
        0.23,
        0.025,
        "#AD674E",
        0,
        0.49,
        frontZ + 0.045,
        0.01,
      );
      tie.rotation.z = 0.03;
      for (const side of [-1, 1]) {
        const lapel = box(
          wardrobe,
          0.14,
          0.25,
          0.027,
          "#24334C",
          side * 0.15,
          0.53,
          frontZ + 0.04,
          0.008,
        );
        lapel.rotation.z = side * -0.35;
      }
      box(
        wardrobe,
        0.12,
        0.025,
        0.03,
        "#D6D9CF",
        0.25,
        0.55,
        frontZ + 0.025,
        0.004,
      );
      button(0.055, 0.375, "#BCA577");
      box(wardrobe, 0.69, 0.085, 0.43, "#5D463D", -0.015, 1.005, -0.035, 0.025);
      box(wardrobe, 0.19, 0.09, 0.02, "#5D463D", -0.25, 0.955, 0.21, 0.01);
      eyes[1].rotation.z = -0.1;
      break;
    case "law":
      box(wardrobe, 0.86, 0.35, 0.48, "#37313C", 0, 0.465, 0, 0.025);
      collar(palette.paper);
      for (const x of [-0.06, 0.06])
        box(
          wardrobe,
          0.09,
          0.18,
          0.025,
          palette.paper,
          x,
          0.53,
          frontZ + 0.035,
          0.008,
        );
      for (const side of [-1, 1]) {
        box(
          wardrobe,
          0.18,
          0.27,
          0.25,
          "#37313C",
          side * 0.42,
          0.51,
          0.04,
          0.03,
        );
        for (let j = 0; j < 3; j++) {
          const curl = cyl(
            wardrobe,
            0.058,
            0.17,
            "#DFD7C9",
            side * 0.4,
            0.93 - j * 0.075,
            0.01,
            Math.PI / 2,
          );
        }
      }
      box(wardrobe, 0.57, 0.065, 0.35, "#DFD7C9", 0, 1.015, -0.06, 0.025);
      break;
    case "education":
      box(
        wardrobe,
        0.22,
        0.27,
        0.025,
        palette.paper,
        0,
        0.49,
        frontZ + 0.01,
        0.008,
      );
      collar(palette.paper);
      const bowL = box(
          wardrobe,
          0.085,
          0.065,
          0.03,
          "#8F4938",
          -0.04,
          0.605,
          frontZ + 0.045,
          0.012,
        ),
        bowR = box(
          wardrobe,
          0.085,
          0.065,
          0.03,
          "#8F4938",
          0.04,
          0.605,
          frontZ + 0.045,
          0.012,
        );
      bowL.rotation.z = 0.2;
      bowR.rotation.z = -0.2;
      for (const x of [-0.23, 0.23])
        box(
          wardrobe,
          0.16,
          0.09,
          0.028,
          "#B6966C",
          x,
          0.42,
          frontZ + 0.015,
          0.008,
        );
      glasses();
      // A square academic mortarboard, not a rounded cap: board, crown and hanging tassel.
      box(wardrobe,.51,.14,.38,"#30313B",0,1.06,-.035,.018);
      const mortar = box(wardrobe,.79,.045,.70,"#282932",0,1.15,-.015,.012);
      mortar.rotation.y = .30;
      line(wardrobe,[[0,1.18,0],[.31,1.18,.13],[.39,1.04,.18],[.39,.92,.19]],"#E4BD69",.012);
      cyl(wardrobe,.027,.11,"#E4BD69",.39,.91,.19);
      box(wardrobe,.048,.27,.025,"#E1B765",-.27,.48,.275,.006);
      box(wardrobe,.048,.27,.025,"#E1B765",.27,.48,.275,.006);
      break;
    case "science":
      hat("#C5AD7D", 0.96);
      box(wardrobe, 0.54, 0.035, 0.4, "#796B50", -0.015, 1.045, -0.015, 0.008);
      collar("#A0A88B");
      const scarf = box(
        wardrobe,
        0.18,
        0.075,
        0.035,
        "#9F5F4D",
        0,
        0.645,
        frontZ + 0.025,
        0.012,
      );
      box(
        wardrobe,
        0.075,
        0.17,
        0.025,
        "#9F5F4D",
        0.09,
        0.54,
        frontZ + 0.04,
        0.01,
      );
      for (const x of [-0.25, 0.25])
        box(
          wardrobe,
          0.145,
          0.105,
          0.03,
          "#52624E",
          x,
          0.44,
          frontZ + 0.015,
          0.008,
        );
      break;
    case "product":
      box(wardrobe, 0.5, 0.29, 0.03, "#3D766B", 0, 0.5, frontZ + 0.02, 0.025);
      for (const side of [-1, 1]) {
        const strap = box(
          wardrobe,
          0.055,
          0.28,
          0.035,
          "#CAAC7A",
          side * 0.19,
          0.56,
          frontZ + 0.035,
          0.008,
        );
        strap.rotation.z = side * 0.2;
      }
      box(
        wardrobe,
        0.28,
        0.1,
        0.03,
        "#2F5A52",
        0,
        0.425,
        frontZ + 0.045,
        0.008,
      );
      box(
        wardrobe,
        0.016,
        0.095,
        0.018,
        "#D5B574",
        -0.07,
        0.49,
        frontZ + 0.07,
        0.003,
      );
      box(wardrobe, 0.72, 0.12, 0.45, "#3C4A45", 0, 1.005, -0.02, 0.05);
      box(wardrobe, 0.76, 0.035, 0.46, "#2B3938", 0, 0.975, -0.005, 0.012);
      for (const x of [-0.14, 0.14]) {
        box(wardrobe, 0.17, 0.07, 0.04, "#D5E1D4", x, 0.995, 0.24, 0.018);
      }
      break;
  }
  const handRig = group(bodyRig),
    hands = [new T.Vector3(-0.26, 0.49, 0.48), new T.Vector3(0.26, 0.49, 0.48)];
  let detail = {};
  switch (station.key) {
    case "media": {
      tools.position.set(0.37, 0.44, 0.43);
      tools.rotation.y = -0.14;
      box(tools, 0.52, 0.29, 0.33, palette.ink, 0, 0.03, 0, 0.045);
      box(tools, 0.31, 0.08, 0.12, palette.ink, 0, 0.22, 0, 0.025);
      box(tools, 0.07, 0.1, 0.12, palette.ink, -0.12, 0.17, 0, 0.02);
      const lens = cyl(tools, 0.145, 0.18, palette.metal, 0.03, 0.025, 0.23);
      lens.rotation.x = Math.PI / 2;
      const glass = cyl(tools, 0.112, 0.012, palette.lens, 0.03, 0.025, 0.328);
      glass.rotation.x = Math.PI / 2;
      const ring = new T.Mesh(
        new T.TorusGeometry(0.118, 0.012, 5, 24),
        material(c),
      );
      ring.position.set(0.03, 0.025, 0.34);
      tools.add(ring);
      box(tools, 0.13, 0.095, 0.14, palette.ink, -0.33, 0.13, 0.01, 0.02);
      box(tools, 0.055, 0.05, 0.02, c, 0.195, 0.11, 0.173, 0.009);
      detail.strap = line(
        tools,
        [
          [-0.23, 0, 0],
          [-0.32, -0.27, 0.06],
          [0.28, -0.28, 0.08],
          [0.26, 0.08, 0],
        ],
        palette.strap,
        0.018,
      );
      hands[0].set(0.09, 0.34, 0.55);
      hands[1].set(0.64, 0.42, 0.49);
      break;
    }
    case "health": {
      tools.position.set(-0.43, 0.31, 0.41);
      tools.scale.setScalar(0.6);
      // Nurse's cap is a cloth silhouette; no medical-treatment animation.

      box(tools, 0.49, 0.37, 0.055, c, 0, -0.025, 0.02, 0.023);
      box(tools, 0.19, 0.045, 0.055, c, -0.12, 0.177, 0.02, 0.012);
      detail.cards = group(tools, 0, 0.15, -0.015);
      for (let i = 0; i < 3; i++) {
        const p = box(
          detail.cards,
          0.36,
          0.27,
          0.012,
          palette.paper,
          (i - 1) * 0.035,
          i * 0.028,
          -i * 0.018,
          0.007,
        );
        accessories.push(p);
        box(p, 0.12, 0.016, 0.016, c, -0.06, 0.06, 0.012, 0.004);
      }
      box(tools, 0.49, 0.16, 0.035, c, 0, -0.12, 0.066, 0.015);
      hands[0].set(-0.59, 0.29, 0.45);
      hands[1].set(-0.25, 0.42, 0.47);
      break;
    }
    case "software": {
      tools.position.y = .3;
      detail.laptop = group(tools,0,-.14,-.025);
      box(detail.laptop,.76,.42,.055,palette.ink,0,.19,0,.025);
      box(detail.laptop,.69,.35,.008,"#283E42",0,.19,.033,.01);
      detail.code = group(detail.laptop,0,.19,.048);
      for(let j=0;j<5;j++) {
        const lineGroup=group(detail.code,-.26,-.11+j*.055,0);
        box(lineGroup,.10+(j%3)*.07,.012,.009,j%2 ? "#E9BD7B" : "#A7D4BA",.1,0,0,.003);
        accessories.push(lineGroup);
      }
      detail.cursor=box(detail.laptop,.016,.035,.012,"#F6D487",.19,.09,.052,.003);
      box(tools,.81,.05,.42,palette.metal,0,-.18,.16,.018);
      for(let row=0;row<3;row++) for(let col=0;col<8;col++)
        box(tools,.056,.014,.044,"#343A43",-.266+col*.076,-.147,.05+row*.067,.004);
      box(tools,.18,.005,.075,"#A4A9AC",0,-.15,.315,.006);
      hands[0].set(-.23,.20,.58);
      hands[1].set(.23,.20,.58);
      break;
    }
    case "architecture": {
      tools.position.y = 0.3;
      tools.rotation.x = -0.3;
      box(tools, 0.65, 0.35, 0.014, palette.paper, 0, 0.03, 0, 0.008);
      for (const x of [-0.37, 0.37]) {
        cyl(tools, 0.063, 0.38, palette.paper, x, 0.03, 0.02);
        cyl(tools, 0.038, 0.007, c, x, 0.225, 0.02);
      }
      const ink = "#65928C";
      line(
        tools,
        [
          [-0.24, -0.075, 0.02],
          [-0.24, 0.12, 0.02],
          [0.1, 0.12, 0.02],
          [0.1, 0.02, 0.02],
          [0.24, 0.02, 0.02],
          [0.24, -0.075, 0.02],
          [-0.24, -0.075, 0.02],
        ],
        ink,
        0.009,
      );
      line(
        tools,
        [
          [-0.07, -0.075, 0.02],
          [-0.07, 0.12, 0.02],
        ],
        ink,
        0.008,
      );
      line(
        tools,
        [
          [-0.24, 0.02, 0.02],
          [-0.07, 0.02, 0.02],
        ],
        ink,
        0.008,
      );
      detail.roll = tools;
      hands[0].set(-0.38, 0.29, 0.47);
      hands[1].set(0.38, 0.36, 0.46);
      break;
    }
    case "business": {
      tools.position.set(0.42, 0.36, 0.4);
      tools.scale.setScalar(0.64);
      box(tools, 0.61, 0.48, 0.05, palette.ink, 0, 0.035, 0, 0.02);
      box(tools, 0.56, 0.42, 0.014, palette.paper, 0, 0.035, 0.032, 0.012);
      for (let i = 0; i < 3; i++) {
        box(
          tools,
          0.43,
          0.062,
          0.018,
          i === 1 ? c : "#CCDADE",
          -0.015,
          0.16 - i * 0.12,
          0.053,
          0.01,
        );
      }
      detail.strip = box(tools, 0.24, 0.06, 0.03, c, 0.12, 0.27, 0.08, 0.009);
      hands[0].set(0.19, 0.34, 0.45);
      hands[1].set(0.6, 0.5, 0.46);
      break;
    }
    case "law": {
      tools.position.set(-0.32, 0.35, 0.39);
      tools.scale.setScalar(0.62);
      tools.rotation.y = -0.12;
      box(tools, 0.52, 0.42, 0.12, "#6C5A76", 0, 0, 0, 0.02);
      box(tools, 0.46, 0.365, 0.1, palette.paper, 0.01, 0, 0.035, 0.008);
      detail.cover = group(tools, -0.26, 0, 0.095);
      box(detail.cover, 0.52, 0.42, 0.022, "#6C5A76", 0.26, 0, 0, 0.008);
      detail.tab = box(tools, 0.1, 0.06, 0.015, c, 0.13, 0.22, 0.025, 0.005);
      detail.balance = group(bodyRig, 0.57, 0.39, 0.25);
      cyl(detail.balance, 0.018, 0.55, "#B38B45", 0, 0.23, 0);
      box(detail.balance, 0.16, 0.045, 0.12, "#B38B45", 0, -0.04, 0, 0.012);
      detail.balanceBeam = group(detail.balance, 0, 0.5, 0);
      box(detail.balanceBeam, 0.47, 0.025, 0.025, "#D0AB65", 0, 0, 0, 0.008);
      for (const x of [-0.21, 0.21]) {
        line(
          detail.balanceBeam,
          [
            [x, 0, 0],
            [x, -0.2, 0],
          ],
          "#D0AB65",
          0.008,
        );
        const pan = new T.Mesh(
          new T.CylinderGeometry(0.095, 0.065, 0.025, 20),
          material("#D0AB65", 0.3, 0.5),
        );
        pan.position.set(x, -0.21, 0);
        detail.balanceBeam.add(pan);
      }
      hands[0].set(-0.5, 0.36, 0.45);
      hands[1].set(0.57, 0.4, 0.25);
      break;
    }
    case "education": {
      tools.position.set(.05,.35,.4);
      tools.scale.setScalar(.8);
      detail.board = group(tools,-.30,0,0);
      box(detail.board,.72,.43,.055,"#AD8A5F",.30,.02,0,.016);
      box(detail.board,.66,.36,.012,"#31504B",.30,.02,.033,.005);
      line(detail.board,[[.05,-.08,.045],[.05,.13,.045],[.35,.13,.045]],"#DFE6CA",.008);
      line(detail.board,[[.10,-.04,.045],[.20,.07,.045],[.33,-.015,.045],[.45,.11,.045]],"#E3BD6B",.009);
      detail.underline=box(detail.board,.35,.012,.012,"#E8CEA1",.28,-.115,.045,.003);
      detail.pointer=group(bodyRig,.38,.49,.46);
      const chalk=box(detail.pointer,.022,.29,.025,"#F3DEAF",0,.12,0,.004);chalk.rotation.z=-.38;
      hands[0].set(-.31,.34,.45); hands[1].set(.39,.46,.47);
      break;
    }
    case "science": {
      tools.position.y = 0.3;
      tools.rotation.x = -0.28;
      box(tools, 0.67, 0.38, 0.025, palette.paper, 0, 0.035, 0, 0.015);
      for (let i = 0; i < 3; i++)
        line(
          tools,
          [
            [-0.27, -0.08 + i * 0.07, 0.025],
            [-0.1, 0.04 + i * 0.045, 0.025],
            [0.08, -0.07 + i * 0.08, 0.025],
            [0.27, 0.07 + i * 0.06, 0.025],
          ],
          "#789A89",
          0.009,
        );
      detail.map = group(tools, 0.1, 0.05, 0.045);
      const plane = box(
        detail.map,
        0.57,
        0.35,
        0.012,
        "#A4DDDF",
        0,
        0.015,
        0,
        0.008,
      );
      plane.material = new T.MeshStandardMaterial({
        color: "#A4DDDF",
        transparent: true,
        opacity: 0.35,
        roughness: 0.4,
        depthWrite: false,
      });
      line(
        detail.map,
        [
          [-0.25, -0.06, 0.018],
          [-0.1, 0.09, 0.018],
          [0.11, -0.04, 0.018],
          [0.25, 0.14, 0.018],
        ],
        "#168094",
        0.012,
      );
      hands[0].set(-0.37, 0.3, 0.47);
      hands[1].set(0.37, 0.44, 0.51);
      break;
    }
    case "product": {
      tools.position.y = 0.31;
      tools.rotation.y = -0.15;
      line(
        tools,
        [
          [-0.21, 0.16, 0],
          [-0.22, -0.15, 0.02],
          [0, -0.19, 0.02],
          [0.22, -0.15, 0.02],
          [0.21, 0.16, 0],
        ],
        palette.ink,
        0.044,
      );
      box(tools, 0.25, 0.2, 0.11, palette.ink, 0, -0.02, 0.05, 0.03);
      box(tools, 0.13, 0.1, 0.025, c, 0, -0.02, 0.12, 0.014);
      detail.buckle = box(tools, 0.16, 0.09, 0.055, c, 0.28, 0.13, 0.02, 0.01);
      detail.strap = line(
        tools,
        [
          [0.19, 0.08, 0],
          [0.39, 0.1, 0],
          [0.39, -0.27, 0.02],
          [0.24, -0.25, 0.01],
        ],
        palette.strap,
        0.023,
      );
      hands[0].set(-0.23, 0.26, 0.49);
      hands[1].set(0.34, 0.41, 0.46);
      break;
    }
  }
  if(station.key === "media") {
    detail.flash = group(tools,-.15,.21,.16);
    const spark = new T.Mesh(new T.PlaneGeometry(.15,.15),new T.MeshBasicMaterial({color:"#FFF4C8",transparent:true,opacity:.8,depthWrite:false}));
    spark.rotation.z=Math.PI/4; detail.flash.add(spark);detail.flash.visible=false;
  }
  if(station.key === "business") {
    detail.coins=group(bodyRig,.38,.45,.42);
    for(let j=0;j<3;j++) {
      const g=group(detail.coins,j*.035,0,j*.02);accessories.push(g);
      const coin=cyl(g,.065,.024,"#E9BE66",0,0,0);coin.rotation.x=Math.PI/2;
      const edge=new T.Mesh(new T.TorusGeometry(.051,.006,5,20),material("#997334",.3,.5)); edge.position.z=.014;g.add(edge);
    }
    detail.receipt=group(tools,-.13,.21,.04);
    box(detail.receipt,.18,.21,.014,palette.paper,0,0,0,.005);
    for(let j=0;j<3;j++) box(detail.receipt,.11,.009,.012,"#8F7B67",0,.06-j*.045,.012,.002);
  }
  if(station.key === "architecture") {
    detail.model=group(tools,.02,.03,.075);
    for(let j=0;j<3;j++) {
      box(detail.model,.10,.12+j*.035,.08,"#C9AD82",-.15+j*.13,.07+j*.017,.03,.006);
      box(detail.model,.055,.014,.015,"#F6E8CA",-.15+j*.13,.07,.08,.003);
    }
  }
  if(station.key === "health") {
    detail.clip=group(tools,.03,.21,.1);
    line(detail.clip,[[-.065,0,0],[-.02,-.045,0],[.07,.07,0]],"#1F7667",.015);
  }
  if(station.key === "science") {
    detail.scan=box(tools,.012,.29,.01,"#D6B56A",-.25,.04,.09,.003);
  }
  // Short, block-like hands hold the prop against the chest. Preserve each contact
  // in tool-local space when bringing the original occupational props inward.
  const previous = tools.position.clone();
  const compact = [
    "software",
    "architecture",
    "science",
    "product",
    "media",
  ].includes(station.key)
    ? 0.83
    : 1;
  tools.scale.multiplyScalar(compact);
  tools.position.x =
    { media: 0.025, health: -0.1, business: 0.08, law: -0.16, education: 0.05 }[
      station.key
    ] || 0;
  tools.position.y = station.key === "media" ? 0.44 : 0.39;
  tools.position.z = 0.36;
  tools.rotation.y = 0;
  for (const hand of hands)
    hand.sub(previous).multiplyScalar(compact).add(tools.position);
  if (station.key === "law") {
    detail.balance.position.set(0.43, 0.44, 0.31);
    detail.balance.scale.setScalar(0.82);
    hands[1].set(0.43, 0.45, 0.31);
  }
  const restTools = {
    position: tools.position.clone(),
    rotation: tools.rotation.clone(),
  };
  const arms = [];
  for (let i = 0; i < 2; i++) {
    const shoulder = new T.Vector3(i ? 0.42 : -0.42, 0.56, 0.09),
      elbow = new T.Vector3(i ? 0.45 : -0.45, 0.49, 0.24);
    const upper = limb(handRig, shoulder, elbow, 0.071),
      lower = limb(handRig, elbow, hands[i], 0.065);
    upper.material = material(cloth);
    const palm = box(
      handRig,
      0.14,
      0.135,
      0.13,
      palette.enamel,
      ...hands[i].toArray(),
      0.035,
    );
    const thumb = box(
      palm,
      0.05,
      0.065,
      0.06,
      palette.enamel,
      i ? -0.05 : 0.05,
      -0.025,
      0.035,
      0.02,
    );
    arms.push({ shoulder, elbow, upper, lower, palm, rest: hands[i].clone() });
  }
  function updateLimb(mesh, a, b) {
    const delta = new T.Vector3().subVectors(b, a);
    const length = mesh.geometry.parameters.height;
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      delta.clone().normalize(),
    );
    mesh.scale.y = delta.length() / length;
  }
  function pose(progress = 0, weight = 0) {
    const p=T.MathUtils.clamp(progress,0,1),
      raise=smooth(.04,.25,p), settle=1-smooth(.76,1,p), hold=raise*settle*weight,
      work=smooth(.27,.38,p)*(1-smooth(.66,.78,p))*weight,
      bounce=Math.sin(p*Math.PI*2)*Math.sin(p*Math.PI)*weight;
    tools.position.copy(restTools.position); tools.rotation.copy(restTools.rotation);
    bodyRig.rotation.set(0,0,0); bodyRig.position.y=.014*bounce;
    bodyRig.scale.set(1+.012*bounce,1-.02*bounce,1);
    feet.forEach((foot,j)=> {foot.position.y=Math.max(0,bounce*(j%2?1:-1))*.018;foot.rotation.x=bounce*.03;});
    let lift=0;
    if(station.key === "media") {
      lift=.33*hold; tools.position.y+=lift;
      tools.rotation.x=-.055*hold;
      bodyRig.rotation.x=-.035*hold;
      detail.flash.visible=p>.49&&p<.525&&weight>.4;
      detail.strap.rotation.z=Math.sin((p-.73)*23)*.18*smooth(.72,.8,p)*settle*weight;
    }
    if(station.key === "health") {
      detail.cards.position.y=.15-.12*hold;
      accessories.forEach((card,i)=> {card.position.x=(i-1)*.035*(1-hold);card.rotation.z=.04*Math.sin(p*13+i)*work;});
      detail.clip.scale.setScalar(Math.max(.001,smooth(.5,.63,p)*settle*weight));
      bodyRig.rotation.x=-.075*Math.sin(p*Math.PI)*weight;
      tools.position.y+=.055*hold;
    }
    if(station.key === "software") {
      detail.laptop.rotation.x=-.20*hold;
      accessories.forEach((line,j)=> { line.scale.x=1-.85*work*(1-smooth(.3+j*.055,.36+j*.055,p)); });
      detail.cursor.visible=weight<.1 || Math.sin(p*50)>0;
      bodyRig.rotation.x=.05*work;
    }
    if(station.key === "architecture") {
      tools.rotation.x=-.3-.18*hold;
      tools.scale.x=.83*(1+.13*hold);
      detail.model.scale.y=Math.max(.001,smooth(.35,.58,p)*settle*weight);
      detail.model.position.y=.03+.05*work;
    }
    if(station.key === "business") {
      bodyRig.rotation.z=-.028*hold;
      detail.strip.position.y=.27-.23*hold;detail.strip.position.x=.12-.1*hold;
      detail.receipt.position.y=.21+.16*smooth(.57,.73,p)*settle*weight;
      accessories.forEach((coin,j)=> {
        const phase=T.MathUtils.clamp((p-.25-j*.11)/.32,0,1);
        coin.position.y=.04*j+Math.sin(phase*Math.PI)*.23*weight;
        coin.rotation.y=Math.sin(phase*Math.PI)*1.5*weight;
      });
    }
    if(station.key === "law") {
      detail.cover.rotation.y=-1.05*hold;
      detail.tab.position.y=.22+.055*work;
      detail.balanceBeam.rotation.z=Math.sin(p*18)*.19*(1-smooth(.5,.8,p))*raise*weight;
      bodyRig.rotation.x=-.035*work;
    }
    if(station.key === "education") {
      detail.board.rotation.y=-.38*(1-hold);
      detail.underline.scale.x=.25+.75*smooth(.4,.64,p)*settle*weight;
      detail.pointer.rotation.z=.5*hold+Math.sin(p*22)*.11*work;
      bodyRig.rotation.z=-.04*hold;
    }
    if(station.key === "science") {
      detail.map.position.set(.1*(1-hold),.05-.025*hold,.045+.05*work);
      detail.scan.position.x=-.25+.5*smooth(.32,.68,p)*hold;
      tools.rotation.y=.045*hold;
    }
    if(station.key === "product") {
      detail.buckle.position.x=.28-.1*hold;
      detail.buckle.rotation.z=Math.sin(p*30)*.14*work;
      tools.rotation.y=.22*smooth(.55,.72,p)*settle*weight;
      detail.strap.rotation.z=Math.sin((p-.69)*27)*.18*smooth(.68,.75,p)*settle*weight;
    }
    tools.updateMatrix();
    const restRotation=new T.Quaternion().setFromEuler(restTools.rotation);
    const currentRotation=new T.Quaternion().setFromEuler(tools.rotation);
    for(let j=0;j<arms.length;j++) {
      const arm=arms[j];
      const target=arm.rest.clone().sub(restTools.position).applyQuaternion(restRotation.clone().invert()).applyQuaternion(currentRotation).add(tools.position);
      if(station.key === "health" && j===1) target.y-=.09*hold;
      if(station.key === "business" && j===1) {target.y+=.055*work;target.x+=.05*work;}
      if(station.key === "product" && j===1) target.x-=.1*hold;
      if(station.key === "software") {
        target.y+=Math.max(0,Math.sin(p*70+j*Math.PI))*.055*work;
        target.x+=Math.sin(p*31+j)*.022*work;
        target.z+=.035*hold;
      }
      if(station.key === "education" && j===1) {target.y+=.13*hold;target.x-=.10*hold;}
      arm.palm.position.copy(target);
      const elbow=arm.elbow.clone();elbow.y+=lift*.42;
      updateLimb(arm.upper,arm.shoulder,elbow);updateLimb(arm.lower,elbow,target);
    }
  }
  function look(gaze = { x: 0, y: 0 }, blink = 1) {
    face.position.x = T.MathUtils.clamp(gaze.x, -1, 1) * 0.045;
    face.position.y = 0.79 + T.MathUtils.clamp(gaze.y, -1, 1) * 0.035;
    eyes.forEach((eye) => {
      eye.scale.y = blink;
    });
  }
  // Merge static pieces within each moving group by material; keep every animated contact editable.
  const moving = new Set([
    ...eyes,
    ...accessories,
    ...Object.values(detail),
    ...arms.flatMap((a) => [a.upper, a.lower, a.palm]),
  ]);
  function mergeStatic(parent) {
    for (const child of [...parent.children])
      if (child.isGroup) mergeStatic(child);
    const buckets = new Map();
    for (const child of parent.children) {
      if (
        !child.isMesh ||
        child.children.length ||
        moving.has(child) ||
        Array.isArray(child.material)
      )
        continue;
      const key = child.material.uuid;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(child);
    }
    for (const meshes of buckets.values()) {
      if (meshes.length < 2) continue;
      const clones = meshes.map((m) => {
          m.updateMatrix();
          return m.geometry.clone().applyMatrix4(m.matrix);
        }),
        geometry = mergeGeometries(clones, false);
      clones.forEach((g) => g.dispose());
      if (!geometry) continue;
      const merged = new T.Mesh(geometry, meshes[0].material);
      parent.add(merged);
      meshes.forEach((m) => parent.remove(m));
    }
  }
  mergeStatic(root);
  pose();
  return { root, pose, look, face, station, index };
}
