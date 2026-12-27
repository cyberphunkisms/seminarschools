import existing from './assignments.mjs'
const seminars = {
  "seminar-p01": {
    "task": "Life of Pi · Chapter 31 · Stop as all three look at the zebra. Both speakers are called Mr. Kumar. Can you tell who said what?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p02": {
    "task": "Life of Pi · Chapter 23 · End with Pi’s reply to his mother. Why does it bother the three teachers to hear themselves agree?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p03": {
    "task": "Life of Pi · Chapters 4 and 8 · Read through the father’s tour of the zoo. Can the boys learn to respect a tiger from a lesson that costs a goat its life?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p04": {
    "task": "Life of Pi · Chapters 27, 29, 34 and 35 · Stop at departure. Why ask about buying cigarettes when nobody in the family smokes?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p05": {
    "task": "Life of Pi · Chapter 61 · Read from the flying fish through the fate of the dorado. Pi grieves over one fish and celebrates killing the next. Has he changed his mind about killing?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p06": {
    "task": "Life of Pi · Chapters 56, 57 and 63 · Finish the account of an ordinary day. Why keep feeding an animal that could eat you?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p07": {
    "task": "Life of Pi · Chapter 92 · Decide whether to stay before Pi examines the tree. Then finish the chapter. You have found food, shade and fresh water. How long would you stay?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p08": {
    "task": "Life of Pi · Chapters 1 and 94 · Return to the beach after rereading the dream. Richard Parker stops at the edge of the jungle. Who turns that pause into a promise?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p09": {
    "task": "Life of Pi · Chapters 95–100 · Predict the result of the sink test in Chapter 99 before you read on. What would a test in a sink tell you about a shipwreck?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p10": {
    "task": "Life of Pi · Author’s Note and Chapters 30, 36, 99 and 100 · Finish the report. If a survivor and an investigator prefer the same story, do they mean the same thing by “better”?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p11": {
    "task": "Life of Pi · Chapter 5 · End of the first day at the new school. Does Piscine become Pi when he writes it or when someone else says it?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p12": {
    "task": "Life of Pi · Chapter 3 · Stop when the child receives his full name. How does a boy in Pondicherry come to carry a swimming pool in Paris wherever he goes?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p13": {
    "task": "Life of Pi · Chapters 4, 9 and 10 · Stop before Chapter 11. A chimpanzee keeps slamming an open door shut. What does that tell you about its freedom?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p14": {
    "task": "Life of Pi · Chapters 7 and 22 · Stop before the meeting with the religious teachers. Why does Pi feel closer to someone who says no than to someone who says perhaps?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p15": {
    "task": "Life of Pi · Chapters 50–53 · Stop after Pi first tries his raft. On a list with oars, a notebook and a boy, what is God doing in the last position?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p16": {
    "task": "Life of Pi · Chapter 90 · Read to the encounter between the boats. How would you prove to a stranger that you were more than an echo?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p17": {
    "task": "Life of Pi · Chapter 99 · Finish the second account and the investigators’ exchange. The zebra and the sailor both break a leg. Does that make them the same figure?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p18": {
    "task": "Life of Pi · After Chapter 100 · Revisit Chapter 94, the film and the stage production. If the puppeteer’s hands are visible, why might you still wait for the tiger to look back?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k01": {
    "task": "Klara and the Sun · Part One · The shop window, through Manager’s goodnight When the grille goes up, who gets a better look at whom?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k02": {
    "task": "Klara and the Sun · Part One · Rex and the fading patch of sunlight Does Klara owe an apology if she may have done nothing wrong?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k03": {
    "task": "Klara and the Sun · Part One · The taxi drivers and the reunion Can a hug be harder to read than a fight?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k04": {
    "task": "Klara and the Sun · Part One · Beggar Man and the dog, through the following morning What does seeing someone alive tell you about yesterday?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k05": {
    "task": "Klara and the Sun · Part One · The arrival of the B3 model Can a shop make Klara worth less without changing her?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k06": {
    "task": "Klara and the Sun · Part One · The Mother’s request through the agreement to buy Klara What can a stranger learn by watching you copy a walk?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k07": {
    "task": "Klara and the Sun · Part Four · After Capaldi explains his plan, return to the walk. Does a second reading change the walk or change the witness?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k08": {
    "task": "Klara and the Sun · Part Two · The oblong and the gathering, through Rick’s arrival If Josie’s grades are good, why does she need a room full of strangers?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k09": {
    "task": "Klara and the Sun · Parts One and Two · Rick’s birds, through his plan to readjust two Can a bird fail by flying exactly as planned?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k10": {
    "task": "Klara and the Sun · Part Two · Read to the end of the interaction meeting. How many people get asked before anyone asks Klara?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k11": {
    "task": "Klara and the Sun · Part Two · Rick stays behind when the others go outside Can you be invited and still be excluded?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k12": {
    "task": "Klara and the Sun · Part Two · The prints on Josie’s rug and the girl facing away Can the person you cannot see be the centre of a photograph?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k13": {
    "task": "Klara and the Sun · Part Two · At Morgan’s Falls, stop when Chrissie calls Klara by her own name again. What if two expressions belong to the same instant?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k14": {
    "task": "Klara and the Sun · Part Three · The bubble game, through the silence about finished drawings Who owns a thought that somebody else put in your head?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k15": {
    "task": "Klara and the Sun · Part Three · The sealed drawing, through Klara’s suggestion to Rick At what point does the messenger start writing the message?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k16": {
    "task": "Klara and the Sun · Parts Two and Three · From the hill to Klara’s explanation that she cannot smell When do two houses become a ranking?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k17": {
    "task": "Klara and the Sun · Part Three · Atlas Brookings, through Rick’s agreement to meet If the door opens a crack, who can still get through?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k18": {
    "task": "Klara and the Sun · Part Three · Rick and Klara on the landing, through Helen’s laughter Could one laugh change a son’s college plans?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k19": {
    "task": "Klara and the Sun · Part Three · Mr McBain’s barn, through Klara’s account to Rick Can you strike a bargain with someone who never speaks?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k20": {
    "task": "Klara and the Sun · Part Four · Paul’s mirror and the portrait, through Capaldi’s work in progress Can a face look exactly right and feel completely wrong?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k21": {
    "task": "Klara and the Sun · Part Four · Finish the account of Klara’s questionnaire and Capaldi’s explanation. If you can predict my answer, do you know why I chose it?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k22": {
    "task": "Klara and the Sun · Part Four · Capaldi’s explanation and Chrissie’s request in the car If you sit for a portrait, what exactly have you agreed to?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k23": {
    "task": "Klara and the Sun · Part Four · The drive to Capaldi’s, until Klara recognizes her old street Can losing a job be a genuine relief and a genuine loss?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k24": {
    "task": "Klara and the Sun · Part Four · The diner, through Klara’s prediction about Vance Can a fair judgment come from an unfair opportunity?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k25": {
    "task": "Klara and the Sun · Parts Four and Five · Paul’s help, through the second Cootings Machine If another machine takes its place, what did Klara’s sacrifice buy?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k26": {
    "task": "Klara and the Sun · Part Five · Rick’s study visits near the beginning of the part If a hint gets you unstuck, whose achievement is the answer?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k27": {
    "task": "Klara and the Sun · Part Five · The bedside watch, through the limits placed on Klara’s presence Does the person who watches Josie longest know her best?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k28": {
    "task": "Klara and the Sun · Part Five · The second barn visit and the memory of the diner Can the Sun grant a favour without being unfair?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k29": {
    "task": "Klara and the Sun · Parts Four and Five · Chrissie’s account of lifting, through her challenge to Rick Who gets to call it a gamble when somebody else rolls the dice?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k30": {
    "task": "Klara and the Sun · Part Five · Rick delivers Josie’s message to Chrissie Can you keep the words of a promise and break it by speaking too soon?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k31": {
    "task": "Klara and the Sun · End of Part Five · The blind, the sunlight and Josie’s words Which is easier to prove, that the blind changed the light or that the light changed Josie?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k32": {
    "task": "Klara and the Sun · Part Six · Rick’s farewell explanation, before he asks about Melania Can “forever” have been true for one afternoon?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k33": {
    "task": "Klara and the Sun · Part Six · Visitors and the upstairs utility room If Klara chooses the room herself, has anyone left her out?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k34": {
    "task": "Klara and the Sun · Part Six · Capaldi’s return and Chrissie’s refusal Who gets the last word when Klara offers to help?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k35": {
    "task": "Klara and the Sun · Part Six · Two days before college and the morning Josie leaves Can two hugs be enough?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k36": {
    "task": "Klara and the Sun · Part Six · The Yard, through Klara’s overlapping memories How can you see a waterfall from a diner booth?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k37": {
    "task": "Klara and the Sun · Part Six · Manager and Klara’s final exchange in the Yard If a copy gets every detail right, what could still go wrong?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k38": {
    "task": "Klara and the Sun · After Part Six · Three readings of the opening blinds Can one bedroom belong to three different kinds of story?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k39": {
    "task": "Klara and the Sun · Comparative reading · The openings of Klara and the Sun and Never Let Me Go only What sounds ordinary only to the person telling the story?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k40": {
    "task": "Klara and the Sun · Comparative reading · Morgan’s Falls and Stevens at Darlington Hall When does staying in character cost too much?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k41": {
    "task": "Klara and the Sun · Comparative reading · The Giving Tree, The Happy Prince and the Cootings Machine When does accepting a gift become expecting one?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k42": {
    "task": "Klara and the Sun · Comparative reading · Frankenstein, 1818, Volume II, Chapter II and Klara’s final visitors Does making a being give you more power over it or more duties toward it?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k43": {
    "task": "Klara and the Sun · Comparative reading · After Yang source cards and Manager’s visit to the Yard If you can open a memory, does it belong to you?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k44": {
    "task": "Klara and the Sun · Comparative reading · Hoffmann’s Olympia and the bull on the way to the Falls Who gets to decide what a silent listener feels?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k45": {
    "task": "Klara and the Sun · Comparative reading · The opening shop scene and Sony’s introduction or preview Where should the camera stand if the window is also looking back?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-k46": {
    "task": "Klara and the Sun · After finishing the novel · Final literary argument Would you miss Klara? Which page changed what you expected to feel?",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p19": {
    "task": "Life of Pi · Chapters 16 to 20 · Three Ways of Falling in Love with God · Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer.",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p20": {
    "task": "Life of Pi · Chapter 33 · Four Photographs of an Entire Childhood · Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer.",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p21": {
    "task": "Life of Pi · Chapters 34, 59, 60, 78 and 85 · The Ocean Is a City · Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer.",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p22": {
    "task": "Life of Pi · Chapters 73 to 75 · Worship at Sea · Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer.",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p23": {
    "task": "Life of Pi · Chapters 57 to 59, 63, 71, 72, 80 and 81 · Who Rules the Lifeboat? · Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer.",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p24": {
    "task": "Life of Pi · Chapters 61, 90 and 91 · What Pi Asks of a Listener · Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer.",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p25": {
    "task": "Life of Pi · After Chapter 100. Return to Chapters 6, 36, 52 and 89. · Why Are Pi’s Cupboards So Full? · Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer.",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p26": {
    "task": "Life of Pi · After Chapter 100. Revisit Chapters 1, 37, 52, 74, 93 and 99. · Why Call the Ship Tsimtsum? · Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer.",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  },
  "seminar-p27": {
    "task": "Life of Pi · After Chapter 100. Revisit Chapters 1, 5, 94 and 95 to 100. · Why Exactly One Hundred Chapters? · Choose a question on the worksheet. Cite the passage you used, then explain how it supports your answer.",
    "proof": "Give the assigned question, a precise passage or scene, your own response and a reason to keep or revise it. Identify what the comparison reveals. In group work, label your own contribution.",
    "targets": "J2",
    "flagged": false,
    "subject": "English"
  }
}
if (Object.keys(seminars).some(key => Object.hasOwn(existing,key))) throw Error('A novel seminar ID is already registered')
export default {...existing,...seminars}
