/** Every picture of the game, drawn for this project: one letter is one dot. */
export const colors: Readonly<Record<string, string>> = {
  K: "#000000",
  R: "#d8202c",
  r: "#8c1018",
  S: "#f8c898",
  B: "#1848c8",
  b: "#0c2470",
  N: "#404048",
  Y: "#f0b000",
  G: "#108030",
  g: "#0a5420",
  L: "#38b050",
  W: "#ffffff",
  w: "#d4e0ee",
  T: "#7a4a20",
  t: "#4c2c10",
  C: "#9098a4",
  c: "#5c6470",
  P: "#8040a0",
  p: "#50246c",
};

export type Picture = readonly string[];

const head = ["....RRRR....", "...RRRRRR...", "...rrrrrr..."];

const down: Picture = [
  ...head,
  "...SKSSKS...",
  "....SSSS....",
  "..BBBBBBBB..",
  ".BBBBBBBBBB.",
  "KBb.BBBB.bBK",
  "K.S.BBBB.S.K",
  "K...NNNN...K",
  "K..NN..NN..K",
  "...NN..NN...",
  "...KK..KK...",
  "...YY..YY...",
  "...YY..YY...",
  "...YY..YY...",
];

const slightlyRight: Picture = [
  ...head,
  "...SSSKSK...",
  "....SSSS....",
  "..BBBBBBB...",
  ".BBBBBBBBB..",
  "KBb.BBBBbBB.",
  "K.S.BBBB..SK",
  "K...NNNN...K",
  "....NNNNN..K",
  "....NN.NN...",
  "...KK.KK....",
  "...YY.YY....",
  "....YY.YY...",
  ".....YY.YY..",
];

const right: Picture = [
  ...head,
  "...SSSSKS...",
  "....SSSS....",
  "...BBBBBB...",
  "..BBBBBBBB..",
  ".KBb.BBBbBB.",
  "K.S.BBBB..SK",
  "K...NNNN...K",
  "K...NNNNN...",
  "....NN.NN...",
  "..YYKK.KK...",
  "...YYYYYYY..",
  ".....YYYYYY.",
  "........YYY.",
];

const across: Picture = [
  ...head,
  "...SSSSKS...",
  "....SSSS....",
  "....BBBB....",
  "...BBBBBB...",
  "...BbBBBB...",
  "..KBbBBBSK..",
  "..K.NNNN.K..",
  "..K.NNNN.K..",
  "..K.NNNN.K..",
  "..K.NN.NNK..",
  "....KK.KK..Y",
  ".YYYYYYYYYY.",
  "............",
];

const flying: Picture = [
  "S..RRRR...S.",
  "BB.RRRRR.BB.",
  ".BBrrrrrBB..",
  "..BSKSKSB...",
  "..BBSSSBB...",
  "...BBBBB....",
  "...BBBBB....",
  "...BBBBB....",
  "..NNNNNNN...",
  "..NN...NN...",
  "..KK...KK...",
  ".YYYY.YYYY..",
];

const crashed: Picture = [
  ".........Y..",
  "..RRRR...YY.",
  ".RRRRRR...Y.",
  ".rrrrrr...YY",
  ".SKSSKS....Y",
  "..SSSS......",
  "SBBBBBBS....",
  ".BBBBBBNNN..",
  "..BBBBNNNNKK",
  "wwwNNNNwwKKw",
  ".wwwwwwwwww.",
];

const eaten: Picture = [
  "...NN..NN...",
  "...NN..NN...",
  "...KK..KK...",
  "...YY..YY...",
  "...YY..YY...",
];

export const skier = {
  down,
  slightlyRight,
  right,
  across,
  flying,
  crashed,
  eaten,
} as const;

export const boarder: Picture = [
  "....PPPP....",
  "...PPPPPP...",
  "...SSSSKS...",
  "....SSSS....",
  "S.GGGGGG..S.",
  ".GGGGGGGGG..",
  "...GGGGG....",
  "...GGGGG....",
  "...pppppp...",
  "..pp...pp...",
  "..KK...KK...",
  "RRRRRRRRRRRR",
  ".rrrrrrrrrr.",
];

const tree: Picture = [
  ".......G.......",
  "......GGG......",
  "......LGg......",
  ".....WLGGg.....",
  "....WWGGGGg....",
  "....LLGGGgg....",
  "......GGG......",
  "....WWLGGGg....",
  "...WWWGGGGgg...",
  "..LLGGGGGGggg..",
  ".....GGGGg.....",
  "...WWWLGGGGg...",
  "..WWWGGGGGGgg..",
  ".LLGGGGGGGgggg.",
  "......TTt......",
  "......TTt......",
  "...wwwTTtwww...",
];

