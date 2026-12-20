// The Barrow story text: what each story NPC says in each act. Read by pickStoryDialogue in
// story.js. Each NPC maps an act id to
//   { first, repeat?, variants?: [{ flag, first?, repeat? }], cleared?: pages }
// "cleared" pages play once the main run is won, and sit under the finale entry (the only act
// where that can happen). Choice flags are stored on the run; see dialogue.js. A page reached only
// by a goto ends its talk with an "end" choice, or else it is the last page of the list.
// Mossa's last cleared page raises "mossa-walk", which starts the Act I closing cutscene
// (cutscene-data.js). Pages stay within 170 characters and choice labels within 26 (spec/story-lines.spec.js).

const STORY_LINES = Object.freeze({
  Joram: {
    reckoning: {
      first: [
        "Barrow. I am Joram Mossa. My daughter says you are an actor. I collect other people's performances.",
        "I have all the time in the world. It is the one thing a man in my line is rich in."
      ],
      repeat: [
        "Take your time. I am very good at waiting. I have had a great deal of practice."
      ]
    }
  },
  Corvallo: {
    monastery: {
      first: [
        "Barrow. Please, sit. This was Pazzik's chair. It is very comfortable, and he does not need it.",
        "I prefer chairs to wars. But the Monastery has views, and the views have knives."
      ],
      repeat: [
        "Hank is a delight. I keep him close, the way one keeps a very polite knife."
      ]
    },
    reckoning: {
      first: [
        "The war? A misunderstanding with excellent catering. Do try a fruit basket."
      ],
      repeat: [
        "Everyone is so tense. I have suggested a retreat. By the sea. Without weapons. They threw the suggestion."
      ]
    }
  },
  Fench: {
    curtain: {
      first: [
        "Guild-Baron Fench, if you please. The Guild is clean now, because I cleaned it. With my hands. Mostly metaphorically.",
        "Honest coin, Barrow. That's the future. I'm told it's very heavy. I'm having a servant carry mine."
      ],
      repeat: [
        "I'm a new man. A better man. A man with a larger hat."
      ]
    },
    legend: {
      first: [
        "Did you see the play? I was in it! I was the wise old friend. They gave me the good lines.",
        "I have never, in my life, been so moved by something I made up."
      ],
      repeat: [
        "Ask anyone. I always believed in him. Well. Ask only the right ones."
      ]
    },
    reckoning: {
      first: [
        "Everything is fine. I want that on record. Everything is fine, and I was nowhere near any of it.",
        "They say Captain Mossa's father is in town. An Inquisitor. Patient men scare me. They never need to hurry."
      ],
      repeat: [
        "I'm a pebble. Please stop looking at me like a landslide."
      ]
    },
    monastery: {
      first: [
        "A tray, Barrow! I'm so proud. Please never tell anyone I said that.",
        "Hank's friends have a tavern problem. A man called Rook, who will not stay down. Ask him nicely. Then ask again."
      ],
      repeat: [
        "Tavern. Rook. Hank's friends. I'd say 'be careful', but you're the careful one now."
      ],
      variants: [
        {
          flag: "monastery-open",
          first: [
            "Barrow. The Monastery has Hank. Corvallo's people were very polite about it, which is how you know.",
            {
              id: "ask",
              text: "Go and get him back. Quietly. Or loudly, and I'll never ask how.",
              choices: [
                { label: "Raid the Monastery.", action: "job", job: "monastery" },
                { label: "Not yet.", action: "end" }
              ]
            }
          ],
          repeat: [
            {
              id: "ask",
              text: "The Monastery still has Hank. Every hour he's there, he's more polite. It's getting worrying.",
              choices: [
                { label: "Raid the Monastery.", action: "job", job: "monastery" },
                { label: "Not yet.", action: "end" }
              ]
            }
          ]
        }
      ]
    },
    contract: {
      first: [
        "Barrow! Look at you. Same face as your father, less drinking. Mostly.",
        {
          id: "ask",
          text: "Kessek clan's got a job. A troupe player, Ryn Madder, crossed Pazzik's wife. One job, good coin, then you rest.",
          choices: [
            { label: "Fine. One job.", goto: "yes", flag: "contract-taken" },
            { label: "I'm done, Fench.", goto: "no", flag: "contract-balked" }
          ]
        },
        {
          id: "yes",
          text: "That's my boy. Ryn hides in Cousinel's playhouse. Kessek muscle's in the cellars if you need a hand. You won't.",
          choices: [
            { label: "Right.", action: "end" }
          ]
        },
        {
          id: "no",
          text: "Done? You're a war-mage, kid. What else is there? Basket weaving?"
        },
        "Think it over in the cellars. Pazzik's people are already down there. Awkward if they find you first."
      ],
      repeat: [
        "Clock's ticking, kid. Pazzik's not a patient man. He's barely a man."
      ]
    },
    "two-lives": {
      first: [
        "Ryn's gone, the cellars are quiet, and Pazzik's thrilled. Where'd Ryn go? Don't tell me. Ever.",
        "Next one's bigger. Pazzik wants the Bellvanes hit in the Sunken Crypt. He's in the Hollow. Go say hi.",
        "And quit with the play. Mages who 'find themselves' end up found. In a ditch."
      ],
      repeat: [
        "Hollow. Pazzik. Crypt. I'm writing it on your hand next time."
      ]
    },
    "loose-ends": {
      first: [
        "Barrow, buddy. Bellvanes are upset. Not at me. I'm small. I'm a pebble.",
        "Lay low in the Vault for a while. Ashen Peak. Clean air, no questions. Trust me."
      ],
      repeat: [
        "I'm not avoiding you. I'm avoiding everybody. You're just in everybody."
      ]
    },
    finale: {
      first: [
        "Okay. Yes. I told the Bellvanes where you'd be. In my defense, they asked very nicely.",
        "Their sorcerer's waiting past the Vault. Win, and we never discuss this. Lose, and same, really."
      ],
      variants: [
        {
          flag: "contract-balked",
          first: [
            "You told me you were done. I listened! I'm a listener. The Bellvanes are talkers.",
            "Their sorcerer's waiting past the Vault. Win, and we never discuss this. Lose, and same, really."
          ]
        }
      ],
      repeat: [
        "Break a leg. Not literally. Them, literally."
      ],
      cleared: [
        "You made it? Great! I always believed in you. Ask anyone. Don't ask anyone."
      ]
    }
  },

  Cousinel: {
    curtain: {
      first: [
        "The Playhouse is boarded up for the winter, and for the scandal. I am writing a confession play. I play all the parts.",
        "They say a baron has taken the Grand Playhouse for opening night. He asked for you by name. I fear it is not a compliment."
      ],
      repeat: [
        "Write what you know, they said. I know too much. The first draft is eleven hours."
      ],
      variants: [
        {
          flag: "playhouse-open",
          first: [
            "The baron's invitation has a gilt edge. I can smell the ambition from here. It smells like a new hat.",
            {
              id: "ask",
              text: "The Grand Playhouse will open its doors to you. They will not be pleasant doors. Shall I send word?",
              choices: [
                { label: "Go to the Playhouse.", action: "job", job: "grand-playhouse" },
                { label: "Not yet.", action: "end" }
              ]
            }
          ],
          repeat: [
            {
              id: "ask",
              text: "The doors of the Grand Playhouse are still open. A baron's patience is a thin and thinning thing.",
              choices: [
                { label: "Go to the Playhouse.", action: "job", job: "grand-playhouse" },
                { label: "Not yet.", action: "end" }
              ]
            }
          ]
        }
      ]
    },
    legend: {
      first: [
        "Do you know, they made you tall? In the play, you are tall. I am quite put out. I was always the tall one.",
        "It was a triumph. Nobody asked a single question. That is the best kind of review."
      ],
      repeat: [
        "The seats are full every night. They weep at the part with the tray."
      ]
    },
    reckoning: {
      first: [
        "Sella's play, The Ashwife, is an experience. Do not sit near the front. There is fire. Also feelings.",
        "The Inquisitor has bought a ticket. Seat F-14. He sits very still. Theatre has always wanted an audience like that."
      ],
      repeat: [
        "Joram Mossa watches everything and never blinks. I am terrified, and also I have never been so well reviewed."
      ]
    },
    monastery: {
      first: [
        "A tray! You carry it so well. Like a man hiding a body under a napkin.",
        "Sella says she wants a monologue. Everyone wants a monologue. I want a pension."
      ],
      repeat: [
        "Hold the tray lower. Lower. Now you look like a man with nothing to confess."
      ]
    },
    contract: {
      first: [
        "Ah. A stranger, lurking. Good. Lurking is the first honest thing most people do on a stage.",
        {
          id: "ask",
          text: "You're here for the class, yes? Ryn Madder? Oh, Ryn is late. Ryn is always late. Sit.",
          choices: [
            { label: "I'm just looking for Ryn.", goto: "ryn" },
            { label: "Teach me.", goto: "teach" }
          ]
        },
        {
          id: "ryn",
          text: "Everyone is looking for Ryn. Ryn is looking for Ryn. Sit anyway.",
          choices: [
            { label: "All right.", action: "end" }
          ]
        },
        {
          id: "teach",
          text: "Close your eyes. Think of the worst thing you've done. Now hide it. Now hide that you're hiding it."
        },
        "...That was frighteningly good. Who ARE you? No, don't tell me. Mystery is a gift."
      ],
      repeat: [
        "Back again? The stage remembers you, Barrow. I remember you. The stage is me."
      ]
    },
    "two-lives": {
      first: [
        "Ryn has left us. For the coast, they say. Tragic. Unprofessional. I'm recasting tonight.",
        "You, Barrow. You have a stillness. Like a man waiting to hear if he's been caught.",
        "The lead is yours. Don't thank me. Thank the void inside you. I can see it from here."
      ],
      repeat: [
        "Rehearse. Feel. Eat something. You look like a man who forgets to eat."
      ]
    },
    "loose-ends": {
      first: [
        "A guard captain came to watch class. Mossa. She took notes. Critics always take notes.",
        "Never mind her. Pain is fuel, Barrow. Burn it on stage, not in your private life."
      ],
      repeat: [
        "Whatever it is you're carrying, carry it downstage. Into the light."
      ]
    },
    finale: {
      first: [
        "Opening night. The seats are sold. Two are guards. One is crying already. That's my mother.",
        "Whatever's out past the Vault, come back for curtain. The show starts when you walk in."
      ],
      repeat: [
        "Places, Barrow. Places."
      ],
      cleared: [
        "You were magnificent. Haunted. Bloodied. A bit late. Exactly like I taught you."
      ]
    }
  },

  Sella: {
    curtain: {
      first: [
        "Clem. Kestrel. Whatever we are this week. I used to think a quiet life would be a punishment. It is, a little.",
        "The goat is called Pazzik. I wanted you to know. He is also a coward."
      ],
      repeat: [
        "If we ever go back, can we take the goat? He's very loyal. He's also eaten a bit of the set."
      ]
    },
    legend: {
      first: [
        "They put me in the play, too. I get one line. It's 'Barrow?' I've said it forty times. It's the best thing I've ever done.",
        "Nobody remembers what really happened. I find that very funny, and very sad, and I'm going to use it."
      ],
      repeat: [
        "Come to the show. You are a hero in it. It is the only thing I will ever envy you."
      ]
    },
    reckoning: {
      first: [
        "The Ashwife is going to change everything. Or burn it down. Both are acceptable reviews.",
        "The lead quit, the budget caught fire and my director hid in a trunk. It's going wonderfully."
      ],
      repeat: [
        "If you see my cast, tell them they are fired. And hired. I'll decide at dinner."
      ]
    },
    monastery: {
      first: [
        "Third Gentleman and Second Cousin to the Lead. We are practically colleagues now.",
        "If anything strange happens in town, don't tell me. I'd have to act surprised, and I'm tired."
      ],
      repeat: [
        "Still no lines. Still no scene. Tell me the truth: is the tray heavy?"
      ]
    },
    contract: {
      first: [
        "New? Great. Rule one: don't upstage me. Rule two: there is no rule two. Rule one again.",
        "I'm Sella. I'm going to be the face on every playbill from here to the sea. You're... fine."
      ],
      repeat: [
        "Watch me in the scene work. Learn something. Not too much."
      ]
    },
    "two-lives": {
      first: [
        "So you got the lead. Cool. I'm fine. I'm SO fine. Run lines with me after?",
        {
          id: "ask",
          text: "Real question. What did you do, before? You walk in like you're counting exits.",
          choices: [
            { label: "Soldier. And... worse.", goto: "truth", flag: "sella-truth" },
            { label: "I sell lamp oil.", goto: "lie", flag: "sella-lie" }
          ]
        },
        {
          id: "truth",
          text: "Okay. Wow. That's... actually so useful for the scene. Thank you for trusting me.",
          choices: [
            { label: "Sure.", action: "end" }
          ]
        },
        {
          id: "lie",
          text: "Lamp oil. Sure. Very mysterious lamp oil. Keep your secrets, Barrow."
        }
      ],
      variants: [
        {
          flag: "sella-truth",
          repeat: [
            "Use the soldier stuff tonight. But, like, quietly. It's MY monologue."
          ]
        }
      ],
      repeat: [
        "How's the lamp oil business? Booming?"
      ]
    },
    "loose-ends": {
      first: [
        "A guard captain asked about you. I said lamp oil. She laughed. That's not great, right?"
      ],
      variants: [
        {
          flag: "sella-truth",
          first: [
            "That guard captain asked me about you. I said you were a soldier. Was that... bad?",
            "I didn't say the 'worse' part. I don't even know the worse part. Do I want to?"
          ]
        }
      ],
      repeat: [
        "Whatever it is, sort it out before opening. I'm not losing my scene partner."
      ]
    },
    finale: {
      first: [
        "Opening night. If you vanish on me, Barrow, I swear I'll make it into a better play."
      ],
      repeat: [
        "Go. Do whatever it is. Come back."
      ],
      cleared: [
        "You came back! You're bleeding a bit. Use it. Use ALL of it."
      ]
    }
  },

  Hank: {
    curtain: {
      first: [
        "The clan's gone. The Monastery's a gift shop. I have forty fruit baskets and nobody to give them to.",
        "I'm so sorry for everything. Also: would you like a fruit basket? Please say yes."
      ],
      repeat: [
        "I'm fine. I'm very fine. Do you know a man who needs forty fruit baskets?"
      ]
    },
    reckoning: {
      first: [
        "So the clan and the Monastery are at war. It's mostly paperwork and a little arson.",
        "Corvallo says it's a misunderstanding. I say it's a war. We agreed to call it a Reorganization."
      ],
      repeat: [
        "I haven't slept since the Reorganization. Please don't tell the fruit baskets."
      ]
    },
    monastery: {
      first: [
        "Barrow! A tray! You are a man of the theatre now. I cried a little. Hardly at all.",
        {
          id: "ask",
          text: "Friends of mine have a tavern problem. I couldn't possibly ask. So I'm asking, very quietly. Hm?",
          choices: [
            { label: "Take the tavern job.", action: "job", job: "feral-tavern" },
            { label: "Not now.", action: "end" }
          ]
        }
      ],
      repeat: [
        {
          id: "ask",
          text: "The tavern job still stands. So does Rook. That is the whole problem.",
          choices: [
            { label: "Take the tavern job.", action: "job", job: "feral-tavern" },
            { label: "Not now.", action: "end" }
          ]
        }
      ]
    },
    contract: {
      first: [
        "Hello! Hank, of Nohollow. I work for Mister Pazzik. Big fan of yours already. Huge.",
        "The cellars are full of very bad things. Not ours! Mostly. Please don't stab the ones in red."
      ],
      repeat: [
        "Courtesy tip: the moss is slippery. So are some of the people. Ha! Anyway, stay safe."
      ]
    },
    "two-lives": {
      first: [
        "Barrow! The cellars! Wow! Mister Pazzik was so happy he almost made a face.",
        "He wants to see you in the Hollow. It's a good meeting. A nice meeting. Bring nothing sharp."
      ],
      repeat: [
        "You're like family now. Kessek family. Which is a lot of paperwork, but worth it."
      ]
    },
    "loose-ends": {
      first: [
        "Okay. Little bit of bad news. The Bellvanes know it was you. They have a list. You're on it.",
        "Also Mister Pazzik has... retired. Very suddenly. I'm running things now! Isn't that nice?",
        "Courtesy warning: don't go where Fench tells you to go. Just, as a friend. A worried friend."
      ],
      repeat: [
        "If anyone asks, we never met. If no one asks, we're best friends. Love that for us."
      ]
    },
    finale: {
      first: [
        "So. Fench. Yeah. The Bellvane sorcerer's waiting for you. I'd send a fruit basket, but...",
        "Please don't die. It would be so bad for business, and also, sad. Mostly business. A little sad."
      ],
      repeat: [
        "Rooting for you! Quietly. From very far away."
      ],
      cleared: [
        "You did it! The Bellvanes are... gone? Wow. Big fan. Bigger than before. Worried, but big."
      ]
    }
  },

  Pazzik: {
    contract: {
      first: [
        "You are Fench's boy. Small. I expected big. Fine. Small is quiet.",
        "Ryn Madder. Make him disappear. Then we talk about real work."
      ],
      repeat: [
        "Why are you still here? Ryn is still breathing. I can hear it from here."
      ]
    },
    "two-lives": {
      first: [
        "Ryn is gone. Good. My wife is sad. Also good.",
        "Now the Bellvanes. They sit in the Sunken Crypt like they own it. Remind them they don't.",
        "Do this, and you're family. Refuse, and you're also family. The other kind."
      ],
      repeat: [
        "Crypt. Bellvanes. Go. I am not a man who repeats. I just repeated. Go."
      ]
    },
    "loose-ends": {
      first: [
        "*The parlour is empty. A chair lies on its side. A note on the table says: 'Thank you for your service! - H.'*"
      ]
    },
    finale: {
      first: [
        "*Someone has started using the parlour as storage. There are many fruit baskets.*"
      ],
      cleared: [
        "*Someone has started using the parlour as storage. There are many fruit baskets.*"
      ]
    }
  },

  Mossa: {
    contract: {
      first: [
        "Captain Mossa, Thornvale watch. Don't mind me. I just like to know who's new in town.",
        "Playhouse, is it? Good for you. Everyone needs a hobby. Mine's paperwork."
      ],
      repeat: [
        "Evening. Keep out of the cellars. Bad lot down there."
      ]
    },
    "two-lives": {
      first: [
        "A troupe player named Ryn Madder went missing around when the cellars went quiet. Funny.",
        "You take Cousinel's class, right? You ever meet Ryn? No? Course not."
      ],
      repeat: [
        "Just routine. I ask everybody. I'll ask everybody again later, too."
      ]
    },
    "loose-ends": {
      first: [
        "Whoever cleared the cellars and the Crypt fights like a soldier. A trained one. Like a war-mage.",
        "Cousinel says you're a natural. At acting. I've been wondering what else you're a natural at."
      ],
      repeat: [
        "I'll be at opening night. Front row. I love the theatre."
      ]
    },
    finale: {
      first: [
        "Lamp oil, I heard. Funny. Nobody in Thornvale has ever bought lamp oil from you."
      ],
      variants: [
        {
          flag: "sella-truth",
          first: [
            "Your friend Sella says you were a soldier. Honest girl. I like honest. Do you?"
          ]
        }
      ],
      repeat: [
        "Go do what you've got to do. I'll be right here when you're done."
      ],
      cleared: [
        "Great show, Barrow. Really. I think I finally understand you.",
        "Walk with me. Somewhere quiet. I've got questions, and you've got... a lot of answers.",
        {
          text: "*Starting... now.*",
          choices: [{ label: "Walk with her.", action: "end", flag: "mossa-walk" }]
        }
      ]
    }
  }
});
