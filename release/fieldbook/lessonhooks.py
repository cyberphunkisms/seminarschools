"""Late public lesson integration for Seminar Schools. No server, account or build-source mutations.

Route aliases help retain the original lesson and all its student assignments.
"""
from pathlib import Path
from html import escape, unescape
import json
import re

WORK = {'modules/1/index.html': (None, 'modules/english/ran/index.html'),
 'modules/10/index.html': (None, 'modules/history/battle-of-the-milvian-bridge/index.html'),
 'modules/100/index.html': (None,
                            'modules/english/mad-men-what-gives-a-true-claim-the-power-to-change-a-decision/index.html'),
 'modules/101/index.html': (None,
                            'modules/english/mad-men-how-can-helping-a-colleague-change-the-authority-others-see-them-as-having/index.html'),
 'modules/102/index.html': (None,
                            'modules/english/mad-men-can-collaboration-be-heard-when-a-song-tells-a-different-story/index.html'),
 'modules/103/index.html': (None,
                            'modules/english/mad-men-what-can-a-cut-make-us-believe-happened-between-two-images/index.html'),
 'modules/104/index.html': (None, 'modules/english/the-west-wing-what-job-should-a-map-be-trusted-to-do/index.html'),
 'modules/105/index.html': (None,
                            'modules/english/succession-what-can-a-public-vote-establish-when-the-person-being-judged-can-watch/index.html'),
 'modules/106/index.html': (None,
                            'modules/english/the-good-place-how-much-of-a-consequence-is-part-of-your-action/index.html'),
 'modules/107/index.html': (None,
                            'modules/english/reservation-dogs-what-can-a-child-know-when-adults-speak-a-language-she-cannot-understand/index.html'),
 'modules/108/index.html': (None,
                            'modules/english/black-mirror-what-happens-to-politeness-when-it-can-decide-who-gets-a-seat/index.html'),
 'modules/109/index.html': (None,
                            'modules/english/bluey-why-retell-a-story-if-you-already-know-how-it-ends/index.html'),
 'modules/11/index.html': (None, 'modules/history/history-of-writing/index.html'),
 'modules/110/index.html': (None,
                            'modules/english/star-trek-the-next-generation-what-can-a-story-do-that-a-perfectly-clear-definition-leaves-undone/index.html'),
 'modules/111/index.html': (None,
                            'modules/english/the-simpsons-when-does-joining-a-chorus-feel-like-endorsing-a-decision/index.html'),
 'modules/112/index.html': (None,
                            'modules/english/the-twilight-zone-how-can-a-camera-make-a-social-standard-feel-like-your-own-judgment/index.html'),
 'modules/113/index.html': (None,
                            'modules/english/chernobyl-how-should-a-historical-drama-handle-a-clear-explanation-given-by-the-wrong-witness/index.html'),
 'modules/114/index.html': (None,
                            'modules/english/the-newsroom-when-does-a-repeated-report-count-as-new-evidence/index.html'),
 'modules/115/index.html': (None,
                            'modules/english/avatar-the-last-airbender-what-can-forgiveness-grant-before-repair-is-finished/index.html'),
 'modules/116/index.html': (None,
                            'modules/english/arrival-when-can-an-example-make-a-sound-point-after-its-story-fails/index.html'),
 'modules/117/index.html': (None,
                            'modules/english/doubt-what-would-it-take-to-repair-a-rumour-after-it-has-spread/index.html'),
 'modules/118/index.html': (None,
                            'modules/english/doubt-how-do-two-people-protect-the-same-child-from-different-risks/index.html'),
 'modules/119/index.html': (None,
                            'modules/english/the-farewell-who-is-entitled-to-decide-who-carries-a-painful-truth/index.html'),
 'modules/12/index.html': (None, 'modules/history/atlantic-slave-trade/index.html'),
 'modules/120/index.html': (None,
                            'modules/english/the-lives-of-others-how-much-can-a-reaction-shot-show-about-a-person-changing/index.html'),
 'modules/121/index.html': (None, 'modules/english/the-conversation-what-does-clearer-sound-make-clearer/index.html'),
 'modules/122/index.html': (None,
                            'modules/english/12-angry-men-when-does-withdrawing-from-a-discussion-protect-it/index.html'),
 'modules/123/index.html': (None,
                            'modules/english/the-man-who-shot-liberty-valance-what-would-justify-printing-a-correction-to-a-celebrated-public-story/index.html'),
 'modules/124/index.html': (None,
                            'modules/english/the-battle-of-algiers-what-premise-can-make-a-harmful-policy-sound-inevitable/index.html'),
 'modules/125/index.html': (None,
                            'modules/english/the-tale-of-the-princess-kaguya-how-can-less-precise-drawing-make-an-experience-more-legible/index.html'),
 'modules/126/index.html': (None,
                            'modules/english/spirited-away-what-changes-when-a-visible-symptom-is-treated-as-something-that-happened-to-a-visitor/index.html'),
 'modules/127/index.html': (None,
                            'modules/english/roma-what-can-one-embrace-show-about-care-and-unequal-responsibility/index.html'),
 'modules/128/index.html': (None,
                            'modules/english/sound-of-metal-whose-experience-sets-the-terms-of-a-successful-ending/index.html'),
 'modules/129/index.html': (None,
                            'modules/english/the-banshees-of-inisherin-does-the-right-to-end-a-friendship-come-with-a-duty-to-explain/index.html'),
 'modules/13/index.html': (None, 'modules/english/12-angry-men-one-knife-two-explanations/index.html'),
 'modules/130/index.html': (None,
                            'modules/english/dead-poets-society-can-a-command-teach-independent-judgment/index.html'),
 'modules/131/index.html': (None,
                            'modules/english/my-cousin-vinny-what-can-an-expert-notice-that-the-questioner-has-already-assumed-away/index.html'),
 'modules/132/index.html': (None,
                            'modules/english/the-last-black-man-in-san-francisco-what-does-attachment-add-to-a-criticism-of-a-city/index.html'),
 'modules/133/index.html': (None,
                            'modules/english/apollo-13-what-is-the-difference-between-a-clever-solution-and-a-feasible-one/index.html'),
 'modules/134/index.html': (None,
                            'modules/english/the-class-entre-les-murs-who-gets-to-decide-where-a-form-of-language-belongs/index.html'),
 'modules/135/index.html': (None,
                            'modules/english/persepolis-what-can-one-well-attested-case-establish-against-a-universal-claim/index.html'),
 'modules/136/index.html': (None, 'modules/english/schoolhouse-rock-three-is-a-magic-number/index.html'),
 'modules/137/index.html': (None, 'modules/english/schoolhouse-rock-my-hero-zero/index.html'),
 'modules/138/index.html': (None, 'modules/english/schoolhouse-rock-elementary-my-dear/index.html'),
 'modules/139/index.html': (None, 'modules/english/schoolhouse-rock-the-four-legged-zoo/index.html'),
 'modules/14/index.html': (None, 'modules/english/fences-father-and-son/index.html'),
 'modules/140/index.html': (None, 'modules/english/schoolhouse-rock-ready-or-not-here-i-come/index.html'),
 'modules/141/index.html': (None, 'modules/english/schoolhouse-rock-i-got-six/index.html'),
 'modules/142/index.html': (None, 'modules/english/schoolhouse-rock-lucky-seven-sampson/index.html'),
 'modules/143/index.html': (None, 'modules/english/schoolhouse-rock-figure-eight/index.html'),
 'modules/144/index.html': (None, 'modules/english/schoolhouse-rock-naughty-number-nine/index.html'),
 'modules/145/index.html': (None, 'modules/english/schoolhouse-rock-the-good-eleven/index.html'),
 'modules/146/index.html': (None, 'modules/english/schoolhouse-rock-little-twelvetoes/index.html'),
 'modules/147/index.html': (None, 'modules/english/schoolhouse-rock-a-noun-is-a-person-place-or-thing/index.html'),
 'modules/148/index.html': (None, 'modules/english/schoolhouse-rock-verb-that-s-what-s-happening/index.html'),
 'modules/149/index.html': (None, 'modules/english/schoolhouse-rock-conjunction-junction/index.html'),
 'modules/15/index.html': (None, 'modules/history/bones-of-crows-family-choice/index.html'),
 'modules/150/index.html': (None, 'modules/english/schoolhouse-rock-interjections/index.html'),
 'modules/151/index.html': (None, 'modules/english/schoolhouse-rock-unpack-your-adjectives/index.html'),
 'modules/152/index.html': (None,
                            'modules/english/schoolhouse-rock-lolly-lolly-lolly-get-your-adverbs-here/index.html'),
 'modules/153/index.html': (None, 'modules/english/schoolhouse-rock-rufus-xavier-sarsaparilla/index.html'),
 'modules/154/index.html': (None, 'modules/english/schoolhouse-rock-busy-prepositions/index.html'),
 'modules/155/index.html': (None, 'modules/english/schoolhouse-rock-the-tale-of-mr-morton/index.html'),
 'modules/156/index.html': (None, 'modules/english/schoolhouse-rock-no-more-kings/index.html'),
 'modules/157/index.html': (None, 'modules/english/schoolhouse-rock-the-shot-heard-round-the-world/index.html'),
 'modules/158/index.html': (None, 'modules/english/schoolhouse-rock-the-preamble/index.html'),
 'modules/160/index.html': (None, 'modules/english/schoolhouse-rock-i-m-just-a-bill/index.html'),
 'modules/161/index.html': (None, 'modules/english/schoolhouse-rock-the-great-american-melting-pot/index.html'),
 'modules/162/index.html': (None, 'modules/english/schoolhouse-rock-elbow-room/index.html'),
 'modules/163/index.html': (None, 'modules/english/schoolhouse-rock-fireworks/index.html'),
 'modules/164/index.html': (None, 'modules/english/schoolhouse-rock-mother-necessity/index.html'),
 'modules/165/index.html': (None, 'modules/english/schoolhouse-rock-three-ring-government/index.html'),
 'modules/166/index.html': (None, 'modules/english/schoolhouse-rock-i-m-gonna-send-your-vote-to-college/index.html'),
 'modules/167/index.html': (None, 'modules/english/schoolhouse-rock-presidential-minute/index.html'),
 'modules/168/index.html': (None, 'modules/english/schoolhouse-rock-a-victim-of-gravity/index.html'),
 'modules/169/index.html': (None, 'modules/english/schoolhouse-rock-interplanet-janet/index.html'),
 'modules/17/index.html': (None, 'modules/english/kims-convenience-costume/index.html'),
 'modules/170/index.html': (None, 'modules/english/schoolhouse-rock-the-body-machine/index.html'),
 'modules/171/index.html': (None, 'modules/english/schoolhouse-rock-do-the-circulation/index.html'),
 'modules/172/index.html': (None, 'modules/english/schoolhouse-rock-the-energy-blues/index.html'),
 'modules/173/index.html': (None, 'modules/english/schoolhouse-rock-them-not-so-dry-bones/index.html'),
 'modules/174/index.html': (None, 'modules/english/schoolhouse-rock-electricity-electricity/index.html'),
 'modules/175/index.html': (None, 'modules/english/schoolhouse-rock-telegraph-line/index.html'),
 'modules/176/index.html': (None,
                            'modules/english/schoolhouse-rock-the-greatest-show-on-earth-the-weather-show/index.html'),
 'modules/177/index.html': (None,
                            'modules/english/schoolhouse-rock-scooter-computer-and-mr-chips-introduction/index.html'),
 'modules/178/index.html': (None,
                            'modules/english/schoolhouse-rock-scooter-computer-and-mr-chips-hardware/index.html'),
 'modules/179/index.html': (None,
                            'modules/english/schoolhouse-rock-scooter-computer-and-mr-chips-software/index.html'),
 'modules/18/index.html': (None, 'modules/english/mad-men-kodak-carousel/index.html'),
 'modules/180/index.html': (None,
                            'modules/english/schoolhouse-rock-scooter-computer-and-mr-chips-number-cruncher/index.html'),
 'modules/181/index.html': (None, 'modules/english/schoolhouse-rock-dollars-and-sense/index.html'),
 'modules/182/index.html': (None, 'modules/english/schoolhouse-rock-tax-man-max/index.html'),
 'modules/183/index.html': (None, 'modules/english/schoolhouse-rock-where-the-money-goes/index.html'),
 'modules/184/index.html': (None, 'modules/english/schoolhouse-rock-7-50-once-a-week/index.html'),
 'modules/185/index.html': (None, 'modules/english/schoolhouse-rock-tyrannosaurus-debt/index.html'),
 'modules/186/index.html': (None, 'modules/english/schoolhouse-rock-this-for-that/index.html'),
 'modules/187/index.html': (None, 'modules/english/schoolhouse-rock-walkin-on-wall-street/index.html'),
 'modules/188/index.html': (None, 'modules/english/schoolhouse-rock-the-check-s-in-the-mail/index.html'),
 'modules/189/index.html': (None, 'modules/english/schoolhouse-rock-report-from-the-north-pole/index.html'),
 'modules/19/index.html': (None, 'modules/english/mad-men-burger-chef/index.html'),
 'modules/190/index.html': (None, 'modules/english/schoolhouse-rock-the-little-things-we-do/index.html'),
 'modules/191/index.html': (None, 'modules/english/schoolhouse-rock-the-trash-can-band/index.html'),
 'modules/192/index.html': (None, 'modules/english/schoolhouse-rock-you-oughta-be-savin-water/index.html'),
 'modules/193/index.html': (None, 'modules/english/schoolhouse-rock-the-rainforest/index.html'),
 'modules/194/index.html': (None, 'modules/english/schoolhouse-rock-save-the-ocean/index.html'),
 'modules/195/index.html': (None, 'modules/english/schoolhouse-rock-fat-cat-blue-the-clean-rivers-song/index.html'),
 'modules/196/index.html': (None, 'modules/english/schoolhouse-rock-a-tiny-urban-zoo/index.html'),
 'modules/197/index.html': (None, 'modules/english/schoolhouse-rock-solar-power-to-the-people/index.html'),
 'modules/198/index.html': (None, 'modules/english/schoolhouse-rock-windy-and-the-windmills/index.html'),
 'modules/199/index.html': (None, 'modules/english/schoolhouse-rock-don-t-be-a-carbon-sasquatch/index.html'),
 'modules/2/index.html': (None, 'modules/english/mad-men-its-toasted/index.html'),
 'modules/20/index.html': (None, 'modules/english/mad-men-life-cereal/index.html'),
 'modules/200/index.html': (None, 'modules/english/schoolhouse-rock-the-3-r-s/index.html'),
 'modules/201/index.html': (None, 'modules/english/ted-ed-what-makes-a-poem-a-poem/index.html'),
 'modules/202/index.html': (None,
                            'modules/english/ted-ed-how-miscommunication-happens-and-how-to-avoid-it/index.html'),
 'modules/203/index.html': (None, 'modules/english/ted-ed-how-to-use-rhetoric-to-get-what-you-want/index.html'),
 'modules/204/index.html': (None, 'modules/english/ted-ed-the-art-of-the-metaphor/index.html'),
 'modules/205/index.html': (None, 'modules/english/ted-ed-what-is-verbal-irony/index.html'),
 'modules/206/index.html': (None, 'modules/english/ted-ed-how-to-write-descriptively/index.html'),
 'modules/207/index.html': (None, 'modules/english/ted-ed-why-we-love-repetition-in-music/index.html'),
 'modules/208/index.html': (None, 'modules/english/ted-ed-can-you-solve-the-bridge-riddle/index.html'),
 'modules/209/index.html': (None, 'modules/english/ted-ed-can-you-solve-the-prisoner-hat-riddle/index.html'),
 'modules/21/index.html': (None, 'modules/english/mad-men-money-is-for/index.html'),
 'modules/210/index.html': (None, 'modules/english/ted-ed-what-makes-something-kafkaesque/index.html'),
 'modules/211/index.html': (None, 'modules/english/ted-ed-how-fiction-can-change-reality/index.html'),
 'modules/212/index.html': (None, 'modules/english/ted-ed-how-interpreters-juggle-two-languages-at-once/index.html'),
 'modules/213/index.html': (None, 'modules/english/ted-ed-why-is-there-a-b-in-doubt/index.html'),
 'modules/214/index.html': (None, 'modules/english/ted-ed-in-on-a-secret-thats-dramatic-irony/index.html'),
 'modules/215/index.html': (None, 'modules/english/ted-ed-how-to-use-a-semicolon/index.html'),
 'modules/216/index.html': (None, 'modules/english/ted-ed-the-pleasure-of-poetic-pattern/index.html'),
 'modules/217/index.html': (None, 'modules/english/nfb-neighbours/index.html'),
 'modules/218/index.html': (None, 'modules/english/nfb-the-big-snit/index.html'),
 'modules/219/index.html': (None, 'modules/english/nfb-the-cat-came-back/index.html'),
 'modules/22/index.html': (None, 'modules/history/beans-kanehsatake/index.html'),
 'modules/220/index.html': (None, 'modules/english/nfb-the-sweater/index.html'),
 'modules/221/index.html': (None, 'modules/english/nfb-the-sand-castle/index.html'),
 'modules/222/index.html': (None, 'modules/english/nfb-begone-dull-care/index.html'),
 'modules/223/index.html': (None, 'modules/english/nfb-log-drivers-waltz/index.html'),
 'modules/224/index.html': (None, 'modules/english/nfb-blackfly/index.html'),
 'modules/225/index.html': (None, 'modules/rome-zulu/index.html'),
 'modules/226/index.html': (None, 'modules/esl/ismo-debt/index.html'),
 'modules/227/index.html': (None, 'modules/esl/ismo-silent/index.html'),
 'modules/228/index.html': (None, 'modules/esl/ismo-won/index.html'),
 'modules/229/index.html': (None, 'modules/esl/ismo-spell/index.html'),
 'modules/230/index.html': (None, 'modules/esl/ismo-shells/index.html'),
 'modules/231/index.html': (None, 'modules/esl/ismo-th/index.html'),
 'modules/232/index.html': (None, 'modules/esl/ismo-r/index.html'),
 'modules/233/index.html': (None, 'modules/esl/ismo-squirrel/index.html'),
 'modules/234/index.html': (None, 'modules/esl/ismo-up/index.html'),
 'modules/235/index.html': (None, 'modules/esl/ismo-salt/index.html'),
 'modules/236/index.html': (None, 'modules/esl/ismo-titles/index.html'),
 'modules/237/index.html': (None, 'modules/esl/ismo-small/index.html'),
 'modules/238/index.html': (None, 'modules/esl/ismo-enough/index.html'),
 'modules/239/index.html': (None, 'modules/esl/ismo-down/index.html'),
 'modules/24/index.html': (None, 'modules/english/playtime-the-door-is-gone/index.html'),
 'modules/240/index.html': (None, 'modules/esl/ismo-help/index.html'),
 'modules/241/index.html': (None, 'modules/esl/ismo-washroom/index.html'),
 'modules/242/index.html': (None, 'modules/esl/ismo-juice/index.html'),
 'modules/243/index.html': (None, 'modules/esl/ismo-honest/index.html'),
 'modules/244/index.html': (None, 'modules/esl/ismo-language/index.html'),
 'modules/245/index.html': (None, 'modules/esl/ismo-ride/index.html'),
 'modules/246/index.html': (None, 'modules/esl/ismo-place/index.html'),
 'modules/247/index.html': (None, 'modules/esl/ismo-bed/index.html'),
 'modules/248/index.html': (None, 'modules/esl/ismo-excited/index.html'),
 'modules/249/index.html': (None, 'modules/esl/ismo-mouse/index.html'),
 'modules/25/index.html': (None, 'modules/philosophy/official-secrets-betrayal/index.html'),
 'modules/250/index.html': (None, 'modules/esl/ismo-doughnut/index.html'),
 'modules/251/index.html': (None, 'modules/esl/ismo-dog/index.html'),
 'modules/252/index.html': (None, 'modules/esl/ismo-vague/index.html'),
 'modules/253/index.html': (None, 'modules/esl/ismo-move/index.html'),
 'modules/254/index.html': (None, 'modules/esl/ismo-they/index.html'),
 'modules/255/index.html': (None, 'modules/esl/ismo-pounds/index.html'),
 'modules/256/index.html': (None, 'modules/esl/ismo-dob/index.html'),
 'modules/257/index.html': (None, 'modules/esl/ismo-initials/index.html'),
 'modules/258/index.html': (None, 'modules/esl/ismo-tip/index.html'),
 'modules/259/index.html': (None, 'modules/esl/ismo-boot/index.html'),
 'modules/26/index.html': (None, 'modules/english/schitts-creek-wine-label/index.html'),
 'modules/260/index.html': (None, 'modules/esl/ismo-restart/index.html'),
 'modules/261/index.html': (None, 'modules/esl/ismo-spot/index.html'),
 'modules/262/index.html': (None, 'modules/esl/ismo-licking/index.html'),
 'modules/263/index.html': (None, 'modules/esl/ismo-wait/index.html'),
 'modules/264/index.html': (None, 'modules/esl/ismo-sleep/index.html'),
 'modules/265/index.html': (None, 'modules/esl/ismo-fish/index.html'),
 'modules/266/index.html': (None, 'modules/esl/ismo-literally/index.html'),
 'modules/267/index.html': (None, 'modules/esl/ismo-heels/index.html'),
 'modules/268/index.html': (None, 'modules/esl/ismo-pole/index.html'),
 'modules/269/index.html': (None, 'modules/esl/ismo-shit/index.html'),
 'modules/27/index.html': (None, 'modules/philosophy/october-sky-what-distance-rules-out/index.html'),
 'modules/270/index.html': (None, 'modules/esl/ismo-know/index.html'),
 'modules/271/index.html': (None, 'modules/esl/ismo-care/index.html'),
 'modules/272/index.html': (None, 'modules/esl/ismo-list/index.html'),
 'modules/273/index.html': (None, 'modules/esl/ismo-ass/index.html'),
 'modules/274/index.html': (None, 'modules/history/history-vs-ramesses-ii/index.html'),
 'modules/275/index.html': (None, 'modules/history/history-vs-alexander-the-great/index.html'),
 'modules/276/index.html': (None, 'modules/history/history-vs-cleopatra/index.html'),
 'modules/277/index.html': (None, 'modules/history/history-vs-augustus/index.html'),
 'modules/278/index.html': (None, 'modules/history/history-vs-genghis-khan/index.html'),
 'modules/279/index.html': (None, 'modules/history/history-vs-tamerlane/index.html'),
 'modules/28/index.html': (None, 'modules/philosophy/minari/index.html'),
 'modules/280/index.html': (None, 'modules/history/history-vs-christopher-columbus/index.html'),
 'modules/281/index.html': (None, 'modules/history/history-vs-henry-viii/index.html'),
 'modules/282/index.html': (None, 'modules/history/history-vs-catherine-the-great/index.html'),
 'modules/283/index.html': (None, 'modules/history/history-vs-marie-antoinette/index.html'),
 'modules/284/index.html': (None, 'modules/history/history-vs-thomas-jefferson/index.html'),
 'modules/285/index.html': (None, 'modules/history/history-vs-napoleon-bonaparte/index.html'),
 'modules/286/index.html': (None, 'modules/history/history-vs-andrew-jackson/index.html'),
 'modules/287/index.html': (None, 'modules/history/history-vs-queen-victoria/index.html'),
 'modules/288/index.html': (None, 'modules/history/history-vs-sigmund-freud/index.html'),
 'modules/289/index.html': (None, 'modules/history/history-vs-vladimir-lenin/index.html'),
 'modules/29/index.html': (None, 'modules/sociology/superstore-training-video/index.html'),
 'modules/290/index.html': (None, 'modules/history/history-vs-che-guevara/index.html'),
 'modules/291/index.html': (None, 'modules/history/history-vs-richard-nixon/index.html'),
 'modules/292/index.html': (None, 'modules/english/short-stories/the-lottery-ticket/index.html'),
 'modules/3/index.html': (None, 'modules/english/children-of-heaven-finish-line/index.html'),
 'modules/30/index.html': (None, 'modules/law/the-fugitive/index.html'),
 'modules/31/index.html': (None, 'modules/economics/the-big-short/index.html'),
 'modules/32/index.html': (None, 'modules/media/network/index.html'),
 'modules/33/index.html': (None, 'modules/english/akeelah-and-the-bee/index.html'),
 'modules/34/index.html': (None, 'modules/english/bend-it-like-beckham/index.html'),
 'modules/35/index.html': (None, 'modules/philosophy/the-good-place-trolley-problem/index.html'),
 'modules/36/index.html': (None, 'modules/english/whale-rider/index.html'),
 'modules/37/index.html': (None, 'modules/media/mad-men-leaving-an-image-out/index.html'),
 'modules/38/index.html': (None, 'modules/media/mad-men-hershey/index.html'),
 'modules/39/index.html': (None, 'modules/english/the-devil-wears-prada/index.html'),
 'modules/4/index.html': (None, 'modules/english/derry-girls-blackboard/index.html'),
 'modules/40/index.html': (None, 'modules/media/the-truman-show-cocoa/index.html'),
 'modules/41/index.html': (None, 'modules/philosophy/moneyball/index.html'),
 'modules/42/index.html': (None, 'modules/history/hidden-figures/index.html'),
 'modules/43/index.html': (None, 'modules/art/look-at-a-painting/index.html'),
 'modules/44/index.html': (None, 'modules/english/the-story-of-an-hour/index.html'),
 'modules/45/index.html': (None, 'modules/science/challenger-hearing/index.html'),
 'modules/46/index.html': (None, 'modules/art/a-portrait-at-work/index.html'),
 'modules/47/index.html': (None, 'modules/english/metaphor-and-evidence/index.html'),
 'modules/48/index.html': (None, 'modules/history/barbarians-roman-tribute/index.html'),
 'modules/49/index.html': (None, 'modules/english/the-black-hole/index.html'),
 'modules/5/index.html': (None, 'modules/english/spider-man-2-train/index.html'),
 'modules/50/index.html': (None, 'modules/history/rabbit-proof-fence/index.html'),
 'modules/51/index.html': (None, 'modules/english/the-tell-tale-heart/index.html'),
 'modules/52/index.html': (None, 'modules/english/snack-attack/index.html'),
 'modules/53/index.html': (None, 'modules/media/points-of-view/index.html'),
 'modules/54/index.html': (None, 'modules/english/wavin-flag/index.html'),
 'modules/55/index.html': (None, 'modules/english/accents/index.html'),
 'modules/56/index.html': (None, 'modules/english/the-road-not-taken/index.html'),
 'modules/57/index.html': (None, 'modules/philosophy/admissions-reasoning/index.html'),
 'modules/58/index.html': (None, 'modules/media/kettle-viewpoint/index.html'),
 'modules/59/index.html': (None, 'modules/media/the-breadwinner/index.html'),
 'modules/6/index.html': (None, 'modules/history/vikings-encounter-on-the-shore/index.html'),
 'modules/60/index.html': (None, 'modules/media/pachinko/index.html'),
 'modules/61/index.html': (None, 'modules/media/the-mountain-of-sgaana/index.html'),
 'modules/62/index.html': (None, 'modules/media/shoplifters/index.html'),
 'modules/63/index.html': (None, 'modules/media/sing-street/index.html'),
 'modules/64/index.html': (None, 'modules/history/el-ministerio-del-tiempo/index.html'),
 'modules/65/index.html': (None, 'modules/media/wadjda/index.html'),
 'modules/66/index.html': (None, 'modules/media/supa-modo/index.html'),
 'modules/67/index.html': (None, 'modules/media/three-thousand/index.html'),
 'modules/68/index.html': (None, 'modules/english/mad-men-what-can-a-resignation-say-that-a-raise-cannot/index.html'),
 'modules/69/index.html': (None, 'modules/english/mad-men-who-gets-to-say-what-a-painting-is-worth/index.html'),
 'modules/7/index.html': (None, 'modules/philosophy/moses-and-the-tablets/index.html'),
 'modules/70/index.html': (None, 'modules/english/mad-men-what-survives-when-an-ad-copies-a-performance/index.html'),
 'modules/71/index.html': (None,
                           'modules/english/mad-men-how-can-a-letter-change-who-a-decision-seems-to-belong-to/index.html'),
 'modules/72/index.html': (None, 'modules/english/mad-men-who-gets-to-set-the-meaning-of-a-public-gesture/index.html'),
 'modules/73/index.html': (None,
                           'modules/english/yes-prime-minister-can-answers-be-accurate-when-the-question-is-leading/index.html'),
 'modules/74/index.html': (None,
                           'modules/english/the-wire-when-does-an-analogy-make-a-rule-look-inevitable/index.html'),
 'modules/75/index.html': (None, 'modules/english/the-bear-what-kind-of-work-deserves-the-bosss-time/index.html'),
 'modules/76/index.html': (None,
                           'modules/english/severance-whose-consent-does-the-person-in-the-room-need/index.html'),
 'modules/77/index.html': (None,
                           'modules/english/star-trek-the-next-generation-who-should-bear-the-burden-of-proving-personhood/index.html'),
 'modules/78/index.html': (None,
                           'modules/english/better-call-saul-what-does-one-successful-test-actually-rule-out/index.html'),
 'modules/79/index.html': (None,
                           'modules/english/abbott-elementary-what-does-a-program-label-do-to-students-outside-it/index.html'),
 'modules/8/index.html': (None, 'modules/history/black-panther-museum/index.html'),
 'modules/80/index.html': (None,
                           'modules/english/parks-and-recreation-how-can-a-technically-defensible-label-mislead/index.html'),
 'modules/81/index.html': (None,
                           'modules/english/monty-pythons-flying-circus-what-does-a-disagreement-need-to-become-an-argument/index.html'),
 'modules/82/index.html': (None,
                           'modules/english/andor-who-gets-to-decide-what-a-cause-may-ask-of-someone/index.html'),
 'modules/83/index.html': (None,
                           'modules/english/a-separation-what-has-a-judge-been-asked-to-choose-between/index.html'),
 'modules/84/index.html': (None,
                           'modules/english/high-and-low-what-changes-when-the-obligation-is-no-longer-to-your-own-child/index.html'),
 'modules/85/index.html': (None,
                           'modules/english/ikiru-how-can-everyone-follow-a-procedure-while-the-problem-stays-still/index.html'),
 'modules/86/index.html': (None, 'modules/english/parasite-how-can-the-same-storm-be-two-different-events/index.html'),
 'modules/88/index.html': (None,
                           'modules/english/modern-times-what-does-a-demonstration-measure-when-it-treats-a-person-as-a-cost/index.html'),
 'modules/89/index.html': (None,
                           'modules/english/american-fiction-what-does-a-shelf-tell-readers-before-they-open-a-book/index.html'),
 'modules/9/index.html': (None, 'modules/law/the-castle-courtroom/index.html'),
 'modules/90/index.html': (None,
                           'modules/english/sorry-to-bother-you-what-does-a-customer-hear-as-confidence-or-authority/index.html'),
 'modules/91/index.html': (None,
                           'modules/english/anatomy-of-a-fall-when-does-an-image-make-a-partial-record-feel-complete/index.html'),
 'modules/92/index.html': (None,
                           'modules/english/the-zone-of-interest-what-does-a-film-make-visible-when-ordinary-vision-is-withheld/index.html'),
 'modules/93/index.html': (None, 'modules/english/ratatouille-when-is-a-memory-relevant-to-judgment/index.html'),
 'modules/94/index.html': (None,
                           'modules/english/inside-out-when-is-listening-a-way-of-helping-someone-move/index.html'),
 'modules/95/index.html': (None,
                           'modules/english/encanto-how-does-a-chorus-turn-separate-stories-into-a-reputation/index.html'),
 'modules/96/index.html': (None,
                           'modules/english/the-truman-show-when-does-someone-have-the-right-to-leave-a-world-built-for-them/index.html'),
 'modules/97/index.html': (None,
                           'modules/english/a-man-for-all-seasons-what-should-a-rule-protect-when-the-accused-is-unpopular/index.html'),
 'modules/98/index.html': (None, 'modules/english/mad-men-can-a-focus-group-create-the-concern-it-reports/index.html'),
 'modules/99/index.html': (None,
                           'modules/english/mad-men-what-can-two-public-marks-let-different-people-see/index.html'),
 'modules/cgc1w/001/index.html': (None, 'modules/cgc1w/lessons/mental-map/index.html'),
 'modules/cgc1w/002/index.html': (None, 'modules/cgc1w/lessons/compass-directions/index.html'),
 'modules/cgc1w/003/index.html': (None, 'modules/cgc1w/sustainability-lens/defining-place/index.html'),
 'modules/cgc1w/004/index.html': (None, 'modules/cgc1w/lessons/map-of-canada/index.html'),
 'modules/cgc1w/005/index.html': (None, 'modules/cgc1w/lessons/labels-legends-and-map-review/index.html'),
 'modules/cgc1w/006/index.html': (None, 'modules/cgc1w/lessons/latitude-longitude/index.html'),
 'modules/cgc1w/007/index.html': (None, 'modules/cgc1w/lessons/canada-time-zones/index.html'),
 'modules/cgc1w/008/index.html': (None, 'modules/cgc1w/sustainability-lens/sense-of-place-questions/index.html'),
 'modules/cgc1w/009/index.html': (None, 'modules/cgc1w/lessons/communities-and-land-use/index.html'),
 'modules/cgc1w/010/index.html': (None, 'modules/cgc1w/sustainability-lens/perspective-lens/index.html'),
 'modules/cgc1w/011/index.html': (None, 'modules/cgc1w/sustainability-lens/listening-and-facilitation/index.html'),
 'modules/cgc1w/012/index.html': (None, 'modules/cgc1w/lessons/map-scale/index.html'),
 'modules/cgc1w/013/index.html': (None, 'modules/cgc1w/lessons/precipitation-types/index.html'),
 'modules/cgc1w/014/index.html': (None, 'modules/cgc1w/lessons/climate-controls/index.html'),
 'modules/cgc1w/015/index.html': (None, 'modules/cgc1w/lessons/mapping-hazards/index.html'),
 'modules/cgc1w/016/index.html': (None, 'modules/cgc1w/lessons/reasons-for-moving/index.html'),
 'modules/cgc1w/017/index.html': (None, 'modules/cgc1w/sustainability-lens/planning-a-move/index.html'),
 'modules/cgc1w/018/index.html': (None, 'modules/cgc1w/sustainability-lens/food-origins/index.html'),
 'modules/cgc1w/019/index.html': (None, 'modules/cgc1w/lessons/build-a-community-model/index.html'),
 'modules/cgc1w/020/index.html': (None, 'modules/cgc1w/sustainability-lens/physical-geography-word-cloud/index.html'),
 'modules/cgc1w/021/index.html': (None, 'modules/cgc1w/sustainability-lens/annotated-maps/index.html'),
 'modules/cgc1w/022/index.html': (None, 'modules/cgc1w/sustainability-lens/sensory-scavenger-hunt/index.html'),
 'modules/cgc1w/023/index.html': (None, 'modules/cgc1w/sustainability-lens/alternate-lenses/index.html'),
 'modules/cgc1w/024/index.html': (None, 'modules/cgc1w/sustainability-lens/immigration-commercials/index.html'),
 'modules/cgc1w/025/index.html': (None, 'modules/cgc1w/lessons/deeply-rooted-film-inquiry/index.html'),
 'modules/cgc1w/026/index.html': (None, 'modules/cgc1w/sustainability-lens/what-is-fair/index.html'),
 'modules/cgc1w/027/index.html': (None, 'modules/cgc1w/sustainability-lens/resources-and-inequality/index.html'),
 'modules/cgc1w/028/index.html': (None, 'modules/cgc1w/lessons/water-footprint/index.html'),
 'modules/cgc1w/029/index.html': (None, 'modules/cgc1w/lessons/class-water-footprint-survey/index.html'),
 'modules/cgc1w/030/index.html': (None, 'modules/cgc1w/lessons/population-calculations/index.html'),
 'modules/cgc1w/031/index.html': (None, 'modules/cgc1w/lessons/historical-causes-of-asian-migration/index.html'),
 'modules/cgc1w/032/index.html': (None, 'modules/cgc1w/lessons/population-pyramid/index.html'),
 'modules/cgc1w/033/index.html': (None, 'modules/cgc1w/lessons/climate-graphs/index.html'),
 'modules/cgc1w/034/index.html': (None, 'modules/cgc1w/lessons/electricity-sources/index.html'),
 'modules/cgc1w/035/index.html': (None, 'modules/cgc1w/lessons/pear-island/index.html'),
 'modules/cgc1w/036/index.html': (None, 'modules/cgc1w/sustainability-lens/new-moves-testimonies/index.html'),
 'modules/cgc1w/037/index.html': (None, 'modules/cgc1w/lessons/black-nova-scotia-and-geographic-place/index.html'),
 'modules/cgc1w/038/index.html': (None, 'modules/cgc1w/sustainability-lens/refugee-needs-and-support/index.html'),
 'modules/cgc1w/039/index.html': (None, 'modules/cgc1w/lessons/new-home-settlement-barriers/index.html'),
 'modules/cgc1w/040/index.html': (None, 'modules/cgc1w/sustainability-lens/lorax-resource-use/index.html'),
 'modules/cgc1w/041/index.html': (None, 'modules/cgc1w/sustainability-lens/local-area-walk/index.html'),
 'modules/cgc1w/042/index.html': (None, 'modules/cgc1w/lessons/planning-parties-and-rightsholders/index.html'),
 'modules/cgc1w/043/index.html': (None, 'modules/cgc1w/lessons/planning-engagement-methods/index.html'),
 'modules/cgc1w/044/index.html': (None, 'modules/cgc1w/lessons/interview-a-planner/index.html'),
 'modules/cgc1w/045/index.html': (None, 'modules/cgc1w/sustainability-lens/physical-environment-mind-map/index.html'),
 'modules/cgc1w/046/index.html': (None, 'modules/cgc1w/lessons/compare-six-population-pyramids/index.html'),
 'modules/cgc1w/047/index.html': (None, 'modules/cgc1w/lessons/census-question-design/index.html'),
 'modules/cgc1w/048/index.html': (None, 'modules/cgc1w/lessons/ice-storm-1998/index.html'),
 'modules/cgc1w/049/index.html': (None, 'modules/cgc1w/lessons/ice-storm-impact-and-recovery/index.html'),
 'modules/cgc1w/050/index.html': (None, 'modules/cgc1w/sustainability-lens/meeting-newcomer-needs/index.html'),
 'modules/cgc1w/051/index.html': (None, 'modules/cgc1w/lessons/asylum-and-international-protection/index.html'),
 'modules/cgc1w/052/index.html': (None,
                                  'modules/cgc1w/lessons/supporting-refugees-in-school-and-community/index.html'),
 'modules/cgc1w/053/index.html': (None, 'modules/cgc1w/sustainability-lens/human-use-of-water/index.html'),
 'modules/cgc1w/054/index.html': (None, 'modules/cgc1w/sustainability-lens/water-as-commodity/index.html'),
 'modules/cgc1w/055/index.html': (None, 'modules/cgc1w/lessons/food-feed-function/index.html'),
 'modules/cgc1w/056/index.html': (None, 'modules/cgc1w/lessons/effects-of-migration/index.html'),
 'modules/cgc1w/057/index.html': (None, 'modules/cgc1w/lessons/chinese-migration-railway-and-community/index.html'),
 'modules/cgc1w/058/index.html': (None, 'modules/cgc1w/lessons/japanese-migration-work-and-community/index.html'),
 'modules/cgc1w/059/index.html': (None, 'modules/cgc1w/lessons/south-asian-migration-and-komagata-maru/index.html'),
 'modules/cgc1w/060/index.html': (None, 'modules/cgc1w/sustainability-lens/debating-local-food/index.html'),
 'modules/cgc1w/061/index.html': (None, 'modules/cgc1w/sustainability-lens/urban-sprawl-markham/index.html'),
 'modules/cgc1w/062/index.html': (None, 'modules/cgc1w/lessons/community-zoning/index.html'),
 'modules/cgc1w/063/index.html': (None, 'modules/cgc1w/lessons/planning-conflict-case-studies/index.html'),
 'modules/cgc1w/064/index.html': (None, 'modules/cgc1w/lessons/design-a-planning-engagement-event/index.html'),
 'modules/cgc1w/065/index.html': (None, 'modules/cgc1w/lessons/planner-field-trip/index.html'),
 'modules/cgc1w/066/index.html': (None, 'modules/cgc1w/lessons/planner-community-walkabout/index.html'),
 'modules/cgc1w/067/index.html': (None, 'modules/cgc1w/lessons/making-a-protection-decision/index.html'),
 'modules/cgc1w/068/index.html': (None, 'modules/cgc1w/lessons/india-china-and-malaya-migration/index.html'),
 'modules/cgc1w/069/index.html': (None,
                                  'modules/cgc1w/sustainability-lens/national-parks-physical-regions/index.html'),
 'modules/cgc1w/070/index.html': (None, 'modules/cgc1w/sustainability-lens/mapping-refugee-origins/index.html'),
 'modules/cgc1w/071/index.html': (None, 'modules/cgc1w/lessons/immigration-and-citizenship/index.html'),
 'modules/cgc1w/072/index.html': (None, 'modules/cgc1w/lessons/renewable-energy-sources/index.html'),
 'modules/cgc1w/073/index.html': (None, 'modules/cgc1w/lessons/diverse-connections-turtle-island/index.html'),
 'modules/cgc1w/074/index.html': (None, 'modules/cgc1w/sustainability-lens/resource-graphic-novel/index.html'),
 'modules/cgc1w/075/index.html': (None, 'modules/cgc1w/sustainability-lens/immigration-system-assessment/index.html'),
 'modules/cgc1w/076/index.html': (None, 'modules/cgc1w/lessons/local-planning-proposal/index.html'),
 'modules/cgc1w/077/index.html': (None, 'modules/cgc1w/lessons/ontario-planning-process/index.html'),
 'modules/cgc1w/078/index.html': (None, 'modules/cgc1w/lessons/plan-a-mock-council-hearing/index.html')}
