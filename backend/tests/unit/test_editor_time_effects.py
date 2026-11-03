"""Segment speed, fades and caption translation in the editor's server renderer."""

from pathlib import Path

import pytest
from pydantic import ValidationError

from src.editor_document import (
    EditDocument,
    continuous_segments,
    display_words,
    edit_duration,
    mapped_broll,
    mapped_words,
    write_ass,
)
from src.media.captions import caption_line_starts

FOOTAGE = {
    "id": 1,
    "width": 1080,
    "height": 1920,
    "duration": 20,
    "fileUrl": "https://videos.pexels.com/a.mp4",
}


def document(**changes):
    return EditDocument.model_validate(
        {
            "segments": [
                {"id": "fast", "start": 0, "end": 2, "speed": 2},
                {"id": "slow", "start": 2, "end": 3, "speed": 0.5},
            ],
            "words": [
                {"id": "a", "start": 0, "end": 0.5, "text": "Hello"},
                {"id": "b", "start": 1, "end": 1.5, "text": "world"},
                {"id": "c", "start": 2, "end": 2.5, "text": "today"},
            ],
            **changes,
        }
    )


def test_speed_stretches_the_edit_and_maps_words_and_broll():
    doc = document(broll=[{"id": "b", "start": 1, "end": 2, "offset": 3, "footage": FOOTAGE}])
    assert edit_duration(doc) == pytest.approx(3)
    assert [(w["start"], w["end"]) for w in mapped_words(doc)] == [(0, 0.25), (0.5, 0.75), (1, 2)]
    piece = mapped_broll(doc)[0]
    assert (piece["start"], piece["duration"], piece["offset"]) == (0.5, 0.5, 3)


def test_speed_or_fade_keeps_a_split():
    same = [{"id": "a", "start": 0, "end": 1}, {"id": "b", "start": 1, "end": 2}]
    assert len(continuous_segments(document(segments=same).segments)) == 1
    faster = [same[0], {**same[1], "speed": 2}]
    assert len(continuous_segments(document(segments=faster).segments)) == 2
    faded = [{**same[0], "fadeOut": 0.3}, same[1]]
    assert len(continuous_segments(document(segments=faded).segments)) == 2


def test_fades_cannot_outlast_their_segment():
    with pytest.raises(ValidationError):
        document(segments=[{"id": "s", "start": 0, "end": 1, "speed": 2, "fadeIn": 0.3, "fadeOut": 0.3}])
    assert document(segments=[{"id": "s", "start": 0, "end": 1, "fadeIn": 0.5, "fadeOut": 0.5}])


def test_caption_lines_break_at_pauses_and_marked_words():
    w = lambda start, end, **extra: {"start": start, "end": end, **extra}
    assert caption_line_starts([w(0, 1), w(1.2, 2), w(3.5, 4), w(4, 5)], 4) == [0, 2]
    assert caption_line_starts([w(0, 1), w(1, 2, break_before=True), w(2, 3)], 4) == [0, 1]
    assert caption_line_starts([w(0, 1)] * 5, 2) == [0, 2, 4]


def languages(primary="original", secondary=None, **changes):
    return document(
        segments=[{"id": "s", "start": 0, "end": 3}],
        captions={"primary": primary, "secondary": secondary},
        captionTranslations={
            "Portuguese": {"Hello world today": "Olá mundo de hoje agora"},
            "English": {"Hello world today": "Hi world today"},
        },
        **changes,
    )


def test_translated_main_caption_spreads_over_the_original_line_as_one_line():
    words = display_words(languages("Portuguese"))
    assert [w["text"] for w in words] == ["Olá", "mundo", "de", "hoje", "agora"]
    assert words[0]["id"] == "a" and words[0]["break_before"]
    assert words[-1]["end"] == pytest.approx(2.5)
    assert caption_line_starts(words, 4) == [0]


def test_secondary_caption_in_any_language():
    assert display_words(languages("original", "Portuguese"))[0]["secondary"] == "Olá mundo de hoje agora"
    both = display_words(languages("Portuguese", "English"))
    assert (both[0]["text"], both[0]["secondary"]) == ("Olá", "Hi world today")
    assert display_words(languages("Portuguese", "original"))[0]["secondary"] == "Hello world today"
    assert display_words(languages()) == mapped_words(languages())
    # A language without translated lines keeps the original words.
    assert [w["text"] for w in display_words(languages("German"))] == ["Hello", "world", "today"]


def test_two_language_ass_has_the_secondary_line(tmp_path: Path):
    path = tmp_path / "captions.ass"
    write_ass(path, languages("Portuguese", "English"), 1080, 1920)
    events = [line for line in path.read_text().splitlines() if line.startswith("Dialogue:") and "Olá" in line]
    assert events
    assert all(r"\N{\fs" in e and e.endswith("Hi world today") for e in events)


def test_manual_lines_follow_line_starts_only():
    w = lambda start, end, **extra: {"start": start, "end": end, **extra}
    words = [w(0, 1, lineStart=True), w(5, 6), w(6, 7), w(7, 8), w(8, 9), w(9, 10, lineStart=True)]
    assert caption_line_starts(words, 0) == [0, 5]
    assert caption_line_starts([w(0, 1), w(1, 2, join_previous=True), w(2, 3, join_previous=True)], 1) == [0]
    doc = document(
        segments=[{"id": "s", "start": 0, "end": 3}],
        captions={"wordsPerLine": 0},
        words=[
            {"id": "a", "start": 0, "end": 0.5, "text": "Hello", "lineStart": True},
            {"id": "b", "start": 1, "end": 1.5, "text": "world"},
            {"id": "c", "start": 2.8, "end": 2.9, "text": "today", "lineStart": True},
        ],
    )
    assert caption_line_starts(mapped_words(doc), doc.captions.wordsPerLine) == [0, 2]


def test_first_translation_format_migrates_to_caption_languages():
    legacy = {
        "segments": [{"id": "s", "start": 0, "end": 3}],
        "captionTranslation": {"language": "Portuguese", "display": "bilingual", "lines": {"a": "b"}},
    }
    doc = EditDocument.model_validate(legacy)
    assert doc.captionTranslations == {"Portuguese": {"a": "b"}}
    assert (doc.captions.primary, doc.captions.secondary) == ("original", "Portuguese")
    translated = EditDocument.model_validate({**legacy, "captionTranslation": {**legacy["captionTranslation"], "display": "translated"}})
    assert (translated.captions.primary, translated.captions.secondary) == ("Portuguese", None)