const bigTree: Picture = [
  ...tree.slice(0, 13).map((row) => `.${row}.`),
  "..LLGGGGGGGgggg..",
  "......GGGGg......",
  "...WWWWLGGGGGg...",
  "..WWWWGGGGGGGgg..",
  ".LWWGGGGGGGGGggg.",
  "LLGGGGGGGGGGggggg",
  ".......TTt.......",
  ".......TTt.......",
  ".......TTt.......",
  "...wwwwTTtwwww...",
];

const deadTree: Picture = [
  "......T......",
  "..T...T...T..",
  "...T..T..T...",
  "T...T.T.T....",
  ".T...TTT....T",
  "..TT..Tt..TT.",
  "....TTTtTT...",
  "......Tt.....",
  "..T...Tt.....",
  "...TT.Tt..T..",
  ".....TTtTT...",
  "......Tt.....",
  "......Tt.....",
  "......Tt.....",
  "...wwwTtwww..",
];

const rock: Picture = [
  "......CCCC......",
  "....CCWWCCCc....",
  "...CWWCCCCCcc...",
  "..CCCCCCcCCCcc..",
  ".CCCcCCCCccCccc.",
  ".CCCCccCCCCcccc.",
  "CCcCCCCCccccccc.",
  "wwcccccccccccwww",
];

const stump: Picture = [
  "..TTTTTT..",
  ".TSSSSSSt.",
  ".TSTTTSSt.",
  ".tTSSSSTt.",
  ".TTttTTtt.",
  ".TTTtTTtt.",
  "wTTTtTTttw",
  ".wwwwwwww.",
];

const bump: Picture = [
  "......wwwwwww.......",
  "...www.......www....",
  ".ww.............ww..",
  "w.................ww",
];

const ramp: Picture = [
  "..RRRRRRRRRRRRRRRR..",
  "..WWWWWWWWWWWWWWWW..",
  "..RRRRRRRRRRRRRRRR..",
  ".CCCCCCCCCCCCCCCCCC.",
  ".CCCCCCCCCCCCCCCCCC.",
  "cccccccccccccccccccc",
  "cccccccccccccccccccc",
];

export const obstacles = {
  tree,
  bigTree,
  deadTree,
  rock,
  stump,
  bump,
  ramp,
} as const;

const face: Picture = [
  "......CCCCCC......",
  "....CCCCCCCCCC....",
  "...CCCCCCCCCCCC...",
  "...CCRKCCCCRKCC...",
  "...CCKKCCCCKKCC...",
  "...CCCCCCCCCCCC...",
];
const legs: Picture = [
  "....CCCCCCCCCC....",
  "....CCCcCCcCCC....",
  "....CCCCCCCCCC....",
  "....CCCCccCCCC....",
];

const running: Picture = [
  ...face,
  "...CCKWKWKWKKCC...",
  "...CCKKKKKKKKCC...",
  "CC.CCKWKWKWKKCC.CC",
  "CCCCCCCCCCCCCCCCCC",
  ".CCCCCcCCCCcCCCCC.",
  "...CCCCCCCCCCCC...",
  ...legs,
  "...CCCC....CCC....",
  "...CCC.....CCC....",
  "..cccc............",
];

const runningOther: Picture = [
  "CC..............CC",
  "CCC...CCCCCC...CCC",
  ".CC.CCCCCCCCCC.CC.",
  ".CCCCCCCCCCCCCCCC.",
  ...face.slice(3).map((row) => row.replaceAll("...", ".CC")),
  "..CCCKWKWKWKKCCC..",
  "...CCKKKKKKKKCC...",
  "...CCKWKWKWKKCC...",
  "...CCCCCCCCCCCC...",
  "...CCCcCCCCcCCC...",
  ...legs,
  "....CCC....CCCC...",
  "....CCC.....CCC...",
  "............cccc..",
];

const chewing: Picture = [
  ...face,
  "...CCCCCCCCCCCC...",
  "...CCKKKKKKKKCC...",
  "...CCCCCCCCCCCC...",
  "..CCCCCCCCCCCCCC..",
  ".CCCCCcCCCCcCCCCC.",
  "..CCCCCCCCCCCCCC..",
  ...legs,
  "...CCCC....CCCC...",
  "...CCCC....CCCC...",
  "..ccccc....ccccc..",
];

export const monster = { running, runningOther, chewing } as const;