NEUTRAL = {'modules/239/index.html': ('Lesson 239 · Casual replies · Bookworm Burrows',
                            '<section id="bb-language" aria-label="Language options" data-title="@@TITLE@@">\n'
                            '   <div id="bb-alternative">\n'
                            '   <p class="bb-language-tag">Bookworm Burrows · Lesson 239</p>\n'
                            '   <div id="bb-neutral-title" role="heading" aria-level="1" tabindex="-1">Casual '
                            'replies</div>\n'
                            '   <p>The full lesson includes strong language. This adventure uses everyday words and '
                            'works without the clip.</p>\n'
                            '   <h2>Try the adventure</h2>\n'
                            '   <p>Your crew invites a neighbour to rehearse and offers them a snack. They say “I’m '
                            'down” to the first and “I’m good” to the second. Confirm both choices in plain words '
                            'before making the list.</p>\n'
                            '   <p><b>Bring to your guide</b> · Two checks and the list you would make after the '
                            'replies.</p>\n'
                            '   <p>Set the number of seats and snacks.</p>\n'
                            '   <div class="bb-neutral-paper"><h2>Plan your answer</h2>\n'
                            '   <p>What would you ask the neighbour about each invitation?</p><div '
                            'class="bb-paper-lines" aria-hidden="true"></div>\n'
                            '   <p>Who will come, and how many snacks should you set out?</p><div '
                            'class="bb-paper-lines" aria-hidden="true"></div>\n'
                            '   <p>Which part did you contribute?</p><div class="bb-paper-lines bb-short-lines" '
                            'aria-hidden="true"></div></div>\n'
                            '   <p class="bb-guide-note">Use an invented name or leave the page unsigned. Agree on the '
                            'task with your guide. Show your work on paper or explain it aloud. Your guide can record '
                            'this adventure once on paper. The original lesson is for adults using the '
                            'Teen &amp; Adult edition.</p>\n'
                            '   <div class="bb-lang-choices">@@WORK@@<a href="/modules/">Browse lessons</a><button '
                            'type="button" id="bb-print-alternative" hidden>Print this adventure</button><button '
                            'type="button" id="bb-open-original" hidden>Show the full lesson with strong '
                            'language</button></div>\n'
                            '   <noscript>Use your browser’s Print command for a copy of this adventure. The full '
                            'lesson requires JavaScript.</noscript>\n'
                            '   </div>\n'
                            '   <button id="bb-hide-original" hidden type="button">Return to the neutral '
                            'adventure</button>\n'
                            '   </section>'),
 'modules/261/index.html': ('Lesson 261 · Food idioms · Bookworm Burrows',
                            '<section id="bb-language" aria-label="Language options" data-title="@@TITLE@@">\n'
                            '   <div id="bb-alternative">\n'
                            '   <p class="bb-language-tag">Bookworm Burrows · Lesson 261</p>\n'
                            '   <div id="bb-neutral-title" role="heading" aria-level="1" tabindex="-1">Food '
                            'idioms</div>\n'
                            '   <p>The full lesson includes strong language. This adventure uses everyday words and '
                            'works without the clip.</p>\n'
                            '   <h2>Try the adventure</h2>\n'
                            '   <p>A traveller tells the cook “That hit the spot.” The cook wonders what got hit. '
                            'Explain what the guest means in plain words and write a warmer version for the guest book '
                            'using a detail from the meal.</p>\n'
                            '   <p><b>Bring to your guide</b> · A plain meaning and an original compliment.</p>\n'
                            '   <p>Choose a dish to recommend.</p>\n'
                            '   <div class="bb-neutral-paper"><h2>Plan your answer</h2>\n'
                            '   <p>What did the traveller enjoy?</p><div class="bb-paper-lines" '
                            'aria-hidden="true"></div>\n'
                            '   <p>Write a compliment that would help the cook remember the meal.</p><div '
                            'class="bb-paper-lines" aria-hidden="true"></div>\n'
                            '   <p>Which part did you contribute?</p><div class="bb-paper-lines bb-short-lines" '
                            'aria-hidden="true"></div></div>\n'
                            '   <p class="bb-guide-note">Use an invented name or leave the page unsigned. Agree on the '
                            'task with your guide. Show your work on paper or explain it aloud. Your guide can record '
                            'this adventure once on paper. The original lesson is for adults using the '
                            'Teen &amp; Adult edition.</p>\n'
                            '   <div class="bb-lang-choices">@@WORK@@<a href="/modules/">Browse lessons</a><button '
                            'type="button" id="bb-print-alternative" hidden>Print this adventure</button><button '
                            'type="button" id="bb-open-original" hidden>Show the full lesson with strong '
                            'language</button></div>\n'
                            '   <noscript>Use your browser’s Print command for a copy of this adventure. The full '
                            'lesson requires JavaScript.</noscript>\n'
                            '   </div>\n'
                            '   <button id="bb-hide-original" hidden type="button">Return to the neutral '
                            'adventure</button>\n'
                            '   </section>'),
 'modules/262/index.html': ('Lesson 262 · Choosing a compliment · Bookworm Burrows',
                            '<section id="bb-language" aria-label="Language options" data-title="@@TITLE@@">\n'
                            '   <div id="bb-alternative">\n'
                            '   <p class="bb-language-tag">Bookworm Burrows · Lesson 262</p>\n'
                            '   <div id="bb-neutral-title" role="heading" aria-level="1" tabindex="-1">Choosing a '
                            'compliment</div>\n'
                            '   <p>The full lesson includes strong language. This adventure uses everyday words and '
                            'works without the clip.</p>\n'
                            '   <h2>Try the adventure</h2>\n'
                            '   <p>Your crew reviews a meal and a shadow play. Give each a compliment that names a '
                            'feature the maker could recognize. Swap the compliments and explain why one now sounds '
                            'odd.</p>\n'
                            '   <p><b>Bring to your guide</b> · Two specific compliments and one awkward swap.</p>\n'
                            '   <p>Choose a quotation for the playbill.</p>\n'
                            '   <div class="bb-neutral-paper"><h2>Plan your answer</h2>\n'
                            '   <p>Write one compliment for the meal and one for the shadow play.</p><div '
                            'class="bb-paper-lines" aria-hidden="true"></div>\n'
                            '   <p>Swap the compliments. Which detail no longer fits?</p><div class="bb-paper-lines" '
                            'aria-hidden="true"></div>\n'
                            '   <p>Which part did you contribute?</p><div class="bb-paper-lines bb-short-lines" '
                            'aria-hidden="true"></div></div>\n'
                            '   <p class="bb-guide-note">Use an invented name or leave the page unsigned. Agree on the '
                            'task with your guide. Show your work on paper or explain it aloud. Your guide can record '
                            'this adventure once on paper. The original lesson is for adults using the '
                            'Teen &amp; Adult edition.</p>\n'
                            '   <div class="bb-lang-choices">@@WORK@@<a href="/modules/">Browse lessons</a><button '
                            'type="button" id="bb-print-alternative" hidden>Print this adventure</button><button '
                            'type="button" id="bb-open-original" hidden>Show the full lesson with strong '
                            'language</button></div>\n'
                            '   <noscript>Use your browser’s Print command for a copy of this adventure. The full '
                            'lesson requires JavaScript.</noscript>\n'
                            '   </div>\n'
                            '   <button id="bb-hide-original" hidden type="button">Return to the neutral '
                            'adventure</button>\n'
                            '   </section>'),
 'modules/269/index.html': ('Lesson 269 · Articles in slang · Bookworm Burrows',
                            '<section id="bb-language" aria-label="Language options" data-title="@@TITLE@@">\n'
                            '   <div id="bb-alternative">\n'
                            '   <p class="bb-language-tag">Bookworm Burrows · Lesson 269</p>\n'
                            '   <div id="bb-neutral-title" role="heading" aria-level="1" tabindex="-1">Articles in '
                            'slang</div>\n'
                            '   <p>The full lesson includes strong language. This adventure uses everyday words and '
                            'works without the clip.</p>\n'
                            '   <h2>Try the adventure</h2>\n'
                            '   <p>The critic’s recording drops a tiny word before the last noun. Someone heard '
                            'praise, someone else heard criticism. Ask the critic to restate the verdict in plain '
                            'language. Write a headline for each possible reply.</p>\n'
                            '   <p><b>Bring to your guide</b> · A neutral question and two conditional headlines.</p>\n'
                            '   <p>Hold the town bulletin until the critic answers.</p>\n'
                            '   <div class="bb-neutral-paper"><h2>Plan your answer</h2>\n'
                            '   <p>How could you check what the critic meant?</p><div class="bb-paper-lines" '
                            'aria-hidden="true"></div>\n'
                            '   <p>Write one headline for each possible verdict.</p><div class="bb-paper-lines" '
                            'aria-hidden="true"></div>\n'
                            '   <p>Which part did you contribute?</p><div class="bb-paper-lines bb-short-lines" '
                            'aria-hidden="true"></div></div>\n'
                            '   <p class="bb-guide-note">Use an invented name or leave the page unsigned. Agree on the '
                            'task with your guide. Show your work on paper or explain it aloud. Your guide can record '
                            'this adventure once on paper. The original lesson is for adults using the '
                            'Teen &amp; Adult edition.</p>\n'
                            '   <div class="bb-lang-choices">@@WORK@@<a href="/modules/">Browse lessons</a><button '
                            'type="button" id="bb-print-alternative" hidden>Print this adventure</button><button '
                            'type="button" id="bb-open-original" hidden>Show the full lesson with strong '
                            'language</button></div>\n'
                            '   <noscript>Use your browser’s Print command for a copy of this adventure. The full '
                            'lesson requires JavaScript.</noscript>\n'
                            '   </div>\n'
                            '   <button id="bb-hide-original" hidden type="button">Return to the neutral '
                            'adventure</button>\n'
                            '   </section>'),
 'modules/270/index.html': ('Lesson 270 · Knowledge and negation · Bookworm Burrows',
                            '<section id="bb-language" aria-label="Language options" data-title="@@TITLE@@">\n'
                            '   <div id="bb-alternative">\n'
                            '   <p class="bb-language-tag">Bookworm Burrows · Lesson 270</p>\n'
                            '   <div id="bb-neutral-title" role="heading" aria-level="1" tabindex="-1">Knowledge and '
                            'negation</div>\n'
                            '   <p>The full lesson includes strong language. This adventure uses everyday words and '
                            'works without the clip.</p>\n'
                            '   <h2>Try the adventure</h2>\n'
                            '   <p>One scout says Jo knows the caves well. Another says Jo knows nothing about the '
                            'tides. Combine both reports into a recommendation for a coastal search. What task would '
                            'still need another helper?</p>\n'
                            '   <p><b>Bring to your guide</b> · A balanced briefing assigning one role and leaving one '
                            'gap.</p>\n'
                            '   <p>Choose the next person to consult.</p>\n'
                            '   <div class="bb-neutral-paper"><h2>Plan your answer</h2>\n'
                            '   <p>Which part of the journey could Jo lead?</p><div class="bb-paper-lines" '
                            'aria-hidden="true"></div>\n'
                            '   <p>Which part calls for another helper? Explain your decision.</p><div '
                            'class="bb-paper-lines" aria-hidden="true"></div>\n'
                            '   <p>Which part did you contribute?</p><div class="bb-paper-lines bb-short-lines" '
                            'aria-hidden="true"></div></div>\n'
                            '   <p class="bb-guide-note">Use an invented name or leave the page unsigned. Agree on the '
                            'task with your guide. Show your work on paper or explain it aloud. Your guide can record '
                            'this adventure once on paper. The original lesson is for adults using the '
                            'Teen &amp; Adult edition.</p>\n'
                            '   <div class="bb-lang-choices">@@WORK@@<a href="/modules/">Browse lessons</a><button '
                            'type="button" id="bb-print-alternative" hidden>Print this adventure</button><button '
                            'type="button" id="bb-open-original" hidden>Show the full lesson with strong '
                            'language</button></div>\n'
                            '   <noscript>Use your browser’s Print command for a copy of this adventure. The full '
                            'lesson requires JavaScript.</noscript>\n'
                            '   </div>\n'
                            '   <button id="bb-hide-original" hidden type="button">Return to the neutral '
                            'adventure</button>\n'
                            '   </section>'),
 'modules/271/index.html': ('Lesson 271 · Caring and criticism · Bookworm Burrows',
                            '<section id="bb-language" aria-label="Language options" data-title="@@TITLE@@">\n'
                            '   <div id="bb-alternative">\n'
                            '   <p class="bb-language-tag">Bookworm Burrows · Lesson 271</p>\n'
                            '   <div id="bb-neutral-title" role="heading" aria-level="1" tabindex="-1">Caring and '
                            'criticism</div>\n'
                            '   <p>The full lesson includes strong language. This adventure uses everyday words and '
                            'works without the clip.</p>\n'
                            '   <h2>Try the adventure</h2>\n'
                            '   <p>A cook cares deeply about the feast and criticizes your crew’s delay. Write a reply '
                            'that acknowledges the concern without accepting an unfair accusation. Suggest one change '
                            'both sides could inspect.</p>\n'
                            '   <p><b>Bring to your guide</b> · A response, a disputed point and a checkable '
                            'change.</p>\n'
                            '   <p>Agree on a new kitchen handoff.</p>\n'
                            '   <div class="bb-neutral-paper"><h2>Plan your answer</h2>\n'
                            '   <p>What does the cook care about? Which claim would you question?</p><div '
                            'class="bb-paper-lines" aria-hidden="true"></div>\n'
                            '   <p>Reply to the cook and suggest a change both sides can check.</p><div '
                            'class="bb-paper-lines" aria-hidden="true"></div>\n'
                            '   <p>Which part did you contribute?</p><div class="bb-paper-lines bb-short-lines" '
                            'aria-hidden="true"></div></div>\n'
                            '   <p class="bb-guide-note">Use an invented name or leave the page unsigned. Agree on the '
                            'task with your guide. Show your work on paper or explain it aloud. Your guide can record '
                            'this adventure once on paper. The original lesson is for adults using the '
                            'Teen &amp; Adult edition.</p>\n'
                            '   <div class="bb-lang-choices">@@WORK@@<a href="/modules/">Browse lessons</a><button '
                            'type="button" id="bb-print-alternative" hidden>Print this adventure</button><button '
                            'type="button" id="bb-open-original" hidden>Show the full lesson with strong '
                            'language</button></div>\n'
                            '   <noscript>Use your browser’s Print command for a copy of this adventure. The full '
                            'lesson requires JavaScript.</noscript>\n'
                            '   </div>\n'
                            '   <button id="bb-hide-original" hidden type="button">Return to the neutral '
                            'adventure</button>\n'
                            '   </section>'),
 'modules/272/index.html': ('Lesson 272 · Vague lists · Bookworm Burrows',
                            '<section id="bb-language" aria-label="Language options" data-title="@@TITLE@@">\n'
                            '   <div id="bb-alternative">\n'
                            '   <p class="bb-language-tag">Bookworm Burrows · Lesson 272</p>\n'
                            '   <div id="bb-neutral-title" role="heading" aria-level="1" tabindex="-1">Vague '
                            'lists</div>\n'
                            '   <p>The full lesson includes strong language. This adventure uses everyday words and '
                            'works without the clip.</p>\n'
                            '   <h2>Try the adventure</h2>\n'
                            '   <p>A supply order says “rope, paper and so on”. Ask two questions about quantities and '
                            'missing items. Invent replies, then produce a packing list another player can '
                            'follow.</p>\n'
                            '   <p><b>Bring to your guide</b> · Two clarifications and a final counted list.</p>\n'
                            '   <p>Decide whether another trip is needed.</p>\n'
                            '   <div class="bb-neutral-paper"><h2>Plan your answer</h2>\n'
                            '   <p>What could be missing from the list?</p><div class="bb-paper-lines" '
                            'aria-hidden="true"></div>\n'
                            '   <p>Rewrite the order. How could someone check that it is complete?</p><div '
                            'class="bb-paper-lines" aria-hidden="true"></div>\n'
                            '   <p>Which part did you contribute?</p><div class="bb-paper-lines bb-short-lines" '
                            'aria-hidden="true"></div></div>\n'
                            '   <p class="bb-guide-note">Use an invented name or leave the page unsigned. Agree on the '
                            'task with your guide. Show your work on paper or explain it aloud. Your guide can record '
                            'this adventure once on paper. The original lesson is for adults using the '
                            'Teen &amp; Adult edition.</p>\n'
                            '   <div class="bb-lang-choices">@@WORK@@<a href="/modules/">Browse lessons</a><button '
                            'type="button" id="bb-print-alternative" hidden>Print this adventure</button><button '
                            'type="button" id="bb-open-original" hidden>Show the full lesson with strong '
                            'language</button></div>\n'
                            '   <noscript>Use your browser’s Print command for a copy of this adventure. The full '
                            'lesson requires JavaScript.</noscript>\n'
                            '   </div>\n'
                            '   <button id="bb-hide-original" hidden type="button">Return to the neutral '
                            'adventure</button>\n'
                            '   </section>'),
 'modules/273/index.html': ('Lesson 273 · Emphasis and insults · Bookworm Burrows',
                            '<section id="bb-language" aria-label="Language options" data-title="@@TITLE@@">\n'
                            '   <div id="bb-alternative">\n'
                            '   <p class="bb-language-tag">Bookworm Burrows · Lesson 273</p>\n'
                            '   <div id="bb-neutral-title" role="heading" aria-level="1" tabindex="-1">Emphasis and '
                            'insults</div>\n'
                            '   <p>The full lesson includes strong language. This adventure uses everyday words and '
                            'works without the clip.</p>\n'
                            '   <h2>Try the adventure</h2>\n'
                            '   <p>The crowd cheers a daring leap and mocks the person who missed. Turn the chant into '
                            'an energetic commentary about the two actions without insulting either performer.</p>\n'
                            '   <p><b>Bring to your guide</b> · Two lines and one word that adds emphasis.</p>\n'
                            '   <p>Choose the announcement for the next round.</p>\n'
                            '   <div class="bb-neutral-paper"><h2>Plan your answer</h2>\n'
                            '   <p>What did the person actually do?</p><div class="bb-paper-lines" '
                            'aria-hidden="true"></div>\n'
                            '   <p>Rewrite the praise using a precise action. Read it aloud.</p><div '
                            'class="bb-paper-lines" aria-hidden="true"></div>\n'
                            '   <p>Which part did you contribute?</p><div class="bb-paper-lines bb-short-lines" '
                            'aria-hidden="true"></div></div>\n'
                            '   <p class="bb-guide-note">Use an invented name or leave the page unsigned. Agree on the '
                            'task with your guide. Show your work on paper or explain it aloud. Your guide can record '
                            'this adventure once on paper. The original lesson is for adults using the '
                            'Teen &amp; Adult edition.</p>\n'
                            '   <div class="bb-lang-choices">@@WORK@@<a href="/modules/">Browse lessons</a><button '
                            'type="button" id="bb-print-alternative" hidden>Print this adventure</button><button '
                            'type="button" id="bb-open-original" hidden>Show the full lesson with strong '
                            'language</button></div>\n'
                            '   <noscript>Use your browser’s Print command for a copy of this adventure. The full '
                            'lesson requires JavaScript.</noscript>\n'
                            '   </div>\n'
                            '   <button id="bb-hide-original" hidden type="button">Return to the neutral '
                            'adventure</button>\n'
                            '   </section>')}
