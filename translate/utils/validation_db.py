"""
Database utilities for word translation validation.

Handles fetching words from database and saving validation improvements.
"""

import logging
from collections import defaultdict
from typing import Any

from utils.storage import get_supabase_client

logger = logging.getLogger(__name__)


def fetch_article_words_for_validation(article_id: int) -> list[dict[str, Any]]:
    """Fetch all words from an article grouped by sentence for validation.

    Args:
        article_id: ID of the article to fetch words from

    Returns:
        list: List of sentence dictionaries, each containing words_data list

    Raises:
        ValueError: If article not found or has no words
    """
    try:
        client = get_supabase_client()

        # Query article_sentences first
        sentences_response = (
            client.table("article_sentences")
            .select("id, arabic, english, position")
            .eq("article_id", article_id)
            .order("position", desc=False)
            .execute()
        )

        if not sentences_response.data:
            raise ValueError(f"No sentences found for article {article_id}")

        # Now fetch all words for these sentences
        sentence_ids = [s["id"] for s in sentences_response.data]

        words_response = (
            client.table("sentence_words")
            .select("id, word_form, english, grammar_note, position, sentence_id")
            .in_("sentence_id", sentence_ids)
            .order("sentence_id", desc=False)
            .order("position", desc=False)
            .execute()
        )

        if not words_response.data:
            raise ValueError(f"No words found for article {article_id}")

        # Pre-build word lookup map (O(n) instead of O(n²))
        words_by_sentence: dict[int, list[dict[str, Any]]] = defaultdict(list)
        for w in words_response.data:
            words_by_sentence[w["sentence_id"]].append(w)

        # Group words by sentence
        sentences_with_words = []
        for sentence_data in sentences_response.data:
            sentence_id = sentence_data["id"]

            # Get words for this sentence (O(1) lookup instead of O(n) scan)
            sentence_words = words_by_sentence.get(sentence_id, [])

            # Transform to validation request format
            words_data = []
            for word in sentence_words:
                word_dict = {
                    "word_id": word["id"],
                    "arabic_word": word["word_form"],
                    "current_english": word["english"],
                    "current_grammar_note": word.get("grammar_note"),
                    "sentence_arabic": sentence_data["arabic"],
                    "sentence_english": sentence_data["english"],
                }
                words_data.append(word_dict)

            if words_data:  # Only include sentences that have words
                sentences_with_words.append(
                    {
                        "sentence_id": sentence_id,
                        "sentence_arabic": sentence_data["arabic"],
                        "sentence_english": sentence_data["english"],
                        "words_data": words_data,
                    }
                )

        total_words = sum(len(s["words_data"]) for s in sentences_with_words)
        logger.info(
            f"Fetched {len(sentences_with_words)} sentences with {total_words} total words from article {article_id}"
        )
        return sentences_with_words

    except Exception as e:
        logger.error(f"Failed to fetch words for article {article_id}: {e}")
        raise


def save_validation_improvements(
    validations: list[dict[str, Any]], words_data: list[dict[str, Any]]
) -> tuple[int, int]:
    """Save validation results to translation_improvements table.

    Args:
        validations: List of validation result dictionaries
        words_data: Original words data with current english/grammar_note

    Returns:
        tuple: (count of saved records, count of skipped records)

    Raises:
        Exception: If database insertion fails
    """
    try:
        client = get_supabase_client()

        # Create lookup map for current values
        word_map = {w["word_id"]: w for w in words_data}

        records_to_insert = []
        skipped_count = 0

        for validation in validations:
            word_id = validation["word_id"]
            current_word = word_map.get(word_id, {})

            # Get suggested values (use current if DeepSeek returns None for correct words)
            suggested_english = (
                validation.get("suggested_english")
                or current_word.get("current_english")
                or ""
            )

            # Get current values for comparison
            current_english = current_word.get("current_english", "")

            # Only save if there's a real difference in English translation
            english_differs = suggested_english != current_english

            if not english_differs:
                # No improvement needed - skip this word
                skipped_count += 1
                continue

            record = {
                "sentence_word_id": word_id,
                "suggested_english": suggested_english,
                "status": "pending",
            }

            # Add validation reasoning to reviewer_notes if available
            if "reasoning" in validation:
                record["reviewer_notes"] = validation["reasoning"]

            records_to_insert.append(record)

        if not records_to_insert:
            logger.info(
                f"No improvements needed - all {skipped_count} words are correct"
            )
            return 0, skipped_count

        # Bulk insert into translation_improvements
        response = (
            client.table("translation_improvements").insert(records_to_insert).execute()
        )

        saved_count = len(response.data) if response.data else 0

        logger.info(
            f"Saved {saved_count} improvements ({skipped_count} words already correct)"
        )
        return saved_count, skipped_count

    except Exception as e:
        logger.error(f"Failed to save validation improvements: {e}")
        raise


def get_all_article_ids() -> list[int]:
    """Get list of all article IDs from database.

    Returns:
        list: List of article IDs

    Raises:
        Exception: If database query fails
    """
    try:
        client = get_supabase_client()

        response = client.table("articles").select("id").execute()

        if not response.data:
            logger.warning("No articles found in database")
            return []

        article_ids = [article["id"] for article in response.data]

        logger.info(f"Found {len(article_ids)} articles in database")
        return article_ids

    except Exception as e:
        logger.error(f"Failed to fetch article IDs: {e}")
        raise


def get_article_title(article_id: int) -> str | None:
    """Get article title for logging purposes.

    Args:
        article_id: ID of the article

    Returns:
        str: Article title or None if not found
    """
    try:
        client = get_supabase_client()

        response = (
            client.table("articles").select("title").eq("id", article_id).execute()
        )

        if response.data and len(response.data) > 0:
            title: str = response.data[0]["title"]
            return title

        return None

    except Exception:
        return None
