import { useEffect, useState } from "react";

export type Lang = "en" | "vi";

export interface Dictionary {
  skipLink: string;
  nav: {
    services: string;
    approach: string;
    work: string;
    startConversation: string;
  };
  menuButton: {
    open: string;
    close: string;
  };
  hero: {
    eyebrow: string;
    titleLead: string;
    titleHighlight: string;
    support: string;
    cta: string;
  };
  proofBar: {
    intro: string;
    items: { title: string; description: string }[];
  };
  services: {
    eyebrow: string;
    heading: string;
    description: string;
    items: { title: string; description: string }[];
  };
  aiBand: {
    eyebrow: string;
    heading: string;
    description: string;
    items: { title: string; description: string }[];
  };
  process: {
    eyebrow: string;
    heading: string;
    description: string;
    items: { title: string; description: string }[];
  };
  domains: {
    eyebrow: string;
    heading: string;
    items: string[];
  };
  dataTrust: {
    eyebrow: string;
    heading: string;
    description: string;
    cards: { title: string; description: string }[];
    legalNote: string;
  };
  playground: {
    eyebrow: string;
    heading: string;
    placeholderNote: string;
    projects: {
      label: string;
      title: string;
      description: string;
      capabilities: string[];
      demoLinkLabel: string;
    }[];
    prototypeLabel: string;
    rag: {
      sources: string[];
      agentTitle: string;
      agentAnswer: string;
    };
    data: {
      unifiedSources: string;
      unifiedSourcesValue: string;
    };
    platform: {
      overviewLabel: string;
      greeting: string;
      pipelineLabel: string;
      pipelineValue: string;
      newPaymentLabel: string;
      crmApi: string;
      connected: string;
      payments: string;
      processing: string;
      operations: string;
      live: string;
    };
  };
  engagement: {
    eyebrow: string;
    heading: string;
    description: string;
    models: { title: string; description: string }[];
  };
  contact: {
    heading: string;
    email: string;
    companyName: string;
    companyTagline: string;
    representativeLabel: string;
    representativeName: string;
    whatsappLabel: string;
  };
  footer: {
    copyrightSuffix: string;
    designSystemLink: string;
  };
  a11y: {
    homeLink: string;
    mainNav: string;
    highlights: string;
  };
}

