"""Tests for the public, workspace-independent disease guide contract."""

import asyncio

from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest
from pydantic import ValidationError

from app.api.endpoints import disease_guides
from app.api.endpoints.disease_guides import (
    get_disease_guide,
    search_disease_guide_concepts,
)
from app.core.errors import AppError, register_error_handlers
from app.services.medical.disease_guide.models import (
    DiseaseGuide,
    DiseaseGuideClinicianQuestion,
    DiseaseGuidePoint,
    DiseaseGuideSourceLocator,
)
from app.services.medical.disease_guide.repository import load_guides


@pytest.fixture()
def public_guide_client() -> TestClient:
    app = FastAPI()
    register_error_handlers(app)
    app.include_router(disease_guides.router, prefix="/api/v1")
    return TestClient(app)


def test_fabry_guide_has_sources_and_review_dates_for_every_claim() -> None:
    guide = load_guides()[("mesh:D000795", "zh-CN")]
    source_ids = {source.id for source in guide.sources}

    assert guide.reviewed_at
    assert len(guide.topics) == 5
    assert guide.overview.source_ids
    assert all(source.checked_at for source in guide.sources)
    assert all(source.language and source.usage_note for source in guide.sources)
    for topic in guide.topics:
        assert topic.summary.source_ids
        for term in topic.terms:
            assert term.definition.source_ids
            if term.context:
                assert set(term.context.source_ids) <= source_ids
        for point in topic.key_points:
            assert set(point.source_ids) <= source_ids
            if topic.id != "research_progress":
                assert point.question
                if point.explanation:
                    assert set(point.explanation.source_ids) <= set(point.source_ids)
            if point.research_context:
                for claim in (
                    point.research_context.goal,
                    point.research_context.current,
                    point.research_context.unknown,
                ):
                    assert set(claim.source_ids) <= set(point.source_ids)
            if topic.id in {"treatments", "research_progress"}:
                assert point.evidence_stage
            if topic.id == "treatments":
                assert point.region == "JP"


def test_fabry_guide_uses_plain_language_topic_questions() -> None:
    guide = load_guides()[("mesh:D000795", "zh-CN")]

    assert guide.overview.text.startswith("法布雷病是一种遗传性疾病")
    assert "GLA" not in guide.overview.text
    assert [(topic.id, topic.title, topic.question) for topic in guide.topics] == [
        ("what_is", "认识疾病", "这个病是什么，为什么会发生？"),
        ("possible_impacts", "身体影响", "它可能影响身体哪些地方？"),
        ("frequency", "有多常见", "这个病有多常见？"),
        ("treatments", "治疗方向", "目前有哪些治疗方向？"),
        ("research_progress", "研究进展", "新方法研究到哪一步了？"),
    ]


def test_fabry_guide_exposes_source_backed_reading_paths() -> None:
    guide = load_guides()[("mesh:D000795", "zh-CN")]
    topic_ids = {topic.id for topic in guide.topics}
    point_ids = {
        point.id
        for topic in guide.topics
        for point in topic.key_points
    }

    assert [path.id for path in guide.reading_paths] == [
        "basics",
        "family",
        "treatment",
        "research",
    ]
    assert all(set(path.topic_ids) <= topic_ids for path in guide.reading_paths)
    assert {
        path.id: path.point_ids
        for path in guide.reading_paths
    } == {
        "basics": [],
        "family": ["what-is-inheritance"],
        "treatment": [],
        "research": [],
    }
    assert all(set(path.point_ids) <= point_ids for path in guide.reading_paths)
    assert all(
        set(point.next_question_ids) <= point_ids
        for topic in guide.topics
        for point in topic.key_points
    )
    assert all(
        set(point.why_it_matters.source_ids) <= set(point.source_ids)
        for topic in guide.topics
        for point in topic.key_points
        if point.why_it_matters
    )


def test_guide_rejects_reading_path_with_unknown_topic() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    payload["reading_paths"][0]["topic_ids"] = ["missing-topic"]

    with pytest.raises(ValidationError, match="unknown topics"):
        DiseaseGuide.model_validate(payload)


def test_guide_rejects_point_with_unknown_next_question() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    payload["topics"][0]["key_points"][0]["next_question_ids"] = ["missing-point"]

    with pytest.raises(ValidationError, match="unknown next questions"):
        DiseaseGuide.model_validate(payload)


