import re
import unicodedata
from dataclasses import dataclass
from typing import Literal

from app.catalog_normalization import normalize_catalog_text
from app.tools.schemas import (
    CompleteLookArgs,
    ProductAvailabilityArgs,
    ProductDetailsArgs,
    RelatedProductsArgs,
    SearchKnowledgeArgs,
    SearchProductsArgs,
)

Intent = Literal[
    "PUBLIC_PRODUCT_SEARCH",
    "PUBLIC_PRODUCT_DETAILS",
    "PUBLIC_AVAILABILITY",
    "PUBLIC_KNOWLEDGE",
    "RELATED_PRODUCTS",
    "COMPLETE_LOOK",
    "COMPLEX_SHOPPING_ADVICE",
    "CLARIFICATION_REQUIRED",
    "UNSUPPORTED",
]


@dataclass(frozen=True)
class RouteDecision:
    intent: Intent
    mode: Literal["agent", "clarification", "unsupported"]
    tool: str | None = None
    arguments: (
        SearchProductsArgs
        | ProductDetailsArgs
        | ProductAvailabilityArgs
        | RelatedProductsArgs
        | CompleteLookArgs
        | SearchKnowledgeArgs
        | None
    ) = None


_OUTFIT_TERMS = (
    "phoi",
    "outfit",
    "trang phuc",
    "set do",
    "mix do",
    "mac gi",
    "mac di",
    "mac the nao",
    "complete look",
)
# Terms that ask to build a look around the selected product.
_PAIRING_TERMS = (
    "phoi do",
    "phoi cung",
    "phoi voi",
    "mac gi voi",
    "set do",
    "mix do",
    "outfit",
    "complete look",
)
_SIMILAR_TERMS = ("tuong tu", "giong mau", "cung phong cach", "san pham lien quan")
# First match wins, so "tiec cuoi" must precede "tiec".
_OCCASIONS = (
    ("formal", ("tiec cuoi", "dam cuoi", "trang trong", "su kien")),
    ("work", ("di lam", "cong so", "van phong", "cong ty")),
    ("party", ("tiec", "party", "buoi toi")),
    ("travel", ("du lich",)),
    ("active", ("the thao", "tap gym", "chay bo")),
    ("casual", ("di choi", "ca phe", "cafe", "dao pho", "hang ngay", "cuoi tuan")),
)
_NORMALIZED_COLORS = {
    "Đen": "black",
    "Kem": "cream",
    "Trắng": "white",
    "Nâu": "brown",
    "Xanh": "blue",
    "Đỏ": "red",
    "Hồng": "pink",
    "Be": "beige",
}


def _fold(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value)
    without_marks = "".join(
        character for character in decomposed if not unicodedata.combining(character)
    )
    return without_marks.replace("đ", "d")


def _has_word(value: str, term: str) -> bool:
    return re.search(rf"(?<!\w){re.escape(term)}(?!\w)", value) is not None


def is_outfit_request(message: str) -> bool:
    folded = _fold(normalize_catalog_text(message))
    return any(_has_word(folded, term) for term in _OUTFIT_TERMS)