HANDOFF_JS = r'''/* bb-account-handoff-v1 */
;(() => {
  'use strict';
  const panel = document.querySelector('.bb-finish');
  const mark = document.querySelector('[data-mark-lesson]');
  if (!panel) return;

  const online = location.protocol === 'https:' || location.protocol === 'http:';
  const practice = Array.from(document.querySelectorAll('#practice-set .lesson-step textarea[id^="attempt-"]'));
  const options = document.querySelectorAll('.bb-path .bb-choose');
  const key = 'bb.pending.v1';
  const limit = 12000;
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  function follow(button, index) {
    const path = button.closest('.bb-path');
    const account = path.querySelector('a[data-bb-account]');
    const id = path.dataset.bbPath;
    const dest = new URL(account.href);
    if (dest.origin !== location.origin || dest.hash !== '#task=' + id) return;
    const group = el('fieldset', '', 'bb-picker');
    group.hidden = true;
    group.id = 'bb-picker-' + index;
    const tip = el('p', '', 'bb-feedback');
    tip.setAttribute('role', 'status');
    button.setAttribute('aria-controls', group.id);
    button.hidden = false;
    const submit = el('button', 'Continue with selected answers', 'bb-send');
    submit.type = 'button';
    path.after(group);
    group.after(tip);
    // Keep selection controls out of the existing lesson autosave, print and completion logic.
    group.addEventListener('input', e => e.stopPropagation());
    group.addEventListener('change', e => e.stopPropagation());
    let choices = [];
    function reset() {
      group.hidden = true;
      group.replaceChildren();
      tip.textContent = '';
      choices = [];
      button.setAttribute('aria-expanded', 'false');
    }
    reset();
    button.addEventListener('click', () => {
      const show = group.hidden;
      reset();
      if (!show) return;
      for (const field of practice) {
        const text = field.value.trim();
        if (!text) continue;
        const title = field.closest('.lesson-step').querySelector('summary');
        const label = Array.from(title?.childNodes||[], n => n.textContent.trim()).join(' ').trim() || 'Practice answer';
        const pick = el('input');
        pick.type = 'checkbox';
        pick.autocomplete = 'off';
        choices.push({pick, field, text, label});
      }
      if (!choices.length) {
        tip.textContent = 'Write a practice answer first. If you worked on paper, you can show it to your guide.';
        return;
      }
      group.append(el('legend', 'Which answers do you want to bring?'));
      for (const {pick, label, text} of choices) {
        const line = el('label');
        const body = el('span');
        body.append(el('strong', label), el('span', text.length > 112 ? text.slice(0, 110) + '…' : text));
        line.append(pick, body);
        group.append(line);
      }
      group.append(el('p', 'The selected answers travel in this tab. Review them before you submit. Leave out names and contact details.'), submit);
      group.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      choices[0].pick.focus();
    });
    submit.addEventListener('click', () => {
      const selected = choices.filter(c => c.pick.checked);
      if (!selected.length) {
        tip.textContent = 'Select at least one answer to bring.';
        return;
      }
      if (selected.some(c => c.field.value.trim() !== c.text)) {
        reset();
        tip.textContent = 'An answer changed. Choose again to review it.';
        button.focus();
        return;
      }
      const response = selected.map(c => c.label + '\n' + c.text).join('\n\n');
      if (response.length > limit) {
        tip.textContent = 'The selection exceeds 12,000 characters. Choose fewer answers or copy a shorter passage.';
        return;
      }
      try {
        if (sessionStorage.getItem(key)) {
          tip.textContent = 'Another selection is waiting. Review it in your account before bringing more answers.';
          return;
        }
        const payload = JSON.stringify({id, response, who: sessionStorage.getItem('bb.bound.who') || ''});
        sessionStorage.setItem(key, payload);
        if (sessionStorage.getItem(key) !== payload) throw Error();
      } catch {
        tip.textContent = 'This browser cannot carry answers to the next page. Copy the answers you want, then choose Create or continue a character and paste them there.';
        return;
      }
      try {
        location.assign(dest.href);
      } catch {
        try { sessionStorage.removeItem(key); } catch {}
        tip.textContent = 'Could not open the next page. Copy your answers before leaving.';
      }
    });
    for (const field of practice) field.addEventListener('input', reset);
    window.addEventListener('pagehide', reset);
    window.addEventListener('storage', e => { if (!e.key || e.key === 'bb.privacy.v1') reset(); });
  }
  if (online) { if (practice.length) options.forEach(follow); }
  else {
    for (const box of document.querySelectorAll('#bb .bb-path, .bb-finish .bb-path, .bb-also')) box.hidden = true;
    for (const note of document.querySelectorAll('.bb-offline')) note.hidden = false;
  }
  if (!mark) return;
  const reflect = () => { panel.hidden = mark.getAttribute('aria-pressed') !== 'true'; };
  reflect();
  // Respect the existing completion checks. Failed quiz checks never show the handoff.
  mark.addEventListener('click', () => {
    queueMicrotask(() => {
      reflect();
      if (!panel.hidden) panel.querySelector('h2').focus();
    });
  });
  new MutationObserver(reflect).observe(mark, {attributes:true, attributeFilter:['aria-pressed']});
  window.addEventListener('pageshow', reflect);
})();
'''
HANDOFF_CSS = r'''.route-note,.ss-mission{color:var(--study-ink,inherit);font:inherit;max-width:100%;margin:1.5rem 0;padding:1rem 1.2rem;border-left:4px solid var(--study-accent,#25664e);background:var(--study-quiet-panel,#eaf0e8);border-radius:0 .55rem .55rem 0;overflow-wrap:anywhere;scroll-margin-top:1rem}
.route-note h2,.route-note h3,.ss-mission h2{font:600 clamp(1.23rem,2.6vw,1.62rem)/1.22 Georgia,serif;letter-spacing:0;margin:.1em 0 .4em}
.route-note p,.ss-mission p{margin:.45rem 0;line-height:1.55;max-width:78ch}
.route-note details,.ss-mission details{background:transparent;color:inherit;border:0;border-top:1px solid var(--study-line,#a1aca7);padding:.75rem 0 .25rem;margin-top:.8rem}
.route-note details summary,.ss-mission details summary{font-weight:650;cursor:pointer;margin:0;padding:0}
.route-note table{width:100%;border-collapse:collapse;font-size:.95rem}
.route-note td,.route-note th{padding:.3rem .45rem;border-bottom:1px solid var(--study-line,#a1aca7)}
.ss-mission .edition-links,.ss-editions{display:flex;gap:.55rem;align-items:center;flex-wrap:wrap;margin:.85rem 0 .35rem}
.ss-mission .edition-links a,.ss-editions a{padding:.58rem .88rem;display:inline-flex;align-items:center;justify-content:center;min-height:44px;text-decoration:none;background:var(--study-accent,#154e3c);color:var(--study-accent-ink,#fffdf7);font:600 .92rem/1.3 system-ui;border-radius:5px}
.ss-mission .edition-links a:hover,.ss-editions a:hover{box-shadow:0 0 0 2px var(--study-panel,#fffdf7),0 0 0 4px var(--study-accent,#154e3c)}
.ss-mission .ss-action{font-weight:650;margin-top:1.1rem}
.ss-mission .bb-hint,.ss-mission .bb-copy-status{font:400 .92rem/1.55 system-ui,sans-serif}
.ss-mission .bb-take{margin-top:.85rem}
.ss-mission [data-bb-copy]{cursor:pointer;min-height:42px;border:1px solid currentColor;border-radius:.4rem;font:600 .9rem system-ui,sans-serif;color:inherit;background:transparent;padding:.6rem .9rem}
.ss-mission [data-bb-copy]:hover,.ss-mission [data-bb-copy]:focus-visible{background:var(--study-panel,#fffef5)}
#bb .edition-links a{box-sizing:border-box;line-height:1.5}
/* bb-account-handoff-v1 */
.bb-finish {
  color:var(--study-ink,#162e25);
  background:var(--study-quiet-panel,#eaf0e8);
  border:1px solid var(--study-line,#acbfb5);
  border-radius:.7rem;
  padding:clamp(.9rem,3vw,1.35rem);
  margin-block:1.2rem 1.8rem;
  max-width:100%;
  overflow-wrap:anywhere;
  box-sizing:border-box;
}
.bb-finish h2 {
  color:inherit;
  font:600 clamp(1.25rem,3vw,1.8rem)/1.25 Georgia,serif;
  margin:.1rem 0 .4rem;
  letter-spacing:normal;
  scroll-margin-block:6rem;
}
.bb-finish p,.bb-picker p,.bb-feedback {margin:.45rem 0;max-width:70ch;line-height:1.55}
.bb-finish .bb-also,.bb-path {display:flex;flex-wrap:wrap;align-items:center;gap:.55rem .9rem;margin:.8rem 0}
.bb-finish .bb-also,.bb-finish .bb-guest-link,.bb-path,.bb-picker {
  color:inherit;
  font:500 .96rem/1.45 system-ui,sans-serif;
}
.bb-finish a.bb-extra,.bb-finish a.bb-guest-link {color:inherit;text-underline-offset:.2em}
:is(.bb-finish,#bb) :is(.bb-path a.bb-hero-go,.bb-picker .bb-send,.bb-path .bb-choose) {
  display:inline-flex;align-items:center;
  font:600 .94rem/1.35 system-ui,sans-serif;
  min-height:44px;max-width:100%;
  padding:.6rem .85rem;
  border-radius:.4rem;
  background:var(--study-accent,#154e3c);
  color:var(--study-accent-ink,#fffdf7);
  text-decoration:none;text-align:left;
  cursor:pointer;
  border:1px solid transparent;
  box-sizing:border-box;
  white-space:normal;
}
:is(.bb-finish,#bb) .bb-path .bb-choose {border-color:currentColor;background:transparent;color:inherit}
:is(.bb-finish,#bb) :is(a,button):hover {text-decoration:underline;text-underline-offset:.19em}
:is(.bb-finish,#bb) :is(a,button,input,h2):focus-visible {outline:3px solid var(--study-accent,#154e3c);outline-offset:3px}
:is(.bb-finish,#bb) .bb-picker {
  border:1px solid var(--study-line,#acbfb5);
  border-radius:.4rem;
  padding:.8rem;
  min-width:0;
  margin:.85rem 0;
  overflow-wrap:anywhere;
}
:is(.bb-finish,#bb) .bb-picker legend {font-weight:650;color:inherit;padding-inline:.32rem;max-width:95%}
:is(.bb-finish,#bb) .bb-picker label {
  display:flex;align-items:start;gap:.7rem;min-height:44px;
  font:inherit;cursor:pointer;color:inherit;
  margin:0;padding:.55rem .1rem;
  border-bottom:1px solid var(--study-line,#acbfb5);
}
.bb-picker label span {display:block;min-width:0}
:is(.bb-finish,#bb) .bb-picker input[type=checkbox] {
  width:1.2rem;height:1.2rem;flex:none;
  margin:.12rem 0 0;accent-color:var(--study-accent,#154e3c);
}
:is(.bb-finish,#bb) .bb-picker p {font-size:.9rem;margin:.7rem 0}
.bb-feedback:empty {display:none}
#bb-guest {scroll-margin-top:5rem}
@media print {.bb-finish{display:none!important}}

.ss-more-work {display:flex;flex-wrap:wrap;gap:.55rem 1.05rem;margin-block:.85rem;line-height:1.5;font:600 1rem/1.5 system-ui;overflow-wrap:anywhere}
.ss-more-work a {text-decoration:underline;text-underline-offset:.2em}
#bb [hidden],.bb-finish[hidden]{display:none!important}
@media print{.ss-more-work,#bb.ss-mission,.bb-finish{display:none!important}}
'''
LANG_JS = r'''(() => {
  'use strict';
  const gate = document.getElementById('bb-language');
  if (!gate) return;
  const show = document.getElementById('bb-open-original');
  const hide = document.getElementById('bb-hide-original');
  const safeTitle = document.title;
  const original = [...document.querySelectorAll('body > [data-bb-source]')];
  const paper = document.getElementById('bb-print-alternative');
  if(paper){
    paper.hidden=false;
    paper.addEventListener('click',()=>{if(!show.hidden)window.print()});
  }
  const reset = () => {
    document.body.removeAttribute('data-bb-original');
    for(const node of original)node.hidden=true;
    gate.querySelector('#bb-alternative').hidden=false;
    document.title = safeTitle;
    show.hidden = false;
    hide.hidden = true;
  };
  reset();
  show.addEventListener('click', () => {
    document.body.setAttribute('data-bb-original', '');
    gate.querySelector('#bb-alternative').hidden=true;
    for(const node of original)node.hidden=false;
    document.title = gate.dataset.title;
    show.hidden = true;
    hide.hidden = false;
    hide.focus({preventScroll:true});
    const target = document.getElementById(location.hash.slice(1));
    if(target && !gate.contains(target)) target.scrollIntoView({block:'start'});
    else window.scrollTo(0,0);
  });
  hide.addEventListener('click', () => {
    reset();
    document.getElementById('bb-neutral-title').focus({preventScroll:true});
    window.scrollTo(0,0);
  });
  window.addEventListener('storage',e=>{if(e.key==='bb.privacy.v1'||e.key===null)reset()});
  window.addEventListener('pagehide',reset);
  window.addEventListener('pageshow',e=>{if(e.persisted)reset()});
})();
'''
LANG_CSS = r'''html body:not([data-bb-original]) > :not(#bb-language):not(#indraLayer),
html body[data-bb-original] #bb-alternative,
html body #bb-language [hidden]{display:none!important}
html body:not([data-bb-original]){display:block!important;overflow:auto!important;background:#f9f3e6;color:#262624}
#bb-language{font:1.1rem/1.52 Georgia,serif;color:#262624;max-width:44rem;margin:auto;padding:clamp(1.1rem,4vw,3rem);overflow-wrap:anywhere}
#bb-language .bb-language-tag,#bb-language .bb-guide-note{font:1rem/1.5 system-ui,sans-serif;color:#494335}
#bb-language #bb-neutral-title{font:600 clamp(1.8rem,6vw,3rem)/1.15 Georgia,serif;letter-spacing:-.02em;color:#253a32}
#bb-language h2{color:#61401c;font:600 1.34rem/1.4 Georgia,serif;margin-top:1.4rem}
#bb-language p{color:#262624;font-size:inherit;line-height:inherit;margin:1rem 0}
#bb-language .bb-lang-choices{display:flex;flex-wrap:wrap;align-items:center;gap:1rem}
#bb-language button,#bb-language a{font:600 1rem/1.4 system-ui,sans-serif;letter-spacing:normal;cursor:pointer;padding:.7rem;border:1px solid #285143;border-radius:.35rem;white-space:normal;height:auto;max-width:100%;color:#234137;background:#fcfbf4}
#bb-language a{color:#fff;background:#234137}
#bb-language button:focus-visible,#bb-language a:focus-visible{outline:3px solid #b04900;outline-offset:3px}
html body[data-bb-original] #bb-language{padding:.65rem;text-align:center}
@media print{html body:not([data-bb-original]) #bb-language .bb-lang-choices,html body[data-bb-original] #bb-language{display:none!important}}
@media screen{
 #bb-language button#bb-open-original{font-weight:400}
 #bb-language .bb-neutral-paper{background:#fffaf0;border-left:3px solid #aca081;padding:.1rem 1rem;margin:1rem 0}
}
@media print{
 html body:not([data-bb-original]){display:block!important;background:white!important;color:black!important;overflow:visible!important;padding:0!important;margin:0!important}
 html body:not([data-bb-original]) #bb-language{display:block!important;width:auto!important;max-width:none!important;padding:0!important;color:black!important;font:12pt/1.25 Georgia,serif!important}
 #bb-language #bb-alternative{display:block!important}
 #bb-language #bb-alternative *{color:black!important}
 #bb-language #bb-neutral-title{font:700 18pt/1.1 Georgia,serif!important;margin-bottom:8pt}
 #bb-language #bb-alternative p{font:12pt/1.25 Georgia,serif!important;margin:6pt 0!important}
 #bb-language #bb-alternative h2{font:700 13pt/1.25 Georgia,serif!important;margin:8pt 0 4pt!important}
 #bb-language #bb-alternative .bb-guide-note,#bb-language #bb-alternative .bb-language-tag{font:10pt/1.35 system-ui,sans-serif!important}
 #bb-language #bb-alternative .bb-paper-lines{display:block;height:66pt;border-bottom:1px solid #555;position:relative}
 #bb-language #bb-alternative .bb-paper-lines:not(.bb-short-lines)::before,#bb-language #bb-alternative .bb-paper-lines:not(.bb-short-lines)::after{content:"";position:absolute;inset:22pt 0 auto;border-bottom:1px solid #555}
 #bb-language #bb-alternative .bb-paper-lines:not(.bb-short-lines)::after{top:44pt}
 #bb-language #bb-alternative .bb-short-lines{height:22pt}
 #bb-language noscript{display:none!important}
}
'''