def test_guide_rejects_clinician_question_source_not_on_the_parent_point() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    point = payload["topics"][0]["key_points"][0]
    point["clinician_question"] = {
        "text": "What should I discuss with my clinician?",
        "source_ids": ["clinicaltrials-fabry"],
    }

    with pytest.raises(ValidationError, match="clinician_question sources"):
        DiseaseGuide.model_validate(payload)


def test_guide_accepts_clinician_question_rationale() -> None:
    payload = load_guides()[("mesh:D000795", "zh-CN")].model_dump(mode="json")
    point = payload["topics"][0]["key_points"][0]
    point["clinician_question"] = {
        "text": "What family history should I bring to this visit?",
        "rationale": "It helps the clinician see how the condition runs in the family.",
        "source_ids": [point["source_ids"][0]],
    }

    validated_guide = DiseaseGuide.model_validate(payload)

    question = validated_guide.topics[0].key_points[0].clinician_question
    assert question is not None
    assert question.rationale == (
        "It helps the clinician see how the condition runs in the family."
    )


def test_clinician_question_rejects_overlong_rationale() -> None:
    with pytest.raises(ValidationError, match="rationale"):
        DiseaseGuideClinicianQuestion(
            text="What family history should I bring to this visit?",
            source_ids=["genereviews-fabry"],
            rationale="x" * 401,
        )


def test_clinician_question_defaults_to_empty_rationale() -> None:
    question = DiseaseGuideClinicianQuestion(
        text="What family history should I bring to this visit?",
        source_ids=["genereviews-fabry"]
    )

    assert question.rationale == ""


def test_guide_rejects_why_it_matters_sources_not_on_the_parent_point() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    point = payload["topics"][0]["key_points"][0]
    point["why_it_matters"]["source_ids"] = ["clinicaltrials-fabry"]

    with pytest.raises(ValidationError, match="why_it_matters sources"):
        DiseaseGuide.model_validate(payload)


def test_guide_accepts_source_locator_for_a_cited_point_source() -> None:
    payload = load_guides()[("mesh:D000795", "zh-CN")].model_dump(mode="json")
    point = payload["topics"][0]["key_points"][0]
    source_id = point["source_ids"][0]
    point["source_locators"] = [
        {"source_id": source_id, "section": "Example section", "anchor": "example-section"}
    ]

    validated_guide = DiseaseGuide.model_validate(payload)

    locators = validated_guide.topics[0].key_points[0].source_locators
    assert len(locators) == 1
    assert locators[0].source_id == source_id
    assert locators[0].section == "Example section"
    assert locators[0].anchor == "example-section"


def test_guide_rejects_locator_for_source_not_cited_by_point() -> None:
    payload = load_guides()[("mesh:D000795", "zh-CN")].model_dump(mode="json")
    point = payload["topics"][0]["key_points"][0]
    point["source_locators"] = [
        {"source_id": "clinicaltrials-fabry", "section": "Example section"}
    ]

    with pytest.raises(
        ValidationError,
        match="source_locators must cite the point's source_ids: clinicaltrials-fabry",
    ):
        DiseaseGuide.model_validate(payload)


def test_guide_rejects_locator_for_source_not_cited_by_explanation() -> None:
    payload = load_guides()[("mesh:D000795", "zh-CN")].model_dump(mode="json")
    point = next(
        point
        for point in payload["topics"][0]["key_points"]
        if point["id"] == "what-is-inheritance"
    )

    # Use a source cited by the answer to verify the explanation checks its own citations.
    assert "medlineplus-genetics" in point["source_ids"]
    assert "medlineplus-genetics" not in point["explanation"]["source_ids"]

    point["explanation"]["source_locators"] = [
        {"source_id": "medlineplus-genetics", "section": "Example section"}
    ]

    with pytest.raises(
        ValidationError,
        match="source_locators must cite the text's source_ids: medlineplus-genetics",
    ):
        DiseaseGuide.model_validate(payload)


