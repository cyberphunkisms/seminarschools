"""Two self-contained writing experiments that work without a network connection."""

def _genre(key, prompt):
    return f'<label>{prompt}<select data-ml="{key}"><option value="">Choose a genre</option><option>Comedy</option><option>Romance</option><option>Mystery</option></select></label>'

def _text(key, prompt):
    return f'<label>{prompt}<input type="text" autocomplete="off" data-ml="{key}" maxlength="300"></label>'

def _note(key, prompt):
    return f'<label>{prompt}<textarea data-ml="{key}" rows="3" maxlength="2200"></textarea></label>'

def _button(key, label):
    return f'<button type="button" data-ml-click="{key}">{label}</button>'

def _song():
    return f"""
    <h2 id="ml-heading">What arrived on Wednesday?</h2>
    <p>Keep the first two lines. Can a single word in the third line turn this into a comedy, a romance or a mystery?</p>
    <div class="ml-lines"><p>On Monday a rose arrived.</p><p>On Tuesday a key arrived.</p>
    <p data-ml-line>On Wednesday …</p></div>
    <div data-ml-stage="write">
      <label>How are you playing?<select data-ml="mode">
        <option value="pair">With a listener</option><option value="solo">On my own</option>
      </select></label>
      <p>Choose privately. Finish the line without naming the genre.</p>
      {_genre('genre','Writer’s secret genre')}
      {_text('line','On Wednesday …')}
      <div data-ml-pair>
        <p>Hide your choice before handing over the screen. Read all three lines aloud.</p>
        {_button('hide','Hide my choice and pass to the listener')}
      </div>
      <div data-ml-solo hidden>
        <h3>Try a second ending</h3>
        <p>Keep Monday and Tuesday. Choose a different genre for Wednesday. Read both endings aloud and quote the word or phrase in each that guides your reading.</p>
        {_text('cue1','Clue in your first ending')}
        {_genre('genre2','Second genre')}
        {_text('line2','In the second version, on Wednesday …')}
        {_text('cue2','Clue in your second ending')}
        {_button('compare','Compare the two readings')}
      </div>
    </div>
    <div data-ml-stage="listen" hidden>
      <h3 tabindex="-1">Listener’s turn</h3>
      <p>Listen to the three lines. Which kind of story do you hear? Type the exact word or phrase from Wednesday that led you there.</p>
      {_genre('guess','My guess')}
      {_text('clue','Words I heard on Wednesday')}
      {_button('reveal','Reveal the writer’s choice')}
    </div>
    <div data-ml-stage="result" hidden>
      <h3 tabindex="-1">What gave it away?</h3>
      <p class="ml-result" data-ml-result></p>
      {_note('reason','How did the clue change what the rose or key could mean?')}
      {_button('edit','Return to the writer')}
    </div>
    <details class="ml-more">
      <summary>Optional listening comparison with Blind Melon</summary>
      <p>Play the <a href="https://www.youtube.com/watch?v=lkkcNJaDm9Q" target="_blank" rel="noopener noreferrer">original recording</a> and <a href="https://www.youtube.com/watch?v=k6to8QyaA1Y" target="_blank" rel="noopener noreferrer">Blind Melon’s cover</a>. Stop each after the first sung “Three is a magic number”. Tap along and listen for the word that lasts longest or lands hardest.</p>
      <div class="ml-pair">{_text('original','Original recording · word and sound')}{_text('cover','Blind Melon · word and sound')}</div>
      {_note('listening','How does the delivery affect the line? If the emphasis sounds the same, describe the beat behind it.')}
    </details>"""

def _punctuation():
    return f"""
    <h2 id="ml-heading">Do these statements belong together?</h2>
    <p>Write two statements that can each stand alone. Leave off the final marks. Read the same words aloud both ways, then choose the version you would publish.</p>
    <div class="ml-pair">{_text('first','First statement')}{_text('second','Second statement')}</div>
    <label class="ml-check"><input data-ml="capital" type="checkbox">Keep the second statement’s capital letter for a name or the word “I”.</label>
    <div class="ml-readings">
      <div data-ml-reading="period"><strong>Full stop</strong><p></p></div>
      <div data-ml-reading="semi"><strong>Semicolon</strong><p></p></div>
    </div>
    <div class="ml-choices" role="group" aria-label="Choose the version you would publish">
      {_button('period','Use a full stop')}{_button('semi','Use a semicolon')}
    </div>
    {_note('link','What connection might a reader infer? Which words support it?')}
    <h3>Try a pair that may work better apart</h3>
    <div class="ml-lines"><p>The bus was late. Our cat has green eyes.</p>
      <p>The bus was late&#59; our cat has green eyes.</p></div>
    {_note('separate','What link does the semicolon invite you to look for? Explain why you might keep the sentences separate.')}
    <p>For another example, revisit <a href="https://ed.ted.com/lessons/how-to-use-a-semicolon-emma-bryce" target="_blank" rel="noopener noreferrer">Emma Bryce’s TED-Ed lesson on semicolons</a>.</p>"""

def activity(n):
    render = {'136': _song, '215': _punctuation}.get(str(n))
    if not render:
        return ''
    return f"""<section class="ml-lab" data-ml-lab="{n}" aria-labelledby="ml-heading">
      <div class="ml-screen">{render()}
        <p class="ml-notice" role="status" aria-live="polite"></p>
        <div class="ml-storage"><small>These answers stay in this browser and travel with your text copy.</small>{_button('clear','Clear this activity')}</div>
      </div><div class="ml-paper"></div>
      <noscript><p>Use paper to record both readings and mark which detail changes the meaning.</p></noscript>
    </section>"""
