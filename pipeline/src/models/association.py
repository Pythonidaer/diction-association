from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AssociationStrengthRow(BaseModel):
    model_config = ConfigDict(extra="ignore")

    cue: str
    response: str
    response_count: int | None = Field(default=None, alias="R123")
    weight: float | None = Field(default=None, alias="R123.Strength")

    @field_validator("cue", "response")
    @classmethod
    def strip_fields(cls, value: str) -> str:
        return value.strip()