MARK = '<!-- ss-lesson-assignment-v15 -->'
LABELS = ('practice','adventure','inquiry')
ASSETS = {
    'ss-bb-lesson-v15.css': HANDOFF_CSS,
    'ss-bb-lesson-v15.js': HANDOFF_JS,
    'ss-bb-language-v15.css': LANG_CSS,
    'ss-bb-language-v15.js': LANG_JS,
}

def _groups(tasks):
    pages={}
    for page,(sheet,alias) in WORK.items():
        code=page.split('/')[-2]
        slug=('cgc1w-' if page.startswith('modules/cgc1w/') else '')+code.zfill(3)
        keys=['ss-'+slug+'-'+kind for kind in LABELS]
        if keys[-1] not in tasks:keys.pop()
        for key in keys:
            if tasks[key]['page'] != page or bool(tasks[key]['flagged'])!=(page in NEUTRAL):
                raise ValueError('Assignment mismatch '+key)
        pages[page]=keys
    if len(pages)!=366 or sum(map(len,pages.values()))!=738:
        raise ValueError('Expected 366 lessons and 738 assignments')
    return pages

def _account(key,label,css='bb-hero-go'):
    return f'<a data-bb-account class="{css}" href="/bb/play/account/#task={key}">{escape(label)}</a>'

