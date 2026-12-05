from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.chat import KnowledgeSourceType, to_camel


class ToolArguments(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
    )


class SearchProductsArgs(ToolArguments):
    keyword: str | None = Field(default=None, max_length=100)
    category: str | None = Field(default=None, max_length=120)
    color: str | None = Field(default=None, max_length=80)
    size: str | None = Field(default=None, max_length=40)
    min_price: int | None = Field(default=None, ge=0)
    max_price: int | None = Field(default=None, ge=0)
    availability: Literal["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"] | None = None
    limit: int = Field(default=6, ge=1, le=12)

    @model_validator(mode="after")
    def validate_price_range(self) -> "SearchProductsArgs":
        if (
            self.min_price is not None
            and self.max_price is not None
            and self.min_price > self.max_price
        ):
            raise ValueError("Minimum price cannot exceed maximum price.")
        return self


class ProductDetailsArgs(ToolArguments):
    slug: str = Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=120)


class ProductAvailabilityArgs(ProductDetailsArgs):
    color: str | None = Field(default=None, max_length=80)
    size: str | None = Field(default=None, max_length=40)


class RelatedProductsArgs(ToolArguments):
    product_slug: str = Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=120)
    category: str | None = Field(default=None, max_length=120)
    occasion: str | None = Field(default=None, max_length=80)
    required_slots: list[Annotated[str, Field(max_length=40)]] = Field(
        default_factory=list, max_length=6
    )
    palette: list[Annotated[str, Field(max_length=40)]] = Field(default_factory=list, max_length=6)
    compatible_styles: list[Annotated[str, Field(max_length=40)]] = Field(
        default_factory=list, max_length=6
    )
    compatible_materials: list[Annotated[str, Field(max_length=40)]] = Field(
        default_factory=list, max_length=6
    )
    limit: int = Field(default=6, ge=1, le=12)


class CompleteLookArgs(ToolArguments):
    anchor_product_slug: str | None = Field(
        default=None, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=120
    )
    anchor_category: str | None = Field(default=None, max_length=120)
    occasion: str | None = Field(default=None, max_length=80)
    required_slots: list[Annotated[str, Field(max_length=40)]] = Field(
        default_factory=list, max_length=6
    )
    palette: list[Annotated[str, Field(max_length=40)]] = Field(default_factory=list, max_length=6)
    compatible_styles: list[Annotated[str, Field(max_length=40)]] = Field(
        default_factory=list, max_length=6
    )
    compatible_materials: list[Annotated[str, Field(max_length=40)]] = Field(
        default_factory=list, max_length=6
    )
    max_budget_vnd: int | None = Field(default=None, ge=0, le=1_000_000_000)
    limit: int = Field(default=6, ge=1, le=12)

    @model_validator(mode="after")
    def require_anchor_or_category(self) -> "CompleteLookArgs":
        if self.anchor_product_slug is None and self.anchor_category is None:
            raise ValueError("An anchor product or category is required.")
        return self


class SearchKnowledgeArgs(ToolArguments):
    query: str = Field(min_length=2, max_length=300)
    locale: Literal["vi", "en"] = "vi"
    source_types: list[KnowledgeSourceType] = Field(min_length=1, max_length=6)
    category_ids: list[str] | None = Field(default=None, max_length=20)
    tags: list[str] | None = Field(default=None, max_length=20)
    limit: int = Field(default=5, ge=1, le=8)
