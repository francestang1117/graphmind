"""Contracts for the public disease exploration guide.

The guide is intentionally separate from disease profiles. Profiles contain
workspace-owned paper evidence; guides contain reviewed, public knowledge.
"""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, model_validator


GuideEvidenceStatus = Literal["established", "clinical_research", "early_exploration"]
GuideRegionStatus = Literal["verified", "not_verified"]
GuideStatus = Literal["available", "preparing"]
GuideReadingIntent = Literal["basics", "family", "treatment", "research"]


class DiseaseGuideSource(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=240)
    organization: str = Field(min_length=1, max_length=160)
    url: HttpUrl
    published_at: date | None = None
    checked_at: date
    source_type: Literal["institutional", "regulatory", "clinical_registry", "reference"]
    language: str = Field(default="", max_length=16)
    usage_note: str = Field(default="", max_length=600)


class DiseaseGuideSourceLocator(BaseModel):
    """Where a specific claim is supported within a cited source."""

    model_config = ConfigDict(extra="forbid")

    source_id: str = Field(min_length=1, max_length=80)
    # The source drawer displays this section label.
    section: str = Field(min_length=1, max_length=120)
    # An empty anchor means there is no direct link to the section.
    anchor: str = Field(default="", max_length=120, pattern=r"^[A-Za-z0-9._:-]*$")
    # Summarize the section in your own words.
    note: str = Field(default="", max_length=240)


def _check_source_locators(
    source_ids: list[str],
    locators: list[DiseaseGuideSourceLocator],
    owner: str
) -> None:
    """Check that each locator refers to a distinct cited source."""
    locator_source_ids = [locator.source_id for locator in locators]
    if len(locator_source_ids) != len(set(locator_source_ids)):
        raise ValueError("source_locators must not contain duplicate source_ids")

    missing = sorted(set(locator_source_ids) - set(source_ids))
    if missing:
        raise ValueError(
            f"source_locators must cite the {owner}'s source_ids: "
            + ", ".join(missing)
        )


class DiseaseGuideText(BaseModel):
    """A piece of guide text with the IDs of the sources it cites."""

    model_config = ConfigDict(extra="forbid")

    text: str = Field(min_length=1, max_length=1600)
    source_ids: list[str] = Field(min_length=1, max_length=8)
    source_locators: list[DiseaseGuideSourceLocator] = Field(default_factory=list, max_length=8)

    @model_validator(mode="after")
    def source_ids_are_unique(self) -> "DiseaseGuideText":
        if len(self.source_ids) != len(set(self.source_ids)):
            raise ValueError("source_ids must not contain duplicates")
        return self

    @model_validator(mode="after")
    def validate_source_locators(self) -> "DiseaseGuideText":
        _check_source_locators(self.source_ids, self.source_locators, owner="text")
        return self


class DiseaseGuideClinicianQuestion(DiseaseGuideText):
    """A question to bring to a clinician, with why it is worth asking."""

    rationale: str = Field(default="", max_length=400)


class DiseaseGuideResearchContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(default="", max_length=160)
    evidence_kind: Literal["registry", "published_results", "review"]
    goal: DiseaseGuideText
    current: DiseaseGuideText
    unknown: DiseaseGuideText


