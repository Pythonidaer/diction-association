from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Pronunciation(BaseModel):
    model_config = ConfigDict(extra="ignore")

    primary: str | None = None
    alternatives: list[str] = Field(default_factory=list)


class SenseRaw(BaseModel):
    model_config = ConfigDict(extra="ignore")

    definition: str
    example: str | None = None
    usage_notes: str | None = None
    countable: bool | None = None
    transitive: bool | None = None
    synonyms: list[str] = Field(default_factory=list)

    @field_validator("definition")
    @classmethod
    def definition_nonempty(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("definition must be non-empty")
        return text


class DictionaryEntry(BaseModel):
    model_config = ConfigDict(extra="ignore")

    word: str
    pronunciation: Pronunciation | None = None
    grammatical_forms: dict[str, Any] = Field(default_factory=dict)
    parts_of_speech: list[str] = Field(default_factory=list)
    meanings: dict[str, list[SenseRaw]] = Field(default_factory=dict)
    etymology: str | None = None
    usage_notes: dict[str, Any] | str | None = None

    @field_validator("word")
    @classmethod
    def word_nonempty(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("word must be non-empty")
        return text