const en: Dictionary = {
  skipLink: "Skip to content",
  nav: {
    services: "Services",
    approach: "Approach",
    work: "Demos",
    startConversation: "Start a conversation",
  },
  menuButton: {
    open: "Open menu",
    close: "Close menu",
  },
  hero: {
    eyebrow: "Software · AI · Digitalization",
    titleLead: "Build what’s next.",
    titleHighlight: "Run it with confidence.",
    support:
      "NVieTech is the end-to-end technology partner for organizations turning ambitious ideas into dependable digital products and intelligent operations.",
    cta: "Discuss your project",
  },
  proofBar: {
    intro:
      "Senior product and engineering experience shaped in leading technology environments across Vietnam and Australia.",
    items: [
      {
        title: "End-to-end",
        description: "From discovery through delivery, launch, and support.",
      },
      {
        title: "One accountable team",
        description: "Product, design, engineering, QA, and DevOps aligned.",
      },
      {
        title: "Built for trust",
        description: "Compliance-aware thinking for sensitive, critical systems.",
      },
    ],
  },
  services: {
    eyebrow: "What we do",
    heading: "One partner from first question to stable operation.",
    description:
      "We combine advisory depth with hands-on delivery, so strategy stays connected to what gets shipped.",
    items: [
      {
        title: "Product & solution consulting",
        description:
          "Turn business goals into a practical roadmap, sound architecture, and a delivery plan built around measurable value.",
      },
      {
        title: "Experience design",
        description:
          "Research-led UX and polished interfaces for mobile and web, designed to make complex workflows feel simple.",
      },
      {
        title: "Software engineering",
        description:
          "Mobile, web, API, backend, and database systems engineered as one dependable product ecosystem.",
      },
      {
        title: "Data, AI & automation",
        description:
          "Operational AI, intelligent workflows, analytics, and integrations that help teams move faster with better information.",
      },
      {
        title: "Operate & evolve",
        description:
          "Deployment, observability, maintenance, and SLA-based support that continue well beyond launch.",
      },
    ],
  },
  aiBand: {
    eyebrow: "Applied AI",
    heading: "Move AI from the slide deck into the way work gets done.",
    description:
      "We focus on useful intelligence: grounded in your data, connected to real workflows, and designed with the controls people need to trust it.",
    items: [
      {
        title: "AI-ready product strategy",
        description:
          "Find valuable use cases, assess data readiness, and shape a responsible path from experiment to production.",
      },
      {
        title: "Workflow intelligence",
        description:
          "Automate repetitive work with human-in-the-loop systems, agents, and integrations designed around your operations.",
      },
      {
        title: "Data foundations",
        description:
          "Build the secure data pipelines, retrieval layers, and observability your intelligent products depend on.",
      },
    ],
  },
  process: {
    eyebrow: "How we deliver",
    heading: "Clear decisions. Visible progress. No black box.",
    description:
      "A six-phase path keeps teams aligned while allowing engineering effort to move where it creates the most value.",
    items: [
      { title: "Discover", description: "Align business goals, users, constraints, and success measures." },
      { title: "Design", description: "Shape the experience, system architecture, and delivery plan." },
      { title: "Decide", description: "Validate scope and investment with a clear go / no-go checkpoint." },
      {
        title: "Build",
        description: "Deliver in visible increments with focused product and engineering ownership.",
      },
      { title: "Validate", description: "Test functionality, usability, security, and release readiness." },
      { title: "Launch & care", description: "Deploy safely, stabilize in hypercare, then operate and improve." },
    ],
  },
  domains: {
    eyebrow: "Domain fluency",
    heading: "Complex industries need context, not just code.",
    items: [
      "Commerce & consumer",
      "Fintech & payments",
      "Digital health",
      "Logistics & IoT",
      "Enterprise operations",
    ],
  },
  dataTrust: {
    eyebrow: "Privacy & legal readiness",
    heading: "Data products designed to earn trust.",
    description:
      "Privacy is treated as a system requirement, not a final checklist. We map data flows, clarify responsibilities, and implement controls appropriate to the product, data category, deployment region, and risk profile.",
    cards: [
      {
        title: "Minimize & control",
        description:
          "Purpose limitation, least-privilege access, encryption, and data minimization from discovery onward.",
      },
      {
        title: "GDPR-ready delivery",
        description:
          "Support for data inventories, DPIAs, processor obligations, consent, and data subject request workflows.",
      },
      {
        title: "Residency & lifecycle",
        description:
          "Explicit choices for hosting region, retention, deletion, backups, logging, and approved subprocessors.",
      },
      {
        title: "Responsible RAG",
        description:
          "Permission-aware retrieval, source citations, evaluations, guardrails, auditability, and human review.",
      },
    ],
    legalNote:
      "NVieTech implements agreed technical and organizational controls. Applicable laws, lawful basis, and controller/processor responsibilities should be confirmed with qualified legal counsel for each engagement.",
  },
  playground: {
    eyebrow: "Project playground",
    heading: "Explore how we turn complex systems into useful products.",
    placeholderNote:
      "Selected engagements are anonymized to protect client confidentiality. Choose a project to explore its product and engineering scope.",
    projects: [
      {
        label: "Enterprise AI",
        title: "Local enterprise RAG agent",
        description:
          "A private, source-grounded knowledge agent that helps employees find useful answers across internal documents and operational knowledge.",
        capabilities: [
          "Document ingestion & indexing",
          "Permission-aware retrieval",
          "Answers with source citations",
        ],
        demoLinkLabel: "Open interactive demo",
      },
      {
        label: "Data platform",
        title: "Centralized data migration & dashboard",
        description:
          "A structured migration that brings distributed operational data into one governed model and a centralized decision-making dashboard.",
        capabilities: ["Source mapping & migration", "Validation & reconciliation", "Centralized reporting"],
        demoLinkLabel: "Open interactive demo",
      },
      {
        label: "Product ecosystem",
        title: "Mobile CRM & payment platform",
        description:
          "A connected mobile experience and backend platform for customer operations, CRM workflows, and payment processing.",
        capabilities: ["Cross-platform mobile app", "CRM workflow backend", "Payment integration & operations"],
        demoLinkLabel: "Open interactive demo",
      },
    ],
    prototypeLabel: "Project prototype",
    rag: {
      sources: ["Operations handbook", "Product knowledge", "Internal policies"],
      agentTitle: "Knowledge agent",
      agentAnswer: "Grounded answer generated from 4 approved sources.",
    },
    data: {
      unifiedSources: "Unified sources",
      unifiedSourcesValue: "01 model",
    },
    platform: {
      overviewLabel: "Customer overview",
      greeting: "Good morning",
      pipelineLabel: "Active pipeline",
      pipelineValue: "CRM",
      newPaymentLabel: "New payment",
      crmApi: "CRM API",
      connected: "Connected",
      payments: "Payments",
      processing: "Processing",
      operations: "Operations",
      live: "Live",
    },
  },
  engagement: {
    eyebrow: "Ways to work together",
    heading: "A model that fits the certainty you have today.",
    description:
      "Start with a clear scope, an evolving backlog, or a long-term extension of your team. We’ll make ownership, governance, and commercial expectations explicit.",
    models: [
      {
        title: "Fixed price",
        description: "Best for MVPs and clearly defined modules with milestone-based delivery.",
      },
      {
        title: "Time & material",
        description: "Best for evolving products that need flexibility and transparent reporting.",
      },
      {
        title: "Dedicated team",
        description: "Best for long-term collaboration with a consistent, embedded delivery team.",
      },
    ],
  },
  contact: {
    heading: "Let’s turn direction into delivery.",
    email: "contact@nvietech.com",
    companyName: "NVieTech",
    companyTagline: "Envisioning Advisory Tech",
    representativeLabel: "Representative",
    representativeName: "Ngan Vo",
    whatsappLabel: "WhatsApp",
  },
  footer: {
    copyrightSuffix: "NVieTech. All rights reserved.",
    designSystemLink: "Design system",
  },
  a11y: {
    homeLink: "NVieTech home",
    mainNav: "Main navigation",
    highlights: "Company highlights",
  },
};

