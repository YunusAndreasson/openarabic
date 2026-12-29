"""Custom exceptions for the translation pipeline."""


class TranslationError(Exception):
    """Custom exception for translation failures"""


class AudioGenerationError(Exception):
    """Custom exception for audio generation failures"""


class ValidationError(Exception):
    """Custom exception for data validation failures"""
