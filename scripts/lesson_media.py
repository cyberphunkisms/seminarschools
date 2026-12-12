"""Render a lesson's credited lead visual. No network access during a build."""
import base64
from html import escape

# Picture, byline, original record or clip, accessible description, caption.
# Remote previews stay with the publisher. The two fictional exercises use
# the figures in their own case notes. The paired lesson keeps separate clips.
_MEDIA = {
    1: ('https://i.ytimg.com/vi/Vwk0u5Y3b68/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Vwk0u5Y3b68', 'Five men sit in a line on a grassy hillside. Their robes are green, blue, red, yellow and white.', 'Ran · The bundle of arrows'),
    2: ('https://i.ytimg.com/vi/DyKwzpx-CWo/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=DyKwzpx-CWo&t=66s', 'Three suited men in an office look towards someone out of frame.', 'Mad Men'),
    3: ('https://i.ytimg.com/vi/adOO9YXZ9Ys/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=adOO9YXZ9Ys', 'A child runs alone past the rows of trees lining a road.', 'Children of Heaven'),
    4: ('https://i.ytimg.com/vi/0j0OF-TlyAY/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=0j0OF-TlyAY&t=77s', 'A smiling young woman stands beside a young man who looks towards her.', 'Derry Girls'),
    5: ('https://i.ytimg.com/vi/yRhRZB-nqOU/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=yRhRZB-nqOU', 'Spider-Man stretches both arms wide as he braces himself against the train.', 'Spider-Man 2'),
    6: ('https://i.ytimg.com/vi/ZXHTcAJstuo/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=ZXHTcAJstuo', 'Men in a crowd face a man whose back is towards the camera.', 'Vikings'),
    7: ('https://i.ytimg.com/vi/Id6oS3L-D9A/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Id6oS3L-D9A', 'Moses raises two stone tablets on a rocky slope as others look up at him.', 'The Ten Commandments'),
    8: ('https://i.ytimg.com/vi/PyY_tjhFNBg/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=PyY_tjhFNBg', 'A man in blue turns to look at the woman standing beside him.', 'Black Panther'),
    9: ('https://i.ytimg.com/vi/ssukL9a99JA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=ssukL9a99JA', 'One man sits while another stands and reads from a sheet of paper.', 'The Castle'),
    10: ('https://i.ytimg.com/vi/8pMjUqCPiig/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=8pMjUqCPiig', 'Cartoon figures appear beneath the heading “Rome. Battle of the Milvian Bridge”.', 'Battle of the Milvian Bridge'),
    11: ('https://i.ytimg.com/vi/HyjLt_RGEww/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=HyjLt_RGEww&t=246s', 'Drawings of writing tools, signs and a page surround the title.', 'The History of Writing'),
    12: ('https://i.ytimg.com/vi/3NXC4Q_4JVg/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=3NXC4Q_4JVg', 'A sailing ship appears next to the words “The Atlantic slave trade”.', 'The Atlantic slave trade'),
    13: ('https://i.ytimg.com/vi/lhUoMSahX58/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=lhUoMSahX58', 'Two jurors lean towards one another across a table.', '12 Angry Men'),
    14: ('https://i.ytimg.com/vi/cG3c6klWZIE/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=cG3c6klWZIE', 'A man faces a boy in a backyard beside a brick wall.', 'Fences'),
    15: ('https://i.ytimg.com/vi/88qN7nORubs/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=88qN7nORubs', 'A woman in a hat looks up while a uniformed figure stands behind her.', 'Bones of Crows'),
    16: ('https://i.ytimg.com/vi/RjhUy6q3TMA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=RjhUy6q3TMA', 'Four people sit shoulder to shoulder around a table.', 'Pride'),
    17: ('https://i.ytimg.com/vi/XjRG7UsLwHI/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=XjRG7UsLwHI', 'A man in a cowboy hat and a woman beside him look out from a crowd.', 'Kim’s Convenience'),
    18: ('https://i.ytimg.com/vi/Ss4l7-hrV-k/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Ss4l7-hrV-k&t=31s', 'An advertising executive turns his head in an office. The clip is labelled “Closing deals”.', 'Mad Men · Closing deals'),
    19: ('https://i.ytimg.com/vi/Ss4l7-hrV-k/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Ss4l7-hrV-k&t=223s', 'A man looks back towards two people in a crowded room. The title reads “Closing deals”.', 'Mad Men · Closing deals'),
    20: ('https://i.ytimg.com/vi/Ss4l7-hrV-k/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Ss4l7-hrV-k&t=423s', 'A suited man is framed between two blurred figures under the title “Closing deals”.', 'Mad Men · Closing deals'),
    21: ('https://i.ytimg.com/vi/HOr_XIederc/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=HOr_XIederc&t=245s', 'A man at a meeting appears beside large portraits of a man and a woman.', 'Mad Men'),
    22: ('https://i.ytimg.com/vi/8YIgdSE09tI/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=8YIgdSE09tI', 'A child outdoors opens her mouth wide, with sunlit trees behind her.', 'Beans'),
    23: ('https://i.ytimg.com/vi/2GfjV2Oowh8/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=2GfjV2Oowh8', 'A group stands at the entrance to a building, looking out across the room.', 'Pride'),
    24: ('https://i.ytimg.com/vi/0apeMNoM1XE/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=0apeMNoM1XE&t=34s', 'Behind a glass wall, one man turns towards another at the threshold.', 'PlayTime'),
    25: ('https://i.ytimg.com/vi/KHeHoSa1rdc/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=KHeHoSa1rdc&t=20s', 'A woman listens in a room full of people.', 'Official Secrets'),
    26: ('https://i.ytimg.com/vi/ZKQp0K72pZk/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=ZKQp0K72pZk', 'A man in a suit speaks while looking down.', 'Schitt’s Creek'),
    27: ('https://i.ytimg.com/vi/udHB3tftPz4/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=udHB3tftPz4', 'A student stands beside a chalkboard covered in symbols.', 'October Sky'),
    28: ('https://i.ytimg.com/vi/N4liFn8Sdek/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=N4liFn8Sdek&t=44s', 'A child in a yellow shirt looks up at an adult sitting beside him.', 'Minari'),
    29: ('https://i.ytimg.com/vi/Xc97yDozHdU/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Xc97yDozHdU', 'A man wearing a bow tie stands in a supermarket aisle.', 'Superstore'),
    30: ('https://i.ytimg.com/vi/8BCvbSIOQDE/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=8BCvbSIOQDE&t=190s', 'A man raises his hand with his palm facing out.', 'The Fugitive'),
    31: ('https://i.ytimg.com/vi/Pxr_FzpPM2Q/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Pxr_FzpPM2Q', 'A woman with long hair looks up at someone in a crowded room.', 'The Big Short'),
    32: ('https://i.ytimg.com/vi/_RujOFCHsxo/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=_RujOFCHsxo', 'A man raises both hands next to his face as he speaks into a microphone.', 'Network'),
    33: ('https://i.ytimg.com/vi/7bgBwrNARuI/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=7bgBwrNARuI', 'A young spelling contestant wearing a number stands at the microphone.', 'Akeelah and the Bee'),
    34: ('https://i.ytimg.com/vi/4sicmG7onwg/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=4sicmG7onwg', 'A woman turns her head while holding a telephone to her ear.', 'Bend It Like Beckham'),
    35: ('https://i.ytimg.com/vi/AgFDYLwa2Ik/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=AgFDYLwa2Ik', 'A man wearing a stained patterned shirt leans forward in a doorway.', 'The Good Place'),
    36: ('https://i.ytimg.com/vi/TOFE7kpQ5_w/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=TOFE7kpQ5_w', 'A girl looks down at a decorated object held in both hands.', 'Whale Rider'),
    37: ('https://i.ytimg.com/vi/Df4p6yi1cnA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Df4p6yi1cnA', 'A large hamburger dominates an advertisement on a white background.', 'Mad Men'),
    38: ('https://i.ytimg.com/vi/gxMef0hYIWw/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=gxMef0hYIWw', 'A man in a dark suit sits beneath a brightly coloured painting.', 'Mad Men'),
    39: ('https://i.ytimg.com/vi/-rDTRuCOs9g/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=-rDTRuCOs9g', 'A woman with white hair speaks in front of racks of clothes.', 'The Devil Wears Prada'),
    40: ('https://i.ytimg.com/vi/6U4-KZSoe6g/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=6U4-KZSoe6g&t=20s', 'A woman in a kitchen holds a product up for the camera.', 'The Truman Show'),
    41: ('https://i.ytimg.com/vi/PlKDQqKh03Y/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=PlKDQqKh03Y', 'People sit around a table, looking down at their papers.', 'Moneyball'),
    42: ('https://i.ytimg.com/vi/9j6p7ajuh-E/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=9j6p7ajuh-E', 'A woman with glasses speaks in a room of seated men.', 'Hidden Figures'),
    43: ('/modules/43/study-image.jpg', 'Musée d’Orsay', 'https://www.musee-orsay.fr/en/artworks/des-glaneuses-342', 'Three women bend to gather stalks. A cart and large stacks of harvested crops stand behind them.', 'Jean-François Millet, The Gleaners'),
    44: ('https://images.metmuseum.org/CRDImages/ep/web-large/DP353257.jpg', 'The Metropolitan Museum of Art', 'https://www.metmuseum.org/art/collection/search/437881', 'A woman touches the open window with one hand and rests the other on a pitcher. The viewer cannot see what lies outside.', 'Johannes Vermeer, Young Woman with a Water Pitcher, around 1662'),
    45: ('https://www.nasa.gov/wp-content/uploads/static/history/rogersrep/v1p57.jpg', 'NASA', 'https://www.nasa.gov/history/rogersrep/v1p57.htm', 'A labelled cross section shows the two seals in the joint examined by the Challenger commission.', 'Challenger commission report · Figure 14'),
    46: ('/modules/46/portrait.jpg', 'Library of Congress', 'https://www.loc.gov/pictures/item/2016646280/', 'Ella Watson stands between a broom and a mop in front of a United States flag.', 'Gordon Parks, portrait of Ella Watson'),
    48: ('https://i.ytimg.com/vi/ojC-zTXSAsY/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=ojC-zTXSAsY', 'A figure in a red crested helmet faces a crowd in a forest.', 'Barbarians'),
    49: ('https://i.vimeocdn.com/video/1080340418-433e22b9e086f94f3ba0a7bf6b98ef3ab6bd5258356f5de1533e37d21648c24d-d?f=webp&amp;region=us', 'Vimeo', 'https://vimeo.com/70751621', 'A man holds a sheet of paper with a dark circle cut across its centre.', 'The Black Hole'),
    50: ('https://www.miramax.com/assets/Rabbit_Proof_Fence1.png', 'Miramax', 'https://www.miramax.com/movie/rabbit-proof-fence/', 'Three figures walk on the far side of a fence in the film poster.', 'Rabbit-Proof Fence · Film poster'),
    51: ('https://archive.org/download/pioneerliteraryc01lowe/page/29_w620.jpg', 'Boston Public Library via Internet Archive', 'https://archive.org/details/pioneerliteraryc01lowe/page/29/mode/1up', 'The Tell-Tale Heart starts halfway down page 29 beneath the poem Longing. The opening paragraphs fill two columns.', 'Edgar Allan Poe, The Tell-Tale Heart · The Pioneer, January 1843'),
    52: ('https://i.ytimg.com/vi/38y_1EWIE9I/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=38y_1EWIE9I', 'Two people sit at opposite ends of a bench, facing one another.', 'Snack Attack'),
    53: ('https://i.ytimg.com/vi/_SsccRkLLzU/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=_SsccRkLLzU', 'A black and white street view shows a person running along the pavement.', 'Points of View (The Guardian)'),
    54: ('https://i.ytimg.com/vi/70N3e1W7XsA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=70N3e1W7XsA', 'K’naan appears in a dark hat on the cover of his recording.', 'Wavin’ Flag'),
    55: ('https://i.ytimg.com/vi/84ZcT1jDCjk/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=84ZcT1jDCjk&t=28s', 'A woman speaking into a microphone is silhouetted against red lettering.', 'Voice, framing and Denice Frohman’s Accents'),
    56: ('https://www.gutenberg.org/files/29345/29345-h/images/frost_1.jpg', 'Project Gutenberg', 'https://www.gutenberg.org/files/29345/29345-h/29345-h.htm', 'A black and white portrait sculpture appears at the front of Frost’s collection.', 'The opening illustration in Robert Frost’s Mountain Interval'),
    58: ('https://archive.org/download/japanesefairytalse01no16thom/page/cover_w480.jpg', 'New York Public Library via Internet Archive', 'https://archive.org/details/japanesefairytalse01no16thom', 'A kettle with an eye, a tail and small paws rests on a table above the title.', 'The Wonderful Tea Kettle · Japanese Fairy Tale Series, No. 16'),
    59: ('https://i.ytimg.com/vi/jwo2emzK22c/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=jwo2emzK22c', 'An animated child in a white cap stands at a shop counter.', 'The Breadwinner'),
    60: ('https://i.ytimg.com/vi/1GgKXR_J-ww/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=1GgKXR_J-ww', 'A woman in a cap stands on a street lined with colourful shop signs.', 'Pachinko'),
    61: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2024/1003351_mountainofsgaana_en_keyart_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/mountain_of_sgaana/', 'A canoe appears against a dark blue field beside the film title.', 'The Mountain of SGaana'),
    62: ('https://i.ytimg.com/vi/05NRWLKITH4/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=05NRWLKITH4', 'Two people sit in the sand on a crowded beach.', 'Shoplifters'),
    63: ('https://i.ytimg.com/vi/BXvnx3JXMRw/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=BXvnx3JXMRw', 'A young woman turns towards the camera in front of a group of trees.', 'Sing Street'),
    64: ('https://guernica.museoreinasofia.es/sites/default/files/styles/medium/public/documento/GUE-1191.jpg?itok=j55-FTM_', 'Museo Reina Sofía', 'https://guernica.museoreinasofia.es/documentos/archivo-origen/archivo-historico-del-partido-comunista-de-espana-5648/archivo-origen/museum-modern-art-archives-nueva-york-5682/ano/1981?items_per_page=48&key=', 'A typed memo on Museum of Modern Art letterhead appears beside a narrow margin of notes.', 'Richard E. Oldenburg’s memo to the staff of the Museum of Modern Art'),
    65: ('https://www.sonypictures.com/sites/default/files/styles/max_860x460/public/chameleon/title-movie/394254_Wadjda_2014_1400x2100.jpg?itok=FZ2VsEiz', 'Sony Pictures', 'https://www.sonypictures.com/movies/wadjda', 'A girl stands between two bicycles against a blue sky.', 'Wadjda · Film poster'),
    66: ('https://trigon-film.s3.amazonaws.com/production/media/__processed__/cf6/55e/flyer_large-e832f01dbdbb.jpeg', 'trigon film', 'https://trigon-film.org/fr/films/supa-modo/', 'A smiling child in a white shirt raises one arm towards the sky.', 'Supa Modo · Film poster'),
    67: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2024/threethousand_en_keyart_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/three_thousand_inuktitut_version/', 'A face is drawn over a pattern of blue shapes and the film title appears in two languages.', 'Three Thousand'),
    68: ('https://static.tvmaze.com/uploads/images/original_untouched/26/66761.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35247/mad-men-5x11-the-other-woman', 'Peggy turns her head towards the room as she holds a red box.', 'Mad Men · The Other Woman'),
    69: ('https://static.tvmaze.com/uploads/images/original_untouched/305/763211.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35204/mad-men-2x07-the-gold-violin', 'A man in a white dinner jacket stands just behind a woman in a bright blue dress.', 'Mad Men · The Gold Violin'),
    70: ('https://static.tvmaze.com/uploads/images/original_untouched/305/763221.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35214/mad-men-3x04-the-arrangements', 'Two people sit at a small table in a wood panelled room.', 'Mad Men · The Arrangements'),
    71: ('https://static.tvmaze.com/uploads/images/medium_landscape/26/66716.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35235/mad-men-4x12-blowing-smoke', 'A woman and a man review papers at a desk while another person stands behind them.', 'Mad Men · Blowing Smoke'),
    72: ('https://static.tvmaze.com/uploads/images/medium_landscape/26/66751.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35237/mad-men-5x01-a-little-kiss-1', 'Four party guests gather around a woman with a tray of drinks.', 'Mad Men · A Little Kiss (1)'),
    73: ('https://i.ytimg.com/vi/ahgjEjJkZks/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=ahgjEjJkZks', 'Two men in suits stand beside each other smiling.', 'Yes, Prime Minister'),
    74: ('https://i.ytimg.com/vi/iPTYxRj_hMM/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=iPTYxRj_hMM', 'A man wearing a cap gestures in conversation.', 'The Wire'),
    75: ('https://static.tvmaze.com/uploads/images/original_untouched/465/1164939.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/2570362/the-bear-2x07-forks', 'A chef in a white jacket looks down.', 'The Bear · Forks'),
    76: ('https://static.tvmaze.com/uploads/images/original_untouched/396/991497.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/2238231/severance-1x01-good-news-about-hell', 'A man in a navy suit walks along a stark white corridor.', 'Severance · Good News About Hell'),
    77: ('https://static.tvmaze.com/uploads/images/original_untouched/496/1242202.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/44490/star-trek-the-next-generation-2x09-the-measure-of-a-man', 'Two officers in blue and red uniforms sit beside one another at a table.', 'Star Trek: The Next Generation · The Measure of a Man'),
    78: ('https://static.tvmaze.com/uploads/images/original_untouched/399/998507.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/1051914/better-call-saul-3x05-chicanery', 'Two suited men face each other across a desk in a hearing room.', 'Better Call Saul · Chicanery'),
    79: ('https://i.ytimg.com/vi/cIeV3gA9tf8/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=cIeV3gA9tf8', 'Several people sit in a classroom furnished with small chairs.', 'Abbott Elementary'),
    80: ('https://i.ytimg.com/vi/Ish8NBunrQU/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Ish8NBunrQU', 'A display of pastel coloured boxes fills a shop window.', 'Parks and Recreation'),
    81: ('https://i.ytimg.com/vi/TpQlyUjp3vM/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=TpQlyUjp3vM', 'Two men in suits sit across from each other at a desk.', 'Monty Python’s Flying Circus'),
    82: ('https://static.tvmaze.com/uploads/images/original_untouched/444/1110322.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/2369089/andor-1x10-one-way-out', 'Two people in white uniforms stand with their hands behind their heads.', 'Andor · One Way Out'),
    83: ('https://www.sonypictures.com/sites/default/files/styles/max_860x460/public/chameleon/title-movie/DP_3363967_SeparationA_2011_1400x2100_CAN_0.jpg?itok=w-cCWCcy', 'Sony Pictures', 'https://www.sonypictures.com/movies/aseparation', 'A woman in a headscarf and a man behind her face the viewer.', 'A Separation · Film poster'),
    84: ('https://s3.amazonaws.com/criterion-production/janus_stills/6762-/543id_116_0004_543id_131_w1600.jpg', 'Janus Films', 'https://www.janusfilms.com/films/1084', 'A man speaks into the telephone while two faces appear at the edges of the frame.', 'High and Low'),
    85: ('https://s3.amazonaws.com/criterion-production/janus_stills/6788-/353id_364_0000_353id_430_w1600.jpg', 'Janus Films', 'https://www.janusfilms.com/films/1056', 'A man in a hat sits alone on a swing as snow falls.', 'Ikiru'),
    86: ("https://media.architecturaldigest.com/photos/5dbb26870b09c80008e448bb/16:9/w_1280,c_limit/Rd_Park's_Garden%201.jpg", 'Architectural Digest', 'https://www.architecturaldigest.com/story/bong-joon-ho-parasite-movie-set-design-interview', 'The house is seen across a lawn, with its lit interior visible through a broad glass wall.', 'The house in Parasite'),
    87: ('https://i.ytimg.com/vi/sPHOpLG91bo/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=sPHOpLG91bo', 'A man wearing glasses sits at the controls of a radio studio.', 'Do the Right Thing'),
    88: ('https://photo.charliechaplin.com/images/photos/0000/0054/mt_p_22_big.jpg', 'Charlie Chaplin Archive', 'https://www.charliechaplin.com/en/films/1-The-Kid/articles/6-Filming-Modern-Times', 'Three performers pose against the machinery on a factory set.', 'Modern Times · Factory set photograph'),
    89: ('https://i.ytimg.com/vi/TWkjO2g4UfY/hqdefault.jpg', 'Official bookstore clip on YouTube', 'https://www.youtube.com/watch?v=TWkjO2g4UfY', 'Monk faces a bookseller in front of shelves of books.', 'American Fiction'),
    90: ('https://i.ytimg.com/vi/PY9RQFX28j0/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=PY9RQFX28j0', 'A man in a white shirt and tie looks across a crowded office.', 'Sorry to Bother You'),
    91: ('https://i.ytimg.com/vi/NAtJ2lLNenE/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=NAtJ2lLNenE', 'A woman raises a hand as she speaks.', 'Anatomy of a Fall'),
    92: ('https://a24films.com/_next/image?url=https%3A%2F%2Fapi-asset-production.s3.amazonaws.com%2Fmedia%2Fimages%2FZOI_TrailerThumb_Textless.jpg&w=640&q=75', 'A24', 'https://a24films.com/films/the-zone-of-interest', 'People sit together on a sunny lawn next to a high garden wall.', 'The Zone of Interest'),
    93: ('https://lumiere-a.akamaihd.net/v1/images/image_1ac6df82.jpeg?height=354&region=0%2C0%2C1920%2C1080&width=630', 'Disney and Pixar', 'https://video.disney.com/watch/anton-ego-tastes-ratatouille-script-to-screen-by-disney-pixar-565aff0dfd60cb10d7a04129', 'A waiter holds a bottle towards a diner’s wine glass. A line of screenplay appears beneath the image.', 'Ratatouille'),
    94: ('https://lumiere-a.akamaihd.net/v1/images/p_insideout_19751_af12286c.jpeg?region=0%2C0%2C540%2C810', 'Disney and Pixar', 'https://movies.disney.com/inside-out', 'Animated figures stand on the top of a pink head in profile.', 'Inside Out · Film poster'),
    95: ('https://i.ytimg.com/vi/-IFD4ozm1DA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=-IFD4ozm1DA', 'The film title appears above the song title “We Don’t Talk About Bruno”.', 'Encanto'),
    96: ('https://i.ytimg.com/vi/6ZMZYrdXtP0/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=6ZMZYrdXtP0', 'A man stands with both arms spread against a blue wall and an open doorway.', 'The Truman Show'),
    97: ('https://www.sonypictures.com/sites/default/files/styles/max_860x460/public/chameleon/title-movie/232203_MAN%20FOR%20ALL%20SEASONS_1400x2100_Eng_0.jpg?itok=3FveYbPO', 'Sony Pictures', 'https://www.sonypictures.com/movies/amanforallseasons', 'Two figures in period costume appear below the film’s title.', 'A Man for All Seasons · Film poster'),
    98: ('https://static.tvmaze.com/uploads/images/original_untouched/26/66708.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35227/mad-men-4x04-the-rejected', 'Two women stand beside an office window, both looking off screen.', 'Mad Men · The Rejected'),
    99: ('https://static.tvmaze.com/uploads/images/original_untouched/305/763199.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35192/mad-men-1x08-the-hobo-code', 'Three people lie on their backs looking upward.', 'Mad Men · The Hobo Code'),
    100: ('https://static.tvmaze.com/uploads/images/original_untouched/305/763203.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35196/mad-men-1x12-nixon-vs-kennedy', 'A woman and a man stand close together and exchange looks.', 'Mad Men · Nixon vs. Kennedy'),
    101: ('https://static.tvmaze.com/uploads/images/medium_landscape/26/66712.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35231/mad-men-4x08-the-summer-man', 'A man with a jacket over his shoulder looks to his right.', 'Mad Men · The Summer Man'),
    102: ('https://static.tvmaze.com/uploads/images/original_untouched/26/67073.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/35268/mad-men-7x06-the-strategy', 'A woman in a green dress turns towards a man in a checked jacket.', 'Mad Men · The Strategy'),
    103: ('https://static.tvmaze.com/uploads/images/original_untouched/352/880868.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/154713/mad-men-7x14-person-to-person', 'A man in a white shirt sits cross legged on a grassy cliff above the sea.', 'Mad Men · Person to Person'),
    104: ('https://svs.gsfc.nasa.gov/vis/a000000/a005000/a005090/projection_morph_comp.01000_print.jpg', 'NASA Scientific Visualization Studio', 'https://svs.gsfc.nasa.gov/5090/', 'A world map shows how evenly spaced circles can change shape and size when a globe is drawn on a flat surface.', 'Map Projections Morph'),
    105: ('https://static.tvmaze.com/uploads/images/original_untouched/159/398342.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/1470486/succession-1x06-which-side-are-you-on', 'Two men stand in front of a window overlooking the city.', 'Succession · Which Side Are You On?'),
    106: ('https://static.tvmaze.com/uploads/images/original_untouched/565/1413815.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/1511263/the-good-place-3x11-the-book-of-dougs', 'A man in a suit leans on a desk with papers spread out beside him.', 'The Good Place · The Book of Dougs'),
    107: ('https://static.tvmaze.com/uploads/images/original_untouched/472/1180253.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/2598345/reservation-dogs-3x03-deer-lady', 'A woman sits beside a window in a dimly lit room.', 'Reservation Dogs · Deer Lady'),
    108: ('https://static.tvmaze.com/uploads/images/original_untouched/403/1008347.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/878471/black-mirror-3x01-nosedive', 'A smiling woman in pink holds a small device in both hands.', 'Black Mirror · Nosedive'),
    109: ('https://static.tvmaze.com/uploads/images/original_untouched/276/692143.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/1641184/bluey-1x38-copycat', 'An adult dog and a puppy look towards one another on a path.', 'Bluey · Copycat'),
    110: ('https://static.tvmaze.com/uploads/images/original_untouched/496/1242273.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/44557/star-trek-the-next-generation-5x02-darmok', 'Jean-Luc Picard looks across a hillside in daylight.', 'Star Trek: The Next Generation · Darmok'),
    111: ('https://static.tvmaze.com/uploads/images/original_untouched/69/173375.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/5068/the-simpsons-4x12-marge-vs-the-monorail', 'An animated man in a straw hat leans over a piano keyboard.', 'The Simpsons · Marge vs. the Monorail'),
    112: ('https://static.tvmaze.com/uploads/images/original_untouched/308/772041.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/69524/the-twilight-zone-2x06-the-eye-of-the-beholder', 'A patient with a bandaged face lies in a hospital bed beside a nurse.', 'The Twilight Zone · The Eye of the Beholder'),
    113: ('https://i.ytimg.com/vi/m0NFfgrb-ks/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=m0NFfgrb-ks', 'A person in protective clothes walks through a haze beside the podcast’s title.', 'Chernobyl · HBO podcast'),
    114: ('https://static.tvmaze.com/uploads/images/original_untouched/161/403006.jpg', 'TVmaze', 'https://www.tvmaze.com/episodes/11168/the-newsroom-1x04-ill-try-to-fix-you', 'An elegantly dressed couple pose side by side.', "The Newsroom · I'll Try to Fix You"),
    115: ('https://i.ytimg.com/vi/phlrJpgKYyw/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=phlrJpgKYyw', 'An elderly man with a white beard closes his eyes beneath a tree.', 'Avatar: The Last Airbender'),
    116: ('https://www.paramountmovies.com/assets/posters/arrival_dom_2016_dvd_en_800x1200.jpg', 'Paramount Pictures', 'https://www.paramountmovies.com/movies/arrival', 'A dark upright oval stands beside two people on the cover of the film.', 'Arrival · Film cover'),
    117: ('https://i.ytimg.com/vi/7OmBXWA0Rfc/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=7OmBXWA0Rfc', 'A woman and a man in dark coats sit outside on a bench.', 'Doubt'),
    118: ('https://www.miramax.com/assets/Doubt_v2_Approved.png', 'Miramax', 'https://www.miramax.com/movie/doubt/', 'A dark church silhouette forms a cross against a white background.', 'Doubt · Film poster'),
    119: ('https://a24films.com/_next/image?url=https%3A%2F%2Fapi-asset-production.s3.amazonaws.com%2Fmedia%2Fimages%2FThe-Farewell_Thumb_UPDATED.jpg&w=640&q=75', 'A24', 'https://a24films.com/films/the-farewell', 'A young woman walks along a crowded street surrounded by relatives.', 'The Farewell'),
    120: ('https://www.sonypictures.com/sites/default/files/styles/max_860x460/public/chameleon/title-movie/244872_LIVES%20OF%20OTHERS%2C%20THE_1400x2100_Eng_0.jpg?itok=t4Tm1ave', 'Sony Pictures', 'https://www.sonypictures.com/movies/thelivesofothers', 'A man wearing headphones appears above a row of lit stage lights.', 'The Lives of Others · Film poster'),
    121: ('https://i.ytimg.com/vi/vROih4weKoM/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=vROih4weKoM', 'Two people wearing glasses lean close together outdoors.', 'The Conversation'),
    122: ('https://i.ytimg.com/vi/TXlHKTPfLVA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=TXlHKTPfLVA', 'A group of jurors gather around one end of a long table.', '12 Angry Men'),
    123: ('https://www.paramountmovies.com/uploads/movies/the-man-who-shot-liberty-valance/pp-resize-libertyvalence-c.jpg', 'Paramount Pictures', 'https://www.paramountmovies.com/movies/the-man-who-shot-liberty-valance', 'A large portrait of a cowboy appears beside figures on a Western street.', 'The Man Who Shot Liberty Valance · Film cover'),
    124: ('https://s3.amazonaws.com/criterion-production/janus_stills/4097-/248id_001_w1600.jpg', 'Janus Films', 'https://www.janusfilms.com/films/1763', 'Three men huddle together in a darkened room.', 'The Battle of Algiers'),
    125: ('https://www.ghibli.jp/images/kaguyahime.jpg', 'Studio Ghibli', 'https://www.ghibli.jp/works/kaguyahime/', 'A figure in a long pink robe lies beneath a column of calligraphy.', 'The Tale of the Princess Kaguya · Film poster'),
    126: ('https://www.ghibli.jp/images/chihiro.jpg', 'Studio Ghibli', 'https://www.ghibli.jp/works/chihiro/', 'A girl in a pink striped top looks over her shoulder beside a pig.', 'Spirited Away · Film poster'),
    127: ('https://calac.rice.edu/sites/default/files/styles/max_325x325/public/movie-posters/MV5BY2JjZmYxY2QtMjEyZS00MTUyLTk3MDItNTVmMDI4MDIwN2E3XkEyXkFqcGc%40._V1_FMjpg_UX1000__0.jpg?itok=ZIPm7OVz', 'Rice University', 'https://calac.rice.edu/roma-2', 'A woman and children huddle together on the beach with waves behind them.', 'Roma · Film poster'),
    128: ('https://i0.wp.com/www.thewrap.com/wp-content/uploads/2021/03/Screen-Shot-2021-03-19-at-4.18.34-PM.jpg?fit=618%2C412&quality=89&ssl=1', 'TheWrap', 'https://www.thewrap.com/oscar-nominated-sound-of-metal-sonic-designer-breaks-down-the-films-profound-final-scene/', 'A man looks ahead outdoors while two figures walk behind him.', 'Sound of Metal'),
    129: ('https://i.ytimg.com/vi/yR_1MukJ4zo/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=yR_1MukJ4zo', 'A man in a scarf stands beside a low wall overlooking the sea.', 'The Banshees of Inisherin'),
    130: ('https://www.filmsite.org/books/deadpoetssociety9.jpg', 'Filmsite', 'https://www.filmsite.org/bestspeeches42.html', 'A teacher in a white shirt and tie stands in front of the class.', 'Dead Poets Society'),
    131: ('https://lumiere-a.akamaihd.net/v1/images/image_777abb36.jpeg?region=0%2C0%2C1785%2C2063', '20th Century Studios', 'https://www.20thcenturystudios.com/movies/my-cousin-vinny', 'Two figures hold a red sign bearing the title of the film.', 'My Cousin Vinny · Film poster'),
    132: ('https://a24films.com/_next/image?url=https%3A%2F%2Fapi-asset-production.s3.amazonaws.com%2Fmedia%2Fimages%2FLBMSF_Thumb_UPDATED.jpg&w=640&q=75', 'A24', 'https://a24films.com/films/the-last-black-man-in-san-francisco', 'Two men look up in front of an ornate building.', 'The Last Black Man in San Francisco'),
    133: ('https://www.nasa.gov/wp-content/uploads/2023/03/9460197120_1573df540b_o.jpg?w=1041', 'NASA', 'https://www.nasa.gov/image-article/putting-square-peg-round-hole/', 'A square container joined to a hose is visible inside the Apollo 13 lunar module.', 'Apollo 13 · The improvised filter aboard the lunar module'),
    134: ('https://www.sonypictures.com/sites/default/files/styles/max_860x460/public/chameleon/title-movie/234403_THE%20CLASS_1400x2100_Eng_0.jpg?itok=cPKby3zO', 'Sony Pictures', 'https://www.sonypictures.com/movies/theclass', 'A teacher stands at a green board over a strip of portraits of pupils.', 'The Class · Film poster'),
    135: ('https://www.sonypictures.com/sites/default/files/styles/max_860x460/public/chameleon/title-movie/242348_Persepolis_2007_1400x2100.jpg?itok=1vyXQu-u', 'Sony Pictures', 'https://www.sonypictures.com/movies/persepolis', 'Black silhouettes of a group of people appear above an illustrated girl in a white headscarf.', 'Persepolis · Film poster'),
    136: ('https://i.ytimg.com/vi/lkkcNJaDm9Q/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=lkkcNJaDm9Q', 'An orange number three stands above rows of multiples of three.', 'Three Is a Magic Number'),
    137: ('https://i.ytimg.com/vi/tK9qE81uAGU/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=tK9qE81uAGU', 'A tall number one rises above a mountain of zeroes.', 'My Hero, Zero'),
    138: ('https://i.ytimg.com/vi/AilDza95hYc/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=AilDza95hYc', 'Two brown bears balance at opposite ends of a seesaw.', 'Elementary, My Dear'),
    139: ('https://i.ytimg.com/vi/NhG9U4S1gbY/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=NhG9U4S1gbY', 'A yellow zoo gate stands against a blue sky.', 'The Four-Legged Zoo'),
    140: ('https://i.ytimg.com/vi/U5pT8Wd_kFU/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=U5pT8Wd_kFU', 'A large number ten stands in the path of a winding road.', 'Ready or Not, Here I Come'),
    141: ('https://i.ytimg.com/vi/SCSRI4rzQwI/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=SCSRI4rzQwI', 'A hand drawn bank building is labelled “One”.', 'I Got Six'),
    142: ('https://i.ytimg.com/vi/5EarrOWuocM/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=5EarrOWuocM', 'A cartoon rabbit holds a cane.', 'Lucky Seven Sampson'),
    143: ('https://i.ytimg.com/vi/BzhaxCM9AZk/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=BzhaxCM9AZk', 'A girl looks up at a thought bubble containing the number four.', 'Figure Eight'),
    144: ('https://i.ytimg.com/vi/EJLRJrBT91k/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=EJLRJrBT91k', 'A striped yellow figure with a pointed head looks to the side.', 'Naughty Number Nine'),
    145: ('https://i.ytimg.com/vi/YWMsov8WHgU/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=YWMsov8WHgU', 'A yellow number eleven stands between two cartoon feet.', 'The Good Eleven'),
    146: ('https://i.ytimg.com/vi/7m3AHBu93OE/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=7m3AHBu93OE', 'A glowing cartoon creature reaches out against a starry sky.', 'Little Twelvetoes'),
    147: ('https://i.ytimg.com/vi/929mBQPQB3g/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=929mBQPQB3g', 'A cartoon television displays the word “Noun”.', 'A Noun is a Person, Place or Thing'),
    148: ('https://i.ytimg.com/vi/weaCffBvWGE/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=weaCffBvWGE', 'A superhero in red and blue grips a web of lines.', 'Verb: That’s What’s Happening'),
    149: ('https://i.ytimg.com/vi/LjdCFat9rjI/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=LjdCFat9rjI', 'A billboard reads “Be sure to see Joe”.', 'Conjunction Junction'),
    150: ('https://i.ytimg.com/vi/YQ0696UhWrc/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=YQ0696UhWrc', 'A crowd raises its hands in celebration as the word “Hurray” appears above.', 'Interjections!'),
    151: ('https://i.ytimg.com/vi/SIqt8xhnp6s/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=SIqt8xhnp6s', 'The cast of Schoolhouse Rock Live gathers around the show title.', 'Unpack Your Adjectives'),
    152: ('https://i.ytimg.com/vi/MyLMQLXeTvg/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=MyLMQLXeTvg', 'Adverbs appear on signs over a family shop.', 'Lolly, Lolly, Lolly, Get Your Adverbs Here'),
    153: ('https://i.ytimg.com/vi/jVSr4bsVIpM/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=jVSr4bsVIpM', 'Two groups hold signs reading “us” and “they”.', 'Rufus Xavier Sarsaparilla'),
    154: ('https://i.ytimg.com/vi/3juFs_PB3CA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=3juFs_PB3CA', 'Four figures in green hats marked P walk in line.', 'Busy Prepositions'),
    155: ('https://i.ytimg.com/vi/CLV3eMvW73g/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=CLV3eMvW73g', 'Two people stand at opposite sides of a table.', 'The Tale of Mr. Morton'),
    156: ('https://i.ytimg.com/vi/Ex-ibI2MWIg/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Ex-ibI2MWIg', 'Red and blue figures pull against one another.', 'No More Kings'),
    157: ('https://i.ytimg.com/vi/ts7JU41OiSY/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=ts7JU41OiSY', 'Two riders travel in opposite directions on horseback.', "The Shot Heard 'Round the World"),
    158: ('https://i.ytimg.com/vi/lA5VrhQAZA8/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=lA5VrhQAZA8', 'A cast of animated characters surrounds the Schoolhouse Rock Live title.', 'The Preamble'),
    159: ('https://i.ytimg.com/vi/CGHGDO_b_q0/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=CGHGDO_b_q0', 'A crowd raises hands towards three people carrying signs.', "Sufferin' till Suffrage"),
    160: ('https://i.ytimg.com/vi/SZ8psP4S6BQ/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=SZ8psP4S6BQ', 'A rolled bill stands with a child on a flight of stairs.', 'I’m Just a Bill'),
    161: ('https://i.ytimg.com/vi/5ZQl6XBo64M/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=5ZQl6XBo64M', 'A large group of people stands in front of a United States flag.', 'The Great American Melting Pot'),
    162: ('https://i.ytimg.com/vi/QyrIj_-9M3U/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=QyrIj_-9M3U', 'Characters gather around the yellow letters of Schoolhouse Rock Live.', 'Elbow Room'),
    163: ('https://i.ytimg.com/vi/9EAnuMBUsyI/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=9EAnuMBUsyI', 'A red, white and blue star appears below the word “Fireworks”.', 'Fireworks'),
    164: ('https://i.ytimg.com/vi/aBx-ilTzLec/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=aBx-ilTzLec', 'A man and two children stand in front of a line of inventions.', 'Mother Necessity'),
    165: ('https://i.ytimg.com/vi/pKSGyiT-o3o/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=pKSGyiT-o3o', 'Three circles surround a group of officials.', 'Three-Ring Government'),
    166: ('https://i.ytimg.com/vi/TwmoBFVNsN4/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=TwmoBFVNsN4', 'A woman wearing a red, white and blue crown holds up a sheet of paper.', 'I’m Gonna Send Your Vote to College'),
    167: ('https://i.ytimg.com/vi/8fUFZ_mIbbk/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=8fUFZ_mIbbk', 'Two figures face each other in front of a plain background.', 'Presidential Minute'),
    168: ('https://i.ytimg.com/vi/5WwcB4o1x_4/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=5WwcB4o1x_4', 'A man in red stretches his arms upward in the rain.', 'A Victim of Gravity'),
    169: ('https://i.ytimg.com/vi/MGgajx1pGPU/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=MGgajx1pGPU', 'A figure flies across a sky filled with stars.', 'Interplanet Janet'),
    170: ('https://i.ytimg.com/vi/jh2-g3ftCaE/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=jh2-g3ftCaE', 'A cutaway of a person’s torso shows the stomach.', 'The Body Machine'),
    171: ('https://i.ytimg.com/vi/1_22fZdI_vA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=1_22fZdI_vA', 'A dancer in yellow takes a step with arms raised.', 'Do the Circulation'),
    172: ('https://i.ytimg.com/vi/c7L4tsOFAG0/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=c7L4tsOFAG0', 'A pale globe is surrounded by puffs of smoke.', 'The Energy Blues'),
    173: ('https://i.ytimg.com/vi/ns4Im3jBWUc/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=ns4Im3jBWUc', 'A cartoon skeleton faces the viewer.', 'Them Not-So-Dry Bones'),
    174: ('https://i.ytimg.com/vi/U5urCxHc1ps/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=U5urCxHc1ps', 'A silhouette appears inside the lettering of the word “Electricity”.', 'Electricity, Electricity'),
    175: ('https://i.ytimg.com/vi/M9S-GDIaBww/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=M9S-GDIaBww', 'A smiling woman wearing a headset sits behind a screen.', 'Telegraph Line'),
    176: ('https://i.ytimg.com/vi/mah1FXF4CoU/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=mah1FXF4CoU', 'A cartoon sun character stands beneath a circus sign.', 'The Greatest Show on Earth (The Weather Show)'),
    177: ('https://i.vimeocdn.com/video/446834749-1db45326a03a2275de229fe40d7606723d854953be2f5f66f791763a2640713f-d?f=webp&amp;region=us', 'Vimeo', 'https://vimeo.com/72876793', 'A man in a red shirt holds a black case beside a cartoon computer.', 'Scooter Computer and Mr. Chips · Introduction'),
    178: ('https://i.ytimg.com/vi/V6aMd37gtRQ/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=V6aMd37gtRQ', 'A character looks up at a speech bubble filled with letters.', 'Scooter Computer and Mr. Chips · Hardware'),
    179: ('https://www.dailymotion.com/thumbnail/video/x8j9bfi', 'Dailymotion', 'https://www.dailymotion.com/video/x8j9bfi', 'A man in a red shirt points towards a computer beside him.', 'Scooter Computer and Mr. Chips · Software'),
    180: ('https://i.ytimg.com/vi/ULw_lnqjcBs/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=ULw_lnqjcBs', 'A character in a white suit stands before a “Data Processor” sign.', 'Scooter Computer and Mr. Chips · Number Cruncher'),
    181: ('https://i.ytimg.com/vi/oeII0QCovhA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=oeII0QCovhA', 'Two people load boxes into the back of a small truck.', 'Dollars and Sense'),
    182: ('https://i.ytimg.com/vi/Clw6ArfQW6U/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Clw6ArfQW6U', 'A figure sits on a pile of money beside two stacks of coins.', 'Tax Man Max'),
    183: ('https://i.ytimg.com/vi/LCNOusEziKg/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=LCNOusEziKg', 'A pink piggy bank with a red bow tie looks up.', 'Where the Money Goes'),
    184: ('https://i.ytimg.com/vi/Vce1OXTjIQo/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=Vce1OXTjIQo', 'Seven weekday initials are written across the top of a calendar.', '$7.50 Once a Week'),
    185: ('https://i.ytimg.com/vi/qaHnejpwkc4/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=qaHnejpwkc4', 'Two figures travel down a road towards distant mountains.', 'Tyrannosaurus Debt'),
    186: ('https://www.dailymotion.com/thumbnail/video/x6qa1jy', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa1jy', 'A group of shoppers gathers at the entrance to a mall.', 'This for That'),
    187: ('https://i.ytimg.com/vi/foaYpoH0Fnk/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=foaYpoH0Fnk', 'A man sits between two computer monitors.', "Walkin' on Wall Street"),
    188: ('https://i.ytimg.com/vi/RkPRHoddFXI/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=RkPRHoddFXI', 'A postman carries a blue bag of letters.', 'The Check’s in the Mail'),
    189: ('https://www.dailymotion.com/thumbnail/video/x6qa0ye', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa0ye', 'A globe, green trees and a rainbow appear against a yellow background.', 'Report from the North Pole'),
    190: ('https://www.dailymotion.com/thumbnail/video/x6qa1cj', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa1cj', 'A group of children and adults stands on a green hillside.', 'The Little Things We Do'),
    191: ('https://www.dailymotion.com/thumbnail/video/x6qa1ck', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa1ck', 'Three cartoon light bulbs appear above red, white and blue bunting.', 'The Trash Can Band'),
    192: ('https://www.dailymotion.com/thumbnail/video/x6qa1cm', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa1cm', 'A reservoir is drawn in a clearing surrounded by trees.', "You Oughta Be Savin' Water"),
    193: ('https://www.dailymotion.com/thumbnail/video/x6qa1ci', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa1ci', 'Logs are piled at the edge of a forest.', 'The Rainforest'),
    194: ('https://www.dailymotion.com/thumbnail/video/x6qa0yg', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa0yg', 'Fish and coral surround a girl swimming underwater.', 'Save the Ocean'),
    195: ('https://www.dailymotion.com/thumbnail/video/x6qa0yd', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa0yd', 'A cartoon cat and a group of animals float above each other in layers.', 'Fat Cat Blue: The Clean Rivers Song'),
    196: ('https://www.dailymotion.com/thumbnail/video/x6qa0yb', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa0yb', 'A child bends down among flowers with a butterfly nearby.', 'A Tiny Urban Zoo'),
    197: ('https://www.dailymotion.com/thumbnail/video/x6qa0yf', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa0yf', 'Cars crowd a road beneath a bright yellow sun.', 'Solar Power to the People'),
    198: ('https://www.dailymotion.com/thumbnail/video/x6qa1cl', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa1cl', 'A diagram shows air moving through a house.', 'Windy and the Windmills'),
    199: ('https://www.dailymotion.com/thumbnail/video/x6qa0yc', 'Dailymotion', 'https://www.dailymotion.com/video/x6qa0yc', 'A person carries a shopping bag in front of a display of produce.', 'Don’t Be a Carbon Sasquatch'),
    200: ('https://i.ytimg.com/vi/mL2gTqic_BY/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=mL2gTqic_BY', 'A performer stands beside an instrument under red stage lights.', 'The 3 R’s'),
    201: ('https://i.ytimg.com/vi/JwhouCNq-Fc/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=JwhouCNq-Fc', 'A crowned figure with a ruff appears beside the question “What makes a poem a poem?”', 'What makes a poem … a poem?'),
    202: ('https://i.ytimg.com/vi/gCfzeONu3Mo/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=gCfzeONu3Mo', 'Two cartoon characters face each other beneath an empty speech bubble.', 'How miscommunication happens (and how to avoid it)'),
    203: ('https://i.ytimg.com/vi/3klMM9BkW5o/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=3klMM9BkW5o', 'A speaker raises one hand before a crowd.', 'How to use rhetoric to get what you want'),
    204: ('https://i.ytimg.com/vi/A0edKgL9EgM/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=A0edKgL9EgM', 'The silhouette of a person walks towards a large yellow question mark.', 'The art of the metaphor'),
    205: ('https://i.ytimg.com/vi/IiR-bnCHIYo/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=IiR-bnCHIYo', 'A speaker addresses a crowd beneath the words “Verbal irony”.', 'What is verbal irony?'),
    206: ('https://i.ytimg.com/vi/RSoRzTtwgP4/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=RSoRzTtwgP4', 'A pencil and a sheet of illustrated notes appear beside the words “How to write descriptively”.', 'How to write descriptively'),
    207: ('https://i.ytimg.com/vi/1lo8EomDrwA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=1lo8EomDrwA', 'A woman in a white top stands beside the words “Mere exposure effect”.', 'Why we love repetition in music'),
    208: ('https://i.ytimg.com/vi/7yDmGnA8Hw0/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=7yDmGnA8Hw0', 'A bridge glows above a dark ravine in the title image.', 'Can you solve the bridge riddle?'),
    209: ('https://i.ytimg.com/vi/N5vJSNXPEwA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=N5vJSNXPEwA', 'Four people in coloured hats sit facing the same way.', 'Can you solve the prisoner hat riddle?'),
    210: ('https://i.ytimg.com/vi/wkPR4Rcf4ww/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=wkPR4Rcf4ww', 'Identical suited figures carrying briefcases stand in a row.', 'What makes something “Kafkaesque”?'),
    211: ('https://i.ytimg.com/vi/ctaPAm14L10/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=ctaPAm14L10', 'A seated reader holds a book at the edge of a dark drawing.', 'How fiction can change reality'),
    212: ('https://i.ytimg.com/vi/cXNTArhA0Jg/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=cXNTArhA0Jg', 'Several figures in an illustrated panel appear beneath the title about interpreters.', 'How interpreters juggle two languages at once'),
    213: ('https://i.ytimg.com/vi/YvABHCJm3aA/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=YvABHCJm3aA', 'The word “doubt” appears in a bright yellow field.', 'Why is there a “b” in doubt?'),
    214: ('https://i.ytimg.com/vi/RZFYuX84n1U/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=RZFYuX84n1U', 'A cartoon character holds up both hands beneath a large title.', 'In on a secret? That’s dramatic irony'),
    215: ('https://i.ytimg.com/vi/th-zyfvwDdI/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=th-zyfvwDdI', 'A purple character in the shape of a semicolon appears beside the title.', 'How to use a semicolon'),
    216: ('https://i.ytimg.com/vi/URuMb15CWJs/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=URuMb15CWJs', 'A drawing of a reader and a poem appears beside hand written lettering.', 'The pleasure of poetic pattern'),
    217: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2024/146716_neighbours_en_keyart_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/neighbours_voisins/', 'Two men in white shirts kneel on the grass with their arms joined between them.', 'Neighbours'),
    218: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2024/bigsnit_en_keyart_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/big_snit/', 'Thick brown letters spell out the film title on a grey surface.', 'The Big Snit'),
    219: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2024/lechatcolla_en_keyart_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/the-cat-came-back/', 'A small crooked house stands beside the animated title.', 'The Cat Came Back'),
    220: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2024/thesweater_en_keyart_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/sweater/', 'A group of hockey players stands below the title in red lettering.', 'The Sweater'),
    221: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2024/145829_lechateaudesable_en_keyart_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/sand_castle/', 'A figure made of sand leans over the handwritten film title.', 'The Sand Castle'),
    222: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2025/begonedullcare_en_keyart_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/begone_dull_care/', 'Purple shapes appear behind the handwritten title.', 'Begone Dull Care'),
    223: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2024/Canada-Vignettes-The-Log-Drivers-Waltz_Keyart_02_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/log_drivers_waltz/', 'A figure travels over a red log in a river between evergreens.', 'Log Driver’s Waltz'),
    224: ('https://assets.nfbcdn.ca/medias/norman/thumbs_xlarge/2024/blackfly_keyart_en_16x9.jpg?w=2048&h=', 'National Film Board of Canada', 'https://www.nfb.ca/film/blackfly/', 'An oversized blackfly faces an open mouth beside the film title.', 'Blackfly'),
    'rome': ('https://i.ytimg.com/vi/K9ahNR19myM/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=K9ahNR19myM&t=408s', 'Two men in Roman clothing stand close together, looking towards the same point.', 'Rome · Senate scene'),
    'zulu': ('https://i.ytimg.com/vi/skq7xYpu6SI/hqdefault.jpg', 'YouTube', 'https://www.youtube.com/watch?v=skq7xYpu6SI', 'Two men in red uniforms and white helmets stand beside a covered wagon.', 'Zulu · Film clip'),
}


def _case(number):
    """Draw the observations given to the reader, leaving the inference open."""
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 570 264">',
           '<rect width="570" height="264" rx="12" fill="#18342b"/>',
           '<g font-family="sans-serif" fill="#f3ebd7" font-size="23">']
    if number == 47:
        alt = "The phone reads 8:00, 8:20, 8:40, 9:00, 9:20 and 9:40. The wall clock reads 8:00, 8:20, 8:40, 9:07, 9:15 and 9:40 respectively."
        title = "The first six checks"
        for j, times in enumerate([("8:00", "8:00"), ("8:20", "8:20"), ("8:40", "8:40"),
                                   ("9:00", "9:07"), ("9:20", "9:15"), ("9:40", "9:40")]):
            x = 73 + j * 85
            svg.append(f'<circle cx="{x}" cy="91" r="34" fill="none" stroke="#eac392" stroke-width="2"/>')
            h, m = map(int, times[1].split(":"))
            for degrees, length in ((h * 30 + m / 2, 18), (m * 6, 28)):
                svg.append(f'<path d="M{x} 91v-{length}" stroke="#f3ebd7" stroke-width="3" stroke-linecap="round" transform="rotate({degrees} {x} 91)"/>')
            for y, label in zip((161, 239), times[::-1]):
                svg.append(f'<text x="{x}" y="{y}" text-anchor="middle">{label}</text>')
        svg += ['<text x="43" y="34" fill="#eac392">Wall clock</text>',
                '<path stroke="#648371" d="M35 178H535"/><text x="43" y="207" fill="#eac392">Phone</text>']
    else:
        alt = "The same 18 members took part in each period. Eleven used a bench before the change and thirteen used one during the trial."
        title = "Robotics club bench use"
        for y, label, total in ((53, "Before", 11), (163, "During the trial", 13)):
            svg += [f'<text x="34" y="{y}">{label}</text><text x="534" y="{y}" text-anchor="end">{total} of 18</text>']
            for j in range(18):
                fill = "#eac392" if j < total else "none"
                svg.append(f'<rect x="{36 + 28*j}" y="{y + 22}" width="19" height="32" rx="4" fill="{fill}" stroke="#eac392" stroke-width="2"/>')
    svg.append('</g></svg>')
    image = 'data:image/svg+xml;base64,' + base64.b64encode(''.join(svg).encode()).decode()
    return f'<figure class="lesson-visual"><img src="{image}" alt="{escape(alt)}" width="570" height="264"><figcaption>{title} · Seminar Schools</figcaption></figure>'


def figure(n):
    if n == 225:
        return '<div class="lesson-pair">' + figure("rome") + figure("zulu") + '</div>'
    if n in (47, 57):
        return _case(n)
    img, by, page, alt, caption = (escape(x, quote=True) for x in _MEDIA[n])
    return (f'<figure class="lesson-visual"><a href="{page}" rel="noreferrer">'
            f'<img alt="{alt}" src="{img}" decoding="async" referrerpolicy="no-referrer"></a>'
            f'<figcaption>{caption} · <a href="{page}" rel="noreferrer">{by}</a></figcaption></figure>')


if __name__ == "__main__":
    for i in range(1, 226):
        markup = figure(i)
        assert markup.count('<img ') == (2 if i == 225 else 1)
        assert 'alt=""' not in markup and 'https://http' not in markup
    print("Checked 225 numbered lessons with distinct Rome and Zulu entries.")