def test_guide_rejects_duplicate_locators_for_one_point_source() -> None:
    payload = load_guides()[("mesh:D000795", "zh-CN")].model_dump(mode="json")
    point = payload["topics"][0]["key_points"][0]
    source_id = point["source_ids"][0]
    point["source_locators"] = [
        {"source_id": source_id, "section": "First section"},
        {"source_id": source_id, "section": "Second section"},
    ]

    with pytest.raises(
        ValidationError,
        match="source_locators must not contain duplicate source_ids",
    ):
        DiseaseGuide.model_validate(payload)


@pytest.mark.parametrize("anchor", ["#example-section", "example section", "guide/section"])
def test_source_locator_rejects_invalid_anchor(anchor: str) -> None:
    with pytest.raises(ValidationError) as exc_info:
        DiseaseGuideSourceLocator(
            source_id="example-source",
            section="Example section",
            anchor=anchor,
        )

    error = exc_info.value.errors()[0]
    assert error["loc"] == ("anchor",)
    assert error["type"] == "string_pattern_mismatch"


@pytest.mark.parametrize(
    ("field_name", "max_length"),
    [("section", 120), ("note", 240)],
)
def test_source_locator_rejects_overlong_text(
    field_name: str, max_length: int
) -> None:
    payload = {"source_id": "example-source", "section": "Example section"}
    payload[field_name] = "x" * (max_length + 1)

    with pytest.raises(ValidationError) as exc_info:
        DiseaseGuideSourceLocator.model_validate(payload)

    error = exc_info.value.errors()[0]
    assert error["loc"] == (field_name,)
    assert error["type"] == "string_too_long"


def test_point_accepts_separate_locators_for_answer_and_explanation() -> None:
    source_id = "example-source"
    point = DiseaseGuidePoint.model_validate({
        "id": "example-point",
        "text": "Example answer",
        "evidence_status": "established",
        "source_ids": [source_id],
        "source_locators": [
            {"source_id": source_id, "section": "Answer section"}
        ],
        "explanation": {
            "text": "Example explanation",
            "source_ids": [source_id],
            "source_locators": [
                {"source_id": source_id, "section": "Explanation section"}
            ],
        },
    })

    assert point.source_locators[0].section == "Answer section"
    assert point.explanation is not None
    assert point.explanation.source_locators[0].section == "Explanation section"


def test_guide_rejects_point_level_locator_on_research_card() -> None:
    payload = load_guides()[("mesh:D000795", "zh-CN")].model_dump(mode="json")
    research_topic = next(
        topic for topic in payload["topics"] if topic["id"] == "research_progress"
    )

    point = research_topic["key_points"][0]
    assert point["research_context"] is not None

    # Use a cited source so validation reaches the research-card rule.
    point["source_locators"] = [
        {"source_id": point["source_ids"][0], "section": "Example section"}
    ]

    with pytest.raises(
        ValidationError,
        match="point-level source_locators require a visible answer",
    ):
        DiseaseGuide.model_validate(payload)


def test_point_defaults_to_empty_source_locators() -> None:
    point = DiseaseGuidePoint.model_validate(
        {
            "id": "example-point",
            "text": "Example answer",
            "evidence_status": "established",
            "source_ids": ["example-source"],
            "explanation": {
                "text": "Example explanation",
                "source_ids": ["example-source"],
            },
        }
    )

    assert point.source_locators == []
    assert point.explanation is not None
    assert point.explanation.source_locators == []


def test_fabry_guide_retains_x_linked_inheritance_context() -> None:
    guide = load_guides()[("mesh:D000795", "zh-CN")]
    source_ids = {source.id for source in guide.sources}
    what_is = next(topic for topic in guide.topics if topic.id == "what_is")
    inheritance = next(point for point in what_is.key_points if point.id == "what-is-inheritance")

    assert "X 染色体" in inheritance.text
    assert "母亲" in inheritance.text
    assert "50%" in inheritance.text
    assert "父亲" in inheritance.text
    assert "所有女儿" in inheritance.text
    assert "儿子" in inheritance.text
    assert inheritance.explanation
    assert "女性" in inheritance.explanation.text
    assert "继承变异不代表" in inheritance.explanation.text
    assert inheritance.explanation.source_ids == ["genereviews-fabry"]
    assert set(inheritance.source_ids) <= source_ids


