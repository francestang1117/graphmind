import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PropsWithChildren } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DiseaseGuidePage from "../components/DiseaseGuidePage";

const api = vi.hoisted(() => ({
  getDiseaseGuide: vi.fn(),
  searchDiseaseGuides: vi.fn(),
}));

vi.mock("../services/api", () => api);

const source = {
  id: "medlineplus-genetics",
  title: "Fabry disease",
  organization: "MedlinePlus Genetics",
  url: "https://medlineplus.gov/genetics/condition/fabry-disease/",
  published_at: null,
  checked_at: "2026-09-30",
  source_type: "institutional" as const,
  language: "en",
  usage_note: "用于说明疾病基本概念。",
};

const referenceSource = {
  id: "genereviews-fabry",
  title: "Fabry Disease - GeneReviews",
  organization: "NCBI Bookshelf",
  url: "https://www.ncbi.nlm.nih.gov/books/NBK1292/",
  published_at: null,
  checked_at: "2026-09-30",
  source_type: "reference" as const,
  language: "en",
  usage_note: "用于补充疾病机制和遗传信息。",
};

const guideNotice = "本指南仅用于帮助了解疾病知识，不构成医疗建议，内容未经临床医生审阅。具体情况请咨询医生。";

const guide = {
  schema_version: "disease-guide-v1" as const,
  concept_id: "mesh:D000795",
  language: "zh-CN" as const,
  region: "JP",
  region_status: "verified" as const,
  region_note: "",
  reviewed_at: "2026-09-30",
  title: "法布雷病",
  preferred_name_en: "Fabry disease",
  preferred_name_zh: "法布雷病",
  overview: {
    text: "法布雷病是一种遗传性溶酶体贮积病。",
    source_ids: [source.id, referenceSource.id],
  },
  reading_paths: [
    {
      id: "basics" as const,
      label: "我刚开始了解这种病",
      intro: "先了解疾病是什么。",
      topic_ids: ["what_is", "treatments"],
    },
    {
      id: "family" as const,
      label: "我担心家人是否会遗传",
      intro: "先从遗传方式开始。",
      topic_ids: ["what_is"],
      point_ids: ["what-is-inheritance"],
    },
    {
      id: "treatment" as const,
      label: "我想了解治疗方向",
      intro: "先看现有治疗。",
      topic_ids: ["treatments"],
    },
    {
      id: "research" as const,
      label: "我想看看研究进展",
      intro: "了解研究正在解决什么问题。",
      topic_ids: ["research_progress"],
    },
  ],
  topics: [
    {
      id: "what_is",
      title: "认识疾病",
      question: "这个病是什么，为什么会发生？",
      summary: { text: "它与 GLA 基因有关。", source_ids: [source.id, referenceSource.id] },
      key_points: [{
        id: "point-1",
        text: "某些脂质可能在细胞内积累。",
        question: "为什么会发生脂质堆积？",
        explanation: {
          text: "身体处理某些脂质的能力下降后，相关物质可能逐渐在细胞内积累。",
          source_ids: [source.id, referenceSource.id],
        },
        why_it_matters: {
          text: "先理解这条关系，后面看到治疗方向时会更容易知道它们在解决什么问题。",
          source_ids: [source.id, referenceSource.id],
        },
        reading_intents: ["basics", "family"],
        next_question_ids: ["point-phenotypes"],
        qualifier: "这是疾病机制概览。",
        evidence_status: "established" as const,
        evidence_stage: "已有疾病机制资料",
        applicability: "",
        region: "",
        source_ids: [source.id, referenceSource.id],
      }, {
        id: "point-phenotypes",
        text: "不同人的表现可能不同。",
        question: "为什么同一个病，不同人的表现会差很多？",
        qualifier: "需要结合个人情况理解。",
        evidence_status: "established" as const,
        evidence_stage: "已有临床描述",
        applicability: "",
        region: "",
        source_ids: [referenceSource.id],
      }, {
        id: "what-is-inheritance",
        text: "父母传递相关变异的方式不同。",
        question: "这种病会怎样在家人之间遗传？",
        explanation: {
          text: "具体家族风险需要结合遗传检测和家系信息评估。",
          source_ids: [referenceSource.id],
        },
        clinician_question: {
          text: "这次就诊，我需要准备哪些家族病史信息？",
          source_ids: [referenceSource.id],
        },
        reading_intents: ["family"],
        next_question_ids: [],
        qualifier: "不同家人的表现可能不同。",
        evidence_status: "established" as const,
        evidence_stage: "已有遗传机制资料",
        applicability: "用于理解家族相关性。",
        region: "",
        source_ids: [referenceSource.id],
      }],
      terms: [{
        id: "gla-gene",
        label: "GLA 基因",
        definition: { text: "影响细胞处理某些脂质能力的基因。", source_ids: [source.id] },
        context: { text: "它位于 X 染色体上。", source_ids: [referenceSource.id] },
      }],
    },
    {
      id: "treatments",
      title: "治疗方向",
      question: "目前有哪些治疗方向？",
      summary: { text: "治疗需要专业团队评估。", source_ids: [source.id, referenceSource.id] },
      key_points: [{
        id: "point-2",
        text: "酶替代治疗是一个临床方向。",
        qualifier: "本条只核对日本资料。",
        evidence_status: "established" as const,
        evidence_stage: "已用于临床",
        applicability: "",
        region: "JP",
        source_ids: [source.id, referenceSource.id],
      }],
    },
    {
      id: "research_progress",
      title: "研究进展",
      question: "新方法研究到哪一步了？",
      summary: { text: "研究登记状态会变化。", source_ids: [referenceSource.id] },
      key_points: [{
        id: "point-3",
        text: "有些新方法仍在研究中。",
        qualifier: "登记不等于疗效已经证实。",
        evidence_status: "clinical_research" as const,
        evidence_stage: "临床研究登记",
        applicability: "",
        region: "国际登记",
        source_ids: [referenceSource.id],
        research_context: {
          title: "研究登记入口",
          evidence_kind: "registry" as const,
          goal: { text: "了解研究想解决的问题。", source_ids: [referenceSource.id] },
          current: { text: "目前只有登记信息可核对。", source_ids: [referenceSource.id] },
          unknown: { text: "结果仍需后续研究确认。", source_ids: [referenceSource.id] },
        },
      }],
    },
    {
      id: "possible_impacts",
      title: "身体影响",
      question: "它可能影响身体哪些地方？",
      summary: { text: "不同人的表现可能不同。", source_ids: [referenceSource.id] },
      key_points: [],
    },
    {
      id: "frequency",
      title: "有多常见",
      question: "这个病有多常见？",
      summary: { text: "不同研究会有不同估计。", source_ids: [referenceSource.id] },
      key_points: [],
    },
  ],
  sources: [source, referenceSource],
};