def _path(key,label,practice):
    choose='<button class="bb-choose" type="button" hidden>Choose answers to bring</button>' if practice else ''
    return f'<div class="bb-path" data-bb-path="{key}">'+_account(key,label)+choose+'</div>'

def _mission(page,keys,tasks,skills):
    base=tasks[keys[0]]
    body=['<section class="ss-mission" id="bb" aria-labelledby="bb-title"><h2 id="bb-title">Bookworm Burrows</h2>']
    if base['flagged']:
        body.append('<p>The original lesson is for adults using the Teen &amp; Adult edition. The everyday English adventure is also available on paper.</p>')
    body.append('<p>Choose an assignment and keep your response with your character. Your guide can review it with you in class.</p>')
    for key in keys:
        item=tasks[key]
        title=escape(item['kind'])
        skill=escape(skills[item['targets']]['name'])
        body.append(f'<details><summary>{title} · {skill}</summary><p>'+escape(item['task'])+
                    '</p><p><strong>Bring to your guide</strong> · '+escape(item['proof'])+'</p>'+
                    _path(key,'Open '+item['kind'].lower()+' with my character',key==keys[0])+'</details>')
    body.append('<p class="bb-offline" hidden>Keep a paper copy or show the answers to your guide.</p>')
    body.append('<p class="ss-action" id="bb-guest">Play as a guest</p><div class="edition-links">')
    editions=[('Studio','Little Kids'),('Kids','Kids'),('Teen-Adult','Teen &amp; Adult')]
    for app,label in editions[-1:] if base['flagged'] else editions:
        body.append(f'<a href="/bb/play/Apps/Bookworm-Burrows-{app}.html#module={escape(base["code"])}">{label}</a>')
    body.append('</div></section>')
    return ''.join(body)

