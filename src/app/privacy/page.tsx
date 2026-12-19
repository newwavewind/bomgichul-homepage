import type { Metadata } from "next";
import { EyebrowLabel, SectionHeading } from "@/components/ui/Typography";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "개인정보처리방침",
  description:
    "봄기출 개인정보처리방침. 수집 항목, 이용 목적, 보유 기간, 제3자 제공, 이용자 권리 및 보호책임자를 안내합니다.",
  path: "/privacy",
});

const SECTIONS: {
  title: string;
  body: string[];
  bullets?: string[];
  links?: { label: string; href: string }[];
}[] = [
  {
    title: "1. 수집하는 개인정보 항목",
    body: [],
    bullets: [
      "회원 가입·로그인(홈페이지 회원, 앱의 「기기 간 기록 동기화」): Apple·Google·카카오 로그인 때 제공자가 넘겨주는 이메일 주소(Apple의 「나의 이메일 가리기」를 고르면 Apple이 만든 중계 주소)와 이름(제공하는 경우), 인증 제공자 식별값, 공개 아이디(닉네임), 프로필 정보",
      "학습 서비스: 북마크, 오답·응시 기록, 메모, 학습 분석 및 등록한 학습권 정보",
      "앱의 기기 간 기록 동기화(로그인한 경우에만): 기출 풀이·복습 기록, 학습 일정, 메모",
      "앱의 오류 신고·의견 보내기: 이용자가 적은 내용, 해당 문항 정보(문항 번호·발문·선지), 기기 종류(확인 가능한 경우)",
      "커뮤니티: 이용자가 작성한 게시글·댓글·채팅과 업로드 파일",
      "앱 구매 및 인증 관련: 기기 식별자, 구매 내역",
      "서비스 이용 과정에서 자동으로 생성되는 정보: 접속 로그, 이용 기록",
      "광고·제휴 마케팅: 쿠키, 광고 식별자, 기기·브라우저 정보, 방문 페이지·클릭 기록(광고 사업자가 수집하는 범위에 한함)",
    ],
  },
  {
    title: "2. 개인정보의 수집 및 이용 목적",
    body: [],
    bullets: [
      "회원 식별, 로그인 및 프로필 관리",
      "학습 기록 저장, 오답·복습 및 학습 분석 제공",
      "여러 기기에서 같은 학습 기록을 이어서 쓰도록 동기화",
      "문항 오류 제보와 서비스 의견의 접수·답변",
      "커뮤니티와 회원 간 소통 기능 제공",
      "앱 내 유료 콘텐츠 구매 및 이용 권한 확인",
      "PC 학습 서비스 접근 코드 발급 및 인증",
      "서비스 개선 및 문의 응대",
      "맞춤형·일반 광고 게재 및 제휴 마케팅(쿠팡파트너스 등) 성과 측정",
    ],
  },
  {
    title: "3. 개인정보의 보유 및 이용기간",
    body: [
      "회사는 이용자의 개인정보를 원칙적으로 개인정보의 수집 및 이용목적이 달성되면 지체 없이 파기합니다. 단, 관계법령에 따라 보존할 필요가 있는 경우 해당 기간 동안 보관합니다.",
      "앱의 동기화 기록은 이용자가 앱에서 「동기화 계정 삭제」를 누르거나 회원 탈퇴를 할 때까지 보관하며, 그때 지체 없이 삭제합니다. 로그인하지 않고 앱을 쓰면 학습 기록은 이용자의 기기 안에만 저장되고 서버로 보내지 않습니다.",
    ],
  },
  {
    title: "4. 개인정보의 제3자 제공",
    body: [
      "회사는 이용자의 개인정보를 원칙적으로 외부에 제공하지 않습니다. 다만 법령에 의거하거나 수사기관의 요청이 있는 경우는 예외로 합니다.",
      "Apple·Google·카카오 로그인은 각 회사의 인증을 거치며, 회사는 로그인 결과로 받은 위 1번의 정보만 이용합니다.",
    ],
  },
  {
    title: "5. 광고·쿠키 및 제휴 마케팅",
    body: [
      "회사는 서비스 운영을 위해 Google AdSense 등 광고 네트워크와 쿠팡파트너스 등 제휴 마케팅을 이용할 수 있습니다. 이 과정에서 광고·제휴 사업자가 쿠키·광고 식별자·기기·브라우저 정보·방문·클릭 기록을 수집·이용할 수 있으며, 해당 처리에는 각 사업자의 개인정보·쿠키 정책이 적용됩니다.",
      "Google AdSense: Google 및 서드 파티 광고 공급업체는 이용자가 이전에 봄기출 또는 다른 웹사이트를 방문한 기록을 바탕으로 광고를 게재하기 위해 쿠키를 사용할 수 있습니다. Google의 광고 쿠키를 통해 Google과 파트너는 이 사이트 및 인터넷상의 다른 사이트 방문 기록에 기반한 개인 맞춤 광고를 게재할 수 있습니다. 실제 광고의 개인 맞춤 여부는 이용자의 동의, 광고 설정 및 적용되는 정책에 따라 달라집니다.",
      "이용자는 아래 Google 광고 설정에서 개인 맞춤 광고를 거부할 수 있습니다. 개인 맞춤 광고를 거부하더라도 일반 광고가 표시될 수 있으며, 사기·악용 방지와 광고 효과 측정 등에 필요한 정보 처리는 해당 사업자의 정책에 따라 이루어질 수 있습니다.",
      "Google AdMob(앱 광고): 「바이블 잉글리시」 등 일부 앱은 화면 아래에 Google AdMob 배너 광고를 보여 줍니다. 이때 Google 은 광고 게재와 효과 측정, 부정 사용 방지를 위해 기기의 광고 식별자(Android 광고 ID, iOS IDFA), IP 주소, 기기·앱 정보, 광고 노출·클릭 기록을 수집·이용할 수 있습니다. iOS 에서는 앱 추적 투명성(ATT) 창에서 허용한 경우에만 광고 식별자가 쓰이며, 허용하지 않으면 개인 맞춤이 아닌 광고가 표시됩니다. 앱 안에서 「광고 제거」를 구매하면 광고와 그에 따른 정보 수집이 멈춥니다. 기기 설정에서 광고 ID 를 재설정하거나 맞춤 광고를 끌 수도 있습니다.",
      "Google 외의 서드 파티 공급업체와 광고 네트워크도 이 사이트의 광고 게재에 쿠키를 사용할 수 있습니다. 공급업체 정보와 각 업체의 웹사이트는 아래 Google 인증 광고 공급업체 목록에서 확인할 수 있으며, 실제 참여 업체는 게재되는 광고에 따라 달라질 수 있습니다. 해당 업체가 거부 기능을 제공하는 경우 업체 웹사이트에서 개인 맞춤 광고 쿠키를 거부할 수 있고, 아래 AboutAds의 WebChoices에서도 참여 업체의 개인 맞춤 광고를 위한 쿠키 사용을 거부할 수 있습니다.",
      "Google이 파트너 사이트에서 수집하는 정보와 이용 방법은 아래 Google 파트너 사이트 정보 이용 안내에서 확인할 수 있습니다.",
      "쿠팡파트너스: 상품 추천·검색 위젯 등 제휴 링크를 통해 구매가 이루어지면 회사에 일정액의 수수료가 지급될 수 있습니다. 제휴 활동에 관한 안내는 사이트 푸터 및 위젯 근처 고지를 참고해 주세요.",
      "브라우저에서 쿠키를 삭제·차단하거나, 기기·브라우저의 광고 추적 제한 설정을 켜면 일부 광고·제휴 기능이 제한될 수 있습니다.",
    ],
    links: [
      {
        label: "Google 광고 설정 · 개인 맞춤 광고 관리 및 거부",
        href: "https://adssettings.google.com/",
      },
      {
        label: "AboutAds WebChoices · 참여 업체의 개인 맞춤 광고 쿠키 거부",
        href: "https://www.aboutads.info/choices/",
      },
      {
        label: "Google 파트너 사이트 정보 이용 안내",
        href: "https://policies.google.com/technologies/partner-sites?hl=ko",
      },
      {
        label: "Google 인증 광고 공급업체 목록 및 업체 웹사이트",
        href: "https://developers.google.com/third-party-ads/googleads-vendors?hl=ko",
      },
    ],
  },
  {
    title: "6. 앱의 오류 신고와 의견",
    body: [
      "앱에서 보낸 문항 오류 신고와 의견은 봄기출 홈페이지의 해당 시험 커뮤니티(오류 신고·피드백 게시판)에 글로 등록되어 누구나 볼 수 있습니다. 작성자는 「봄기출앱」으로만 표시되고, 로그인 정보나 기기 식별자는 함께 보내지 않습니다.",
      "기기별 오류를 확인하기 위해 앱이 보낸 접속 정보에서 기기 종류(애플·갤럭시·안드로이드)를 추정합니다. 기기 종류는 관리자만 볼 수 있도록 별도로 저장하며, 게시글을 삭제하면 함께 삭제됩니다.",
      "보내는 글에 이름·연락처 같은 개인정보를 적지 않도록 주의해 주세요. 등록된 글의 삭제는 아래 개인정보 보호책임자 이메일로 요청할 수 있습니다.",
    ],
  },
  {
    title: "7. AI 해설 기능",
    body: [
      "앱의 AI 해설을 이용하면, 답변을 만들기 위해 해당 문항과 보기, 봄기출이 만든 해설, 그리고 이용자가 추가로 입력한 질문이 외부 AI 서비스(Google, OpenAI)로 전달됩니다.",
      "만들어진 해설은 해설 품질을 다듬기 위해 보관됩니다. 이때 기기 식별자와 이용자가 입력한 질문은 함께 저장하지 않으므로, 보관된 해설은 특정 이용자와 연결되지 않습니다.",
      "「다른 AI로 물어보기」를 누르면 문항 글이 이용자가 고른 외부 서비스(ChatGPT·Gemini·Claude·Perplexity 등)의 앱이나 웹으로 넘어가며, 그 뒤의 처리는 해당 서비스의 방침을 따릅니다.",
    ],
  },
  {
    title: "8. 이용자의 권리",
    body: [
      "이용자는 언제든지 등록되어 있는 자신의 개인정보를 조회·수정할 수 있습니다. 로그인 후 프로필의 '회원 탈퇴'에서 계정과 관련 개인정보를 직접 삭제할 수 있으며, 직접 처리가 어려운 경우 개인정보 보호책임자 이메일로 삭제를 요청할 수 있습니다.",
      "앱에서는 복습 화면의 「동기화 계정 삭제」로 그 앱이 서버에 올린 학습 기록을 바로 지울 수 있습니다.",
    ],
  },
  {
    title: "9. 개인정보 보호책임자",
    body: [],
    bullets: ["담당자: 김상현", "이메일: rotkdgus5@naver.com"],
  },
  {
    title: "10. 시행일자",
    body: [
      "이 개인정보처리방침은 2026년 7월 14일부터 시행되었으며, AI 해설 기능에 관한 내용을 더해 2026년 8월 22일, Apple·카카오 로그인과 앱의 기록 동기화·오류 신고에 관한 내용을 더해 2026년 9월 29일, 광고·쿠키 및 제휴 마케팅에 관한 내용을 더해 2026년 10월 1일, 앱 광고(Google AdMob)에 관한 내용을 더해 2026년 12월 8일 개정되었습니다.",
      "2026년 10월 15일, 광고 쿠키의 이전 방문 기록 이용, 개인 맞춤 광고 거부 방법 및 광고 공급업체 정보에 관한 안내를 보완했습니다.",
      "2026년 12월 19일, 앱에서 오류 신고나 의견을 보낼 때 기기 종류를 확인하고 보관하는 방법을 추가했습니다.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="px-4 py-8 md:py-12">
      <div className="mx-auto max-w-[var(--page-max-width)]">
        <div className="mx-auto max-w-2xl">
          <EyebrowLabel className="mb-2">LEGAL</EyebrowLabel>
          <SectionHeading as="h1">개인정보처리방침</SectionHeading>
          <p className="mt-4 font-display text-body leading-relaxed text-smoke">
            봄기출(사업자등록번호: 381-03-03800, 이하 &apos;회사&apos;)은 이용자의 개인정보를
            중요시하며, 「개인정보 보호법」 등 관련 법령을 준수합니다.
          </p>

          <div className="mt-10 space-y-8">
            {SECTIONS.map((section) => (
              <section key={section.title}>
                <h2 className="mb-3 font-display text-subheading font-semibold text-ink">
                  {section.title}
                </h2>
                {section.body.map((paragraph) => (
                  <p
                    key={paragraph}
                    className="font-display text-body-sm leading-relaxed text-smoke"
                  >
                    {paragraph}
                  </p>
                ))}
                {section.bullets ? (
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 font-display text-body-sm leading-relaxed text-smoke">
                    {section.bullets.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
                {section.links ? (
                  <ul className="mt-3 list-disc space-y-2 pl-5 font-display text-body-sm leading-relaxed">
                    {section.links.map((link) => (
                      <li key={link.href}>
                        <a
                          href={link.href}
                          className="text-accent underline underline-offset-4 hover:text-ink"
                        >
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
