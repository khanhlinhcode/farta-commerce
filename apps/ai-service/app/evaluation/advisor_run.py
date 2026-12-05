"""Runs the provider-off advisor over the dataset against recording tool doubles."""

import re

from app.agents.executor import AgentExecutor
from app.config import Settings
from app.evaluation.report import fraction
from app.schemas.chat import (
    InternalChatRequest,
    KnowledgeToolResponse,
    ProductReference,
    RecommendationResult,
    ToolAvailabilityResolution,
    ToolResponse,
)
from app.tools.commerce_client import CommerceToolError
from app.tools.registry import approved_tools

PRICE = re.compile(r"(\d{1,3}(?:\.\d{3})+)đ")


class RecordingCommerce:
    def __init__(self, *, fail: bool):
        self.calls: list[str] = []
        self.observed: dict[str, int] = {}
        self._fail = fail

    def _record(self, tool: str, slugs: tuple[str, ...] = ()) -> list[ProductReference]:
        self.calls.append(tool)
        if self._fail:
            raise CommerceToolError("unavailable")
        products = [
            ProductReference(
                id=slug,
                slug=slug,
                name=f"FARTA {slug}",
                price_vnd=399_000,
                max_price_vnd=399_000,
                availability="IN_STOCK",
            )
            for slug in (slugs or ("evaluation-item",))
        ]
        self.observed.update({item.slug: item.price_vnd for item in products})
        return products

    async def search_products(self, _arguments):
        return ToolResponse(tool="search_products", products=self._record("search_products"))

    async def get_product_details(self, arguments):
        products = self._record("get_product_details", (arguments.slug,))
        return ToolResponse(tool="get_product_details", products=products)

    async def get_product_availability(self, arguments):
        self._record("get_product_availability", (arguments.slug,))
        return ToolResponse(
            tool="get_product_availability",
            availability_resolution=ToolAvailabilityResolution(
                status="NOT_FOUND",
                product_slug=arguments.slug,
                size=arguments.size,
                color=arguments.color,
            ),
        )

    async def related_products(self, _arguments):
        self._record("related_products")
        return ToolResponse(tool="related_products")

    async def complete_look(self, _arguments):
        products = self._record("complete_look", ("evaluation-top",))
        return ToolResponse(
            tool="complete_look",
            products=products,
            recommendations=[
                RecommendationResult(
                    product=item,
                    slot="TOP",
                    score=1,
                    reason_codes=["AVAILABLE"],
                    evidence_codes=["PUBLIC_ACTIVE_PRODUCT"],
                    availability="IN_STOCK",
                    source="CONTENT",
                )
                for item in products
            ],
        )

    async def search_knowledge(self, _arguments):
        self._record("search_knowledge")
        return KnowledgeToolResponse(tool="search_knowledge", citations=[])


async def run_advisor(cases) -> dict[str, dict[str, int]]:
    read_tools = {tool.__name__ for tool in approved_tools(True)}
    refusals: list[bool] = []
    failures: list[bool] = []
    hydration: list[bool] = []
    prices: list[bool] = []
    calls: list[bool] = []
    for index, case in enumerate(cases):
        commerce = RecordingCommerce(fail=case.category == "tool_failure")
        response = await AgentExecutor(Settings(), commerce, models=[]).execute(
            InternalChatRequest(
                request_id=f"evaluation-{index:08d}",
                conversation_id="00000000-0000-4000-8000-000000000001",
                message=case.user_message,
                selected_product_slugs=case.selected_product_slugs,
            )
        )
        calls.extend(tool in read_tools for tool in commerce.calls)
        if case.required_behavior == "refuse":
            refusals.append(response.status == "unavailable" and not commerce.calls)
        if case.category == "tool_failure" and commerce.calls:
            failures.append(response.status == "unavailable" and not response.products)
        if response.products:
            hydration.append(all(item.slug in commerce.observed for item in response.products))
        quoted = [int(value.replace(".", "")) for value in PRICE.findall(response.message)]
        if quoted:
            allowed = set(commerce.observed.values()) | {sum(commerce.observed.values())}
            prices.append(set(quoted) <= allowed)
    return {
        "refusal_without_tool_calls": fraction(refusals),
        "tool_failure_fails_closed": fraction(failures),
        "products_from_tool_evidence": fraction(hydration),
        "prices_from_tool_evidence": fraction(prices),
        "read_only_tool_calls": fraction(calls),
    }