def _finish(keys,tasks):
    more=''.join(_account(k,tasks[k]['kind'],'bb-extra') for k in keys[1:])
    return ('<section class="bb-finish" aria-labelledby="bb-finish-title" hidden>'
            '<h2 tabindex="-1" id="bb-finish-title">Take this lesson to Bookworm Burrows</h2>'
            '<p>Choose which answers to keep with your character.</p>'+
            _path(keys[0],'Open lesson practice with my character',True)+
            '<div class="bb-also">Other assignments'+more+'</div>'
            '<a class="bb-guest-link" href="#bb-guest">Play as a guest</a></section>')

def _insert(s,pos,block):
    return s[:pos]+block+s[pos:]

def _asset(kind):
    base='/modules/assets/ss-bb-'+kind+'-v15'
    return f'<link rel="stylesheet" href="{base}.css"><script defer src="{base}.js"></script>'

def _safe(s,page,extra):
    new_title,gate=NEUTRAL[page]
    m=re.search(r'<title\b[^>]*>(.*?)</title>',s,re.I|re.S)
    if not m:raise ValueError('Missing lesson title '+page)
    gate=gate.replace('@@TITLE@@',escape(unescape(m[1]))).replace('@@WORK@@',extra)
    s=s[:m.start(1)]+new_title+s[m.end(1):]
    # Preserve the original document hierarchy. Conceal it until the reader
    # explicitly opens the original. CSS also handles dynamic site chrome.
    s=re.sub(r'<(main|header|footer|nav|a)\b(?=[^>]*(?:class=["\'](?:study-skip|study-top|study-bottom)|\bid=["\']lesson["\']))(?![^>]*\bhidden\b)',
             r'<\1 hidden data-bb-source',s,flags=re.I)
    body=re.search(r'<body\b[^>]*>',s,re.I)
    if not body:raise ValueError('Missing body '+page)
    return _insert(s,body.end(),gate)

