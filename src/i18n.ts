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
  portfolio: {
    eyebrow: string;
    heading: string;
    placeholderNote: string;
    items: { label: string; title: string; description: string }[];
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
    work: "Work",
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
  portfolio: {
    eyebrow: "Capability stories",
    heading: "We connect the whole system.",
    placeholderNote:
      "TODO These are illustrative capability narratives. Replace with approved client case studies, outcomes, and visuals when available.",
    items: [
      {
        label: "Illustrative engagement",
        title: "Connected care, without fragmented workflows.",
        description: "Patient-facing experiences, clinical operations, and compliance-aware quality engineering.",
      },
      {
        label: "Illustrative engagement",
        title: "One commerce platform from browse to fulfillment.",
        description: "A connected mobile, web, API, and data architecture built to scale with demand.",
      },
      {
        label: "Illustrative engagement",
        title: "Operations that see, decide, and act sooner.",
        description: "IoT signals, reporting, and workflow automation for logistics and warehouse teams.",
      },
    ],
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
    work: "Dự án",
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
  portfolio: {
    eyebrow: "Câu chuyện năng lực",
    heading: "Chúng tôi kết nối toàn bộ hệ thống.",
    placeholderNote:
      "Đây là các câu chuyện năng lực minh họa. Sẽ được thay bằng các case study, kết quả và hình ảnh thực tế đã được khách hàng chấp thuận khi có.",
    items: [
      {
        label: "Dự án minh họa",
        title: "Chăm sóc kết nối, không còn quy trình rời rạc.",
        description: "Trải nghiệm hướng đến bệnh nhân, vận hành lâm sàng và kỹ thuật chất lượng tuân thủ quy định.",
      },
      {
        label: "Dự án minh họa",
        title: "Một nền tảng thương mại từ xem đến giao hàng.",
        description: "Kiến trúc di động, web, API và dữ liệu được kết nối để mở rộng theo nhu cầu.",
      },
      {
        label: "Dự án minh họa",
        title: "Vận hành thấy sớm, quyết định sớm, hành động sớm.",
        description: "Tín hiệu IoT, báo cáo và tự động hóa quy trình cho logistics và kho vận.",
      },
    ],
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
