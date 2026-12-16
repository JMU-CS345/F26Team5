// The three overworlds, one before each dungeon: the round clearings the player walks between the
// dungeons in. Each is the same every run (only the dungeons are random). The first is where the
// run starts; the player comes into the next one through the boss room's door of the dungeon
// before it, standing on its @. From an overworld the player walks into its dungeon or into a
// house, and the camera follows them across it (see camera.js).
//
// Legend
//   #  forest (wall). The clearing is drawn as a circle with # all around it.
//   .  grass     x  a tree or rock (an obstacle)     @  where the player starts (exactly one)
//   *  the waypoint (one): the interact key next to it travels to any unlocked region
//   D  a dungeon entrance. Each touching group of D is one entrance; walking onto it goes in.
//   S  the Skull Domain's entrance (skull-domain.js); walking onto it goes in.
//   T  the Chaos Spire's entrance (chaos-spire.js); sealed until the Archmage is dead.
//   h  the roof and walls of a house (solid)
//   1-9  a house's door. Two side by side, in the house's bottom row. The digit says which house
//      in the houses list below it opens, so the digit has to match that house's id.
//   The tile just south of every entrance and house door must be grass: that is where the player
//   stands when they come back out.
// theme ("meadow", "autumn" or "ashen") picks the colors the view draws the overworld in.
// Every row must be the same length, the outer ring must be all #, and the grass must be in one
// piece. validateOverworldTemplate() checks all of it, and the specs run it.
//
// npcs: { name, col, row, dialogue } stands on grass at that tile, and talks when the player
// presses E or F next to it. Houses have their own npcs, with col and row inside the house.
// NPCs are solid, so keep them off and away from doors, entrances and the start, and out of
// one-tile-wide ways through; validation reports one that would block the player.
// dialogue is a list of pages, or { first: [pages], repeat: [pages] } to say something else
// once the player has heard the first pages this run. A page is a string, or a page with
// choices (see dialogue.js):
//   { id: "ask", text: "Need anything?", choices: [
//       { label: "Show me your wares", action: "shop" },   // opens the shop (merchants only)
//       { label: "Tell me about the cave", goto: "cave" }, // jumps to the page with id "cave"
//       { label: "Goodbye", action: "end" } ] }            // closes the dialogue
// Keep a page to about three lines; the box grows for longer ones. Art: see view/npc-art.js.
// A house's shopkeeper is an NPC with its own shop: { stock } (see shop.js): talking to them opens it.

// Story topics: a menu page (id "ask") and the pages its choices go to. NPCs that use them say a
// greeting first, then the menu; on later talks this run they go straight to the menu.
const STORY_BACK = [
  { label: "Ask something else", goto: "ask" },
  { label: "Goodbye", action: "end" }
];
const STORY_WANDERER_TOPICS = [
  {
    id: "ask",
    text: "Most folk left when monsters started crawling out of the cellars. What do you want to know?",
    choices: [
      { label: "What happened here?", goto: "what" },
      { label: "Who is Aldric?", goto: "aldric" },
      { label: "Any advice?", goto: "advice" },
      { label: "Goodbye", action: "end" }
    ]
  },
  {
    id: "what",
    text: "A year ago the ground started to hum. Then the cellars filled with jelly and bones. Then the glow started up on the peak.",
    choices: STORY_BACK
  },
  {
    id: "aldric",
    text: "The old Mage's last apprentice. Brightest kid this valley ever had. He went up the peak after his sister died and never came down.",
    choices: STORY_BACK
  },
  {
    id: "advice",
    text: "Monsters hit harder than they look, so keep moving. And talk to people. Everyone here knows a piece of it.",
    choices: STORY_BACK
  }
];
const STORY_MAGE_TOPICS = [
  {
    id: "ask",
    text: "What would you like to know?",
    choices: [
      { label: "Who is Aldric?", goto: "aldric" },
      { label: "What are the dungeons?", goto: "seals" },
      { label: "Why send me?", goto: "why" },
      { label: "Goodbye", action: "end" }
    ]
  },
  {
    id: "aldric",
    text: "My last student. Fire came to him like breathing. When his sister Maren fell ill, he swore no spell would be beyond him."
  },
  {
    id: "aldric-end",
    text: "She died anyway. He climbed the peak with every book I owned on death. The glow you see at night is him, still trying.",
    choices: STORY_BACK
  },
  {
    id: "seals",
    text: "I sealed him in behind three wards: the cellars, the crypt and the vault. Every monster down there is one of his spells leaking through."
  },
  {
    id: "seals-end",
    text: "Break all three and you will reach him. Fire, ice or lightning, a steady hand beats a strong spell.",
    choices: STORY_BACK
  },
  {
    id: "why",
    text: "Because I am too old, and because I could not do it myself. He was like a son to me. You walked in asking. That is enough.",
    choices: STORY_BACK
  }
];
const STORY_ELDER_TOPICS = [
  {
    id: "ask",
    text: "Ask, and I will answer what I can.",
    choices: [
      { label: "Tell me about Thornvale", goto: "village" },
      { label: "Tell me about the dungeons", goto: "dungeons" },
      { label: "Any advice for the road?", goto: "advice" },
      { label: "Goodbye", action: "end" }
    ]
  },
  {
    id: "village",
    text: "Thornvale was a mage town once. Students came from three valleys to learn from the old Mage. Now it is three families and a trader.",
    choices: STORY_BACK
  },
  {
    id: "dungeons",
    text: "The cellars were dug for wine. The crypt holds our dead. The vault Aldric built himself, with the Smith's iron. Each is worse than the last.",
    choices: STORY_BACK
  },
  {
    id: "advice",
    text: "Keep your distance from skeletons and watch for swift bats. And when you meet the boy, remember he was one of us.",
    choices: STORY_BACK
  }
];
const STORY_HERMIT_TOPICS = [
  {
    id: "ask",
    text: "I have lived on this peak since before the glow. Ask.",
    choices: [
      { label: "What is in the vault?", goto: "vault" },
      { label: "How do I beat Aldric?", goto: "beat" },
      { label: "What is he trying to do?", goto: "goal" },
      { label: "Goodbye", action: "end" }
    ]
  },
  {
    id: "vault",
    text: "Heat, and turrets in every wall. At the bottom waits one of his Demon Knights, angrier than the last. Ice cools it. Fire only feeds it.",
    choices: STORY_BACK
  },
  {
    id: "beat",
    text: "His ice is the coldest in the world, so do not answer it with more. Lightning gets through. He never could ground himself.",
    choices: STORY_BACK
  },
  {
    id: "goal",
    text: "He is not trying to rule anything. He is trying to open a door that only opens one way. If he does, I do not think it closes again.",
    choices: STORY_BACK
  }
];

