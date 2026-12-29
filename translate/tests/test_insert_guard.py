"""What insert.py refuses before it pays for audio or writes to the database.

The real process_json_file runs; the audio, the image catalogue and Supabase are fakes.
"""

import json
from unittest.mock import MagicMock, patch

import pytest

from data.models import TranslationValidationError

SENTENCES = [
    ("من كان يؤمن بربه فليقل خيرا", "مَنْ كَانَ يُؤْمِنُ بِرَبِّهِ فَلْيَقُلْ خَيْرًا"),
    ("كتب عمر إلى عماله", "كَتَبَ عُمَرُ إِلَى عُمَّالِهِ"),
]


def translation(index, original, tashkeel):
    word = {
        "arabic": "كان",
        "english": "was",
        "pos": "verb",
        "essential": "كَانَ",
        "essential_translation": "to be",
    }
    return {
        "index": index,
        "original": original,
        "tashkeel": tashkeel,
        "word_by_word": [word] * len(original.split()),
        "full_translation": "A sentence in English",
        "notes": "",
        "verification_status": "success",
        "verification_issues": [],
    }


def article(sentences=SENTENCES, **metadata):
    return {
        "metadata": {
            "title": "On good words",
            "summary": "Two short reports.",
            "difficulty_level": 2,
            "category": "aqeedah",
            **metadata,
        },
        "translations": [translation(i, *pair) for i, pair in enumerate(sentences)],
    }


@pytest.fixture
def insert(tmp_path):
    """Insert an article; tells whether audio was made and what was written."""
    from pipeline import insert as module

    audio = MagicMock(return_value={"arabic_url": "https://test/a.mp3"})
    client = MagicMock()
    table = client.table.return_value.insert
    table.return_value.execute.return_value.data = [{"id": 7}]

    def run(data):
        file = tmp_path / "2_words_translated.json"
        file.write_text(json.dumps(data), encoding="utf-8")
        return module.process_json_file(str(file))

    with (
        patch.multiple(
            module,
            AUDIO_AVAILABLE=True,
            get_author_id=lambda _name: 1,
            get_category_id=lambda _name: 1,
            check_article_exists=lambda _hash: (None, None),
            get_supabase_client=lambda: client,
            insert_article_sentences=MagicMock(),
            archive_files=MagicMock(),
        ),
        patch.object(module, "create_article_audio", audio, create=True),
        patch("utils.image_matcher.match_image", return_value="https://test/i.jpg"),
        patch("utils.image_matcher.invalidate_usage_cache"),
    ):
        run.audio = audio
        run.written = table
        yield run


def test_a_sound_article_is_inserted(insert):
    assert insert(article(total_units=2)) == 7
    insert.audio.assert_called_once()
    insert.written.assert_called_once()


@pytest.mark.parametrize(
    "data",
    [
        pytest.param(
            article([(SENTENCES[0][0], SENTENCES[1][1]), SENTENCES[1]]),
            id="the tashkeel of another sentence",
        ),
        pytest.param(article(title=""), id="no title"),
        pytest.param(article(summary=" "), id="no summary"),
        pytest.param(article(difficulty_level=9), id="no such difficulty level"),
        pytest.param(article(total_units=3), id="a sentence that was not translated"),
    ],
)
def test_a_broken_article_costs_and_writes_nothing(insert, data):
    with pytest.raises(TranslationValidationError):
        insert(data)
    insert.audio.assert_not_called()
    insert.written.assert_not_called()


@pytest.mark.parametrize(
    ("original", "tashkeel"),
    [
        ("من كان يومن", "مَنْ كَانَ يُؤْمِنُ"),
        ("ذلك", "ذَٰلِكَ"),
        ("الى هدى الله", "إِلَىٰ هُدَى اللَّهِ"),
        ("«قال:نعم»، ثم سكت.", "«قَالَ: نَعَمْ»، ثُمَّ سَكَتَ."),
        ("قال صلى الله عليه وسلم", "قَالَ ﷺ"),
        ("قال ﷺ", "قَالَ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ"),
        ("كتب عمر", ""),
    ],
)
def test_the_same_sentence_spelled_otherwise_is_fine(insert, original, tashkeel):
    assert insert(article([(original, tashkeel)])) == 7


def test_sentences_that_open_alike_are_told_apart(insert):
    with pytest.raises(TranslationValidationError):
        insert(
            article(
                [
                    (
                        "قال رسول الله من صمت نجا",
                        "قَالَ رَسُولُ اللَّهِ إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى",
                    )
                ]
            )
        )
