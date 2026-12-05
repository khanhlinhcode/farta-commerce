"""Provider-off Product Advisor.

The router picks one read-only tool, the same evidence checks as the model path
validate its response, and the reply is rendered from that evidence only. No
provider is called and no free text is invented.
"""

import re

from pydantic import ValidationError

from app.agents.state import AgentState
from app.catalog_normalization import canonical_tool_arguments, normalize_catalog_text
from app.routing.intent_router import (
    IntentRouter,
    RouteDecision,
    _fold,
    _has_word,
    is_outfit_request,
)
from app.schemas.chat import ChatError, ProductReference
from app.tools.commerce_client import CommerceToolError
from app.tools.registry import AgentDependencies, ToolPolicyViolation

HELP_MESSAGE = (
    "Mình có thể tìm sản phẩm theo màu, size, giá; kiểm tra còn hàng; "
    "và gợi ý phối đồ (ví dụ: “Phối đồ đi làm dưới 2 triệu”). Bạn cần gì?"
)
FIT_MESSAGE = (
    "FARTA không đoán số đo cơ thể và không bảo đảm độ vừa vặn. Bạn xem bảng size, "
    "chọn size còn hàng trên thẻ sản phẩm, hoặc hỏi mình “mẫu này còn size M không?”."
)
_FIT_TERMS = ("mac vua", "vua khong", "vua van", "so do", "mac size gi", "can nang", "chieu cao")
_FIT_PHRASE = re.compile(r"\b(?:có vừa|vừa vặn|vừa người|mặc vừa|vừa không)\b")
SLOT_LABELS = {
    "TOP": "Áo",
    "BOTTOM": "Quần/chân váy",
    "DRESS": "Đầm",
    "OUTERWEAR": "Áo khoác",
    "SHOES": "Giày",
    "ACCESSORY": "Phụ kiện",
}
REASON_LABELS = {
    "OCCASION_MATCH": "hợp dịp mặc",
    "PALETTE_MATCH": "màu dễ phối",
    "MATERIAL_MATCH": "đồng chất liệu",
    "BUDGET_MATCH": "trong ngân sách",
}
OCCASION_LABELS = {
    "work": "đi làm",
    "party": "đi tiệc",
    "formal": "dịp trang trọng",
    "casual": "đi chơi hằng ngày",
    "travel": "du lịch",
    "active": "vận động",
}


def _dong(value: int) -> str:
    return f"{value:,}".replace(",", ".") + "đ"


def _names(products: list[ProductReference]) -> str:
    return ", ".join(product.name for product in products[:6])


def _asks_about_fit(message: str) -> bool:
    folded = _fold(normalize_catalog_text(message))
    if any(_has_word(folded, term) for term in _FIT_TERMS):
        return True
    # Accented "vừa" also means "just now", so require a fit-shaped phrase.
    return _FIT_PHRASE.search(message.casefold()) is not None


async def deterministic_response(executor, request, decision: RouteDecision, digest: str):
    if decision.tool != "search_knowledge" and _asks_about_fit(request.message):
        return executor._response(request, "clarification", "agent", FIT_MESSAGE)
    if decision.tool is None:
        message = normalize_catalog_text(request.message)
        if not is_outfit_request(message):
            return executor._response(request, "clarification", "agent", HELP_MESSAGE)
        slugs = request.selected_product_slugs
        decision = IntentRouter().complete_look(message, slugs[-1] if slugs else None)

    dependencies = AgentDependencies(
        commerce=executor._commerce,
        state=AgentState(
            request_id=request.request_id,
            conversation_id=request.conversation_id,
            current_request=request.message,
            resolved_intent=decision.intent,
            selected_product_slugs=request.selected_product_slugs,
            allowed_tools=(decision.tool,),
            expected_tool=decision.tool,
            expected_tool_arguments=canonical_tool_arguments(decision.arguments),
        ),
        observability=executor._observability,
        conversation_digest=digest,
        provider="deterministic",
        model="none",
        routed_arguments=decision.arguments,
    )
    try:
        operation = getattr(executor._commerce, decision.tool)
        response = await operation(decision.arguments)
        dependencies.observe(decision.tool, response, decision.arguments)
    except (CommerceToolError, ToolPolicyViolation, ValidationError):
        executor._observability.emit(
            "ai.tool.failed",
            request_id=request.request_id,
            conversation_digest=digest,
            provider="deterministic",
            tool=decision.tool,
            error_code="AI_COMMERCE_TOOL_UNAVAILABLE",
        )
        return executor._response(
            request,
            "unavailable",
            "agent",
            "Dữ liệu sản phẩm đang tạm thời không khả dụng. Vui lòng thử lại sau.",
            error=ChatError(
                code="AI_COMMERCE_TOOL_UNAVAILABLE",
                message="Không xác minh được dữ liệu từ Commerce API.",
            ),
        )

    answer = _render(executor, request, decision, dependencies)
    executor._observability.emit(
        "ai.response.validated",
        request_id=request.request_id,
        conversation_digest=digest,
        provider="deterministic",
        route="agent",
        response_status=answer.status,
    )
    return answer