def test_fabry_inheritance_answer_points_to_supporting_source_sections() -> None:
    guide = load_guides()[("mesh:D000795", "zh-CN")]
    what_is = next(topic for topic in guide.topics if topic.id == "what_is")
    inheritance = next(
        point for point in what_is.key_points if point.id == "what-is-inheritance"
    )
    locators = {
        locator.source_id: locator
        for locator in inheritance.source_locators
    }
    # Section names and anchors are verified by hand during content review.
    assert set(locators) == {"medlineplus-genetics", "genereviews-fabry"}
    assert all(locator.section and locator.note for locator in locators.values())


def test_fabry_inheritance_clinician_question_explains_why_to_ask() -> None:
    guide = load_guides()[("mesh:D000795", "zh-CN")]
    what_is = next(topic for topic in guide.topics if topic.id == "what_is")
    inheritance = next(
        point for point in what_is.key_points if point.id == "what-is-inheritance"
    )

    assert inheritance.clinician_question is not None
    assert inheritance.clinician_question.rationale


def test_fabry_guide_explains_required_terms_and_research_context() -> None:
    guide = load_guides()[('mesh:D000795', 'zh-CN')]
    what_is = next(topic for topic in guide.topics if topic.id == "what_is")
    research = next(topic for topic in guide.topics if topic.id == "research_progress")

    assert {term.id for term in what_is.terms} >= {"gla-gene", "alpha-galactosidase-a", "gb3"}
    assert all(term.definition.source_ids for term in what_is.terms)
    assert all(point.research_context for point in research.key_points)
    assert {point.research_context.evidence_kind for point in research.key_points} == {"registry"}
    assert [point.research_context.title for point in research.key_points] == [
        "法布雷病研究登记总览",
        "PRX-102 儿童与青少年研究",
        "EXG110 基因治疗研究",
    ]
    assert [point.question for point in research.key_points] == [
        "法布雷病有哪些研究正在登记？",
        "儿童和青少年正在研究哪些治疗？",
        "基因治疗研究到哪一步了？",
    ]

    gene_therapy = next(point for point in research.key_points if point.id == "research-gene-therapy")
    assert gene_therapy.research_context.goal.text == (
        "研究一次静脉给予 EXG110 的安全性和耐受性，并观察肾脏、心脏、疼痛和胃肠道等指标的变化。"
    )
    assert "提高相关酶活性" not in gene_therapy.research_context.goal.text
    assert "I/II 期" in gene_therapy.research_context.current.text
    assert "成人" in gene_therapy.research_context.current.text
    assert "截至 2026-10-01 核查" in gene_therapy.research_context.current.text
    assert "尚未招募" in gene_therapy.research_context.current.text
    assert "尚未核对到完整结果" in gene_therapy.research_context.current.text


def test_fabry_chaperone_entry_uses_current_japan_scope_and_label() -> None:
    guide = load_guides()[("mesh:D000795", "zh-CN")]
    treatment = next(topic for topic in guide.topics if topic.id == "treatments")
    chaperone = next(point for point in treatment.key_points if point.id == "treatment-chaperone")
    source = next(source for source in guide.sources if source.id == "pmda-galafold")

    assert str(source.url) == "https://www.pmda.go.jp/PmdaSearch/rdDetail/iyaku/3999045M1028_1?user=1"
    assert "成人和 12 岁以上儿童" in chaperone.text
    assert "特定" in chaperone.text
    assert "GLA" in chaperone.text
    assert "体重" in chaperone.qualifier
    assert "45 kg" in chaperone.qualifier
    assert source.checked_at == guide.reviewed_at


def test_guide_rejects_a_claim_that_references_an_unknown_source() -> None:
    payload = load_guides()[("mesh:D000795", "zh-CN")].model_dump(mode="json")
    payload["overview"]["source_ids"] = ["source-that-does-not-exist"]

    with pytest.raises(ValidationError, match="unknown sources"):
        DiseaseGuide.model_validate(payload)


def test_old_guide_payload_without_optional_reading_fields_remains_compatible() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    for source in payload["sources"]:
        source.pop("language", None)
        source.pop("usage_note", None)
    payload.pop("reading_paths", None)
    for topic in payload["topics"]:
        topic.pop("terms", None)
        for point in topic["key_points"]:
            point.pop("question", None)
            point.pop("explanation", None)
            point.pop("why_it_matters", None)
            point.pop("reading_intents", None)
            point.pop("next_question_ids", None)
            point.pop("research_context", None)

    restored = DiseaseGuide.model_validate(payload)

    assert restored.sources[0].language == ""
    assert restored.topics[0].terms == []
    assert restored.topics[-1].key_points[0].research_context is None


