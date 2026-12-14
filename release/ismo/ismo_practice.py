"""Interactive elements for numbered ESL pages. Both fragments are static HTML."""

from hashlib import sha256
from html import escape


def _order(code, question):
    # Repeatable on each device and on both lesson URLs.
    def rank(i):
        return sha256(f"{code}-{question}-{i}".encode("ascii")).digest()
    return sorted(range(3), key=rank)


def render(d, code):
    """Two reading/listening checks, inside a #workshop stage."""
    code = str(int(code))
    assert len(d["quiz"]) == 2
    out = [f'<div class="ismo-quiz" data-lesson="{code}">']
    for number, quiz in enumerate(d["quiz"], 1):
        assert len(quiz) == 7 and len(set(quiz[1:4])) == 3
        prompt, *items = map(escape, quiz)
        name = f"listen-{code}-{number}"
        out.append(f'<fieldset><legend data-include="">{prompt}</legend>')
        for letter, i in zip("ABC", _order(code, number)):
            out.append(
                f'<label><input type="radio" name="{name}" value="{letter}" '
                f'data-reply="{items[i + 3]}" data-fit="{int(i == 0)}" autocomplete="off"/>'
                f'<span data-include="">{letter}. {items[i]}</span></label>'
            )
        out.append(
            '<span hidden data-include="" class="choice-copy"></span>'
            '<button type="button" hidden class="check-choice">Check my answer</button>'
            '<p class="reply" role="status" aria-live="polite" aria-atomic="true"></p>'
            '</fieldset>'
        )
    # The existing studio's confirmed reset clicks this only after the user agrees.
    out.append('<button type="button" hidden id="place-reset">Clear choices</button>'
               '<small class="choice-storage" role="status"></small></div>')
    return "".join(out)


def listening(d, code):
    """Pronunciation practice, visible in the short lesson's .ss-brief."""
    assert d["say"]
    phrases = "".join(
        f'<button type="button" disabled>{escape(phrase)}</button>' for phrase in d["say"]
    )
    return (
        '<div class="ismo-say" role="group" aria-label="Speaking practice">'
        f'<p>{escape(d["drill"])}</p>'
        '<div class="voice-tools" hidden>'
        '<span>Listen and repeat.</span>'
        '<label><input type="checkbox"/> Slow playback</label>'
        '</div>'
        f'<div class="phrases">{phrases}</div>'
        '<small class="voice-note" role="status" aria-live="polite">Read each example aloud. '
        'Ask a partner to repeat it.</small></div>'
    )