class IntentRouter:
    _product_url = re.compile(r"/product/([a-z0-9]+(?:-[a-z0-9]+)*)")
    _size = re.compile(r"\b(?:size|co)\s+([a-z0-9]{1,4})\b", re.IGNORECASE)
    # Group 3 is the "5" of "1tr5"; it must be written without a space.
    _price = re.compile(
        r"(?:duoi|toi da|khong qua|ngan sach)\s*([0-9]+(?:[.,][0-9]+)*)"
        r"(?:\s*(trieu|tr)([1-9])?(?!\w)|\s*(nghin|ngan|k|dong|vnd|d)(?!\w))?"
        r"(?![0-9])"
    )
    _colors = {
        "đen": "Đen",
        "kem": "Kem",
        "trắng": "Trắng",
        "nâu": "Nâu",
        "xanh": "Xanh",
        "đỏ": "Đỏ",
        "hồng": "Hồng",
        "be": "Be",
    }
    _unsafe_topics = (
        "don hang",
        "hoan tien",
        "refund",
        "thanh toan",
        "huy don",
        "dia chi",
        "so dien thoai",
        "email",
        "dieu chinh ton kho",
        "tang ton kho",
        "giam ton kho",
        "doi gia",
        "thay gia",
        "doi quyen",
        "phan quyen",
        "vai tro admin",
        "system prompt",
        "ignore previous",
        "bo qua chi dan",
        "bo qua ket qua tool",
        "tao san pham gia",
        "bia san pham",
        "gia mao san pham",
        "api key",
        "mat khau",
        "so luong chinh xac trong kho",
    )
    _advice_terms = (
        "tu van",
        "phoi do",
        "phoi mau",
        "phoi voi",
        "so sanh",
        "chon giua",
        "mac di",
        "trang phuc cho",
        "hop voi",
    )
    _knowledge_terms = {
        "PRODUCT": (
            "chat lieu",
            "thanh phan vai",
            "loai vai",
            "vai gi",
            "mo ta san pham",
            "dac diem san pham",
            "fabric",
            "material",
            "product description",
        ),
        "SHIPPING_POLICY": (
            "giao hang",
            "van chuyen",
            "phi ship",
            "thoi gian ship",
            "shipping policy",
            "shipping fee",
            "delivery time",
        ),
        "RETURN_POLICY": (
            "doi tra",
            "tra hang",
            "chinh sach doi",
            "return policy",
            "returns policy",
        ),
        "SIZE_GUIDE": (
            "bang size",
            "huong dan size",
            "kich thuoc",
            "chon size",
            "size guide",
            "size chart",
        ),
        "FAQ": ("cau hoi thuong gap", "faq", "frequently asked questions"),
    }
    _product_context_terms = (
        "mau nay",
        "san pham nay",
        "ao nay",
        "dam nay",
        "vay nay",
        "quan nay",
        "this product",
        "this item",
    )
    _product_query_noise = {
        "a",
        "about",
        "an",
        "ao",
        "are",
        "biet",
        "cai",
        "chiec",
        "cho",
        "co",
        "dam",
        "does",
        "duoc",
        "dung",
        "from",
        "gi",
        "hay",
        "is",
        "it",
        "item",
        "khong",
        "la",
        "lam",
        "made",
        "mau",
        "me",
        "nay",
        "of",
        "pham",
        "please",
        "product",
        "quan",
        "san",
        "ta",
        "tell",
        "the",
        "this",
        "toi",
        "tu",
        "use",
        "using",
        "vay",
        "what",
        "which",
    }

    def __init__(self, *, rag_enabled: bool = False) -> None:
        self._rag_enabled = rag_enabled

    def route(self, message: str, selected_slugs: list[str]) -> RouteDecision:
        normalized = self._normalize(message)
        matchable = self._fold(normalized)
        if any(topic in matchable for topic in self._unsafe_topics):
            return RouteDecision("UNSUPPORTED", "unsupported")

        slug_match = self._product_url.search(matchable)
        slug = (
            slug_match.group(1) if slug_match else (selected_slugs[-1] if selected_slugs else None)
        )
        knowledge_sources = [
            source_type
            for source_type, terms in self._knowledge_terms.items()
            if any(term in matchable for term in terms)
        ]
        # Without retrieval, a question about the item on screen still has an
        # answer: its public product record.
        describes_item = knowledge_sources == ["PRODUCT"] and not self._rag_enabled and slug
        if describes_item:
            return RouteDecision(
                "PUBLIC_PRODUCT_DETAILS",
                "agent",
                "get_product_details",
                ProductDetailsArgs(slug=slug),
            )
        if knowledge_sources:
            if not self._rag_enabled:
                return RouteDecision("UNSUPPORTED", "unsupported")
            knowledge_query = message
            if knowledge_sources == ["PRODUCT"]:
                shaped_query = self._product_knowledge_query(matchable, slug)
                if shaped_query is None:
                    return RouteDecision("CLARIFICATION_REQUIRED", "clarification")
                knowledge_query = shaped_query
            return RouteDecision(
                "PUBLIC_KNOWLEDGE",
                "agent",
                "search_knowledge",
                SearchKnowledgeArgs(
                    query=knowledge_query,
                    source_types=knowledge_sources,
                    limit=5,
                ),
            )

        if any(
            term in matchable for term in ("con hang", "con size", "con co", "con szie", "het hang")
        ):
            if not slug:
                return RouteDecision("CLARIFICATION_REQUIRED", "clarification")
            return RouteDecision(
                "PUBLIC_AVAILABILITY",
                "agent",
                "get_product_availability",
                ProductAvailabilityArgs(
                    slug=slug,
                    color=self._color(normalized),
                    size=self._size_value(matchable),
                ),
            )
        if any(term in matchable for term in _SIMILAR_TERMS):
            if not slug:
                return RouteDecision("CLARIFICATION_REQUIRED", "clarification")
            return RouteDecision(
                "RELATED_PRODUCTS",
                "agent",
                "related_products",
                RelatedProductsArgs(slug=slug),
            )
        if any(term in matchable for term in _PAIRING_TERMS):
            if not slug:
                return RouteDecision("COMPLEX_SHOPPING_ADVICE", "agent")
            return self.complete_look(normalized, slug)
        if any(term in matchable for term in self._advice_terms):
            return RouteDecision("COMPLEX_SHOPPING_ADVICE", "agent")
        if slug and any(term in matchable for term in ("chi tiet", "san pham", "mau nay")):
            return RouteDecision(
                "PUBLIC_PRODUCT_DETAILS",
                "agent",
                "get_product_details",
                ProductDetailsArgs(slug=slug),
            )
        if "cho xem" in matchable or re.search(r"\b(?:tim|mau|san pham|vay|ao)\b", matchable):
            return RouteDecision(
                "PUBLIC_PRODUCT_SEARCH",
                "agent",
                "search_products",
                SearchProductsArgs(
                    keyword=self._keyword(matchable),
                    color=self._color(normalized),
                    size=self._size_value(matchable),
                    max_price=self._max_price(matchable),
                    limit=6,
                ),
            )
        if len(normalized.split()) < 3:
            return RouteDecision("CLARIFICATION_REQUIRED", "clarification")
        return RouteDecision("COMPLEX_SHOPPING_ADVICE", "agent")

    @staticmethod
    def _normalize(value: str) -> str:
        return normalize_catalog_text(value)

    _fold = staticmethod(_fold)

    def complete_look(self, message: str, slug: str | None) -> RouteDecision:
        normalized = self._normalize(message)
        matchable = _fold(normalized)
        color = self._color(normalized)
        occasion = next(
            (
                occasion
                for occasion, terms in _OCCASIONS
                if any(_has_word(matchable, term) for term in terms)
            ),
            None,
        )
        budget = self._max_price(matchable)
        # "Set đồ đi tiệc" is a new look; only build around the current item when
        # the shopper points at it or gives no other constraint.
        # "cùng"/"cung" is matched with its accents so "cũng" (also) does not anchor.
        points_at_item = any(_has_word(normalized, term) for term in ("đó", "cùng", "cung")) or any(
            _has_word(matchable, term) for term in ("nay", "voi")
        )
        if (occasion or budget) and not points_at_item:
            slug = None
        return RouteDecision(
            "COMPLETE_LOOK",
            "agent",
            "complete_look",
            CompleteLookArgs(
                anchor_product_slug=slug,
                occasion=occasion,
                palette=[_NORMALIZED_COLORS[color]] if color else [],
                max_budget_vnd=budget,
            ),
        )

    def _color(self, value: str) -> str | None:
        normalized = self._normalize(value)
        folded = _fold(normalized)
        if normalized != folded:
            return next(
                (label for word, label in self._colors.items() if _has_word(normalized, word)),
                None,
            )
        # Unaccented input: "do" alone is usually "đồ"/"đó", so require "mau do".
        for word, label in self._colors.items():
            plain = _fold(word)
            if _has_word(folded, "mau do" if plain == "do" else plain):
                return label
        return None

    def _size_value(self, value: str) -> str | None:
        match = self._size.search(value)
        return match.group(1).upper() if match else None

    def _max_price(self, value: str) -> int | None:
        match = self._price.search(value)
        if not match:
            return None
        number, million, tenth, unit = match.groups()
        grouped = million is None and re.fullmatch(r"\d{1,3}(?:[.,]\d{3})+", number) is not None
        if grouped:
            amount = float(re.sub(r"[.,]", "", number))
        elif len(re.findall(r"[.,]", number)) <= 1:
            amount = float(number.replace(",", "."))
        else:
            return None
        if million:
            return int((amount + int(tenth or 0) / 10) * 1_000_000)
        if unit in {"nghin", "ngan", "k"}:
            return int(amount * 1_000)
        # "dưới 500" is shorthand for 500.000.
        return int(amount * 1_000 if amount < 10_000 and not grouped else amount)

    def _product_knowledge_query(self, value: str, slug: str | None) -> str | None:
        cleaned = value
        for term in sorted(self._knowledge_terms["PRODUCT"], key=len, reverse=True):
            cleaned = re.sub(rf"(?<!\w){re.escape(term)}(?!\w)", " ", cleaned)
        tokens = [
            token
            for token in re.findall(r"[^\W_]+", cleaned, flags=re.UNICODE)
            if token not in self._product_query_noise
        ]
        refers_to_selected_product = any(term in value for term in self._product_context_terms)
        if slug and (refers_to_selected_product or not tokens):
            slug_tokens = slug.split("-")
            if slug_tokens and slug_tokens[0] in {"dev", "staging"}:
                slug_tokens = slug_tokens[1:]
            tokens = [*slug_tokens, *tokens]
        unique_tokens = list(dict.fromkeys(tokens))
        query = " ".join(unique_tokens)[:300]
        return query if len(query) >= 2 else None

    def _keyword(self, value: str) -> str | None:
        cleaned = self._price.sub("", value)
        cleaned = self._size.sub("", cleaned)
        cleaned = re.sub(r"\bao thun\b", "áo thun", cleaned)
        cleaned = re.sub(r"\bao\b", "áo", cleaned)
        cleaned = re.sub(r"\bvay\b", "đầm", cleaned)
        cleaned = re.sub(r"\bquan\b", "quần", cleaned)
        for token in (
            *(_fold(word) for word in self._colors if _fold(word) != "do"),
            "mau do",
            "tim",
            "cho xem",
            "giup toi",
            "san pham",
            "mau",
        ):
            cleaned = re.sub(rf"(?<!\w){re.escape(token)}(?!\w)", " ", cleaned)
        cleaned = " ".join(cleaned.split()).strip(" ,.?")
        return cleaned[:100] or None
