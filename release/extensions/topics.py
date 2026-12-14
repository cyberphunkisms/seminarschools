"""Teaching sequence and alternate routes through the same numbered works."""
from collections import defaultdict

PATHS={
    'Sounds and spelling':[226,213,227,228,229,230,231,232,233,257,17,33,90],
    'Conversation and tone':[234,235,236,237,238,202,239,240,205,214,241,242,243,244,150,212,30,55,107,115,121,129,134],
    'Grammar and sentence meaning':[147,148,155,153,254,151,248,152,249,250,251,252,154,245,246,247,149,215],
    'Word choice and idioms':[255,256,258,259,253,260,261,262,263,264,265,204,266,267,268,26,34,80,110,116],
    'Slang and register':[269,270,271,272,273],
    'Numbers, patterns and reasoning':[136,138,139,140,141,142,143,144,145,137,146,208,209,41,47,57,111],
    'Money and trade':[181,183,184,186,188,185,182,187,31,39],
    'Laws, elections and government':[156,157,163,158,165,160,166,167,161,162,164,9,97,105,225],
    'Science and technology':[*range(168,181),27,45,113,133],
    'Water, energy and waste':[189,199,190,200,191,192,195,194,193,196,197,198,28,126],
    'Poetry, rhythm and repetition':[201,216,207,54,56,117,222,223,224],
    'Visual storytelling':[217,218,219,220,221,24,49,52,58,61,66,93,125],
    'Irony and perspective':[4,7,29,35,40,44,51,53,81,89,96,112,123],
    'Persuasion and audience':[203,2,18,20,37,38,32,36,63,70,71,72,73,98,124],
    'Power, authority and consent':[1,6,15,25,48,74,76,77,82,85,88,108,130,210],
    'Testimony and proof':[13,78,83,91,95,100,114,118,122,131],
    'Who gets to tell the story?':[211,8,11,12,22,50,59,62,64,67,99,104,135],
    'Character and motive':[3,5,14,19,21,65,68,79,84,94,101,106,109,119],
    'Image, sound and editing':[206,42,43,46,60,69,75,86,92,102,103,120,127,128,132],
    'Historical evidence and reputation':[10,*range(274,292)]
}
COMEDY=set(range(226,274))|{4,7,9,17,24,26,29,34,35,40,49,52,73,79,80,81,85,88,89,90,111,131,205,214,217,218,219,220,224}
# Crossovers give the student the reason for making a comparison.
PAIRS=[
 (226,185,'Use “debt” in an explanation of borrowing.'),
 (226,227,'Does the silent letter come before or after the sound you hear?'),
 (213,227,'Compare two ways a spelling can outlive a sound.'),
 (238,202,'Where could the listener have checked the plan?'),
 (239,202,'Why could a polite reply lead two people to expect different plans?'),
 (240,205,'Which clue tells you whether to take the words literally?'),
 (205,214,'Compare what the speaker means with what the audience knows.'),
 (154,246,'Change one preposition and say how the relationship changes.'),
 (152,249,'Move the adverb and listen for a change of emphasis.'),
 (153,254,'Which noun could the pronoun replace?'),
 (149,215,'Connect the same two statements with a word and with punctuation.'),
 (255,212,'Can the listener recover the exact amount?'),
 (259,241,'What other word could a listener in a different region expect?'),
 (259,253,'How could you check a local expression with the speaker?'),
 (265,204,'What would you picture if you took the words literally?'),
 (111,166,'What can a vote count leave out?'),
 (52,214,'When does the audience learn what a character has missed?'),
 (4,205,'Whose voice makes the words sound different?'),
 (225,105,'Which choices are still open once the vote is called?'),
 (97,225,'Can a procedure protect someone who has already lost the vote?'),
 (104,'CGC1W-001','What changes when you choose a different map?')
]
def paths(rows):
    index={}
    for name,items in PATHS.items():
        for item in items:
            k=str(item)
            assert k not in index,k
            index[k]=name
    assert set(index)=={k for k in rows if k.isdigit()},set(index).symmetric_difference(k for k in rows if k.isdigit())
    for k,v in sorted(rows.items()):
        if not k.isdigit():index[k]=v.get('series') or 'Canadian geography'
    return index

def connections(data,existing):
    result=defaultdict(dict)
    def edge(a,b,label=''):
        a,b=str(a),str(b)
        assert a in data and b in data and a!=b,(a,b)
        for i,j in ((a,b),(b,a)):
            if label or j not in result[i]:result[i][j]=label
    for a,b,l in PAIRS+existing:edge(a,b,l)
    for a,row in data.items():
        for b in row['related']:edge(a,b)
    assert all(result[k] for k in data)
    return result
