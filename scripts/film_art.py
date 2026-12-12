"""Close reading activities for the numbered lessons and their subject aliases."""
from html import escape


def response(key, title, lines=3):
    return (f'<label class="fa-note" for="fa-{key}"><span>{escape(title)}</span>'
            f'<textarea id="fa-{key}" data-fa-field="{key}" rows="{lines}" autocomplete="off"></textarea></label>')


def activity(n):
    if n == 1:
        body = f"""
        <h2 id="fa-heading">Test the father’s claim</h2>
        <p><a href="https://www.youtube.com/watch?v=Vwk0u5Y3b68" target="_blank" rel="noopener"><cite>Ran</cite> scene, 0:00 to 0:58</a>. The father snaps one arrow and holds three together. As the son in blue takes the bundle, pause and record your prediction.</p>
        <div class="fa-columns">
          <div>{response('prediction','At 0:58, what do you expect the son to do? Give a clue.',4)}</div>
          <details>
            <summary>See the result and revise your prediction</summary>
            <p><a href="https://www.youtube.com/watch?v=Vwk0u5Y3b68&amp;t=58s" target="_blank" rel="noopener">Play 0:58 to 1:04 in the same scene</a>. The son bends the bundle over his knee. It snaps.</p>
            {response('revision','What did his action prove about the bundle? What can it tell us about the brothers?',4)}
          </details>
        </div>
        <details>
          <summary>Optional study of movement in a different shot</summary>
          <p>The times below belong to Tony Zhou’s video essay <cite>Composing Movement</cite>. <a href="https://www.youtube.com/watch?v=doaQC-S8de8" target="_blank" rel="noopener">Watch from the beginning to 0:28</a>, then examine this frame from <cite>Ran</cite>.</p>
          <figure>
            <a href="/modules/1/images/ran-at-028.png" target="_blank" rel="noopener"><img src="/modules/1/images/ran-at-028.png" alt="The father sits in pale robes in a dark room. A bright streak crosses behind him at the height of his head, with flames farther back." width="1135" height="663" loading="lazy"></a>
            <figcaption>Frame at 0:28 in <cite>Composing Movement</cite>. <a href="/modules/1/images/ran-at-028.png" target="_blank" rel="noopener">Inspect the full image</a></figcaption>
          </figure>
          <div class="fa-columns">
            <div><h3>The still frame</h3><p>Compare the brightness of the robes with the darkness around them. Trace one line or shape that guides your eye.</p>
              {response('still','What do you notice first? How does the arrangement draw you there?')}
            </div>
            <div><h3>The moving shot</h3><p><a href="https://www.youtube.com/watch?v=doaQC-S8de8&amp;t=25s" target="_blank" rel="noopener">Replay 0:25 to 0:31</a>. Follow the streak across the frame while the seated figure stays still.</p>
              {response('motion','Where does your attention move on replay? How does that affect the mood?')}
            </div>
          </div>
        </details>"""
    elif n == 43:
        body = f"""
        <h2 id="fa-heading">Follow the grain across the field</h2>
        <div class="fa-painting">
          <figure>
            <a href="/modules/43/study-image.jpg" target="_blank" rel="noopener"><img src="/modules/43/study-image.jpg" width="1024" height="766" alt="Three figures in the foreground bend towards scattered stalks. A strip of field separates them from stacked crops, a cart, smaller workers and a rider in the distance."></a>
            <figcaption>Jean-François Millet, <cite>The Gleaners</cite>, 1857. Oil on canvas, Musée d’Orsay, RF 592. <a href="/modules/43/study-image.jpg" target="_blank" rel="noopener">Inspect the whole painting at full size</a></figcaption>
            <details id="fa-description">
              <summary>Read a description of the image</summary>
              <p>Three figures in head coverings and long skirts bend towards the ground. Two reach down. The figure on the right stands a little higher. Loose stalks lie near their hands. Across a stretch of open field are heaps of grain, a cart and many smaller figures. A rider sits near the right edge. The light picks out the distant field and parts of the three figures in front.</p>
            </details>
          </figure>
          <div>
            {response('near','Look near the three figures’ hands. What do you see?',2)}
            {response('far','Across the open field, what do you notice about the size or light of the harvest?',2)}
            {response('reading','What does the contrast suggest about the work of gathering grain?',3)}
          </div>
        </div>
        <div class="fa-columns">
          <details>
            <summary>Check the Salon record</summary>
            <p><a href="https://www.musee-orsay.fr/en/artworks/des-glaneuses-342" target="_blank" rel="noopener">Musée d’Orsay exhibition history</a>. Find the 1857 Paris Salon entry, catalogue number 1936.</p>
            {response('salon','What does the entry establish about where and when people could see this painting?')}
          </details>
          <details>
            <summary>Read a critic writing in 1857</summary>
            <p><a href="https://upload.wikimedia.org/wikipedia/commons/b/bc/Le_Salon_de_1857_-_peinture%2C_sculpture_%28IA_lesalonde1857pei00duca%29.pdf#page=51" target="_blank" rel="noopener">Maxime Du Camp, <cite>Le Salon de 1857</cite>, pp. 43–46</a> (French PDF). Locate his discussion of Millet.</p>
            {response('critic','Give one judgement in your own words. Name the critic and the printed page.')}
          </details>
        </div>
        {response('reconsider','Return to your first response. Which detail would you keep or change? Explain what the record or this single review adds.')}"""
    elif n == 53:
        body = f"""
        <h2 id="fa-heading">Caption the encounter before the next cut</h2>
        <p>Read each camera view or pause <a href="https://www.youtube.com/watch?v=_SsccRkLLzU" target="_blank" rel="noopener"><cite>Points of View</cite> from The Guardian</a> when the picture fades to black.</p>
        <div class="fa-columns">
          <div><h3>1. Facing the runner</h3>
            <p>A young man with very short hair runs down a city street towards the camera. The picture fades to black.</p>
            {response('front','Write a caption for the front view.',2)}
          </div>
          <div><h3>2. Behind the runner</h3>
            <p>The runner reaches a man in a suit who is carrying a briefcase. Their bodies make contact near the case.</p>
            {response('behind','Write a caption for the rear view.',2)}
          </div>
        </div>
        <details>
          <summary>Reveal the third camera angle</summary>
          <h3>3. Above the street</h3>
          <p>From higher up, we see bricks falling from scaffolding. The young man pushes the man in the suit away from their path.</p>
          {response('above','Caption the wider view. Keep the first two captions for comparison.',2)}
          <div class="fa-columns">
            <div>{response('verbs','Which verb from an earlier caption would you keep or replace? Give both versions.',2)}</div>
            <div>{response('detail','What visible detail justifies your choice of verb?',2)}</div>
          </div>
          <h3>What can the advert establish?</h3>
          <p>The final narration calls for a fuller view. The newspaper’s name appears at the end.</p>
          <div class="fa-columns">
            <div>{response('action','What can the three shots establish about the encounter?')}</div>
            <div>{response('claim','What does the advert suggest about the newspaper? Which reporting would you check to test that claim?')}</div>
          </div>
        </details>"""
    else:
        return ''
    return (f'<section class="ss-film-art" aria-labelledby="fa-heading" data-fa="{n}">{body}'
            '<output class="fa-status" aria-live="polite"></output></section>')