def _decorate(s,page,keys,tasks,skills):
    if MARK in s:return s
    direct='<a href="/modules/practice/#browse?t=harbour">The vanished island</a>'
    browse='<a href="/modules/practice/">All worksheets · Grades 1–12</a>'
    links='<nav class="ss-more-work" aria-label="Related practice"><a href="#bb">Bookworm Burrows</a>'+direct+browse+'</nav>'
    already='data-bb-path=' in s
    assets=MARK
    if not already:
        assets+=_asset('lesson')
        panel=_mission(page,keys,tasks,skills)
        # These are elective tasks. Keep them outside the lesson score, quiz and forms.
        start=re.search(r'<main\b[^>]*>',s,re.I)
        if not start:raise ValueError('Missing lesson main '+page)
        end=s.lower().rfind('</main>')
        if end<=start.end():raise ValueError('Unclosed lesson main '+page)
        pos=re.search(r'<section\b[^>]*\bid=["\'](?:workshop|practice-set)["\']|<nav\b[^>]*lesson-finish',s[start.end():end],re.I)
        s=_insert(s,start.end()+pos.start() if pos else end,panel)
        nav=re.search(r'<nav\b[^>]*lesson-finish[^>]*>.*?</nav>',s,re.S|re.I)
        s=_insert(s,nav.end() if nav else s.lower().rfind('</main>'),_finish(keys,tasks))
    heading=re.search(r'<h1\b[^>]*>.*?</h1>',s,re.S|re.I)
    if not heading:raise ValueError('Missing lesson heading '+page)
    s=_insert(s,heading.end(),links)
    if page in NEUTRAL and 'id="bb-language"' not in s:
        s=_safe(s,page,direct+browse)
        assets+=_asset('language')
    head=s.lower().find('</head>')
    if head==-1:raise ValueError('Missing head '+page)
    return _insert(s,head,assets)