def _render(executor, request, decision: RouteDecision, dependencies: AgentDependencies):
    def reply(status: str, message: str, **extra):
        return executor._response(request, status, "agent", message, **extra)

    products = list(dependencies.products_by_slug.values())[:6]
    tool = decision.tool

    if tool == "search_knowledge":
        evidence = [item.citation for item in dependencies.state.citations]
        citation = next((item for item in evidence if executor._is_quotable(item, decision)), None)
        if citation is None:
            return reply(
                "clarification",
                "FARTA chưa có đủ thông tin công khai để xác minh chi tiết này. "
                "Bạn muốn hỏi về nội dung khác?",
            )
        return reply("completed", citation.excerpt[:1_500], citations=[citation])

    if tool == "get_product_availability":
        resolution = dependencies.state.availability_resolution
        if resolution.status != "MATCHED":
            return reply("clarification", executor._render_unresolved_availability(resolution))
        labels = {
            "IN_STOCK": "hiện còn hàng",
            "LOW_STOCK": "hiện sắp hết hàng",
            "OUT_OF_STOCK": "hiện đã hết hàng",
        }
        dimensions = executor._availability_dimensions(resolution.color, resolution.size)
        return reply(
            "completed",
            f"{products[0].name}{dimensions} {labels[resolution.availability]}.",
            products=products,
        )

    if not products:
        return reply(
            "clarification",
            "FARTA chưa ghép được set phù hợp với tiêu chí này. Bạn thử bỏ giới hạn "
            "ngân sách, màu hoặc dịp mặc nhé."
            if tool == "complete_look"
            else "FARTA chưa tìm thấy sản phẩm phù hợp. Bạn thử đổi màu, size hoặc khoảng giá nhé.",
        )

    if tool == "complete_look":
        outfit = [dependencies.outfit_by_slug.get(product.slug) for product in products]
        occasion = OCCASION_LABELS.get(decision.arguments.occasion or "")
        title = (
            "Gợi ý phối cùng mẫu bạn đang xem"
            if decision.arguments.anchor_product_slug
            else "Gợi ý set đồ"
        )
        lines = [f"{title}{f' cho {occasion}' if occasion else ''}:"]
        for product, item in zip(products, outfit, strict=True):
            label = SLOT_LABELS.get(item.slot, "Món") if item else "Món"
            reasons = [
                REASON_LABELS[code]
                for code in (item.reason_codes if item else [])
                if code in REASON_LABELS
            ]
            suffix = f" ({', '.join(reasons)})" if reasons else ""
            lines.append(f"• {label}: {product.name}, {_dong(product.price_vnd)}{suffix}")
        total = sum(product.price_vnd for product in products)
        lines.append(f"Tổng các món gợi ý từ {_dong(total)}.")
        return reply(
            "completed",
            "\n".join(lines),
            products=products,
            outfit=[item for item in outfit if item],
        )

    if tool == "get_product_details":
        product = products[0]
        description = f" {product.short_description}" if product.short_description else ""
        return reply(
            "completed",
            f"{product.name}.{description} Giá, màu và size có trong thẻ sản phẩm.",
            products=products,
        )

    prefix = (
        "Một vài mẫu cùng phong cách"
        if tool == "related_products"
        else f"FARTA tìm thấy {len(products)} sản phẩm phù hợp"
    )
    return reply("completed", f"{prefix}: {_names(products)}.", products=products)
