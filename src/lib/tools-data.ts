/** Every free simulator and tool, used by the home page and the /simulators hub. */
export const simulators = [
  {
    id: "echo",
    title: "Echo Simulator",
    tag: "New",
    text: "Move a probe on a 3D patient and get a realistic echo image: 16 views, colour and spectral Doppler, M-mode, measurements, 22 pathology cases, a quiz and a guided lesson.",
    href: "/echo-simulator",
    image: "/images/echo-sim-lab.jpg",
    points: ["16 TTE views", "Colour, PW, CW and tissue Doppler", "22 cases with quiz and report"],
  },
  {
    id: "tee",
    title: "TEE Simulator",
    tag: "New",
    text: "Pass a TEE probe down the oesophagus of a 3D patient: advance, turn, flex and rotate the multiplane to build 21 standard views, with colour, PW, CW and tissue Doppler, a bubble study and 17 cases.",
    href: "/tee-simulator",
    image: "/images/sim-tee.jpg",
    points: ["21 TEE views, 0–180° multiplane", "Colour, PW, CW and bubble study", "17 cases with quiz and report"],
  },
  {
    id: "ct",
    title: "CT Simulator",
    tag: "New",
    text: "Run a cardiac CT from start to finish: plan the scan, score calcium, time the contrast bolus, then read CT coronary angiography in MPR, curved MPR and 3D and write a CAD-RADS report.",
    href: "/ct-simulator",
    image: "/images/sim-ct.jpg",
    points: ["Calcium score and bolus tracking", "MPR, CPR, cross-section and 3D", "16 cases with CAD-RADS 2.0"],
  },
  {
    id: "ecg",
    title: "ECG Mastery",
    tag: "Simulator",
    text: "A 12-lead ECG simulator with 97 presets, a library of 111 topics, lead placement practice and a quiz.",
    href: "/ecg-mastery",
    image: "/images/sim-ecg.jpg",
    points: ["97 rhythm presets", "111-topic library", "Lead placement practice"],
  },
  {
    id: "cath",
    title: "Cath Lab",
    tag: "Simulator",
    text: "Virtual coronary angiography with a moving C-arm, 141 devices in procedure order and 29 step-by-step procedures.",
    href: "/cath-lab",
    image: "/images/sim-cath.jpg",
    points: ["3D angiography views", "141 devices", "29 procedures"],
  },
  {
    id: "calc",
    title: "Echo Calculators",
    tag: "Tool",
    text: "30 echo calculators graded against ASE/EACVI and ACC/AHA cut-offs, with formulas, reference ranges and a printable report.",
    href: "/echo-calculators",
    image: "/images/sim-calculators.jpg",
    points: ["30 graded calculators", "Shared patient BSA", "Copy or print a report"],
  },
  {
    id: "syntax",
    title: "RRP Cardio SYNTAX Score",
    tag: "Tool",
    text: "Tap the lesions on a coronary diagram and get the SYNTAX score I with a line-by-line breakdown, a draft angiogram report and a plain-language page for the patient.",
    href: "/syntax-score",
    image: "/images/sim-syntax.jpg",
    points: ["All 25 segments, right or left dominance", "Draft CAG report to edit and print", "Printable patient explanation"],
  },
] as const;

/**
 * Inside Your Heart: the animated patient guide to angiogram and angioplasty (prebuilt static app in
 * /public/inside-your-heart). Listed apart from the simulators, on /simulators and /cath-lab.
 */
export const insideYourHeart = {
  title: "Inside Your Heart",
  tag: "Patient guide",
  text: "An animated, step-by-step guide to coronary angiogram and angioplasty in plain language, with types of plaque, clot removal in a heart attack, recovery and common questions. Students can open the clinical notes at every step.",
  href: "/inside-your-heart/",
  image: "/images/sim-inside-your-heart.jpg",
  points: [
    "Angiogram and angioplasty, step by step",
    "Plaque types with IVUS views",
    "Printable patient summary",
    "Install on your phone or computer, works offline",
  ],
};

/** The two free interactive tools hosted under this site (prebuilt static apps in /public). */
export const ecgTool = {
  title: "ECG Mastery",
  text: "A 12-lead ECG simulator with 97 presets, a library of 111 topics, lead placement practice and a quiz.",
  href: "/ecg-mastery",
  launch: "/ecg-simulator/#machine",
};

export const cathLabTools = [
  {
    title: "Explore: virtual coronary angiography",
    text: "Rotate a 3D heart and coronary tree, move the C-arm and see how projection angles change what an angiogram shows. Includes a best-view finder and bypass grafts.",
    href: "/cath-sim/",
  },
  {
    title: "Cath lab equipment",
    text: "141 devices in procedure order, from access sheaths and wires to stents, EP catheters, valves and vessel devices, with overviews, uses and safety points.",
    href: "/cath-sim/equipment/",
  },
  {
    title: "Procedures",
    text: "29 cath lab and vascular procedures from indications and contraindications through puncture to closure, with equipment, formulas, complications and aftercare.",
    href: "/cath-sim/procedures/",
  },
];