function wrapper({ children }: PropsWithChildren) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

async function openFamilyPath(
  user: ReturnType<typeof userEvent.setup>,
  guideData = guide,
) {
  api.getDiseaseGuide.mockResolvedValue(guideData);
  render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });

  await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));

  const familyPath = await screen.findByRole("button", {
    name: /我担心家人是否会遗传/,
  });
  await user.click(familyPath);
}

describe("DiseaseGuidePage", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/");
  });

  it("starts with disease search and opens a source-backed public guide", async () => {
    const user = userEvent.setup();
    const onOpenMySources = vi.fn();
    api.searchDiseaseGuides.mockResolvedValue({
      items: [{
        concept_id: "mesh:D000795",
        preferred_name_en: "Fabry disease",
        preferred_name_zh: "法布雷病",
        matched_alias: "法布雷病",
        guide_status: "available",
        guide_languages: ["zh-CN"],
      }],
    });
    api.getDiseaseGuide.mockResolvedValue(guide);

    render(
      <DiseaseGuidePage onOpenMySources={onOpenMySources} />,
      { wrapper },
    );

    expect(screen.getByRole("heading", { name: /从一个问题，.*慢慢认识一种疾病。/ })).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText("搜索疾病名称，例如：法布雷病"), "法布雷");
    const result = (await screen.findAllByRole("button", { name: /法布雷病 Fabry disease/ }))[0];
    await user.click(result);

    expect(await screen.findByRole("heading", { name: "法布雷病" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "查找相关问题" })).not.toBeInTheDocument();
    expect(screen.getByText("先认识这个病")).toBeInTheDocument();
    const startButton = screen.getByRole("button", { name: "从基础开始了解" });
    await user.click(startButton);
    expect(document.getElementById("guide-topic-what_is")).toHaveAttribute("open");
    expect(document.getElementById("guide-topic-what_is")?.querySelector("summary")).toHaveFocus();
    expect(screen.getByText("为什么会发生脂质堆积？")).toBeVisible();
    expect(screen.getByText("身体处理某些脂质的能力下降后，相关物质可能逐渐在细胞内积累。")).toBeVisible();
    const topicMap = screen.getByRole("navigation", { name: "法布雷病知识主题" });
    const topicNodes = within(topicMap).getAllByRole("button");
    expect(topicNodes).toHaveLength(5);
    const mapTreatmentNode = within(topicMap).getByRole("button", {
      name: "治疗方向：目前有哪些治疗方向？",
    });
    mapTreatmentNode.focus();
    expect(mapTreatmentNode).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(document.getElementById("guide-topic-treatments")).toHaveAttribute("open");
    expect(mapTreatmentNode).toHaveAttribute("aria-current", "location");

    const treatmentSummary = document
      .getElementById("guide-topic-treatments")
      ?.querySelector("summary") as HTMLElement;
    await user.click(treatmentSummary);
    expect(mapTreatmentNode).not.toHaveAttribute("aria-current");
    await user.click(treatmentSummary);
    expect(mapTreatmentNode).toHaveAttribute("aria-current", "location");

    const termSummary = screen.getByText("GLA 基因是什么意思？");
    const termDetails = termSummary.closest("details");
    const termDefinition = screen.getByText("影响细胞处理某些脂质能力的基因。");

    expect(termDetails).not.toHaveAttribute("open");
    expect(termDefinition).not.toBeVisible();

    await user.click(termSummary);

    expect(termDetails).toHaveAttribute("open");
    expect(termDefinition).toBeVisible();
    expect(screen.getByText("它位于 X 染色体上。")).toBeInTheDocument();

    await user.click(termSummary);

    expect(termDetails).not.toHaveAttribute("open");
    expect(termDefinition).not.toBeVisible();

    expect(screen.getByRole("navigation", { name: "法布雷病知识主题" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "治疗方向：目前有哪些治疗方向？" })).toHaveAttribute(
      "aria-controls",
      "guide-topic-treatments",
    );

    const nextTopicButton = screen.getByRole("button", { name: "接着了解：目前有哪些治疗方向？" });
    await user.click(nextTopicButton);
    expect(document.getElementById("guide-topic-treatments")).toHaveAttribute("open");
    expect(document.getElementById("guide-topic-treatments")?.querySelector("summary")).toHaveFocus();
    expect(screen.getByRole("button", { name: "治疗方向：目前有哪些治疗方向？" })).toHaveAttribute(
      "aria-current",
      "location",
    );
    expect(screen.getByRole("button", { name: "认识疾病：这个病是什么，为什么会发生？" })).toBeInTheDocument();
    expect(screen.getByText("某些脂质可能在细胞内积累。")).toBeInTheDocument();

    const treatmentNav = screen.getByRole("button", { name: "治疗方向：目前有哪些治疗方向？" });
    await user.click(treatmentNav);
    const treatmentTopic = document.getElementById("guide-topic-treatments");
    expect(treatmentTopic).toHaveAttribute("open");
    expect(treatmentTopic?.querySelector("summary")).toHaveFocus();
    expect(screen.getByText("已用于临床")).toBeInTheDocument();
    expect(screen.getByText("JP")).toBeInTheDocument();

    const researchNav = screen.getByRole("button", { name: "研究进展：新方法研究到哪一步了？" });
    await user.click(researchNav);
    expect(screen.getByText("临床研究登记")).toBeInTheDocument();
    expect(screen.getByText("国际登记")).toBeInTheDocument();
    expect(screen.getByText("研究登记入口")).toBeInTheDocument();
    expect(screen.getByText("想解决什么问题")).toBeInTheDocument();
    expect(screen.getByText("了解研究想解决的问题。")).toBeInTheDocument();
    expect(screen.getByText("目前只有登记信息可核对。")).toBeInTheDocument();
    expect(screen.getByText("还有哪些不确定")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "研究进展：新方法研究到哪一步了？" })).toHaveAttribute(
      "aria-current",
      "location",
    );

    const sourceButton = screen.getAllByRole("button", { name: /查看依据 1：MedlinePlus Genetics/ })[0];
    await user.click(sourceButton);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Fabry disease" })).toBeInTheDocument();
    expect(screen.getByText("资料语言：英文")).toBeInTheDocument();
    expect(screen.getByText("本指南使用它来：用于说明疾病基本概念。")).toBeInTheDocument();
    const closeButton = screen.getByRole("button", { name: "关闭来源" });
    const sourceLink = screen.getByRole("link", { name: /打开原始来源/ });
    expect(sourceLink).toHaveAttribute("href", source.url);

    await user.tab();
    expect(closeButton).toHaveFocus();
    await user.tab();
    expect(sourceLink).toHaveFocus();
    await user.tab();
    expect(closeButton).toHaveFocus();
    await user.tab({ shift: true });
    expect(sourceLink).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sourceButton).toHaveFocus();

    const topicDirectory = document.getElementById("disease-guide-topic-directory");
    expect(topicDirectory).toBeInTheDocument();
    expect(document.querySelectorAll("#disease-guide-topic-directory")).toHaveLength(1);
    expect(document.getElementById("disease-guide-topic-index")).toBeInTheDocument();
    const scrollIntoView = vi.fn();
    if (topicDirectory) topicDirectory.scrollIntoView = scrollIntoView;

    await user.click(screen.getByRole("button", { name: "回到主题目录" }));
    expect(scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "start" }));
    expect(screen.getByRole("button", { name: "认识疾病：这个病是什么，为什么会发生？" })).toHaveFocus();

    const intentPicker = document.getElementById("disease-guide-intent-picker");
    const intentScrollIntoView = vi.fn();
    if (intentPicker) intentPicker.scrollIntoView = intentScrollIntoView;
    await user.click(screen.getByRole("button", { name: "返回问题选择" }));
    expect(intentScrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ block: "start" }));
    expect(screen.getByRole("heading", { name: "你想先了解哪一部分？" })).toHaveFocus();

    const sourceActions = screen.getAllByRole("button", { name: /查看本指南参考资料/ });
    await user.click(sourceActions[sourceActions.length - 1]);
    expect(screen.getByRole("heading", { name: "本指南参考资料" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Fabry disease/ })).toHaveAttribute("href", source.url);
    await user.click(screen.getByRole("button", { name: /上传自己的资料/ }));
    expect(onOpenMySources).toHaveBeenCalledTimes(1);
  });

  it("states that the guide is educational and not medical advice before the reading paths", async () => {
    const user = userEvent.setup();
    api.getDiseaseGuide.mockResolvedValue(guide);
    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });

    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));

    const notice = await screen.findByText(/不构成医疗建议/);
    expect(notice).toBeVisible();
    expect(notice).toHaveTextContent("未经临床医生审阅");

    // Readers meet the notice before choosing a reading path.
    const familyPath = screen.getByRole("button", {
      name: /我担心家人是否会遗传/,
    });

    expect(
      notice.compareDocumentPosition(familyPath) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("guides readers by intent and offers source-backed next questions", async () => {
    const user = userEvent.setup();
    api.getDiseaseGuide.mockResolvedValue(guide);

    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });
    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));
    await screen.findByRole("heading", { name: "法布雷病" });

    const basicsPath = screen.getByRole("button", { name: /我刚开始了解这种病/ });
    await user.click(basicsPath);
    expect(document.getElementById("guide-topic-what_is")).toHaveAttribute("open");
    expect(document.getElementById("guide-topic-what_is")?.querySelector("summary")).toHaveFocus();
    expect(screen.getByRole("heading", { name: "为什么会发生脂质堆积？" })).not.toHaveFocus();

    const familyPath = screen.getByRole("button", { name: /我担心家人是否会遗传/ });
    await user.click(familyPath);

    expect(familyPath).toHaveAttribute("aria-pressed", "true");
    expect(new URL(window.location.href).searchParams.get("intent")).toBe("family");
    expect(new URL(window.location.href).searchParams.get("topic")).toBe("what_is");
    expect(document.getElementById("guide-topic-what_is")).toHaveAttribute("open");
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "这种病会怎样在家人之间遗传？" })).toHaveFocus();
    });

    const nextQuestion = screen.getByRole("button", {
      name: /为什么同一个病，不同人的表现会差很多？/,
    });
    await user.click(nextQuestion);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "为什么同一个病，不同人的表现会差很多？" })).toHaveFocus();
    });
    expect(new URL(window.location.href).searchParams.get("topic")).toBe("what_is");

    await user.click(screen.getByRole("button", { name: /我想了解治疗方向/ }));
    expect(new URL(window.location.href).searchParams.get("intent")).toBe("treatment");
    expect(new URL(window.location.href).searchParams.get("topic")).toBe("treatments");
    expect(document.getElementById("guide-topic-treatments")).toHaveAttribute("open");
    expect(document.getElementById("guide-topic-treatments")?.querySelector("summary")).toHaveFocus();
  });

  it("keeps legacy guide points readable without optional knowledge fields", async () => {
    const user = userEvent.setup();
    const legacyGuide = structuredClone(guide);
    for (const topic of legacyGuide.topics) {
      for (const point of topic.key_points) {
        Reflect.deleteProperty(point, "question");
        Reflect.deleteProperty(point, "explanation");
      }
    }

    api.searchDiseaseGuides.mockResolvedValue({ items: [] });
    api.getDiseaseGuide.mockResolvedValue(legacyGuide);

    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });
    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));
    await screen.findByRole("heading", { name: "法布雷病" });
    await user.click(screen.getByRole("button", { name: "从基础开始了解" }));

    expect(screen.getByText("某些脂质可能在细胞内积累。")).toBeVisible();
    expect(screen.queryByText("为什么会发生脂质堆积？")).not.toBeInTheDocument();
  });

  it("keeps answer and explanation citations scoped to their own sources", async () => {
    const user = userEvent.setup();
    const guideWithScopedExplanation = structuredClone(guide);
    const point = guideWithScopedExplanation.topics
      .find((topic) => topic.id === "what_is")
      ?.key_points[0];

    if (!point || !("explanation" in point) || !point.explanation) {
      throw new Error("Explanation fixture is missing");
    }

    point.explanation.source_ids = [referenceSource.id];
    api.getDiseaseGuide.mockResolvedValue(guideWithScopedExplanation);

    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });
    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));
    await screen.findByRole("heading", { name: "法布雷病" });
    await user.click(screen.getByRole("button", { name: "从基础开始了解" }));

    const answerBlock = screen
      .getByText("某些脂质可能在细胞内积累。")
      .closest(".disease-guide-point-answer-block");
    const explanationBlock = screen
      .getByText("身体处理某些脂质的能力下降后，相关物质可能逐渐在细胞内积累。")
      .closest(".disease-guide-point-explanation-block");

    expect(answerBlock).not.toBeNull();
    expect(explanationBlock).not.toBeNull();
    expect(
      within(answerBlock as HTMLElement).getByRole("button", {
        name: /查看依据 1：MedlinePlus Genetics/,
      }),
    ).toBeVisible();
    expect(
      within(explanationBlock as HTMLElement).queryByRole("button", {
        name: /查看依据 1：MedlinePlus Genetics/,
      }),
    ).not.toBeInTheDocument();
    expect(
      within(explanationBlock as HTMLElement).getByRole("button", {
        name: /查看依据 2：NCBI Bookshelf/,
      }),
    ).toBeVisible();
  });

  it("shows the section for the clicked answer citation, and falls back for other claims", async () => {
    const user = userEvent.setup();
    const guideWithLocator = structuredClone(guide);
    const point = guideWithLocator.topics
      .find((topic) => topic.id === "what_is")
      ?.key_points.find((candidate) => candidate.id === "what-is-inheritance");

    if (!point) {
      throw new Error("Inheritance fixture is missing");
    }

    // The answer has a locator. Its explanation cites the same source without one.
    Object.assign(point, {
      source_locators: [
        {
          source_id: referenceSource.id,
          section: "Genetic counseling",
          anchor: "genetic-counseling",
          note: "说明家族成员可能如何遗传相关变异。",
        },
      ],
    });

    api.getDiseaseGuide.mockResolvedValue(guideWithLocator);

    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });
    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));

    const familyPath = await screen.findByRole("button", {
      name: /我担心家人是否会遗传/,
    });
    await user.click(familyPath);

    const answerBlock = screen
      .getByText("父母传递相关变异的方式不同。")
      .closest(".disease-guide-point-answer-block");
    expect(answerBlock).not.toBeNull();

    const answerCitation = within(answerBlock as HTMLElement).getByRole("button", {
      name: /查看依据 2：NCBI Bookshelf/,
    });
    await user.click(answerCitation);

    const dialog = screen.getByRole("dialog", {
      name: /Fabry Disease - GeneReviews.*Genetic counseling/,
    });
    expect(
      within(dialog).getByText("说明家族成员可能如何遗传相关变异。"),
    ).toBeVisible();

    const sectionLink = within(dialog).getByRole("link", {
      name: /打开「Genetic counseling」部分/,
    });
    expect(sectionLink).toHaveAttribute(
      "href",
      `${referenceSource.url}#genetic-counseling`,
    );
    expect(sectionLink).toHaveAttribute("target", "_blank");

    expect(
      within(dialog).getByRole("link", { name: /打开原始来源/ }),
    ).toHaveAttribute("href", referenceSource.url);

    await user.keyboard("{Escape}");
    expect(answerCitation).toHaveFocus();

    const explanationBlock = screen
      .getByText("具体家族风险需要结合遗传检测和家系信息评估。")
      .closest(".disease-guide-point-explanation-block");
    expect(explanationBlock).not.toBeNull();

    const explanationCitation = within(explanationBlock as HTMLElement).getByRole("button", {
      name: /查看依据 2：NCBI Bookshelf/,
    });
    await user.click(explanationCitation);

    const plainDialog = screen.getByRole("dialog", {
      name: "Fabry Disease - GeneReviews",
    });
    expect(
      within(plainDialog).queryByText(/支持这句话的部分/),
    ).not.toBeInTheDocument();
  });

  it("keeps source numbering stable and reports search failures", async () => {
    const user = userEvent.setup();
    api.searchDiseaseGuides.mockRejectedValue(new Error("network"));

    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });
    await user.type(screen.getByPlaceholderText("搜索疾病名称，例如：法布雷病"), "法布雷");
    expect(await screen.findByText("疾病搜索暂时不可用，请稍后再试。")).toBeInTheDocument();

    cleanup();
    api.searchDiseaseGuides.mockResolvedValue({ items: [] });
    api.getDiseaseGuide.mockResolvedValue(guide);
    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });
    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));
    await screen.findByRole("heading", { name: "法布雷病" });
    expect(screen.getAllByRole("button", { name: /查看依据 1：MedlinePlus Genetics/ }).length).toBeGreaterThan(1);
    expect(screen.getAllByRole("button", { name: /查看依据 2：NCBI Bookshelf/ }).length).toBeGreaterThan(1);
  });

  it("reopens the introductory topic for a fresh guide and preserves manual collapse", async () => {
    const user = userEvent.setup();
    api.getDiseaseGuide.mockResolvedValue(guide);

    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });
    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));
    await screen.findByRole("heading", { name: "法布雷病" });

    const getIntroTopic = () => document.getElementById("guide-topic-what_is") as HTMLDetailsElement | null;
    expect(getIntroTopic()?.open).toBe(true);

    const introSummary = getIntroTopic()?.querySelector("summary");
    expect(introSummary).not.toBeNull();
    await user.click(introSummary as HTMLElement);
    expect(getIntroTopic()?.open).toBe(false);

    await user.click(screen.getAllByRole("button", { name: /查看依据 1：MedlinePlus Genetics/ })[0]);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(getIntroTopic()?.open).toBe(false);

    await user.click(screen.getByRole("button", { name: "返回疾病搜索" }));
    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));
    await screen.findByRole("heading", { name: "法布雷病" });
    expect(getIntroTopic()?.open).toBe(true);
  });

  it("shows a clear preparing state when a concept has no public guide", async () => {
    const user = userEvent.setup();
    api.searchDiseaseGuides.mockResolvedValue({
      items: [{
        concept_id: "mesh:D003920",
        preferred_name_en: "Diabetes Mellitus",
        preferred_name_zh: "糖尿病",
        matched_alias: "糖尿病",
        guide_status: "preparing",
        guide_languages: [],
      }],
    });

    const onOpenMySources = vi.fn();
    render(<DiseaseGuidePage onOpenMySources={onOpenMySources} />, { wrapper });
    await user.type(screen.getByPlaceholderText("搜索疾病名称，例如：法布雷病"), "糖尿病");
    await user.click((await screen.findAllByRole("button", { name: /糖尿病 Diabetes Mellitus/ }))[0]);

    expect(await screen.findByText(/公共指南正在准备中/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "返回疾病搜索" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "查看我的资料" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "查看我的资料" }));
    expect(onOpenMySources).toHaveBeenCalledTimes(1);
    expect(api.getDiseaseGuide).not.toHaveBeenCalled();
  });

  it("does not offer an unverified region selector for Japan-only treatment information", async () => {
    const user = userEvent.setup();
    api.getDiseaseGuide.mockResolvedValue(guide);

    render(
      <DiseaseGuidePage onOpenMySources={vi.fn()} />,
      { wrapper },
    );
    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));

    expect(await screen.findByText("治疗信息按日本资料核查")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "地区" })).not.toBeInTheDocument();
    expect(api.getDiseaseGuide).toHaveBeenCalledWith("mesh:D000795", "zh-CN", "JP");
  });

  it("says when treatment information has not been checked for the region", async () => {
    const user = userEvent.setup();
    const unverifiedGuide = { ...guide, region_status: "not_verified" as const };
    api.getDiseaseGuide.mockResolvedValue(unverifiedGuide);

    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });
    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));

    expect(await screen.findByText("治疗信息尚未按日本资料核查")).toBeVisible();
    expect(screen.queryByText("治疗信息按日本资料核查")).not.toBeInTheDocument();
  });

  it("keeps additional parent sources accessible in research cards", async () => {
    const user = userEvent.setup();
    const guideWithExtraSource = structuredClone(guide);

    const researchPoint = guideWithExtraSource.topics
      .find((topic) => topic.id === "research_progress")
      ?.key_points[0];

    if (!researchPoint) {
      throw new Error("Research point fixture is missing");
    }

    researchPoint.source_ids = [referenceSource.id, source.id];

    api.searchDiseaseGuides.mockResolvedValue({ items: [] });
    api.getDiseaseGuide.mockResolvedValue(guideWithExtraSource);

    render(
      <DiseaseGuidePage onOpenMySources={vi.fn()} />,
      { wrapper },
    );

    await user.click(
      screen.getByRole("button", {
        name: /认识法布雷病/,
      }),
    );

    await screen.findByRole("heading", { name: "法布雷病" });

    await user.click(
      screen.getByRole("button", { name: "研究进展：新方法研究到哪一步了？" }),
    );

    const article = screen
      .getByText("登记不等于疗效已经证实。")
      .closest("article");

    if (!article) {
      throw new Error("Research card is missing");
    }

    const card = within(article);
    const extraSourceButton = card.getByRole("button", {
      name: /查看依据 1：MedlinePlus Genetics/,
    });

    expect(extraSourceButton).toBeVisible();
    expect(
      card.getAllByRole("button", {
        name: /查看依据 2：NCBI Bookshelf/,
      }).length,
    ).toBeGreaterThan(0);

    await user.click(extraSourceButton);

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("link", {
        name: /打开原始来源/,
      }),
    ).toHaveAttribute("href", source.url);

    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    expect(extraSourceButton).toHaveFocus();
  });

  it("closes the source drawer from the close button and backdrop, not from clicks inside", async () => {
    const user = userEvent.setup();
    api.getDiseaseGuide.mockResolvedValue(guide);
    render(<DiseaseGuidePage onOpenMySources={vi.fn()} />, { wrapper });

    await user.click(screen.getByRole("button", { name: /认识法布雷病/ }));
    await screen.findByRole("heading", { name: "法布雷病" });

    const sourceButton = screen.getAllByRole("button", {
      name: /查看依据 1：MedlinePlus Genetics/,
    })[0];

    await user.click(sourceButton);

    const dialog = screen.getByRole("dialog");
    const sourceTitle = within(dialog).getByRole("heading", {
      name: "Fabry disease",
    });

    // Guard against clicks inside the drawer bubbling to the backdrop.
    await user.click(sourceTitle);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    const closeButton = within(dialog).getByRole("button", {
      name: "关闭来源",
    });

    await user.click(closeButton);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(sourceButton).toHaveFocus();

    await user.click(sourceButton);

    const backdrop = screen.getByRole("dialog").parentElement as HTMLElement;
    expect(backdrop).toHaveClass("disease-guide-source-backdrop");
    await user.click(backdrop);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(sourceButton).toHaveFocus();
  });

  it("copies the clinician question with its source", async () => {
    // Set up simulated clicks and a test clipboard.
    const user = userEvent.setup();

    await openFamilyPath(user);
    expect(
      screen.getAllByRole("heading", { name: "可以和医生讨论的问题" }),
    ).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "复制" }));

    // Verify the screen reader status and the clipboard contents.
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("问题已复制");
    });
    expect(await navigator.clipboard.readText()).toBe(
      [
        `${guide.title} · 可以和医生讨论的问题`,
        "这次就诊，我需要准备哪些家族病史信息？",
        `${referenceSource.title}: ${referenceSource.url}`,
        `内容核查至 ${guide.reviewed_at}`,
        guideNotice,
      ].join("\n"),
    );
  });

  it("shows a message when copying the clinician question fails", async () => {
    // Set up simulated clicks and a test clipboard.
    const user = userEvent.setup();

    // Simulate a browser that rejects the clipboard write.
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(
      new Error("Clipboard blocked"),
    );

    await openFamilyPath(user);
    await user.click(screen.getByRole("button", { name: "复制" }));

    // Verify that the reader sees the error and can still copy the question manually.
    expect(
      await screen.findByText("复制失败，请选中上面的问题手动复制。"),
    ).toBeInTheDocument();
    expect(screen.getByText(/我需要准备哪些家族病史信息/)).toBeVisible();

    // Retry after the first clipboard write fails.
    await user.click(screen.getByRole("button", { name: "复制" }));

    expect(await screen.findByText("问题已复制")).toBeInTheDocument();
    expect(
      screen.queryByText("复制失败，请选中上面的问题手动复制。"),
    ).not.toBeInTheDocument();
  });

  it("explains why the clinician question is worth asking, on screen and when copied", async () => {
    const user = userEvent.setup();
    const guideWithRationale = structuredClone(guide);
    const point = guideWithRationale.topics
      .find((topic) => topic.id === "what_is")
      ?.key_points.find((candidate) => candidate.id === "what-is-inheritance");

    if (!point || !("clinician_question" in point) || !point.clinician_question) {
      throw new Error("Clinician question fixture is missing");
    }

    // The fixture is typed from a literal without a rationale, so add it this way.
    Object.assign(point.clinician_question, {
      rationale: "这能帮助医生了解家族中的遗传情况。",
    });

    await openFamilyPath(user, guideWithRationale);

    expect(
      screen.getByText("为什么值得问：这能帮助医生了解家族中的遗传情况。"),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: "复制" }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("问题已复制");
    });
    expect(await navigator.clipboard.readText()).toBe(
      [
        `${guide.title} · 可以和医生讨论的问题`,
        "这次就诊，我需要准备哪些家族病史信息？",
        "为什么值得问：这能帮助医生了解家族中的遗传情况。",
        `${referenceSource.title}: ${referenceSource.url}`,
        `内容核查至 ${guide.reviewed_at}`,
        guideNotice,
      ].join("\n"),
    );
  });
});