class DiseaseGuideReadingPath(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: GuideReadingIntent
    label: str = Field(min_length=1, max_length=80)
    intro: str = Field(min_length=1, max_length=240)
    topic_ids: list[str] = Field(min_length=1, max_length=8)
    point_ids: list[str] = Field(default_factory=list, max_length=8)


class DiseaseGuidePoint(BaseModel):
    """A single knowledge point within a disease guide topic."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=1200)
    # The reader-facing question that introduces this guide point.
    question: str = Field(default="", max_length=240)
    explanation: DiseaseGuideText | None = None
    # A suggested question the reader can bring to a clinician.
    clinician_question: DiseaseGuideClinicianQuestion | None = None
    why_it_matters: DiseaseGuideText | None = None
    reading_intents: list[GuideReadingIntent] = Field(default_factory=list, max_length=4)
    next_question_ids: list[str] = Field(default_factory=list, max_length=4)
    qualifier: str = Field(default="", max_length=800)
    evidence_status: GuideEvidenceStatus
    evidence_stage: str = Field(default="", max_length=240)
    applicability: str = Field(default="", max_length=800)
    region: str = Field(default="", max_length=40)
    source_ids: list[str] = Field(min_length=1, max_length=8)
    # These locators apply to the main answer.
    source_locators: list[DiseaseGuideSourceLocator] = Field(default_factory=list, max_length=8)
    research_context: DiseaseGuideResearchContext | None = None

    @model_validator(mode="after")
    def validate_source_ids(self) -> "DiseaseGuidePoint":
        if len(self.source_ids) != len(set(self.source_ids)):
            raise ValueError("source_ids must not contain duplicates")
        _check_source_locators(self.source_ids, self.source_locators, owner="point")
        if self.research_context is not None and self.source_locators:
            raise ValueError("point-level source_locators require a visible answer")

        if len(self.reading_intents) != len(set(self.reading_intents)):
            raise ValueError("reading_intents must not contain duplicates")
        if len(self.next_question_ids) != len(set(self.next_question_ids)):
            raise ValueError("next_question_ids must not contain duplicates")
        if self.evidence_status != "established" and not self.evidence_stage:
            raise ValueError("research points must declare evidence_stage")
        if self.explanation:
            missing = sorted(set(self.explanation.source_ids) - set(self.source_ids))
            if missing:
                raise ValueError(
                    "explanation sources must be included in point source_ids: "
                    + ", ".join(missing)
                )
        if self.clinician_question:
            # The clinician question may only cite sources already listed on the guide point.
            missing = sorted(set(self.clinician_question.source_ids) - set(self.source_ids))
            if missing:
                raise ValueError(
                    "clinician_question sources must be included in point source_ids: "
                    + ", ".join(missing)
                )
        if self.why_it_matters:
            missing = sorted(set(self.why_it_matters.source_ids) - set(self.source_ids))
            if missing:
                raise ValueError(
                    "why_it_matters sources must be included in point source_ids: "
                    + ", ".join(missing)
                )
        if self.research_context:
            context_source_ids = {
                source_id
                for claim in (
                    self.research_context.goal,
                    self.research_context.current,
                    self.research_context.unknown,
                )
                for source_id in claim.source_ids
            }
            missing = sorted(context_source_ids - set(self.source_ids))
            if missing:
                raise ValueError(
                    "research context sources must be included in point source_ids: "
                    + ", ".join(missing)
                )
        return self


class DiseaseGuideTerm(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=80)
    label: str = Field(min_length=1, max_length=80)
    definition: DiseaseGuideText
    context: DiseaseGuideText | None = None


class DiseaseGuideTopic(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=120)
    question: str = Field(min_length=1, max_length=240)
    summary: DiseaseGuideText
    key_points: list[DiseaseGuidePoint] = Field(min_length=1, max_length=8)
    terms: list[DiseaseGuideTerm] = Field(default_factory=list, max_length=8)

    @model_validator(mode="after")
    def validate_topic_scope(self) -> "DiseaseGuideTopic":
        if self.id == "treatments":
            for point in self.key_points:
                if not point.region:
                    raise ValueError("treatment points must declare a checked region")
                if not point.evidence_stage:
                    raise ValueError("treatment points must declare an evidence stage")
        if len({point.id for point in self.key_points}) != len(self.key_points):
            raise ValueError("topic point ids must be unique")
        if len({term.id for term in self.terms}) != len(self.terms):
            raise ValueError("topic term ids must be unique")
        return self


class DiseaseGuide(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schema_version: Literal["disease-guide-v1"] = "disease-guide-v1"
    concept_id: str = Field(min_length=1, max_length=120)
    language: Literal["zh-CN", "en"]
    region: str = Field(min_length=2, max_length=40)
    region_status: GuideRegionStatus = "verified"
    region_note: str = Field(default="", max_length=800)
    reviewed_at: date
    title: str = Field(min_length=1, max_length=160)
    preferred_name_en: str = Field(min_length=1, max_length=160)
    preferred_name_zh: str = Field(min_length=1, max_length=160)
    overview: DiseaseGuideText
    reading_paths: list[DiseaseGuideReadingPath] = Field(default_factory=list, max_length=8)
    topics: list[DiseaseGuideTopic] = Field(min_length=1, max_length=8)
    sources: list[DiseaseGuideSource] = Field(min_length=1, max_length=40)

    @model_validator(mode="after")
    def validate_source_references(self) -> "DiseaseGuide":
        source_ids = {source.id for source in self.sources}
        if len(source_ids) != len(self.sources):
            raise ValueError("source ids must be unique")

        references = list(self.overview.source_ids)
        reading_path_ids = [path.id for path in self.reading_paths]
        if len(reading_path_ids) != len(set(reading_path_ids)):
            raise ValueError("reading path ids must be unique")
        topic_id_set = {topic.id for topic in self.topics}
        for path in self.reading_paths:
            missing = sorted(set(path.topic_ids) - topic_id_set)
            if missing:
                raise ValueError(
                    "reading path references unknown topics: " + ", ".join(missing)
                )

        point_ids: list[str] = []
        for topic in self.topics:
            references.extend(topic.summary.source_ids)
            for term in topic.terms:
                references.extend(term.definition.source_ids)
                if term.context:
                    references.extend(term.context.source_ids)
            for point in topic.key_points:
                point_ids.append(point.id)
                references.extend(point.source_ids)
                if point.explanation:
                    references.extend(point.explanation.source_ids)
                if point.why_it_matters:
                    references.extend(point.why_it_matters.source_ids)
                if point.research_context:
                    references.extend(
                        source_id
                        for claim in (
                            point.research_context.goal,
                            point.research_context.current,
                            point.research_context.unknown,
                        )
                        for source_id in claim.source_ids
                    )
        if len(point_ids) != len(set(point_ids)):
            raise ValueError("guide point ids must be unique")
        point_id_set = set(point_ids)
        points_by_topic = {
            point.id: topic.id
            for topic in self.topics
            for point in topic.key_points
        }
        for path in self.reading_paths:
            missing = sorted(set(path.point_ids) - point_id_set)
            if missing:
                raise ValueError(
                    "reading path references unknown points: " + ", ".join(missing)
                )
            outside_topics = sorted(
                point_id
                for point_id in path.point_ids
                if points_by_topic[point_id] not in set(path.topic_ids)
            )
            if outside_topics:
                raise ValueError(
                    "reading path points must belong to its topics: "
                    + ", ".join(outside_topics)
                )
        for topic in self.topics:
            for point in topic.key_points:
                missing = sorted(set(point.next_question_ids) - point_id_set)
                if missing:
                    raise ValueError(
                        "point references unknown next questions: " + ", ".join(missing)
                    )
        missing = sorted(set(references) - source_ids)
        if missing:
            raise ValueError(f"guide references unknown sources: {', '.join(missing)}")

        topic_ids = [topic.id for topic in self.topics]
        if len(topic_ids) != len(set(topic_ids)):
            raise ValueError("topic ids must be unique")
        return self


class DiseaseGuideSearchItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    concept_id: str
    preferred_name_en: str
    preferred_name_zh: str
    matched_alias: str | None = None
    guide_status: GuideStatus
    guide_languages: list[str] = Field(default_factory=list)


class DiseaseGuideSearchView(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[DiseaseGuideSearchItem]