const vi: Dictionary = {
  skipLink: "Chuyển đến nội dung",
  nav: {
    services: "Dịch vụ",
    approach: "Phương pháp",
    work: "Demo",
    startConversation: "Bắt đầu trao đổi",
  },
  menuButton: {
    open: "Mở menu",
    close: "Đóng menu",
  },
  hero: {
    eyebrow: "Phần mềm · AI · Chuyển đổi số",
    titleLead: "Xây dựng bước tiếp theo.",
    titleHighlight: "Vận hành với sự tự tin.",
    support:
      "NVieTech là đối tác công nghệ toàn diện giúp các tổ chức biến ý tưởng lớn thành sản phẩm số đáng tin cậy và vận hành thông minh.",
    cta: "Trao đổi về dự án của bạn",
  },
  proofBar: {
    intro:
      "Kinh nghiệm sản phẩm và kỹ thuật cấp cao được tôi luyện trong các môi trường công nghệ hàng đầu tại Việt Nam và Úc.",
    items: [
      {
        title: "Toàn trình",
        description: "Từ khám phá đến triển khai, ra mắt và hỗ trợ.",
      },
      {
        title: "Một đội ngũ chịu trách nhiệm",
        description: "Sản phẩm, thiết kế, kỹ thuật, QA và DevOps đồng bộ.",
      },
      {
        title: "Xây dựng để đáng tin",
        description: "Tư duy tuân thủ cho các hệ thống nhạy cảm, quan trọng.",
      },
    ],
  },
  services: {
    eyebrow: "Chúng tôi làm gì",
    heading: "Một đối tác duy nhất từ câu hỏi đầu tiên đến vận hành ổn định.",
    description:
      "Chúng tôi kết hợp chiều sâu tư vấn với triển khai thực tế, để chiến lược luôn gắn liền với những gì được giao.",
    items: [
      {
        title: "Tư vấn sản phẩm & giải pháp",
        description:
          "Chuyển hóa mục tiêu kinh doanh thành lộ trình thực tế, kiến trúc vững chắc và kế hoạch triển khai hướng đến giá trị đo được.",
      },
      {
        title: "Thiết kế trải nghiệm",
        description:
          "UX dựa trên nghiên cứu và giao diện tinh gọn cho di động và web, giúp các quy trình phức tạp trở nên đơn giản.",
      },
      {
        title: "Kỹ thuật phần mềm",
        description:
          "Di động, web, API, backend và hệ thống cơ sở dữ liệu được xây dựng như một hệ sinh thái sản phẩm đáng tin cậy.",
      },
      {
        title: "Dữ liệu, AI & tự động hóa",
        description:
          "AI vận hành, quy trình thông minh, phân tích và tích hợp giúp đội ngũ làm việc nhanh hơn với thông tin tốt hơn.",
      },
      {
        title: "Vận hành & phát triển",
        description:
          "Triển khai, giám sát, bảo trì và hỗ trợ theo SLA tiếp tục lâu dài sau khi ra mắt.",
      },
    ],
  },
  aiBand: {
    eyebrow: "AI ứng dụng",
    heading: "Đưa AI từ slide thuyết trình vào cách công việc thực sự diễn ra.",
    description:
      "Chúng tôi tập trung vào trí tuệ hữu ích: dựa trên dữ liệu của bạn, gắn với quy trình thực tế, và có các cơ chế kiểm soát để con người tin tưởng.",
    items: [
      {
        title: "Chiến lược sản phẩm sẵn sàng cho AI",
        description:
          "Tìm các trường hợp sử dụng có giá trị, đánh giá mức độ sẵn sàng của dữ liệu, và định hình lộ trình có trách nhiệm từ thử nghiệm đến sản xuất.",
      },
      {
        title: "Trí tuệ quy trình làm việc",
        description:
          "Tự động hóa công việc lặp lại với hệ thống có con người giám sát, agent và tích hợp được thiết kế theo vận hành của bạn.",
      },
      {
        title: "Nền tảng dữ liệu",
        description:
          "Xây dựng các pipeline dữ liệu an toàn, lớp truy xuất và khả năng giám sát mà các sản phẩm thông minh của bạn cần.",
      },
    ],
  },
  process: {
    eyebrow: "Cách chúng tôi triển khai",
    heading: "Quyết định rõ ràng. Tiến độ minh bạch. Không hộp đen.",
    description:
      "Lộ trình sáu giai đoạn giữ cho các đội ngũ đồng bộ, đồng thời cho phép nỗ lực kỹ thuật tập trung vào nơi tạo ra giá trị lớn nhất.",
    items: [
      { title: "Khám phá", description: "Thống nhất mục tiêu kinh doanh, người dùng, ràng buộc và tiêu chí thành công." },
      { title: "Thiết kế", description: "Định hình trải nghiệm, kiến trúc hệ thống và kế hoạch triển khai." },
      { title: "Quyết định", description: "Xác nhận phạm vi và đầu tư với một điểm kiểm tra go / no-go rõ ràng." },
      {
        title: "Xây dựng",
        description: "Giao hàng theo các bước tiến có thể thấy được, với quyền sở hữu sản phẩm và kỹ thuật rõ ràng.",
      },
      { title: "Kiểm chứng", description: "Kiểm thử chức năng, khả năng sử dụng, an toàn và sự sẵn sàng phát hành." },
      { title: "Ra mắt & chăm sóc", description: "Triển khai an toàn, ổn định trong giai đoạn hypercare, sau đó vận hành và cải tiến." },
    ],
  },
  domains: {
    eyebrow: "Am hiểu ngành",
    heading: "Các ngành phức tạp cần ngữ cảnh, không chỉ là mã nguồn.",
    items: [
      "Thương mại & tiêu dùng",
      "Fintech & thanh toán",
      "Y tế số",
      "Logistics & IoT",
      "Vận hành doanh nghiệp",
    ],
  },
  dataTrust: {
    eyebrow: "Sẵn sàng về quyền riêng tư & pháp lý",
    heading: "Sản phẩm dữ liệu được thiết kế để tạo niềm tin.",
    description:
      "Quyền riêng tư được coi là yêu cầu của hệ thống, không phải một danh sách kiểm tra cuối cùng. Chúng tôi lập bản đồ luồng dữ liệu, làm rõ trách nhiệm, và triển khai các biện pháp kiểm soát phù hợp với sản phẩm, loại dữ liệu, khu vực triển khai và mức độ rủi ro.",
    cards: [
      {
        title: "Giảm thiểu & kiểm soát",
        description:
          "Hạn chế mục đích sử dụng, quyền truy cập tối thiểu, mã hóa và giảm thiểu dữ liệu ngay từ giai đoạn khám phá.",
      },
      {
        title: "Sẵn sàng theo GDPR",
        description:
          "Hỗ trợ kiểm kê dữ liệu, DPIA, nghĩa vụ của đơn vị xử lý, sự đồng ý và quy trình yêu cầu của chủ thể dữ liệu.",
      },
      {
        title: "Lưu trú & vòng đời dữ liệu",
        description:
          "Lựa chọn rõ ràng về khu vực lưu trữ, thời gian lưu giữ, xóa dữ liệu, sao lưu, ghi log và các nhà xử lý phụ được chấp thuận.",
      },
      {
        title: "RAG có trách nhiệm",
        description:
          "Truy xuất theo quyền hạn, trích dẫn nguồn, đánh giá, cơ chế bảo vệ, khả năng kiểm toán và rà soát của con người.",
      },
    ],
    legalNote:
      "NVieTech triển khai các biện pháp kiểm soát kỹ thuật và tổ chức đã thống nhất. Luật áp dụng, cơ sở pháp lý và trách nhiệm của bên kiểm soát/xử lý dữ liệu cần được xác nhận với cố vấn pháp lý có chuyên môn cho từng dự án.",
  },
  playground: {
    eyebrow: "Khu vực dự án thử nghiệm",
    heading: "Khám phá cách chúng tôi biến hệ thống phức tạp thành sản phẩm hữu ích.",
    placeholderNote:
      "Các dự án được ẩn danh để bảo mật thông tin khách hàng. Chọn một dự án để khám phá phạm vi sản phẩm và kỹ thuật của dự án đó.",
    projects: [
      {
        label: "AI doanh nghiệp",
        title: "Agent RAG nội bộ doanh nghiệp",
        description:
          "Một agent tri thức riêng tư, dựa trên nguồn dữ liệu xác thực, giúp nhân viên tìm câu trả lời hữu ích trong tài liệu nội bộ và tri thức vận hành.",
        capabilities: [
          "Thu thập & lập chỉ mục tài liệu",
          "Truy xuất theo quyền hạn",
          "Câu trả lời có trích dẫn nguồn",
        ],
        demoLinkLabel: "Mở demo tương tác",
      },
      {
        label: "Nền tảng dữ liệu",
        title: "Di chuyển dữ liệu tập trung & bảng điều khiển",
        description:
          "Một quá trình di chuyển có cấu trúc đưa dữ liệu vận hành phân tán về một mô hình quản trị thống nhất và bảng điều khiển ra quyết định tập trung.",
        capabilities: ["Lập bản đồ & di chuyển nguồn dữ liệu", "Kiểm tra & đối chiếu", "Báo cáo tập trung"],
        demoLinkLabel: "Mở demo tương tác",
      },
      {
        label: "Hệ sinh thái sản phẩm",
        title: "Nền tảng CRM & thanh toán di động",
        description:
          "Một trải nghiệm di động kết nối và nền tảng backend cho vận hành khách hàng, quy trình CRM và xử lý thanh toán.",
        capabilities: [
          "Ứng dụng di động đa nền tảng",
          "Backend quy trình CRM",
          "Tích hợp & vận hành thanh toán",
        ],
        demoLinkLabel: "Mở demo tương tác",
      },
    ],
    prototypeLabel: "Nguyên mẫu dự án",
    rag: {
      sources: ["Sổ tay vận hành", "Tri thức sản phẩm", "Chính sách nội bộ"],
      agentTitle: "Agent tri thức",
      agentAnswer: "Câu trả lời được tạo từ 4 nguồn đã được xác thực.",
    },
    data: {
      unifiedSources: "Nguồn dữ liệu thống nhất",
      unifiedSourcesValue: "01 mô hình",
    },
    platform: {
      overviewLabel: "Tổng quan khách hàng",
      greeting: "Chào buổi sáng",
      pipelineLabel: "Pipeline đang hoạt động",
      pipelineValue: "CRM",
      newPaymentLabel: "Thanh toán mới",
      crmApi: "CRM API",
      connected: "Đã kết nối",
      payments: "Thanh toán",
      processing: "Đang xử lý",
      operations: "Vận hành",
      live: "Đang hoạt động",
    },
  },
  engagement: {
    eyebrow: "Cách thức hợp tác",
    heading: "Mô hình phù hợp với mức độ chắc chắn bạn có hôm nay.",
    description:
      "Bắt đầu với phạm vi rõ ràng, backlog phát triển dần, hoặc mở rộng dài hạn cho đội ngũ của bạn. Chúng tôi sẽ làm rõ quyền sở hữu, quản trị và kỳ vọng thương mại.",
    models: [
      {
        title: "Giá cố định",
        description: "Phù hợp cho MVP và các module được định nghĩa rõ, giao theo mốc.",
      },
      {
        title: "Theo thời gian & vật tư",
        description: "Phù hợp cho sản phẩm đang phát triển cần linh hoạt và báo cáo minh bạch.",
      },
      {
        title: "Đội ngũ chuyên trách",
        description: "Phù hợp cho hợp tác dài hạn với đội ngũ triển khai ổn định, gắn bó.",
      },
    ],
  },
  contact: {
    heading: "Hãy chuyển định hướng thành hiện thực.",
    email: "contact@nvietech.com",
    companyName: "NVieTech",
    companyTagline: "Envisioning Advisory Tech",
    representativeLabel: "Đại diện",
    representativeName: "Ngan Vo",
    whatsappLabel: "WhatsApp",
  },
  footer: {
    copyrightSuffix: "NVieTech. Đã đăng ký bản quyền.",
    designSystemLink: "Hệ thống thiết kế",
  },
  a11y: {
    homeLink: "Trang chủ NVieTech",
    mainNav: "Điều hướng chính",
    highlights: "Điểm nổi bật của công ty",
  },
};

export const dictionaries: Record<Lang, Dictionary> = { en, vi };

const STORAGE_KEY = "nvietech-lang";

export function detectLang(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "vi") {
      return stored;
    }
  } catch {
    // localStorage unavailable (private browsing, blocked, etc.) — fall through.
  }

  const navLang = typeof navigator !== "undefined" ? navigator.language : "";
  return navLang.toLowerCase().startsWith("vi") ? "vi" : "en";
}

export function useLanguage(): { lang: Lang; toggleLang: () => void } {
  const [lang, setLang] = useState<Lang>(detectLang);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const toggleLang = () => {
    setLang((current) => {
      const next = current === "en" ? "vi" : "en";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // best-effort persistence only
      }
      return next;
    });
  };

  return { lang, toggleLang };
}