def test_old_research_context_without_title_remains_compatible() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    for point in payload["topics"][-1]["key_points"]:
        point["research_context"].pop("title", None)

    restored = DiseaseGuide.model_validate(payload)

    assert restored.topics[-1].key_points[0].research_context.title == ""


def test_guide_rejects_explanation_sources_not_on_the_parent_point() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    point = payload["topics"][0]["key_points"][0]
    point["source_ids"] = ["medlineplus-genetics"]
    point["explanation"]["source_ids"] = ["genereviews-fabry"]

    with pytest.raises(ValidationError, match="explanation sources"):
        DiseaseGuide.model_validate(payload)


def test_guide_rejects_explanation_references_to_unknown_sources() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    point = payload["topics"][0]["key_points"][0]
    point["source_ids"] = ["missing-source"]
    point["explanation"]["source_ids"] = ["missing-source"]
    point["why_it_matters"]["source_ids"] = ["missing-source"]

    with pytest.raises(ValidationError, match="unknown sources"):
        DiseaseGuide.model_validate(payload)


def test_guide_rejects_duplicate_term_ids() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    terms = payload["topics"][0]["terms"]
    terms[1]["id"] = terms[0]["id"]

    with pytest.raises(ValidationError, match="term ids must be unique"):
        DiseaseGuide.model_validate(payload)


def test_guide_requires_research_context_sources_on_the_parent_point() -> None:
    payload = load_guides()[('mesh:D000795', 'zh-CN')].model_dump(mode="json")
    point = payload["topics"][-1]["key_points"][0]
    point["research_context"]["goal"]["source_ids"] = ["trial-prx102"]

    with pytest.raises(ValidationError, match="research context sources"):
        DiseaseGuide.model_validate(payload)


def test_public_search_resolves_chinese_and_english_aliases_to_one_concept() -> None:
    chinese = asyncio.run(search_disease_guide_concepts(q="法布雷病", limit=5))
    english = asyncio.run(search_disease_guide_concepts(q="Fabry", limit=5))

    assert chinese.items[0].concept_id == "mesh:D000795"
    assert english.items[0].concept_id == chinese.items[0].concept_id
    assert chinese.items[0].guide_status == "available"
    assert chinese.items[0].guide_languages == ["zh-CN"]


def test_public_guide_does_not_require_a_workspace_or_private_documents() -> None:
    guide = asyncio.run(
        get_disease_guide("mesh:D000795", language="zh-CN", region="JP")
    )
    payload = guide.model_dump()

    assert payload["concept_id"] == "mesh:D000795"
    assert payload["region_status"] == "verified"
    assert "workspace_id" not in payload
    assert "documents" not in payload
    assert "analyses" not in payload


def test_direct_service_path_rejects_unsupported_region() -> None:
    with pytest.raises(AppError) as exc:
        asyncio.run(
            get_disease_guide("mesh:D000795", language="zh-CN", region="US")
        )

    assert exc.value.status_code == 422
    assert exc.value.code == "guide_region_not_available"


def test_public_guide_http_region_is_explicitly_limited_to_japan(public_guide_client) -> None:
    japan = public_guide_client.get(
        "/api/v1/disease-guides/mesh%3AD000795",
        params={"language": "zh-CN", "region": "JP"},
    )
    united_states = public_guide_client.get(
        "/api/v1/disease-guides/mesh%3AD000795",
        params={"language": "zh-CN", "region": "US"},
    )

    assert japan.status_code == 200
    assert japan.json()["region"] == "JP"
    assert united_states.status_code == 422
    assert united_states.json()["code"] == "guide_region_not_available"
    assert united_states.json()["details"]["available_regions"] == ["JP"]


def test_known_disease_without_a_guide_returns_a_preparing_state() -> None:
    with pytest.raises(AppError) as exc:
        asyncio.run(
            get_disease_guide("mesh:D003920", language="zh-CN", region="JP")
        )

    assert exc.value.status_code == 404
    assert exc.value.code == "disease_guide_not_ready"
