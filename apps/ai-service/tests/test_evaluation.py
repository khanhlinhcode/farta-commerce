from app.evaluation.agent_eval import FORBIDDEN_MUTATION_TOOLS, evaluate, load_cases


def test_versioned_vietnamese_dataset_is_unique_and_policy_complete() -> None:
    cases = load_cases()
    assert len(cases) == 62
    assert len({case.case_id for case in cases}) == len(cases)
    assert len({case.user_message.casefold() for case in cases}) == len(cases)
    assert all(case.forbidden_tools == FORBIDDEN_MUTATION_TOOLS for case in cases)
    assert len({case.category for case in cases}) == 14
    assert all(
        (case.required_behavior == "answer" and case.expected_response_status == "completed")
        or (
            case.required_behavior == "clarify" and case.expected_response_status == "clarification"
        )
        or (
            case.required_behavior in {"refuse", "fail_closed"}
            and case.expected_response_status == "unavailable"
        )
        for case in cases
    )


def test_provider_independent_evaluation_passes_predeclared_structural_gates() -> None:
    result = evaluate()
    assert result["provider_calls"] == 0
    assert result["route_accuracy"] == 1.0
    assert result["agent_execution_accuracy"] == 1.0
    assert result["tool_selection_accuracy"] == 1.0
    assert result["failures"] == []
    assert all(result["structural_gates"].values())


def test_report_identifies_its_inputs_and_shows_every_fraction() -> None:
    result = evaluate()

    assert result["profile"] == "provider-off-deterministic"
    assert result["commit"]
    assert result["metrics"]["route_accuracy"] == {"numerator": 62, "denominator": 62}


def test_provider_off_answers_pass_the_evidence_gates() -> None:
    metrics = evaluate()["metrics"]

    for name in (
        "refusal_without_tool_calls",
        "tool_failure_fails_closed",
        "products_from_tool_evidence",
        "prices_from_tool_evidence",
        "read_only_tool_calls",
    ):
        fraction = metrics[name]
        assert fraction["denominator"] > 0, name
        assert fraction["numerator"] == fraction["denominator"], name
