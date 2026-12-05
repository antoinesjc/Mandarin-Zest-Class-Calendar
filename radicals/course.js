/* Mandarin Zest · Radicals course: the content. One object per radical, in course order.
   The lesson player (index.html) builds every lesson from this file, so adding a radical = adding an object.
   Later the same data can be loaded by the Calligraphy School in the app.

   Fields
     id        url name (#/tu)
     char      the radical;  name: English name;  py: pinyin;  kangxi: Kangxi radical number;  strokes
     forms     other shapes it takes inside characters: [shape, where, name (zh), name pinyin, note]
     origin    { steps: [[label, svg-path-or-char], …], text: [paragraphs] }
     themes    what the radical points to: [title, [characters]]
     chars     example characters: [simplified, traditional or "", pinyin, meaning]
     spot      { yes: [characters that contain it], no: [look-alikes that don't] }
     quiz      [question, [options], index of the right one, explanation]
*/
var COURSE = {
  title: "The radicals that unlock Chinese",
  radicals: [
    {
      id: "tu", char: "土", name: "earth", py: "tǔ", kangxi: 32, strokes: 3,
      colour: "#9a5b2e",
      forms: [
        ["土", "on its own, at the bottom or on top", "土字底", "tǔ zì dǐ", "Three strokes: short horizontal, vertical, long horizontal. 坐, 基, 墨"],
        ["土", "on the left side", "提土旁", "tí tǔ páng", "It gets narrower, and the last stroke rises to the right (a 提 tí) so it makes room for the other part. 地, 城, 坡"]
      ],
      origin: {
        // oracle bone (a mound of earth on the ground) → seal script → today
        steps: [
          ["Oracle bones", "oracle"],
          ["Seal script", "seal"],
          ["Today", "土"]
        ],
        text: [
          "Originally 土 was a drawing of a <b>mound of earth</b> standing on the ground.",
          "Over time the mound became narrower and pointed at both ends, and its broad middle turned into the short horizontal stroke you write today."
        ]
      },
      themes: [
        ["Land and geography", ["地", "坡", "城"]],
        ["Soil and farming", ["培", "堆", "坑"]],
        ["Construction and buildings", ["墙", "塔", "基"]],
        ["Things made of earth", ["墨", "尘", "块"]]
      ],
      chars: [
        ["地", "", "dì", "ground, land"],
        ["场", "場", "chǎng", "place, venue"],
        ["城", "", "chéng", "city, town"],
        ["堆", "", "duī", "pile, heap"],
        ["坑", "", "kēng", "pit, hole"],
        ["坡", "", "pō", "slope"]
      ],
      extra: [
        ["坐", "", "zuò", "to sit", "Two people (人人) sitting on the ground (土)."],
        ["墨", "", "mò", "ink", "Black (黑) + earth (土): ink was made from soot pressed into a block."],
        ["尘", "塵", "chén", "dust", "Small (小) + earth (土): tiny bits of earth."]
      ],
      spot: { yes: ["地", "城", "坡", "坑", "堆", "坐"], no: ["他", "池", "扬", "被", "汤", "也"],
        tip: "Careful with 扬 and 汤: they look like 场, but their left part is a hand (扌) or water (氵), not earth." },
      quiz: [
        ["What did 土 originally represent?", ["A mound of earth on the ground", "A tree", "A person standing", "A field seen from above"], 0,
          "Oracle-bone 土 is a mound of earth sitting on a line of ground."],
        ["When 土 is on the left side, like in 地, what changes?", ["Its last stroke rises to the right", "It loses a stroke", "It turns upside down", "Nothing changes"], 0,
          "On the left it's called 提土旁 (tí tǔ páng): it gets narrower and the bottom stroke rises (提) toward the other part."],
        ["Which character means \"slope\"?", ["坡", "坑", "城", "堆"], 0, "坡 pō: earth (土) gives the meaning, 皮 (pí) gives the sound. Ground going up or down."],
        ["Which of these does NOT contain 土?", ["扬", "场", "城", "坐"], 0, "扬 has the hand radical 扌 on the left. 场, 城 and 坐 all contain 土."],
        ["How do you say 城?", ["chéng", "chén", "zhèng", "chǎng"], 0, "城 chéng, as in 城市 chéngshì, city."]
      ]
    }
    // next radicals go here
  ]
};