const OVERWORLD_TEMPLATES = Object.freeze([
  {
    name: "first-meadow",
    theme: "meadow",
    rows: [
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "###########################################..............###########################################",
      "#######################################......................#######################################",
      "###################################..........xxxxxxxxxx..........###################################",
      "#################################............xxxxxxxxxx............#################################",
      "###############################..............xxxxxxxxxx..............###############################",
      "#############################................xxxxxxxxxx......xx........#############################",
      "###########################..................xxxxDDxxxx......xx..........###########################",
      "#########################....................xxxxDDxxxx....................#########################",
      "########################....................................................########################",
      "#######################...................................x..................#######################",
      "#####################..........................................xxx.............#####################",
      "####################.....................x.....................xxx....x...x.....####################",
      "###################.............xxx..............................................###################",
      "##################...........xx.xxx.......................xx.........xx...........##################",
      "#################............xx.........xxx...............xx.....xx..xx............#################",
      "################........................xxx...............xx.....xx..xx.............################",
      "################......x...x...xx........xxx......................xx.................################",
      "###############...............xx.....xx.......................................xxx....###############",
      "##############................xx.....xx.........................x.............xxx.....##############",
      "#############..........x..xxx...........xxx............................................#############",
      "#############.............xxx...........xxx........................xxx...x.............#############",
      "############......................x......................x.........xxx.......xxx........############",
      "############..............................xxxx.....................xxx.......xxx........############",
      "###########......x..xx....xx.........xx...xxxx...............................xxx.x.......###########",
      "###########.........xx.xx.xx.........xx.................hhhhhhh..........................###########",
      "##########.............xx.xx..............xx............hhhhhhh.............x.............##########",
      "##########.....xxxx.................x.....xx............hhhhhhh...........................##########",
      "#########......xxxx.xxx................xx.xx............hhhhhhh.....x...........xxx........#########",
      "#########...........xxx............xx..xx.....xx........hh33hhh..........xxxx...xxx........#########",
      "########.....x......xxx............xx.........xx.....................x...xxxx...............########",
      "########.....................x.xx.......................................................x...########",
      "########....xx..........xxx....xx..x......x.........................x.......................########",
      "########....xx........x.xxx.................................................................########",
      "#######.....xx.xxx.............xxxx..................................xxx..xxx................#######",
      "#######........xxx.............xxxx..........xx......................xxx..xxx................#######",
      "#######........xxx...x..............xxxx.....xx......................xxx.....................#######",
      "#######....................xx.......xxxx.x...................................................#######",
      "######...................x.xx................................x........xx......................######",
      "######..........x..............................................xxx....xx..xxx...x.........x...######",
      "######.....xxx....xxx..xxxx.............x......................xxx....xx..xxx.................######",
      "######.....xxx....xxx..xxxx.........xxx........................xxx................x...........######",
      "######.....xxx....xxx...............xxx......xxx..............................................######",
      "######.......................................xxx...........................x..................######",
      "######...............xxx...........................................................x..........######",
      "######...............xxx......hhhhhhh..........................hhhhhhh.........xx......xx.....######",
      "######...............xxx......hhhhhhh..x....x..................hhhhhhh.........xx......xx.....######",
      "######.......xxx.x............hhhhhhh.......................x..hhhhhhh.................xx.....######",
      "######.......xxx...x..xx.x....hhhhhhh..........................hhhhhhh............x...........######",
      "######................xx......hh11hhh......TT............SS....hh22hhh........................######",
      "######............x........................TT............SS......................xx...........######",
      "######....x..............x.......................................................xx..xx.......######",
      "#######...........................................*..................................xx......#######",
      "#######......................................................................................#######",
      "#######.........x.xxx............................................................x...........#######",
      "#######.....x.....xxx....................x........@..........................................#######",
      "########..........xxx....................................................xxx................########",
      "########...................xxx...xx........................xx............xxx................########",
      "########...x..........x....xxx...xx...xxxx.................xx..........x.xxx......x...xx....########",
      "########...................xxx...xx...xxxx....................................x.......xx....########",
      "#########.......x..xxx....................................x.............xxx......xxx..xx...#########",
      "#########..........xxx..................................................xxx......xxx.......#########",
      "##########...............xxx.......xxx.............xx...x.........xxxx....................##########",
      "##########.............x.xxx.......xxx.............xx.............xxxx............xxx.....##########",
      "###########..................x........................x........................x..xxx....###########",
      "###########.................................xxx...............x.....x.............xxx....###########",
      "############........xx........xx............xxx......xxxx..xx...............xx..........############",
      "############.....xx.xx........xx.......xx.........xx.xxxx..xx...............xx....x.....############",
      "#############....xx.xx..............x..xx.........xx...........xxx...xxx...............#############",
      "#############....xx.....xx.x...........xx..............x.......xxx...xxx..xxx..........#############",
      "##############..........xx...........................................xxx..xxx.........##############",
      "###############..................xx..............x...xxx..................xxx........###############",
      "################.....xxxx........xx.xx...............xxx...........xxx..............################",
      "################.....xxxx...xxx.....xx............x...........x....xxx..............################",
      "#################...........xxx...........xxx.......xxx............xxx.............#################",
      "##################..........xxx...........xxx.......xxx................xxx........##################",
      "###################..............................xx....................xxx.......###################",
      "####################.....................xxx.....xx..xxx........................####################",
      "#####################..........xxxx......xxx.....xx..xxx..........x............#####################",
      "#######################........xxxx..........................................#######################",
      "########################...................................xxx....xxx.......########################",
      "#########################...................xxx............xxx....xxx......#########################",
      "###########################.................xxx.......xx...xxx...........###########################",
      "#############################...............xxx.xx....xx...............#############################",
      "###############################.................xx...................###############################",
      "#################################..................................#################################",
      "###################################..............................###################################",
      "#######################################......................#######################################",
      "###########################################..............###########################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################"
    ],
    npcs: [
      { name: "Mentor", col: 54, row: 60,
        dialogue: {
          first: [
            "So the old Mage took another apprentice. The last one was Aldric. You will hear that name a lot.",
            "Gold you earn in a fight is yours to keep, even if the fight ends badly. Spend it with me and come back stronger."
          ],
          repeat: [
            "Back again. Let us see what you have learned."
          ]
        },
        trainer: true },
      { name: "Wanderer", col: 46, row: 58,
        dialogue: {
          first: [
            "Welcome to Thornvale, traveler. Or what is left of it.",
            ...STORY_WANDERER_TOPICS
          ],
          repeat: STORY_WANDERER_TOPICS
        } },
      { name: "Gardener", col: 38, row: 58,
        dialogue: {
          first: [
            "These trees take forever to grow. Maren planted half of them, before the fever.",
            "Her brother used to sit under that one and read. Funny how quiet it is now."
          ],
          repeat: [
            "If you see Aldric up there... no, never mind. Mind the bats."
          ]
        } },
      { name: "Scout", col: 52, row: 22,
        dialogue: {
          first: [
            "I have watched that cave all week. Strange noises come out of it at night.",
            {
              id: "ask",
              text: "My brother Bram went ahead to the peak to fight whatever is up there. If you get that far, will you look for him?",
              choices: [
                { label: "I will find him.", goto: "yes" },
                { label: "Why did he go alone?", goto: "why" }
              ]
            },
            {
              id: "why",
              text: "He wanted to be a hero. He was always the brave one, and I was the one who watched.",
              choices: [
                { label: "I will find him.", goto: "yes" }
              ]
            },
            {
              id: "yes",
              text: "Thank you. Red scarf, talks too much. And shut the doors behind you only when a room is clear."
            }
          ],
          repeat: [
            "Any sign of Bram? Red scarf, talks too much. He has to be up on the peak somewhere."
          ]
        } }
    ],
    houses: [
      {
        id: "1",
        name: "Mage's Cottage",
        rows: [
          "##############",
          "#............#",
          "#.xxx....xx..#",
          "#............#",
          "#............#",
          "#....xx......#",
          "#............#",
          "#............#",
          "#............#",
          "######++######"
        ],
        npcs: [
          { name: "Mage", col: 8, row: 4,
            dialogue: {
              first: [
                "Another apprentice. Sit, sit. Mind the books, some of them bite.",
                ...STORY_MAGE_TOPICS
              ],
              repeat: STORY_MAGE_TOPICS
            } }
        ]
      },
      {
        id: "2",
        name: "Trader's Shop",
        rows: [
          "################",
          "#..............#",
          "#.xxxxxxxxxx...#",
          "#..............#",
          "#..............#",
          "#..............#",
          "#..xx....xx....#",
          "#..............#",
          "#..............#",
          "#######++#######"
        ],
        npcs: [
          { name: "Trader", col: 6, row: 3,
            dialogue: {
              first: [
                "Welcome! Potions and old relics, all fairly priced.",
                "Gold only. The monsters carry plenty, and I have stopped asking where they get it."
              ],
              repeat: [
                "Back for more? Have a look."
              ]
            },
            shop: {
              stock: [
                { item: "HealthPotion", quantity: 5 },
                { item: "NormalPotion", quantity: 5 },
                { item: "RelicTrowel" },
                { item: "RelicBrush" },
                { item: "RelicLantern" }
              ]
            } },
          { name: "Customer", col: 11, row: 7,
            dialogue: [
              "I have been waiting here all morning.",
              "The trader says the shipments get stuck near the cave."
            ] }
        ]
      },
      {
        id: "3",
        name: "Elder's Hut",
        rows: [
          "############",
          "#..........#",
          "#.xx....xx.#",
          "#..........#",
          "#..........#",
          "#..........#",
          "#..........#",
          "#..........#",
          "#####++#####"
        ],
        npcs: [
          { name: "Elder", col: 5, row: 3,
            dialogue: {
              first: [
                "Greetings, traveler. I have outlived everyone else who could tell you this story, so it falls to me.",
                ...STORY_ELDER_TOPICS
              ],
              repeat: STORY_ELDER_TOPICS
            } }
        ]
      }
    ]
  },
{
    name: "autumn-hollow",
    theme: "autumn",
    rows: [
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "###########################################..............###########################################",
      "#######################################......................#######################################",
      "###################################..............................###################################",
      "#################################..................x...............#################################",
      "###############################.......................x..x...........###############################",
      "#############################..........................................#############################",
      "###########################............x.....xxx........x........x.......###########################",
      "#########################....................xxx..........xxxx.............#########################",
      "########################.....................xxx...xx.....xxxx..............########################",
      "#######################........xx.....x............xx........................#######################",
      "#####################..........xx.xx.........x..xx................xxxxxxxxxx...#####################",
      "####################..............xx............xx............xx..xxxxxxxxxx....####################",
      "###################...............xx....xxx.....xx.......xx...xx..xxxxxxxxxx.....###################",
      "##################......................xxx..............xx.......xxxxxxxxxx......##################",
      "#################......x................xxx.......................xxxxDDxxxx.......#################",
      "################...................xxx..............x.............xxxxDDxxxx........################",
      "################...................xxx....x..xx.....................................################",
      "###############......x.......................xx......................................###############",
      "##############....x..........................xx.........x..xx.........................##############",
      "#############.........x.........x...xx.....................xx..................x.......#############",
      "#############.......................xx.....................xx..x.......................#############",
      "############...........................................xxx..............................############",
      "############..........xxxx...x................xx.....x.xxx....................xxxx......############",
      "###########...........xxxx....................xx.......xxx....................xxxx.......###########",
      "###########.......xx..........................xx.........................................###########",
      "##########........xx....................................xxxx..............................##########",
      "##########........xx.......................x............xxxx.....x.......xxxx......x......##########",
      "#########...xx..x........................................................xxxx..............#########",
      "#########...xx..................xxx.....x..................................................#########",
      "########........................xxx.......x........................xx.......................########",
      "########......................x.xxx.................hhhhhhh....xx..xx..................x....########",
      "########....x....xxx...........................xx...hhhhhhh....xx.........xx................########",
      "########.........xxx......xx...xx..........xxx.xx...hhhhhhh...............xx..x.............########",
      "#######..........xxx..xx..xx...xx..........xxx......hhhhhhh..................................#######",
      "#######...............xx.......xx..........xxx......hh11hhh..................................#######",
      "#######..................................................................xxx.xx..x...........#######",
      "#######........................x......x..................................xxx.xx.......xx.....#######",
      "######.....xx.........................................................................xx......######",
      "######.....xx........x...........xxxx....xxxx.........................................xx......######",
      "######......................xxx..xxxx....xxxx.................................................######",
      "######......................xxx...............................................xx...x..........######",
      "######.....x......x......................................xxxx.................xx..............######",
      "######.......................xxxx...........x......xx....xxxx.................xx..............######",
      "######.........xx...xxx......xxxx..................xx....................xx...................######",
      "######.........xx...xxx........................xxx............xx.xx......xx............xxxx...######",
      "######.........xx..............................xxx............xx.xx....................xxxx...######",
      "######.............x..xxx...................x.................xx.........xx...................######",
      "######.........x......xxx...........xxxx.................................xx...................######",
      "######................xxx...........xxxx...........................xx....xx....xxx........x...######",
      "######........................xx...................................xx..........xxx............######",
      "######........................xx...............................................xxx............######",
      "#######.......................xx.........................................xx..................#######",
      "#######...............xx............xxx..................................xx........x.........#######",
      "#######.......*.......xx............xxx........................xxxx......xx..........xxx.....#######",
      "#######...............xx................................x......xxxx..................xxx.....#######",
      "########....................................................................................########",
      "########......@..........................................................xxx...xxxx.........########",
      "########.................................................................xxx...xxxx....x....########",
      "########................x....x..hhhhhhhh.........................xx.........................########",
      "#########.......................hhhhhhhh........xxx..............xx........................#########",
      "#########.......................hhhhhhhh........xxx.....x........xx............x...........#########",
      "##########......................hhhhhhhh........xxx.........................x.....xxxx....##########",
      "##########......................hhh22hhh....xx....................................xxxx....##########",
      "###########.................................xx....xxx.....x..............xx..............###########",
      "###########.............x.........................xxx....................xx..............###########",
      "############......................................xxx............xxx....................############",
      "############..............x.................................x....xxx....................############",
      "#############.........xxx...............xxx..xx..................xxx...................#############",
      "#############.........xxx...xxxx........xxx..xx..................................x.....#############",
      "##############..............xxxx........xxx......xxxx.................................##############",
      "###############..................................xxxx.xxx............................###############",
      "################......x..............xxxx.............xxx.............xxx.xx.x......################",
      "################.....................xxxx...........x.xxx.............xxx.xx........################",
      "#################...................................................x..............#################",
      "##################................................................................##################",
      "###################...........xx..........xxx....x.........xxx....xx.............###################",
      "####################..........xx..........xxx..............xxx.x..xx............####################",
      "#####################.....................xxx.......xxxx..........xx...........#####################",
      "#######################.............................xxxx..............x......#######################",
      "########################....................................................########################",
      "#########################....................x...........x.................#########################",
      "###########################...........................x..................###########################",
      "#############################..............................x...........#############################",
      "###############################......................................###############################",
      "#################################...........x......................#################################",
      "###################################..............................###################################",
      "#######################################......................#######################################",
      "###########################################..............###########################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################"
    ],
    npcs: [
      { name: "Mentor", col: 47, row: 47,
        dialogue: {
          first: [
            "You are still standing. Good. The road ahead gives no second chances.",
            "In the crypt you will see what Aldric has been doing with the dead. Do not let it shake you. Let me teach you what the fighting has not."
          ],
          repeat: [
            "Back again. Show me what the cellars taught you."
          ]
        },
        trainer: true },
      { name: "Harvester", col: 18, row: 60,
        dialogue: [
          "Back from the cellars? You do not look worse for wear.",
          "The crypt below the chapel is colder and deeper than the cellars. Mind the pits.",
          "The skeletons down there wear our grandparents' rings. Try not to look at their hands."
        ] },
      { name: "Herbalist", col: 50, row: 44,
        dialogue: [
          "Leaves turn early here. They say the crypt below the hill is why.",
          "Aldric came to me for herbs near the end. Nightshade and grave moss. I did not ask what for. I wish I had.",
          "Go and see the Healer down the path. She knew Maren best."
        ] },
      { name: "Pilgrim", col: 62, row: 30,
        dialogue: [
          "I walked all the way from the meadow to see that crypt.",
          "People say Aldric can bring back the dead. I lost my wife two winters ago.",
          "I know. Whatever is down there is not her. Bring a steady hand: turrets and bouncers wait below."
        ] }
    ],
    houses: [
      {
        id: "1",
        name: "Healer's Hut",
        rows: [
          "##############",
          "#............#",
          "#.xxx....xx..#",
          "#............#",
          "#............#",
          "#.....xx.....#",
          "#............#",
          "#............#",
          "#............#",
          "######++######"
        ],
        npcs: [
          { name: "Healer", col: 8, row: 4,
            dialogue: {
              first: [
                "You made it out of the cellars in one piece. Rest as long as you like.",
                {
                  id: "maren",
                  text: "So you are going after Aldric. Did the Mage tell you about Maren?",
                  choices: [
                    { label: "He said she died.", goto: "died" },
                    { label: "Who was she?", goto: "who" }
                  ]
                },
                {
                  id: "who",
                  text: "Aldric's little sister. She laughed at everything, even at the end. I nursed her through the fever."
                },
                {
                  id: "died",
                  text: "I tried everything I knew. Aldric never forgave me, or himself. He said magic that cannot save one girl is not worth having."
                },
                {
                  id: "last",
                  text: "If he is still in there somewhere, tell him Maren was not afraid. She told me so.",
                  choices: [
                    { label: "I will tell him.", action: "end" },
                    { label: "He might be too far gone.", goto: "gone" }
                  ]
                },
                {
                  id: "gone",
                  text: "Maybe. Then end it quickly. That is the kindest thing left. The kettle is always warm here."
                }
              ],
              repeat: [
                "The kettle is always warm. Rest, then go.",
                "And remember: Maren was not afraid."
              ]
            } }
        ]
      },
      {
        id: "2",
        name: "Smithy",
        rows: [
          "################",
          "#..............#",
          "#.xxxx.....xx..#",
          "#..............#",
          "#..............#",
          "#..............#",
          "#.xx...........#",
          "#..............#",
          "#..............#",
          "#######++#######"
        ],
        npcs: [
          { name: "Smith", col: 7, row: 4,
            dialogue: {
              first: [
                "Metal rings differently in the crypt. The air down there is damp.",
                "I forged the vault door for Aldric. Best iron I ever worked. He paid in gold that was still warm. I should have asked why.",
                "Whatever is on the rack today, you can have for the right gold."
              ],
              repeat: [
                "Rack is how you left it. Have a look."
              ]
            },
            shop: {
              stock: [
                { item: "DefaultSword", chance: 0.5 },
                { item: "IceSpike", chance: 0.6, affixed: true },
                { item: "BurnBall", chance: 0.6, affixed: true },
                { item: "BrainstormFist", chance: 0.6, affixed: true },
                { item: "Fireballer", chance: 0.6 },
                { item: "Freezer", chance: 0.6 },
                { item: "Dreamcatcher", chance: 0.6 },
                { item: "HealthPotion", quantity: 3 },
                { item: "NormalPotion", quantity: 3 }
              ]
            } },
          { name: "Apprentice", col: 12, row: 7,
            dialogue: {
              first: [
                "I only sweep. The smith says I will pick up the hammer when my arms are stronger.",
                "He hardly sleeps since the glow got bright. He just stands at the window and stares at the peak."
              ],
              repeat: [
                "Still sweeping."
              ]
            } }
        ]
      }
    ]
  },
{
    name: "ashen-peak",
    theme: "ashen",
    rows: [
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "###########################################..............###########################################",
      "######################################........................######################################",
      "###################################..............................###################################",
      "################################....................................################################",
      "##############################.......................xxx..............##############################",
      "############################.........................xxx..xx............############################",
      "##########################...................xxx.....xxx..xx..............##########################",
      "#########################....................xxx..........xx.xxx...........#########################",
      "#######################......................xxx.xxxx........xxx..xxx........#######################",
      "######################...........................xxxx.............xxx.xx......######################",
      "#####################...........xxx.......xxxx....................xxx.xx.......#####################",
      "####################............xxx.xx....xxxx........xxxx......................####################",
      "##################.....xx..x....xxx.xx................xxxx....xx..................##################",
      "#################......xx...........xx...........xxx..........xx....xx.............#################",
      "################.......xx........................xxx................xx..............################",
      "################.............................xxx....................xx..............################",
      "###############...xxxxxxxxxx..xxxx...........xxx....x...x...xx.........xx............###############",
      "##############....xxxxxxxxxx..xxxx..........................xx.xx......xx.............##############",
      "#############.....xxxxxxxxxx.........................xx........xx......................#############",
      "############......xxxxxxxxxx....xx.....xxxx..........xx.................................############",
      "############......xxxxDDxxxx....xx..xx.xxxx................xx..........xxxx.xxxx........############",
      "###########.......xxxxDDxxxx....xx..xx.................xxx.xx..........xxxx.xxxx.........###########",
      "##########..........................xx........xxxx.....xxx.xx....xxxx.....................##########",
      "##########....................................xxxx...............xxxx.xx..xx..............##########",
      "#########....................x..........................x.............xx..xx...............#########",
      "#########.......................xxxx......x...........................xx...................#########",
      "########........................xxxx........................hhhhhhh..................xxx....########",
      "########......xx............................................hhhhhhh...xx.............xxx....########",
      "#######.......xx...............xxx..........................hhhhhhh...xx...........x.........#######",
      "#######.......xx...............xxx..........................hhhhhhh........x.................#######",
      "#######........................xxx............xx............hh11hhh..................xxxx....#######",
      "######........................................xx.....................................xxxx.....######",
      "######...........................xxxx.....x...xx..xxxx........................................######",
      "######...........................xxxx.............xxxx..........................xxx.xx........######",
      "#####......................xxxx...............................................x.xxx.xx.........#####",
      "#####......................xxxx.........................................xx......xxx.xx..xxxx...#####",
      "#####........................................xxx.....x..................xx..............xxxx...#####",
      "#####...x.....x....................x..xxx.xx.xxx.........x.......xxxx.......xxx................#####",
      "#####.................................xxx.xx.xxx.................xxxx..xxx..xxx................#####",
      "####.....xxxx.x....x..................xxx.xx...........................xxx......................####",
      "####.....xxxx...............xxx........................................xxx......................####",
      "####..........x.............xxx....xx................x.............xxx..........................####",
      "####....x..........................xx......xxx.....................xxx....x.....................####",
      "####...............xx....xx................xxx..........xxx........xxx.............xxxx.........####",
      "####...............xx....xx.............................xxx........................xxxx.........####",
      "####...............xx........................xx..................xx...........xx................####",
      "####.............................xxx.xx......xx..................xx.......x...xx....xxx...xx....####",
      "####.....xxx................xxx..xxx.xx...................x.........................xxx.x.xx....####",
      "####.....xxx................xxx....................x......................xx..............xx....####",
      "####....................................xx................................xx....................####",
      "####...xx...........x...................xx.......xx...........hhhhhhh...........................####",
      "####...xx........................................xx...........hhhhhhh...........................####",
      "####...xx...................xx............xxxx................hhhhhhh...........xxx......x.x....####",
      "#####.......................xx............xxxx.xx..........x..hhhhhhh...........xxx..x.........#####",
      "#####.......................xx.................xx.............hh33hhh..........................#####",
      "#####...x.............................................x........................................#####",
      "#####........x..........................................................xxx....................#####",
      "#####...................................................................xxx....................#####",
      "######..............x.........hhhhhhh........................................xxxx....xxx......######",
      "######........................hhhhhhh........................................xxxx....xxx......######",
      "######..........xx......xx....hhhhhhh..............xx.........................................######",
      "#######.........xx......xx....hhhhhhh...xxx........xx..................x.....................#######",
      "#######.......................hh22hhh...xxx....xx..xx........................................#######",
      "#######.....xxx................................xx...............................*............#######",
      "########....xxx................................xx...........................................########",
      "########....................................................................................########",
      "#########.......................................................................@..........#########",
      "#########..........xx......................................................................#########",
      "##########.........xx........x.xx.......xx..................xx.....x.xxxx.................##########",
      "##########.........xx..xxxx....xx.......xx.........xx.......xx.......xxxx.................##########",
      "###########............xxxx........................xx....................................###########",
      "############................................xx........................xxx...............############",
      "############.......xx.......................xx.........xxx............xxx...............############",
      "#############......xx.......xxx........xx...xx.........xxx...xx.......xxx...xxx........#############",
      "##############.........xxx..xxx...xx...xx.......xxx..........xx.............xxx.......##############",
      "###############........xxx..xxx...xx...xx.......xxx.....................x...xxx......###############",
      "################.......xxx......................xxx......xxx.....xx.................################",
      "################...........................x.............xxx.....xx......xxx........################",
      "#################...............xxxx................xxxx.xxx.............xxx.......#################",
      "##################.........xxxx.xxxx............x...xxxx..........................##################",
      "####################.......xxxx................................xxx..xxxx........####################",
      "#####################....................xxx...................xxx..xxxx.......#####################",
      "######################...............x...xxx...................xxx............######################",
      "#######################............x......................xxxx...............#######################",
      "#########################...............................x.xxxx.............#########################",
      "##########################............................x...................##########################",
      "############################............x...............................############################",
      "##############################........................................##############################",
      "################################....................................################################",
      "###################################..............................###################################",
      "######################################........................######################################",
      "###########################################..............###########################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################",
      "####################################################################################################"
    ],
    npcs: [
      { name: "Mentor", col: 42, row: 50,
        dialogue: {
          first: [
            "So you have come this far. The last climb is the steepest.",
            "I trained Aldric too, before the Mage took him for magic. He was better than you. He was also alone.",
            "Whatever you have earned, it is worth more spent than kept."
          ],
          repeat: [
            "One more lesson before the vault?"
          ]
        },
        trainer: true },
      { name: "Hermit", col: 74, row: 66,
        dialogue: {
          first: [
            "Two dungeons behind you. You are braver than you look.",
            ...STORY_HERMIT_TOPICS
          ],
          repeat: STORY_HERMIT_TOPICS
        } },
      { name: "Veteran", col: 40, row: 46,
        dialogue: [
          "I walked into the vault once, a long time ago. I still hear the turrets in my sleep.",
          "There were four of us. I came back. Take your time out here. The way back to the cottages is short."
        ] },
      { name: "Traveler", col: 26, row: 32,
        dialogue: [
          "Whatever is at the end of the vault, it is not just another Demon Knight.",
          "I saw him once, through the vault's grate. He was talking to somebody. There was nobody there."
        ] }
    ],
    houses: [
      {
        id: "1",
        name: "Watchtower",
        rows: [
          "############",
          "#..........#",
          "#.xx....xx.#",
          "#..........#",
          "#..........#",
          "#..........#",
          "#..........#",
          "#..........#",
          "#####++#####"
        ],
        npcs: [
          { name: "Lookout", col: 5, row: 3,
            dialogue: [
              "From up here I can see the whole peak, and the vault's glow at night.",
              "The glow has been getting brighter. Some nights it looks like a doorway. Some nights it looks like a girl."
            ] }
        ]
      },
      {
        id: "2",
        name: "Last Inn",
        rows: [
          "##################",
          "#................#",
          "#.xxx........xxx.#",
          "#................#",
          "#................#",
          "#................#",
          "#.xx..........xx.#",
          "#................#",
          "#................#",
          "#................#",
          "########++########"
        ],
        npcs: [
          { name: "Innkeeper", col: 8, row: 4,
            dialogue: [
              "Welcome to the last inn before the vault. Rest, then go.",
              "The lad in the corner with the red scarf has been here three days. Talk some sense into him, would you?",
              "The stew is not for sale, but the advice is free: do not stand still."
            ] },
          { name: "Patron", col: 13, row: 8,
            dialogue: {
              first: [
                "Who, me? I am just resting. Working up the nerve. Three days now.",
                {
                  id: "ask",
                  text: "Wait. Did my brother send you? The Scout, back in the meadow?",
                  choices: [
                    { label: "He is worried about you.", goto: "worried" },
                    { label: "Just passing through.", goto: "passing" }
                  ]
                },
                {
                  id: "worried",
                  text: "Of course he is. He watches, I run ahead. Tell him... no. I will tell him myself. I am going home.",
                  choices: [
                    { label: "Good choice.", action: "end" }
                  ]
                },
                {
                  id: "passing",
                  text: "Then go on, hero. Maybe tomorrow I will follow you in. Maybe tomorrow."
                }
              ],
              repeat: [
                "Maybe tomorrow. Or maybe home. Either beats sitting here."
              ]
            } }
        ]
      },
      {
        id: "3",
        name: "Quartermaster's Store",
        rows: [
          "##############",
          "#............#",
          "#.xxx....xxx.#",
          "#............#",
          "#............#",
          "#............#",
          "#............#",
          "#............#",
          "######++######"
        ],
        npcs: [
          { name: "Quartermaster", col: 7, row: 4,
            dialogue: {
              first: [
                "Not much gets through to this side of the vault. What I have is yours for gold.",
                "Buy what you need now. There is no coming back for a refund."
              ],
              repeat: [
                "Prices have not changed. Neither has the glow."
              ]
            },
            shop: {
              stock: [
                { item: "HealthPotion", quantity: 8, price: 175 },
                { item: "NormalPotion", quantity: 8, price: 275 },
                { item: "RelicTrowel", price: 500 },
                { item: "RelicBrush", price: 450 },
                { item: "RelicSkull", price: 600 },
                { item: "Fireballer", price: 900, chance: 0.5 },
                { item: "Freezer", price: 900, chance: 0.5 },
                { item: "Dreamcatcher", price: 900, chance: 0.5 },
                { item: "IceSpike", price: 900, chance: 0.5, affixed: true },
                { item: "BurnBall", price: 900, chance: 0.5, affixed: true },
                { item: "BrainstormFist", price: 900, chance: 0.5, affixed: true }
              ]
            } }
        ]
      }
    ]
  }
]);

// The first overworld, the one the run starts in.
const OVERWORLD_TEMPLATE = OVERWORLD_TEMPLATES[0];