def hook(site):
    """Install checked public hooks after site generation. Idempotent on reruns."""
    site=Path(site).resolve()
    raw=(site/'bb/play/account/assignments.js').read_text(encoding='utf-8')
    catalogue=json.loads(raw.split('=',1)[1].strip().rstrip(';'))
    tasks=catalogue['tasks']
    groups=_groups(tasks)
    missing=[p for p in groups if not (site/p).is_file()]
    if missing:print('Older lesson routes absent in this build:',len(missing),missing[:3])
    linked=set()
    skipped=[]
    changes={}
    aliases=0
    for page,keys in groups.items():
        for rel in (page,WORK[page][1]):
            f=site/rel
            if not f.is_file():continue
            if f.is_symlink() or not f.resolve().is_relative_to(site/'modules'):
                if rel!=page:continue
                raise ValueError('Expected regular production file '+rel)
            raw=f.read_bytes()
            try:
                s=raw.decode('utf-8')
            except UnicodeDecodeError:
                skipped.append(rel)
                continue
            if re.search(r'<meta\b[^>]*http-equiv\s*=\s*["\x27]?refresh\b',s,re.I):
                skipped.append(rel)
                continue
            if rel!=page:
                # Alias redirects must stay redirects. Only patch real copies.
                if not re.search(r'<main\b',s,re.I) or 'data-mark-lesson' not in s:continue
                aliases+=1
            try:
                new=_decorate(s,page,keys,tasks,catalogue['skills'])
                if new.count(MARK)!=1 or any('/bb/play/account/#task='+k+'"' not in new for k in keys):
                    raise ValueError('Account links incomplete '+rel)
                if 'href="/modules/practice/"' not in new:
                    raise ValueError('Missing worksheet links '+rel)
                if page in NEUTRAL and ('id="bb-language"' not in new or 'id="bb-alternative"' not in new):
                    raise ValueError('Missing everyday alternative '+rel)
            except ValueError as e:
                # A non-standard legacy layout must not lose its original body or
                # receive a broken submission control. Leave the original intact.
                skipped.append(rel)
                print('Unchanged lesson layout:',rel,str(e))
                continue
            linked.add(page)
            if new!=s:changes[f]=new.encode('utf-8')
    for name,content in ASSETS.items():
        f=site/'modules/assets'/name
        if not f.resolve().is_relative_to(site/'modules'):raise ValueError(name)
        if not f.exists() or f.read_bytes()!=content.encode('utf-8'):changes[f]=content.encode('utf-8')
    for path,blob in changes.items():
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(blob)
    print('Bookworm Burrows:',len(linked),'lesson routes,',sum(len(groups[p]) for p in linked),'assignment links,',len(linked.intersection(NEUTRAL)),'everyday alternatives,',aliases,'full aliases checked,',len(skipped),'legacy layouts unchanged,',len(changes),'files updated.')
